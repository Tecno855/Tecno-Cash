import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/registro.css';
import { apiFetch, leerJson } from '../../services/api';

export default function LoginPersona({
  rol = 'Domiciliario',
  redirigirA = '/dashboard_domiciliario',
  claveSesion = 'tecnocash_session',
  endpoint = '/api/auth/login-domiciliario',
}) {
  const navigate = useNavigate();

  const [documento, setDocumento] = useState('');
  const [pass, setPass] = useState('');
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const mostrarError = (texto) => {
    setMensajeError(texto);
    setTimeout(() => setMensajeError(''), 6000);
  };

  const doLogin = async (e) => {
    if (e) e.preventDefault();

    if (!documento.trim() || !pass) {
      mostrarError('Ingresa tu número de documento y contraseña.');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {
      let response = await apiFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ documento: documento.trim(), password: pass }),
      });
      let datos = await leerJson(response);

      // Si falla como domiciliario, intenta automáticamente el respaldo de proveedor en la base de datos
      let vinoDeProveedor = false;
      if (!response.ok && endpoint === '/api/auth/login-domiciliario') {
        const resProv = await apiFetch('/api/auth/login-proveedor', {
          method: 'POST',
          body: JSON.stringify({ documento: documento.trim(), password: pass }),
        });
        const datosProv = await leerJson(resProv);
        if (resProv.ok && datosProv?.token) {
          response = resProv;
          datos = datosProv;
          vinoDeProveedor = true;
        }
      }

      if (!response.ok || !datos?.token) {
        mostrarError(datos?.error || 'Documento o contraseña incorrectos.');
        return;
      }

      // Detección automática del rol y destino basado en los datos de la base de datos
      const esProveedor = 
        vinoDeProveedor || 
        endpoint === '/api/auth/login-proveedor' || 
        response.url?.includes('login-proveedor') || 
        datos?.prv_documento !== undefined || 
        String(datos?.rol || '').toLowerCase() === 'proveedor';

      const rolFinal = esProveedor ? 'Proveedor' : (datos.rol || rol);
      const destino = esProveedor ? '/dashboard_proveedor' : redirigirA;

      const nombreUsuario =
        datos.nombre ||
        [datos.prv_nombre, datos.prv_apellido].filter(Boolean).join(' ') ||
        'Usuario';

      localStorage.setItem(
        claveSesion,
        JSON.stringify({
          id: datos.id ?? datos.prv_documento,
          documento: datos.documento ?? datos.prv_documento ?? documento.trim(),
          nombre: nombreUsuario,
          apellido: datos.apellido ?? datos.prv_apellido ?? '',
          correo: datos.correo ?? datos.prv_correo ?? '',
          epr_id: datos.epr_id ?? null,
          rol: rolFinal,
          token: datos.token,
        })
      );

      onLoginExitoso(nombreUsuario, destino);
    } catch (error) {
      console.error(error);
      mostrarError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server"?');
    } finally {
      setLoading(false);
    }
  };

  const onLoginExitoso = async (nombre, destino) => {
    setIsSuccess(true);
    setMensajeExito(`✓ ¡Bienvenido, ${nombre}!`);

    await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      confirmButtonColor: '#4c8dff',
      title: '¡Sesión iniciada!',
      text: `Bienvenido, ${nombre}.`,
      icon: 'success',
      timer: 1300,
      showConfirmButton: false,
    });

    navigate(destino);
  };

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/">
            <img src="../Imagenes/Logo Tecno Cash.jpeg" alt="TecnoCash Logo" />
          </Link>
        </div>
        <div className="nav-icons">
          <span onClick={() => navigate('/inicio_sesion')} title="Iniciar sesión" style={{ cursor: 'pointer' }}>
            <i className="fa-solid fa-user-check"></i>
          </span>
          <span>
            <Link to="/carrito">
              <i className="fa-solid fa-cart-shopping"></i>
            </Link>
          </span>
        </div>
      </nav>

      <div className="page-body">
        <div className="catalogo">
          <section className="register-section">
            <div className="modal-box">
              <div className="modal-header">
                <div className="ic">
                  <i className="fa-solid fa-user-check"></i>
                </div>
                <div>
                  <h2>Iniciar sesión</h2>
                  <p className="sub">Acceso general (Domiciliario / Proveedor)</p>
                </div>
              </div>

              <form onSubmit={doLogin}>
                <div className="mfield">
                  <label htmlFor="lp-documento">Número de cédula / Documento</label>
                  <input
                    type="text"
                    id="lp-documento"
                    placeholder="Ej: 123456789"
                    autoComplete="username"
                    value={documento}
                    onChange={(e) => setDocumento(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="lp-pass">Contraseña</label>
                  <input
                    type="password"
                    id="lp-pass"
                    placeholder="Tu contraseña"
                    autoComplete="current-password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
                </div>

                <div className="login-options" style={{ justifyContent: 'flex-end' }}>
                  <Link to="/recuperar_clave">¿Olvidaste tu contraseña?</Link>
                </div>

                {loading && (
                  <div style={{ display: 'block', marginBottom: '10px' }}>
                    <i className="fa-solid fa-circle-notch fa-spin"></i> Verificando...
                  </div>
                )}

                <button className="btn-modal" type="submit" disabled={isSuccess || loading}>
                  <span>Iniciar sesión</span>
                  <i className="fa-solid fa-right-to-bracket"></i>
                </button>
              </form>

              {mensajeExito && (
                <div className="success-bar ok" style={{ display: 'block', marginTop: '10px' }}>
                  {mensajeExito}
                </div>
              )}
              {mensajeError && (
                <div className="success-bar err" style={{ display: 'block', marginTop: '10px', fontSize: '0.85rem', lineHeight: '1.4' }}>
                  {mensajeError}
                </div>
              )}

              <p className="switch-txt" style={{ marginTop: '20px', color: '#a0aec0', fontSize: '0.85rem' }}>
                <i className="fa-solid fa-circle-info me-1"></i> El registro de cuentas es gestionado directamente por tu empresa aliada.
              </p>
            </div>
          </section>

          <section className="register-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <h2>Bienvenido<br />a TecnoCash</h2>
              <p>
                Ingresa con tu documento y empieza a trabajar con nosotros.
              </p>
              <div className="decoration-features">
                <a href="https://whatsapp.com/channel/0029VbBy3LC9Gv7LvocQv733" target="_blank" className="feature-card" rel="noreferrer">
                  <i className="fa-brands fa-whatsapp"></i>
                  <span>WhatsApp</span>
                </a>
                <a href="https://www.instagram.com/tecnocash_?rpxt=MWdlMnV4Mmc5bHhtcA==" target="_blank" className="feature-card" rel="noreferrer">
                  <i className="fa-brands fa-instagram"></i>
                  <span>Instagram</span>
                </a>
                <a href="https://www.tiktok.com/@tecnoflash.co?_r=1&_t=ZS-9BlPKBnz3B9" target="_blank" className="feature-card" rel="noreferrer">
                  <i className="fa-brands fa-tiktok"></i>
                  <span>TikTok</span>
                </a>
              </div>
            </div>
          </section>
        </div>
      </div>

      <div className="copyright">
        Derechos de autor: Tecno Cash
      </div>
    </>
  );
}