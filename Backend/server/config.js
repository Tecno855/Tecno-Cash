// Configuración del servidor. Lee el archivo .env (si existe) sin necesitar librerías extra.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const raiz = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');

function cargarEnv() {
  const archivo = path.join(raiz, '.env');
  if (!fs.existsSync(archivo)) return;
  for (const linea of fs.readFileSync(archivo, 'utf8').split(/\r?\n/)) {
    const m = linea.match(/^\s*([A-Za-z0-9_]+)\s*=\s*(.*?)\s*$/);
    if (!m || linea.trim().startsWith('#')) continue;
    if (!(m[1] in process.env)) process.env[m[1]] = m[2].replace(/^["']|["']$/g, '');
  }
}
cargarEnv();

export const config = {
  puerto: Number(process.env.PORT || 4000),
  secreto: process.env.AUTH_SECRET || 'tecnocash-secreto-de-desarrollo-cambialo',
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'tecno_cash',
  },
  // Dirección del frontend: a ella apunta el enlace del correo de recuperación
  appUrl: (process.env.APP_URL || 'http://localhost:5173').replace(/\/+$/, ''),
  // Minutos que dura el enlace de recuperación de contraseña
  recuperacionMinutos: Number(process.env.RECUPERACION_MINUTOS || 30),
  // Correo saliente. Sin SMTP_HOST el servidor NO envía nada: imprime el enlace en la consola (modo desarrollo)
  correo: {
    host: process.env.SMTP_HOST || '',
    port: Number(process.env.SMTP_PORT || 587),
    seguro: String(process.env.SMTP_SECURE || '').toLowerCase() === 'true', // true = puerto 465
    usuario: process.env.SMTP_USER || '',
    clave: process.env.SMTP_PASS || '',
    remitente: process.env.SMTP_FROM || 'Tecno Cash <no-responder@tecnocash.local>',
  },
};
