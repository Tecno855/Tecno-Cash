
import { useState } from 'react';

export const OPCIONES_POR_PAGINA = [5, 10, 20, 50];

export function usePaginacion(items, { porPaginaInicial = 10, reinicio = [] } = {}) {
  const [porPagina, setPorPagina] = useState(porPaginaInicial);
  const clave = JSON.stringify([reinicio, porPagina]);
  const [estado, setEstado] = useState({ pagina: 1, clave });

  const totalItems = items.length;
  const totalPaginas = Math.max(1, Math.ceil(totalItems / porPagina));
  // Si cambió un filtro la página vuelve a 1; si la lista se achicó, no se pasa de la última
  const pagina = Math.min(estado.clave === clave ? estado.pagina : 1, totalPaginas);

  const setPagina = (n) => setEstado({ pagina: Math.min(Math.max(1, n), totalPaginas), clave });

  const inicio = (pagina - 1) * porPagina; // posición real del primer elemento (útil para índices globales)
  const itemsPagina = items.slice(inicio, inicio + porPagina);

  return {
    itemsPagina,
    inicio,
    pagina,
    totalPaginas,
    totalItems,
    porPagina,
    setPagina,
    setPorPagina,
    propsPaginacion: { pagina, totalPaginas, totalItems, porPagina, onPagina: setPagina, onPorPagina: setPorPagina },
  };
}
