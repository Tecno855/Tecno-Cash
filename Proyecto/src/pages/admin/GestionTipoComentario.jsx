import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

/* ──────────────── CONFIGURACIÓN ────────────────
   USAR_MOCK = true  → usa los datos de ejemplo (sin backend).
   USAR_MOCK = false → usa la API real (cambia API_TIPOS a tu ruta exacta). */
const USAR_MOCK = false; // ya está conectado a MySQL (/api/tipo_comentarios)
const API_TIPOS = '/api/tipo_comentarios';

// Los datos de ejemplo usan los mismos nombres de columna que tu tabla en MySQL
const MOCK_INICIAL = [
  { tco_id: 1, tco_nombre: 'Queja' },
  { tco_id: 2, tco_nombre: 'Sugerencia' },
  { tco_id: 3, tco_nombre: 'Reclamo' },
  { tco_id: 4, tco_nombre: 'Felicitacion' },
  { tco_id: 5, tco_nombre: 'Pregunta' },
  { tco_id: 6, tco_nombre: 'Petición' },
];
let mockDb = [...MOCK_INICIAL];

// Convierte lo que devuelva la API (tco_id / tco_nombre) al formato que usa la pantalla
const normalizar = (r) => ({ id: r.tco_id ?? r.id, nombre: r.tco_nombre ?? r.nombre });

const FORM_VACIO = { nombre: '' };

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

/* ──────────────── CAPA DE DATOS (mock o API) ──────────────── */
const servicio = {
  async listar() {
    if (USAR_MOCK) return mockDb.map(normalizar);
    const res = await apiFetch(API_TIPOS);
    if (!res.ok) throw new Error(`Error ${res.status} al consultar ${API_TIPOS}`);
    const datos = await res.json();
    return (Array.isArray(datos) ? datos : []).map(normalizar);
  },
  async crear(nombre) {
    if (USAR_MOCK) {
      const nuevoId = mockDb.reduce((m, r) => Math.max(m, r.tco_id), 0) + 1;
      mockDb = [...mockDb, { tco_id: nuevoId, tco_nombre: nombre }];
      return;
    }
    const res = await apiFetch(API_TIPOS, { method: 'POST', body: JSON.stringify({ tco_nombre: nombre }) });
    if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo crear el tipo de comentario.'));
  },
  async actualizar(id, nombre) {
    if (USAR_MOCK) {
      mockDb = mockDb.map((r) => (r.tco_id === id ? { ...r, tco_nombre: nombre } : r));
      return;
    }
    const res = await apiFetch(`${API_TIPOS}/${id}`, { method: 'PATCH', body: JSON.stringify({ tco_nombre: nombre }) });
    if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo actualizar el tipo de comentario.'));
  },
  async eliminar(id) {
    if (USAR_MOCK) {
      mockDb = mockDb.filter((r) => r.tco_id !== id);
      return;
    }
    const res = await apiFetch(`${API_TIPOS}/${id}`, { method: 'DELETE' });
    if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar el tipo de comentario.'));
  },
};

const COLUMNAS = [
  { titulo: 'ID', className: 'gp-mono', render: (t) => t.id },
  { titulo: 'Nombre', className: 'gp-name', render: (t) => t.nombre },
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

export default function GestionTiposComentario() {
  const [tipos, setTipos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [busqueda, setBusqueda] = useState('');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarTipos = async () => {
    try {
      setCargando(true); setError('');
      setTipos(await servicio.listar());
    } catch (err) {
      setError(err.message || 'No se pudo conectar con el servidor.');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargarTipos(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return tipos;
    return tipos.filter((t) => [t.id, t.nombre].some((c) => String(c ?? '').toLowerCase().includes(q)));
  }, [tipos, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda] });

  const hayFiltros = Boolean(busqueda);
  const limpiarFiltros = () => setBusqueda('');

  const abrirCreacion = () => { setEditando(null); setForm(FORM_VACIO); setModalAbierto(true); };
  const abrirEdicion = (t) => { setEditando(t); setForm({ nombre: t.nombre || '' }); setModalAbierto(true); };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const guardarTipo = async (e) => {
    e.preventDefault();
    const nombre = form.nombre.trim();

    if (!nombre) return swalWarn('Campo obligatorio', 'El nombre del tipo de comentario no puede estar vacío.');
    if (tipos.some((t) => (!editando || t.id !== editando.id) && String(t.nombre).toLowerCase() === nombre.toLowerCase()))
      return swalErr('Ya existe otro tipo de comentario con ese nombre.', 'Tipo duplicado');

    try {
      if (editando) await servicio.actualizar(editando.id, nombre);
      else await servicio.crear(nombre);
      const eraEdicion = Boolean(editando);
      cerrarModal();
      await cargarTipos();
      swalOk(eraEdicion ? 'Tipo de comentario actualizado' : 'Tipo de comentario creado');
    } catch (err) {
      swalErr(err.message || (editando ? 'No se pudo actualizar el tipo de comentario.' : 'No se pudo crear el tipo de comentario.'));
    }
  };

  const eliminarTipo = async (t) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar tipo de comentario?',
      text: `Se eliminará "${t.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      await servicio.eliminar(t.id);
      await cargarTipos();
      swalOk('Tipo de comentario eliminado');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar el tipo de comentario.'); }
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
            <h1><i className="bi bi-chat-square-text-fill" /> Gestión de Tipos de Comentario</h1>
            <p>Administración de los tipos de comentario disponibles.{USAR_MOCK && ' (Modo simulación: los cambios se pierden al recargar)'}</p>
          </div>
          <div className="gp-header-actions">
            <button type="button" className="gp-btn gp-btn-light" onClick={abrirCreacion}><i className="bi bi-plus-lg" /> Agregar tipo</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando tipos de comentario...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarTipos}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de tipos de comentario">
              <Kpi icono="bi-chat-square-text" label="Tipos de comentario" valor={tipos.length} hint="registrados" />
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por ID o nombre"
              selects={[]}
              chips={[]}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={tipos.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarTipo}
              etiqueta="Tipos de comentario"
              vacioSinDatos="No hay tipos de comentario registrados."
              vacioSinResultados="Ningún tipo de comentario coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-chat-square-text" /></div>
            <div>
              <h2>{editando ? 'Editar tipo de comentario' : 'Agregar tipo de comentario'}</h2>
              <div className="sub">{editando ? `ID: ${editando.id}` : 'Escribe el nombre del tipo de comentario'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarTipo}>
              <div className="gp-field">
                <label>Nombre del tipo de comentario</label>
                <input name="nombre" value={form.nombre} onChange={handleChange} autoFocus />
              </div>
              <button type="submit" className="gp-btn gp-btn-light gp-submit">{editando ? 'Guardar cambios' : 'Agregar tipo'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}