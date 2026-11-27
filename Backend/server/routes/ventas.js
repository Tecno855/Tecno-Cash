import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereSesion, requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, sinTildes } from '../utils/util.js';
import { asegurarCliente } from '../utils/usuarios-comun.js';
import { sincronizarEstadoStock } from './productos.js';

const router = Router();
const personal = requiereRol('Administrador', 'Empleado');
const ES_STAFF = (s) => ['Administrador', 'Empleado'].includes(s.rol);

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

// Misma forma que tenían las ventas del JSON (cliente, productos[], subtotal, envio, total, metodoPago...)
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
    // Hora fija al mediodía para que la zona horaria del navegador no cambie el día mostrado
    fecha: `${f.ven_fecha}T12:00:00`,
    domiciliario: f.dom_documento == null ? null : String(f.dom_documento),
  };
}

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

// Devuelve al inventario las unidades de una venta (al cancelarla o eliminarla)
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

// LISTAR: el personal ve todas las ventas; un cliente solo las suyas
router.get('/ventas', requiereSesion, ruta(async (req, res) => {
  if (ES_STAFF(req.sesion)) return res.json(await leerVentas(pool));
  if (!req.sesion.idCliente) return res.json([]);
  res.json(await leerVentas(pool, 'WHERE v.id_cliente = ?', [req.sesion.idCliente]));
}));

// CREAR (compra desde la tienda): los precios y el stock se toman SIEMPRE de la base, no de lo que mande el navegador.
// El descuento de inventario lo hace el disparador de detalle_venta.
router.post('/ventas', requiereRol('Cliente'), ruta(async (req, res) => {
  const b = req.body || {};
  const items = Array.isArray(b.productos) ? b.productos : [];
  if (!items.length) throw new ErrorHttp(400, 'El carrito está vacío.');
  if (items.length > MAX_PRODUCTOS_POR_PEDIDO) throw new ErrorHttp(400, 'Demasiados productos en un solo pedido.');

  const metodo = PAGOS[sinTildes(b.metodoPago)];
  if (!metodo) throw new ErrorHttp(400, 'Selecciona un método de pago válido (Nequi o Contraentrega).', { campo: 'metodoPago' });

  // Une las líneas repetidas del mismo producto
  const pedido = new Map();
  for (const it of items) {
    const cantidad = Number(it.cantidad);
    if (!Number.isInteger(cantidad) || cantidad < 1) throw new ErrorHttp(400, 'Hay una cantidad no válida en el carrito.');
    // Se identifica por id numérico o, si el carrito es antiguo (ids de json-server), por el código del producto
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

    // Bloquea las filas de inventario de los productos comprados para que dos compras no gasten el mismo stock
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
      // El disparador descuenta del inventario y recalcula ven_precio_total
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

// ACTUALIZAR (personal): estado, tipo de pago y con cuánto paga. Los productos y el total salen del detalle y no se editan.
router.patch('/ventas/:id', personal, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};

  await transaccion(async (conn) => {
    const [[actual]] = await conn.query('SELECT ven_estado FROM venta WHERE ven_codigo = ? FOR UPDATE', [id]);
    if (!actual) throw new ErrorHttp(404, 'La venta no existe.');

    const cambios = {};
    if (b.metodoPago !== undefined) {
      const m = PAGOS[sinTildes(b.metodoPago)];
      if (!m) throw new ErrorHttp(400, 'El tipo de pago no es válido (Nequi o Contraentrega).', { campo: 'metodoPago' });
      cambios.ven_tipo_pago = m;
    }
    if (b.pagaCon !== undefined) {
      const v = Math.round(Number(b.pagaCon));
      if (!Number.isFinite(v) || v < 0) throw new ErrorHttp(400, 'El valor con el que paga no es válido.', { campo: 'pagaCon' });
      cambios.ven_con_cuanto_va_a_pagar = v;
    }
    if (b.estado !== undefined) {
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
    await conn.query('DELETE FROM venta WHERE ven_codigo = ?', [id]); // el detalle se borra en cascada
  });
  res.json({ eliminado: true });
}));

export default router;
