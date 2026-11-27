import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import RegistroPersona from '../auth/registroPersona';
import Swal from 'sweetalert2';
import Paginacion from '../../components/Paginacion';
import { apiFetch, mensajeError } from '../../services/api';
import { usePaginacion } from '../../hooks/usePaginacion';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';

const SESSION_KEY = 'tecnocash_session';

const EMPRESA_DOMICILIOS_SECTIONS = [
  {
    title: 'Gestión de Personal',
    icon: 'fa-motorcycle',
    items: [
      { title: 'Registrar domiciliario', description: 'Añadir un nuevo repartidor a la empresa', icon: 'fa-user-plus', action: 'view', view: 'registrar' },
      { title: 'Listar domiciliarios', description: 'Consultar y administrar el personal activo', icon: 'fa-users', action: 'view', view: 'listar' },
    ],
  },
  {
    title: 'Entregas y Rutas',
    icon: 'fa-truck-ramp-box',
    items: [
      { title: 'Asignación de entregas', description: 'Administrar rutas y estados de entrega', icon: 'fa-map-location-dot', action: 'legacy', to: './gestion_entrega.html' },
      { title: 'Historial de entregas', description: 'Consultar el registro de pedidos entregados', icon: 'fa-clock-rotate-left', action: 'legacy', to: './gestion_historial_ventas.html' },
    ],
  },
];

export default function DashboardEmpresaDomiciliarios() {
  const navigate = useNavigate();
  const [empresaNombre, setEmpresaNombre] = useState('Empresa Domicilios');
  const [empresaRol, setEmpresaRol] = useState('Empresa Domiciliarios');
  const [empresaAvatar, setEmpresaAvatar] = useState('ED');
  
  const [domiciliarios, setDomiciliarios] = useState([]);
  const [cargandoDomiciliarios, setCargandoDomiciliarios] = useState(true);
  const [errorDomiciliarios, setErrorDomiciliarios] = useState('');
  
  const [menuColapsado, setMenuColapsado] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [vistaActiva, setVistaActiva] = useState('inicio'); // 'inicio', 'registrar', 'listar'
  const [busqueda, setBusqueda] = useState('');
  const pagDomi = usePaginacion(domiciliarios, { porPaginaInicial: 10 });

  // Verificar sesión y cargar datos de la empresa
  useEffect(() => {
    const session = localStorage.getItem(SESSION_KEY);
    if (!session) {
      navigate('/inicio_sesion');
      return;
    }
    try {
      const user = JSON.parse(session);
      const role = user.rol || 'Empresa Domiciliarios';
      const name = user.nombre_completo || user.nombre || 'Empresa';
      setEmpresaNombre(name);
      setEmpresaRol(role);
      const parts = name.trim().split(/\s+/);
      setEmpresaAvatar((parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase());
    } catch (error) {
      console.error('Error al leer la sesión', error);
      navigate('/inicio_sesion');
    }
  }, [navigate]);

  const cargarDomiciliarios = () => {
    setCargandoDomiciliarios(true);
    apiFetch('/api/domiciliarios')
      .then((response) => {
        if (!response.ok) throw new Error('No fue posible consultar los domiciliarios');
        return response.json();
      })
      .then((data) => {
        setDomiciliarios(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        setErrorDomiciliarios('No se pudo cargar la lista de domiciliarios. Verifica que el servidor (npm run server) y MySQL estén encendidos.');
      })
      .finally(() => {
        setCargandoDomiciliarios(false);
      });
  };

  useEffect(() => {
    cargarDomiciliarios();
  }, []);

  const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

  const cambiarEstadoDomi = async (d, estado) => {
    if (estado === d.estado) return;
    try {
      const res = await apiFetch(`/api/domiciliarios/${d.documento}`, { method: 'PATCH', body: JSON.stringify({ estado }) });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'No se pudo cambiar el estado', text: await mensajeError(res), ...swalOscuro });
        return;
      }
      cargarDomiciliarios();
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    }
  };

  const asignarClaveDomi = async (d) => {
    const { value: clave } = await Swal.fire({
      title: 'Nueva contraseña',
      text: `Para ${d.nombre} ${d.apellido}. Con ella iniciará sesión usando su documento.`,
      input: 'password',
      inputAttributes: { autocapitalize: 'off', autocomplete: 'new-password' },
      inputValidator: (v) => (!v || v.length < 8 ? 'Debe tener mínimo 8 caracteres' : null),
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
      ...swalOscuro,
    });
    if (!clave) return;
    try {
      const res = await apiFetch(`/api/domiciliarios/${d.documento}`, { method: 'PATCH', body: JSON.stringify({ password: clave }) });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: await mensajeError(res), ...swalOscuro });
        return;
      }
      cargarDomiciliarios();
      Swal.fire({ icon: 'success', title: 'Contraseña actualizada', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    }
  };

  const eliminarDomi = async (d) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar domiciliario?',
      text: `Se eliminará a ${d.nombre} ${d.apellido}. Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`/api/domiciliarios/${d.documento}`, { method: 'DELETE' });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: await mensajeError(res), ...swalOscuro });
        return;
      }
      cargarDomiciliarios();
      Swal.fire({ icon: 'success', title: 'Domiciliario eliminado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    }
  };

  const colorEstadoDomi = (estado) => {
    if (estado === 'Ocupado') return { background: 'rgba(255,190,60,0.2)', color: '#ffbe3c' };
    if (estado === 'En descanso') return { background: 'rgba(160,170,190,0.2)', color: '#a0aabe' };
    return { background: 'rgba(40,167,69,0.2)', color: '#28a745' };
  };

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    navigate('/');
  };

  const ejecutarAccion = (item) => {
    setMenuMovilAbierto(false);
    if (item.action === 'view') {
      setVistaActiva(item.view);
    } else if (item.action === 'route') {
      navigate(item.to);
    } else {
      window.location.href = item.to;
    }
  };

  const domiciliariosActivos = domiciliarios.filter(
    (d) => !['en descanso', 'inactivo', 'desactivado'].includes(String(d.estado || 'Disponible').toLowerCase())
  );

  return (
    <div className={`tc-admin ${menuColapsado ? 'tc-admin--collapsed' : ''} ${menuMovilAbierto ? 'tc-admin--mobile-open' : ''}`}>
      {/* Sidebar */}
      <aside className="tc-admin-sidebar" aria-label="Menú de empresa de domiciliarios">
        <div className="tc-admin-brand-row">
          <Link to="#" onClick={() => setVistaActiva('inicio')} className="tc-admin-brand" aria-label="Tecno Cash, inicio empresa">
            <span className="tc-admin-brand-mark">ED</span>
            <span className="tc-admin-brand-name">Portal Domicilios</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setMenuColapsado((v) => !v)} aria-label="Contraer menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>
        <nav className="tc-admin-nav">
          <button type="button" className={`tc-admin-nav-link ${vistaActiva === 'inicio' ? 'is-active' : ''}`} onClick={() => { setVistaActiva('inicio'); setMenuMovilAbierto(false); }}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {EMPRESA_DOMICILIOS_SECTIONS.map((section) => (
            <div className="tc-admin-nav-section" key={section.title}>
              <p className="tc-admin-nav-heading">{section.title}</p>
              {section.items.map((item) => (
                <button 
                  type="button" 
                  className={`tc-admin-nav-link ${item.view === vistaActiva ? 'is-active' : ''}`} 
                  key={item.title} 
                  onClick={() => ejecutarAccion(item)}
                >
                  <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="tc-admin-sidebar-foot"><span className="tc-admin-status-dot" /> Módulo de Domiciliarios</div>
      </aside>

      <button type="button" className="tc-admin-veil" aria-label="Cerrar menú" onClick={() => setMenuMovilAbierto(false)} />

      <main className="tc-admin-main">
        <header className="tc-admin-topbar">
          <button type="button" className="tc-admin-icon-button tc-admin-mobile-menu" onClick={() => setMenuMovilAbierto(true)} aria-label="Abrir menú">
            <i className="fa-solid fa-bars" />
          </button>
          <div className="tc-admin-page-title">
            <span>{vistaActiva === 'inicio' ? 'Inicio' : vistaActiva === 'registrar' ? 'Registrar Personal' : 'Lista de Domiciliarios'}</span>
            <small>Panel de Empresa de Domicilios</small>
          </div>
          <div className="tc-admin-topbar-actions">
            <div className="tc-admin-profile-wrap">
              <button type="button" className="tc-admin-profile" onClick={() => setPerfilAbierto((v) => !v)} aria-expanded={perfilAbierto}>
                <span className="tc-admin-avatar">{empresaAvatar}</span>
                <span className="tc-admin-profile-copy"><strong>{empresaNombre}</strong><small>{empresaRol}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-admin-profile-menu">
                  <button type="button" onClick={() => { setPerfilAbierto(false); navigate('/'); }}>Ver tienda</button>
                  <button type="button" onClick={cerrarSesion}>Cerrar sesión</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-admin-content">
          {vistaActiva === 'inicio' && (
            <>
              <section className="tc-admin-welcome">
                <div>
                  <p className="tc-admin-eyebrow">CONTROL DE REPARTIDORES</p>
                  <h1>¡Hola, {empresaNombre}!</h1>
                  <p>Administra tu equipo de trabajo, registra nuevos domiciliarios y supervisa las operaciones de entrega.</p>
                </div>
                <span className="tc-admin-welcome-icon"><i className="fa-solid fa-motorcycle" /></span>
              </section>

              <section className="tc-admin-inventory" aria-label="Indicadores de personal">
                <div className="tc-admin-section-heading">
                  <div><h2>Resumen del equipo</h2><p>Estado actual de los domiciliarios adscritos a tu empresa.</p></div>
                  <button type="button" className="tc-admin-primary-button" onClick={() => setVistaActiva('registrar')}>
                    <i className="fa-solid fa-user-plus" /> Registrar domiciliario
                  </button>
                </div>

                <div className="tc-admin-kpis">
                  <button type="button" className="tc-admin-kpi" onClick={() => setVistaActiva('listar')}>
                    <span className="tc-admin-kpi-icon"><i className="fa-solid fa-users" /></span>
                    <span className="tc-admin-kpi-label">Total Domiciliarios</span>
                    <strong>{cargandoDomiciliarios ? '—' : domiciliarios.length}</strong>
                    <small>registrados</small>
                  </button>
                  <button type="button" className="tc-admin-kpi" onClick={() => setVistaActiva('listar')}>
                    <span className="tc-admin-kpi-icon"><i className="fa-regular fa-circle-check" /></span>
                    <span className="tc-admin-kpi-label">Activos</span>
                    <strong>{cargandoDomiciliarios ? '—' : domiciliariosActivos.length}</strong>
                    <small>disponibles</small>
                  </button>
                </div>
              </section>
            </>
          )}

          {vistaActiva === 'registrar' && (
            <section className="tc-admin-panel" style={{ maxWidth: '650px', margin: '0 auto' }}>
              <div style={{ marginBottom: '20px' }}>
                <button type="button" className="tc-admin-primary-button" onClick={() => setVistaActiva('inicio')} style={{ background: '#333', fontSize: '13px', padding: '6px 12px' }}>
                  <i className="fa-solid fa-arrow-left" /> Volver al inicio
                </button>
              </div>
              <RegistroPersona 
                rol="Domiciliario"
                titulo="Registrar nuevo domiciliario"
                subtitulo="Ingresa los datos del repartidor para darlo de alta en tu empresa"
                onSuccess={() => {
                  cargarDomiciliarios();
                  setVistaActiva('listar');
                }}
              />
            </section>
          )}

          {vistaActiva === 'listar' && (
            <section className="tc-admin-panel">
              <div className="tc-admin-section-heading">
                <div>
                  <h2>Personal Registrado</h2>
                  <p>Listado completo de domiciliarios vinculados.</p>
                </div>
                <button type="button" className="tc-admin-primary-button" onClick={() => setVistaActiva('registrar')}>
                  <i className="fa-solid fa-user-plus" /> Nuevo domiciliario
                </button>
              </div>

              {errorDomiciliarios ? (
                <div className="tc-admin-error"><i className="fa-solid fa-triangle-exclamation" /> {errorDomiciliarios}</div>
              ) : cargandoDomiciliarios ? (
                <p className="tc-admin-empty">Cargando domiciliarios...</p>
              ) : domiciliarios.length === 0 ? (
                <p className="tc-admin-empty">No hay domiciliarios registrados todavía.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff', marginTop: '15px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #444', textAlign: 'left', fontSize: '14px', color: '#aaa' }}>
                        <th style={{ padding: '10px' }}>Documento</th>
                        <th style={{ padding: '10px' }}>Nombre y Apellido</th>
                        <th style={{ padding: '10px' }}>Correo</th>
                        <th style={{ padding: '10px' }}>Estado</th>
                        <th style={{ padding: '10px' }}>Acciones</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pagDomi.itemsPagina.map((d, index) => (
                        <tr key={d.id || index} style={{ borderBottom: '1px solid #222', fontSize: '14px' }}>
                          <td style={{ padding: '10px' }}>{d.documento}</td>
                          <td style={{ padding: '10px' }}>{d.nombre} {d.apellido}</td>
                          <td style={{ padding: '10px' }}>{d.correo}</td>
                          <td style={{ padding: '10px' }}>
                            <select
                              value={d.estado}
                              onChange={(e) => cambiarEstadoDomi(d, e.target.value)}
                              aria-label={`Estado de ${d.nombre}`}
                              style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', fontSize: '12px', ...colorEstadoDomi(d.estado) }}
                            >
                              {['Disponible', 'Ocupado', 'En descanso'].map((e) => <option key={e} value={e} style={{ background: '#171b23', color: '#f3f4f7' }}>{e}</option>)}
                            </select>
                          </td>
                          <td style={{ padding: '10px', whiteSpace: 'nowrap' }}>
                            <button type="button" title={d.tieneClave ? 'Cambiar contraseña' : 'Asignar contraseña (aún no puede iniciar sesión)'} onClick={() => asignarClaveDomi(d)}
                              style={{ background: 'transparent', border: '1px solid #444', color: d.tieneClave ? '#fff' : '#ffbe3c', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer', marginRight: '6px' }}>
                              <i className="fa-solid fa-key" />
                            </button>
                            <button type="button" title="Eliminar" onClick={() => eliminarDomi(d)}
                              style={{ background: 'transparent', border: '1px solid #553', color: '#ff5f5f', borderRadius: '6px', padding: '4px 8px', cursor: 'pointer' }}>
                              <i className="fa-solid fa-trash" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Paginacion {...pagDomi.propsPaginacion} etiqueta="Domiciliarios" />
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}