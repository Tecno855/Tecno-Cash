import React, { useEffect, useMemo, useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import '../style/global.css/CSS_unificado.css';
import '../style/admin/administrador.css';
import '../style/admin/panel_shell.css';
import { menuPorRol } from '../utils/menuPanel';

const SESSION_KEY = 'tecnocash_session';

const iniciales = (nombre) => {
  const partes = String(nombre || 'Usuario').trim().split(/\s+/);
  return (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();
};

// Marco común de todas las pantallas internas: barra lateral + barra superior.
// Solo envuelve a la página; no cambia lo que la página hace.
export default function PanelLayout({ children }) {
  const navigate = useNavigate();
  const { pathname } = useLocation();
  const [colapsado, setColapsado] = useState(false);
  const [movilAbierto, setMovilAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);

  const sesion = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
    } catch {
      return null;
    }
  }, []);

  useEffect(() => {
    if (!sesion) navigate('/inicio_sesion');
  }, [sesion, navigate]);

  // Al cambiar de pantalla se cierra el menú móvil y se sube al inicio de la página
  useEffect(() => {
    setMovilAbierto(false);
    setPerfilAbierto(false);
    window.scrollTo(0, 0);
  }, [pathname]);

  const rol = sesion?.rol || 'Administrador';
  const nombre = sesion?.nombre_completo || sesion?.nombre || 'Usuario';
  const menu = useMemo(() => menuPorRol(rol), [rol]);
  const actual = menu.secciones.flatMap((s) => s.items).find((i) => i.to === pathname);

  const verTienda = () => navigate(rol === 'Empleado' ? '/cliente' : '/');
  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    navigate('/');
  };

  return (
    <div className={`tc-admin ${colapsado ? 'tc-admin--collapsed' : ''} ${movilAbierto ? 'tc-admin--mobile-open' : ''}`}>
      <aside className="tc-admin-sidebar" aria-label="Menú del panel">
        <div className="tc-admin-brand-row">
          <Link to={menu.inicio} className="tc-admin-brand" aria-label="Tecno Cash, ir al inicio del panel">
            <span className="tc-admin-brand-mark">{menu.marca}</span>
            <span className="tc-admin-brand-name">{menu.nombre}</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setColapsado((v) => !v)} aria-label="Contraer o expandir menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>

        <nav className="tc-admin-nav">
          <button type="button" className="tc-admin-nav-link" onClick={() => navigate(menu.inicio)}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {menu.secciones.map((seccion) => (
            <div className="tc-admin-nav-section" key={seccion.title}>
              <p className="tc-admin-nav-heading">{seccion.title}</p>
              {seccion.items.map((item) => (
                <button
                  type="button"
                  key={`${item.to}-${item.title}`}
                  className={`tc-admin-nav-link ${item.to === pathname ? 'is-active' : ''}`}
                  onClick={() => navigate(item.to)}
                  title={item.title}
                  aria-current={item.to === pathname ? 'page' : undefined}
                >
                  <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>

        <div className="tc-admin-sidebar-foot"><span className="tc-admin-status-dot" /> {menu.pie}</div>
      </aside>

      <button type="button" className="tc-admin-veil" aria-label="Cerrar menú" onClick={() => setMovilAbierto(false)} />

      <main className="tc-admin-main">
        <header className="tc-admin-topbar">
          <button type="button" className="tc-admin-icon-button tc-admin-mobile-menu" onClick={() => setMovilAbierto(true)} aria-label="Abrir menú">
            <i className="fa-solid fa-bars" />
          </button>
          <div className="tc-admin-page-title">
            <span>{actual?.title || 'Panel'}</span>
            <small>{actual?.description || menu.subtitulo}</small>
          </div>
          <div className="tc-admin-topbar-actions">
            <div className="tc-admin-profile-wrap">
              <button type="button" className="tc-admin-profile" onClick={() => setPerfilAbierto((v) => !v)} aria-expanded={perfilAbierto}>
                <span className="tc-admin-avatar">{iniciales(nombre)}</span>
                <span className="tc-admin-profile-copy"><strong>{nombre}</strong><small>Rol: {rol}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-admin-profile-menu">
                  <button type="button" onClick={() => navigate(menu.inicio)}>Ir al inicio del panel</button>
                  {(rol === 'Administrador' || rol === 'Empleado') && <button type="button" onClick={verTienda}>Ver tienda</button>}
                  <button type="button" onClick={cerrarSesion}>Cerrar sesión</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-shell-content">{children}</div>
      </main>
    </div>
  );
}
