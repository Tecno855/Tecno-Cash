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
          FROM empresa_domiciliarios WHERE LOWER(TRIM(edo_nombre)) = LOWER(TRIM(?))`,
  },
  Proveedora: {
    rol: 'EmpresaProveedora',
    sql: `SELECT epr_id AS id, epr_nombre AS nombre, epr_direccion AS direccion,
                 NULL AS estado, epr_password AS clave
          FROM empresa_proveedor WHERE LOWER(TRIM(epr_nombre)) = LOWER(TRIM(?))`,
  },
};

router.post('/login-empresa', ruta(async (req, res) => {
  const nombre = String(req.body?.nombre || '').trim().replace(/\s+/g, ' ');
  const clave = String(req.body?.password || '');
  const tipoElegido = req.body?.tipo === 'Proveedora' ? 'Proveedora' : 'Domiciliaria';
  if (!nombre || !clave) throw new ErrorHttp(400, 'Ingresa el nombre de la empresa y la contraseña.');

  const orden = tipoElegido === 'Domiciliaria' ? ['Domiciliaria', 'Proveedora'] : ['Proveedora', 'Domiciliaria'];
  let encontroEmpresaSinClave = false;

  for (const tipo of orden) {
    const { sql, rol } = CONSULTAS_EMPRESA[tipo];
    const [filas] = await pool.query(sql, [nombre]);

    for (const fila of filas) {
      const guardado = fila.clave ? (Buffer.isBuffer(fila.clave) ? fila.clave.toString('utf8') : String(fila.clave)) : '';
      if (!guardado) {
        encontroEmpresaSinClave = true;
        continue;
      }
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

  if (encontroEmpresaSinClave) {
    throw new ErrorHttp(401, 'Esta empresa aún no tiene contraseña configurada en la base de datos.');
  }

  throw new ErrorHttp(401, 'Nombre de empresa o contraseña incorrectos.');
}));

// REGISTRO DE EMPRESA (pública): crea una empresa domiciliaria o proveedora con contraseña cifrada.
// El nombre debe ser único entre ambos tipos (con él se inicia sesión).
router.post('/registro-empresa', ruta(async (req, res) => {
  const b = req.body || {};
  const tipo = b.tipo === 'Proveedora' ? 'Proveedora' : 'Domiciliaria';
  const nombre = String(b.nombre || '').trim().replace(/\s+/g, ' ');
  const direccion = String(b.direccion || '').trim();
  const clave = String(b.password || '');

  if (!nombre || !direccion || !clave) throw new ErrorHttp(400, 'Completa todos los campos obligatorios.');
  if (nombre.length < 2) throw new ErrorHttp(400, 'El nombre de la empresa es muy corto.', { campo: 'nombre' });
  if (nombre.length > 100) throw new ErrorHttp(400, 'El nombre de la empresa no puede superar los 100 caracteres.', { campo: 'nombre' });
  if (direccion.length < 5) throw new ErrorHttp(400, 'Ingresa una dirección válida.', { campo: 'direccion' });
  if (direccion.length > 250) throw new ErrorHttp(400, 'La dirección no puede superar los 250 caracteres.', { campo: 'direccion' });
  if (clave.length < 8) throw new ErrorHttp(400, 'La contraseña debe tener mínimo 8 caracteres.', { campo: 'password' });

  const [dom] = await pool.query('SELECT 1 FROM empresa_domiciliarios WHERE edo_nombre = ? LIMIT 1', [nombre]);
  const [prov] = await pool.query('SELECT 1 FROM empresa_proveedor WHERE epr_nombre = ? LIMIT 1', [nombre]);
  if (dom.length || prov.length) throw new ErrorHttp(409, 'Ya existe una empresa registrada con ese nombre.', { campo: 'nombre' });

  const hash = hashClave(clave);
  const tabla = tipo === 'Domiciliaria'
    ? { nombre: 'edo_nombre', clave: 'edo_password', t: 'empresa_domiciliarios' }
    : { nombre: 'epr_nombre', clave: 'epr_password', t: 'empresa_proveedor' };
  if (tipo === 'Domiciliaria') {
    await pool.query(
      "INSERT INTO empresa_domiciliarios (edo_nombre, edo_direccion, edo_password, edo_estado) VALUES (?, ?, ?, 'Activo')",
      [nombre, direccion, hash],
    );
  } else {
    await pool.query('INSERT INTO empresa_proveedor (epr_nombre, epr_direccion, epr_password) VALUES (?, ?, ?)', [nombre, direccion, hash]);
  }

  // Comprobar que la contraseña quedó completa en la base (una columna corta la corta sin avisar)
  const [[guardada]] = await pool.query(`SELECT ${tabla.clave} AS clave FROM ${tabla.t} WHERE ${tabla.nombre} = ? LIMIT 1`, [nombre]);
  const textoGuardado = guardada?.clave ? (Buffer.isBuffer(guardada.clave) ? guardada.clave.toString('utf8') : String(guardada.clave)) : '';
  if (!verificarClave(clave, textoGuardado)) {
    await pool.query(`DELETE FROM ${tabla.t} WHERE ${tabla.nombre} = ?`, [nombre]);
    throw new ErrorHttp(500, `La columna ${tabla.clave} de la base de datos es muy corta para guardar la contraseña. Reinicia el servidor (npm run server) para que se corrija sola y vuelve a registrar la empresa.`);
  }
  res.status(201).json({ mensaje: 'Empresa registrada con éxito.', tipo });
}));

// LOGIN DOMICILIARIO: número de documento + contraseña
router.post('/login-domiciliario', ruta(async (req, res) => {
  const documento = String(req.body?.documento || '').trim();
  const clave = String(req.body?.password || '');

  if (!documento || !clave) {
    throw new ErrorHttp(400, 'Ingresa tu número de documento y contraseña.');
  }

  const [filas] = await pool.query(
    `SELECT dom_documento AS id,
            dom_documento AS documento,
            dom_nombre AS nombre,
            dom_apellido AS apellido,
            dom_correo AS correo,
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

  const claveValida = fila && guardado
    ? (guardado.includes('$') ? verificarClave(clave, guardado) : clave === guardado)
    : false;

  if (!fila || !claveValida) {
    throw new ErrorHttp(401, 'Documento o contraseña incorrectos.');
  }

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
    correo: fila.correo || null,
    rol: rolNormalizado,
    token,
  });
}));

// LOGIN PROVEEDOR: número de documento + contraseña (tabla proveedores)
router.post('/login-proveedor', ruta(async (req, res) => {
  const documento = String(req.body?.documento || '').trim();
  const clave = String(req.body?.password || '');

  if (!documento || !clave) {
    throw new ErrorHttp(400, 'Ingresa tu número de documento y contraseña.');
  }

  const [filas] = await pool.query(
    `SELECT prv_documento AS id,
            prv_documento AS documento,
            prv_nombre AS nombre,
            prv_apellido AS apellido,
            prv_correo AS correo,
            prv_estado AS estado,
            epr_id,
            prv_password AS clave
     FROM proveedores
     WHERE prv_documento = ?
     LIMIT 1`,
    [documento]
  );

  const fila = filas[0];
  const guardado = fila?.clave
    ? (Buffer.isBuffer(fila.clave) ? fila.clave.toString('utf8') : String(fila.clave))
    : '';

  if (fila && guardado === CLAVE_PENDIENTE) {
    throw new ErrorHttp(401, 'Esta cuenta aún no tiene contraseña configurada.');
  }

  const claveValida = fila && guardado
    ? (guardado.includes('$') ? verificarClave(clave, guardado) : clave === guardado)
    : false;

  if (!fila || !claveValida) {
    throw new ErrorHttp(401, 'Documento o contraseña incorrectos.');
  }

  const estadoLower = String(fila.estado || '').trim().toLowerCase();
  if (['inactivo', 'bloqueado', 'suspendido'].includes(estadoLower)) {
    throw new ErrorHttp(403, 'Tu cuenta de proveedor no está activa.');
  }

  // Rol exacto que exige requiereRol('EmpresaProveedora'); no se pasa por nombreRol
  const ROL_PROVEEDOR = 'EmpresaProveedora';
  const token = crearToken({
    id: fila.epr_id, // el dashboard usa req.sesion.id como epr_id
    rol: ROL_PROVEEDOR,
    documento: fila.documento,
    eprId: fila.epr_id,
    idCliente: null,
    idEmpleado: null,
  });

  res.json({
    id: fila.epr_id,
    documento: fila.documento,
    nombre: fila.nombre,
    apellido: fila.apellido,
    nombre_completo: `${fila.nombre || ''} ${fila.apellido || ''}`.trim(),
    correo: fila.correo || null,
    epr_id: fila.epr_id,
    estado: fila.estado,
    rol: ROL_PROVEEDOR,
    token,
  });
}));

export default router;