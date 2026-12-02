// Pasa los productos que estaban en json-server (Json/inicio_sesion.json) a la base de datos MySQL.
// Se puede repetir sin problema: los productos que ya existen (mismo código) se omiten.
// Uso:  npm run importar-productos
//       npm run importar-productos -- ruta/al/archivo.json
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { pool, transaccion } from '../db.js';
import { migrar } from './migrate.js';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', '..');
const archivo = process.argv[2] ? path.resolve(process.argv[2]) : path.join(raiz, 'Json', 'inicio_sesion.json');

if (!fs.existsSync(archivo)) {
  console.error(`No se encontró el archivo ${archivo}`);
  process.exit(1);
}
const lista = JSON.parse(fs.readFileSync(archivo, 'utf8')).productos;
if (!Array.isArray(lista) || !lista.length) {
  console.log('El archivo no tiene productos para importar.');
  process.exit(0);
}

await migrar(); // asegura las columnas nuevas (código, activo, imagen grande)

async function buscarOCrear(conn, tabla, colId, colNombre, nombre) {
  const [f] = await conn.query(`SELECT ${colId} AS id FROM ${tabla} WHERE LOWER(${colNombre}) = LOWER(?) LIMIT 1`, [nombre]);
  if (f.length) return f[0].id;
  const [r] = await conn.query(`INSERT INTO ${tabla} (${colNombre}) VALUES (?)`, [nombre]);
  return r.insertId;
}

// "celulares" -> "Celulares"
const capitalizar = (t) => (t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : 'Otros');

let creados = 0;
let omitidos = 0;
for (const p of lista) {
  const sku = String(p.codigo || '').trim();
  const nombre = String(p.nombre || '').trim();
  if (!sku || !nombre) { omitidos += 1; continue; }

  const hecho = await transaccion(async (conn) => {
    const [ya] = await conn.query('SELECT 1 FROM productos WHERE LOWER(pro_sku) = LOWER(?) LIMIT 1', [sku]);
    if (ya.length) return false;

    const stock = Math.max(0, Math.round(Number(p.stock) || 0));
    const categoria = await buscarOCrear(conn, 'categoria', 'cat_codigo', 'cat_nombre', capitalizar(String(p.categoria || '').trim()));
    const marca = await buscarOCrear(conn, 'marca', 'mar_id', 'mar_nombre', String(p.marca || '').trim() || 'Sin marca');
    const activo = String(p.estado || '').toLowerCase() === 'inactivo' ? 0 : 1;

    const [r] = await conn.query(
      `INSERT INTO productos (pro_sku, pro_nombre, pro_descripcion, pro_precio, pro_imagen, cat_codigo, mar_id, pro_estado, pro_activo)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [sku, nombre.slice(0, 100), String(p.descripcion || '').slice(0, 500), Math.round(Number(p.precio) || 0),
        String(p.imagen || ''), categoria, marca, stock > 0 ? 'Disponible' : 'Agotado', activo],
    );
    await conn.query(
      'INSERT INTO inventario (inv_stock_maximo, inv_stock_minimo, pro_codigo, inv_stock, inv_estado) VALUES (?, 5, ?, ?, ?)',
      [Math.max(100, stock), r.insertId, stock, stock > 0 ? 'Disponible' : 'Agotado'],
    );
    return true;
  });
  if (hecho) { creados += 1; console.log(`  + ${sku}  ${nombre}`); } else omitidos += 1;
}

console.log(`\nListo: ${creados} producto(s) importados, ${omitidos} omitido(s) (ya existían o venían incompletos).`);
await pool.end();
