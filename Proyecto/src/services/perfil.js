// "Cambiar mis datos" del cliente (carrito y pago): lee y guarda en MySQL, no en el navegador.
import { apiFetch, leerJson, mensajeError } from './api';

const SESSION_KEY = 'tecnocash_session';
const leerSesion = () => { try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch { return null; } };

// Datos reales del cliente en sesión. Devuelve null si no se pudo consultar.
export async function cargarMiPerfil() {
  try {
    const sesion = leerSesion();
    const res = await apiFetch('/api/usuarios');
    if (!res.ok) return null;
    const lista = await res.json();
    return (Array.isArray(lista) && lista.find((u) => u.id === sesion?.id)) || null;
  } catch {
    return null;
  }
}

// Del registro del servidor al formulario de los modales
export const perfilAFormulario = (u) => ({
  nombre: u?.nombres || '',
  apellido: u?.apellidos || '',
  correo: u?.correo || '',
  telefono: u?.celular || '',
  direccion: u?.direccion || '',
});

// Guarda en MySQL y deja la sesión local al día (la contraseña nunca se guarda en el navegador)
export async function guardarMiPerfil(form) {
  const sesion = leerSesion();
  if (!sesion?.id) return { ok: false, error: 'Tu sesión venció. Inicia sesión de nuevo.' };

  const cuerpo = {
    nombres: String(form.nombre || '').trim(),
    apellidos: String(form.apellido || '').trim(),
    correo: String(form.correo || '').trim(),
    celular: String(form.telefono || '').trim(),
    direccion: String(form.direccion || '').trim(),
  };
  if (form.password) cuerpo.password = form.password;

  try {
    const res = await apiFetch(`/api/usuarios/${sesion.id}`, { method: 'PATCH', body: JSON.stringify(cuerpo) });
    if (!res.ok) return { ok: false, error: await mensajeError(res, 'No se pudieron guardar los datos.') };
    const u = await leerJson(res);
    const nueva = {
      ...sesion,
      nombre_completo: u?.nombre_completo || `${cuerpo.nombres} ${cuerpo.apellidos}`.trim(),
      correo: u?.correo || cuerpo.correo,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(nueva));
    return { ok: true, sesion: nueva };
  } catch {
    return { ok: false, error: 'No se pudo conectar con el servidor.' };
  }
}
