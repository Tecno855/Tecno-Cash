import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/inicio_sesion.css';

const API_URL = "http://localhost:3000";
const SESSION_KEY = 'tecnocash_session';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [okMessage, setOkMessage] = useState('');
  const [errMessage, setErrMessage] = useState('');

  // Función para encriptar la contraseña con SHA-256
  const encriptarPassword = async (pass) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(pass);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

  const mostrarError = (texto) => {
    setErrMessage(texto);
    setTimeout(() => {
      setErrMessage('');
    }, 5000);
  };

  const emailValido = (correo) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setOkMessage('');
    setErrMessage('');

    if (!email || !password) {
      mostrarError('Ingresa tu correo y contraseña.');
      return;
    }

    if (!emailValido(email)) {
      mostrarError('Ingresa un correo válido.');
      return;
    }

    setLoading(true);

    try {
      // aqui usamos el json para los clientes
      const response = await fetch(`${API_URL}/usuarios`);
      if (!response.ok) {
        throw new Error("Error al obtener los usuarios de la API");
      }
      const usuarios = await response.json();

      const passEncriptada = await encriptarPassword(password);

      // Buscamos las coinsidencias de el correo o contraseña
      const usuarioEncontrado = usuarios.find((usuario) => {
        return usuario.correo.toLowerCase() === email.toLowerCase() && 
               (usuario.contraseña === password || usuario.contraseña === passEncriptada);
      });

      if (usuarioEncontrado) {
        const usuarioData = {
          id: usuarioEncontrado.id,
          documento: usuarioEncontrado.documento,
          nombre_completo: usuarioEncontrado.nombre_completo,
          correo: usuarioEncontrado.correo,
          rol: usuarioEncontrado.rol || 'cliente'
        };

        localStorage.setItem(SESSION_KEY, JSON.stringify(usuarioData));
        setOkMessage(`¡Bienvenido/a ${usuarioData.nombre_completo}! Redirigiendo...`);
        
        setEmail('');
        setPassword('');

        // Clientes van al inicio y los otros al panel de administrador
        const rutaRedireccion = String(usuarioData.rol).toLowerCase() === 'cliente' ? '/' : '/administrador';
        setTimeout(() => {
          navigate(rutaRedireccion);
        }, 1500);
        return;
      }

      mostrarError('Correo o contraseña incorrectos.');
    } catch (error) {
      console.error(error);
      mostrarError('Ocurrió un error en el proceso de autenticación o con el servidor.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/">
            <img src="../Imagenes/Logo Tecno Cash.jpeg" alt="Logo Tecno Cash" />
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
                <div className="ic"><i className="fa-solid fa-user-check"></i></div>
                <div>
                  <h2>Iniciar sesión</h2><br /><br />
                  <p className="sub">Bienvenido/a de nuevo</p>
                </div>
              </div>

              <form onSubmit={handleLogin}>
                <div className="mfield">
                  <label>Correo electrónico</label>
                  <input 
                    type="email" 
                    id="l-email" 
                    placeholder="correo@ejemplo.com"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label>Contraseña</label>
                  <div style={{ position: 'relative' }}>
                    <input 
                      type={showPassword ? "text" : "password"} 
                      id="l-pass" 
                      placeholder="Tu contraseña"
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                    />
                    <i 
                      className={`fa-solid ${showPassword ? 'fa-eye-slash' : 'fa-eye'}`} 
                      id="mostrarPass" 
                      onClick={() => setShowPassword(!showPassword)} 
                      style={{ position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', cursor: 'pointer', color: '#718096' }}
                    ></i>
                  </div>
                </div>

                <div className="login-options">
                  <label className="remember-option">
                    <input type="checkbox" /> Recordar cuenta
                  </label>
                  <a href="./Restablecer_Contraseña.html">¿Olvidó su contraseña?</a>
                </div>

                {loading && (
                  <div className="login-loading" id="l-loading">
                    <i className="fa-solid fa-circle-notch fa-spin"></i> Verificando…
                  </div>
                )}

                <button type="submit" className="btn-modal" id="l-btn" disabled={loading}>
                  Ingresar
                </button>

                {okMessage && <div className="success-bar ok" id="l-ok">{okMessage}</div>}
                {errMessage && <div className="success-bar err" id="l-err">{errMessage}</div>}
              </form>

              <p className="switch-txt">¿No tienes cuenta? <Link to="/registro">Regístrate aquí</Link></p>
            </div>
          </div>

          <div className="login-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <div className="decoration-icon">
                <i className="fa-solid fa-shield-halved"></i>
              </div>
              <h2>Tecnología de confianza a un clic</h2>
              <p>Accede a tu cuenta para gestionar tus compras, rastrear tus pedidos y disfrutar de la mejor experiencia en tecnología.</p>
              
              <div className="decoration-features">
                <a href="https://whatsapp.com/channel/0029VbBy3LC9Gv7LvocQv733" target="_blank" rel="noopener noreferrer">
                  <i className="fa-brands fa-whatsapp"></i>
                  <span>WhatsApp</span>
                </a>
                <a href="https://www.instagram.com/somoslunek?igsh=MThkZHc1dTk4c3Zkbg==" target="_blank" rel="noopener noreferrer">
                  <i className="fa-brands fa-instagram"></i>
                  <span>Instagram</span>
                </a>
                <a href="https://www.tiktok.com/@somoslunek?_r=1&_t=ZS-977hxJdzymQ" target="_blank" rel="noopener noreferrer">
                  <i className="fa-brands fa-tiktok"></i>
                  <span>TikTok</span>
                </a>
              </div>
            </div>
          </div>
        </div>
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>
    </>
  );
}