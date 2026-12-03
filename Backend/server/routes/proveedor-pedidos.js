// Pedidos de compra de la parte proveedora.
//  - La EMPRESA proveedora (pantalla "Pedidos de compra") ve los pedidos que le hizo la tienda y se los
//    asigna a uno de sus proveedores registrados.
//  - El PROVEEDOR (pantalla "Despachos") ve solo los pedidos que la empresa le asignó y actualiza su estado.
import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol, soloEmpresaProveedora, soloProveedorPersona } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';
import { aplicarEstadoCompra } from './compras.js';

const router = Router();
const cualquieraDeLaParteProveedora = requiereRol('EmpresaProveedora');

// Estados que puede poner el proveedor desde "Despachos" (solo avanza: un pedido cerrado no se reabre)
const ESTADOS_DESPACHO = ['Completada', 'Cancelada'];

async function leerPedidos(donde, params) {
  const [compras] = await pool.query(
    `SELECT c.com_codigo, c.prv_documento, c.com_fecha, c.com_precio_total, c.com_estado,
            pr.prv_nombre, pr.prv_apellido
     FROM compra c
     LEFT JOIN proveedores pr ON pr.prv_documento = c.prv_documento
     WHERE ${donde}
     ORDER BY c.com_codigo DESC`,
    params,
  );
  if (!compras.length) return [];
  const [detalles] = await pool.query(
    `SELECT d.com_codigo, d.pro_codigo, p.pro_nombre, p.pro_sku, d.dco_cantidad, d.dco_precio, d.dco_subtotal, d.dco_estado
     FROM detalle_compra d JOIN productos p ON p.pro_codigo = d.pro_codigo
     WHERE d.com_codigo IN (?) ORDER BY d.dco_id`,
    [compras.map((c) => c.com_codigo)],
  );
  const porCompra = new Map();
  for (const d of detalles) {
    if (!porCompra.has(d.com_codigo)) porCompra.set(d.com_codigo, []);
    porCompra.get(d.com_codigo).push({
      codigo: d.pro_sku || String(d.pro_codigo),
      producto: d.pro_nombre,
      cantidad: d.dco_cantidad,
      precio: Number(d.dco_precio),
      subtotal: Number(d.dco_subtotal),
      estado: d.dco_estado,
    });
  }
  return compras.map((c) => ({
    id: c.com_codigo,
    fecha: c.com_fecha,
    estado: c.com_estado,
    total: c.com_precio_total,
    prv_documento: c.prv_documento ? String(c.prv_documento) : '',
    contacto: c.prv_documento ? `${c.prv_nombre} ${c.prv_apellido}`.trim() : '',
    productos: porCompra.get(c.com_codigo) || [],
  }));
}

// LISTAR. Empresa: todos los pedidos de la empresa (asignados o no). Proveedor: solo los que le asignaron.
router.get('/proveedor/pedidos', cualquieraDeLaParteProveedora, ruta(async (req, res) => {
  const sesion = req.sesion;
  if (sesion.documento) {
    return res.json(await leerPedidos('c.prv_documento = ? AND c.epr_id = ?', [sesion.documento, sesion.id]));
  }
  res.json(await leerPedidos('c.epr_id = ?', [sesion.id]));
}));

// ASIGNAR (empresa): { proveedor: documento } elige a quién va el pedido; { proveedor: null } lo deja sin asignar.
router.patch('/proveedor/pedidos/:id/asignar', soloEmpresaProveedora, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const bruto = req.body?.proveedor;
  const documento = bruto === null || bruto === '' || bruto === undefined ? null : String(bruto).trim();
  if (documento !== null && !/^\d{6,12}$/.test(documento)) throw new ErrorHttp(400, 'Elige un proveedor válido.', { campo: 'proveedor' });

  await transaccion(async (conn) => {
    const [[compra]] = await conn.query('SELECT com_estado, epr_id FROM compra WHERE com_codigo = ? FOR UPDATE', [id]);
    if (!compra || compra.epr_id !== req.sesion.id) throw new ErrorHttp(404, 'Ese pedido no existe.');
    if (compra.com_estado !== 'En proceso') throw new ErrorHttp(409, 'Solo se pueden asignar pedidos que están en proceso.');
    if (documento !== null) {
      const [[pv]] = await conn.query('SELECT 1 AS ok FROM proveedores WHERE prv_documento = ? AND epr_id = ?', [documento, req.sesion.id]);
      if (!pv) throw new ErrorHttp(400, 'Ese proveedor no está registrado en tu empresa.', { campo: 'proveedor' });
    }
    await conn.query('UPDATE compra SET prv_documento = ? WHERE com_codigo = ?', [documento, id]);
  });

  const [pedido] = await leerPedidos('c.com_codigo = ?', [id]);
  res.json(pedido);
}));

// ACTUALIZAR ESTADO (proveedor asignado): { estado: 'Completada' | 'Cancelada' }
router.patch('/proveedor/pedidos/:id', soloProveedorPersona, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const estado = String(req.body?.estado ?? '').trim();
  if (!ESTADOS_DESPACHO.includes(estado)) throw new ErrorHttp(400, 'El estado debe ser Completada o Cancelada.', { campo: 'estado' });

  await transaccion(async (conn) => {
    const [[compra]] = await conn.query('SELECT com_estado, prv_documento, epr_id FROM compra WHERE com_codigo = ? FOR UPDATE', [id]);
    if (!compra || compra.epr_id !== req.sesion.id || String(compra.prv_documento) !== String(req.sesion.documento)) {
      throw new ErrorHttp(404, 'Ese pedido no está asignado a ti.');
    }
    if (compra.com_estado !== 'En proceso') throw new ErrorHttp(409, `Este pedido ya está ${compra.com_estado.toLowerCase()}; no se puede cambiar.`);
    await aplicarEstadoCompra(conn, id, estado);
  });

  const [pedido] = await leerPedidos('c.com_codigo = ?', [id]);
  res.json(pedido);
}));

export default router;
