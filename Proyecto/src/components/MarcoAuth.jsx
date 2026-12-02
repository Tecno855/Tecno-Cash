import React from 'react';
import { Link, useNavigate } from 'react-router-dom';
import '../style/global.css/CSS_unificado.css';
import '../style/auth/inicio_sesion.css';

// Marco de las pantallas de acceso (menú superior + panel decorativo). El contenido va en la tarjeta central.
export default function MarcoAuth({ icono = 'fa-key', titulo, subtitulo, children }) {
  const navigate = useNavigate();
  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/">
            <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Logo Tecno Cash" />
          </Link>
        </div>
        <div className="nav-icons">
          <span onClick={() => navigate('/registro')} title="Registrarse">
            <i className="fa-solid fa-user-plus"></i>
          </span>
          <span onClick={() => navigate('/inicio_sesion')} title="Iniciar sesión">
            <i className="fa-solid fa-user-check"></i>
          </span>
          <span>
            <Link to="/carrito"><i className="fa-solid fa-cart-shopping"></i></Link>
          </span>
        </div>
      </nav>

      <div className="page-body">
        <div className="catalogo">
          <div className="login-section">
            <div className="modal-box">
              <div className="modal-header">
                <div className="ic"><i className={`fa-solid ${icono}`}></i></div>
                <div>
                  <h2>{titulo}</h2><br /><br />
                  <p className="sub">{subtitulo}</p>
                </div>
              </div>
              {children}
            </div>
          </div>

          <div className="login-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <div className="decoration-icon">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <h2>Tu cuenta, siempre protegida</h2>
              <p>Te enviaremos un enlace seguro, de un solo uso, para que vuelvas a entrar a Tecno Cash en minutos.</p>
            </div>
          </div>
        </div>
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>
    </>
  );
}
