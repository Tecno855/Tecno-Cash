import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol, soloEmpresaProveedora } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido } from '../utils/util.js';
import bcrypt from 'bcryptjs';

const router = Router();
const ESTADOS = ['Disponible', 'Ocupado', 'En descanso'];
const soloAdmin = requiereRol('Administrador');
const soloProveedor = soloEmpresaProveedora;

const SQL_PROVEEDORES = `
  SELECT pv.prv_documento, pv.prv_nombre, pv.prv_apellido, pv.prv_correo, pv.epr_id, pv.prv_estado, ep.epr_nombre,
         (SELECT COUNT(*) FROM compra c WHERE c.prv_documento = pv.prv_documento) AS compras
  FROM proveedores pv
  JOIN empresa_proveedor ep ON ep.epr_id = pv.epr_id`;

const forma = (f) => ({
  documento: String(f.prv_documento),
  nombre: f.prv_nombre,
  apellido: f.prv_apellido,
  correo: f.prv_correo,
  epr_id: f.epr_id,
  empresa: f.epr_nombre,
  estado: f.prv_estado,
  compras: f.compras,
});

async function validar(b, { creando }) {
  const datos = {};
  if (creando) {
    const documento = String(b.documento || '').trim();
    if (!/^\d{6,12}$/.test(documento)) throw new ErrorHttp(400, 'El documento debe tener entre 6 y 12 números.', { campo: 'documento' });
    datos.prv_documento = documento;
  }
  if (creando || b.nombre !== undefined) {
    const v = String(b.nombre || '').trim();
    if (!v || v.length > 50) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 50 caracteres).', { campo: 'nombre' });
    datos.prv_nombre = v;
  }
  if (creando || b.apellido !== undefined) {
    const v = String(b.apellido || '').trim();
    if (!v || v.length > 60) throw new ErrorHttp(400, 'El apellido es obligatorio (máximo 60 caracteres).', { campo: 'apellido' });
    datos.prv_apellido = v;
  }
  if (creando || b.correo !== undefined) {
    const v = String(b.correo || '').trim().toLowerCase();
    if (!emailValido(v) || v.length > 50) throw new ErrorHttp(400, 'Escribe un correo válido (máximo 50 caracteres).', { campo: 'correo' });
    datos.prv_correo = v;
  }
  if (creando || b.epr_id !== undefined) {
    const id = Number(b.epr_id);
    const [e] = await pool.query('SELECT 1 FROM empresa_proveedor WHERE epr_id = ?', [id]);
    if (!e.length) throw new ErrorHttp(400, 'Elige una empresa proveedora válida.', { campo: 'epr_id' });
    datos.epr_id = id;
  }
  if (creando || b.estado !== undefined) {
    const v = b.estado || 'Disponible';
    if (!ESTADOS.includes(v)) throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
    datos.prv_estado = v;
  }
  return datos;
}

async function comprobarDuplicados(datos, documentoActual) {
  if (datos.prv_documento) {
    const [d] = await pool.query('SELECT 1 FROM proveedores WHERE prv_documento = ?', [datos.prv_documento]);
    if (d.length) throw new ErrorHttp(409, 'Ya existe un proveedor con ese documento.', { campo: 'documento' });
  }
  if (datos.prv_correo) {
    const [c] = await pool.query('SELECT 1 FROM proveedores WHERE prv_correo = ? AND prv_documento <> ?', [datos.prv_correo, documentoActual || '0']);
    if (c.length) throw new ErrorHttp(409, 'Ya existe un proveedor con ese correo.', { campo: 'correo' });
  }
}

router.get('/proveedores', soloAdmin, ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL_PROVEEDORES} ORDER BY pv.prv_nombre, pv.prv_apellido`);
  res.json(filas.map(forma));
}));

router.get('/proveedor/contactos', soloProveedor, ruta(async (req, res) => {
  const [filas] = await pool.query(
    `SELECT prv_documento, prv_nombre, prv_apellido, prv_correo, epr_id, prv_estado
     FROM proveedores
     WHERE epr_id = ?
     ORDER BY prv_nombre ASC`,
    [req.sesion.id],
  );
  res.json(filas);
}));

import { hashClave } from '../middleware/auth.js'; 

router.post('/proveedor/contactos', soloProveedor, ruta(async (req, res) => {
  const b = req.body || {};
  const documento = Number(b.prv_documento);
  const nombre = String(b.prv_nombre ?? '').trim();
  const apellido = String(b.prv_apellido ?? '').trim();
  const correo = String(b.prv_correo ?? '').trim();
  const password = String(b.prv_password ?? '');
  const idEmpresa = req.sesion?.id ?? b.epr_id;

  if (!Number.isInteger(documento) || documento <= 0) {
    throw new ErrorHttp(400, 'Ingresa un documento válido.', { campo: 'prv_documento' });
  }
  if (!nombre || nombre.length > 50) {
    throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 50 caracteres).', { campo: 'prv_nombre' });
  }
  if (!apellido || apellido.length > 60) {
    throw new ErrorHttp(400, 'El apellido es obligatorio (máximo 60 caracteres).', { campo: 'prv_apellido' });
  }
  if (!correo || correo.length > 50 || !correo.includes('@')) {
    throw new ErrorHttp(400, 'Ingresa un correo válido (máximo 50 caracteres).', { campo: 'prv_correo' });
  }
  if (password.length < 6 || password.length > 100) {
    throw new ErrorHttp(400, 'La contraseña debe tener entre 6 y 100 caracteres.', { campo: 'prv_password' });
  }

  const [dup] = await pool.query(
    'SELECT 1 FROM proveedores WHERE prv_documento = ? OR prv_correo = ? LIMIT 1',
    [documento, correo],
  );
  if (dup.length) {
    throw new ErrorHttp(409, 'Ya existe un proveedor con ese documento o correo.');
  }

  const hash = hashClave(password);

  await pool.query(
    `INSERT INTO proveedores (prv_documento, prv_nombre, prv_apellido, prv_correo, epr_id, prv_estado, prv_password)
     VALUES (?, ?, ?, ?, ?, 'Disponible', ?)`,
    [documento, nombre, apellido, correo, idEmpresa, hash],
  );

  const [[creado]] = await pool.query(
    `SELECT prv_documento, prv_nombre, prv_apellido, prv_correo, epr_id, prv_estado
     FROM proveedores WHERE prv_documento = ?`,
    [documento],
  );
  res.status(201).json(creado);
}));

router.patch('/proveedor/contactos/:documento', soloProveedor, ruta(async (req, res) => {
  const doc = Number(req.params.documento);
  const estado = String(req.body?.prv_estado ?? '').trim();
  const permitidos = ['Disponible', 'Ocupado', 'En descanso'];
  if (!permitidos.includes(estado)) {
    throw new ErrorHttp(400, 'Estado de proveedor no válido.');
  }
  const [r] = await pool.query(
    'UPDATE proveedores SET prv_estado = ? WHERE prv_documento = ? AND epr_id = ?',
    [estado, doc, req.sesion.id],
  );
  if (!r.affectedRows) throw new ErrorHttp(404, 'Proveedor no encontrado.');
  res.json({ ok: true, prv_estado: estado });
}));

router.delete('/proveedor/contactos/:documento', soloProveedor, ruta(async (req, res) => {
  const doc = Number(req.params.documento);
  const [r] = await pool.query(
    'DELETE FROM proveedores WHERE prv_documento = ? AND epr_id = ?',
    [doc, req.sesion.id],
  );
  if (!r.affectedRows) throw new ErrorHttp(404, 'Proveedor no encontrado.');
  res.json({ eliminado: true });
}));

router.post('/proveedores', soloAdmin, ruta(async (req, res) => {
  const datos = await validar(req.body || {}, { creando: true });
  await comprobarDuplicados(datos);
  await pool.query('INSERT INTO proveedores SET ?', [datos]);
  const [[f]] = await pool.query(`${SQL_PROVEEDORES} WHERE pv.prv_documento = ?`, [datos.prv_documento]);
  res.status(201).json(forma(f));
}));

router.patch('/proveedores/:documento', soloAdmin, ruta(async (req, res) => {
  const documento = String(req.params.documento);
  const [[existe]] = await pool.query('SELECT 1 AS ok FROM proveedores WHERE prv_documento = ?', [documento]);
  if (!existe) throw new ErrorHttp(404, 'El proveedor no existe.');
  const datos = await validar(req.body || {}, { creando: false }); // el documento no se cambia: lo usan las compras
  await comprobarDuplicados(datos, documento);
  if (Object.keys(datos).length) await pool.query('UPDATE proveedores SET ? WHERE prv_documento = ?', [datos, documento]);
  const [[f]] = await pool.query(`${SQL_PROVEEDORES} WHERE pv.prv_documento = ?`, [documento]);
  res.json(forma(f));
}));

router.delete('/proveedores/:documento', soloAdmin, ruta(async (req, res) => {
  const documento = String(req.params.documento);
  const [[f]] = await pool.query(`${SQL_PROVEEDORES} WHERE pv.prv_documento = ?`, [documento]);
  if (!f) throw new ErrorHttp(404, 'El proveedor no existe.');
  if (f.compras > 0) {
    throw new ErrorHttp(409, `Este proveedor tiene ${f.compras} compra(s) registradas, no se puede eliminar. Puedes cambiar su estado a "En descanso".`);
  }
  await pool.query('DELETE FROM proveedores WHERE prv_documento = ?', [documento]);
  res.json({ eliminado: true });
}));

export default router;
