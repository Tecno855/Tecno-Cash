import React from 'react';

const normalizar = (o) => (typeof o === 'object' ? o : { value: o, label: o });

export default function FiltrosGestion({
  busqueda,
  onBusqueda,
  placeholder = 'Buscar',
  selects = [],
  variante,
  chips,
  chipActivo,
  onChip,
  hayFiltros,
  onLimpiar,
  children,
}) {
  const gp = variante === 'gp';

  const campos = selects.map((s, i) => (
    <select
      key={i}
      className={gp ? 'gp-select' : 'filter-select'}
      value={s.value}
      aria-label={s.ariaLabel}
      onChange={(e) => s.onChange(e.target.value)}
    >
      {s.opciones.map((o) => {
        const { value, label } = normalizar(o);
        return <option key={value} value={value}>{label}</option>;
      })}
    </select>
  ));

  if (!gp) {
    return (
      <div className="tc-filtros" style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
        {onBusqueda && (
          <input
            className="filter-select"
            style={{ minWidth: 280 }}
            placeholder={placeholder}
            value={busqueda}
            onChange={(e) => onBusqueda(e.target.value)}
          />
        )}
        {campos}
        {children}
      </div>
    );
  }

  return (
    <section className="gp-toolbar">
      {onBusqueda && (
        <label className="gp-search">
          <i className="bi bi-search"></i>
          <input placeholder={placeholder} value={busqueda} onChange={(e) => onBusqueda(e.target.value)} />
          {busqueda && (
            <button type="button" onClick={() => onBusqueda('')} aria-label="Limpiar búsqueda">
              <i className="bi bi-x-lg"></i>
            </button>
          )}
        </label>
      )}
      {campos}
      {chips && (
        <div className="gp-chips">
          {chips.map((c) => (
            <button key={c.id} className={chipActivo === c.id ? 'is-active' : ''} onClick={() => onChip(c.id)}>
              {c.label} <span>{c.n}</span>
            </button>
          ))}
        </div>
      )}
      {hayFiltros && onLimpiar && (
        <button className="gp-clear" onClick={onLimpiar}>
          <i className="bi bi-funnel"></i> Quitar filtros
        </button>
      )}
      {children}
    </section>
  );
}