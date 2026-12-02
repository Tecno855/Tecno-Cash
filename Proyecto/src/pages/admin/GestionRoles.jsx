import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_ROLES = '/api/roles';

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const COLUMNAS = [
  { titulo: 'ID', className: 'gp-mono', render: (r) => r.id },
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

export default function GestionRoles() {
  const [roles, setRoles] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [nombre, setNombre] = useState('');
  const [busqueda, setBusqueda] = useState('');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarRoles = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_ROLES);
      if (!res.ok) throw new Error();
      setRoles(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargarRoles(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return roles;
    return roles.filter((r) => [r.id, r.nombre].some((c) => String(c ?? '').toLowerCase().includes(q)));
  }, [roles, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda] });

  const hayFiltros = Boolean(busqueda);
  const limpiarFiltros = () => setBusqueda('');

  const abrirEdicion = (r) => { setEditando(r); setNombre(r.nombre || ''); setModalAbierto(true); };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };

  const guardarRol = async (e) => {
    e.preventDefault();
    if (!editando) return;
    const valor = nombre.trim();

    if (!valor) return swalWarn('Campo obligatorio', 'El nombre del rol no puede estar vacío.');
    if (roles.some((r) => r.id !== editando.id && String(r.nombre).toLowerCase() === valor.toLowerCase()))
      return swalErr('Ya existe otro rol con ese nombre.', 'Rol duplicado');

    try {
      const res = await apiFetch(`${API_ROLES}/${editando.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ nombre: valor }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo actualizar el rol.'));
      cerrarModal();
      await cargarRoles();
      swalOk('Rol actualizado');
    } catch (err) {
      swalErr(err.message || 'No se pudo actualizar el rol.');
    }
  };

  const eliminarRol = async (r) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar rol?',
      text: `Se eliminará "${r.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`${API_ROLES}/${r.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar el rol.'));
      await cargarRoles();
      swalOk('Rol eliminado');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar el rol.'); }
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
            <h1><i className="bi bi-shield-lock-fill" /> Gestión de Roles</h1>
            <p>Administración de los roles del sistema.</p>
          </div>
          <div className="gp-header-actions">
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando roles...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarRoles}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de roles">
              <Kpi icono="bi-shield-check" label="Roles" valor={roles.length} hint="registrados" />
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
              totalGeneral={roles.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarRol}
              etiqueta="Roles"
              vacioSinDatos="No hay roles registrados."
              vacioSinResultados="Ningún rol coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-shield-lock" /></div>
            <div>
              <h2>Editar rol</h2>
              <div className="sub">{editando ? `ID: ${editando.id}` : ''}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarRol}>
              <div className="gp-field">
                <label>Nombre del rol</label>
                <input name="nombre" value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus />
              </div>
              <button type="submit" className="gp-btn gp-btn-light gp-submit">Guardar cambios</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}