// Consultas y formato compartidos para usuarios (auth.js y usuarios.js)
import { nombreRol } from '../middleware/auth.js';

export const SQL_USUARIO = `
  SELECT u.id_usuario, u.username, u.password_hash, u.id_persona, u.id_rol, r.nombre_rol,
         p.tipo_documento, p.numero_documento, p.nombres, p.apellidos, p.telefono, p.correo, p.direccion, p.estado,
         (SELECT MIN(c.id_cliente) FROM cliente c WHERE c.id_persona = p.id_persona) AS id_cliente,
         (SELECT MIN(c.fecha_nacimiento) FROM cliente c WHERE c.id_persona = p.id_persona) AS fecha_nacimiento,
         (SELECT MIN(e.id_empleado) FROM empleado e WHERE e.id_persona = p.id_persona) AS id_empleado
  FROM usuario u
  JOIN persona p ON p.id_persona = u.id_persona
  JOIN rol r ON r.id_rol = u.id_rol`;

const ESTADOS = { activo: 'Activo', inactivo: 'Inactivo', vacaciones: 'Vacaciones', licencia: 'Licencia' };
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
    rol: nombreRol(f.nombre_rol),
    estado: estadoVisible(f.estado),
  };
}

// Crea la fila de empleado si la persona aún no la tiene (los comentarios se responden con un id_empleado)
export async function asegurarEmpleado(conn, idPersona, rol) {
  const [[ya]] = await conn.query('SELECT MIN(id_empleado) AS id FROM empleado WHERE id_persona = ?', [idPersona]);
  if (ya.id) return ya.id;
  const cargo = rol === 'Administrador' ? 'Administrador de Sistema' : 'Empleado de tienda';
  const [r] = await conn.query('INSERT INTO empleado (cargo, salario, fecha_ingreso, id_persona) VALUES (?, NULL, CURDATE(), ?)', [cargo, idPersona]);
  return r.insertId;
}

export async function asegurarCliente(conn, idPersona) {
  const [[ya]] = await conn.query('SELECT MIN(id_cliente) AS id FROM cliente WHERE id_persona = ?', [idPersona]);
  if (ya.id) return ya.id;
  const [r] = await conn.query('INSERT INTO cliente (fecha_nacimiento, id_persona) VALUES (NULL, ?)', [idPersona]);
  return r.insertId;
}
