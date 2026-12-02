import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_INVENTARIO = '/api/inventario-detalle';
const API_EDITAR = '/api/inventario';

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const esBajo = (r) => r.stock > 0 && r.stock <= r.stockMinimo;

const COLUMNAS = [
  { titulo: 'Código', className: 'gp-mono', render: (r) => r.codigo },
  { titulo: 'Producto', className: 'gp-name', render: (r) => r.producto },
  { titulo: 'Categoría', render: (r) => r.categoria },
  {
    titulo: 'Stock',
    className: 'gp-mono',
    render: (r) => <span style={{ color: r.stock === 0 ? '#ff5f5f' : esBajo(r) ? '#ffbe3c' : undefined, fontWeight: 600 }}>{r.stock}</span>,
  },
  { titulo: 'Mínimo', className: 'gp-mono', render: (r) => r.stockMinimo },
  { titulo: 'Máximo', className: 'gp-mono', render: (r) => r.stockMaximo },
  {
    titulo: 'Estado',
    render: (r) => <span className={`badge ${r.estado === 'Disponible' ? 'activo' : 'inactivo'}`}>{r.estado}</span>,
  },
];

function Kpi({ icono, label, valor, hint }) {
  return (
    <div className="gp-kpi">
      <span className="gp-kpi-icon"><i className={`bi ${icono}`} /></span>
      <span className="gp-kpi-label">{label}</span>
      <span className="gp-kpi-value">{valor}</span>
      <span className="gp-kpi-hint">{hint}</span>
    </div>
  );
}

export default function GestionInventario() {
  const [filas, setFilas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtro, setFiltro] = useState('todos');
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({ stock: '', stockMinimo: '', stockMaximo: '' });
  const [guardando, setGuardando] = useState(false);

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargar = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_INVENTARIO);
      if (!res.ok) throw new Error();
      setFilas(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargar(); }, []);

  useEffect(() => {
    if (!editando) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [editando]);

  const chips = useMemo(() => [
    { id: 'todos', label: 'Todos', n: filas.length },
    { id: 'bajo', label: 'Stock bajo', n: filas.filter(esBajo).length },
    { id: 'agotado', label: 'Agotados', n: filas.filter((r) => r.stock === 0).length },
  ], [filas]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return filas.filter((r) => {
      if (filtro === 'bajo' && !esBajo(r)) return false;
      if (filtro === 'agotado' && r.stock !== 0) return false;
      return !q || [r.codigo, r.producto, r.categoria].some((c) => String(c ?? '').toLowerCase().includes(q));
    });
  }, [filas, busqueda, filtro]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda, filtro] });

  const hayFiltros = Boolean(busqueda) || filtro !== 'todos';
  const limpiarFiltros = () => { setBusqueda(''); setFiltro('todos'); };

  const abrirEdicion = (r) => {
    setEditando(r);
    setForm({ stock: String(r.stock), stockMinimo: String(r.stockMinimo), stockMaximo: String(r.stockMaximo) });
  };
  const cerrarModal = () => { setEditando(null); setGuardando(false); };
  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    if (!editando) return;

    const valores = { stock: form.stock, stockMinimo: form.stockMinimo, stockMaximo: form.stockMaximo };
    for (const [campo, v] of Object.entries(valores)) {
      if (v === '' || !/^\d+$/.test(String(v).trim())) {
        return swalWarn('Dato no válido', 'El stock, el mínimo y el máximo deben ser números enteros iguales o mayores a 0.');
      }
      valores[campo] = Number(v);
    }
    if (valores.stockMinimo > valores.stockMaximo) return swalWarn('Dato no válido', 'El stock mínimo no puede ser mayor que el máximo.');
    if (valores.stock > valores.stockMaximo) return swalWarn('Dato no válido', 'El stock supera el máximo. Sube el máximo primero.');

    try {
      setGuardando(true);
      const res = await apiFetch(`${API_EDITAR}/${editando.id}`, { method: 'PATCH', body: JSON.stringify(valores) });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo actualizar el inventario.'));
      cerrarModal();
      await cargar();
      swalOk('Inventario actualizado');
    } catch (err) {
      setGuardando(false);
      swalErr(err.message || 'No se pudo actualizar el inventario.');
    }
  };

  const bajos = filas.filter(esBajo).length;
  const agotados = filas.filter((r) => r.stock === 0).length;
  const unidades = filas.reduce((a, r) => a + r.stock, 0);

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
            <h1><i className="bi bi-box-seam-fill" /> Gestión de Inventario</h1>
            <p>Existencias, mínimos y máximos de cada producto.</p>
          </div>
          <div className="gp-header-actions">
            <button className="gp-btn gp-btn-ghost" onClick={cargar}><i className="bi bi-arrow-clockwise" /> Actualizar</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando inventario...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargar}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de inventario">
              <Kpi icono="bi-boxes" label="Productos" valor={filas.length} hint="con inventario" />
              <Kpi icono="bi-stack" label="Unidades" valor={unidades} hint="en existencia" />
              <Kpi icono="bi-exclamation-triangle" label="Stock bajo" valor={bajos} hint="en o bajo el mínimo" />
              <Kpi icono="bi-x-octagon" label="Agotados" valor={agotados} hint="sin existencias" />
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por código, producto o categoría"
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
              onEditar={abrirEdicion}
              etiqueta="Productos"
              vacioSinDatos="No hay productos con inventario."
              vacioSinResultados="Ningún producto coincide con los filtros."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${editando ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-box-seam" /></div>
            <div>
              <h2>Ajustar inventario</h2>
              <div className="sub">{editando ? `${editando.codigo} · ${editando.producto}` : ''}</div>
            </div>
          </div>

          {editando && (
            <form onSubmit={guardar}>
              <div className="gp-field">
                <label>Stock actual</label>
                <input name="stock" type="number" min="0" step="1" value={form.stock} onChange={cambiar} autoFocus />
              </div>
              <div className="gp-two">
                <div className="gp-field">
                  <label>Stock mínimo</label>
                  <input name="stockMinimo" type="number" min="0" step="1" value={form.stockMinimo} onChange={cambiar} />
                </div>
                <div className="gp-field">
                  <label>Stock máximo</label>
                  <input name="stockMaximo" type="number" min="0" step="1" value={form.stockMaximo} onChange={cambiar} />
                </div>
              </div>
              <button type="submit" className="gp-btn gp-btn-light gp-submit" disabled={guardando}>
                {guardando ? 'Guardando...' : 'Guardar cambios'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
