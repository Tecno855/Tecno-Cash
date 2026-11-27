import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/registro.css';
import { apiFetch, leerJson } from '../../services/api';

export default function Registro() {
  const navigate = useNavigate();

  // estos son los estados 
  const [nombre, setNombre] = useState('');
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [fecha, setFecha] = useState('');
  const [tipo, setTipo] = useState('');
  const [doc, setDoc] = useState('');
  const [cel, setCel] = useState('');
  const [dir, setDir] = useState('');
  const [email, setEmail] = useState('');
  const [pass, setPass] = useState('');

  // lo mismo pero para los mensajes
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');
  const [isSuccess, setIsSuccess] = useState(false);

  const emailValido = (correo) => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(correo);
  };

  const mostrarError = (texto) => {
    setMensajeError(texto);
    setTimeout(() => {
      setMensajeError('');
    }, 5000);
  };

  const doRegistro = async (e) => {
    if (e) e.preventDefault();

    if (!nombre.trim() || !nombreUsuario.trim() || !tipo || !doc.trim() || !email.trim() || !pass) {
      mostrarError('Completa todos los campos obligatorios.');
      return;
    }

    if (!/^[A-Za-z0-9._-]{4,30}$/.test(nombreUsuario.trim())) {
      mostrarError('El nombre de usuario debe tener entre 4 y 30 caracteres: letras, números, punto, guion o guion bajo.');
      return;
    }

    if (pass.length < 8) {
      mostrarError('La contraseña debe tener mínimo 8 caracteres.');
      return;
    }

    if (!emailValido(email)) {
      mostrarError('Ingresa un correo válido.');
      return;
    }

    if (isNaN(doc.trim()) || doc.trim().length < 6) {
      mostrarError('El número de documento no es válido.');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {
      // El servidor valida duplicados, cifra la contraseña y guarda en la base de datos
      // (persona + usuario con rol Cliente + cliente, todo en una sola transacción)
      const responsePost = await apiFetch('/api/auth/registro', {
        method: 'POST',
        body: JSON.stringify({
          nombre_completo: nombre.trim(),
          username: nombreUsuario.trim(),
          tipo_documento: tipo,
          documento: doc.trim(),
          fecha_nacimiento: fecha || null,
          celular: cel.trim(),
          direccion: dir.trim(),
          correo: email.trim(),
          password: pass,
        }),
      });

      if (!responsePost.ok) {
        const datos = await leerJson(responsePost);
        mostrarError(datos?.error || 'Error al registrar el usuario en el servidor.');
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
  setNombre('');
  setNombreUsuario('');
  setFecha('');
  setTipo('');
  setDoc('');
  setCel('');
  setDir('');
  setEmail('');
  setPass('');

  setIsSuccess(true);
  setMensajeExito('✓ ¡Cuenta creada con éxito! Ya puedes iniciar sesión.');

  await Swal.fire({
    background: '#171b23',
    color: '#f4f6fb',
    confirmButtonColor: '#4c8dff',
    title: '¡Registro exitoso!',
    text: 'Tu cuenta se ha creado correctamente. Ya puedes iniciar sesión.',
    icon: 'success',
    timer: 1800,
    showConfirmButton: false,
  });

  navigate('/inicio_sesion');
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
                  <i className="fa-solid fa-user-plus"></i>
                </div>
                <div>
                  <h2>Crear cuenta</h2><br />
                  <br /><p className="sub">Regístrate para empezar a comprar</p>
                </div>
              </div>

              <form onSubmit={doRegistro}>
                <div className="mfield">
                  <label htmlFor="r-nombre">Nombre completo</label>
                  <input 
                    type="text" 
                    id="r-nombre" 
                    placeholder="Ej: Juan Pérez" 
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="r-usuario">Nombre de usuario</label>
                  <input 
                    type="text" 
                    id="r-usuario" 
                    placeholder="Ej: juan.perez" 
                    maxLength={30}
                    autoComplete="username"
                    value={nombreUsuario}
                    onChange={(e) => setNombreUsuario(e.target.value)}
                  />
                </div>

                <div className="two-col">
                  <div className="mfield">
                    <label htmlFor="r-fecha">Fecha de nacimiento</label>
                    <input 
                      type="date" 
                      id="r-fecha" 
                      value={fecha}
                      onChange={(e) => setFecha(e.target.value)}
                    />
                  </div>
                  <div className="mfield">
                    <label htmlFor="r-cel">Celular</label>
                    <input 
                      type="tel" 
                      id="r-cel" 
                      placeholder="300 000 0000" 
                      value={cel}
                      onChange={(e) => setCel(e.target.value)}
                    />
                  </div>
                </div>

                <div className="two-col">
                  <div className="mfield">
                    <label htmlFor="r-tipo">Tipo de documento</label>
                    <select 
                      id="r-tipo"
                      value={tipo}
                      onChange={(e) => setTipo(e.target.value)}
                    >
                      <option value="">Selecciona</option>
                      <option value="Cédula de ciudadanía">Cédula de ciudadanía</option>
                      <option value="Cédula de extranjería">Cédula de extranjería</option>
                      <option value="Tarjeta de identidad">Tarjeta de identidad</option>
                    </select>
                  </div>
                  <div className="mfield">
                    <label htmlFor="r-doc">Número de documento</label>
                    <input type="text" id="r-doc" placeholder="1234567890" value={doc} onChange={(e) => setDoc(e.target.value)}/>
                  </div>
                </div>

                <div className="mfield">
                  <label htmlFor="r-dir">Dirección</label>
                  <input type="text" id="r-dir" placeholder="Cra 1 # 2-3, Bogotá" value={dir} onChange={(e) => setDir(e.target.value)}/>
                </div>

                <div className="mfield">
                  <label htmlFor="r-email">Correo electrónico</label>
                  <input type="email" id="r-email" placeholder="correo@ejemplo.com" value={email} onChange={(e) => setEmail(e.target.value)}/>
                </div>

                <div className="mfield">
                  <label htmlFor="r-pass">Contraseña</label>
                  <input 
                    type="password" id="r-pass" placeholder="Mínimo 8 caracteres" value={pass} onChange={(e) => setPass(e.target.value)}/>
                </div>

                {loading && (
                  <div id="r-loading" style={{ display: 'block', marginBottom: '10px' }}>
                    <i className="fa-solid fa-circle-notch fa-spin"></i> Registrando...
                  </div>
                )}

                <button className="btn-modal" id="r-btn" type="submit" disabled={isSuccess || loading}>
                  <span>Crear cuenta</span>
                  <i className="fa-solid fa-user-plus"></i>
                </button>
              </form>

              {mensajeExito && (
                <div className="success-bar ok" id="r-ok" style={{ display: 'block', marginTop: '10px' }}>
                  {mensajeExito}
                </div>
              )}
              {mensajeError && (
                <div className="success-bar err" id="r-err" style={{ display: 'block', marginTop: '10px' }}>
                  {mensajeError}
                </div>
              )}

              <p className="switch-txt">
                ¿Ya tienes cuenta? <Link to="/inicio_sesion">Inicia sesión</Link>
              </p>
            </div>
          </section>

          <section className="register-decoration">
            <div className="image-overlay"></div>
            <div className="decoration-content">
              <h2>La tecnología<br />en un solo lugar</h2>
              <p>
                Descubre celulares, audífonos, computadores y muchos más productos tecnológicos en TecnoCash.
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