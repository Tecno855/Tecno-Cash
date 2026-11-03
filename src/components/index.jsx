import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/index.css';
import '../CSS/chatbot.css';
import '../CSS/actualizar_datos.css';

const API_URL = "http://localhost:3000";

export default function Index() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [inicialAvatar, setInicialAvatar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [comentarios, setComentarios] = useState([]);
  const [modalAbierto, setModalAbierto] = useState(false);

  // Estados del formulario osea campos papi campos o lea mas bien
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    verificarSesion();
    cargarComentariosIndex();
  }, []);

  const verificarSesion = () => {
    const sesionGuardada = localStorage.getItem("tecnocash_session");
    if (sesionGuardada) {
      try {
        const usuario = JSON.parse(sesionGuardada);
        const nombreUsr = usuario.nombre || usuario.nombre_completo || usuario.nombres || "Cliente";
        setNombreUsuario(nombreUsr);
        setInicialAvatar(nombreUsr.charAt(0).toUpperCase());
        setSesion(usuario);
      } catch (e) {
        cerrarSesion();
      }
    } else {
      setSesion(null);
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem("tecnocash_session");
    setSesion(null);
  };

  const abrirModalDatos = (e) => {
    e.preventDefault();
    const sesionGuardada = localStorage.getItem("tecnocash_session");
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

    let sesionActual = localStorage.getItem("tecnocash_session");
    let usuario = sesionActual ? JSON.parse(sesionActual) : {};

    usuario.nombre = nombre;
    usuario.apellido = apellido;
    usuario.correo = correo;
    usuario.telefono = telefono;
    usuario.direccion = direccion;

    if (password) {
      usuario.password = password;
    }
    localStorage.setItem("tecnocash_session", JSON.stringify(usuario));
    verificarSesion();
    alert("Datos actualizados correctamente");
    setModalAbierto(false);
  };

  const cargarComentariosIndex = async () => {
    try {
      const respuesta = await fetch(`${API_URL}/comentarios`);
      if (!respuesta.ok) throw new Error("No se pudieron cargar los comentarios");
      let lista = await respuesta.json();
      setComentarios(lista.slice(-3).reverse());
    } catch (error) {
      console.error("Error al cargar comentarios en el index:", error);
    }
  };

  const toggleReel = (e) => {
    const el = e.currentTarget;
    const vid = el.querySelector('video');
    const icon = el.querySelector('.play-icon');
    if (vid.paused) {
      document.querySelectorAll('.reel-item video').forEach((v) => v.pause());
      document.querySelectorAll('.reel-item .play-icon').forEach((p) => p.style.opacity = '1');
      vid.play();
      icon.style.opacity = '0';
    } else {
      vid.pause();
      icon.style.opacity = '1';
    }
  };

  return (
    <div className="d-flex flex-column min-vh-100 py-3 bg-black text-light">
      {/* Navbar */}
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 sticky-top shadow">
        <div className="container-fluid">
          <a className="navbar-brand" href="/">
            <img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="60" className="rounded-2" alt="Logo" />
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
              <div id="auth-icons" className="d-flex gap-2">
                <button className="btn btn-outline-light btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/registro')}>
                  <i className="fa-solid fa-user-plus me-1"></i> Registrarse
                </button>
                <button className="btn btn-primary btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/inicio_sesion')}>
                  <i className="fa-solid fa-user-check me-1"></i> Entrar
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
                <button className="btn btn-sm btn-outline-info rounded-circle" onClick={abrirModalDatos} title="Actualizar datos">
                  <i className="fa-solid fa-user-pen"></i>
                </button>
                <button className="btn btn-sm btn-outline-light rounded-circle" onClick={() => window.location.href = './Paginas/pedidos_cliente.html'} title="Mis pedidos">
                  <i className="fa-solid fa-box-open"></i>
                </button>
                <button className="btn btn-sm btn-danger rounded-pill px-2" onClick={cerrarSesion} title="Cerrar sesión">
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
        {/* Carrusel :)) */}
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
          </div>
        </section>

        {/* Catálogo */}
        <section className="container px-0 py-4">
          <h2 className="text-white fw-bold mb-4 border-bottom border-primary pb-2 d-inline-block">Catálogo</h2>
          <div className="row row-cols-2 row-cols-sm-3 row-cols-md-4 row-cols-lg-6 g-2 d-flex justify-content-space-between">
            {[
              { name: "Airpods serie 4", img: "/Imagenes/producto%201.jpg" },
              { name: "Airpods 2da", img: "/Imagenes/producto%202.webp" },
              { name: "Airpods-3", img: "/Imagenes/prducto%203.jfif" },
              { name: "Airpods pro 2", img: "/Imagenes/producto%204.jfif" },
              { name: "Airpods Max", img: "/Imagenes/producto%205.png" },
              { name: "Airpods JBL", img: "/Imagenes/producto%206.webp" }
            ].map((prod, idx) => (
              <div className="col" key={idx}>
                <div className="product-box">
                  <img src={prod.img} className="img-fluid mb-2" style={{ maxHeight: '80px' }} alt={prod.name} />
                  <span className="small text-white fw-semibold">{prod.name}</span>
                </div>
              </div>
            ))}
          </div>
          <div className="text-center mt-4">
            <a href="/catalogo" className="btn btn-primary rounded-pill px-5 fw-bold shadow">Mirar más</a>
          </div>
        </section>

        {/* Comentarios */}
        <section className="container py-4">
          <h2 className="text-white fw-bold mb-4 border-bottom border-primary pb-2 d-inline-block">Comentarios</h2>
          <div className="row g-3">
            {comentarios.length === 0 ? (
              <div className="col-12 text-center text-white  py-3">
                <p>No hay comentarios registrados todavía.</p>
              </div>
            ) : (
              comentarios.map((item, index) => {
                const calif = parseInt(item.calificacion) || 0;
                return (
                  <div key={index} className="col-12 col-md-4">
                    <div className="card h-100 bg-dark text-white border-secondary p-3 rounded-4 shadow-sm">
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
            <a href="./Paginas/visualizar_comentarios.html" className="btn btn-primary rounded-pill px-5 fw-bold shadow">Mirar más</a>
          </div>
        </section>

        {/* Reels */}
        <section className="container-fluid py-5 bg-black bg-opacity-25 border-top border-bottom border-secondary my-4">
          <div className="container-fluid">
            <h2 className="text-white fw-bold mb-4 border-bottom border-primary pb-2 d-inline-block">Reels</h2>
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

      {/* Footer perfectamente visible al final y si lo pidio diego */}
      <footer className="py-5 text-white">
        <div className="container">
          <div className="row g-4">
            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Síguenos</h4>
              <div className="d-flex flex-column gap-2">
                <a href="https://whatsapp.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/whatsapp.webp" height="40" className="me-2 rounded" alt="WA" /> WhatsApp
                </a>
                <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/instagram.avif" height="40" className="me-2 rounded" alt="IG" /> Instagram
                </a>
                <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/tiktok.jpg" height="40" className="me-2 rounded" alt="TT" /> TikTok
                </a>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase"><i className="fa-solid fa-location-dot me-2 text-danger"></i>Ubicación</h4>
              <iframe src="https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469" width="100%" height="160" className="rounded border-0" allowFullScreen="" loading="lazy" title="Tienda"></iframe>
            </div>

            <div className="col-12 col-md-4 d-flex flex-column gap-2">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Información y Ayuda</h4>
              <button className="btn btn-outline-light btn-sm text-start ">Exportar Políticas de privacidad PDF</button>
              <button className="btn btn-outline-light btn-sm text-start ">Exportar Términos y condiciones PDF</button>
              <a href="./Paginas/comentarios.html" className=" py-3 btn btn-outline-light btn-sm fw-bold text-strat mt-2 ">Deja Tu Queja y Comentario</a>
            </div>
          </div>
          <div className="text-center text-white border-top border-secondary mt-4 pt-3 small">
            Derechos de autor: Tecno Cash
          </div>
        </div>
      </footer>

      {/* Modal de actualizar datos  lo debo repetir quien lo pidio?*/}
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