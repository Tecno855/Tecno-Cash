import crypto from 'node:crypto';
import { config } from '../config.js';

// ---------- Contraseñas (scrypt, viene incluido en Node) ----------
export const CLAVE_PENDIENTE = 'PENDIENTE_RESET';

export function hashClave(clave) {
  const sal = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(String(clave), sal, 64).toString('hex');
  return `scrypt$${sal}$${hash}`;
}

export function verificarClave(clave, guardado) {
  const texto = Buffer.isBuffer(guardado) ? guardado.toString('utf8') : String(guardado || '');
  const [tipo, sal, hash] = texto.split('$');
  if (tipo !== 'scrypt' || !sal || !hash) return false;
  const esperado = Buffer.from(hash, 'hex');
  const calculado = crypto.scryptSync(String(clave), sal, esperado.length);
  if (esperado.length !== calculado.length) return false;
  return crypto.timingSafeEqual(esperado, calculado);
}

// Útil si en pruebas quedó alguna clave en texto plano en la tabla (ej. 'tiendita123*')
export function verificarClaveFlexible(clave, guardado) {
  const texto = Buffer.isBuffer(guardado) ? guardado.toString('utf8') : String(guardado ?? '');
  if (!texto || texto === CLAVE_PENDIENTE) return false;
  if (texto.startsWith('scrypt$')) return verificarClave(clave, texto);
  const a = Buffer.from(String(clave ?? ''), 'utf8');
  const b = Buffer.from(texto, 'utf8');
  return a.length === b.length && crypto.timingSafeEqual(a, b);
}

// ---------- Token de sesión firmado (HMAC) ----------
const firmar = (cuerpo) => crypto.createHmac('sha256', config.secreto).update(cuerpo).digest('base64url');

export function crearToken(datos, horas = 2) {
  const cuerpo = Buffer.from(JSON.stringify({ ...datos, exp: Date.now() + horas * 3600 * 1000 })).toString('base64url');
  return `${cuerpo}.${firmar(cuerpo)}`;
}

export function leerToken(token) {
  if (!token || typeof token !== 'string' || !token.includes('.')) return null;
  const [cuerpo, firma] = token.split('.');
  const buena = Buffer.from(firmar(cuerpo));
  const recibida = Buffer.from(String(firma));
  if (buena.length !== recibida.length || !crypto.timingSafeEqual(buena, recibida)) return null;
  try {
    const datos = JSON.parse(Buffer.from(cuerpo, 'base64url').toString('utf8'));
    return datos.exp > Date.now() ? datos : null;
  } catch {
    return null;
  }
}

// ---------- Roles ----------
export const nombreRol = (texto) => {
  const t = String(texto || '').trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1).toLowerCase() : '';
};

// ---------- Middlewares ----------
export function sesionOpcional(req, _res, next) {
  const cabecera = req.headers.authorization || '';
  req.sesion = cabecera.startsWith('Bearer ') ? leerToken(cabecera.slice(7)) : null;
  next();
}

export function requiereSesion(req, res, next) {
  if (!req.sesion) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  next();
}

export const requiereRol = (...roles) => (req, res, next) => {
  if (!req.sesion) return res.status(401).json({ error: 'Debes iniciar sesión.' });
  if (!roles.includes(req.sesion.rol)) {
    console.log('403 bloqueado -> rol en token:', JSON.stringify(req.sesion.rol), '| roles permitidos:', roles);
    return res.status(403).json({ error: 'No tienes permiso para esta acción.' });
  }
  next();
};

// Las dos cuentas de la parte proveedora usan el rol 'EmpresaProveedora'; la del proveedor (persona) lleva además su documento.
export const soloEmpresaProveedora = [
  requiereRol('EmpresaProveedora'),
  (req, res, next) => (req.sesion.documento
    ? res.status(403).json({ error: 'Esta acción es de la empresa proveedora.' })
    : next()),
];
export const soloProveedorPersona = [
  requiereRol('EmpresaProveedora'),
  (req, res, next) => (req.sesion.documento
    ? next()
    : res.status(403).json({ error: 'Esta acción es del proveedor asignado.' })),
];
