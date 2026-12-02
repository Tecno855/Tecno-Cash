import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useSesionPortal } from '../hooks/useUsuarioDP';
import '../style/global.css/CSS_unificado.css';
import '../style/admin/administrador.css';

const estiloVolver = { background: '#333', fontSize: '13px', padding: '6px 12px' };
const estiloMensaje = { padding: '20px', background: '#111', borderRadius: '8px', color: '#fff', marginTop: '15px' };
const estiloDato = { color: '#aaa', fontSize: '14px', marginBottom: '8px' };

const swalOscuro = {
  background: '#171b23',
  color: '#f4f6fb',
  confirmButtonColor: '#4c8dff',
  cancelButtonColor: '#2c3340',
};

function BotonVolver({ onClick }) {
  return (
    <div style={{ marginBottom: '20px' }}>
      <button type="button" className="tc-admin-primary-button" onClick={onClick} style={estiloVolver}>
        <i className="fa-solid fa-arrow-left" /> Volver al inicio
      </button>
    </div>
  );
}

export default function PanelPortal({ config }) {
  const navigate = useNavigate();
  const { sessionKey, rolPorDefecto, nombrePanel, nombrePortal, estadoSidebar, etiquetaMenu, eyebrow, textoBienvenida, iconoBienvenida, secciones } = config;
  const sesion = useSesionPortal(sessionKey, rolPorDefecto);

  const [menuColapsado, setMenuColapsado] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [vistaActiva, setVistaActiva] = useState('inicio');

  const items = secciones.flatMap((s) => s.items);
  const actual = items.find((i) => i.view === vistaActiva);
  const irAInicio = () => setVistaActiva('inicio');

  const irA = (vista) => { setVistaActiva(vista); setMenuMovilAbierto(false); };

  const manejarCerrarSesion = async () => {
    setPerfilAbierto(false);

    const res = await Swal.fire({
      ...swalOscuro,
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual en el portal.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    });

    if (!res.isConfirmed) return;

    await Swal.fire({
      ...swalOscuro,
      title: 'Sesión cerrada',
      text: 'Has salido de tu cuenta correctamente.',
      icon: 'success',
      timer: 1300,
      showConfirmButton: false,
    });

    if (typeof sesion.cerrarSesion === 'function') {
      sesion.cerrarSesion();
    } else {
      localStorage.removeItem(sessionKey);
      navigate('/');
    }
  };

  return (
    <div className={`tc-admin ${menuColapsado ? 'tc-admin--collapsed' : ''} ${menuMovilAbierto ? 'tc-admin--mobile-open' : ''}`}>
      {/* Sidebar */}
      <aside className="tc-admin-sidebar" aria-label={etiquetaMenu}>
        <div className="tc-admin-brand-row">
          <Link to="#" onClick={irAInicio} className="tc-admin-brand" aria-label={`Tecno Cash, ${nombrePanel}`}>
            <span className="tc-admin-brand-mark">{sesion.avatar}</span>
            <span className="tc-admin-brand-name">{nombrePanel}</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setMenuColapsado((v) => !v)} aria-label="Contraer menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>

        <nav className="tc-admin-nav">
          <button type="button" className={`tc-admin-nav-link ${vistaActiva === 'inicio' ? 'is-active' : ''}`} onClick={() => irA('inicio')}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {secciones.map((seccion) => (
            <div className="tc-admin-nav-section" key={seccion.title}>
              <p className="tc-admin-nav-heading">{seccion.title}</p>
              {seccion.items.map((item) => (
                <button
                  type="button"
                  key={item.view}
                  className={`tc-admin-nav-link ${item.view === vistaActiva ? 'is-active' : ''}`}
                  onClick={() => irA(item.view)}
                >
                  <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="tc-admin-sidebar-foot"><span className="tc-admin-status-dot" /> {estadoSidebar}</div>
      </aside>

      <button type="button" className="tc-admin-veil" aria-label="Cerrar menú" onClick={() => setMenuMovilAbierto(false)} />

      {/* Contenido */}
      <main className="tc-admin-main">
        <header className="tc-admin-topbar">
          <button type="button" className="tc-admin-icon-button tc-admin-mobile-menu" onClick={() => setMenuMovilAbierto(true)} aria-label="Abrir menú">
            <i className="fa-solid fa-bars" />
          </button>
          <div className="tc-admin-page-title">
            <span>{actual?.title || 'Inicio'}</span>
            <small>{nombrePortal}</small>
          </div>
          <div className="tc-admin-topbar-actions">
            <div className="tc-admin-profile-wrap">
              <button type="button" className="tc-admin-profile" onClick={() => setPerfilAbierto((v) => !v)} aria-expanded={perfilAbierto}>
                <span className="tc-admin-avatar">{sesion.avatar}</span>
                <span className="tc-admin-profile-copy"><strong>{sesion.nombre}</strong><small>{sesion.rol}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-admin-profile-menu">
                  <button type="button" onClick={() => { setPerfilAbierto(false); navigate('/'); }}>Ver tienda</button>
                  <button type="button" onClick={manejarCerrarSesion}>Cerrar sesión</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-admin-content">
          {/* INICIO */}
          {vistaActiva === 'inicio' && (
            <>
              <section className="tc-admin-welcome">
                <div>
                  <p className="tc-admin-eyebrow">{eyebrow}</p>
                  <h1>¡Hola, {sesion.nombre}!</h1>
                  <p>{textoBienvenida}</p>
                </div>
                <span className="tc-admin-welcome-icon"><i className={`fa-solid ${iconoBienvenida}`} /></span>
              </section>

              <section className="tc-admin-inventory" aria-label="Accesos rápidos">
                <div className="tc-admin-section-heading">
                  <div><h2>Acceso Rápido</h2><p>Selecciona una opción para comenzar a trabajar.</p></div>
                </div>

                <div className="tc-admin-kpis">
                  {items.map((item) => (
                    <button type="button" key={item.view} className="tc-admin-kpi" onClick={() => setVistaActiva(item.view)}>
                      <span className="tc-admin-kpi-icon"><i className={`fa-solid ${item.icon}`} /></span>
                      <span className="tc-admin-kpi-label">{item.title}</span>
                      <strong>{item.valor}</strong>
                      <small>{item.pista}</small>
                    </button>
                  ))}
                </div>

                <div className="tc-admin-panel" style={{ marginTop: '25px' }}>
                  <h3 style={{ color: '#fff', marginBottom: '15px' }}>Información de tu cuenta</h3>
                  <p style={estiloDato}><strong>Documento:</strong> {sesion.documento || 'No registrado'}</p>
                  <p style={estiloDato}><strong>Correo:</strong> {sesion.correo || 'No registrado'}</p>
                  <p style={{ ...estiloDato, marginBottom: 0 }}><strong>Estado de cuenta:</strong> <span style={{ color: '#28a745' }}>Activo</span></p>
                </div>
              </section>
            </>
          )}

          {/* VISTAS */}
          {actual?.render && actual.render(irAInicio)}
          {actual && !actual.render && (
            <section className="tc-admin-panel">
              <BotonVolver onClick={irAInicio} />
              <div className="tc-admin-section-heading">
                <div><h2>{actual.title}</h2><p>{actual.detalle}</p></div>
              </div>
              <div style={estiloMensaje}>
                <p><i className={`fa-solid ${actual.mensajeIcono} me-2 text-primary`} /> {actual.mensaje}</p>
              </div>
            </section>
          )}
        </div>
      </main>
    </div>
  );
}