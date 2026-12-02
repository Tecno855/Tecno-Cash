import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { hashClave, requiereSesion, requiereRol, nombreRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido, separarNombre } from '../utils/util.js';
import { SQL_USUARIO, formaUsuario, estadoBD, asegurarEmpleado, asegurarCliente } from '../utils/usuarios-comun.js';

const router = Router();
const ES_STAFF = (s) => ['Administrador', 'Empleado'].includes(s.rol);

// ROLES disponibles (para el selector de asignación)
router.get('/roles', requiereRol('Administrador'), ruta(async (_req, res) => {
  const [filas] = await pool.query('SELECT id_rol, nombre_rol FROM rol ORDER BY id_rol');
  res.json(filas.map((f) => ({ id: f.id_rol, nombre: nombreRol(f.nombre_rol) })));
}));

// Los roles base mandan en los permisos de toda la app: no se renombran ni se eliminan
const ROLES_BASE = ['administrador', 'empleado', 'cliente'];
const esRolBase = (nombre) => ROLES_BASE.includes(String(nombre || '').trim().toLowerCase());

function nombreRolValido(b) {
  const v = String(b?.nombre ?? '').trim().replace(/\s+/g, ' ');
  if (!v) throw new ErrorHttp(400, 'El nombre del rol no puede estar vacío.', { campo: 'nombre' });
  if (v.length > 50) throw new ErrorHttp(400, 'El nombre del rol no puede superar los 50 caracteres.', { campo: 'nombre' });
  return v;
}

async function leerRol(id) {
  const [[f]] = await pool.query('SELECT id_rol, nombre_rol FROM rol WHERE id_rol = ?', [id]);
  if (!f) throw new ErrorHttp(404, 'El rol no existe.');
  return f;
}

async function rolLibre(nombre, idActual = 0) {
  const [r] = await pool.query('SELECT 1 FROM rol WHERE LOWER(nombre_rol) = LOWER(?) AND id_rol <> ? LIMIT 1', [nombre, idActual]);
  if (r.length) throw new ErrorHttp(409, 'Ya existe otro rol con ese nombre.', { campo: 'nombre' });
}

router.post('/roles', requiereRol('Administrador'), ruta(async (req, res) => {
  const nombre = nombreRolValido(req.body);
  await rolLibre(nombre);
  const [r] = await pool.query('INSERT INTO rol (nombre_rol) VALUES (?)', [nombre]);
  res.status(201).json({ id: r.insertId, nombre: nombreRol(nombre) });
}));

router.patch('/roles/:id', requiereRol('Administrador'), ruta(async (req, res) => {
  const id = Number(req.params.id);
  const actual = await leerRol(id);
  if (esRolBase(actual.nombre_rol)) {
    throw new ErrorHttp(409, `El rol "${nombreRol(actual.nombre_rol)}" es base del sistema y no se puede renombrar.`);
  }
  const nombre = nombreRolValido(req.body);
  if (esRolBase(nombre)) throw new ErrorHttp(409, 'Ese nombre está reservado para un rol base del sistema.', { campo: 'nombre' });
  await rolLibre(nombre, id);
  await pool.query('UPDATE rol SET nombre_rol = ? WHERE id_rol = ?', [nombre, id]);
  res.json({ id, nombre: nombreRol(nombre) });
}));

router.delete('/roles/:id', requiereRol('Administrador'), ruta(async (req, res) => {
  const id = Number(req.params.id);
  const actual = await leerRol(id);
  if (esRolBase(actual.nombre_rol)) {
    throw new ErrorHttp(409, `El rol "${nombreRol(actual.nombre_rol)}" es base del sistema y no se puede eliminar.`);
  }
  // La base borraría en cascada a los usuarios de ese rol: se impide a mano
  const [[uso]] = await pool.query('SELECT COUNT(*) AS n FROM usuario WHERE id_rol = ?', [id]);
  if (uso.n > 0) throw new ErrorHttp(409, `No se puede eliminar: ${uso.n} usuario(s) tienen este rol.`);
  await pool.query('DELETE FROM rol WHERE id_rol = ?', [id]);
  res.json({ eliminado: true });
}));

// LISTAR: el personal ve a todos; un cliente solo se ve a sí mismo
router.get('/usuarios', requiereSesion, ruta(async (req, res) => {
  const soloMio = !ES_STAFF(req.sesion);
  const [filas] = await pool.query(
    `${SQL_USUARIO} ${soloMio ? 'WHERE u.id_usuario = ?' : ''} ORDER BY u.id_usuario`,
    soloMio ? [req.sesion.id] : []
  );
  res.json(filas.map(formaUsuario));
}));

// ACTUALIZAR: el administrador edita a cualquiera (incluido rol y estado); cada persona edita sus propios datos
router.patch('/usuarios/:id', requiereSesion, ruta(async (req, res) => {
  const id = Number(req.params.id);
  const esAdmin = req.sesion.rol === 'Administrador';
  if (!esAdmin && req.sesion.id !== id) {
    throw new ErrorHttp(403, 'Solo puedes modificar tus propios datos.');
  }

  const b = req.body || {};
  const quiereClave = b.contrasena ?? b['contraseña'] ?? b.password;

  const actualizado = await transaccion(async (conn) => {
    const [[actual]] = await conn.query(`${SQL_USUARIO} WHERE u.id_usuario = ? FOR UPDATE`, [id]);
    if (!actual) throw new ErrorHttp(404, 'El usuario no existe.');

    // --- datos personales ---
    const cambios = {};
    if (b.nombres !== undefined || b.apellidos !== undefined) {
      // Nombres y apellidos por separado (así un nombre compuesto no se parte mal)
      const nombres = String(b.nombres ?? actual.nombres ?? '').trim().replace(/\s+/g, ' ');
      const apellidos = String(b.apellidos ?? actual.apellidos ?? '').trim().replace(/\s+/g, ' ');
      if (!nombres) throw new ErrorHttp(400, 'El nombre no puede estar vacío.', { campo: 'nombres' });
      if (nombres.length > 100 || apellidos.length > 100) throw new ErrorHttp(400, 'El nombre o el apellido es demasiado largo.');
      cambios.nombres = nombres;
      cambios.apellidos = apellidos;
    } else if (b.nombre_completo !== undefined) {
      const { nombres, apellidos } = separarNombre(b.nombre_completo);
      if (!nombres) throw new ErrorHttp(400, 'El nombre no puede estar vacío.');
      cambios.nombres = nombres;
      cambios.apellidos = apellidos;
    }
    if (b.correo !== undefined) {
      const correo = String(b.correo).trim().toLowerCase();
      if (!emailValido(correo) || correo.length > 100) {
        throw new ErrorHttp(400, 'Escribe un correo válido.', { campo: 'correo' });
      }
      const [dup] = await conn.query(
        'SELECT 1 FROM persona WHERE LOWER(correo) = ? AND id_persona <> ? LIMIT 1',
        [correo, actual.id_persona]
      );
      if (dup.length) throw new ErrorHttp(409, 'Ese correo ya está registrado.', { campo: 'correo' });
      cambios.correo = correo;
    }
    if (b.documento !== undefined) {
      const documento = String(b.documento).trim();
      if (!/^\d{6,20}$/.test(documento)) {
        throw new ErrorHttp(400, 'El número de documento no es válido.', { campo: 'documento' });
      }
      const [dup] = await conn.query(
        'SELECT 1 FROM persona WHERE numero_documento = ? AND id_persona <> ? LIMIT 1',
        [documento, actual.id_persona]
      );
      if (dup.length) throw new ErrorHttp(409, 'Ese documento ya está registrado.', { campo: 'documento' });
      cambios.numero_documento = documento;
    }
    if (b.tipo_documento !== undefined) cambios.tipo_documento = String(b.tipo_documento).trim().slice(0, 50);
    if (b.celular !== undefined) cambios.telefono = String(b.celular).trim().slice(0, 20) || null;
    if (b.direccion !== undefined) cambios.direccion = String(b.direccion).trim().slice(0, 150) || null;

    // --- estado (solo administrador) ---
    if (esAdmin && b.estado !== undefined) {
      const estado = estadoBD(b.estado);
      if (!estado) throw new ErrorHttp(400, 'El estado no es válido.');
      if (estado !== 'activo' && req.sesion.id === id) {
        throw new ErrorHttp(400, 'No puedes desactivar tu propia cuenta.');
      }
      cambios.estado = estado;
    }

    if (Object.keys(cambios).length) {
      const campos = Object.keys(cambios).map((c) => `${c} = ?`).join(', ');
      await conn.query(
        `UPDATE persona SET ${campos} WHERE id_persona = ?`,
        [...Object.values(cambios), actual.id_persona]
      );
    }

    if (b.fecha_nacimiento !== undefined) {
      const f = String(b.fecha_nacimiento || '').trim();
      if (f && (!/^\d{4}-\d{2}-\d{2}$/.test(f) || new Date(f) > new Date())) {
        throw new ErrorHttp(400, 'La fecha de nacimiento no es válida.');
      }
      const idCliente = await asegurarCliente(conn, actual.id_persona);
      await conn.query('UPDATE cliente SET fecha_nacimiento = ? WHERE id_cliente = ?', [f || null, idCliente]);
    }

    // --- contraseña ---
    if (quiereClave !== undefined && quiereClave !== '') {
      if (String(quiereClave).length < 6) {
        throw new ErrorHttp(400, 'La contraseña debe tener al menos 6 caracteres.');
      }
      await conn.query('UPDATE usuario SET password_hash = ? WHERE id_usuario = ?', [hashClave(quiereClave), id]);
    }

    // --- rol funcional y datos de empleado (solo administrador) ---
    const esEmpleadoFinal =
      b.rol !== undefined
        ? nombreRol(b.rol) === 'Empleado'
        : nombreRol(actual.nombre_rol) === 'Empleado';

    if (esAdmin && b.rol !== undefined && nombreRol(b.rol) !== nombreRol(actual.nombre_rol)) {
      if (req.sesion.id === id) throw new ErrorHttp(400, 'No puedes cambiar tu propio rol.');
      const [roles] = await conn.query(
        'SELECT id_rol, nombre_rol FROM rol WHERE LOWER(nombre_rol) = ? LIMIT 1',
        [String(b.rol).trim().toLowerCase()]
      );
      if (!roles.length) throw new ErrorHttp(400, 'El rol no existe.');
      const nuevo = nombreRol(roles[0].nombre_rol);

      if (nombreRol(actual.nombre_rol) === 'Administrador') {
        const [[{ total }]] = await conn.query(
          "SELECT COUNT(*) AS total FROM usuario u JOIN rol r ON r.id_rol = u.id_rol WHERE LOWER(r.nombre_rol) = 'administrador'"
        );
        if (total <= 1) throw new ErrorHttp(400, 'Debe existir al menos un administrador.');
      }

      await conn.query('UPDATE usuario SET id_rol = ? WHERE id_usuario = ?', [roles[0].id_rol, id]);

      if (nuevo === 'Cliente') {
        await asegurarCliente(conn, actual.id_persona);
      } else {
        await asegurarEmpleado(conn, actual.id_persona, nuevo);
      }

      // Limpiar datos laborales cuando deja de ser Empleado (sin borrar la fila de empleado)
      if (nuevo !== 'Empleado') {
        await conn.query(
          'UPDATE empleado SET cargo = NULL, salario = NULL, fecha_ingreso = NULL WHERE id_persona = ?',
          [actual.id_persona]
        );
      }
    }

    // Guardar atributos específicos de EMPLEADO solo cuando el rol final sea Empleado
    if (
      esAdmin &&
      esEmpleadoFinal &&
      (b.cargo !== undefined || b.salario !== undefined || b.fecha_ingreso !== undefined)
    ) {
      await asegurarEmpleado(conn, actual.id_persona, 'Empleado');

      const cargo =
        b.cargo !== undefined ? String(b.cargo ?? '').trim() || null : actual.cargo ?? null;
      const salario =
        b.salario !== undefined && b.salario !== '' && b.salario !== null
          ? Number(b.salario)
          : actual.salario ?? null;
      const fechaIngreso =
        b.fecha_ingreso !== undefined && b.fecha_ingreso !== ''
          ? String(b.fecha_ingreso).slice(0, 10)
          : actual.fecha_ingreso
            ? String(actual.fecha_ingreso).slice(0, 10)
            : null;

      if (!cargo) throw new ErrorHttp(400, 'El cargo es obligatorio para un empleado.');
      if (salario === null || Number.isNaN(salario) || salario <= 0) {
        throw new ErrorHttp(400, 'El salario / pago mensual debe ser mayor a 0.');
      }
      if (fechaIngreso && !/^\d{4}-\d{2}-\d{2}$/.test(fechaIngreso)) {
        throw new ErrorHttp(400, 'La fecha de ingreso no es válida.');
      }

      await conn.query(
        'UPDATE empleado SET cargo = ?, salario = ?, fecha_ingreso = ? WHERE id_persona = ?',
        [cargo, salario, fechaIngreso, actual.id_persona]
      );
    }

    const [[final]] = await conn.query(`${SQL_USUARIO} WHERE u.id_usuario = ?`, [id]);
    return formaUsuario(final);
  });

  res.json(actualizado);
}));

// ELIMINAR (solo administrador). Si ya tiene compras o comentarios no se borra: se inactiva para no perder el historial.
router.delete('/usuarios/:id', requiereRol('Administrador'), ruta(async (req, res) => {
  const id = Number(req.params.id);
  if (req.sesion.id === id) {
    throw new ErrorHttp(400, 'No puedes eliminar tu propia cuenta mientras tienes la sesión activa.');
  }

  const resultado = await transaccion(async (conn) => {
    const [[actual]] = await conn.query(`${SQL_USUARIO} WHERE u.id_usuario = ?`, [id]);
    if (!actual) throw new ErrorHttp(404, 'El usuario no existe.');
    if (nombreRol(actual.nombre_rol) === 'Administrador') {
      const [[{ total }]] = await conn.query(
        "SELECT COUNT(*) AS total FROM usuario u JOIN rol r ON r.id_rol = u.id_rol WHERE LOWER(r.nombre_rol) = 'administrador'"
      );
      if (total <= 1) throw new ErrorHttp(400, 'Debe existir al menos un administrador.');
    }
    try {
      await conn.query('DELETE FROM persona WHERE id_persona = ?', [actual.id_persona]);
      return { eliminado: true };
    } catch (error) {
      if (error.code !== 'ER_ROW_IS_REFERENCED_2') throw error;
      return { eliminado: false };
    }
  });

  if (!resultado.eliminado) {
    await pool.query(
      "UPDATE persona SET estado = 'inactivo' WHERE id_persona = (SELECT id_persona FROM usuario WHERE id_usuario = ?)",
      [id]
    );
    return res.json({
      eliminado: false,
      inactivado: true,
      mensaje: 'El usuario tiene ventas o comentarios, así que se dejó Inactivo en lugar de eliminarlo.',
    });
  }
  res.json({ eliminado: true });
}));

export default router;