import React from 'react';
import '../style/components/paginacion.css';
import { OPCIONES_POR_PAGINA } from '../hooks/usePaginacion';

// Números de página con "…" cuando hay muchas (ej. 1 … 4 5 6 … 20)
const paginasVisibles = (actual, total) => {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const set = new Set([1, total, actual - 1, actual, actual + 1]);
  const lista = [...set].filter((n) => n >= 1 && n <= total).sort((a, b) => a - b);
  const salida = [];
  lista.forEach((n, i) => {
    if (i > 0 && n - lista[i - 1] > 1) salida.push('…');
    salida.push(n);
  });
  return salida;
};

// Barra de paginación. Se oculta sola cuando la lista cabe en una sola página.
export default function Paginacion({
  pagina,
  totalPaginas,
  totalItems,
  porPagina,
  onPagina,
  onPorPagina,
  opciones = OPCIONES_POR_PAGINA,
  etiqueta = 'Filas',
}) {
  if (totalItems <= Math.min(...opciones)) return null;

  const desde = totalItems === 0 ? 0 : (pagina - 1) * porPagina + 1;
  const hasta = Math.min(pagina * porPagina, totalItems);

  return (
    <div className="tcp-pager">
      <div className="tcp-info">
        Mostrando <strong>{desde}–{hasta}</strong> de <strong>{totalItems}</strong>
      </div>

      <div className="tcp-nav" role="navigation" aria-label="Paginación">
        <button type="button" onClick={() => onPagina(1)} disabled={pagina === 1} aria-label="Primera página">«</button>
        <button type="button" onClick={() => onPagina(pagina - 1)} disabled={pagina === 1} aria-label="Página anterior">‹</button>

        {paginasVisibles(pagina, totalPaginas).map((n, i) =>
          n === '…' ? (
            <span key={`e${i}`} className="tcp-dots">…</span>
          ) : (
            <button
              type="button"
              key={n}
              className={n === pagina ? 'is-current' : ''}
              onClick={() => onPagina(n)}
              aria-current={n === pagina ? 'page' : undefined}
            >
              {n}
            </button>
          )
        )}

        <button type="button" onClick={() => onPagina(pagina + 1)} disabled={pagina === totalPaginas} aria-label="Página siguiente">›</button>
        <button type="button" onClick={() => onPagina(totalPaginas)} disabled={pagina === totalPaginas} aria-label="Última página">»</button>
      </div>

      <label className="tcp-size">
        {etiqueta}
        <select value={porPagina} onChange={(e) => onPorPagina(Number(e.target.value))}>
          {opciones.map((n) => <option key={n} value={n}>{n}</option>)}
        </select>
      </label>
    </div>
  );
}
