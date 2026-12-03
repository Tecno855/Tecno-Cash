import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, sinTildes } from '../utils/util.js';
import { sincronizarEstadoStock } from './productos.js';

const router = Router();
const personal = requiereRol('Administrador', 'Empleado');
const soloAdmin = requiereRol('Administrador');

const ESTADOS = { completada: 'Completada', 'en proceso': 'En proceso', cancelada: 'Cancelada' };
const MAX_LINEAS = 50;
const MAX_CANTIDAD = 100000;
const MAX_VALOR = 99999999.99; // límite de DECIMAL(10,2)

const SQL_COMPRAS = `
  SELECT c.com_codigo, c.prv_documento, c.com_fecha, c.com_precio_total, c.com_estado,
         pv.prv_nombre, pv.prv_apellido, ep.epr_id, ep.epr_nombre
  FROM compra c
  LEFT JOIN proveedores pv ON pv.prv_documento = c.prv_documento
  JOIN empresa_proveedor ep ON ep.epr_id = COALESCE(c.epr_id, pv.epr_id)`;

const SQL_DETALLES = `
  SELECT d.dco_id, d.com_codigo, d.pro_codigo, d.dco_cantidad, d.dco_precio, d.dco_subtotal, d.dco_estado,
         p.pro_nombre, p.pro_sku
  FROM detalle_compra d
  JOIN productos p ON p.pro_codigo = d.pro_codigo
  WHERE d.com_codigo IN (?)
  ORDER BY d.dco_id`;

function forma(f, detalles) {
  const productos = detalles.map((d) => ({
    id: d.dco_id, // id de la línea (dco_id)
    productoId: d.pro_codigo,
    codigo: d.pro_sku || String(d.pro_codigo),
    nombre: d.pro_nombre,
    cantidad: d.dco_cantidad,
    precio: d.dco_precio,
    subtotal: d.dco_subtotal,
    estado: d.dco_estado,
  }));
  // Una compra nace para la empresa; el proveedor aparece cuando la empresa se la asigna
  const proveedor = f.prv_documento ? `${f.prv_nombre} ${f.prv_apellido}`.trim() : 'Sin asignar';
  return {
    id: f.com_codigo,
    empresaId: f.epr_id,
    proveedorDocumento: f.prv_documento ? String(f.prv_documento) : '',
    proveedor,
    empresa: f.epr_nombre,
    fecha: f.com_fecha, // 'AAAA-MM-DD'
    total: f.com_precio_total,
    estado: f.com_estado,
    productos,
    unidades: productos.reduce((a, p) => a + p.cantidad, 0),
    // Campos que ya usa la pantalla "Comprar a proveedores"
    proveedor_nombre: proveedor,
    producto: productos.map((p) => `${p.cantidad}× ${p.nombre}`).join(', ') || 'Sin productos',
    cantidad: productos.reduce((a, p) => a + p.cantidad, 0),
  };
}

async function leerCompras(conn, donde = '', params = []) {
  const [filas] = await conn.query(`${SQL_COMPRAS} ${donde} ORDER BY c.com_codigo DESC`, params);
  if (!filas.length) return [];
  const [dets] = await conn.query(SQL_DETALLES, [filas.map((f) => f.com_codigo)]);
  const porCompra = new Map();
  for (const d of dets) {
    if (!porCompra.has(d.com_codigo)) porCompra.set(d.com_codigo, []);
    porCompra.get(d.com_codigo).push(d);
  }
  return filas.map((f) => forma(f, porCompra.get(f.com_codigo) || []));
}

async function leerCompra(conn, id) {
  const [compra] = await leerCompras(conn, 'WHERE c.com_codigo = ?', [id]);
  return compra || null;
}

// ---------- validaciones ----------
function idValido(valor, mensaje) {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new ErrorHttp(404, mensaje);
  return n;
}

function validarEstado(valor) {
  const e = ESTADOS[sinTildes(valor)];
  if (!e) throw new ErrorHttp(400, 'El estado no es válido (Completada, En proceso o Cancelada).', { campo: 'estado' });
  return e;
}

function validarFecha(valor) {
  const v = String(valor || '').trim();
  const d = new Date(`${v}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
    throw new ErrorHttp(400, 'La fecha no es válida.', { campo: 'fecha' });
  }
  if (v > new Date().toLocaleDateString('en-CA')) throw new ErrorHttp(400, 'La fecha de la compra no puede ser futura.', { campo: 'fecha' });
  return v;
}

function validarLinea(l) {
  const cantidad = Number(l.cantidad);
  if (!Number.isInteger(cantidad) || cantidad < 1 || cantidad > MAX_CANTIDAD) {
    throw new ErrorHttp(400, `La cantidad debe ser un número entero entre 1 y ${MAX_CANTIDAD}.`, { campo: 'cantidad' });
  }
  const precio = Math.round(Number(l.precio) * 100) / 100;
  if (!Number.isFinite(precio) || precio <= 0 || precio > MAX_VALOR) {
    throw new ErrorHttp(400, 'El precio unitario debe ser mayor a 0.', { campo: 'precio' });
  }
  const subtotal = Math.round(cantidad * precio * 100) / 100;
  if (subtotal > MAX_VALOR) throw new ErrorHttp(400, 'El valor de la línea es demasiado alto.', { campo: 'precio' });
  return { cantidad, precio, subtotal };
}

async function validarProveedor(conn, documento) {
  const doc = String(documento ?? '').trim();
  if (!/^\d{6,12}$/.test(doc)) throw new ErrorHttp(400, 'Elige un proveedor válido.', { campo: 'proveedor' });
  const [[p]] = await conn.query('SELECT 1 AS ok FROM proveedores WHERE prv_documento = ?', [doc]);
  if (!p) throw new ErrorHttp(400, 'El proveedor no existe.', { campo: 'proveedor' });
  return doc;
}

// Empresa proveedora a la que se le hace el pedido
async function validarEmpresa(conn, id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw new ErrorHttp(400, 'Elige una empresa proveedora válida.', { campo: 'empresa' });
  const [[e]] = await conn.query('SELECT epr_id FROM empresa_proveedor WHERE epr_id = ?', [n]);
  if (!e) throw new ErrorHttp(400, 'La empresa proveedora no existe.', { campo: 'empresa' });
  return n;
}

async function validarProducto(conn, id) {
  const n = Number(id);
  if (!Number.isInteger(n) || n < 1) throw new ErrorHttp(400, 'Elige un producto válido.', { campo: 'producto' });
  const [[p]] = await conn.query('SELECT pro_codigo, pro_nombre FROM productos WHERE pro_codigo = ?', [n]);
  if (!p) throw new ErrorHttp(400, 'El producto no existe.', { campo: 'producto' });
  return p;
}

// Suma (delta > 0) o resta (delta < 0) unidades del inventario respetando stock mínimo 0 y stock máximo
async function moverStock(conn, proCodigo, delta, nombre = 'el producto') {
  if (!delta) return;
  const [[inv]] = await conn.query('SELECT inv_stock, inv_stock_maximo FROM inventario WHERE pro_codigo = ? FOR UPDATE', [proCodigo]);
  if (!inv) throw new ErrorHttp(409, `${nombre} no está registrado en el inventario.`);
  const nuevo = inv.inv_stock + delta;
  if (nuevo > inv.inv_stock_maximo) {
    throw new ErrorHttp(409, `La cantidad supera el stock máximo permitido de ${nombre} (${inv.inv_stock_maximo}). Stock actual: ${inv.inv_stock}.`);
  }
  if (nuevo < 0) {
    throw new ErrorHttp(409, `No hay existencias suficientes de ${nombre} para revertir esta compra (stock actual: ${inv.inv_stock}).`);
  }
  await conn.query('UPDATE inventario SET inv_stock = ? WHERE pro_codigo = ?', [nuevo, proCodigo]);
}

// Cambia el estado de las líneas de una compra; cancelar descuenta del inventario lo que la compra había sumado.
// (Lo usan el administrador y también el proveedor desde "Despachos".)
export async function aplicarEstadoCompra(conn, id, estado) {
  if (estado === 'Cancelada') {
    const [dets] = await conn.query(
      `SELECT d.pro_codigo, SUM(d.dco_cantidad) AS cantidad, MAX(p.pro_nombre) AS nombre
       FROM detalle_compra d JOIN productos p ON p.pro_codigo = d.pro_codigo
       WHERE d.com_codigo = ? GROUP BY d.pro_codigo`,
      [id],
    );
    for (const d of dets) await moverStock(conn, d.pro_codigo, -Number(d.cantidad), `"${d.nombre}"`);
    await sincronizarEstadoStock(conn, dets.map((d) => d.pro_codigo));
  }
  await conn.query('UPDATE detalle_compra SET dco_estado = ? WHERE com_codigo = ?', [estado, id]);
  await conn.query('UPDATE compra SET com_estado = ? WHERE com_codigo = ?', [estado, id]);
}

// Bloquea la compra y verifica que se pueda modificar
async function compraEditable(conn, id) {
  const [[c]] = await conn.query('SELECT com_estado, epr_id FROM compra WHERE com_codigo = ? FOR UPDATE', [id]);
  if (!c) throw new ErrorHttp(404, 'La compra no existe.');
  if (c.com_estado === 'Cancelada') throw new ErrorHttp(409, 'Una compra cancelada no se puede modificar: ya se descontaron sus unidades del inventario.');
  return c;
}

// ---------- LISTAR / VER ----------
router.get('/compras', personal, ruta(async (_req, res) => {
  res.json(await leerCompras(pool));
}));

router.get('/compras/:id', personal, ruta(async (req, res) => {
  const compra = await leerCompra(pool, idValido(req.params.id, 'La compra no existe.'));
  if (!compra) throw new ErrorHttp(404, 'La compra no existe.');
  res.json(compra);
}));

// ---------- CREAR ----------
// Cuerpo: { proveedor, fecha?, estado?, productos: [{ productoId, cantidad, precio }] }
// También acepta la forma corta de una sola línea: { proveedorId, productoId, cantidad, precio, fecha }
router.post('/compras', soloAdmin, ruta(async (req, res) => {
  const b = req.body || {};
  const lineas = Array.isArray(b.productos) ? b.productos : [{ productoId: b.productoId, cantidad: b.cantidad, precio: b.precio }];
  if (!lineas.length) throw new ErrorHttp(400, 'Agrega al menos un producto a la compra.', { campo: 'productos' });
  if (lineas.length > MAX_LINEAS) throw new ErrorHttp(400, `Una compra puede tener máximo ${MAX_LINEAS} productos.`, { campo: 'productos' });

  const idCompra = await transaccion(async (conn) => {
    // El pedido se hace a una empresa (empresa / empresaId); la empresa luego asigna el proveedor.
    // Si llega un proveedor (forma antigua), la empresa se toma de él.
    let proveedor = null;
    let empresa;
    if (b.proveedor !== undefined || b.proveedorId !== undefined) {
      proveedor = await validarProveedor(conn, b.proveedor ?? b.proveedorId);
      const [[pv]] = await conn.query('SELECT epr_id FROM proveedores WHERE prv_documento = ?', [proveedor]);
      empresa = pv.epr_id;
    } else {
      empresa = await validarEmpresa(conn, b.empresa ?? b.empresaId);
    }
    const fecha = b.fecha ? validarFecha(b.fecha) : new Date().toLocaleDateString('en-CA');
    const estado = b.estado ? validarEstado(b.estado) : (proveedor ? 'Completada' : 'En proceso');
    if (estado === 'Cancelada') throw new ErrorHttp(400, 'No se puede crear una compra ya cancelada.', { campo: 'estado' });

    const vistos = new Set();
    const listas = [];
    for (const l of lineas) {
      const producto = await validarProducto(conn, l.productoId ?? l.id);
      if (vistos.has(producto.pro_codigo)) {
        throw new ErrorHttp(400, `"${producto.pro_nombre}" está repetido: suma las cantidades en una sola línea.`, { campo: 'productos' });
      }
      vistos.add(producto.pro_codigo);
      listas.push({ producto, ...validarLinea(l) });
    }

    const [c] = await conn.query('INSERT INTO compra (prv_documento, epr_id, com_fecha, com_precio_total, com_estado) VALUES (?, ?, ?, 0, ?)', [proveedor, empresa, fecha, estado]);
    for (const l of listas) {
      // El disparador suma las unidades al inventario y recalcula com_precio_total
      await conn.query(
        'INSERT INTO detalle_compra (dco_cantidad, pro_codigo, com_codigo, dco_precio, dco_subtotal, dco_estado) VALUES (?, ?, ?, ?, ?, ?)',
        [l.cantidad, l.producto.pro_codigo, c.insertId, l.precio, l.subtotal, estado],
      );
    }
    await sincronizarEstadoStock(conn, listas.map((l) => l.producto.pro_codigo));
    return c.insertId;
  });

  res.status(201).json(await leerCompra(pool, idCompra));
}));

// ---------- ACTUALIZAR ----------
// Cancelar una compra descuenta del inventario las unidades que había sumado.
router.patch('/compras/:id', soloAdmin, ruta(async (req, res) => {
  const id = idValido(req.params.id, 'La compra no existe.');
  const b = req.body || {};

  await transaccion(async (conn) => {
    const actual = await compraEditable(conn, id);
    const cambios = {};

    if (b.proveedor !== undefined || b.proveedorId !== undefined) {
      const doc = await validarProveedor(conn, b.proveedor ?? b.proveedorId);
      const [[pv]] = await conn.query('SELECT epr_id FROM proveedores WHERE prv_documento = ?', [doc]);
      cambios.prv_documento = doc;
      cambios.epr_id = pv.epr_id;
    } else if (b.empresa !== undefined || b.empresaId !== undefined) {
      const empresa = await validarEmpresa(conn, b.empresa ?? b.empresaId);
      if (empresa !== actual.epr_id) {
        cambios.epr_id = empresa;
        cambios.prv_documento = null; // el proveedor anterior es de otra empresa: queda sin asignar
      }
    }
    if (b.fecha !== undefined) cambios.com_fecha = validarFecha(b.fecha);

    if (b.estado !== undefined) {
      const estado = validarEstado(b.estado);
      if (estado !== actual.com_estado) {
        await aplicarEstadoCompra(conn, id, estado);
        cambios.com_estado = estado;
      }
    }

    if (!Object.keys(cambios).length && !Object.keys(b).length) throw new ErrorHttp(400, 'No hay datos para guardar.');
    if (Object.keys(cambios).length) await conn.query('UPDATE compra SET ? WHERE com_codigo = ?', [cambios, id]);
  });

  res.json(await leerCompra(pool, id));
}));

// ---------- ELIMINAR ----------
router.delete('/compras/:id', soloAdmin, ruta(async (req, res) => {
  const id = idValido(req.params.id, 'La compra no existe.');
  await transaccion(async (conn) => {
    const [[c]] = await conn.query('SELECT com_estado FROM compra WHERE com_codigo = ? FOR UPDATE', [id]);
    if (!c) throw new ErrorHttp(404, 'La compra no existe.');
    if (c.com_estado !== 'Cancelada') {
      const [dets] = await conn.query(
        `SELECT d.pro_codigo, SUM(d.dco_cantidad) AS cantidad, MAX(p.pro_nombre) AS nombre
         FROM detalle_compra d JOIN productos p ON p.pro_codigo = d.pro_codigo
         WHERE d.com_codigo = ? GROUP BY d.pro_codigo`,
        [id],
      );
      for (const d of dets) await moverStock(conn, d.pro_codigo, -Number(d.cantidad), `"${d.nombre}"`);
      await sincronizarEstadoStock(conn, dets.map((d) => d.pro_codigo));
    }
    await conn.query('DELETE FROM detalle_compra WHERE com_codigo = ?', [id]); // la llave foránea no borra en cascada
    await conn.query('DELETE FROM compra WHERE com_codigo = ?', [id]);
  });
  res.json({ eliminado: true });
}));

// ---------- DETALLE: AGREGAR ----------
router.post('/compras/:id/detalles', soloAdmin, ruta(async (req, res) => {
  const id = idValido(req.params.id, 'La compra no existe.');
  const b = req.body || {};

  await transaccion(async (conn) => {
    const compra = await compraEditable(conn, id);
    const producto = await validarProducto(conn, b.productoId ?? b.id);
    const linea = validarLinea(b);
    const [[repetido]] = await conn.query('SELECT 1 AS ok FROM detalle_compra WHERE com_codigo = ? AND pro_codigo = ?', [id, producto.pro_codigo]);
    if (repetido) throw new ErrorHttp(409, `"${producto.pro_nombre}" ya está en esta compra: edita su cantidad.`, { campo: 'producto' });
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM detalle_compra WHERE com_codigo = ?', [id]);
    if (n >= MAX_LINEAS) throw new ErrorHttp(400, `Una compra puede tener máximo ${MAX_LINEAS} productos.`);

    await conn.query(
      'INSERT INTO detalle_compra (dco_cantidad, pro_codigo, com_codigo, dco_precio, dco_subtotal, dco_estado) VALUES (?, ?, ?, ?, ?, ?)',
      [linea.cantidad, producto.pro_codigo, id, linea.precio, linea.subtotal, compra.com_estado],
    );
    await sincronizarEstadoStock(conn, [producto.pro_codigo]);
  });

  res.status(201).json(await leerCompra(pool, id));
}));

// ---------- DETALLE: EDITAR ----------
// Cambiar la cantidad ajusta el inventario por la diferencia.
router.patch('/detalle-compras/:dco', soloAdmin, ruta(async (req, res) => {
  const dco = idValido(req.params.dco, 'El detalle de compra no existe.');
  const b = req.body || {};
  if (b.cantidad === undefined && b.precio === undefined) throw new ErrorHttp(400, 'No hay datos para guardar.');

  const idCompra = await transaccion(async (conn) => {
    const [[d]] = await conn.query(
      `SELECT d.com_codigo, d.pro_codigo, d.dco_cantidad, d.dco_precio, p.pro_nombre
       FROM detalle_compra d JOIN productos p ON p.pro_codigo = d.pro_codigo WHERE d.dco_id = ?`,
      [dco],
    );
    if (!d) throw new ErrorHttp(404, 'El detalle de compra no existe.');
    await compraEditable(conn, d.com_codigo);

    const linea = validarLinea({ cantidad: b.cantidad ?? d.dco_cantidad, precio: b.precio ?? d.dco_precio });
    await moverStock(conn, d.pro_codigo, linea.cantidad - d.dco_cantidad, `"${d.pro_nombre}"`);
    await conn.query('UPDATE detalle_compra SET dco_cantidad = ?, dco_precio = ?, dco_subtotal = ? WHERE dco_id = ?', [linea.cantidad, linea.precio, linea.subtotal, dco]);
    await sincronizarEstadoStock(conn, [d.pro_codigo]);
    return d.com_codigo;
  });

  res.json(await leerCompra(pool, idCompra));
}));

// ---------- DETALLE: QUITAR ----------
router.delete('/detalle-compras/:dco', soloAdmin, ruta(async (req, res) => {
  const dco = idValido(req.params.dco, 'El detalle de compra no existe.');

  const idCompra = await transaccion(async (conn) => {
    const [[d]] = await conn.query(
      `SELECT d.com_codigo, d.pro_codigo, d.dco_cantidad, p.pro_nombre
       FROM detalle_compra d JOIN productos p ON p.pro_codigo = d.pro_codigo WHERE d.dco_id = ?`,
      [dco],
    );
    if (!d) throw new ErrorHttp(404, 'El detalle de compra no existe.');
    await compraEditable(conn, d.com_codigo);
    const [[{ n }]] = await conn.query('SELECT COUNT(*) AS n FROM detalle_compra WHERE com_codigo = ?', [d.com_codigo]);
    if (n <= 1) throw new ErrorHttp(409, 'Una compra debe tener al menos un producto. Si ya no la necesitas, elimina o cancela la compra completa.');

    await moverStock(conn, d.pro_codigo, -d.dco_cantidad, `"${d.pro_nombre}"`);
    await conn.query('DELETE FROM detalle_compra WHERE dco_id = ?', [dco]);
    await sincronizarEstadoStock(conn, [d.pro_codigo]);
    return d.com_codigo;
  });

  res.json(await leerCompra(pool, idCompra));
}));

export default router;
