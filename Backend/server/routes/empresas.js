import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol, hashClave } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido } from '../utils/util.js';

const router = Router();
const soloAdmin = requiereRol('Administrador');

const MIN_CLAVE = 6;

// OJO: epr_password NO se selecciona: el hash nunca sale del servidor
const SQL_EMPRESAS = `
  SELECT ep.epr_id, ep.epr_nombre, ep.epr_correo, ep.epr_direccion, 
         (SELECT COUNT(*) FROM proveedores pv WHERE pv.epr_id = ep.epr_id) AS proveedores
  FROM empresa_proveedor ep`;

const forma = (f) => ({
  id: f.epr_id,
  nombre: f.epr_nombre,
  correo: f.epr_correo || '',
  direccion: f.epr_direccion,
  proveedores: f.proveedores,
});

function validar(b, { creando }) {
  const datos = {};

  if (creando || b.nombre !== undefined) {
    const v = String(b.nombre || '').trim();
    if (!v || v.length > 100) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 100 caracteres).', { campo: 'nombre' });
    datos.epr_nombre = v;
  }

  if (creando || b.correo !== undefined) {
    const v = String(b.correo || '').trim().toLowerCase();
    if (!v || !emailValido(v) || v.length > 100) {
      throw new ErrorHttp(400, 'Escribe un correo válido (máximo 100 caracteres).', { campo: 'correo' });
    }
    datos.epr_correo = v;
  }

  // Contraseña: obligatoria al crear; al editar solo se cambia si llega una nueva
  const clave = b.password ?? b.contrasena ?? b['contraseña'];
  const hayClave = clave !== undefined && clave !== null && String(clave).trim() !== '';
  if (creando && !hayClave) {
    throw new ErrorHttp(400, 'La contraseña es obligatoria al crear la empresa.', { campo: 'password' });
  }
  if (hayClave) {
    const v = String(clave).trim();
    if (v.length < MIN_CLAVE) {
      throw new ErrorHttp(400, `La contraseña debe tener al menos ${MIN_CLAVE} caracteres.`, { campo: 'password' });
    }
    datos.epr_password = hashClave(v); // se guarda encriptada
  }

  if (creando || b.direccion !== undefined) {
    const v = String(b.direccion || '').trim();
    if (!v || v.length > 250) throw new ErrorHttp(400, 'La dirección es obligatoria (máximo 250 caracteres).', { campo: 'direccion' });
    datos.epr_direccion = v;
  }

  return datos;
}

async function nombreLibre(nombre, idActual = 0) {
  const [d] = await pool.query('SELECT 1 FROM empresa_proveedor WHERE LOWER(epr_nombre) = LOWER(?) AND epr_id <> ?', [nombre, idActual]);
  if (d.length) throw new ErrorHttp(409, 'Ya existe una empresa proveedora con ese nombre.', { campo: 'nombre' });
}

async function correoLibre(correo, idActual = 0) {
  const [d] = await pool.query('SELECT 1 FROM empresa_proveedor WHERE LOWER(epr_correo) = LOWER(?) AND epr_id <> ?', [correo, idActual]);
  if (d.length) throw new ErrorHttp(409, 'Ya existe una empresa proveedora con ese correo.', { campo: 'correo' });
}

// Listar: el administrador y el empleado (el empleado la necesita para consultar de dónde viene cada proveedor)
router.get('/empresas-proveedoras', requiereRol('Administrador', 'Empleado'), ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL_EMPRESAS} ORDER BY ep.epr_nombre`);
  res.json(filas.map(forma));
}));

router.post('/empresas-proveedoras', soloAdmin, ruta(async (req, res) => {
  const datos = validar(req.body || {}, { creando: true });
  await nombreLibre(datos.epr_nombre);
  await correoLibre(datos.epr_correo);
  const [r] = await pool.query('INSERT INTO empresa_proveedor SET ?', [datos]);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ep.epr_id = ?`, [r.insertId]);
  res.status(201).json(forma(f));
}));

router.patch('/empresas-proveedoras/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[existe]] = await pool.query('SELECT 1 AS ok FROM empresa_proveedor WHERE epr_id = ?', [id]);
  if (!existe) throw new ErrorHttp(404, 'La empresa no existe.');
  const datos = validar(req.body || {}, { creando: false });
  if (datos.epr_nombre) await nombreLibre(datos.epr_nombre, id);
  if (datos.epr_correo) await correoLibre(datos.epr_correo, id);
  if (Object.keys(datos).length) await pool.query('UPDATE empresa_proveedor SET ? WHERE epr_id = ?', [datos, id]);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ep.epr_id = ?`, [id]);
  res.json(forma(f));
}));

// No se borra si tiene proveedores: la base los eliminaría en cascada y se perdería su historial
router.delete('/empresas-proveedoras/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ep.epr_id = ?`, [id]);
  if (!f) throw new ErrorHttp(404, 'La empresa no existe.');
  if (f.proveedores > 0) {
    throw new ErrorHttp(409, `Esta empresa tiene ${f.proveedores} proveedor(es) asociados. Elimínalos o muévelos a otra empresa antes de borrarla.`);
  }
  await pool.query('DELETE FROM empresa_proveedor WHERE epr_id = ?', [id]);
  res.json({ eliminado: true });
}));

export default router;