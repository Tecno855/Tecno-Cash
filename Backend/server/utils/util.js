// Utilidades comunes de las rutas

// Express 4 no captura errores de funciones async: este envoltorio los manda al manejador de errores.
export const ruta = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

// Error "esperado" con código HTTP y mensaje para el usuario
export class ErrorHttp extends Error {
  constructor(estado, mensaje, extra = {}) {
    super(mensaje);
    this.estado = estado;
    this.extra = extra;
  }
}

export function manejadorErrores(error, _req, res, _next) {
  if (error instanceof ErrorHttp) return res.status(error.estado).json({ error: error.message, ...error.extra });
  if (error?.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'Ya existe un registro con esos datos.' });
  if (error?.code === 'ER_ROW_IS_REFERENCED_2') {
    return res.status(409).json({ error: 'No se puede eliminar porque tiene información relacionada.' });
  }
  // Mensajes de los procedimientos de inventario (stock insuficiente, supera el máximo...)
  if (error?.sqlState === '45000') return res.status(409).json({ error: String(error.sqlMessage || error.message).replace(/^(Error|Operacion cancelada):\s*/i, '') });
  if (error?.code === 'ER_NO_REFERENCED_ROW_2') return res.status(400).json({ error: 'Alguno de los datos relacionados no existe.' });
  console.error('[error]', error);
  res.status(500).json({ error: 'Error interno del servidor.' });
}

export const emailValido = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(c || ''));

// "Juan Carlos Pérez Gómez" -> { nombres: 'Juan Carlos', apellidos: 'Pérez Gómez' }
export function separarNombre(completo) {
  const p = String(completo || '').trim().split(/\s+/).filter(Boolean);
  if (p.length <= 1) return { nombres: p[0] || '', apellidos: '' };
  if (p.length === 2) return { nombres: p[0], apellidos: p[1] };
  if (p.length === 3) return { nombres: p[0], apellidos: p.slice(1).join(' ') };
  return { nombres: p.slice(0, 2).join(' '), apellidos: p.slice(2).join(' ') };
}

export const sinTildes = (t) => String(t || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
