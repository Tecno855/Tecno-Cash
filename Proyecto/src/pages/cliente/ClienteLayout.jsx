import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import '../../style/cliente/cliente_app.css';
import Swal from 'sweetalert2';
import { SESSION_KEY, leerSesion, contarCarrito, esEmpleado } from '../../utils/utilidades';

const ICO = {
  inicio: 'M3 11 12 3l9 8v10h-6v-6H9v6H3z',
  catalogo: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  carrito: 'M3 4h2l2.4 11h10.2L20 7H6.2M9 19.5h.01M17 19.5h.01',
  pedidos: 'M3 7l9-4 9 4-9 4zM3 7v10l9 4 9-4V7M12 11v10',
  comentarios: 'M4 5h16v11H9l-5 4z',
  chatbot: 'M6 8h12v10H6zM12 4v4M9 13h.01M15 13h.01',
  menu: 'M4 6h16M4 12h16M4 18h16',
};
const NAV = [
  ['/cliente', 'Inicio', 'inicio', true],
  ['/cliente/catalogo', 'Catálogo', 'catalogo'],
  ['/cliente/carrito', 'Carrito', 'carrito'],
  ['/cliente/pedidos', 'Mis pedidos', 'pedidos'],
  ['/cliente/comentarios', 'Comentarios', 'comentarios'],
  ['/cliente/chatbot', 'Chatbot', 'chatbot'],
];
const Icono = ({ d }) => (
  <svg viewBox="0 0 24 24" aria-hidden="true"><path d={d} /></svg>
);

export default function ClienteLayout() {
  const navigate = useNavigate();
  const loc = useLocation();
  const [min, setMin] = useState(false);      // menú contraído
  const [abierto, setAbierto] = useState(false); // menú en celular
  const [perfil, setPerfil] = useState(false);
  const [msg, setMsg] = useState('');
  const [n, setN] = useState(contarCarrito());
  const timer = useRef(null);

  const usuario = leerSesion() || {};
  const empleado = esEmpleado(usuario);
  const nombre = usuario.nombre_completo || usuario.nombre || (empleado ? 'Empleado' : 'Cliente');
  // El empleado responde los comentarios desde su panel, no desde la tienda
  const menu = empleado ? NAV.filter((x) => x[2] !== 'comentarios') : NAV;

  const toast = useCallback((t) => {
    setMsg(t);
    clearTimeout(timer.current);
    timer.current = setTimeout(() => setMsg(''), 1900);
  }, []);

  useEffect(() => {
    const f = () => setN(contarCarrito());
    window.addEventListener('tc-cart', f);
    window.addEventListener('storage', f);
    return () => { window.removeEventListener('tc-cart', f); window.removeEventListener('storage', f); };
  }, []);

  useEffect(() => { setAbierto(false); setPerfil(false); window.scrollTo(0, 0); }, [loc.pathname]);

  useEffect(() => {
    const c = (e) => { if (!e.target.closest('.cl-prof')) setPerfil(false); };
    document.addEventListener('click', c);
    return () => document.removeEventListener('click', c);
  }, []);

  const titulo = (menu.find((x) => x[0] === loc.pathname) || menu[0])[1];
  const salir = async () => {
  setPerfil(false);

  const res = await Swal.fire({
    title: '¿Cerrar sesión?',
    text: 'Tendrás que volver a iniciar sesión para acceder a tu cuenta.',
    icon: 'question',
    showCancelButton: true,
    confirmButtonText: 'Sí, cerrar sesión',
    cancelButtonText: 'Cancelar',
    reverseButtons: true,
  });

  if (!res.isConfirmed) return;

  localStorage.removeItem(SESSION_KEY);

  await Swal.fire({
    title: 'Sesión cerrada',
    text: 'Has cerrado sesión correctamente.',
    icon: 'success',
    timer: 1400,
    showConfirmButton: false,
  });

  navigate('/');
};

  return (
    <div className={'cl-app' + (min ? ' cl-min' : '') + (abierto ? ' cl-open' : '')}>
      <aside className="cl-side" aria-label="Menú principal">
        <div className="cl-top">
          <Link className="cl-brand" to="/cliente">
            <div className="cl-mark">TC</div><span className="cl-lb">Tecno Cash</span>
          </Link>
          <button className="cl-tg" onClick={() => setMin(!min)} aria-label="Contraer o expandir menú">
            <Icono d={ICO.menu} />
          </button>
        </div>
        <div className="cl-nav" role="navigation" aria-label="Secciones">
          {menu.map(([to, label, ico, end]) => (
            <NavLink key={to} to={to} end={end} title={label}
              className={({ isActive }) => 'cl-nv' + (isActive ? ' cl-on' : '')}>
              <Icono d={ICO[ico]} /><span className="cl-lb">{label}</span>
              {ico === 'carrito' && <span className="cl-bd" data-n={n}>{n || ''}</span>}
            </NavLink>
          ))}
        </div>
      </aside>
      <div className="cl-veil" onClick={() => setAbierto(false)} />

      <div className="cl-main">
        <div className="cl-bar">
          <button className="cl-tg cl-hb" onClick={() => setAbierto(true)} aria-label="Abrir menú">
            <Icono d={ICO.menu} />
          </button>
          <span className="cl-ttl">{titulo}</span>
          <div className="cl-prof">
            <button className="cl-pb" aria-haspopup="true" aria-expanded={perfil} aria-label="Menú de tu perfil"
              onClick={(e) => { e.stopPropagation(); setPerfil(!perfil); }}>
              <span className="cl-av">{nombre.charAt(0).toUpperCase()}</span>
              <span className="cl-nm"><b>{nombre}</b><small>{empleado ? 'Empleado' : 'Cliente'}</small></span>
            </button>
            <div className={'cl-pm' + (perfil ? ' cl-on' : '')}>
              {empleado && <button onClick={() => { setPerfil(false); navigate('/administrador'); }}>Panel de empleado</button>}
              <button onClick={() => { setPerfil(false); navigate('/cliente/actualizar'); }}>Mi perfil</button>
              <NavLink to="/cliente/pedidos">Mis pedidos</NavLink>
              <button onClick={salir}>Cerrar sesión</button>
            </div>
          </div>
        </div>
        <Outlet context={{ toast, usuario }} />
      </div>

      <div className={'cl-toast' + (msg ? ' cl-on' : '')} role="status">{msg}</div>
    </div>
  );
}