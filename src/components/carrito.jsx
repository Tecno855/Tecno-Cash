import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/carrito.css';
import '../CSS/chatbot.css';
import '../CSS/actualizar_datos.css';

const API_URL = "http://localhost:3000";
const CLAVE_CARRITO = "tecnocash_cart";
const SESSION_KEY = 'tecnocash_session';

export default function Carrito() {
  const navigate = useNavigate();
  const [usuarioSesion, setUsuarioSesion] = useState(null);
  const [navNombre, setNavNombre] = useState('');
  const [navAvatar, setNavAvatar] = useState('');
  const [carrito, setCarrito] = useState([]);

  // Estados del modal de actualizar datos
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Cargar sesión y carrito al iniciar
  useEffect(() => {
    const sesion = localStorage.getItem(SESSION_KEY);
    if (sesion) {
      try {
        const usuario = JSON.parse(sesion);
        const nombreUsuario = usuario.nombre || usuario.nombre_completo || usuario.nombres || "Cliente";
        setUsuarioSesion(usuario);
        setNavNombre(nombreUsuario);
        setNavAvatar(nombreUsuario.charAt(0).toUpperCase());
      } catch (e) {
        console.error("Error al leer la sesión:", e);
      }
    }

    // Cargar carrito general
    cargarCarrito();
  }, []);

  const cargarCarrito = () => {
    try {
      const carritoGuardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || [];
      setCarrito(Array.isArray(carritoGuardado) ? carritoGuardado : []);
    } catch {
      setCarrito([]);
    }
  };

  // Guardar cambios en el localStorage de forma general
  const actualizarYGuardarCarrito = (nuevoCarrito) => {
    setCarrito(nuevoCarrito);
    localStorage.setItem(CLAVE_CARRITO, JSON.stringify(nuevoCarrito));
  };

  const cambiarCantidadCarrito = (index, cambio) => {
    let nuevoCarrito = [...carrito];
    nuevoCarrito[index].cantidad += cambio;

    if (nuevoCarrito[index].cantidad <= 0) {
      nuevoCarrito.splice(index, 1);
    }
    actualizarYGuardarCarrito(nuevoCarrito);
  };

  const eliminarProducto = (index) => {
    let nuevoCarrito = [...carrito];
    nuevoCarrito.splice(index, 1);
    actualizarYGuardarCarrito(nuevoCarrito);
  };

  const agregarRecomendado = (nombre, precio, imagen, categoria) => {
    let nuevoCarrito = [...carrito];
    const productoExistente = nuevoCarrito.find(p => p.nombre === nombre);

    if (productoExistente) {
      productoExistente.cantidad += 1;
    } else {
      nuevoCarrito.push({
        nombre: nombre,
        precio: precio,
        imagen: imagen,
        categoria: categoria,
        cantidad: 1
      });
    }

    actualizarYGuardarCarrito(nuevoCarrito);
  };

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    setUsuarioSesion(null);
    window.location.reload();
  };

  const abrirModalDatos = (e) => {
    e.preventDefault();
    const sesionGuardada = localStorage.getItem(SESSION_KEY);
    if (!sesionGuardada) return;
    try {
      const usuario = JSON.parse(sesionGuardada);
      setNombre(usuario.nombre || usuario.nombres || "");
      setApellido(usuario.apellido || "");
      setCorreo(usuario.correo || usuario.email || "");
      setTelefono(usuario.telefono || "");
      setDireccion(usuario.direccion || "");
      setPassword('');
      setConfirmPassword('');
      setModalAbierto(true);
    } catch (e) {
      console.error(e);
    }
  };

  const guardarCambiosDatos = (e) => {
    e.preventDefault();
    if (password && password !== confirmPassword) {
      alert("Las contraseñas no coinciden");
      return;
    }

    let sesionActual = localStorage.getItem(SESSION_KEY);
    let usuario = sesionActual ? JSON.parse(sesionActual) : {};

    usuario.nombre = nombre;
    usuario.apellido = apellido;
    usuario.correo = correo;
    usuario.telefono = telefono;
    usuario.direccion = direccion;

    if (password) {
      usuario.password = password;
    }
    localStorage.setItem(SESSION_KEY, JSON.stringify(usuario));
    
    // Actualizar estados visuales de la barra superior
    setUsuarioSesion(usuario);
    const nuevoNombre = usuario.nombre || "Cliente";
    setNavNombre(nuevoNombre);
    setNavAvatar(nuevoNombre.charAt(0).toUpperCase());

    alert("Datos actualizados correctamente");
    setModalAbierto(false);
  };

  const formatearPrecio = (numero) => {
    return "$" + Number(numero).toLocaleString("es-CO");
  };

  // Cálculos de subtotal, envío y total
  const subtotal = carrito.reduce((acc, item) => acc + (Number(item.precio) * Number(item.cantidad)), 0);
  const envio = subtotal > 0 ? 15000 : 0;
  const total = subtotal + envio;
  const totalCantidad = carrito.reduce((acc, item) => acc + Number(item.cantidad), 0);

  const procederAlPago = () => {
    if (carrito.length === 0) {
      alert("⚠️ Tu carrito está vacío. Agrega productos antes de proceder al pago.");
      return;
    }
    navigate('/formulario_pago');
  };

  // Listado de productos recomendados
  const recomendacionesData = [
    {
      nombre: 'Airpods pro 2 con pantalla',
      descripcion: 'Audífonos inalambricos tipo in-ear con estuche de carga inteligente equipado con una pequeña pantalla táctil frontal.',
      precio: 79000,
      imagen: '../Imagenes/producto 4.jfif',
      categoria: 'Accesorio'
    },
    {
      nombre: 'smartWatch serie 10',
      descripcion: 'Smartwatch con diseño moderno de caja oscura y correa magnética o de eslabones texturizados.',
      precio: 95000,
      imagen: '../Imagenes/producto 7.jpg',
      categoria: 'Accesorio'
    },
    {
      nombre: 'Smartwatch / Reloj Inteligente (rosa)',
      descripcion: 'Dispositivo vestible con caja de tono rosado y correa a juego para monitoreo diario.',
      precio: 220000,
      imagen: '../Imagenes/producto 9.webp',
      categoria: 'Accesorio'
    },
    {
      nombre: 'Smartwatch / Reloj Inteligente deportivo (negro)',
      descripcion: 'Reloj inteligente de estilo robusto con esfera analógica-digital visible y correa de silicona.',
      precio: 55000,
      imagen: '../Imagenes/producto 12.webp',
      categoria: 'Accesorio'
    }
  ];

  return (
    <div className="bg-black text-light min-vh-100 d-flex flex-column">
      {/* Navbar idéntico al Catálogo y Formulario de Pago */}
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 py-2 sticky-top shadow">
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <Link className="navbar-brand m-0" to="/">
            <img src="../Imagenes/Logo%20Tecno%20Cash.jpeg" height="45" className="rounded-2" alt="Logo" />
          </Link>
          
          <div className="search-wrap flex-grow-1 mx-3" style={{ maxWidth: '800px' }}>
            <div className="input-group">
              <span className="input-group-text bg-secondary border-0 text-white">
                <i className="fa-solid fa-magnifying-glass"></i>
              </span>
              <input 
                type="text" 
                className="form-control bg-black text-white border-0 shadow-none" 
                placeholder="Busca en el carrito..." 
                readOnly
              />
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {!usuarioSesion ? (
              <div id="auth-icons" className="d-flex gap-2">
                <button className="btn btn-outline-light btn-sm rounded-pill px-3" onClick={() => navigate('/registro')}>
                  <i className="fa-solid fa-user-plus"></i> Registrarse
                </button>
                <button className="btn btn-primary btn-sm rounded-pill px-3" onClick={() => navigate('/inicio_sesion')}>
                  <i className="fa-solid fa-user-check"></i> Entrar
                </button>
              </div>
            ) : (
              <div id="session-block" className="d-flex align-items-center gap-2">
                <div className="user-chip d-flex align-items-center gap-2 bg-secondary bg-opacity-25 px-2 py-1 rounded-pill">
                  <div className="avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 28, height: 28, fontSize: '12px' }}>{navAvatar}</div>
                  <div className="welcome-text d-none d-sm-flex flex-column lh-1">
                    <span className="text-muted small" style={{ fontSize: '10px' }}>Bienvenido/a</span>
                    <span className="fw-bold text-white small" style={{ fontSize: '12px' }}>{navNombre}</span>
                  </div>
                </div>
                <button className="btn btn-sm btn-outline-info rounded-circle" onClick={abrirModalDatos} title="Actualizar datos">
                  <i className="fa-solid fa-user-pen"></i>
                </button>
                <button className="btn btn-sm btn-outline-light rounded-circle" onClick={() => navigate('/pedidos')} title="Mis pedidos">
                  <i className="fa-solid fa-box-open"></i>
                </button>
                <button className="btn btn-sm btn-danger rounded-pill px-2" onClick={cerrarSesion}>
                  <i className="fa-solid fa-right-from-bracket"></i>
                </button>
              </div>
            )}
            <Link to="/carrito" className="text-white fs-5 ms-2 position-relative">
              <i className="fa-solid fa-cart-shopping"></i>
              {totalCantidad > 0 && (
                <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-primary" style={{ fontSize: '10px' }}>
                  {totalCantidad}
                </span>
              )}
            </Link>
          </div>
        </div>
      </nav>

      {/* Cuerpo de la Página */}
      <div className="page-body flex-grow-1 container py-4">
        <div className="carrito-container">
          <div className="carrito-header mb-4 d-flex justify-content-between align-items-center">
            <Link to="/catalogo" className="btn btn-outline-light btn-sm rounded-pill px-3">
              <i className="fa-solid fa-arrow-left me-2"></i> Seguir comprando
            </Link>
            <h1 className="h3 m-0"><i className="fa-solid fa-cart-shopping me-2"></i> Mi Carrito</h1>
          </div>

          <div className="carrito-grid row g-4">
            <div className="carrito-items col-lg-8" id="carritoItems">
              {carrito.length === 0 ? (
                <div className="carrito-vacio text-center py-5 bg-dark rounded-4 border border-secondary">
                  <i className="fa-solid fa-cart-shopping fs-1 text-secondary mb-3"></i>
                  <h2>Tu carrito está vacío</h2>
                  <p className="text-muted">Agrega productos desde nuestro catálogo.</p>
                  <Link to="/catalogo" className="btn btn-primary btn-sm rounded-pill px-4 mt-2">Ir al catálogo</Link>
                </div>
              ) : (
                carrito.map((producto, index) => (
                  <div className="carrito-item card bg-dark text-white border-secondary mb-3 p-3 rounded-4 shadow-sm d-flex flex-row align-items-center justify-content-between" key={index}>
                    <div className="d-flex align-items-center gap-3">
                      <div className="item-img bg-black p-2 rounded-3" style={{ width: '80px', height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <img src={producto.imagen} alt={producto.nombre} className="img-fluid object-fit-contain" style={{ maxHeight: '70px' }} />
                      </div>
                      <div className="item-info">
                        <h5 className="fs-6 fw-bold mb-1">{producto.nombre}</h5>
                        <p className="small text-muted mb-1">{producto.descripcion || ''}</p>
                        <span className="badge bg-secondary bg-opacity-25 text-info text-uppercase" style={{ fontSize: '10px' }}>{producto.categoria || "General"}</span>
                      </div>
                    </div>

                    <div className="d-flex flex-column align-items-end gap-2">
                      <span className="price text-primary fw-bold">{formatearPrecio(producto.precio * producto.cantidad)}</span>
                      <div className="item-actions d-flex align-items-center gap-2">
                        <div className="qty-control d-flex align-items-center bg-black rounded border border-secondary px-2">
                          <button className="btn btn-sm text-white p-0 px-1" onClick={() => cambiarCantidadCarrito(index, -1)}>-</button>
                          <span className="qty-num mx-2 small">{producto.cantidad}</span>
                          <button className="btn btn-sm text-white p-0 px-1" onClick={() => cambiarCantidadCarrito(index, 1)}>+</button>
                        </div>
                        <button className="btn btn-outline-danger btn-sm" onClick={() => eliminarProducto(index)} title="Eliminar">
                          <i className="fa-solid fa-trash"></i>
                        </button>
                      </div>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="carrito-resumen col-lg-4">
              <div className="card bg-dark text-white border-secondary p-4 rounded-4 shadow-sm">
                <h2 className="fs-5 fw-bold mb-3">Resumen del pedido</h2>
                <div className="resumen-line d-flex justify-content-between py-1">
                  <span className="text-muted">Subtotal</span>
                  <span id="subtotal">{formatearPrecio(subtotal)}</span>
                </div>

                <div className="resumen-line d-flex justify-content-between py-1">
                  <span className="text-muted">Envío</span>
                  <span id="envio">{formatearPrecio(envio)}</span>
                </div>

                <div className="resumen-line total d-flex justify-content-between py-2 border-top border-secondary mt-2 fs-5">
                  <span className="fw-bold">Total</span>
                  <span id="total" className="fw-bold text-success">{formatearPrecio(total)}</span>
                </div>

                <button className="btn btn-primary w-100 mt-3 fw-bold py-2 rounded-pill" onClick={procederAlPago}>
                  Proceder al pago
                </button>
              </div>
            </div>
          </div>

          {/* Recomendaciones */}
          <div className="recomendaciones mt-5">
            <h3 className="fs-5 fw-bold mb-3">Quizás también te interese</h3>
            <div className="row row-cols-1 row-cols-sm-2 row-cols-md-4 g-3">
              {recomendacionesData.map((rec, idx) => (
                <div className="col" key={idx}>
                  <div className="card h-100 bg-dark border border-secondary text-white rounded-4 p-3 shadow-sm d-flex flex-column justify-content-between">
                    <div>
                      <div className="bg-black rounded-3 p-2 text-center mb-2" style={{ height: '120px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        <img src={rec.imagen} alt={rec.nombre} className="img-fluid object-fit-contain" style={{ maxHeight: '100px' }} />
                      </div>
                      <h5 className="fs-6 fw-bold mb-1">{rec.nombre}</h5>
                      <p className="text-muted small mb-2" style={{ fontSize: '11px', minHeight: '30px' }}>{rec.descripcion}</p>
                      <p className="text-primary fw-bold mb-2">{formatearPrecio(rec.precio)}</p>
                    </div>
                    <button 
                      className="btn btn-outline-primary btn-sm w-100 rounded-pill" 
                      onClick={() => agregarRecomendado(rec.nombre, rec.precio, rec.imagen, rec.categoria)}
                    >
                      <i className="fa-solid fa-cart-plus me-1"></i> Agregar
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>

      {/* Footer */}
      <footer className="py-5 text-white border-top border-secondary">
              <div className="container">
                <div className="row g-4">
                  <div className="col-12 col-md-4">
                    <h4 className="fw-bold mb-3 fs-6 text-uppercase">Síguenos</h4>
                    <div className="d-flex flex-column gap-2">
                      <a href="https://whatsapp.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                        <img src="../Imagenes/whatsapp.webp" height="30" className="me-2 rounded" alt="WA" /> WhatsApp
                      </a>
                      <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                        <img src="../Imagenes/instagram.avif" height="30" className="me-2 rounded" alt="IG" /> Instagram
                      </a>
                      <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                        <img src="../Imagenes/tiktok.jpg" height="30" className="me-2 rounded" alt="TT" /> TikTok
                      </a>
                    </div>
                  </div>
      
                  <div className="col-12 col-md-4">
                    <h4 className="fw-bold mb-3 fs-6 text-uppercase"><i className="fa-solid fa-location-dot me-2 text-danger"></i>Ubicación</h4>
                    <iframe src="https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469" width="100%" height="150" className="rounded border-0" allowFullScreen="" loading="lazy" title="Tienda"></iframe>
                  </div>
      
                  <div className="col-12 col-md-4 d-flex flex-column gap-2">
                    <h4 className="fw-bold mb-3 fs-6 text-uppercase">Información y Ayuda</h4>
                    <button className="btn btn-outline-light btn-sm text-start">Exportar Políticas de privacidad PDF</button>
                    <button className="btn btn-outline-light btn-sm text-start">Exportar Términos y condiciones PDF</button>
                    <Link to="/comentarios" className="btn btn-outline-light btn-sm fw-bold text-start mt-2">Deja Tu Queja y Comentario</Link>
                  </div>
                </div>
                <div className="text-center text-white border-top border-secondary mt-4 pt-3 small">
                  Derechos de autor: Tecno Cash
                </div>
              </div>
            </footer>

      {/* Modal para actualizar datos */}
      {modalAbierto && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark text-white border-secondary shadow-lg p-3">
              <div className="modal-header border-secondary">
                <h5 className="modal-title"><i className="fa-solid fa-user-pen me-2"></i> Cambiar mis datos</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setModalAbierto(false)}></button>
              </div>
              <div className="modal-body">
                <p className="text-muted small">Actualiza la información de tu cuenta</p>
                <form onSubmit={guardarCambiosDatos}>
                  <div className="mb-2">
                    <label className="form-label small">Nombre</label>
                    <input type="text" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={nombre} onChange={(e) => setNombre(e.target.value)} required />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Apellido</label>
                    <input type="text" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={apellido} onChange={(e) => setApellido(e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Correo electrónico</label>
                    <input type="email" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={correo} onChange={(e) => setCorreo(e.target.value)} required />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Teléfono</label>
                    <input type="tel" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={telefono} onChange={(e) => setTelefono(e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Dirección</label>
                    <input type="text" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={direccion} onChange={(e) => setDireccion(e.target.value)} />
                  </div>
                  <div className="mb-2">
                    <label className="form-label small">Nueva contraseña (opcional)</label>
                    <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Dejar en blanco para no cambiar" />
                  </div>
                  {password && (
                    <div className="mb-2">
                      <label className="form-label small">Confirmar contraseña</label>
                      <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} required />
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary w-100 mt-3 fw-bold rounded-pill">
                    <i className="fa-solid fa-floppy-disk me-2"></i> Guardar cambios
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}