// Conexión con el servidor de TecnoCash (Express + MySQL). Ver carpeta /server.
export const API_DB = import.meta.env.VITE_API_DB || 'http://localhost:4000';
const SESSION_KEY = 'tecnocash_session';

// El token está en la sesión general o, para los domiciliarios, en su propia sesión
const leerToken = () => {
  for (const clave of [SESSION_KEY, 'sesionDomiciliario']) {
    try {
      const token = JSON.parse(localStorage.getItem(clave))?.token;
      if (token) return token;
    } catch { /* sesión dañada: se ignora */ }
  }
  return null;
};

// fetch hacia el servidor: agrega el token de la sesión y, si hay cuerpo JSON, el tipo JSON.
export async function apiFetch(ruta, opciones = {}) {
  const token = leerToken();
  const esFormData = typeof FormData !== 'undefined' && opciones.body instanceof FormData;
  const headers = {
    ...(!esFormData && opciones.body ? { 'Content-Type': 'application/json' } : {}),
    ...(opciones.headers || {}),
  };
  if (token) headers.Authorization = `Bearer ${token}`;
  const res = await fetch(`${API_DB}${ruta}`, { ...opciones, headers });
  // Sesión vencida: se limpia y se pide iniciar sesión de nuevo
  if (res.status === 401 && token) {
    localStorage.removeItem(SESSION_KEY);
    window.location.href = '/inicio_sesion';
  }
  return res;
}

// Lee el JSON de una respuesta sin romper si viene vacía
export const leerJson = async (res) => { try { return await res.json(); } catch { return null; } };

// Mensaje de error amigable a partir de una respuesta del servidor
export async function mensajeError(res, porDefecto = 'No se pudo completar la acción.') {
  const j = await leerJson(res);
  return j?.error || porDefecto;
}