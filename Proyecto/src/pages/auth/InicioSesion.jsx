import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/inicio_sesion.css';
import { apiFetch, leerJson } from '../../services/api';

const SESSION_KEY = 'tecnocash_session';

export default function Login() {
  const navigate = useNavigate();
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [okMessage, setOkMessage] = useState('');
  const [errMessage, setErrMessage] = useState('');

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
      // El servidor revisa el correo y la contraseña contra la base de datos (tabla usuario + persona)
      const response = await apiFetch('/api/auth/login', {
        method: 'POST',
        body: JSON.stringify({ correo: email.trim(), password }),
      });
      const datos = await leerJson(response);

      if (response.ok && datos?.token) {
        const usuarioData = {
          id: datos.id,
          documento: datos.documento,
          nombre_completo: datos.nombre_completo,
          correo: datos.correo,
          rol: datos.rol || 'Cliente',
          id_cliente: datos.id_cliente,
          id_empleado: datos.id_empleado,
          token: datos.token,
        };

localStorage.setItem(SESSION_KEY, JSON.stringify(usuarioData));
setOkMessage(`¡Bienvenido/a ${usuarioData.nombre_completo}! Redirigiendo...`);

setEmail('');
setPassword('');

const nombreSaludo = usuarioData.nombre_completo || usuarioData.correo || 'Usuario';
const rutaRedireccion = String(usuarioData.rol).toLowerCase() === 'cliente' ? '/' : '/administrador';

await Swal.fire({
  background: '#171b23',
  color: '#f4f6fb',
  confirmButtonColor: '#4c8dff',
  title: '¡Sesión iniciada!',
  text: `Bienvenido/a, ${nombreSaludo}.`,
  icon: 'success',
  timer: 1400,
  showConfirmButton: false,
});

navigate(rutaRedireccion);
return;
}

      mostrarError(datos?.error || 'Correo o contraseña incorrectos.');
    } catch (error) {
      console.error(error);
      mostrarError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server"?');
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
              <div className="text-center mt-3">
                  <button 
                    type="button" 
                    className="btn btn-outline-light btn-sm rounded-pill w-100 py-2 border-secondary text-light shadow-sm"
                    style={{ backgroundColor: 'rgba(255, 255, 255, 0.03)', fontSize: '0.85rem' }}
                    onClick={() => navigate('/loginPersona')}
                  >
                    <i className="fa-solid fa-truck-fast me-2 text-primary"></i>
                      ¿Eres Domiciliario o Proveedor? Inicia sesión aquí
                  </button>
                </div>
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
                <a href="https://www.instagram.com/tecnocash_?rpxt=MWdlMnV4Mmc5bHhtcA==" target="_blank" rel="noopener noreferrer">
                  <i className="fa-brands fa-instagram"></i>
                  <span>Instagram</span>
                </a>
                <a href="https://www.tiktok.com/@tecnoflash.co?_r=1&_t=ZS-9BlPKBnz3B9" target="_blank" rel="noopener noreferrer">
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