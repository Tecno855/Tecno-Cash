import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../style/global.css/CSS_unificado.css';
import '../style/cliente/index.css';
import '../style/cliente/index_home.css';
import '../style/components/chatbot.css';
import '../style/auth/actualizar_datos.css';
import Footer from './Footer';
import ClienteLogueado from '../pages/cliente/ClienteLogueado';
import { API_DB } from '../services/api';
import { cargarMiPerfil, guardarMiPerfil, perfilAFormulario } from '../services/perfil';

const SESSION_KEY = 'tecnocash_session';

const formatoPrecio = (valor) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(valor) || 0);

export default function Index() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [sesionVerificada, setSesionVerificada] = useState(false);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [inicialAvatar, setInicialAvatar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [comentarios, setComentarios] = useState([]);
  const [productosIndex, setProductosIndex] = useState([]);
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);

  // Campos del formulario
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  const verificarSesion = () => {
    const sesionGuardada = localStorage.getItem(SESSION_KEY);
    if (sesionGuardada) {
      try {
        const usuario = JSON.parse(sesionGuardada);
        const nombreUsr = usuario.nombre || usuario.nombre_completo || usuario.nombres || "Cliente";
        setNombreUsuario(nombreUsr);
        setInicialAvatar(nombreUsr.charAt(0).toUpperCase());
        setSesion(usuario);
      } catch {
        localStorage.removeItem(SESSION_KEY);
        setSesion(null);
      }
    } else {
      setSesion(null);
    }
    setSesionVerificada(true);
  };

  useEffect(() => {
    verificarSesion();
    cargarComentariosIndex();
    cargarProductosIndex();

    const alVolver = () => verificarSesion();
    window.addEventListener('focus', alVolver);
    return () => window.removeEventListener('focus', alVolver);
  }, []);

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    setSesion(null);
  };

  // Los datos salen de MySQL (la sesión solo guarda lo básico) y se guardan allí
  const abrirModalDatos = async (e) => {
    e.preventDefault();
    if (!localStorage.getItem(SESSION_KEY)) return;
    const perfil = await cargarMiPerfil();
    const f = perfilAFormulario(perfil || { nombres: sesion?.nombre_completo || sesion?.nombre, correo: sesion?.correo });
    setNombre(f.nombre);
    setApellido(f.apellido);
    setCorreo(f.correo);
    setTelefono(f.telefono);
    setDireccion(f.direccion);
    setPassword('');
    setConfirmPassword('');
    setModalAbierto(true);
  };

  const guardarCambiosDatos = async (e) => {
    e.preventDefault();
    if (password && password !== confirmPassword) {
      alert("Las contraseñas no coinciden");
      return;
    }

    const r = await guardarMiPerfil({ nombre, apellido, correo, telefono, direccion, password });
    if (!r.ok) {
      alert(r.error);
      return;
    }
    verificarSesion();
    alert("Datos actualizados correctamente");
    setModalAbierto(false);
  };

  const cargarComentariosIndex = async () => {
    try {
      const respuesta = await fetch(`${API_DB}/api/comentarios`);
      if (!respuesta.ok) throw new Error("No se pudieron cargar los comentarios");
      const lista = await respuesta.json();
      setComentarios(lista.slice(-3).reverse());
    } catch (error) {
      console.error("Error al cargar comentarios en el index:", error);
    }
  };

  const resolverImagen = (ruta) => {
    if (!ruta) return '';
    const limpia = String(ruta).trim();
    if (
      limpia.startsWith('http://') ||
      limpia.startsWith('https://') ||
      limpia.startsWith('data:image/') ||
      limpia.startsWith('/')
    ) {
      return limpia;
    }
    return `/${limpia}`;
  };

  const cargarProductosIndex = async () => {
    try {
      setCargandoProductos(true);
      const respuesta = await fetch(`${API_DB}/api/productos`);
      if (!respuesta.ok) throw new Error("No se pudieron cargar los productos");
      const lista = await respuesta.json();
      const activos = Array.isArray(lista)
        ? lista.filter((p) => String(p.estado || 'Activo') !== 'Inactivo')
        : [];
      setProductosIndex(activos.slice(0, 5));
    } catch (error) {
      console.error("Error al cargar productos en el index:", error);
      setProductosIndex([]);
    } finally {
      setCargandoProductos(false);
    }
  };

  const toggleReel = (e) => {
    const el = e.currentTarget;
    const vid = el.querySelector('video');
    const icon = el.querySelector('.play-icon');
    if (!vid) return;
    if (vid.paused) {
      document.querySelectorAll('.reel-item video').forEach((v) => v.pause());
      document.querySelectorAll('.reel-item .play-icon').forEach((p) => { p.style.opacity = '1'; });
      vid.play();
      if (icon) icon.style.opacity = '0';
    } else {
      vid.pause();
      if (icon) icon.style.opacity = '1';
    }
  };

  if (!sesionVerificada) return <div className="min-vh-100 bg-black" aria-label="Cargando Tecno Cash" />;
  if (sesion) return <ClienteLogueado sesion={sesion} onCerrarSesion={cerrarSesion} />;

  return (
    <div className="tc-home d-flex flex-column min-vh-100 bg-black text-light">
      <nav className="tc-home-nav navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 sticky-top shadow">
        <div className="container-fluid">
          <a className="navbar-brand" href="/">
            <img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="46" className="rounded-2" alt="Tecno Cash" />
          </a>

          <div className="search-wrap flex-grow-1 mx-lg-4 my-2 my-lg-0" style={{ maxWidth: '800px' }}>
            <div className="input-group">
              <span className="input-group-text bg-secondary border-0 text-white">
                <i className="fa-solid fa-magnifying-glass"></i>
              </span>
              <input
                type="text"
                className="form-control bg-black text-white border-0 shadow-none"
                placeholder="Busca los productos..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoComplete="off"
              />
            </div>
            <div className={`search-dropdown ${busqueda ? 'open' : ''}`}>
              {busqueda && (
                <div className="search-dropdown-empty p-2 text-white">Buscando productos...</div>
              )}
            </div>
          </div>

          <div className="d-flex align-items-center gap-3">
            {!sesion ? (
              <div id="auth-icons" className="d-flex gap-2 align-items-center">
                <button type="button" className="btn btn-outline-light btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/registro')}>
                  <i className="fa-solid fa-user-plus me-1"></i> Registrarse
                </button>
                <button type="button" className="btn btn-primary btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/inicio_sesion')}>
                  <i className="fa-solid fa-user-check me-1"></i> Entrar
                </button>
                <button type="button" className="btn btn-outline-warning btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/loginEmpresa')}>
                  <i className="fa-solid fa-building me-1"></i> Soy Empresa
                </button>
              </div>
            ) : (
              <div id="session-block" className="d-flex align-items-center gap-2">
                <div className="user-chip d-flex align-items-center gap-2 bg-secondary bg-opacity-25 px-3 py-1 rounded-pill border border-secondary">
                  <div className="avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center fw-bold" style={{ width: 28, height: 28, fontSize: '12px' }}>{inicialAvatar}</div>
                  <div className="welcome-text d-none d-sm-flex flex-column lh-1">
                    <span className="text-muted" style={{ fontSize: '9px' }}>Bienvenido</span>
                    <span className="fw-bold text-white" style={{ fontSize: '12px' }}>{nombreUsuario}</span>
                  </div>
                </div>
                <button type="button" className="btn btn-sm btn-outline-info rounded-circle" onClick={abrirModalDatos} title="Actualizar datos">
                  <i className="fa-solid fa-user-pen"></i>
                </button>
                <button type="button" className="btn btn-sm btn-outline-light rounded-circle" onClick={() => navigate('/pedidos_cliente')} title="Mis pedidos">
                  <i className="fa-solid fa-box-open"></i>
                </button>
                <button type="button" className="btn btn-sm btn-danger rounded-pill px-2" onClick={cerrarSesion} title="Cerrar sesión">
                  <i className="fa-solid fa-right-from-bracket"></i>
                </button>
              </div>
            )}
            <Link to="/carrito" className="text-white fs-5 ms-1">
              <i className="fa-solid fa-cart-shopping"></i>
            </Link>
          </div>
        </div>
      </nav>

      <div className="page-body flex-grow-1">
        <section className="container-fluid px-0 my-4" id="inicio">
          <div id="heroCarousel" className="carousel slide carousel-fade overflow-hidden shadow-lg" data-bs-ride="carousel">
            <div className="carousel-inner">
              <div className="carousel-item active" data-bs-interval="4000">
                <img src="/Imagenes/Imagen%201%20banner.png" className="d-block w-100 object-fit-cover" style={{ height: '350px' }} alt="Banner 1" />
              </div>
              <div className="carousel-item" data-bs-interval="4000">
                <img src="/Imagenes/Imagen%202%20banner.png" className="d-block w-100 object-fit-cover" style={{ height: '350px' }} alt="Banner 2" />
              </div>
              <div className="carousel-item" data-bs-interval="4000">
                <img src="/Imagenes/Imagen%203%20banner.png" className="d-block w-100 object-fit-cover" style={{ height: '350px' }} alt="Banner 3" />
              </div>
              <div className="carousel-item" data-bs-interval="4000">
                <img src="/Imagenes/Imagen%204%20banner.png" className="d-block w-100 object-fit-cover" style={{ height: '350px' }} alt="Banner 4" />
              </div>
            </div>
            <div className="tc-hero-overlay">
              <p className="tc-eyebrow">TECNOLOGÍA AL ALCANCE</p>
              <h1>Lo mejor en tecnología, <span>en un solo lugar</span></h1>
              <p className="tc-hero-text">Audífonos, celulares, computadores y accesorios con entrega a domicilio.</p>
              <div className="tc-hero-actions">
                <Link to="/catalogo" className="tc-btn-primary">Ver catálogo <i className="fa-solid fa-arrow-right"></i></Link>
                <button type="button" className="tc-btn-ghost" onClick={() => navigate('/registro')}>Crear cuenta</button>
              </div>
            </div>
          </div>
        </section>

        <section className="container px-0">
          <div className="tc-benefits">
            <div className="tc-benefit"><span><i className="fa-solid fa-truck-fast"></i></span><div><strong>Entrega a domicilio</strong><small>Recibe tu pedido donde estés</small></div></div>
            <div className="tc-benefit"><span><i className="fa-solid fa-credit-card"></i></span><div><strong>Pagos flexibles</strong><small>Elige cómo pagar tu compra</small></div></div>
            <div className="tc-benefit"><span><i className="fa-solid fa-headset"></i></span><div><strong>Te acompañamos</strong><small>Chatbot y comentarios para tus dudas</small></div></div>
          </div>
        </section>

        <section className="container px-0 py-4">
          <div className="tc-section-head"><p className="tc-eyebrow">DESTACADOS</p><h2>Catálogo</h2></div>
          <div className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-lg-5 g-3 justify-content-center">
            {cargandoProductos ? (
              <div className="col-12 text-center text-white py-3">
                <p className="mb-0">Cargando productos...</p>
              </div>
            ) : productosIndex.length === 0 ? (
              <div className="col-12 text-center text-white py-3">
                <p className="mb-0">No hay productos disponibles por el momento.</p>
              </div>
            ) : (
              productosIndex.map((prod) => (
                <div className="col" key={prod.id}>
                  <div className="product-box">
                    <div className="tc-product-img">
                      {prod.imagen ? (
                        <img
                          src={resolverImagen(prod.imagen)}
                          alt={prod.nombre || 'Producto'}
                        />
                      ) : (
                        <span className="tc-product-empty">Sin imagen</span>
                      )}
                    </div>
                    <span className="tc-product-name">{prod.nombre}</span>
                    {prod.precio != null && <span className="tc-price">{formatoPrecio(prod.precio)}</span>}
                  </div>
                </div>
              ))
            )}
          </div>
          <div className="text-center mt-4">
            <Link to="/catalogo" className="tc-btn-outline">Mirar más productos <i className="fa-solid fa-arrow-right"></i></Link>
          </div>
        </section>

        <section className="container py-4">
          <div className="tc-section-head"><p className="tc-eyebrow">OPINIONES</p><h2>Comentarios</h2></div>
          <div className="row g-3">
            {comentarios.length === 0 ? (
              <div className="col-12 text-center text-white py-3">
                <p>No hay comentarios registrados todavía.</p>
              </div>
            ) : (
              comentarios.map((item, index) => {
                const calif = parseInt(item.calificacion) || 0;
                return (
                  <div key={index} className="col-12 col-md-4">
                    <div className="tc-comment card h-100 bg-dark text-white border-secondary p-3 rounded-4 shadow-sm">
                      <div className="d-flex justify-content-between align-items-center mb-2">
                        <span className={`badge ${item.tipo === 'queja' ? 'bg-danger' : 'bg-success'}`}>
                          {item.tipo || 'comentario'}
                        </span>
                        <div>
                          {[1, 2, 3, 4, 5].map((i) => (
                            <i key={i} className={`fa-${i <= calif ? 'solid' : 'regular'} fa-star text-warning small`}></i>
                          ))}
                        </div>
                      </div>
                      <p className="mb-1 small"><strong>De:</strong> {item.nombre}</p>
                      <div className="p-2 bg-black bg-opacity-50 rounded border border-secondary small mb-2">
                        "{item.mensaje}"
                      </div>
                      {item.respuesta && (
                        <div className="p-2 bg-primary bg-opacity-10 border-start border-3 border-primary rounded small text-info">
                          <strong>TecnoCash:</strong> {item.respuesta}
                        </div>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
          <div className="text-center mt-4">
            <Link to="/VisualizarComentarios" className="tc-btn-outline">
              Ver todos los comentarios <i className="fa-solid fa-arrow-right"></i>
            </Link>
          </div>
        </section>

        <section className="tc-reels container-fluid py-5 bg-black bg-opacity-25 border-top border-bottom border-secondary my-4">
          <div className="container-fluid">
            <div className="tc-section-head"><p className="tc-eyebrow">EN VIDEO</p><h2>Reels</h2></div>
            <div className="d-flex gap-3 overflow-auto pb-2 justify-content-center gap-5">
              {[
                { video: "/videos/video%201.mp4", poster: "/Imagenes/cap-video%201.png" },
                { video: "/videos/video%202.mp4", poster: "/Imagenes/cap-video2.png" },
                { video: "/videos/video%203.mp4", poster: "/Imagenes/cap-video%203.png" },
                { video: "/videos/video%204.mp4", poster: "/Imagenes/cap-video%204.png" },
                { video: "/videos/1.mp4" }
              ].map((reel, idx) => (
                <div key={idx} className="reel-item" style={{ width: '160px', height: '280px' }} onClick={toggleReel}>
                  <video loop muted playsInline preload="metadata" src={reel.video} poster={reel.poster}></video>
                  <div className="play-icon position-absolute top-50 start-50 translate-middle text-white fs-4 pointer-events-none bg-dark bg-opacity-50 rounded-circle p-2">
                    <i className="fa-solid fa-play"></i>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>

      <Footer />

      <div className={`modal fade ${modalAbierto ? 'show d-block' : ''}`} tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
        <div className="modal-dialog modal-dialog-centered">
          <div className="modal-content bg-dark text-white border-secondary shadow-lg">
            <div className="modal-header border-secondary">
              <h5 className="modal-title"><i className="fa-solid fa-user-pen me-2"></i> Cambiar mis datos</h5>
              <button type="button" className="btn-close btn-close-white" onClick={() => setModalAbierto(false)}></button>
            </div>
            <div className="modal-body">
              <form onSubmit={guardarCambiosDatos}>
                <div className="mb-2">
                  <label className="form-label small">Nombre</label>
                  <input type="text" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={nombre} onChange={(e) => setNombre(e.target.value)} />
                </div>
                <div className="mb-2">
                  <label className="form-label small">Apellido</label>
                  <input type="text" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={apellido} onChange={(e) => setApellido(e.target.value)} />
                </div>
                <div className="mb-2">
                  <label className="form-label small">Correo</label>
                  <input type="email" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={correo} onChange={(e) => setCorreo(e.target.value)} />
                </div>
                <div className="mb-2">
                  <label className="form-label small">Nueva contraseña</label>
                  <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <button type="submit" className="btn btn-primary w-100 mt-3 fw-bold"><i className="fa-solid fa-floppy-disk me-2"></i> Guardar cambios</button>
              </form>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}