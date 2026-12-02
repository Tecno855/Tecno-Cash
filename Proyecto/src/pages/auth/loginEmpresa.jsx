import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/registro.css';
import { apiFetch, leerJson } from '../../services/api';

const CONFIG_EMPRESAS = {
  Domiciliaria: {
    rol: 'Empresa Domiciliarios',
    dashboard: '/dashboardEmpresaDomiciliarios',
  },
  Proveedora: {
    rol: 'Empresa Proveedor',
    dashboard: '/dashboardEmpresaProveedor',
  },
};

export default function LoginEmpresa({
  rutaRegistro = '/registroEmpresa',
}) {
  const navigate = useNavigate();

  // Estados de los campos
  const [tipoSeleccionado, setTipoSeleccionado] = useState('Domiciliaria');
  const [nombre, setNombre] = useState('');
  const [pass, setPass] = useState('');

  // Estados de mensajes
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const mostrarError = (texto) => {
    setMensajeError(texto);
    setTimeout(() => setMensajeError(''), 5000);
  };

  const doLogin = async (e) => {
    if (e) e.preventDefault();

    if (!nombre.trim() || !pass) {
      mostrarError('Ingresa el nombre de la empresa y la contraseña.');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {

      const response = await apiFetch('/api/auth/login-empresa', {
        method: 'POST',
        body: JSON.stringify({ nombre: nombre.trim(), password: pass, tipo: tipoSeleccionado }),
      });
      const datos = await leerJson(response);

      if (!response.ok || !datos?.token) {
        mostrarError(datos?.error || 'Nombre de empresa o contraseña incorrectos.');
        return;
      }

      // El servidor dice en cuál tabla la encontró (Domiciliaria o Proveedora)
      const tipoFinal = CONFIG_EMPRESAS[datos.tipo] ? datos.tipo : tipoSeleccionado;
      const configDestino = CONFIG_EMPRESAS[tipoFinal];

      // Guardar la sesión bajo la clave global unificada del sistema
      localStorage.setItem(
        'tecnocash_session',
        JSON.stringify({
          id: datos.id,
          nombre: datos.nombre,
          nombre_completo: datos.nombre,
          direccion: datos.direccion,
          rol: configDestino.rol,
          tipo: tipoFinal,
          token: datos.token,
        })
      );

      onLoginExitoso(datos.nombre, configDestino.dashboard);
    } catch (error) {
      console.error(error);
      mostrarError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server"?');
    } finally {
      setLoading(false);
    }
  };

const onLoginExitoso = async (nombreEmpresa, rutaDashboard) => {
  setIsSuccess(true);
  setMensajeExito(`✓ ¡Bienvenida, ${nombreEmpresa}!`);

  await Swal.fire({
    background: '#171b23',
    color: '#f4f6fb',
    confirmButtonColor: '#4c8dff',
    title: '¡Sesión iniciada!',
    text: `Bienvenida, ${nombreEmpresa}.`,
    icon: 'success',
    timer: 1300,
    showConfirmButton: false,
  });

  navigate(rutaDashboard);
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
          <span onClick={() => navigate('/registro')} title="Registrarse" style={{ cursor: 'pointer' }}>
            <i className="fa-solid fa-user-plus"></i>
          </span>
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
                  <i className="fa-solid fa-building"></i>
                </div>
                <div>
                  <h2>Iniciar sesión</h2>
                  <p className="sub">Empresa {tipoSeleccionado.toLowerCase()}</p>
                </div>
              </div>

              <form onSubmit={doLogin}>
                <div className="mfield">
                  <label htmlFor="le-tipo">Tipo de empresa</label>
                  <select
                    id="le-tipo"
                    value={tipoSeleccionado}
                    onChange={(e) => setTipoSeleccionado(e.target.value)}
                  >
                    <option value="Domiciliaria">Empresa Domiciliaria</option>
                    <option value="Proveedora">Empresa Proveedora</option>
                  </select>
                </div>

                <div className="mfield">
                  <label htmlFor="le-nombre">Nombre de la empresa</label>
                  <input
                    type="text"
                    id="le-nombre"
                    placeholder={
                      tipoSeleccionado === 'Domiciliaria'
                        ? 'Ej: Entregas Rápidas S.A.S.'
                        : 'Ej: Distribuidora Tech S.A.S.'
                    }
                    autoComplete="username"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="le-pass">Contraseña</label>
                  <input
                    type="password"
                    id="le-pass"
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
                <div className="success-bar err" style={{ display: 'block', marginTop: '10px' }}>
                  {mensajeError}
                </div>
              )}

              <p className="switch-txt">
                ¿Tu empresa no está registrada? <Link to={rutaRegistro}>Regístrala aquí</Link>
              </p>
            </div>
          </section>

          <section className="register-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <h2>Bienvenido<br />a TecnoCash</h2>
              <p>
                Ingresa con tu empresa {tipoSeleccionado.toLowerCase()} y gestiona tus operaciones en un solo lugar.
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