import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_CATEGORIAS = '/api/categorias';

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const COLUMNAS = [
  { titulo: 'Código', className: 'gp-mono', render: (r) => r.id },
  { titulo: 'Nombre', className: 'gp-name', render: (r) => r.nombre },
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

export default function GestionCategorias() {
  const [categorias, setCategorias] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null); // null = creando
  const [nombre, setNombre] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarCategorias = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_CATEGORIAS);
      if (!res.ok) throw new Error();
      setCategorias(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargarCategorias(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return categorias;
    return categorias.filter((c) => [c.id, c.nombre].some((v) => String(v ?? '').toLowerCase().includes(q)));
  }, [categorias, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda] });

  const hayFiltros = Boolean(busqueda);
  const limpiarFiltros = () => setBusqueda('');

  const abrirCreacion = () => { setEditando(null); setNombre(''); setModalAbierto(true); };
  const abrirEdicion = (c) => { setEditando(c); setNombre(c.nombre || ''); setModalAbierto(true); };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };

  const guardarCategoria = async (e) => {
    e.preventDefault();
    const valor = nombre.trim();

    if (!valor) return swalWarn('Campo obligatorio', 'El nombre de la categoría no puede estar vacío.');
    if (categorias.some((c) => c.id !== editando?.id && String(c.nombre).toLowerCase() === valor.toLowerCase()))
      return swalErr('Ya existe otra categoría con ese nombre.', 'Categoría duplicada');

    try {
      const res = await apiFetch(editando ? `${API_CATEGORIAS}/${editando.id}` : API_CATEGORIAS, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify({ nombre: valor }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo guardar la categoría.'));
      const fueEdicion = Boolean(editando);
      cerrarModal();
      await cargarCategorias();
      swalOk(fueEdicion ? 'Categoría actualizada' : 'Categoría creada');
    } catch (err) {
      swalErr(err.message || 'No se pudo guardar la categoría.');
    }
  };

  const eliminarCategoria = async (c) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar categoría?',
      text: `Se eliminará "${c.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`${API_CATEGORIAS}/${c.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar la categoría.'));
      await cargarCategorias();
      swalOk('Categoría eliminada');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar la categoría.'); }
  };

  return (
    <div className="gp-page">
      <nav className="gp-nav">
        <Link to="/administrador" className="gp-logo">
          <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 44 }} />
        </Link>
        <div className="gp-user">
          <span className="gp-avatar"><i className="bi bi-person-fill" /></span>
          <span>Hola, <strong>{sesion?.nombre || 'Administrador'}</strong></span>
        </div>
      </nav>

      <main className="gp-main">
        <header className="gp-header">
          <div>
            <h1><i className="bi bi-tags-fill" /> Gestión de Categorías</h1>
            <p>Administración de las categorías de productos.</p>
          </div>
          <div className="gp-header-actions">
            <button className="gp-btn gp-btn-light" onClick={abrirCreacion}><i className="bi bi-plus-lg" /> Nueva categoría</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando categorías...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarCategorias}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de categorías">
              <Kpi icono="bi-tags" label="Categorías" valor={categorias.length} hint="registradas" />
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por código o nombre"
              selects={[]}
              chips={[]}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={categorias.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarCategoria}
              etiqueta="Categorías"
              vacioSinDatos="No hay categorías registradas. Crea la primera con «Nueva categoría»."
              vacioSinResultados="Ninguna categoría coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-tag" /></div>
            <div>
              <h2>{editando ? 'Editar categoría' : 'Nueva categoría'}</h2>
              <div className="sub">{editando ? `Código: ${editando.id}` : 'Categoría de productos'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarCategoria}>
              <div className="gp-field">
                <label>Nombre de la categoría</label>
                <input name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
              </div>
              <button type="submit" className="gp-btn gp-btn-light gp-submit">
                {editando ? 'Guardar cambios' : 'Crear categoría'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}