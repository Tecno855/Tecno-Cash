// Inventario: consulta con datos del producto y ajuste de stock / mínimos / máximos (pantalla "Gestión de inventario").
// La creación y el borrado siguen en el CRUD genérico; la fila de inventario nace al crear el producto.
import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';
import { sincronizarEstadoStock } from './productos.js';

const router = Router();
const personal = requiereRol('Administrador', 'Empleado');

const SQL = `
  SELECT i.inv_codigo, i.pro_codigo, i.inv_stock, i.inv_stock_minimo, i.inv_stock_maximo, i.inv_estado,
         p.pro_sku, p.pro_nombre, p.pro_activo, c.cat_nombre
  FROM inventario i
  JOIN productos p ON p.pro_codigo = i.pro_codigo
  JOIN categoria c ON c.cat_codigo = p.cat_codigo`;

const forma = (f) => ({
  id: f.inv_codigo,
  productoId: f.pro_codigo,
  codigo: f.pro_sku || String(f.pro_codigo),
  producto: f.pro_nombre,
  categoria: f.cat_nombre,
  stock: f.inv_stock,
  stockMinimo: f.inv_stock_minimo,
  stockMaximo: f.inv_stock_maximo,
  estado: f.inv_estado,
  activo: Boolean(f.pro_activo),
});

const entero = (v, nombre) => {
  const n = Number(v);
  if (v === '' || v === null || !Number.isInteger(n) || n < 0 || n > 1_000_000) {
    throw new ErrorHttp(400, `${nombre} debe ser un número entero igual o mayor a 0.`);
  }
  return n;
};

router.get('/inventario-detalle', personal, ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL} ORDER BY p.pro_nombre`);
  res.json(filas.map(forma));
}));

// Tiene prioridad sobre el PATCH del CRUD genérico: además de guardar, deja coherente el estado
router.patch('/inventario/:id', personal, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const b = req.body || {};
  if (b.stock === undefined && b.stockMinimo === undefined && b.stockMaximo === undefined) {
    throw new ErrorHttp(400, 'No hay datos para guardar.');
  }

  await transaccion(async (conn) => {
    const [[actual]] = await conn.query('SELECT * FROM inventario WHERE inv_codigo = ? FOR UPDATE', [id]);
    if (!actual) throw new ErrorHttp(404, 'Ese registro de inventario no existe.');

    const stock = b.stock !== undefined ? entero(b.stock, 'El stock') : actual.inv_stock;
    const minimo = b.stockMinimo !== undefined ? entero(b.stockMinimo, 'El stock mínimo') : actual.inv_stock_minimo;
    const maximo = b.stockMaximo !== undefined ? entero(b.stockMaximo, 'El stock máximo') : actual.inv_stock_maximo;
    if (minimo > maximo) throw new ErrorHttp(400, 'El stock mínimo no puede ser mayor que el máximo.');
    if (stock > maximo) throw new ErrorHttp(400, `El stock (${stock}) supera el máximo permitido (${maximo}). Sube el máximo primero.`);

    await conn.query(
      'UPDATE inventario SET inv_stock = ?, inv_stock_minimo = ?, inv_stock_maximo = ?, inv_estado = ? WHERE inv_codigo = ?',
      [stock, minimo, maximo, stock > 0 ? 'Disponible' : 'Agotado', id],
    );
    await sincronizarEstadoStock(conn, [actual.pro_codigo]);
  });

  const [[f]] = await pool.query(`${SQL} WHERE i.inv_codigo = ?`, [id]);
  res.json(forma(f));
}));

export default router;
