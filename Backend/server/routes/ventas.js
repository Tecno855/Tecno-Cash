import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereSesion, requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, sinTildes } from '../utils/util.js';
import { asegurarCliente } from '../utils/usuarios-comun.js';
import { sincronizarEstadoStock } from './productos.js';

const router = Router();
const personal = requiereRol('Administrador', 'Empleado');
const gestoresEntregas = requiereRol(
  'Administrador',
  'Empleado',
  'EmpresaDomiciliaria',
  'Empresa Domiciliarios'
);
const ES_STAFF = (s) => ['Administrador', 'Empleado'].includes(s?.rol);
const PUEDE_VER_Y_ASIGNAR = (s) =>
  ['Administrador', 'Empleado', 'EmpresaDomiciliaria', 'Empresa Domiciliarios'].includes(s?.rol);

const ENVIO = 15000; // mismo valor que muestra la tienda (src/components/cliente/utilidades.js)
const MAX_PRODUCTOS_POR_PEDIDO = 50;
const PAGOS = { nequi: 'Nequi', contraentrega: 'Contraentrega' };
const ESTADOS = { completada: 'Completada', pagado: 'Completada', 'en proceso': 'En proceso', cancelada: 'Cancelada' };

const SQL_VENTAS = `
  SELECT v.ven_codigo, v.id_cliente, v.ven_tipo_pago, v.ven_precio_total, v.ven_envio, v.ven_fecha, v.dom_documento,
         v.ven_con_cuanto_va_a_pagar, v.ven_nombres_persona_que_recibe, v.ven_apellidos_persona_que_recibe, v.ven_estado,
         p.nombres, p.apellidos, p.correo, p.numero_documento
  FROM venta v
  JOIN cliente c ON c.id_cliente = v.id_cliente
  JOIN persona p ON p.id_persona = c.id_persona`;

const SQL_DETALLES = `
  SELECT d.ven_codigo, d.pro_codigo, d.dve_cantidad, d.dve_precio, d.dve_subtotal, p.pro_nombre, p.pro_sku
  FROM detalle_venta d
  JOIN productos p ON p.pro_codigo = d.pro_codigo
  WHERE d.ven_codigo IN (?)
  ORDER BY d.dve_id`;

function forma(f, detalles) {
  const subtotal = f.ven_precio_total;
  const total = subtotal + f.ven_envio;
  return {
    id: f.ven_codigo,
    idCliente: f.id_cliente,
    documento: f.numero_documento,
    cliente: `${f.nombres} ${f.apellidos}`.trim(),
    correo: f.correo,
    recibe: `${f.ven_nombres_persona_que_recibe} ${f.ven_apellidos_persona_que_recibe}`.trim(),
    productos: detalles.map((d) => ({
      id: d.pro_codigo,
      codigo: d.pro_sku || String(d.pro_codigo),
      nombre: d.pro_nombre,
      precio: d.dve_precio,
      cantidad: d.dve_cantidad,
      subtotal: d.dve_subtotal,
    })),
    subtotal,
    envio: f.ven_envio,
    total,
    metodoPago: f.ven_tipo_pago,
    pagaCon: f.ven_con_cuanto_va_a_pagar || total,
    vueltas: f.ven_tipo_pago === 'Contraentrega' ? Math.max(0, f.ven_con_cuanto_va_a_pagar - total) : 0,
    estado: f.ven_estado,
    fecha: `${f.ven_fecha}T12:00:00`,
    domiciliario: f.dom_documento == null ? null : String(f.dom_documento),
  };
}
const soloDomiciliario = requiereRol('Domiciliario');

async function documentoDomiciliario(conn, idUsuario) {
  const [[r]] = await conn.query(
    'SELECT p.numero_documento FROM usuario u JOIN persona p ON p.id_persona = u.id_persona WHERE u.id_usuario = ?',
    [idUsuario],
  );
  if (!r) throw new ErrorHttp(401, 'Tu sesión ya no es válida. Inicia sesión de nuevo.');
  return r.numero_documento;
}

// Entregas asignadas al domiciliario en sesión (las canceladas no se muestran)
router.get('/mis-entregas', soloDomiciliario, ruta(async (req, res) => {
  const doc = await documentoDomiciliario(pool, req.sesion.id);
  res.json(await leerVentas(pool, "WHERE v.dom_documento = ? AND v.ven_estado <> 'Cancelada'", [doc]));
}));

// Marcar una entrega propia como completada
router.patch('/mis-entregas/:id', soloDomiciliario, ruta(async (req, res) => {
  const id = Number(req.params.id);
  await transaccion(async (conn) => {
    const doc = await documentoDomiciliario(conn, req.sesion.id);
    const [[v]] = await conn.query('SELECT ven_estado, dom_documento FROM venta WHERE ven_codigo = ? FOR UPDATE', [id]);
    if (!v || String(v.dom_documento) !== String(doc)) throw new ErrorHttp(404, 'Esa entrega no está asignada a ti.');
    if (v.ven_estado === 'Cancelada') throw new ErrorHttp(409, 'Esta venta fue cancelada.');
    if (v.ven_estado === 'Completada') throw new ErrorHttp(409, 'Esta entrega ya fue completada.');
    await conn.query("UPDATE detalle_venta SET dve_estado = 'Completada' WHERE ven_codigo = ?", [id]);
    await conn.query("UPDATE venta SET ven_estado = 'Completada' WHERE ven_codigo = ?", [id]);
  });
  const [venta] = await leerVentas(pool, 'WHERE v.ven_codigo = ?', [id]);
  res.json(venta);
}));

async function leerVentas(conn, donde = '', params = []) {
  const [filas] = await conn.query(`${SQL_VENTAS} ${donde} ORDER BY v.ven_codigo ASC`, params);
  if (!filas.length) return [];
  const [dets] = await conn.query(SQL_DETALLES, [filas.map((f) => f.ven_codigo)]);
  const porVenta = new Map();
  for (const d of dets) {
    if (!porVenta.has(d.ven_codigo)) porVenta.set(d.ven_codigo, []);
    porVenta.get(d.ven_codigo).push(d);
  }
  return filas.map((f) => forma(f, porVenta.get(f.ven_codigo) || []));
}

async function devolverStock(conn, idVenta) {
  const [dets] = await conn.query(
    "SELECT pro_codigo, SUM(dve_cantidad) AS cantidad FROM detalle_venta WHERE ven_codigo = ? AND dve_estado <> 'Cancelada' GROUP BY pro_codigo",
    [idVenta],
  );
  for (const d of dets) {
    await conn.query('UPDATE inventario SET inv_stock = inv_stock + ? WHERE pro_codigo = ?', [d.cantidad, d.pro_codigo]);
  }
  await sincronizarEstadoStock(conn, dets.map((d) => d.pro_codigo));
}

// LISTAR: personal y empresas domiciliarias ven las ventas; un cliente solo las suyas
router.get('/ventas', requiereSesion, ruta(async (req, res) => {
  if (PUEDE_VER_Y_ASIGNAR(req.sesion)) return res.json(await leerVentas(pool));
  if (!req.sesion.idCliente) return res.json([]);
  res.json(await leerVentas(pool, 'WHERE v.id_cliente = ?', [req.sesion.idCliente]));
}));

router.get('/domiciliarios', personal, ruta(async (req, res) => {
  const [filas] = await pool.query(
    'SELECT dom_documento AS documento, nombres, apellidos FROM domiciliario ORDER BY nombres',
  );
  res.json(filas);
}));

// CREAR (compra desde la tienda)
router.post('/ventas', requiereRol('Cliente'), ruta(async (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.productos) ? b.productos : [];
  if (!items.length) throw new ErrorHttp(400, 'El carrito está vacío.');
  if (items.length > MAX_PRODUCTOS_POR_PEDIDO) throw new ErrorHttp(400, 'Demasiados productos en un solo pedido.');

  const metodo = PAGOS[sinTildes(b.metodoPago)];
  if (!metodo) throw new ErrorHttp(400, 'Selecciona un método de pago válido (Nequi o Contraentrega).', { campo: 'metodoPago' });

  const pedido = new Map();
  for (const it of items) {
    const cantidad = Number(it.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1) throw new ErrorHttp(400, 'Hay una cantidad no válida en el carrito.');
    const codigo = String(it.codigo ?? '').trim().toLowerCase();
    const clave = /^\d+$/.test(String(it.id ?? '')) ? `id:${Number(it.id)}` : `sku:${codigo}`;
    if (clave === 'sku:') throw new ErrorHttp(400, 'Un producto de tu carrito está desactualizado. Vacía el carrito y vuelve a agregarlo desde el catálogo.');
    const previo = pedido.get(clave);
    pedido.set(clave, { ...it, cantidad: (previo?.cantidad || 0) + cantidad });
  }

  const idVenta = await transaccion(async (conn) => {
    const [[usuario]] = await conn.query(
      'SELECT u.id_persona, p.nombres, p.apellidos FROM usuario u JOIN persona p ON p.id_persona = u.id_persona WHERE u.id_usuario = ?',
      [req.sesion.id],
    );
    if (!usuario) throw new ErrorHttp(401, 'Tu sesión ya no es válida. Inicia sesión de nuevo.');
    const idCliente = await asegurarCliente(conn, usuario.id_persona);

    const lineas = [];
    for (const [clave, it] of pedido) {
      const [filas] = clave.startsWith('id:')
        ? await conn.query(`SELECT p.pro_codigo, p.pro_nombre, p.pro_precio, p.pro_activo, COALESCE(i.inv_stock, 0) AS stock
                            FROM productos p LEFT JOIN inventario i ON i.pro_codigo = p.pro_codigo WHERE p.pro_codigo = ? FOR UPDATE`, [Number(clave.slice(3))])
        : await conn.query(`SELECT p.pro_codigo, p.pro_nombre, p.pro_precio, p.pro_activo, COALESCE(i.inv_stock, 0) AS stock
                            FROM productos p LEFT JOIN inventario i ON i.pro_codigo = p.pro_codigo WHERE LOWER(p.pro_sku) = ? FOR UPDATE`, [clave.slice(4)]);
      const prod = filas[0];
      if (!prod || !prod.pro_activo) throw new ErrorHttp(409, `El producto "${it.nombre || 'seleccionado'}" ya no está disponible.`);
      if (prod.stock < it.cantidad) {
        throw new ErrorHttp(409, `No hay suficiente stock de "${prod.pro_nombre}". Stock disponible: ${prod.stock}.`);
      }
      lineas.push({ ...prod, cantidad: it.cantidad, subtotal: prod.pro_precio * it.cantidad });
    }

    const subtotal = lineas.reduce((a, l) => a + l.subtotal, 0);
    const total = subtotal + ENVIO;
    let pagaCon = total;
    if (metodo === 'Contraentrega') {
      pagaCon = Math.round(Number(b.pagaCon ?? b.monto) || total);
      if (pagaCon < total) throw new ErrorHttp(400, 'El monto con el que vas a pagar debe cubrir el total del pedido.', { campo: 'pagaCon' });
    }

    const [v] = await conn.query(
      `INSERT INTO venta (id_cliente, ven_tipo_pago, ven_precio_total, ven_envio, ven_fecha, dom_documento,
                          ven_con_cuanto_va_a_pagar, ven_nombres_persona_que_recibe, ven_apellidos_persona_que_recibe, ven_estado)
       VALUES (?, ?, 0, ?, CURDATE(), NULL, ?, ?, ?, 'En proceso')`,
      [idCliente, metodo, ENVIO, pagaCon, usuario.nombres, usuario.apellidos],
    );
    for (const l of lineas) {
      await conn.query(
        `INSERT INTO detalle_venta (ven_codigo, pro_codigo, dve_cantidad, dve_precio, dve_subtotal, dve_estado)
         VALUES (?, ?, ?, ?, ?, 'En proceso')`,
        [v.insertId, l.pro_codigo, l.cantidad, l.pro_precio, l.subtotal],
      );
    }
    await sincronizarEstadoStock(conn, lineas.map((l) => l.pro_codigo));
    return v.insertId;
  });

  const [venta] = await leerVentas(pool, 'WHERE v.ven_codigo = ?', [idVenta]);
  res.status(201).json(venta);
}));

// ACTUALIZAR: asignación de domiciliario y gestión de ventas
router.patch('/ventas/:id', gestoresEntregas, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};

  await transaccion(async (conn) => {
    const [[actual]] = await conn.query('SELECT ven_estado FROM venta WHERE ven_codigo = ? FOR UPDATE', [id]);
    if (!actual) throw new ErrorHttp(404, 'La venta no existe.');

    const cambios = {};
    if (b.metodoPago !== undefined) {
      if (!ES_STAFF(req.sesion)) throw new ErrorHttp(403, 'No tienes permiso para cambiar el método de pago.');
      const m = PAGOS[sinTildes(b.metodoPago)];
      if (!m) throw new ErrorHttp(400, 'El tipo de pago no es válido (Nequi o Contraentrega).', { campo: 'metodoPago' });
      cambios.ven_tipo_pago = m;
    }
    if (b.pagaCon !== undefined) {
      if (!ES_STAFF(req.sesion)) throw new ErrorHttp(403, 'No tienes permiso para cambiar el monto de pago.');
      const v = Math.round(Number(b.pagaCon));
      if (!Number.isFinite(v) || v < 0) throw new ErrorHttp(400, 'El valor con el que paga no es válido.', { campo: 'pagaCon' });
      cambios.ven_con_cuanto_va_a_pagar = v;
    }
    if (b.domiciliario !== undefined) {
      if (actual.ven_estado === 'Cancelada') {
        throw new ErrorHttp(409, 'Una venta cancelada no se puede asignar a un domiciliario.');
      }
      if (b.domiciliario === null || b.domiciliario === '') {
        cambios.dom_documento = null;
      } else {
        const doc = String(b.domiciliario).trim();
        const [[dom]] = await conn.query('SELECT dom_documento FROM domiciliario WHERE dom_documento = ?', [doc]);
        if (!dom) throw new ErrorHttp(404, 'El domiciliario no existe.', { campo: 'domiciliario' });
        cambios.dom_documento = dom.dom_documento;
      }
    }
    if (b.estado !== undefined) {
      if (!ES_STAFF(req.sesion)) throw new ErrorHttp(403, 'No tienes permiso para cambiar el estado de la venta.');
      const e = ESTADOS[sinTildes(b.estado)];
      if (!e) throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
      if (e !== actual.ven_estado) {
        if (actual.ven_estado === 'Cancelada') {
          throw new ErrorHttp(409, 'Una venta cancelada no se puede reactivar: ya se devolvieron las unidades al inventario.');
        }
        if (e === 'Cancelada') await devolverStock(conn, id);
        await conn.query('UPDATE detalle_venta SET dve_estado = ? WHERE ven_codigo = ?', [e, id]);
        cambios.ven_estado = e;
      }
    }
    if (Object.keys(cambios).length) await conn.query('UPDATE venta SET ? WHERE ven_codigo = ?', [cambios, id]);
  });

  const [venta] = await leerVentas(pool, 'WHERE v.ven_codigo = ?', [id]);
  res.json(venta);
}));

// ELIMINAR (administrador): si la venta seguía vigente, las unidades vuelven al inventario
router.delete('/ventas/:id', requiereRol('Administrador'), ruta(async (req, res) => {
  const id = Number(req.params.id);
  await transaccion(async (conn) => {
    const [[v]] = await conn.query('SELECT ven_estado FROM venta WHERE ven_codigo = ? FOR UPDATE', [id]);
    if (!v) throw new ErrorHttp(404, 'La venta no existe.');
    const [[entrega]] = await conn.query('SELECT COUNT(*) AS n FROM entrega WHERE ven_codigo = ?', [id]);
    if (entrega.n > 0) throw new ErrorHttp(409, 'Esta venta tiene una entrega registrada, no se puede eliminar. Puedes cancelarla.');
    if (v.ven_estado !== 'Cancelada') await devolverStock(conn, id);
    await conn.query('DELETE FROM venta WHERE ven_codigo = ?', [id]);
  });
  res.json({ eliminado: true });
}));

export default router;