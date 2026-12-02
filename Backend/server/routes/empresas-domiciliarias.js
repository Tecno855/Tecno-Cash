import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol, hashClave, CLAVE_PENDIENTE } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido } from '../utils/util.js';

const router = Router();
const soloAdmin = requiereRol('Administrador');
const gestoresDomiciliarios = requiereRol(
  'Administrador',
  'EmpresaDomiciliaria',
  'Empresa Domiciliarios'
);

const ESTADOS = ['Activo', 'Inactivo'];
const ESTADOS_DOMI = ['Disponible', 'Ocupado', 'En descanso']; // los mismos valores del ENUM dom_estado
const IMAGEN_MAX = 700000;

const SQL_EMPRESAS = `
  SELECT ed.edo_id, ed.edo_nombre, ed.edo_direccion, ed.edo_imagen,
         ed.edo_telefono, ed.edo_nit, ed.edo_correo, ed.edo_estado,
         (SELECT COUNT(*) FROM domiciliario d WHERE d.edo_id = ed.edo_id) AS domiciliarios
  FROM empresa_domiciliarios ed`;

const forma = (f) => ({
  id: f.edo_id,
  nombre: f.edo_nombre,
  direccion: f.edo_direccion || '',
  imagen: f.edo_imagen || '',
  telefono: f.edo_telefono || '',
  nit: f.edo_nit || '',
  correo: f.edo_correo || '',
  estado: f.edo_estado,
  domiciliarios: f.domiciliarios,
});

const formaDomiciliario = (d) => {
  const claveStr = d.clave
    ? (Buffer.isBuffer(d.clave) ? d.clave.toString('utf8') : String(d.clave))
    : '';
  return {
    id: d.dom_documento,
    documento: d.dom_documento,
    nombre: d.dom_nombre,
    apellido: d.dom_apellido,
    correo: d.dom_correo || '',
    estado: d.dom_estado || 'Disponible',
    edoId: d.edo_id ?? null,
    tieneClave: Boolean(claveStr && claveStr !== CLAVE_PENDIENTE),
  };
};

function obtenerEdoIdSesion(sesion) {
  if (!sesion) return null;
  if (sesion.edoId) return Number(sesion.edoId);
  if (sesion.rol === 'EmpresaDomiciliaria' || sesion.rol === 'Empresa Domiciliarios') {
    return Number(sesion.id) || null;
  }
  return null;
}

function validar(b, { creando }) {
  const datos = {};

  if (creando || b.nombre !== undefined) {
    const v = String(b.nombre || '').trim();
    if (!v || v.length > 250) {
      throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 250 caracteres).', { campo: 'nombre' });
    }
    datos.edo_nombre = v;
  }

  if (creando || b.direccion !== undefined) {
    const v = String(b.direccion || '').trim();
    if (!v || v.length > 250) {
      throw new ErrorHttp(400, 'La dirección es obligatoria (máximo 250 caracteres).', { campo: 'direccion' });
    }
    datos.edo_direccion = v;
  }

  if (creando || b.imagen !== undefined) {
    const v = String(b.imagen || '');
    if (v && (!v.startsWith('data:image/') || v.length > IMAGEN_MAX)) {
      throw new ErrorHttp(400, 'La imagen no es válida o es demasiado pesada.', { campo: 'imagen' });
    }
    datos.edo_imagen = v || null;
  }

  if (creando || b.telefono !== undefined) {
    const v = String(b.telefono || '').replace(/[\s-]/g, '');
    if (v && !/^\d{7,10}$/.test(v)) {
      throw new ErrorHttp(400, 'El teléfono debe tener entre 7 y 10 dígitos.', { campo: 'telefono' });
    }
    datos.edo_telefono = v || null;
  }

  if (creando || b.nit !== undefined) {
    const v = String(b.nit || '').trim();
    if (v.length > 30) {
      throw new ErrorHttp(400, 'El NIT no puede superar 30 caracteres.', { campo: 'nit' });
    }
    datos.edo_nit = v || null;
  }

  if (creando || b.correo !== undefined) {
    const v = String(b.correo || '').trim().toLowerCase();
    if (v && (!emailValido(v) || v.length > 100)) {
      throw new ErrorHttp(400, 'Escribe un correo válido (máximo 100 caracteres).', { campo: 'correo' });
    }
    datos.edo_correo = v || null;
  }

  if (creando || b.estado !== undefined) {
    const v = b.estado || 'Activo';
    if (!ESTADOS.includes(v)) {
      throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
    }
    datos.edo_estado = v;
  }

  const quiereClave = b.password ?? b.contrasena ?? b['contraseña'];
  if (creando) {
    if (!quiereClave || String(quiereClave).trim() === '') {
      throw new ErrorHttp(400, 'La contraseña es obligatoria al crear la empresa.', { campo: 'password' });
    }
  }

  if (quiereClave !== undefined && quiereClave !== '' && quiereClave !== null) {
    const v = String(quiereClave).trim();
    if (v.length > 0) {
      if (v.length < 6) {
        throw new ErrorHttp(400, 'La contraseña debe tener al menos 6 caracteres.', { campo: 'password' });
      }
      datos.edo_password = hashClave(v);
    }
  }

  return datos;
}

async function nitLibre(nit, idActual = 0) {
  if (!nit) return;
  const [d] = await pool.query(
    'SELECT 1 FROM empresa_domiciliarios WHERE edo_nit = ? AND edo_id <> ?',
    [nit, idActual]
  );
  if (d.length) {
    throw new ErrorHttp(409, 'Ya existe una empresa con ese NIT.', { campo: 'nit' });
  }
}

// --- EMPRESAS DOMICILIARIAS ---
router.get('/empresas-domiciliarias', soloAdmin, ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL_EMPRESAS} ORDER BY ed.edo_id DESC`);
  res.json(filas.map(forma));
}));

router.post('/empresas-domiciliarias', soloAdmin, ruta(async (req, res) => {
  const datos = validar(req.body || {}, { creando: true });
  if (datos.edo_nit) await nitLibre(datos.edo_nit);
  const [r] = await pool.query('INSERT INTO empresa_domiciliarios SET ?', [datos]);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [r.insertId]);
  res.status(201).json(forma(f));
}));

router.patch('/empresas-domiciliarias/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[existe]] = await pool.query('SELECT 1 AS ok FROM empresa_domiciliarios WHERE edo_id = ?', [id]);
  if (!existe) throw new ErrorHttp(404, 'La empresa no existe.');
  const datos = validar(req.body || {}, { creando: false });
  if (datos.edo_nit) await nitLibre(datos.edo_nit, id);
  if (Object.keys(datos).length) {
    await pool.query('UPDATE empresa_domiciliarios SET ? WHERE edo_id = ?', [datos, id]);
  }
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [id]);
  res.json(forma(f));
}));

router.delete('/empresas-domiciliarias/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [id]);
  if (!f) throw new ErrorHttp(404, 'La empresa no existe.');
  if (f.domiciliarios > 0) {
    throw new ErrorHttp(
      409,
      `Esta empresa tiene ${f.domiciliarios} domiciliario(s) asociados. Elimínalos o muévelos a otra empresa antes de borrarla. También puedes dejarla como "Inactivo".`
    );
  }
  await pool.query('DELETE FROM empresa_domiciliarios WHERE edo_id = ?', [id]);
  res.json({ eliminado: true });
}));

// --- DOMICILIARIOS ---
router.get('/domiciliarios', gestoresDomiciliarios, ruta(async (req, res) => {
  const edoIdSesion = obtenerEdoIdSesion(req.sesion);
  let sql = `
    SELECT dom_documento, dom_nombre, dom_apellido, dom_correo, dom_estado, edo_id, \`contraseña\` AS clave
    FROM domiciliario`;
  const params = [];

  if (edoIdSesion) {
    sql += ' WHERE edo_id = ?';
    params.push(edoIdSesion);
  }
  sql += ' ORDER BY dom_nombre ASC, dom_apellido ASC';

  const [filas] = await pool.query(sql, params);
  res.json(filas.map(formaDomiciliario));
}));

router.post('/domiciliarios', gestoresDomiciliarios, ruta(async (req, res) => {
  const b = req.body || {};
  const documento = String(b.documento || '').trim();
  const nombre = String(b.nombre || '').trim();
  const apellido = String(b.apellido || '').trim();
  const correo = String(b.correo || '').trim().toLowerCase();
  const clave = String(b.password ?? b.contrasena ?? b['contraseña'] ?? '');
  const edoIdSesion = obtenerEdoIdSesion(req.sesion);
  // Una empresa siempre crea para sí misma; solo el administrador puede elegir la empresa
  const edoId = edoIdSesion ?? (b.edo_id != null ? Number(b.edo_id) : null);

  if (!/^\d{6,20}$/.test(documento)) {
    throw new ErrorHttp(400, 'El número de documento no es válido.', { campo: 'documento' });
  }
  if (!nombre || nombre.length > 100) {
    throw new ErrorHttp(400, 'El nombre es obligatorio.', { campo: 'nombre' });
  }
  if (!apellido || apellido.length > 100) {
    throw new ErrorHttp(400, 'El apellido es obligatorio.', { campo: 'apellido' });
  }
  if (correo && (!emailValido(correo) || correo.length > 100)) {
    throw new ErrorHttp(400, 'Ingresa un correo válido.', { campo: 'correo' });
  }
  if (!clave || clave.length < 8) {
    throw new ErrorHttp(400, 'La contraseña debe tener mínimo 8 caracteres.', { campo: 'password' });
  }

  const [dupDoc] = await pool.query('SELECT 1 FROM domiciliario WHERE dom_documento = ? LIMIT 1', [documento]);
  if (dupDoc.length) {
    throw new ErrorHttp(409, 'Ya existe un domiciliario con ese número de documento.', { campo: 'documento' });
  }

  if (correo) {
    const [dupCorreo] = await pool.query('SELECT 1 FROM domiciliario WHERE LOWER(dom_correo) = ? LIMIT 1', [correo]);
    if (dupCorreo.length) {
      throw new ErrorHttp(409, 'Ya existe un domiciliario con ese correo electrónico.', { campo: 'correo' });
    }
  }

  await pool.query(
    `INSERT INTO domiciliario (dom_documento, dom_nombre, dom_apellido, dom_correo, dom_estado, edo_id, \`contraseña\`)
     VALUES (?, ?, ?, ?, 'Disponible', ?, ?)`,
    [documento, nombre, apellido, correo || null, edoId || null, hashClave(clave)]
  );

  const [[creado]] = await pool.query(
    `SELECT dom_documento, dom_nombre, dom_apellido, dom_correo, dom_estado, edo_id, \`contraseña\` AS clave
     FROM domiciliario WHERE dom_documento = ? LIMIT 1`,
    [documento]
  );

  res.status(201).json(formaDomiciliario(creado));
}));

router.patch('/domiciliarios/:documento', gestoresDomiciliarios, ruta(async (req, res) => {
  const documento = String(req.params.documento || '').trim();
  const b = req.body || {};

  const edoIdSesion = obtenerEdoIdSesion(req.sesion);
  const [[existe]] = await pool.query('SELECT dom_documento, edo_id FROM domiciliario WHERE dom_documento = ? LIMIT 1', [documento]);
  if (!existe || (edoIdSesion && Number(existe.edo_id) !== edoIdSesion)) throw new ErrorHttp(404, 'Domiciliario no encontrado.');

  const updates = {};
  if (b.estado !== undefined) {
    if (!ESTADOS_DOMI.includes(b.estado)) {
      throw new ErrorHttp(400, 'Estado de domiciliario no válido.');
    }
    updates.dom_estado = b.estado;
  }
  if (b.correo !== undefined) {
    const correo = String(b.correo || '').trim().toLowerCase();
    if (correo && (!emailValido(correo) || correo.length > 100)) {
      throw new ErrorHttp(400, 'Ingresa un correo válido.');
    }
    updates.dom_correo = correo || null;
  }
  const nuevaClave = b.password ?? b.contrasena ?? b['contraseña'];
  if (nuevaClave !== undefined) {
    if (String(nuevaClave).length < 8) {
      throw new ErrorHttp(400, 'La contraseña debe tener mínimo 8 caracteres.');
    }
    updates['contraseña'] = hashClave(String(nuevaClave));
  }

  if (Object.keys(updates).length) {
    await pool.query('UPDATE domiciliario SET ? WHERE dom_documento = ?', [updates, documento]);
  }

  const [[actualizado]] = await pool.query(
    `SELECT dom_documento, dom_nombre, dom_apellido, dom_correo, dom_estado, edo_id, \`contraseña\` AS clave
     FROM domiciliario WHERE dom_documento = ? LIMIT 1`,
    [documento]
  );

  res.json(formaDomiciliario(actualizado));
}));

router.delete('/domiciliarios/:documento', gestoresDomiciliarios, ruta(async (req, res) => {
  const documento = String(req.params.documento || '').trim();
  const edoIdSesion = obtenerEdoIdSesion(req.sesion);
  const [r] = edoIdSesion
    ? await pool.query('DELETE FROM domiciliario WHERE dom_documento = ? AND edo_id = ?', [documento, edoIdSesion])
    : await pool.query('DELETE FROM domiciliario WHERE dom_documento = ?', [documento]);
  if (!r.affectedRows) throw new ErrorHttp(404, 'Domiciliario no encontrado.');
  res.json({ eliminado: true });
}));

export default router;