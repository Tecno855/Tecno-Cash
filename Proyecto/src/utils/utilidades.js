// Utilidades compartidas por la interfaz del cliente logueado
export const SESSION_KEY = 'tecnocash_session';
export const CART_KEY = 'tecnocash_cart'; // misma clave que usan catalogo.jsx, carrito.jsx y FormularioPago.jsx
export const ENVIO = 15000;

export const leerSesion = () => {
  try { return JSON.parse(localStorage.getItem(SESSION_KEY)) || null; } catch { return null; }
};
export const esCliente = (s) => !!s && String(s.rol).toLowerCase() === 'cliente';
export const esEmpleado = (s) => !!s && String(s.rol).toLowerCase() === 'empleado';
// Quien usa la tienda con el diseño nuevo (/cliente): clientes y empleados
export const usaTiendaNueva = (s) => esCliente(s) || esEmpleado(s);

export const leerCarrito = () => {
  try {
    const c = JSON.parse(localStorage.getItem(CART_KEY));
    return Array.isArray(c) ? c : [];
  } catch { return []; }
};
export const guardarCarrito = (c) => {
  localStorage.setItem(CART_KEY, JSON.stringify(c));
  window.dispatchEvent(new Event('tc-cart')); // avisa al menú para actualizar el contador
};
export const contarCarrito = () => leerCarrito().reduce((a, p) => a + (Number(p.cantidad) || 0), 0);

export const pesos = (n) => '$' + Number(n || 0).toLocaleString('es-CO');
// Las imágenes pueden ser base64 (data:) o rutas antiguas como "../Imagenes/x.jpg"
export const imgSrc = (img) => (img ? String(img).replace(/^\.{1,2}\//, '/') : '');
export const fechaLarga = (f) => {
  const d = new Date(f);
  return isNaN(d) ? String(f || '') : d.toLocaleDateString('es-CO', { day: 'numeric', month: 'long', year: 'numeric' });
};
