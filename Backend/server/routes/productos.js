import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';

const router = Router();
const personal = requiereRol('Administrador', 'Empleado');
const STOCK_MAXIMO_BASE = 100; // tope por defecto del inventario (la base lo exige en cada producto)
const STOCK_MINIMO_BASE = 5;

// Producto + categoría + marca + existencias (el stock vive en la tabla inventario)
const SQL_PRODUCTOS = `
  SELECT p.pro_codigo, p.pro_sku, p.pro_nombre, p.pro_descripcion, p.pro_precio, p.pro_imagen, p.pro_activo,
         c.cat_codigo, c.cat_nombre, m.mar_id, m.mar_nombre, COALESCE(i.inv_stock, 0) AS stock
  FROM productos p
  JOIN categoria c ON c.cat_codigo = p.cat_codigo
  JOIN marca m ON m.mar_id = p.mar_id
  LEFT JOIN inventario i ON i.pro_codigo = p.pro_codigo`;

// Misma forma que tenían los productos del JSON (id, codigo, nombre, categoria, marca, precio, stock...)
const forma = (f) => ({
  id: f.pro_codigo,
  codigo: f.pro_sku || String(f.pro_codigo),
  nombre: f.pro_nombre,
  descripcion: f.pro_descripcion,
  precio: f.pro_precio,
  imagen: f.pro_imagen,
  categoria: f.cat_nombre,
  marca: f.mar_nombre,
  stock: f.stock,
  estado: f.pro_activo ? 'Activo' : 'Inactivo',
});

// Busca la categoría/marca por nombre y la crea si no existe (en la pantalla se escriben como texto)
export async function buscarOCrear(conn, tabla, colId, colNombre, nombre) {
  const [filas] = await conn.query(`SELECT ${colId} AS id FROM ${tabla} WHERE LOWER(${colNombre}) = LOWER(?) LIMIT 1`, [nombre]);
  if (filas.length) return filas[0].id;
  const [r] = await conn.query(`INSERT INTO ${tabla} (${colNombre}) VALUES (?)`, [nombre]);
  return r.insertId;
}

// Deja inventario y producto con el estado que corresponde al stock actual
export async function sincronizarEstadoStock(conn, productoIds) {
  const ids = [...new Set(productoIds)].filter(Boolean);
  if (!ids.length) return;
  await conn.query(
    `UPDATE inventario SET inv_estado = IF(inv_stock > 0, 'Disponible', 'Agotado') WHERE pro_codigo IN (?)`,
    [ids],
  );
  await conn.query(
    `UPDATE productos p JOIN inventario i ON i.pro_codigo = p.pro_codigo
     SET p.pro_estado = IF(i.inv_stock > 0, 'Disponible', 'Agotado') WHERE p.pro_codigo IN (?)`,
    [ids],
  );
}

function validar(b, { creando }) {
  const d = {};
  if (creando || b.codigo !== undefined) {
    const v = String(b.codigo ?? '').trim();
    if (!v || v.length > 30) throw new ErrorHttp(400, 'El código es obligatorio (máximo 30 caracteres).', { campo: 'codigo' });
    d.sku = v;
  }
  if (creando || b.nombre !== undefined) {
    const v = String(b.nombre ?? '').trim();
    if (!v || v.length > 100) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 100 caracteres).', { campo: 'nombre' });
    d.nombre = v;
  }
  if (creando || b.descripcion !== undefined) {
    const v = String(b.descripcion ?? '').trim();
    if (v.length > 500) throw new ErrorHttp(400, 'La descripción no puede superar los 500 caracteres.', { campo: 'descripcion' });
    d.descripcion = v;
  }
  if (creando || b.precio !== undefined) {
    const v = Number(b.precio);
    if (!Number.isFinite(v) || v < 0 || v > 2000000000) throw new ErrorHttp(400, 'Ingresa un precio válido.', { campo: 'precio' });
    d.precio = Math.round(v);
  }
  if (creando || b.stock !== undefined) {
    const v = Number(b.stock);
    if (!Number.isInteger(v) || v < 0 || v > 1000000) throw new ErrorHttp(400, 'El stock debe ser un número entero igual o mayor a 0.', { campo: 'stock' });
    d.stock = v;
  }
  if (creando || b.categoria !== undefined) {
    const v = String(b.categoria ?? '').trim();
    if (!v || v.length > 250) throw new ErrorHttp(400, 'Elige una categoría.', { campo: 'categoria' });
    d.categoria = v;
  }
  if (creando || b.marca !== undefined) {
    // La pantalla permite dejar la marca vacía: se guarda como "Sin marca"
    const v = String(b.marca ?? '').trim() || 'Sin marca';
    if (v.length > 500) throw new ErrorHttp(400, 'La marca es demasiado larga.', { campo: 'marca' });
    d.marca = v;
  }
  if (b.imagen !== undefined) {
    const v = String(b.imagen ?? '');
    if (v.length > 8_000_000) throw new ErrorHttp(400, 'La imagen es demasiado pesada.', { campo: 'imagen' });
    d.imagen = v;
  } else if (creando) {
    d.imagen = '';
  }
  if (creando || b.estado !== undefined) {
    const v = b.estado || 'Activo';
    if (!['Activo', 'Inactivo'].includes(v)) throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
    d.activo = v === 'Activo' ? 1 : 0;
  }
  return d;
}

async function comprobarSkuLibre(conn, sku, idActual) {
  const [r] = await conn.query('SELECT 1 FROM productos WHERE LOWER(pro_sku) = LOWER(?) AND pro_codigo <> ? LIMIT 1', [sku, idActual || 0]);
  if (r.length) throw new ErrorHttp(409, 'Ya existe otro producto con ese código.', { campo: 'codigo' });
}

async function leerProducto(conn, id) {
  const [[f]] = await conn.query(`${SQL_PRODUCTOS} WHERE p.pro_codigo = ?`, [id]);
  return f ? forma(f) : null;
}

// LISTAR (público: es el catálogo de la tienda)
router.get('/productos', ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL_PRODUCTOS} ORDER BY p.pro_codigo ASC`);
  res.json(filas.map(forma));
}));

router.get('/productos/:id', ruta(async (req, res) => {
  const p = await leerProducto(pool, Number(req.params.id));
  if (!p) throw new ErrorHttp(404, 'El producto no existe.');
  res.json(p);
}));

// Listas para los selectores de la pantalla de productos
router.get('/categorias', ruta(async (_req, res) => {
  const [filas] = await pool.query('SELECT cat_codigo AS id, cat_nombre AS nombre FROM categoria ORDER BY cat_nombre');
  res.json(filas);
}));

router.get('/marcas', ruta(async (_req, res) => {
  const [filas] = await pool.query('SELECT mar_id AS id, mar_nombre AS nombre FROM marca ORDER BY mar_nombre');
  res.json(filas);
}));

// CREAR: producto + su fila de inventario en una sola transacción
router.post('/productos', personal, ruta(async (req, res) => {
  const d = validar(req.body || {}, { creando: true });
  const id = await transaccion(async (conn) => {
    await comprobarSkuLibre(conn, d.sku);
    const catId = await buscarOCrear(conn, 'categoria', 'cat_codigo', 'cat_nombre', d.categoria);
    const marId = await buscarOCrear(conn, 'marca', 'mar_id', 'mar_nombre', d.marca);
    const [r] = await conn.query(
      `INSERT INTO productos (pro_sku, pro_nombre, pro_descripcion, pro_precio, pro_imagen, cat_codigo, mar_id, pro_estado, pro_activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [d.sku, d.nombre, d.descripcion, d.precio, d.imagen, catId, marId, d.stock > 0 ? 'Disponible' : 'Agotado', d.activo],
    );
    await conn.query(
      `INSERT INTO inventario (inv_stock_maximo, inv_stock_minimo, pro_codigo, inv_stock, inv_estado) VALUES (?, ?, ?, ?, ?)`,
      [Math.max(STOCK_MAXIMO_BASE, d.stock), STOCK_MINIMO_BASE, r.insertId, d.stock, d.stock > 0 ? 'Disponible' : 'Agotado'],
    );
    return r.insertId;
  });
  res.status(201).json(await leerProducto(pool, id));
}));

// ACTUALIZAR
router.patch('/productos/:id', personal, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const d = validar(req.body || {}, { creando: false });
  await transaccion(async (conn) => {
    const [[existe]] = await conn.query('SELECT 1 AS ok FROM productos WHERE pro_codigo = ? FOR UPDATE', [id]);
    if (!existe) throw new ErrorHttp(404, 'El producto no existe.');
    if (d.sku !== undefined) await comprobarSkuLibre(conn, d.sku, id);

    const cambios = {};
    if (d.sku !== undefined) cambios.pro_sku = d.sku;
    if (d.nombre !== undefined) cambios.pro_nombre = d.nombre;
    if (d.descripcion !== undefined) cambios.pro_descripcion = d.descripcion;
    if (d.precio !== undefined) cambios.pro_precio = d.precio;
    if (d.imagen !== undefined) cambios.pro_imagen = d.imagen;
    if (d.activo !== undefined) cambios.pro_activo = d.activo;
    if (d.categoria !== undefined) cambios.cat_codigo = await buscarOCrear(conn, 'categoria', 'cat_codigo', 'cat_nombre', d.categoria);
    if (d.marca !== undefined) cambios.mar_id = await buscarOCrear(conn, 'marca', 'mar_id', 'mar_nombre', d.marca);
    if (Object.keys(cambios).length) await conn.query('UPDATE productos SET ? WHERE pro_codigo = ?', [cambios, id]);

    if (d.stock !== undefined) {
      const [[inv]] = await conn.query('SELECT inv_stock_maximo FROM inventario WHERE pro_codigo = ? FOR UPDATE', [id]);
      if (inv) {
        await conn.query('UPDATE inventario SET inv_stock = ?, inv_stock_maximo = ? WHERE pro_codigo = ?', [d.stock, Math.max(inv.inv_stock_maximo, d.stock), id]);
      } else {
        await conn.query(
          'INSERT INTO inventario (inv_stock_maximo, inv_stock_minimo, pro_codigo, inv_stock, inv_estado) VALUES (?, ?, ?, ?, ?)',
          [Math.max(STOCK_MAXIMO_BASE, d.stock), STOCK_MINIMO_BASE, id, d.stock, 'Disponible'],
        );
      }
      await sincronizarEstadoStock(conn, [id]);
    }
  });
  res.json(await leerProducto(pool, id));
}));

// ELIMINAR: si ya se vendió o se compró, la base lo impide (se sugiere desactivarlo)
router.delete('/productos/:id', personal, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const p = await leerProducto(pool, id);
  if (!p) throw new ErrorHttp(404, 'El producto no existe.');
  const [[uso]] = await pool.query(
    `SELECT (SELECT COUNT(*) FROM detalle_venta WHERE pro_codigo = ?) AS ventas,
            (SELECT COUNT(*) FROM detalle_compra WHERE pro_codigo = ?) AS compras`,
    [id, id],
  );
  if (uso.ventas || uso.compras) {
    throw new ErrorHttp(409, 'Este producto tiene ventas o compras registradas, no se puede eliminar. Puedes cambiar su estado a "Inactivo".');
  }
  await pool.query('DELETE FROM productos WHERE pro_codigo = ?', [id]); // el inventario se borra en cascada
  res.json({ eliminado: true });
}));

export default router;
