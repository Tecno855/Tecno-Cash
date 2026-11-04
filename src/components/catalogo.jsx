import React, { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/chatbot.css';
import '../CSS/actualizar_datos.css';

const API_URL = "http://localhost:3000";

// Cada cuántos milisegundos el catálogo vuelve a consultar los productos (para reflejar cambios de Gestión de Productos)
const REFRESCO_MS = 5000;
const STOCK_BAJO = 5;

const formatoPrecio = (valor) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(valor) || 0);

export default function Catalogo() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [inicialAvatar, setInicialAvatar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState('todos');
  const [modalAbierto, setModalAbierto] = useState(false);

  // Estados del formulario para agregar productos al carrito
  const [modalCarritoAbierto, setModalCarritoAbierto] = useState(false);
  const [productoSeleccionado, setProductoSeleccionado] = useState(null);
  const [cantidadCarrito, setCantidadCarrito] = useState(1);

  // Productos que vienen de la API (los mismos que se administran en Gestión de Productos)
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  // Estados del formulario de actualizar los putos datos
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  // READ: traer productos de la API. Con "silencioso" no se muestra el cargando ni se borra la lista si falla
  const cargarProductos = async (silencioso = false) => {
    try {
      if (!silencioso) setCargando(true);
      const res = await fetch(`${API_URL}/productos`);
      if (!res.ok) throw new Error('Respuesta no válida');
      const data = await res.json();
      setProductos(Array.isArray(data) ? data : []);
      setErrorCarga('');
    } catch {
      if (!silencioso) setErrorCarga('No se pudo conectar con la API. ¿Está corriendo "npm run api"?');
    } finally {
      if (!silencioso) setCargando(false);
    }
  };

  useEffect(() => {
    verificarSesion();
  }, []);

  // Carga inicial + actualización automática (cada pocos segundos y al volver a la pestaña)
  useEffect(() => {
    cargarProductos();

    const intervalo = setInterval(() => cargarProductos(true), REFRESCO_MS);
    const alVolver = () => {
      if (document.visibilityState === 'visible') cargarProductos(true);
    };
    window.addEventListener('focus', alVolver);
    document.addEventListener('visibilitychange', alVolver);

    return () => {
      clearInterval(intervalo);
      window.removeEventListener('focus', alVolver);
      document.removeEventListener('visibilitychange', alVolver);
    };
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

  // Abrir el formulario de agregar al carrito con el producto seleccionado
  const abrirFormularioCarrito = (producto) => {
    setProductoSeleccionado(producto);
    setCantidadCarrito(1);
    setModalCarritoAbierto(true);
  };

  // Guardar el producto en localStorage para que aparezca en la página del carrito
  const agregarAlCarrito = (e) => {
    e.preventDefault();

    if (!productoSeleccionado) return;

    const stockDisponible = Number(productoSeleccionado.stock) || 0;
    const cantidad = Number(cantidadCarrito);

    if (!Number.isInteger(cantidad) || cantidad < 1) {
      alert("Ingresa una cantidad válida.");
      return;
    }

    if (cantidad > stockDisponible) {
      alert(`Solo hay ${stockDisponible} unidades disponibles.`);
      return;
    }

    let carrito = [];
    try {
      carrito = JSON.parse(localStorage.getItem("tecnocash_cart") || "[]");
      if (!Array.isArray(carrito)) carrito = [];
    } catch {
      carrito = [];
    }

    const idProducto = productoSeleccionado.id;
    const productoEnCarrito = carrito.find(
      (item) => String(item.id) === String(idProducto)
    );

    const cantidadActual = Number(productoEnCarrito?.cantidad) || 0;
    if (cantidadActual + cantidad > stockDisponible) {
      alert(`Ya tienes ${cantidadActual} unidades en el carrito. Solo puedes agregar ${Math.max(0, stockDisponible - cantidadActual)} más.`);
      return;
    }

    if (productoEnCarrito) {
      productoEnCarrito.cantidad = cantidadActual + cantidad;
    } else {
      carrito.push({
        id: idProducto,
        nombre: productoSeleccionado.nombre,
        marca: productoSeleccionado.marca || "",
        categoria: productoSeleccionado.categoria || "",
        precio: Number(productoSeleccionado.precio) || 0,
        imagen: productoSeleccionado.imagen || "",
        stock: stockDisponible,
        cantidad,
      });
    }

    localStorage.setItem("tecnocash_cart", JSON.stringify(carrito));
    setModalCarritoAbierto(false);
    setProductoSeleccionado(null);
    setCantidadCarrito(1);
    alert("Producto agregado al carrito correctamente.");
  };

  // Solo se muestran los productos activos (los inactivos quedan ocultos para el cliente)
  const productosActivos = productos.filter((p) => String(p.estado || 'Activo') !== 'Inactivo');

  // Categorías que existen hoy en los productos (se actualizan solas según lo que se cree en Gestión)
  const categorias = [...new Set(productosActivos.map((p) => p.categoria).filter(Boolean))];

  // Si la categoría elegida ya no existe (por ejemplo, se eliminó su último producto), se vuelve a "todos"
  const categoriaActiva = categoriaSeleccionada === 'todos' || categorias.includes(categoriaSeleccionada)
    ? categoriaSeleccionada
    : 'todos';

  // esto es como un filtro pa la busqueda y categorias
  const textoBusqueda = busqueda.trim().toLowerCase();
  const productosFiltrados = productosActivos.filter(prod => {
    const coincideBusqueda =
      !textoBusqueda ||
      [prod.nombre, prod.marca, prod.codigo].some((campo) =>
        String(campo ?? '').toLowerCase().includes(textoBusqueda)
      );
    const coincideCategoria = categoriaActiva === 'todos' || prod.categoria === categoriaActiva;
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
            <div className="btn-group flex-wrap" role="group">
              <button 
                type="button" 
                className={`btn btn-sm ${categoriaActiva === 'todos' ? 'btn-primary' : 'btn-outline-secondary text-white'}`}
                onClick={() => setCategoriaSeleccionada('todos')}
              >
                Todos
              </button>
              {categorias.map((cat) => (
                <button 
                  key={cat}
                  type="button" 
                  className={`btn btn-sm ${categoriaActiva === cat ? 'btn-primary' : 'btn-outline-secondary text-white'}`}
                  onClick={() => setCategoriaSeleccionada(cat)}
                >
                  {cat}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Rejilla de Productos del Catálogo con altura flexible para evitar choques de texto */}
        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
          {cargando ? (
            <div className="col-12 text-center py-5 text-muted">
              <p>Cargando productos...</p>
            </div>
          ) : errorCarga ? (
            <div className="col-12 text-center py-5" style={{ color: '#ff5f5f' }}>
              <i className="fa-solid fa-triangle-exclamation fs-1 mb-3"></i>
              <p>{errorCarga}</p>
            </div>
          ) : productosFiltrados.length === 0 ? (
            <div className="col-12 text-center py-5 text-muted">
              <i className="fa-solid fa-box-open fs-1 mb-3"></i>
              <p>No se encontraron productos en esta categoría.</p>
            </div>
          ) : (
            productosFiltrados.map((prod) => {
              const stock = Number(prod.stock) || 0;
              const agotado = stock <= 0;

              return (
                <div className="col" key={prod.id}>
                  <div className="card h-100 bg-dark border border-secondary text-white rounded-4 p-3 shadow-sm d-flex flex-column justify-content-between">
                    <div>
                      <div className="bg-black bg-opacity-25 rounded-3 p-3 text-center mb-3 border border-secondary border-opacity-25" style={{ height: '160px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                        {prod.imagen ? (
                          <img src={prod.imagen} alt={prod.nombre} className="img-fluid object-fit-contain" style={{ maxHeight: '130px', width: 'auto', opacity: agotado ? 0.5 : 1 }} />
                        ) : (
                          <i className="fa-solid fa-image fs-1 text-secondary"></i>
                        )}
                      </div>
                      <span className="badge bg-primary bg-opacity-25 text-info mb-2 text-uppercase" style={{ fontSize: '10px' }}>{prod.categoria}</span>
                      <h5 className="fw-bold fs-6 text-white mb-2" style={{ minHeight: '38px' }}>{prod.nombre}</h5>
                      {prod.marca && <p className="text-muted small mb-1">{prod.marca}</p>}
                      <p className="text-primary fw-bold fs-5 mb-0">{formatoPrecio(prod.precio)}</p>
                      {agotado ? (
                        <small className="text-danger fw-bold">Agotado</small>
                      ) : stock <= STOCK_BAJO ? (
                        <small className="text-warning">¡Quedan solo {stock}!</small>
                      ) : null}
                    </div>
                    <div className="mt-3 pt-2 border-top border-secondary border-opacity-50">
                      <button
                        type="button"
                        className="btn btn-outline-primary btn-sm w-100 rounded-pill fw-bold"
                        disabled={agotado}
                        onClick={() => abrirFormularioCarrito(prod)}
                      >
                        <i className="fa-solid fa-cart-plus me-1"></i> {agotado ? 'Agotado' : 'Añadir al carrito'}
                      </button>
                    </div>
                  </div>
                </div>
              );
            })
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

      {/* Modal del formulario para agregar productos al carrito */}
      {modalCarritoAbierto && productoSeleccionado && (
        <div
          className="modal fade show d-block"
          tabIndex="-1"
          role="dialog"
          aria-modal="true"
          style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}
        >
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark text-white border-secondary shadow-lg">
              <div className="modal-header border-secondary">
                <h5 className="modal-title">
                  <i className="fa-solid fa-cart-plus me-2"></i>
                  Agregar producto al carrito
                </h5>
                <button
                  type="button"
                  className="btn-close btn-close-white"
                  aria-label="Cerrar"
                  onClick={() => setModalCarritoAbierto(false)}
                ></button>
              </div>

              <div className="modal-body">
                <div className="d-flex align-items-center gap-3 mb-3">
                  {productoSeleccionado.imagen ? (
                    <img
                      src={productoSeleccionado.imagen}
                      alt={productoSeleccionado.nombre}
                      style={{ width: '90px', height: '90px', objectFit: 'contain' }}
                    />
                  ) : (
                    <div className="d-flex align-items-center justify-content-center bg-secondary bg-opacity-25 rounded" style={{ width: '90px', height: '90px' }}>
                      <i className="fa-solid fa-image fs-2 text-secondary"></i>
                    </div>
                  )}
                  <div>
                    <h6 className="fw-bold mb-1">{productoSeleccionado.nombre}</h6>
                    {productoSeleccionado.marca && (
                      <p className="text-muted small mb-1">{productoSeleccionado.marca}</p>
                    )}
                    <p className="text-primary fw-bold mb-1">{formatoPrecio(productoSeleccionado.precio)}</p>
                    <small className="text-muted">
                      Disponibles: {Number(productoSeleccionado.stock) || 0}
                    </small>
                  </div>
                </div>

                <form onSubmit={agregarAlCarrito}>
                  <div className="mb-3">
                    <label htmlFor="cantidadProducto" className="form-label">
                      Cantidad
                    </label>
                    <input
                      id="cantidadProducto"
                      type="number"
                      className="form-control bg-secondary bg-opacity-25 text-white border-secondary"
                      min="1"
                      max={Number(productoSeleccionado.stock) || 1}
                      value={cantidadCarrito}
                      onChange={(e) => setCantidadCarrito(e.target.value)}
                      required
                    />
                  </div>

                  <div className="d-flex gap-2">
                    <button
                      type="button"
                      className="btn btn-outline-light w-50"
                      onClick={() => setModalCarritoAbierto(false)}
                    >
                      Cancelar
                    </button>
                    <button type="submit" className="btn btn-primary w-50 fw-bold">
                      <i className="fa-solid fa-cart-plus me-2"></i>
                      Agregar al carrito
                    </button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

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