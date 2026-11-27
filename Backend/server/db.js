import mysql from 'mysql2/promise';
import { config } from './config.js';

// dateStrings: las fechas llegan como 'AAAA-MM-DD' (sin cambios de zona horaria)
// decimalNumbers: los DECIMAL llegan como número y no como texto
export const pool = mysql.createPool({
  ...config.db,
  waitForConnections: true,
  connectionLimit: 10,
  dateStrings: true,
  decimalNumbers: true,
  charset: 'utf8mb4',
});

// Ejecuta varias operaciones en una sola transacción: si algo falla, no queda nada a medias.
export async function transaccion(fn) {
  const conn = await pool.getConnection();
  try {
    await conn.beginTransaction();
    const resultado = await fn(conn);
    await conn.commit();
    return resultado;
  } catch (error) {
    await conn.rollback();
    throw error;
  } finally {
    conn.release();
  }
}
