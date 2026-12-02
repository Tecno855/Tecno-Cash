import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/registro.css';
import { apiFetch, leerJson } from '../../services/api';

export default function RegistroEmpresa({
  rutaLogin = '/loginEmpresa',
}) {
  const navigate = useNavigate();

  // Estados de los campos
  const [tipoSeleccionado, setTipoSeleccionado] = useState('Domiciliaria');
  const [nombre, setNombre] = useState('');
  const [direccion, setDireccion] = useState('');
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

  const doRegistro = async (e) => {
    if (e) e.preventDefault();

    if (!nombre.trim() || !direccion.trim() || !pass) {
      mostrarError('Completa todos los campos obligatorios.');
      return;
    }

    if (nombre.trim().length < 2) {
      mostrarError('El nombre de la empresa es muy corto.');
      return;
    }

    if (direccion.trim().length < 5) {
      mostrarError('Ingresa una dirección válida.');
      return;
    }

    if (pass.length < 8) {
      mostrarError('La contraseña debe tener mínimo 8 caracteres.');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {
      // El servidor valida que el nombre sea único, cifra la contraseña y guarda en MySQL
      const responsePost = await apiFetch('/api/auth/registro-empresa', {
        method: 'POST',
        body: JSON.stringify({
          tipo: tipoSeleccionado,
          nombre: nombre.trim().replace(/\s+/g, ' '),
          direccion: direccion.trim(),
          password: pass,
        }),
      });
      const datos = await leerJson(responsePost);

      if (!responsePost.ok) {
        mostrarError(datos?.error || `Error al registrar la empresa ${tipoSeleccionado.toLowerCase()} en el servidor.`);
        return;
      }

      onRegistroExitoso();
    } catch (error) {
      console.error(error);
      mostrarError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server"?');
    } finally {
      setLoading(false);
    }
  };

const onRegistroExitoso = async () => {
  const tipoTexto = tipoSeleccionado.toLowerCase();

  setNombre('');
  setDireccion('');
  setPass('');

  setIsSuccess(true);
  setMensajeExito(`✓ ¡Empresa ${tipoTexto} registrada con éxito! Ya puedes iniciar sesión.`);

  await Swal.fire({
    background: '#171b23',
    color: '#f4f6fb',
    confirmButtonColor: '#4c8dff',
    title: '¡Empresa registrada!',
    text: `La empresa ${tipoTexto} se registró correctamente. Ya puedes iniciar sesión.`,
    icon: 'success',
    timer: 1800,
    showConfirmButton: false,
  });

  navigate(rutaLogin);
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
                  <h2>Registrar empresa</h2>
                  <p className="sub">Empresa {tipoSeleccionado.toLowerCase()}</p>
                </div>
              </div>

              <form onSubmit={doRegistro}>
                <div className="mfield">
                  <label htmlFor="re-tipo">Tipo de empresa</label>
                  <select
                    id="re-tipo"
                    value={tipoSeleccionado}
                    onChange={(e) => setTipoSeleccionado(e.target.value)}
                  >
                    <option value="Domiciliaria">Empresa Domiciliaria</option>
                    <option value="Proveedora">Empresa Proveedora</option>
                  </select>
                </div>

                <div className="mfield">
                  <label htmlFor="re-nombre">Nombre de la empresa</label>
                  <input
                    type="text"
                    id="re-nombre"
                    placeholder={
                      tipoSeleccionado === 'Domiciliaria'
                        ? 'Ej: Entregas Rápidas S.A.S.'
                        : 'Ej: Distribuidora Tech S.A.S.'
                    }
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="re-direccion">Dirección</label>
                  <input
                    type="text"
                    id="re-direccion"
                    placeholder="Cra 1 # 2-3, Bogotá"
                    value={direccion}
                    onChange={(e) => setDireccion(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="re-pass">Contraseña</label>
                  <input
                    type="password"
                    id="re-pass"
                    placeholder="Mínimo 8 caracteres"
                    autoComplete="new-password"
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
                </div>

                {loading && (
                  <div style={{ display: 'block', marginBottom: '10px' }}>
                    <i className="fa-solid fa-circle-notch fa-spin"></i> Registrando...
                  </div>
                )}

                <button className="btn-modal" type="submit" disabled={isSuccess || loading}>
                  <span>Registrar empresa</span>
                  <i className="fa-solid fa-building"></i>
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
                ¿Tu empresa ya está registrada? <Link to={rutaLogin}>Inicia sesión</Link>
              </p>
            </div>
          </section>

          <section className="register-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <h2>Únete a<br />TecnoCash</h2>
              <p>
                Registra tu empresa {tipoSeleccionado.toLowerCase()} y forma parte de nuestra red de tecnología.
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