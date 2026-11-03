import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/chatbot.css';
import '../CSS/actualizar_datos.css';

const API_URL = "http://localhost:3000";

export default function Catalogo() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [inicialAvatar, setInicialAvatar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('todos');
  const [modalAbierto, setModalAbierto] = useState(false);

  // Estados del formulario de actualizar los putos datos
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // Lista completa de productos del catálogo :p
  const productos = [
    { id: 1, name: "Airpods serie 4", categoria: "audio", precio: "$199.000", img: "/Imagenes/producto%201.jpg" },
    { id: 2, name: "Airpods 2da", categoria: "audio", precio: "$149.000", img: "/Imagenes/producto%202.webp" },
    { id: 3, name: "Airpods-3", categoria: "audio", precio: "$179.000", img: "/Imagenes/producto%203.jfif" },
    { id: 4, name: "Airpods pro 2 con pantalla", categoria: "audio", precio: "$249.000", img: "/Imagenes/producto%204.jfif" },
    { id: 5, name: "Airpods Max", categoria: "audio", precio: "$399.000", img: "/Imagenes/producto%205.png" },
    { id: 6, name: "Airpods JBL tour pro-5", categoria: "audio", precio: "$229.000", img: "/Imagenes/producto%206.webp" },
    { id: 7, name: "JBL SPEAKER Flip 7", categoria: "altavoces", precio: "$289.000", img: "/Imagenes/producto%2016.jpg" }
  ];

  useEffect(() => {
    verificarSesion();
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

  // esto es como un filtro pa la busqueda y categorias
  const productosFiltrados = productos.filter(prod => {
    const coincideBusqueda = prod.name.toLowerCase().includes(busqueda.toLowerCase());
    const coincideCategoria = categoriaSeleccionada === 'todos' || prod.categoria === categoriaSeleccionada;
    return coincideBusqueda && coincideCategoria;
  });

  return (
    <div className="bg-dark text-light min-vh-100 d-flex flex-column">
      {/* Navbar con Bootstrap  por q lo pidio diego*/}
      <nav className="navbar navbar-expand-lg navbar-dark bg-dark border-bottom border-secondary px-3 py-2 sticky-top">
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <a className="navbar-brand m-0" href="/">
            <img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="45" className="rounded-2" alt="Logo" />
          </a>
          
          <div className="search-wrap flex-grow-1 mx-3" style={{ maxWidth: '400px' }}>
            <div className="input-group">
              <span className="input-group-text bg-secondary border-0 text-white">
                <i className="fa-solid fa-magnifying-glass"></i>
              </span>
              <input 
                type="text" 
                className="form-control bg-dark text-white border-0 shadow-none" 
                placeholder="Busca en el catálogo..." 
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoComplete="off" 
              />
            </div>
          </div>

          <div className="d-flex align-items-center gap-2">
            {!sesion ? (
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
                  <div className="avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 28, height: 28, fontSize: '12px' }}>{inicialAvatar}</div>
                  <div className="welcome-text d-none d-sm-flex flex-column lh-1">
                    <span className="text-muted small" style={{ fontSize: '10px' }}>Bienvenido/a</span>
                    <span className="fw-bold text-white small" style={{ fontSize: '12px' }}>{nombreUsuario}</span>
                  </div>
                </div>
                <button className="btn btn-sm btn-outline-info rounded-circle" onClick={abrirModalDatos} title="Actualizar datos">
                  <i className="fa-solid fa-user-pen"></i>
                </button>
                <button className="btn btn-sm btn-outline-light rounded-circle" onClick={() => window.location.href = './Paginas/pedidos_cliente.html'} title="Mis pedidos">
                  <i className="fa-solid fa-box-open"></i>
                </button>
                <button className="btn btn-sm btn-danger rounded-pill px-2" onClick={cerrarSesion}>
                  <i className="fa-solid fa-right-from-bracket"></i>
                </button>
              </div>
            )}
            <Link to="/carrito" className="text-white fs-5 ms-2">
              <i className="fa-solid fa-cart-shopping"></i>
            </Link>
          </div>
        </div>
      </nav>

      {/* Contenido principal del Catálogo por q toca */}
      <div className="container py-5 flex-grow-1">
        {/* Cabecera de la tienda  osea daaa*/}
        <div className="row mb-4 align-items-center">
          <div className="col-12 col-md-6">
            <h1 className="fw-bold text-white display-6 mb-1">Catálogo de Productos</h1>
            <p className="text-muted m-0">Explora nuestra selección exclusiva de tecnología y audio</p>
          </div>
          <div className="col-12 col-md-6 text-md-end mt-3 mt-md-0">
            <div className="btn-group" role="group">
              <button 
                type="button" 
                className={`btn btn-sm ${categoriaSeleccionada === 'todos' ? 'btn-primary' : 'btn-outline-secondary text-white'}`}
                onClick={() => setCategoriaSeleccionada('todos')}
              >
                Todos
              </button>
              <button 
                type="button" 
                className={`btn btn-sm ${categoriaSeleccionada === 'audio' ? 'btn-primary' : 'btn-outline-secondary text-white'}`}
                onClick={() => setCategoriaSeleccionada('audio')}
              >
                Audio / Airpods
              </button>
              <button 
                type="button" 
                className={`btn btn-sm ${categoriaSeleccionada === 'altavoces' ? 'btn-primary' : 'btn-outline-secondary text-white'}`}
                onClick={() => setCategoriaSeleccionada('altavoces')}
              >
                Altavoces JBL
              </button>
            </div>
          </div>
        </div>

        {/* Rejilla de Productos del Catálogo con altura flexible para evitar choques de texto */}
        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
          {productosFiltrados.length === 0 ? (
            <div className="col-12 text-center py-5 text-muted">
              <i className="fa-solid fa-box-open fs-1 mb-3"></i>
              <p>No se encontraron productos en esta categoría.</p>
            </div>
          ) : (
            productosFiltrados.map((prod) => (
              <div className="col" key={prod.id}>
                <div className="card h-100 bg-dark border border-secondary text-white rounded-4 p-3 shadow-sm d-flex flex-column justify-content-between">
                  <div>
                    <div className="bg-black bg-opacity-25 rounded-3 p-3 text-center mb-3 border border-secondary border-opacity-25" style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                      <img src={prod.img} alt={prod.name} className="img-fluid object-fit-contain" style={{ maxHeight: '130px', width: 'auto' }} />
                    </div>
                    <span className="badge bg-primary bg-opacity-25 text-info mb-2 text-uppercase" style={{ fontSize: '10px' }}>{prod.categoria}</span>
                    <h5 className="fw-bold fs-6 text-white mb-2" style={{ minHeight: '38px' }}>{prod.name}</h5>
                    <p className="text-primary fw-bold fs-5 mb-0">{prod.precio}</p>
                  </div>
                  <div className="mt-3 pt-2 border-top border-secondary border-opacity-50">
                    <button className="btn btn-outline-primary btn-sm w-100 rounded-pill fw-bold">
                      <i className="fa-solid fa-cart-plus me-1"></i> Añadir al carrito
                    </button>
                  </div>
                </div>
              </div>
            ))
          )}
        </div>
      </div>

      {/* Footer idéntico al del index (Redes, Mapa y Ayuda)por q si no queda to feo como carlitos */}
      <footer className="bg-dark text-white py-5 border-top border-secondary mt-auto">
        <div className="container">
          <div className="row g-4 align-items-start">
            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Síguenos</h4>
              <div className="d-flex flex-column gap-2">
                <a href="https://whatsapp.com/channel/0029VbBy3LC9Gv7LvocQv733" target="_blank" rel="noopener noreferrer" className="btn btn-outline-success btn-sm text-start d-flex align-items-center gap-2">
                  <img src="/Imagenes/whatsapp.webp" width="20" height="20" className="rounded object-fit-contain" alt="WhatsApp" /> 
                  <span>WhatsApp</span>
                </a>
                <a href="https://www.instagram.com/somoslunek?igsh=MThkZHc1dTk4c3Zkbg==" target="_blank" rel="noopener noreferrer" className="btn btn-outline-danger btn-sm text-start d-flex align-items-center gap-2">
                  <img src="/Imagenes/instagram.avif" width="20" height="20" className="rounded object-fit-contain" alt="Instagram" /> 
                  <span>Instagram</span>
                </a>
                <a href="https://www.tiktok.com/@somoslunek?_r=1&_t=ZS-977hxJdzymQ" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start d-flex align-items-center gap-2">
                  <img src="/Imagenes/tiktok.jpg" width="20" height="20" className="rounded object-fit-contain" alt="TikTok" /> 
                  <span>TikTok</span>
                </a>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase"><i className="fa-solid fa-location-dot me-2 text-danger"></i>Ubicación</h4>
              <iframe src="https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469" width="100%" height="160" className="rounded border-0" allowFullScreen="" loading="lazy" title="Ubicación tienda"></iframe>
              <p className="small text-muted mt-2 mb-0">Tienda en físico</p>
            </div>

            <div className="col-12 col-md-4 d-flex flex-column gap-2">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Políticas y Ayuda</h4>
              <div className="small text-muted mb-1">Políticas de privacidad</div>
              <button className="btn btn-outline-secondary btn-sm text-start text-white">Exportar PDF</button>
              <div className="small text-muted mb-1 mt-1">Términos y condiciones</div>
              <button className="btn btn-outline-secondary btn-sm text-start text-white">Exportar PDF</button>
              <a href="./Paginas/comentarios.html" className="btn btn-warning btn-sm fw-bold text-dark mt-2">Deja Tu Queja y Comentario</a>
            </div>
          </div>
          
          <div className="text-center text-muted border-top border-secondary mt-4 pt-3 small">
            Derechos de autor: Tecno Cash
          </div>
        </div>
      </footer>

      {/* Modal de actualizar datos pa q sea mas funcional echeeeeeeeeeeeeeeeeeeeee*/}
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
                  <label className="form-label small">Correo electrónico</label>
                  <input type="email" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={correo} onChange={(e) => setCorreo(e.target.value)} />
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
                  <label className="form-label small">Nueva contraseña</label>
                  <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={password} onChange={(e) => setPassword(e.target.value)} />
                </div>
                <div className="mb-2">
                  <label className="form-label small">Confirmar contraseña</label>
                  <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} />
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