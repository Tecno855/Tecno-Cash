import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/registro.css';

export default function Registro() {
  const navigate = useNavigate();
  const API_URL = "http://localhost:3000";

  // estos son los estados popo
  const [nombre, setNombre] = useState('');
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

  const encriptarPassword = async (password) => {
    const encoder = new TextEncoder();
    const data = encoder.encode(password);
    const hashBuffer = await crypto.subtle.digest('SHA-256', data);
    const hashArray = Array.from(new Uint8Array(hashBuffer));
    return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
  };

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

    if (!nombre.trim() || !tipo || !doc.trim() || !email.trim() || !pass) {
      mostrarError('Completa todos los campos obligatorios.');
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
      // 1. Obtener la lista actual de usuarios de la API que diego lo pidio igual esto es con el get
      const responseGet = await fetch(`${API_URL}/usuarios`);

      if (!responseGet.ok) {
        throw new Error("No se pudo conectar con el servidor de la API");
      }

      const clientes = await responseGet.json();

      // 2. Validar duplicados de correo por que si no hay reduncancias
      const correoExiste = clientes.find(
        cliente => cliente.correo && cliente.correo.toLowerCase() === email.trim().toLowerCase()
      );

      if (correoExiste) {
        mostrarError('Ese correo ya está registrado.');
        setLoading(false);
        return;
      }

      // 3. Validar duplicados de documento por q lo mismo
      const documentoExiste = clientes.find(
        cliente => cliente.documento && String(cliente.documento) === String(doc.trim())
      );

      if (documentoExiste) {
        mostrarError('Ese documento ya está registrado.');
        setLoading(false);
        return;
      }

      // 4. Encriptar contraseña y armar el objeto :)))
      const passHash = await encriptarPassword(pass);

      const nuevoCliente = {
        documento: doc.trim(),
        tipo_documento: tipo,
        nombre_completo: nombre.trim(),
        fecha_nacimiento: fecha || null,
        celular: cel.trim() || null,
        direccion: dir.trim() || null,
        correo: email.trim(),
        contraseña: passHash,
        rol: 'Cliente',
        estado: 'Activo',
        ruta: '../index.html'
      };

      // 5. Enviar el nuevo registro a la API mediante POST todo esto es simulado popo
      const responsePost = await fetch(`${API_URL}/usuarios`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify(nuevoCliente)
      });

      if (!responsePost.ok) {
        throw new Error("Error al registrar el usuario en el servidor");
      }

      onRegistroExitoso();

    } catch (error) {
      console.error(error);
      mostrarError(error.message || 'Error de conexión con la API.');
    } finally {
      setLoading(false);
    }
  };

  const onRegistroExitoso = () => {
    setNombre('');
    setFecha('');
    setTipo('');
    setDoc('');
    setCel('');
    setDir('');
    setEmail('');
    setPass('');
    
    setIsSuccess(true);
    setMensajeExito('✓ ¡Cuenta creada con éxito! Ya puedes iniciar sesión.');

    setTimeout(() => {
      navigate('/inicio_sesion');
    }, 2500);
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
                    <input 
                      type="text" 
                      id="r-doc" 
                      placeholder="1234567890" 
                      value={doc}
                      onChange={(e) => setDoc(e.target.value)}
                    />
                  </div>
                </div>

                <div className="mfield">
                  <label htmlFor="r-dir">Dirección</label>
                  <input 
                    type="text" 
                    id="r-dir" 
                    placeholder="Cra 1 # 2-3, Bogotá" 
                    value={dir}
                    onChange={(e) => setDir(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="r-email">Correo electrónico</label>
                  <input 
                    type="email" 
                    id="r-email" 
                    placeholder="correo@ejemplo.com" 
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                  />
                </div>

                <div className="mfield">
                  <label htmlFor="r-pass">Contraseña</label>
                  <input 
                    type="password" 
                    id="r-pass" 
                    placeholder="Mínimo 8 caracteres" 
                    value={pass}
                    onChange={(e) => setPass(e.target.value)}
                  />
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
                <a href="https://www.instagram.com/somoslunek?igsh=MThkZHc1dTk4c3Zkbg==" target="_blank" className="feature-card" rel="noreferrer">
                  <i className="fa-brands fa-instagram"></i>
                  <span>Instagram</span>
                </a>
                <a href="https://www.tiktok.com/@somoslunek?_r=1&_t=ZS-977hxJdzymQ" target="_blank" className="feature-card" rel="noreferrer">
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