// Reglas del chat bot guardadas en MySQL (tabla chat_bot). Las edita el administrador en "Gestión del chat bot"
// y las leen el asistente flotante y la página /cliente/chatbot.
import { apiFetch } from '../services/api';

export const normalizar = (t) =>
  String(t ?? '').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

// Si el servidor no responde, el chat sigue funcionando con sus respuestas de siempre
export async function cargarReglas() {
  try {
    const res = await apiFetch('/api/chatbot-reglas');
    if (!res.ok) return [];
    const datos = await res.json();
    return Array.isArray(datos) ? datos : [];
  } catch {
    return [];
  }
}

// Una palabra clave coincide si está completa en el mensaje o, siendo larga (5+ letras), si está contenida en él
const coincide = (entrada, clave) => {
  if (!clave) return false;
  if (` ${entrada} `.includes(` ${clave} `)) return true;
  return clave.length >= 5 && entrada.includes(clave);
};

// Devuelve la regla cuya palabra clave más larga aparece en el mensaje (los pasos "fallback" no se buscan por palabras)
export function buscarRegla(texto, reglas) {
  const entrada = normalizar(texto);
  if (!entrada) return null;
  let mejor = null;
  let puntaje = 0;
  for (const r of reglas) {
    if (r.fallback) continue;
    for (const k of r.palabrasClave || []) {
      const clave = normalizar(k);
      if (coincide(entrada, clave) && clave.length > puntaje) { mejor = r; puntaje = clave.length; }
    }
  }
  return mejor;
}

export const reglaFallback = (reglas) => reglas.find((r) => r.fallback) || null;

// Pasos que se muestran en orden: la regla y, si no es final, sus "siguientes pasos" (máximo 5, sin repetir)
export function cadenaDePasos(regla, reglas) {
  const cadena = [];
  const vistos = new Set();
  let actual = regla;
  while (actual && !vistos.has(actual.id) && cadena.length < 5) {
    cadena.push({ respuesta: actual.respuesta, botones: actual.botones || [] });
    vistos.add(actual.id);
    actual = actual.final ? null : reglas.find((r) => r.id === actual.siguientePaso) || null;
  }
  return cadena;
}
