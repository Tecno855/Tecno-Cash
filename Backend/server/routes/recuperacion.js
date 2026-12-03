// Recuperación de contraseña por correo.
//   POST /api/auth/olvide-clave          { correo }            -> envía un enlace de un solo uso (siempre responde igual)
//   GET  /api/auth/verificar-clave-token ?token=               -> { valido }  (la pantalla lo usa antes de mostrar el formulario)
//   POST /api/auth/restablecer-clave     { token, password }   -> guarda la contraseña nueva
// Cubre personas (cliente / empleado / administrador) y, si tienen correo guardado, domiciliarios y empresas.
import { Router } from 'express';
import crypto from 'node:crypto';
import { pool, transaccion } from '../db.js';
import { config } from '../config.js';
import { hashClave } from '../middleware/auth.js';
import { ruta, ErrorHttp, emailValido } from '../utils/util.js';
import { enviarCorreo, plantilla } from '../utils/correo.js';

const router = Router();

const MENSAJE_GENERICO = 'Si el correo está registrado, te enviamos un enlace para restablecer tu contraseña. Revisa tu bandeja de entrada y la carpeta de spam.';
const ENLACE_INVALIDO = 'El enlace no es válido o ya venció. Solicita uno nuevo.';
const sha256 = (t) => crypto.createHash('sha256').update(t).digest('hex');

// ---- límite de intentos (en memoria; basta para un solo servidor) ----
const intentos = new Map();
function limitar(clave, max, ventanaMs = 15 * 60 * 1000) {
  const ahora = Date.now();
  const recientes = (intentos.get(clave) || []).filter((t) => ahora - t < ventanaMs);
  if (recientes.length >= max) throw new ErrorHttp(429, 'Demasiados intentos. Espera unos minutos e inténtalo de nuevo.');
  recientes.push(ahora);
  intentos.set(clave, recientes);
  if (intentos.size > 5000) for (const [k, v] of intentos) if (!v.some((t) => ahora - t < ventanaMs)) intentos.delete(k);
}

// ---- tipos de cuenta que pueden recuperar su contraseña ----
const CUENTAS = {
  usuario: {
    buscar: `SELECT u.id_usuario AS ref, p.nombres AS nombre
             FROM usuario u JOIN persona p ON p.id_persona = u.id_persona
             WHERE LOWER(p.correo) = ? AND LOWER(p.estado) = 'activo'`,
    correoDe: `SELECT p.correo AS correo, p.nombres AS nombre FROM usuario u JOIN persona p ON p.id_persona = u.id_persona WHERE u.id_usuario = ?`,
    guardar: 'UPDATE usuario SET password_hash = ? WHERE id_usuario = ?',
  },
  domiciliario: {
    buscar: `SELECT dom_documento AS ref, dom_nombre AS nombre FROM domiciliario WHERE LOWER(dom_correo) = ?`,
    correoDe: `SELECT dom_correo AS correo, dom_nombre AS nombre FROM domiciliario WHERE dom_documento = ?`,
    guardar: 'UPDATE domiciliario SET `contraseña` = ? WHERE dom_documento = ?',
  },
  empresa_domiciliaria: {
    buscar: `SELECT edo_id AS ref, edo_nombre AS nombre FROM empresa_domiciliarios
             WHERE LOWER(edo_correo) = ? AND (edo_estado IS NULL OR LOWER(edo_estado) <> 'inactivo')`,
    correoDe: `SELECT edo_correo AS correo, edo_nombre AS nombre FROM empresa_domiciliarios WHERE edo_id = ?`,
    guardar: 'UPDATE empresa_domiciliarios SET edo_password = ? WHERE edo_id = ?',
  },
  empresa_proveedora: {
    buscar: `SELECT epr_id AS ref, epr_nombre AS nombre FROM empresa_proveedor WHERE LOWER(epr_correo) = ?`,
    correoDe: `SELECT epr_correo AS correo, epr_nombre AS nombre FROM empresa_proveedor WHERE epr_id = ?`,
    guardar: 'UPDATE empresa_proveedor SET epr_password = ? WHERE epr_id = ?',
  },
};

async function cuentasPorCorreo(correo) {
  const encontradas = [];
  for (const [tipo, c] of Object.entries(CUENTAS)) {
    const [filas] = await pool.query(c.buscar, [correo]);
    for (const f of filas) encontradas.push({ tipo, ref: String(f.ref), nombre: f.nombre });
  }
  return encontradas;
}

async function enviarEnlace(cuenta, correo) {
  const token = crypto.randomBytes(32).toString('hex');
  await transaccion(async (conn) => {
    // Un solo enlace vigente por cuenta: los anteriores dejan de servir
    await conn.query('UPDATE recuperacion_clave SET rec_usado = 1 WHERE rec_tipo = ? AND rec_ref = ? AND rec_usado = 0', [cuenta.tipo, cuenta.ref]);
    await conn.query(
      'INSERT INTO recuperacion_clave (rec_tipo, rec_ref, rec_token_hash, rec_expira) VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL ? MINUTE))',
      [cuenta.tipo, cuenta.ref, sha256(token), config.recuperacionMinutos],
    );
  });

  const enlace = `${config.appUrl}/restablecer_clave?token=${token}`;
  const { html, texto } = plantilla({
    titulo: 'Restablecer tu contraseña',
    saludo: `Hola, ${cuenta.nombre}.`,
    parrafos: [
      'Recibimos una solicitud para restablecer la contraseña de tu cuenta de Tecno Cash.',
      `Este enlace es de un solo uso y vence en ${config.recuperacionMinutos} minutos.`,
      'Si tú no lo pediste, ignora este mensaje: tu contraseña actual sigue funcionando.',
    ],
    boton: 'Crear nueva contraseña',
    enlace,
  });
  const r = await enviarCorreo({ para: correo, asunto: 'Restablece tu contraseña de Tecno Cash', texto, html });
  if (r.enviado) console.log(`[recuperación] Correo enviado a ${correo} (${cuenta.tipo}).`);
}

// Siempre responde lo mismo, exista o no el correo, para no revelar quién tiene cuenta
router.post('/olvide-clave', ruta(async (req, res) => {
  const correo = String(req.body?.correo || '').trim().toLowerCase();
  if (!emailValido(correo) || correo.length > 100) throw new ErrorHttp(400, 'Ingresa un correo válido.', { campo: 'correo' });

  limitar(`ip:${req.ip}`, 10);
  limitar(`correo:${correo}`, 3);

  // Limpieza: los enlaces vencidos hace más de un día ya no sirven para nada
  await pool.query('DELETE FROM recuperacion_clave WHERE rec_expira < DATE_SUB(NOW(), INTERVAL 1 DAY)');

  const cuentas = await cuentasPorCorreo(correo);
  // Solo en la consola del servidor (a quien consulta se le responde siempre lo mismo)
  console.log(`[recuperación] Solicitud para ${correo}: ${cuentas.length ? `${cuentas.length} cuenta(s) encontrada(s)` : 'NO hay ninguna cuenta activa con ese correo, no se envía nada'}.`);
  for (const cuenta of cuentas) {
    try {
      await enviarEnlace(cuenta, correo);
    } catch (e) {
      // El fallo se registra en el servidor, pero a quien consulta se le responde igual
      console.error(`[recuperación] No se pudo enviar el correo (${cuenta.tipo}):`, e.message);
    }
  }
  res.json({ mensaje: MENSAJE_GENERICO });
}));

const tokenValido = (t) => /^[a-f0-9]{64}$/.test(String(t || ''));

router.get('/verificar-clave-token', ruta(async (req, res) => {
  limitar(`verif:${req.ip}`, 60);
  const token = String(req.query.token || '');
  if (!tokenValido(token)) return res.json({ valido: false });
  const [[f]] = await pool.query(
    'SELECT rec_id FROM recuperacion_clave WHERE rec_token_hash = ? AND rec_usado = 0 AND rec_expira > NOW()',
    [sha256(token)],
  );
  res.json({ valido: Boolean(f) });
}));

router.post('/restablecer-clave', ruta(async (req, res) => {
  limitar(`reset:${req.ip}`, 20);
  const token = String(req.body?.token || '');
  const clave = String(req.body?.password || '');
  if (!tokenValido(token)) throw new ErrorHttp(400, ENLACE_INVALIDO);
  if (clave.length < 8) throw new ErrorHttp(400, 'La contraseña debe tener mínimo 8 caracteres.', { campo: 'password' });
  if (clave.length > 100) throw new ErrorHttp(400, 'La contraseña no puede superar los 100 caracteres.', { campo: 'password' });

  const cuenta = await transaccion(async (conn) => {
    const [[f]] = await conn.query(
      'SELECT rec_id, rec_tipo, rec_ref FROM recuperacion_clave WHERE rec_token_hash = ? AND rec_usado = 0 AND rec_expira > NOW() FOR UPDATE',
      [sha256(token)],
    );
    if (!f) throw new ErrorHttp(400, ENLACE_INVALIDO);
    const def = CUENTAS[f.rec_tipo];
    const [r] = await conn.query(def.guardar, [hashClave(clave), f.rec_ref]);
    if (!r.affectedRows) throw new ErrorHttp(400, ENLACE_INVALIDO);
    // El enlace usado (y cualquier otro de esa cuenta) deja de servir
    await conn.query('UPDATE recuperacion_clave SET rec_usado = 1 WHERE rec_tipo = ? AND rec_ref = ?', [f.rec_tipo, f.rec_ref]);
    return { tipo: f.rec_tipo, ref: f.rec_ref };
  });

  // Aviso de seguridad: si no fuiste tú, sabes que tu cuenta cambió
  try {
    const [[d]] = await pool.query(CUENTAS[cuenta.tipo].correoDe, [cuenta.ref]);
    if (d?.correo) {
      const { html, texto } = plantilla({
        titulo: 'Tu contraseña fue cambiada',
        saludo: `Hola, ${d.nombre}.`,
        parrafos: [
          'La contraseña de tu cuenta de Tecno Cash se acaba de restablecer.',
          'Si no fuiste tú, comunícate con la tienda de inmediato.',
        ],
      });
      await enviarCorreo({ para: d.correo, asunto: 'Tu contraseña de Tecno Cash fue cambiada', texto, html });
    }
  } catch (e) {
    console.error('[recuperación] No se pudo enviar el aviso de cambio:', e.message);
  }

  // El tipo permite llevar a cada quien a su pantalla de login (personas, domiciliarios o empresas)
  res.json({ mensaje: 'Tu contraseña fue actualizada. Ya puedes iniciar sesión.', tipo: cuenta.tipo });
}));

export default router;
