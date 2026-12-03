// Productos de una empresa proveedora (panel "Portal Proveedor"). Cada empresa solo ve y toca los suyos.
// Los productos registrados aquí quedan INACTIVOS en la tienda hasta que el personal los active
// (Gestión de productos), así un proveedor no publica nada por su cuenta.
import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { soloEmpresaProveedora } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';
import { buscarOCrear, sincronizarEstadoStock } from './productos.js';

const router = Router();
const soloProveedor = soloEmpresaProveedora;
const STOCK_MAXIMO_BASE = 100;
const STOCK_MINIMO_BASE = 5;

const SQL = `
  SELECT p.pro_codigo, p.pro_sku, p.pro_nombre, p.pro_descripcion, p.pro_precio, p.pro_activo,
         c.cat_nombre, COALESCE(i.inv_stock, 0) AS stock
  FROM productos p
  JOIN categoria c ON c.cat_codigo = p.cat_codigo
  LEFT JOIN inventario i ON i.pro_codigo = p.pro_codigo`;

// Inactivo = la tienda aún no lo publica (o lo retiró): se muestra como "Pendiente" / "Descontinuado"
function estadoDe(f, publicadoAlgunaVez) {
  if (!f.pro_activo) return publicadoAlgunaVez ? 'Descontinuado' : 'Pendiente';
  return f.stock > 0 ? 'Disponible' : 'Agotado';
}

const forma = (f, usado) => ({
  id: f.pro_codigo,
  codigo: f.pro_sku || String(f.pro_codigo),
  nombre: f.pro_nombre,
  categoria: f.cat_nombre,
  precio: f.pro_precio,
  stock: f.stock,
  descripcion: f.pro_descripcion,
  estado: estadoDe(f, usado),
});

// "Descontinuado" si el producto ya tuvo ventas o compras; si nunca se movió, está pendiente de publicar
async function conUso(conn, filas) {
  if (!filas.length) return [];
  const ids = filas.map((f) => f.pro_codigo);
  const [usados] = await conn.query(
    `SELECT pro_codigo FROM detalle_venta WHERE pro_codigo IN (?) UNION SELECT pro_codigo FROM detalle_compra WHERE pro_codigo IN (?)`,
    [ids, ids],
  );
  const set = new Set(usados.map((u) => u.pro_codigo));
  return filas.map((f) => forma(f, set.has(f.pro_codigo)));
}

async function buscarPropio(conn, codigo, idEmpresa) {
  const [[f]] = await conn.query(`${SQL} WHERE p.epr_id = ? AND LOWER(p.pro_sku) = LOWER(?)`, [idEmpresa, codigo]);
  if (!f) throw new ErrorHttp(404, 'Ese producto no existe en tu catálogo.');
  return f;
}

const entero = (v, campo, mensaje) => {
  const n = Number(v);
  if (v === '' || v === null || !Number.isInteger(n) || n < 0 || n > 1_000_000) throw new ErrorHttp(400, mensaje, { campo });
  return n;
};

router.get('/proveedor/productos', soloProveedor, ruta(async (req, res) => {
  const [filas] = await pool.query(`${SQL} WHERE p.epr_id = ? ORDER BY p.pro_codigo DESC`, [req.sesion.id]);
  res.json(await conUso(pool, filas));
}));

router.post('/proveedor/productos', soloProveedor, ruta(async (req, res) => {
  const b = req.body || {};
  const codigo = String(b.codigo ?? '').trim();
  const nombre = String(b.nombre ?? '').trim();
  const categoria = String(b.categoria ?? '').trim();
  const descripcion = String(b.descripcion ?? '').trim();
  if (!codigo || codigo.length > 30) throw new ErrorHttp(400, 'El código es obligatorio (máximo 30 caracteres).', { campo: 'codigo' });
  if (!nombre || nombre.length > 100) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 100 caracteres).', { campo: 'nombre' });
  if (!categoria || categoria.length > 250) throw new ErrorHttp(400, 'La categoría es obligatoria.', { campo: 'categoria' });
  if (descripcion.length > 500) throw new ErrorHttp(400, 'La descripción no puede superar los 500 caracteres.', { campo: 'descripcion' });
  const precio = Number(b.precio);
  if (!Number.isFinite(precio) || precio < 0 || precio > 2_000_000_000) throw new ErrorHttp(400, 'Ingresa un precio válido.', { campo: 'precio' });
  const stock = entero(b.stock, 'stock', 'El stock debe ser un número entero igual o mayor a 0.');

  await transaccion(async (conn) => {
    const [dupSku] = await conn.query('SELECT 1 FROM productos WHERE LOWER(pro_sku) = LOWER(?) LIMIT 1', [codigo]);
    if (dupSku.length) throw new ErrorHttp(409, 'Ya existe un producto con ese código.', { campo: 'codigo' });
    const [dupNom] = await conn.query('SELECT 1 FROM productos WHERE LOWER(pro_nombre) = LOWER(?) LIMIT 1', [nombre]);
    if (dupNom.length) throw new ErrorHttp(409, 'Ya existe un producto con ese nombre.', { campo: 'nombre' });

    const catId = await buscarOCrear(conn, 'categoria', 'cat_codigo', 'cat_nombre', categoria);
    const marId = await buscarOCrear(conn, 'marca', 'mar_id', 'mar_nombre', 'Sin marca');
    const [r] = await conn.query(
      `INSERT INTO productos (pro_sku, pro_nombre, pro_descripcion, pro_precio, pro_imagen, cat_codigo, mar_id, pro_estado, pro_activo, epr_id)
       VALUES (?, ?, ?, ?, '', ?, ?, ?, 0, ?)`,
      [codigo, nombre, descripcion, Math.round(precio), catId, marId, stock > 0 ? 'Disponible' : 'Agotado', req.sesion.id],
    );
    await conn.query(
      'INSERT INTO inventario (inv_stock_maximo, inv_stock_minimo, pro_codigo, inv_stock, inv_estado) VALUES (?, ?, ?, ?, ?)',
      [Math.max(STOCK_MAXIMO_BASE, stock), STOCK_MINIMO_BASE, r.insertId, stock, stock > 0 ? 'Disponible' : 'Agotado'],
    );
  });
  const [[f]] = await pool.query(`${SQL} WHERE p.epr_id = ? AND LOWER(p.pro_sku) = LOWER(?)`, [req.sesion.id, codigo]);
  res.status(201).json((await conUso(pool, [f]))[0]);
}));

router.patch('/proveedor/productos/:codigo', soloProveedor, ruta(async (req, res) => {
  const b = req.body || {};
  const codigo = req.params.codigo;
  await transaccion(async (conn) => {
    const actual = await buscarPropio(conn, codigo, req.sesion.id);
    const id = actual.pro_codigo;
    const cambios = {};

    if (b.nombre !== undefined) {
      const v = String(b.nombre).trim();
      if (!v || v.length > 100) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 100 caracteres).', { campo: 'nombre' });
      cambios.pro_nombre = v;
    }
    if (b.descripcion !== undefined) {
      const v = String(b.descripcion).trim();
      if (v.length > 500) throw new ErrorHttp(400, 'La descripción no puede superar los 500 caracteres.', { campo: 'descripcion' });
      cambios.pro_descripcion = v;
    }
    if (b.precio !== undefined) {
      const v = Number(b.precio);
      if (!Number.isFinite(v) || v < 0 || v > 2_000_000_000) throw new ErrorHttp(400, 'Ingresa un precio válido.', { campo: 'precio' });
      cambios.pro_precio = Math.round(v);
    }
    if (b.categoria !== undefined) {
      const v = String(b.categoria).trim();
      if (!v) throw new ErrorHttp(400, 'La categoría es obligatoria.', { campo: 'categoria' });
      cambios.cat_codigo = await buscarOCrear(conn, 'categoria', 'cat_codigo', 'cat_nombre', v);
    }

    let stock = b.stock !== undefined ? entero(b.stock, 'stock', 'El stock debe ser un número entero igual o mayor a 0.') : undefined;

    if (b.estado !== undefined) {
      if (b.estado === 'Descontinuado') cambios.pro_activo = 0;
      else if (b.estado === 'Agotado') stock = 0;
      else if (b.estado === 'Disponible') {
        const stockFinal = stock ?? actual.stock;
        if (!actual.pro_activo) throw new ErrorHttp(409, 'La tienda debe activar este producto antes de ponerlo disponible.');
        if (stockFinal <= 0) throw new ErrorHttp(409, 'Para ponerlo disponible primero actualiza el stock.');
      } else throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
    }

    if (Object.keys(cambios).length) await conn.query('UPDATE productos SET ? WHERE pro_codigo = ?', [cambios, id]);

    if (stock !== undefined) {
      const [[inv]] = await conn.query('SELECT inv_stock_maximo FROM inventario WHERE pro_codigo = ? FOR UPDATE', [id]);
      if (inv) {
        await conn.query('UPDATE inventario SET inv_stock = ?, inv_stock_maximo = ? WHERE pro_codigo = ?', [stock, Math.max(inv.inv_stock_maximo, stock), id]);
      } else {
        await conn.query(
          'INSERT INTO inventario (inv_stock_maximo, inv_stock_minimo, pro_codigo, inv_stock, inv_estado) VALUES (?, ?, ?, ?, ?)',
          [Math.max(STOCK_MAXIMO_BASE, stock), STOCK_MINIMO_BASE, id, stock, 'Disponible'],
        );
      }
      await sincronizarEstadoStock(conn, [id]);
    }
  });
  const [[f]] = await pool.query(`${SQL} WHERE p.epr_id = ? AND LOWER(p.pro_sku) = LOWER(?)`, [req.sesion.id, req.params.codigo]);
  res.json((await conUso(pool, [f]))[0]);
}));

router.delete('/proveedor/productos/:codigo', soloProveedor, ruta(async (req, res) => {
  const f = await buscarPropio(pool, req.params.codigo, req.sesion.id);
  const [[uso]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM detalle_venta WHERE pro_codigo = ?) AS ventas,
            (SELECT COUNT(*) FROM detalle_compra WHERE pro_codigo = ?) AS compras`,
    [f.pro_codigo, f.pro_codigo],
  );
  if (uso.ventas || uso.compras) {
    throw new ErrorHttp(409, 'Este producto ya tiene ventas o compras registradas, no se puede eliminar. Márcalo como "Descontinuado".');
  }
  await pool.query('DELETE FROM productos WHERE pro_codigo = ?', [f.pro_codigo]); // el inventario se borra en cascada
  res.json({ eliminado: true });
}));

export default router;
