import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, sinTildes } from '../utils/util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const carpetaEvidencias = path.resolve(__dirname, '../../public/evidencias');
fs.mkdirSync(carpetaEvidencias, { recursive: true });

const MAX_FOTOS = 3;
const MAX_OBSERVACION = 250; // ent_observacion es VARCHAR(250)
const ESTADOS = { completada: 'Completada', 'en proceso': 'En proceso' };
const EXTENSIONES = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
  'image/gif': '.gif',
  'image/heic': '.heic',
  'image/heif': '.heif',
};

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, carpetaEvidencias),
  filename: (_req, file, cb) =>
    cb(null, `ev-${Date.now()}-${Math.round(Math.random() * 1e6)}${EXTENSIONES[file.mimetype] || '.jpg'}`),
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: MAX_FOTOS },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) return cb(new ErrorHttp(400, 'Solo se permiten imágenes.'));
    cb(null, true);
  },
});

const MENSAJES_MULTER = {
  LIMIT_FILE_SIZE: 'Cada foto puede pesar máximo 5 MB.',
  LIMIT_FILE_COUNT: `Máximo ${MAX_FOTOS} fotos por entrega.`,
  LIMIT_UNEXPECTED_FILE: `Máximo ${MAX_FOTOS} fotos por entrega.`,
};

// Recibe las fotos (campo "fotos"); si el formulario no es multipart, sigue de largo
const subirFotos = (req, res, next) =>
  upload.array('fotos', MAX_FOTOS)(req, res, (error) => {
    if (!error) return next();
    if (error instanceof multer.MulterError) {
      return next(new ErrorHttp(400, MENSAJES_MULTER[error.code] || 'No se pudieron subir las fotos.'));
    }
    next(error);
  });

const rutaPublica = (archivo) => `/evidencias/${archivo}`;

// Borra del disco archivos de evidencia (solo nombres que genera este servidor, nunca rutas arbitrarias)
function borrarDelDisco(rutas) {
  for (const r of rutas || []) {
    const nombre = path.basename(String(r));
    if (!/^ev-[\w.-]+$/.test(nombre)) continue;
    fs.promises.unlink(path.join(carpetaEvidencias, nombre)).catch(() => {});
  }
}

const archivosSubidos = (req) => (req.files || []).map((f) => rutaPublica(f.filename));
const listaFotos = (texto) => String(texto || '').split(',').map((s) => s.trim()).filter(Boolean);

const SQL_ENTREGAS = `
  SELECT e.ent_id, e.ent_evidencia_fotografica, e.ent_observacion, e.ent_fecha, e.ven_codigo, e.dom_documento, e.ent_estado,
         v.ven_estado, v.ven_tipo_pago, v.ven_precio_total, v.ven_envio,
         v.ven_nombres_persona_que_recibe, v.ven_apellidos_persona_que_recibe,
         p.nombres, p.apellidos, p.direccion,
         d.dom_nombre, d.dom_apellido
  FROM entrega e
  JOIN venta v ON v.ven_codigo = e.ven_codigo
  JOIN cliente c ON c.id_cliente = v.id_cliente
  JOIN persona p ON p.id_persona = c.id_persona
  JOIN domiciliario d ON d.dom_documento = e.dom_documento`;

const forma = (f, productos = []) => {
  const total = Number(f.ven_precio_total || 0) + Number(f.ven_envio || 0);
  return {
    id: f.ent_id,
    ventaId: f.ven_codigo,
    cliente: `${f.nombres} ${f.apellidos}`.trim(),
    direccion: f.direccion || '',
    recibe: `${f.ven_nombres_persona_que_recibe} ${f.ven_apellidos_persona_que_recibe}`.trim(),
    tipoPago: f.ven_tipo_pago,
    metodoPago: f.ven_tipo_pago,
    total,
    totalVenta: total,
    estadoVenta: f.ven_estado,
    domiciliarioDocumento: String(f.dom_documento),
    domiciliario: `${f.dom_nombre} ${f.dom_apellido}`.trim(),
    fecha: f.ent_fecha, // 'AAAA-MM-DD'
    estado: f.ent_estado,
    observacion: f.ent_observacion,
    fotos: listaFotos(f.ent_evidencia_fotografica),
    productos,
  };
};

async function leerEntregas(conn, donde = '', params = []) {
  const [filas] = await conn.query(`${SQL_ENTREGAS} ${donde} ORDER BY e.ent_id DESC`, params);
  if (!filas.length) return [];

  const ventasIds = [...new Set(filas.map((f) => f.ven_codigo).filter(Boolean))];
  const productosPorVenta = new Map();

  if (ventasIds.length) {
    const placeholders = ventasIds.map(() => '?').join(',');
    const [detalles] = await conn.query(
      `SELECT dv.ven_codigo, dv.dve_cantidad AS cantidad, pr.pro_nombre AS nombre
       FROM detalle_venta dv
       JOIN productos pr ON pr.pro_codigo = dv.pro_codigo
       WHERE dv.ven_codigo IN (${placeholders})`,
      ventasIds,
    );

    for (const row of detalles) {
      const lista = productosPorVenta.get(row.ven_codigo) || [];
      lista.push({
        nombre: row.nombre,
        cantidad: Number(row.cantidad || 1),
      });
      productosPorVenta.set(row.ven_codigo, lista);
    }
  }

  return filas.map((f) => forma(f, productosPorVenta.get(f.ven_codigo) || []));
}

async function leerEntrega(conn, id) {
  const [e] = await leerEntregas(conn, 'WHERE e.ent_id = ?', [id]);
  return e || null;
}

// ---------- permisos ----------
const verEntregas = requiereRol(
  'Administrador',
  'Empleado',
  'Domiciliario',
  'EmpresaDomiciliaria',
  'Empresa Domiciliaria',
  'Empresa domiciliaria',
);
const ES_DOM = (s) => s.rol === 'Domiciliario';
const docDomiciliario = (s) => String(s.idDomiciliario ?? s.documento ?? s.id ?? '');

// Un domiciliario solo puede tocar sus propias entregas
function comprobarDuenio(sesion, fila) {
  if (ES_DOM(sesion) && String(fila.dom_documento) !== docDomiciliario(sesion)) {
    throw new ErrorHttp(403, 'Esta entrega pertenece a otro domiciliario.');
  }
}

// Cuando una entrega queda Completada, el pedido también: así el cliente lo ve entregado en "Mis pedidos".
// Solo avanza ventas "En proceso" (no toca las canceladas ni las ya completadas).
async function completarVenta(conn, idVenta) {
  const [[v]] = await conn.query('SELECT ven_estado FROM venta WHERE ven_codigo = ? FOR UPDATE', [idVenta]);
  if (!v || v.ven_estado !== 'En proceso') return;
  await conn.query("UPDATE detalle_venta SET dve_estado = 'Completada' WHERE ven_codigo = ?", [idVenta]);
  await conn.query("UPDATE venta SET ven_estado = 'Completada' WHERE ven_codigo = ?", [idVenta]);
}

// ---------- validaciones ----------
function idValido(valor, mensaje = 'La entrega no existe.') {
  const n = Number(valor);
  if (!Number.isInteger(n) || n < 1) throw new ErrorHttp(404, mensaje);
  return n;
}

function validarFecha(valor) {
  const v = String(valor || '').trim();
  const d = new Date(`${v}T12:00:00Z`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v) || Number.isNaN(d.getTime()) || d.toISOString().slice(0, 10) !== v) {
    throw new ErrorHttp(400, 'La fecha no es válida.', { campo: 'fecha' });
  }
  if (v > new Date().toLocaleDateString('en-CA')) {
    throw new ErrorHttp(400, 'La fecha de la entrega no puede ser futura.', { campo: 'fecha' });
  }
  return v;
}

function validarEstado(valor) {
  const e = ESTADOS[sinTildes(valor)];
  if (!e) throw new ErrorHttp(400, 'El estado no es válido (Completada o En proceso).', { campo: 'estado' });
  return e;
}

function validarObservacion(valor) {
  const v = String(valor ?? '').trim();
  if (v.length > MAX_OBSERVACION) {
    throw new ErrorHttp(400, `La observación puede tener máximo ${MAX_OBSERVACION} caracteres.`, { campo: 'observacion' });
  }
  return v;
}

async function validarVenta(conn, valor, { ignorarEntrega } = {}) {
  const id = Number(valor);
  if (!Number.isInteger(id) || id < 1) throw new ErrorHttp(400, 'Indica un número de pedido válido.', { campo: 'venta' });
  const [[v]] = await conn.query('SELECT ven_codigo, ven_estado, dom_documento FROM venta WHERE ven_codigo = ?', [id]);
  if (!v) throw new ErrorHttp(404, `El pedido #${id} no existe.`, { campo: 'venta' });
  if (v.ven_estado === 'Cancelada') {
    throw new ErrorHttp(409, `El pedido #${id} está cancelado y no se puede entregar.`, { campo: 'venta' });
  }
  const [[ya]] = await conn.query('SELECT ent_id FROM entrega WHERE ven_codigo = ? AND ent_id <> ?', [id, ignorarEntrega || 0]);
  if (ya) {
    throw new ErrorHttp(409, `El pedido #${id} ya tiene una entrega registrada (N.º ${ya.ent_id}).`, { campo: 'venta' });
  }
  return v;
}

const ES_EMPRESA_DOM = (s) => /^empresa\s?domiciliari/i.test(String(s?.rol || ''));

async function validarDomiciliario(conn, valor, sesion) {
  const doc = String(valor ?? '').trim();
  if (!/^\d{6,12}$/.test(doc)) throw new ErrorHttp(400, 'Elige un domiciliario válido.', { campo: 'domiciliario' });
  const [[d]] = await conn.query('SELECT dom_documento, edo_id FROM domiciliario WHERE dom_documento = ?', [doc]);
  if (!d) throw new ErrorHttp(400, 'El domiciliario no existe.', { campo: 'domiciliario' });
  // Una empresa domiciliaria solo puede asignar a sus propios repartidores
  if (ES_EMPRESA_DOM(sesion) && Number(d.edo_id) !== Number(sesion.id)) {
    throw new ErrorHttp(403, 'Ese domiciliario no pertenece a tu empresa.', { campo: 'domiciliario' });
  }
  return doc;
}

// quitarFotos puede llegar como arreglo, como JSON o separado por comas
function leerQuitar(valor) {
  if (Array.isArray(valor)) return valor.map(String);
  if (typeof valor !== 'string' || !valor.trim()) return [];
  try {
    const j = JSON.parse(valor);
    if (Array.isArray(j)) return j.map(String);
  } catch { /* no era JSON */ }
  return listaFotos(valor);
}

// Ejecuta un controlador y, si falla, borra las fotos que alcanzaron a subirse
const conLimpieza = (fn) =>
  ruta(async (req, res, next) => {
    try {
      await fn(req, res, next);
    } catch (error) {
      borrarDelDisco(archivosSubidos(req));
      throw error;
    }
  });

const router = Router();

// ---------- MIS ENTREGAS (DOMICILIARIO) - SIEMPRE ANTES DE /:id ----------
router.get('/mis-entregas', requiereRol('Domiciliario'), ruta(async (req, res) => {
  const doc = docDomiciliario(req.sesion);
  const entregas = await leerEntregas(pool, 'WHERE e.dom_documento = ?', [doc]);
  res.json(entregas);
}));

router.patch('/mis-entregas/:id', requiereRol('Domiciliario'), ruta(async (req, res) => {
  const id = idValido(req.params.id);
  const b = req.body || {};
  const doc = docDomiciliario(req.sesion);

  await transaccion(async (conn) => {
    const [[actual]] = await conn.query('SELECT * FROM entrega WHERE ent_id = ? FOR UPDATE', [id]);
    if (!actual) throw new ErrorHttp(404, 'La entrega no existe.');
    if (String(actual.dom_documento) !== doc) {
      throw new ErrorHttp(403, 'Esta entrega pertenece a otro domiciliario.');
    }

    const cambios = {};
    if (b.estado !== undefined) {
      cambios.ent_estado = validarEstado(b.estado);
      if (cambios.ent_estado === 'Completada') {
        cambios.ent_fecha = new Date().toLocaleDateString('en-CA');
      }
    }
    if (b.observacion !== undefined) {
      cambios.ent_observacion = validarObservacion(b.observacion);
    }

    if (!Object.keys(cambios).length) throw new ErrorHttp(400, 'No hay datos para guardar.');
    await conn.query('UPDATE entrega SET ? WHERE ent_id = ?', [cambios, id]);
    if (cambios.ent_estado === 'Completada') await completarVenta(conn, actual.ven_codigo);
  });

  res.json(await leerEntrega(pool, id));
}));

// ---------- LISTAR / OPCIONES / VER ----------
router.get('/', verEntregas, ruta(async (req, res) => {
  if (ES_DOM(req.sesion)) {
    return res.json(await leerEntregas(pool, 'WHERE e.dom_documento = ?', [docDomiciliario(req.sesion)]));
  }
  res.json(await leerEntregas(pool));
}));

router.get('/opciones', requiereRol('Administrador', 'Empleado', 'Domiciliario', 'EmpresaDomiciliaria'), ruta(async (_req, res) => {
  const [ventas] = await pool.query(
    `SELECT v.ven_codigo, v.ven_estado, v.ven_precio_total + v.ven_envio AS total, v.dom_documento,
            p.nombres, p.apellidos, v.ven_nombres_persona_que_recibe, v.ven_apellidos_persona_que_recibe
     FROM venta v
     JOIN cliente c ON c.id_cliente = v.id_cliente
     JOIN persona p ON p.id_persona = c.id_persona
     WHERE v.ven_estado <> 'Cancelada' AND NOT EXISTS (SELECT 1 FROM entrega e WHERE e.ven_codigo = v.ven_codigo)
     ORDER BY v.ven_codigo DESC`,
  );
  const [domiciliarios] = await pool.query(
    'SELECT dom_documento, dom_nombre, dom_apellido, dom_estado FROM domiciliario ORDER BY dom_nombre, dom_apellido',
  );
  res.json({
    ventas: ventas.map((v) => ({
      id: v.ven_codigo,
      cliente: `${v.nombres} ${v.apellidos}`.trim(),
      recibe: `${v.ven_nombres_persona_que_recibe} ${v.ven_apellidos_persona_que_recibe}`.trim(),
      total: v.total,
      estado: v.ven_estado,
      domiciliario: v.dom_documento == null ? null : String(v.dom_documento),
    })),
    domiciliarios: domiciliarios.map((d) => ({
      documento: String(d.dom_documento),
      nombre: `${d.dom_nombre} ${d.dom_apellido}`.trim(),
      estado: d.dom_estado,
    })),
  });
}));

router.get('/:id', verEntregas, ruta(async (req, res) => {
  const e = await leerEntrega(pool, idValido(req.params.id));
  if (!e) throw new ErrorHttp(404, 'La entrega no existe.');
  if (ES_DOM(req.sesion) && e.domiciliarioDocumento !== docDomiciliario(req.sesion)) {
    throw new ErrorHttp(403, 'Esta entrega pertenece a otro domiciliario.');
  }
  res.json(e);
}));

// ---------- FORMULARIO DEL DOMICILIARIO (EvidenciaEntrega) ----------
router.post('/evidencia', requiereRol('Domiciliario'), subirFotos, conLimpieza(async (req, res) => {
  const pedido = String(req.body?.pedido || '').trim();
  const receptor = String(req.body?.receptor || '').trim();
  const observaciones = String(req.body?.observaciones || '').trim();
  const nuevas = archivosSubidos(req);

  if (!pedido) throw new ErrorHttp(400, 'Ingresa el número de pedido.');
  if (!nuevas.length) throw new ErrorHttp(400, 'Agrega al menos una foto como evidencia.');
  if (receptor.length > 80) throw new ErrorHttp(400, 'El nombre de quien recibió puede tener máximo 80 caracteres.');
  const observacion = validarObservacion([receptor && `Recibió: ${receptor}.`, observaciones].filter(Boolean).join(' '));
  const domiciliario = docDomiciliario(req.sesion);

  const { fotos } = await transaccion(async (conn) => {
    const idVenta = Number(pedido);
    if (!Number.isInteger(idVenta) || idVenta < 1) throw new ErrorHttp(400, 'Indica un número de pedido válido.');
    const [[existente]] = await conn.query(
      'SELECT ent_id, dom_documento, ent_evidencia_fotografica FROM entrega WHERE ven_codigo = ? FOR UPDATE',
      [idVenta],
    );

    if (existente) {
      comprobarDuenio(req.sesion, existente);
      const todas = [...listaFotos(existente.ent_evidencia_fotografica), ...nuevas];
      if (todas.length > MAX_FOTOS) {
        throw new ErrorHttp(400, `Esta entrega ya tiene ${todas.length - nuevas.length} foto(s); el máximo es ${MAX_FOTOS}.`);
      }
      await conn.query(
        "UPDATE entrega SET ent_evidencia_fotografica = ?, ent_observacion = ?, ent_fecha = CURDATE(), ent_estado = 'Completada' WHERE ent_id = ?",
        [todas.join(','), observacion, existente.ent_id],
      );
      await completarVenta(conn, idVenta);
      return { fotos: todas };
    }

    const venta = await validarVenta(conn, idVenta);
    if (venta.dom_documento != null && String(venta.dom_documento) !== domiciliario) {
      throw new ErrorHttp(403, `El pedido #${idVenta} está asignado a otro domiciliario.`);
    }
    await validarDomiciliario(conn, domiciliario, req.sesion);
    await conn.query(
      "INSERT INTO entrega (ent_evidencia_fotografica, ent_observacion, ent_fecha, ven_codigo, dom_documento, ent_estado) VALUES (?, ?, CURDATE(), ?, ?, 'Completada')",
      [nuevas.join(','), observacion, idVenta, domiciliario],
    );
    await completarVenta(conn, idVenta);
    return { fotos: nuevas };
  });

  res.status(201).json({ mensaje: 'Evidencia registrada correctamente.', pedido, receptor, observaciones, fotos });
}));

// ---------- CREAR ----------
router.post('/', verEntregas, subirFotos, conLimpieza(async (req, res) => {
  const b = req.body || {};
  const nuevas = archivosSubidos(req);

  const id = await transaccion(async (conn) => {
    const venta = await validarVenta(conn, b.venta);
    const domiciliario = ES_DOM(req.sesion)
      ? docDomiciliario(req.sesion)
      : await validarDomiciliario(conn, b.domiciliario, req.sesion);
    if (ES_DOM(req.sesion)) {
      await validarDomiciliario(conn, domiciliario, req.sesion);
      if (venta.dom_documento != null && String(venta.dom_documento) !== domiciliario) {
        throw new ErrorHttp(403, 'Este pedido está asignado a otro domiciliario.');
      }
    }
    const fecha = b.fecha ? validarFecha(b.fecha) : new Date().toLocaleDateString('en-CA');
    const estado = b.estado ? validarEstado(b.estado) : 'En proceso';
    const observacion = validarObservacion(b.observacion);
    if (estado === 'Completada' && !nuevas.length) {
      throw new ErrorHttp(400, 'Para marcar la entrega como completada agrega al menos una foto de evidencia.', { campo: 'fotos' });
    }

    const [r] = await conn.query(
      'INSERT INTO entrega (ent_evidencia_fotografica, ent_observacion, ent_fecha, ven_codigo, dom_documento, ent_estado) VALUES (?, ?, ?, ?, ?, ?)',
      [nuevas.join(','), observacion, fecha, venta.ven_codigo, domiciliario, estado],
    );
    if (estado === 'Completada') await completarVenta(conn, venta.ven_codigo);
    return r.insertId;
  });

  res.status(201).json(await leerEntrega(pool, id));
}));

// ---------- EDITAR ----------
router.patch('/:id', verEntregas, subirFotos, conLimpieza(async (req, res) => {
  const id = idValido(req.params.id);
  const b = req.body || {};
  const nuevas = archivosSubidos(req);
  let aBorrar = [];

  await transaccion(async (conn) => {
    const [[actual]] = await conn.query('SELECT * FROM entrega WHERE ent_id = ? FOR UPDATE', [id]);
    if (!actual) throw new ErrorHttp(404, 'La entrega no existe.');
    comprobarDuenio(req.sesion, actual);

    const cambios = {};
    if (b.venta !== undefined && Number(b.venta) !== actual.ven_codigo) {
      const venta = await validarVenta(conn, b.venta, { ignorarEntrega: id });
      cambios.ven_codigo = venta.ven_codigo;
    }
    if (b.domiciliario !== undefined && !ES_DOM(req.sesion)) {
      cambios.dom_documento = await validarDomiciliario(conn, b.domiciliario, req.sesion);
    }
    if (b.fecha !== undefined) cambios.ent_fecha = validarFecha(b.fecha);
    if (b.observacion !== undefined) cambios.ent_observacion = validarObservacion(b.observacion);
    if (b.estado !== undefined) cambios.ent_estado = validarEstado(b.estado);

    // Fotos: las actuales menos las que se quitan, más las nuevas
    const quitar = new Set(leerQuitar(b.quitarFotos));
    const actuales = listaFotos(actual.ent_evidencia_fotografica);
    aBorrar = actuales.filter((f) => quitar.has(f));
    const finales = [...actuales.filter((f) => !quitar.has(f)), ...nuevas];
    if (finales.length > MAX_FOTOS) {
      throw new ErrorHttp(400, `Una entrega puede tener máximo ${MAX_FOTOS} fotos.`, { campo: 'fotos' });
    }
    if ((cambios.ent_estado ?? actual.ent_estado) === 'Completada' && !finales.length) {
      throw new ErrorHttp(400, 'Una entrega completada necesita al menos una foto de evidencia.', { campo: 'fotos' });
    }
    if (nuevas.length || aBorrar.length) cambios.ent_evidencia_fotografica = finales.join(',');

    if (!Object.keys(cambios).length) throw new ErrorHttp(400, 'No hay datos para guardar.');
    await conn.query('UPDATE entrega SET ? WHERE ent_id = ?', [cambios, id]);
    if ((cambios.ent_estado ?? actual.ent_estado) === 'Completada') await completarVenta(conn, cambios.ven_codigo ?? actual.ven_codigo);
  });

  borrarDelDisco(aBorrar); // solo después de guardar en la base
  res.json(await leerEntrega(pool, id));
}));

// ---------- ELIMINAR ----------
router.delete('/:id', requiereRol('Administrador'), ruta(async (req, res) => {
  const id = idValido(req.params.id);
  const [[e]] = await pool.query('SELECT ent_evidencia_fotografica FROM entrega WHERE ent_id = ?', [id]);
  if (!e) throw new ErrorHttp(404, 'La entrega no existe.');
  await pool.query('DELETE FROM entrega WHERE ent_id = ?', [id]);
  borrarDelDisco(listaFotos(e.ent_evidencia_fotografica));
  res.json({ eliminado: true });
}));

export default router;