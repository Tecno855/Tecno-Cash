// Formatos compartidos por las pantallas de Compras y Entregas

export const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

export const moneda = (valor) => '$' + Number(valor || 0).toLocaleString('es-CO');

// 'AAAA-MM-DD' -> 'DD/MM/AAAA' sin pasar por Date (así la zona horaria no cambia el día)
export const fechaCorta = (fecha) => {
  const [a, m, d] = String(fecha || '').split('-');
  return a && m && d ? `${d.slice(0, 2)}/${m}/${a}` : 'N/A';
};

export const hoy = () => new Date().toLocaleDateString('en-CA');

// Clase del "badge" según el estado (los colores ya existen en gestion_ventas.css)
export const claseBadge = (estado) => {
  const e = String(estado || '').toLowerCase();
  if (e === 'completada') return 'disponible';
  if (e === 'en proceso') return 'en_proceso';
  return 'agotado';
};
