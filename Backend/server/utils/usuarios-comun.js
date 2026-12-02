// Consultas y formato compartidos para usuarios (auth.js y usuarios.js)
import { nombreRol } from '../middleware/auth.js';

export const SQL_USUARIO = `
  SELECT u.id_usuario, u.username, u.password_hash, u.id_persona, u.id_rol, r.nombre_rol,
         p.tipo_documento, p.numero_documento, p.nombres, p.apellidos, p.telefono, p.correo, p.direccion, p.estado,
         (SELECT MIN(c.id_cliente) FROM cliente c WHERE c.id_persona = p.id_persona) AS id_cliente,
         (SELECT MIN(c.fecha_nacimiento) FROM cliente c WHERE c.id_persona = p.id_persona) AS fecha_nacimiento,
         e.id_empleado,
         e.cargo,
         e.salario,
         e.fecha_ingreso
  FROM usuario u
  JOIN persona p ON p.id_persona = u.id_persona
  JOIN rol r ON r.id_rol = u.id_rol
  LEFT JOIN empleado e ON e.id_empleado = (
    SELECT MIN(e2.id_empleado) FROM empleado e2 WHERE e2.id_persona = p.id_persona
  )`;

const ESTADOS = {
  activo: 'Activo',
  inactivo: 'Inactivo',
  vacaciones: 'Vacaciones',
  licencia: 'Licencia',
};

export const estadoVisible = (e) => ESTADOS[String(e || '').toLowerCase()] || e;

export const estadoBD = (e) => {
  const v = String(e || '').toLowerCase();
  return ESTADOS[v] ? v : null;
};

// Misma forma que tenía el JSON de usuarios (nombre_completo, documento, celular...), sin la contraseña
export function formaUsuario(f) {
  return {
    id: f.id_usuario,
    username: f.username,
    id_persona: f.id_persona,
    id_cliente: f.id_cliente ?? null,
    id_empleado: f.id_empleado ?? null,
    documento: f.numero_documento,
    tipo_documento: f.tipo_documento,
    nombre_completo: `${f.nombres} ${f.apellidos}`.trim(),
    nombres: f.nombres,
    apellidos: f.apellidos,
    correo: f.correo,
    celular: f.telefono || '',
    direccion: f.direccion || '',
    fecha_nacimiento: f.fecha_nacimiento || '',
    cargo: f.cargo ?? '',
    salario: f.salario ?? '',
    fecha_ingreso: f.fecha_ingreso ? String(f.fecha_ingreso).slice(0, 10) : '',
    rol: nombreRol(f.nombre_rol),
    estado: estadoVisible(f.estado),
  };
}

// Crea la fila de empleado si la persona aún no la tiene (los comentarios se responden con un id_empleado)
export async function asegurarEmpleado(conn, idPersona, rol, datos = {}) {
  const [[ya]] = await conn.query(
    'SELECT id_empleado FROM empleado WHERE id_persona = ? ORDER BY id_empleado ASC LIMIT 1',
    [idPersona]
  );

  const cargoPorDefecto = rol === 'Administrador' ? 'Administrador de Sistema' : 'Empleado de tienda';
  const cargo = datos.cargo !== undefined && datos.cargo !== null && datos.cargo !== ''
    ? datos.cargo
    : cargoPorDefecto;
  const salario = datos.salario !== undefined ? datos.salario : null;
  const fechaIngreso = datos.fecha_ingreso || null;

  if (ya?.id_empleado) {
    if (
      datos.cargo !== undefined ||
      datos.salario !== undefined ||
      datos.fecha_ingreso !== undefined
    ) {
      await conn.query(
        `UPDATE empleado
         SET cargo = COALESCE(?, cargo),
             salario = CASE WHEN ? IS NOT NULL THEN ? ELSE salario END,
             fecha_ingreso = COALESCE(?, fecha_ingreso)
         WHERE id_empleado = ?`,
        [cargo, salario, salario, fechaIngreso, ya.id_empleado]
      );
    }
    return ya.id_empleado;
  }

  const [r] = await conn.query(
    `INSERT INTO empleado (cargo, salario, fecha_ingreso, id_persona)
     VALUES (?, ?, COALESCE(?, CURDATE()), ?)`,
    [cargo, salario, fechaIngreso, idPersona]
  );
  return r.insertId;
}

export async function asegurarCliente(conn, idPersona) {
  const [[ya]] = await conn.query(
    'SELECT MIN(id_cliente) AS id FROM cliente WHERE id_persona = ?',
    [idPersona]
  );
  if (ya?.id) return ya.id;
  const [r] = await conn.query(
    'INSERT INTO cliente (fecha_nacimiento, id_persona) VALUES (NULL, ?)',
    [idPersona]
  );
  return r.insertId;
}