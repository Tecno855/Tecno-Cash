
import { pool } from '../db.js';
import { hashClave, CLAVE_PENDIENTE } from '../middleware/auth.js';

const PRUEBA = {
  admin: 'Admin123*',
  agutierrez: 'Empleado123*',
};
const POR_DEFECTO = 'Cliente123*';

const todos = process.argv.includes('--todos');
const [usuarios] = await pool.query(
  `SELECT id_usuario, username, password_hash FROM usuario ${todos ? '' : 'WHERE password_hash = ?'}`,
  todos ? [] : [CLAVE_PENDIENTE],
);

if (!usuarios.length) console.log('No hay usuarios pendientes.');
for (const u of usuarios) {
  const clave = PRUEBA[u.username] || POR_DEFECTO;
  await pool.query('UPDATE usuario SET password_hash = ? WHERE id_usuario = ?', [hashClave(clave), u.id_usuario]);
  console.log(`  ${u.username.padEnd(14)} -> ${clave}`);
}
await pool.end();
