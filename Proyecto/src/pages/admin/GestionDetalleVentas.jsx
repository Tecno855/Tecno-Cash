import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch } from '../../services/api';
import { moneda, fechaCorta } from '../../utils/formato';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_DETALLE = '/api/detalle-ventas';

const claseEstado = (e) => (e === 'Completada' ? 'activo' : e === 'Cancelada' ? 'inactivo' : '');

const COLUMNAS = [
  { titulo: 'Pedido', className: 'gp-mono', render: (r) => `#${r.ventaId}` },
  { titulo: 'Fecha', className: 'gp-mono', render: (r) => fechaCorta(r.fecha) },
  { titulo: 'Cliente', render: (r) => r.cliente },
  { titulo: 'Producto', className: 'gp-name', render: (r) => <>{r.producto} <small className="gp-mono" style={{ opacity: 0.6 }}>{r.codigo}</small></> },
  { titulo: 'Cant.', className: 'gp-mono', render: (r) => r.cantidad },
  { titulo: 'Precio', className: 'gp-mono', render: (r) => moneda(r.precio) },
  { titulo: 'Subtotal', className: 'gp-mono', render: (r) => moneda(r.subtotal) },
  { titulo: 'Estado', render: (r) => <span className={`badge ${claseEstado(r.estado)}`}>{r.estado}</span> },
];

function Kpi({ icono, label, valor, hint }) {
  return (
    <div className="gp-kpi gp-kpi-static">
      <span className="gp-kpi-icon"><i className={`bi ${icono}`} /></span>
      <span className="gp-kpi-label">{label}</span>
      <span className="gp-kpi-value">{valor}</span>
      <span className="gp-kpi-hint">{hint}</span>
    </div>
  );
}

export default function GestionDetalleVentas() {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargar = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_DETALLE);
      if (!res.ok) throw new Error();
      setFilas(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargar(); }, []);

  const chips = useMemo(() => [
    { id: 'todos', label: 'Todos', n: filas.length },
    { id: 'Completada', label: 'Completadas', n: filas.filter((r) => r.estado === 'Completada').length },
    { id: 'En proceso', label: 'En proceso', n: filas.filter((r) => r.estado === 'En proceso').length },
    { id: 'Cancelada', label: 'Canceladas', n: filas.filter((r) => r.estado === 'Cancelada').length },
  ], [filas]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filas.filter((r) => {
      if (filtro !== 'todos' && r.estado !== filtro) return false;
      return !q || [r.ventaId, r.cliente, r.producto, r.codigo, r.categoria].some((c) => String(c ?? '').toLowerCase().includes(q));
    });
  }, [filas, busqueda, filtro]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda, filtro] });

  const hayFiltros = Boolean(busqueda) || filtro !== 'todos';
  const limpiarFiltros = () => { setBusqueda(''); setFiltro('todos'); };

  // Las ventas canceladas no suman a lo vendido
  const validas = filas.filter((r) => r.estado !== 'Cancelada');
  const unidades = validas.reduce((a, r) => a + r.cantidad, 0);
  const total = validas.reduce((a, r) => a + r.subtotal, 0);
  const pedidos = new Set(validas.map((r) => r.ventaId)).size;

  return (
    <div className="gp-page">
      <nav className="gp-nav">
        <Link to="/administrador" className="gp-logo">
          <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 44 }} />
        </Link>
        <div className="gp-user">
          <span className="gp-avatar"><i className="bi bi-person-fill" /></span>
          <span>Hola, <strong>{sesion?.nombre_completo || sesion?.nombre || 'Usuario'}</strong></span>
        </div>
      </nav>

      <main className="gp-main">
        <header className="gp-header">
          <div>
            <h1><i className="bi bi-receipt-cutoff" /> Detalle de Ventas</h1>
            <p>Cada producto vendido, con su pedido, cliente, cantidad y subtotal.</p>
          </div>
          <div className="gp-header-actions">
            <button className="gp-btn gp-btn-ghost" onClick={cargar}><i className="bi bi-arrow-clockwise" /> Actualizar</button>
            <Link to="/gestion_ventas" className="gp-btn gp-btn-ghost"><i className="bi bi-cart-check" /> Ver pedidos</Link>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando detalle de ventas...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargar}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de ventas">
              <Kpi icono="bi-receipt" label="Pedidos" valor={pedidos} hint="sin contar cancelados" />
              <Kpi icono="bi-box-seam" label="Unidades vendidas" valor={unidades} hint="sin contar cancelados" />
              <Kpi icono="bi-cash-coin" label="Total vendido" valor={moneda(total)} hint="productos, sin envío" />
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por pedido, cliente, producto o código"
              selects={[]}
              chips={chips}
              chipActivo={filtro}
              onChip={setFiltro}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={filas.length}
              totalFiltrado={filtrados.length}
              etiqueta="Productos vendidos"
              vacioSinDatos="Aún no hay ventas registradas."
              vacioSinResultados="Ningún registro coincide con los filtros."
            />
          </>
        )}
      </main>
    </div>
  );
}
