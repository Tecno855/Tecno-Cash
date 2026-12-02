import React, { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';

const SESSION_KEY = 'tecnocash_session';

export default function NavbarTienda() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(null);
  const [busqueda, setBusqueda] = useState('');

  // Cargar sesión al abrir la tienda
  useEffect(() => {
    const sesionGuardada = localStorage.getItem(SESSION_KEY);
    if (sesionGuardada) {
      try {
        setUsuario(JSON.parse(sesionGuardada));
      } catch {
        setUsuario(null);
      }
    }
  }, []);

  // Función de cerrar sesión
  const cerrarSesion = async () => {
    const res = await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      confirmButtonColor: '#4c8dff',
      cancelButtonColor: '#2c3340',
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual en la tienda.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    });

    if (!res.isConfirmed) return;

    localStorage.removeItem(SESSION_KEY);
    setUsuario(null);

    await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      title: 'Sesión cerrada',
      text: 'Has salido de tu cuenta correctamente.',
      icon: 'success',
      timer: 1300,
      showConfirmButton: false,
    });

    navigate('/');
  };

  // Obtener iniciales para el avatar
  const obtenerIniciales = (nombre = '') => {
    const partes = nombre.trim().split(/\s+/);
    return (partes.length > 1 ? partes[0][0] + partes[1][0] : (partes[0] || 'US').slice(0, 2)).toUpperCase();
  };

  return (
    <nav>
      <div className="logo" onClick={() => navigate('/')} style={{ cursor: 'pointer' }}>
        <img src="./Imagenes/Logo Tecno Cash.jpeg" height="60px" alt="Logo Tecno Cash" />
      </div>

      <div className="search-wrap">
        <span><i className="fa-solid fa-magnifying-glass" /></span>
        <input
          type="text"
          id="search-input"
          value={busqueda}
          onChange={(e) => setBusqueda(e.target.value)}
          placeholder="Busca los productos"
          autoComplete="off"
        />
        <div id="search-dropdown" className="search-dropdown" />
      </div>

      <div className="nav-icons">
        {!usuario ? (
          <div id="auth-icons">
            <span onClick={() => navigate('/registro')} title="Registrarse">
              <i className="fa-solid fa-user-plus" />
            </span>
            <span onClick={() => navigate('/inicio_sesion')} title="Iniciar sesión">
              <i className="fa-solid fa-user-check" />
            </span>
          </div>
        ) : (
          <div id="session-block" style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <div className="user-chip">
              <div className="avatar" id="nav-avatar">
                {obtenerIniciales(usuario.nombre_completo || usuario.nombre)}
              </div>
              <div className="welcome-text">
                <span>Bienvenido/a</span>
                <span id="nav-nombre">{usuario.nombre_completo || usuario.nombre}</span>
              </div>
            </div>

            <button
              type="button"
              className="btn-editar-perfil"
              id="btn-cambiar-datos"
              title="Actualizar datos"
              onClick={() => navigate('/actualizar_datos')}
            >
              <i className="fa-solid fa-user-pen" />
            </button>

            <button
              type="button"
              className="btn-editar-perfil"
              onClick={() => navigate('/pedidos_cliente')}
              title="Mis pedidos"
            >
              <i className="fa-solid fa-box-open" />
            </button>

            <button type="button" className="btn-logout" onClick={cerrarSesion}>
              <i className="fa-solid fa-right-from-bracket" /> Cerrar sesión
            </button>
          </div>
        )}

        <span>
          <a href="/carrito" onClick={(e) => { e.preventDefault(); navigate('/carrito'); }}>
            <i className="fa-solid fa-cart-shopping" />
          </a>
        </span>
      </div>
    </nav>
  );
}