import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { hashClave, verificarClave, crearToken, nombreRol, CLAVE_PENDIENTE } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido, separarNombre } from '../utils/util.js';
import { SQL_USUARIO, formaUsuario, asegurarEmpleado } from '../utils/usuarios-comun.js';

const router = Router();

const TIPOS_DOC = ['Cédula de ciudadanía', 'Cédula de extranjería', 'Tarjeta de identidad', 'Pasaporte'];

// REGISTRO: crea persona + usuario (rol Cliente) + cliente en una sola transacción
router.post('/registro', ruta(async (req, res) => {
  const b = req.body || {};
  const nombre = String(b.nombre_completo || '').trim();
  const documento = String(b.documento || '').trim();
  const correo = String(b.correo || '').trim().toLowerCase();
  const clave = String(b.password || '');
  const tipo = String(b.tipo_documento || '').trim();
  const celular = String(b.celular || '').trim();
  const direccion = String(b.direccion || '').trim();
  const nacimiento = String(b.fecha_nacimiento || '').trim();
  const usernameElegido = String(b.username || '').trim();

  if (!nombre || !tipo || !documento || !correo || !clave) throw new ErrorHttp(400, 'Completa todos los campos obligatorios.');
  if (!TIPOS_DOC.includes(tipo)) throw new ErrorHttp(400, 'El tipo de documento no es válido.');
  if (!/^\d{6,20}$/.test(documento)) throw new ErrorHttp(400, 'El número de documento no es válido.');
  if (!emailValido(correo) || correo.length > 100) throw new ErrorHttp(400, 'Ingresa un correo válido.');
  if (clave.length < 8) throw new ErrorHttp(400, 'La contraseña debe tener mínimo 8 caracteres.');
  if (usernameElegido && !/^[A-Za-z0-9._-]{4,30}$/.test(usernameElegido)) {
    throw new ErrorHttp(400, 'El nombre de usuario debe tener entre 4 y 30 caracteres: letras, números, punto, guion o guion bajo.', { campo: 'username' });
  }
  if (celular && !/^[\d\s+]{7,20}$/.test(celular)) throw new ErrorHttp(400, 'El celular no es válido.');
  if (nacimiento && (!/^\d{4}-\d{2}-\d{2}$/.test(nacimiento) || new Date(nacimiento) > new Date())) {
    throw new ErrorHttp(400, 'La fecha de nacimiento no es válida.');
  }

  const { nombres, apellidos } = separarNombre(nombre);

  await transaccion(async (conn) => {
    const [dupCorreo] = await conn.query('SELECT 1 FROM persona WHERE LOWER(correo) = ? LIMIT 1', [correo]);
    if (dupCorreo.length) throw new ErrorHttp(409, 'Ese correo ya está registrado.', { campo: 'correo' });
    const [dupDoc] = await conn.query('SELECT 1 FROM persona WHERE numero_documento = ? LIMIT 1', [documento]);
    if (dupDoc.length) throw new ErrorHttp(409, 'Ese documento ya está registrado.', { campo: 'documento' });

    const [roles] = await conn.query("SELECT id_rol FROM rol WHERE LOWER(nombre_rol) = 'cliente' LIMIT 1");
    if (!roles.length) throw new ErrorHttp(500, 'No existe el rol Cliente en la base de datos.');

    // Nombre de usuario: el que eligió la persona (debe ser único) o, si no mandó uno, se arma desde el correo
    let username = usernameElegido;
    if (username) {
      const [ocupado] = await conn.query('SELECT 1 FROM usuario WHERE LOWER(username) = LOWER(?) LIMIT 1', [username]);
      if (ocupado.length) throw new ErrorHttp(409, 'Ese nombre de usuario ya está en uso.', { campo: 'username' });
    } else {
      const base = correo.split('@')[0].replace(/[^a-z0-9._-]/g, '').slice(0, 90) || 'usuario';
      username = base;
      for (let n = 1; ; n += 1) {
        const [ocupado] = await conn.query('SELECT 1 FROM usuario WHERE username = ? LIMIT 1', [username]);
        if (!ocupado.length) break;
        username = `${base}${n}`;
      }
    }

    const [persona] = await conn.query(
      `INSERT INTO persona (tipo_documento, numero_documento, nombres, apellidos, telefono, correo, direccion, estado)
       VALUES (?, ?, ?, ?, ?, ?, ?, 'activo')`,
      [tipo, documento, nombres, apellidos, celular || null, correo, direccion || null],
    );
    await conn.query(
      'INSERT INTO usuario (username, password_hash, id_persona, id_rol) VALUES (?, ?, ?, ?)',
      [username, hashClave(clave), persona.insertId, roles[0].id_rol],
    );
    await conn.query('INSERT INTO cliente (fecha_nacimiento, id_persona) VALUES (?, ?)', [nacimiento || null, persona.insertId]);
  });

  res.status(201).json({ mensaje: 'Cuenta creada con éxito.' });
}));

// LOGIN: correo (o nombre de usuario) + contraseña
router.post('/login', ruta(async (req, res) => {
  const identificador = String(req.body?.correo || '').trim().toLowerCase();
  const clave = String(req.body?.password || '');
  if (!identificador || !clave) throw new ErrorHttp(400, 'Ingresa tu correo y contraseña.');

  const [filas] = await pool.query(`${SQL_USUARIO} WHERE LOWER(p.correo) = ? OR LOWER(u.username) = ? LIMIT 1`, [identificador, identificador]);
  const fila = filas[0];
  const guardado = fila && (Buffer.isBuffer(fila.password_hash) ? fila.password_hash.toString('utf8') : String(fila.password_hash));

  if (fila && guardado === CLAVE_PENDIENTE) {
    throw new ErrorHttp(401, 'Esta cuenta aún no tiene contraseña. Ejecuta "npm run reset-passwords" en el proyecto.');
  }
  if (!fila || !verificarClave(clave, guardado)) throw new ErrorHttp(401, 'Correo o contraseña incorrectos.');
  if (String(fila.estado).toLowerCase() !== 'activo') throw new ErrorHttp(403, 'Tu cuenta no está activa. Comunícate con la tienda.');

  const usuario = formaUsuario(fila);
  // El personal necesita un id_empleado para poder responder comentarios
  if (['Administrador', 'Empleado'].includes(usuario.rol) && !usuario.id_empleado) {
    usuario.id_empleado = await transaccion((conn) => asegurarEmpleado(conn, fila.id_persona, usuario.rol));
  }

  const token = crearToken({
    id: usuario.id,
    rol: nombreRol(usuario.rol),
    idCliente: usuario.id_cliente,
    idEmpleado: usuario.id_empleado,
  });

  res.json({
    id: usuario.id,
    documento: usuario.documento,
    nombre_completo: usuario.nombre_completo,
    correo: usuario.correo,
    rol: usuario.rol,
    id_cliente: usuario.id_cliente,
    id_empleado: usuario.id_empleado,
    token,
  });
}));

const CONSULTAS_EMPRESA = {
  Domiciliaria: {
    rol: 'EmpresaDomiciliaria',
    sql: `SELECT edo_id AS id, edo_nombre AS nombre, edo_direccion AS direccion,
                 edo_estado AS estado, edo_password AS clave
          FROM empresa_domiciliarios WHERE edo_nombre = ?`,
  },
  Proveedora: {
    rol: 'EmpresaProveedora',
    sql: `SELECT epr_id AS id, epr_nombre AS nombre, epr_direccion AS direccion,
                 NULL AS estado, epr_password AS clave
          FROM empresa_proveedor WHERE epr_nombre = ?`,
  },
};
console.log('Ruta /login-empresa cargada');
router.post('/login-empresa', ruta(async (req, res) => {
  const nombre = String(req.body?.nombre || '').trim().replace(/\s+/g, ' ');
  const clave = String(req.body?.password || '');
  const tipoElegido = req.body?.tipo === 'Proveedora' ? 'Proveedora' : 'Domiciliaria';
  if (!nombre || !clave) throw new ErrorHttp(400, 'Ingresa el nombre de la empresa y la contraseña.');

  // Se busca primero en el tipo elegido y luego en el otro (igual que hacía el login original)
  const orden = tipoElegido === 'Domiciliaria' ? ['Domiciliaria', 'Proveedora'] : ['Proveedora', 'Domiciliaria'];

  for (const tipo of orden) {
    const { sql, rol } = CONSULTAS_EMPRESA[tipo];
    const [filas] = await pool.query(sql, [nombre]);

    for (const fila of filas) {
      const guardado = fila.clave && (Buffer.isBuffer(fila.clave) ? fila.clave.toString('utf8') : String(fila.clave));
      if (!guardado) continue; // empresa sin contraseña todavía: no puede entrar
      if (!verificarClave(clave, guardado)) continue;

      if (fila.estado && String(fila.estado).toLowerCase() !== 'activo') {
        throw new ErrorHttp(403, 'Esta empresa está inactiva. Contacta al administrador.');
      }

      const token = crearToken({ id: fila.id, rol, idCliente: null, idEmpleado: null });
      return res.json({
        id: fila.id,
        nombre: fila.nombre,
        direccion: fila.direccion,
        tipo,
        rol,
        token,
      });
    }
  }

  throw new ErrorHttp(401, 'Nombre de empresa o contraseña incorrectos.');
}));

// LOGIN DOMICILIARIO: número de documento + contraseña
// LOGIN DOMICILIARIO: número de documento + contraseña
router.post('/login-domiciliario', ruta(async (req, res) => {
  const documento = String(req.body?.documento || '').trim();
  const clave = String(req.body?.password || '');

  if (!documento || !clave) {
    throw new ErrorHttp(400, 'Ingresa tu número de documento y contraseña.');
  }

  // Si tu llave primaria se llama distinto a dom_id (por ejemplo id_domiciliario), cámbiala aquí
  const [filas] = await pool.query(
    `SELECT dom_documento AS id,
            dom_documento AS documento,
            dom_nombre AS nombre,
            dom_apellido AS apellido,
            dom_estado AS estado,
            edo_id,
            \`contraseña\` AS clave
     FROM domiciliario
     WHERE dom_documento = ?
     LIMIT 1`,
    [documento]
  );

  const fila = filas[0];
  const guardado = fila?.clave
    ? (Buffer.isBuffer(fila.clave) ? fila.clave.toString('utf8') : String(fila.clave))
    : '';

  // Valida hash scrypt; si la contraseña en BD aún está en texto plano (sin "$"), la compara directamente
  const claveValida = fila && guardado
    ? (guardado.includes('$') ? verificarClave(clave, guardado) : clave === guardado)
    : false;

  if (!fila || !claveValida) {
    throw new ErrorHttp(401, 'Documento o contraseña incorrectos.');
  }

  // Si el estado es "Inactivo" o "Bloqueado", bloquea el ingreso (en tu imagen figura "Disponible")
  const estadoLower = String(fila.estado || '').trim().toLowerCase();
  if (['inactivo', 'bloqueado', 'suspendido'].includes(estadoLower)) {
    throw new ErrorHttp(403, 'Tu cuenta de domiciliario no está activa.');
  }

  const rolNormalizado = nombreRol('Domiciliario');
  const token = crearToken({
    id: fila.id,
    rol: rolNormalizado,
    idDomiciliario: fila.id,
    edoId: fila.edo_id,
    idCliente: null,
    idEmpleado: null,
  });

  res.json({
    id: fila.id,
    documento: fila.documento,
    nombre: fila.nombre,
    apellido: fila.apellido,
    correo: null,
    rol: rolNormalizado,
    token,
  });
}));
export default router;