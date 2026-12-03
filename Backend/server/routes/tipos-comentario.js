// Tipos de comentario (Queja, Reclamo, Pregunta...). Pantalla: Gestión de tipos de comentario.
import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';

const router = Router();
const soloAdmin = requiereRol('Administrador');

// La pantalla trabaja con tco_id / tco_nombre; también se devuelve id / nombre
const forma = (f) => ({ id: f.tco_id, nombre: f.tco_nombre, tco_id: f.tco_id, tco_nombre: f.tco_nombre });

const leer = async (id) => {
  const [[f]] = await pool.query('SELECT * FROM tipo_comentarios WHERE tco_id = ?', [id]);
  return f ? forma(f) : null;
};

function nombreValido(body) {
  const v = String(body?.tco_nombre ?? body?.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!v) throw new ErrorHttp(400, 'El nombre del tipo de comentario no puede estar vacío.', { campo: 'nombre' });
  if (v.length > 50) throw new ErrorHttp(400, 'El nombre no puede superar los 50 caracteres.', { campo: 'nombre' });
  return v;
}

async function comprobarLibre(nombre, idActual = 0) {
  const [r] = await pool.query('SELECT 1 FROM tipo_comentarios WHERE tco_nombre = ? AND tco_id <> ? LIMIT 1', [nombre, idActual]);
  if (r.length) throw new ErrorHttp(409, 'Ya existe un tipo de comentario con ese nombre.', { campo: 'nombre' });
}

// Lectura pública: el formulario de comentarios del cliente arma sus opciones con esta lista
router.get('/tipo_comentarios', ruta(async (_req, res) => {
  const [filas] = await pool.query('SELECT * FROM tipo_comentarios ORDER BY tco_id');
  res.json(filas.map(forma));
}));

router.post('/tipo_comentarios', soloAdmin, ruta(async (req, res) => {
  const nombre = nombreValido(req.body);
  await comprobarLibre(nombre);
  const [r] = await pool.query('INSERT INTO tipo_comentarios (tco_nombre) VALUES (?)', [nombre]);
  res.status(201).json(await leer(r.insertId));
}));

router.patch('/tipo_comentarios/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  if (!(await leer(id))) throw new ErrorHttp(404, 'El tipo de comentario no existe.');
  const nombre = nombreValido(req.body);
  await comprobarLibre(nombre, id);
  await pool.query('UPDATE tipo_comentarios SET tco_nombre = ? WHERE tco_id = ?', [nombre, id]);
  res.json(await leer(id));
}));

router.delete('/tipo_comentarios/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  if (!(await leer(id))) throw new ErrorHttp(404, 'El tipo de comentario no existe.');
  const [[uso]] = await pool.query('SELECT COUNT(*) AS n FROM comentarios WHERE tco_id = ?', [id]);
  if (uso.n > 0) {
    throw new ErrorHttp(409, `No se puede eliminar: ${uso.n} comentario(s) usan este tipo.`);
  }
  await pool.query('DELETE FROM tipo_comentarios WHERE tco_id = ?', [id]);
  res.json({ eliminado: true });
}));

export default router;
