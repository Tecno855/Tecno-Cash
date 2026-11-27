import React from 'react';
import Paginacion from './Paginacion';

export const Badge = ({ estado, porDefecto = 'Activo' }) => {
  const valor = estado || porDefecto;
  return <span className={`badge ${String(valor).toLowerCase().replace(/\s+/g, '-')}`}>{valor}</span>;
};


export default function TablaGestion({
  columnas,
  pag,
  totalGeneral,
  totalFiltrado,
  getKey = (item) => item.id,
  onEditar,
  onEliminar,
  accionesExtra,
  etiqueta = 'Registros',
  variante,
  vacioSinDatos = 'No hay registros.',
  vacioSinResultados = 'Ningún registro coincide con la búsqueda.',
}) {
  const gp = variante === 'gp';
  const hayAcciones = Boolean(onEditar || onEliminar || accionesExtra);
  const totalColumnas = columnas.length + (hayAcciones ? 1 : 0);

  const tabla = (
    <table>
      <thead>
        <tr>
          {columnas.map((c) => <th key={c.titulo}>{c.titulo}</th>)}
          {hayAcciones && <th>Acciones</th>}
        </tr>
      </thead>
      <tbody>
        {totalFiltrado === 0 && (
          <tr>
            <td colSpan={totalColumnas} className={gp ? 'gp-empty' : 'tc-vacio'}>
              {totalGeneral === 0 ? vacioSinDatos : vacioSinResultados}
            </td>
          </tr>
        )}

        {pag.itemsPagina.map((item) => (
          <tr key={getKey(item)}>
            {columnas.map((c) => (
              <td key={c.titulo} className={c.className}>{c.render(item)}</td>
            ))}
            {hayAcciones && (
              <td>
                <div className="acciones">
                  {accionesExtra?.(item)}
                  {onEditar && (
                    <button className="btn-editar" title="Editar" onClick={() => onEditar(item)}>
                      <i className="bi bi-pencil-fill"></i>
                    </button>
                  )}
                  {onEliminar && (
                    <button className="btn-eliminar" title="Eliminar" onClick={() => onEliminar(item)}>
                      <i className="bi bi-trash-fill"></i>
                    </button>
                  )}
                </div>
              </td>
            )}
          </tr>
        ))}
      </tbody>
    </table>
  );

  const paginador = <Paginacion {...pag.propsPaginacion} etiqueta={etiqueta} />;

  if (gp) {
    return (
      <section className="gp-table-card">
        <div className="gp-table-scroll">{tabla}</div>
        {totalFiltrado > 0 && paginador}
      </section>
    );
  }

  return (
    <div className="table-container">
      {tabla}
      {paginador}
    </div>
  );
}