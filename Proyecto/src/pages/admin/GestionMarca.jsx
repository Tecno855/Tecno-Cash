import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_MARCAS = '/api/marcas';

const FORM_VACIO = { nombre: '' };

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const COLUMNAS = [
  { titulo: 'ID', className: 'gp-mono', render: (m) => m.id },
  { titulo: 'Nombre', className: 'gp-name', render: (m) => m.nombre },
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

export default function GestionMarcas() {
  const [marcas, setMarcas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [busqueda, setBusqueda] = useState('');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarMarcas = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_MARCAS);
      if (!res.ok) throw new Error();
      setMarcas(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargarMarcas(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return marcas;
    return marcas.filter((m) => [m.id, m.nombre].some((c) => String(c ?? '').toLowerCase().includes(q)));
  }, [marcas, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda] });

  const hayFiltros = Boolean(busqueda);
  const limpiarFiltros = () => setBusqueda('');

  // Agregar: el formulario solo pide el nombre (el id lo genera la base de datos)
  const abrirCreacion = () => { setEditando(null); setForm(FORM_VACIO); setModalAbierto(true); };
  const abrirEdicion = (m) => {
    setEditando(m);
    setForm({ nombre: m.nombre || '' });
    setModalAbierto(true);
  };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const guardarMarca = async (e) => {
    e.preventDefault();
    const nombre = form.nombre.trim();

    if (!nombre) return swalWarn('Campo obligatorio', 'El nombre de la marca no puede estar vacío.');
    if (marcas.some((m) => (!editando || m.id !== editando.id) && String(m.nombre).toLowerCase() === nombre.toLowerCase()))
      return swalErr('Ya existe otra marca con ese nombre.', 'Marca duplicada');

    try {
      const res = await apiFetch(editando ? `${API_MARCAS}/${editando.id}` : API_MARCAS, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify({ nombre }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, editando ? 'No se pudo actualizar la marca.' : 'No se pudo crear la marca.'));
      const eraEdicion = Boolean(editando);
      cerrarModal();
      await cargarMarcas();
      swalOk(eraEdicion ? 'Marca actualizada' : 'Marca creada');
    } catch (err) {
      swalErr(err.message || (editando ? 'No se pudo actualizar la marca.' : 'No se pudo crear la marca.'));
    }
  };

  const eliminarMarca = async (m) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar marca?',
      text: `Se eliminará "${m.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`${API_MARCAS}/${m.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar la marca.'));
      await cargarMarcas();
      swalOk('Marca eliminada');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar la marca.'); }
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
            <h1><i className="bi bi-tags-fill" /> Gestión de Marcas</h1>
            <p>Administración de las marcas disponibles para los productos.</p>
          </div>
          <div className="gp-header-actions">
            <button type="button" className="gp-btn gp-btn-light" onClick={abrirCreacion}><i className="bi bi-plus-lg" /> Agregar marca</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando marcas...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarMarcas}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de marcas">
              <Kpi icono="bi-tags" label="Marcas" valor={marcas.length} hint="registradas" />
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
              totalGeneral={marcas.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarMarca}
              etiqueta="Marcas"
              vacioSinDatos="No hay marcas registradas."
              vacioSinResultados="Ninguna marca coincide con la búsqueda."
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
              <h2>{editando ? 'Editar marca' : 'Agregar marca'}</h2>
              <div className="sub">{editando ? `ID: ${editando.id}` : 'Escribe el nombre de la marca'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarMarca}>
              <div className="gp-field">
                <label>Nombre de la marca</label>
                <input name="nombre" value={form.nombre} onChange={handleChange} autoFocus />
              </div>
              <button type="submit" className="gp-btn gp-btn-light gp-submit">{editando ? 'Guardar cambios' : 'Agregar marca'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}