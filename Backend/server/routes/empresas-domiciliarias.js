import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol, hashClave } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido } from '../utils/util.js';

const router = Router();
const soloAdmin = requiereRol('Administrador');

const TIPOS_VEHICULO = ['Moto', 'Bicicleta', 'Carro', 'Camioneta', 'Camión', 'Mixto'];
const ESTADOS = ['Activo', 'Inactivo'];
const IMAGEN_MAX = 700000; 

const SQL_EMPRESAS = `
  SELECT ed.edo_id, ed.edo_nit, ed.edo_nombre, ed.edo_tipo_vehiculo, ed.edo_contacto, ed.edo_telefono,
         ed.edo_correo, ed.edo_direccion, ed.edo_tarifa, ed.edo_tiempo_entrega, ed.edo_descripcion,
         ed.edo_imagen, ed.edo_estado,
         (SELECT COUNT(*) FROM domiciliario d WHERE d.edo_id = ed.edo_id) AS domiciliarios
  FROM empresa_domiciliarios ed`;

// Misma forma que usa el formulario de React (camelCase)
const forma = (f) => ({
  id: f.edo_id,
  nit: f.edo_nit || '',
  nombre: f.edo_nombre,
  tipoVehiculo: f.edo_tipo_vehiculo,
  contacto: f.edo_contacto || '',
  telefono: f.edo_telefono || '',
  correo: f.edo_correo || '',
  direccion: f.edo_direccion,
  tarifa: Number(f.edo_tarifa) || 0,
  tiempoEntrega: f.edo_tiempo_entrega ?? null,
  descripcion: f.edo_descripcion || '',
  imagen: f.edo_imagen || '',
  estado: f.edo_estado,
  domiciliarios: f.domiciliarios,
});

function validar(b, { creando }) {
  const datos = {};

  console.log('BODY RECIBIDO EN EMPRESAS:', b);

  if (creando || b.nit !== undefined) {
    const v = String(b.nit || '').trim();
    if (!v || v.length > 30) throw new ErrorHttp(400, 'El NIT es obligatorio (máximo 30 caracteres).', { campo: 'nit' });
    datos.edo_nit = v;
  }
  if (creando || b.nombre !== undefined) {
    const v = String(b.nombre || '').trim();
    if (!v || v.length > 250) throw new ErrorHttp(400, 'El nombre es obligatorio (máximo 250 caracteres).', { campo: 'nombre' });
    datos.edo_nombre = v;
  }
  if (creando || b.tipoVehiculo !== undefined) {
    const v = b.tipoVehiculo || 'Moto';
    if (!TIPOS_VEHICULO.includes(v)) throw new ErrorHttp(400, 'El tipo de vehículo no es válido.', { campo: 'tipoVehiculo' });
    datos.edo_tipo_vehiculo = v;
  }
  if (creando || b.contacto !== undefined) {
    const v = String(b.contacto || '').trim();
    if (v.length > 100) throw new ErrorHttp(400, 'El contacto no puede superar 100 caracteres.', { campo: 'contacto' });
    datos.edo_contacto = v || null;
  }
  if (creando || b.telefono !== undefined) {
    const v = String(b.telefono || '').replace(/[\s-]/g, '');
    if (!/^\d{7,10}$/.test(v)) throw new ErrorHttp(400, 'El teléfono debe tener entre 7 y 10 dígitos.', { campo: 'telefono' });
    datos.edo_telefono = v;
  }
  if (creando || b.correo !== undefined) {
    const v = String(b.correo || '').trim().toLowerCase();
    if (v && (!emailValido(v) || v.length > 100)) throw new ErrorHttp(400, 'Escribe un correo válido (máximo 100 caracteres).', { campo: 'correo' });
    datos.edo_correo = v || null;
  }

  // --- CONTRASEÑA (Forzamos la captura de b.password) ---
  const quiereClave = b.password ?? b.contrasena ?? b['contraseña'];
  if (creando) {
    if (!quiereClave || String(quiereClave).trim() === '') {
      throw new ErrorHttp(400, 'La contraseña es obligatoria al crear la empresa.', { campo: 'password' });
    }
  }
  
  if (quiereClave !== undefined && quiereClave !== '' && quiereClave !== null) {
    const v = String(quiereClave).trim();
    if (v.length > 0) {
      if (v.length < 6) throw new ErrorHttp(400, 'La contraseña debe tener al menos 6 caracteres.', { campo: 'password' });
      datos.edo_password = hashClave(v); // Genera el hash y se asigna obligatoriamente a la BD
    }
  }

  if (creando || b.direccion !== undefined) {
    const v = String(b.direccion || '').trim();
    if (!v || v.length > 250) throw new ErrorHttp(400, 'La dirección es obligatoria (máximo 250 caracteres).', { campo: 'direccion' });
    datos.edo_direccion = v;
  }
  if (creando || b.tarifa !== undefined) {
    const v = Number(b.tarifa);
    if (b.tarifa === '' || b.tarifa == null || Number.isNaN(v) || v < 0 || v > 9999999999) {
      throw new ErrorHttp(400, 'La tarifa debe ser un número igual o mayor a 0.', { campo: 'tarifa' });
    }
    datos.edo_tarifa = v;
  }
  if (creando || b.tiempoEntrega !== undefined) {
    if (b.tiempoEntrega === '' || b.tiempoEntrega == null) datos.edo_tiempo_entrega = null;
    else {
      const v = Number(b.tiempoEntrega);
      if (!Number.isInteger(v) || v < 0) throw new ErrorHttp(400, 'El tiempo de entrega debe ser un número entero de minutos.', { campo: 'tiempoEntrega' });
      datos.edo_tiempo_entrega = v;
    }
  }
  if (creando || b.descripcion !== undefined) {
    const v = String(b.descripcion || '').trim();
    if (v.length > 1000) throw new ErrorHttp(400, 'La descripción no puede superar 1000 caracteres.', { campo: 'descripcion' });
    datos.edo_descripcion = v || null;
  }
  if (creando || b.imagen !== undefined) {
    const v = String(b.imagen || '');
    if (v && (!v.startsWith('data:image/') || v.length > IMAGEN_MAX)) {
      throw new ErrorHttp(400, 'La imagen no es válida o es demasiado pesada.', { campo: 'imagen' });
    }
    datos.edo_imagen = v || null;
  }
  if (creando || b.estado !== undefined) {
    const v = b.estado || 'Activo';
    if (!ESTADOS.includes(v)) throw new ErrorHttp(400, 'El estado no es válido.', { campo: 'estado' });
    datos.edo_estado = v;
  }
  
  return datos;
}

async function nitLibre(nit, idActual = 0) {
  const [d] = await pool.query('SELECT 1 FROM empresa_domiciliarios WHERE edo_nit = ? AND edo_id <> ?', [nit, idActual]);
  if (d.length) throw new ErrorHttp(409, 'Ya existe una empresa con ese NIT.', { campo: 'nit' });
}

router.get('/empresas-domiciliarias', soloAdmin, ruta(async (_req, res) => {
  const [filas] = await pool.query(`${SQL_EMPRESAS} ORDER BY ed.edo_id DESC`);
  res.json(filas.map(forma));
}));

router.post('/empresas-domiciliarias', soloAdmin, ruta(async (req, res) => {
  const datos = validar(req.body || {}, { creando: true });
  console.log('password en body:', typeof req.body?.password, '| hash generado:', String(datos.edo_password).slice(0, 12));
  // edo_cantidad_domiciliarios es obligatoria en la tabla: arranca en 0 (el listado cuenta los domiciliarios reales)
  const [r] = await pool.query('INSERT INTO empresa_domiciliarios SET ?', [{ ...datos, edo_cantidad_domiciliarios: 0 }]);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [r.insertId]);
  res.status(201).json(forma(f));
}));

router.patch('/empresas-domiciliarias/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[existe]] = await pool.query('SELECT 1 AS ok FROM empresa_domiciliarios WHERE edo_id = ?', [id]);
  if (!existe) throw new ErrorHttp(404, 'La empresa no existe.');
  const datos = validar(req.body || {}, { creando: false });
  if (datos.edo_nit) await nitLibre(datos.edo_nit, id);
  if (Object.keys(datos).length) await pool.query('UPDATE empresa_domiciliarios SET ? WHERE edo_id = ?', [datos, id]);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [id]);
  res.json(forma(f));
}));

// No se borra si tiene domiciliarios: se perdería su información
router.delete('/empresas-domiciliarias/:id', soloAdmin, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const [[f]] = await pool.query(`${SQL_EMPRESAS} WHERE ed.edo_id = ?`, [id]);
  if (!f) throw new ErrorHttp(404, 'La empresa no existe.');
  if (f.domiciliarios > 0) {
    throw new ErrorHttp(409, `Esta empresa tiene ${f.domiciliarios} domiciliario(s) asociados. Elimínalos o muévelos a otra empresa antes de borrarla. También puedes dejarla como "Inactivo".`);
  }
  await pool.query('DELETE FROM empresa_domiciliarios WHERE edo_id = ?', [id]);
  res.json({ eliminado: true });
}));

export default router;