import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../style/global.css/CSS_unificado.css';
import '../style/cliente/pago.css';
import '../style/components/chatbot.css';
import '../style/auth/actualizar_datos.css';
import Footer from './Footer';
import { apiFetch, mensajeError } from '../services/api';

const CLAVE_CARRITO = "tecnocash_cart";
const SESSION_KEY = "tecnocash_session";

export default function FormularioPago() {
  const navigate = useNavigate();
  const [usuarioSesion, setUsuarioSesion] = useState(null);
  const [navNombre, setNavNombre] = useState('');
  const [navAvatar, setNavAvatar] = useState('');
  const [carrito, setCarrito] = useState([]);
  
  const [metodoPago, setMetodoPago] = useState('');
  const [monto, setMonto] = useState('');
  const [mensajeExito, setMensajeExito] = useState(false);
  const [mensajeError, setMensajeError] = useState(false);

  // Estados del modal de actualizar datos
  const [modalAbierto, setModalAbierto] = useState(false);
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    verificarSesion();
    cargarCarrito();
  }, []);

  const verificarSesion = () => {
    const sesion = localStorage.getItem(SESSION_KEY);
    if (sesion) {
      try {
        const usuario = JSON.parse(sesion);
        const nombreUsuario = usuario.nombre || usuario.nombre_completo || usuario.nombres || "Cliente";
        setUsuarioSesion(usuario);
        setNavNombre(nombreUsuario);
        setNavAvatar(nombreUsuario.charAt(0).toUpperCase());
      } catch (e) {
        cerrarSesion();
      }
    } else {
      setUsuarioSesion(null);
    }
  };

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    setUsuarioSesion(null);
    window.location.reload();
  };

  const cargarCarrito = () => {
    try {
      const carritoGuardado = JSON.parse(localStorage.getItem(CLAVE_CARRITO)) || [];
      setCarrito(Array.isArray(carritoGuardado) ? carritoGuardado : []);
    } catch {
      setCarrito([]);
    }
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
    verificarSesion();
    alert("Datos actualizados correctamente");
    setModalAbierto(false);
  };

  const formatearPrecio = (numero) => {
    return "$" + Number(numero).toLocaleString("es-CO");
  };

  // Cálculos de resumen
  const subtotal = carrito.reduce((acc, item) => acc + (Number(item.precio) * Number(item.cantidad)), 0);
  const cantidadTotal = carrito.reduce((acc, item) => acc + Number(item.cantidad), 0);
  const envio = subtotal > 0 ? 15000 : 0;
  const total = subtotal + envio;

  const realizarCompra = async (e) => {
    e.preventDefault();

    if (carrito.length === 0) {
      alert("El carrito está vacío.");
      return;
    }

    const sesion = localStorage.getItem(SESSION_KEY);
    if (!sesion) {
      alert("Debes iniciar sesión para realizar la compra.");
      return;
    }

    if (!metodoPago) {
      alert("Selecciona un método de pago.");
      return;
    }

    try {
      const montoEntregado = Number(monto) || total;

      // El servidor valida el stock, toma los precios de la base de datos, registra la venta
      // y descuenta el inventario todo en una sola operación (si algo falla, no queda nada a medias).
      const responsePost = await apiFetch('/api/ventas', {
        method: 'POST',
        body: JSON.stringify({
          productos: carrito.map((item) => ({
            id: item.id,
            codigo: item.codigo || item.productoCodigo || '',
            nombre: item.nombre,
            cantidad: Number(item.cantidad),
          })),
          metodoPago,
          pagaCon: metodoPago === 'contraentrega' ? montoEntregado : total,
        }),
      });

      if (!responsePost.ok) {
        throw new Error(await mensajeError(responsePost, 'Error al registrar la venta en el servidor'));
      }

      // 5. Limpiar carrito y notificar éxito
      localStorage.removeItem(CLAVE_CARRITO);
      setCarrito([]);
      setMensajeExito(true);

      alert("¡Compra realizada correctamente!\n\nTotal: " + formatearPrecio(total));
      navigate('/catalogo');

    } catch (error) {
      console.error(error);
      setMensajeError(true);
      alert(error.message || 'Error de conexión con el servidor.');
    }
  };

  return (
    <div className="bg-black text-light min-vh-100 d-flex flex-column">
      {/* Navbar */}
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 py-2 sticky-top shadow">
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <Link className="navbar-brand m-0" to="/">
            <img src="../Imagenes/Logo%20Tecno%20Cash.jpeg" height="45" className="rounded-2" alt="Logo" />
          </Link>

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
            <Link to="/carrito" className="text-white fs-5 ms-2">
              <i className="fa-solid fa-cart-shopping"></i>
            </Link>
          </div>
        </div>
      </nav>

      {/* Contenido Principal de Pago */}
      <div className="pago-container flex-grow-1 container my-4">
        <div className="pago-header mb-4">
          <h1><i className="fa-solid fa-credit-card"></i> Realizar Pago</h1>
        </div>

        <div className="pago-card card bg-dark text-white border-secondary p-4 shadow-lg">
          <h2><i className="fa-solid fa-file-invoice"></i> Datos del Pago</h2>

          <div className="resumen-pago my-3">
            <div className="resumen-titulo d-flex align-items-center gap-2 mb-3">
              <i className="fa-solid fa-cart-shopping"></i>
              <h3 className="m-0 fs-5">Resumen del pedido</h3>
            </div>

            <div id="productosPago" className="productos-pago mb-3">
              {carrito.length === 0 ? (
                <div className="carrito-vacio-pago text-center text-muted py-3">
                  <i className="fa-solid fa-cart-shopping fs-2 mb-2"></i>
                  <p>No hay productos en el carrito.</p>
                </div>
              ) : (
                carrito.map((producto, idx) => {
                  const subtotalProd = Number(producto.precio) * Number(producto.cantidad);
                  return (
                    <div className="producto-pago d-flex align-items-center justify-content-between border-bottom border-secondary py-2" key={idx}>
                      <div className="d-flex align-items-center gap-3">
                        <img src={producto.imagen} alt={producto.nombre} style={{ width: '50px', height: '50px', objectFit: 'contain' }} className="rounded bg-white p-1" />
                        <div>
                          <h4 className="fs-6 mb-1">{producto.nombre}</h4>
                          <p className="small text-white mb-0">Cantidad: {producto.cantidad} | P. Unitario: {formatearPrecio(producto.precio)}</p>
                        </div>
                      </div>
                      <div className="producto-pago-precio fw-bold text-primary">
                        {formatearPrecio(subtotalProd)}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            <div className="resumen-linea d-flex justify-content-between py-1">
              <span>Productos:</span>
              <strong>{cantidadTotal} {cantidadTotal === 1 ? "artículo" : "artículos"}</strong>
            </div>

            <div className="resumen-linea d-flex justify-content-between py-1">
              <span>Subtotal:</span>
              <strong>{formatearPrecio(subtotal)}</strong>
            </div>

            <div className="resumen-linea d-flex justify-content-between py-1">
              <span>Envío:</span>
              <strong>{formatearPrecio(envio)}</strong>
            </div>

            <div className="resumen-linea total-pago d-flex justify-content-between py-2 border-top border-secondary mt-2 fs-5">
              <span>Total a pagar:</span>
              <strong className="text-success">{formatearPrecio(total)}</strong>
            </div>
          </div>

          <form onSubmit={realizarCompra}>
            <div className="pago-group mb-3">
              <label className="form-label"><i className="fa-solid fa-credit-card"></i> Método de Pago</label>
              <select 
                className="form-select bg-black text-white border-secondary"
                value={metodoPago} 
                onChange={(e) => setMetodoPago(e.target.value)} 
                required
              >
                <option value="">Selecciona un método</option>
                <option value="contraentrega">Contraentrega (Efectivo)</option>
                <option value="nequi">Nequi</option>
              </select>
            </div>

            {metodoPago === "nequi" && (
              <div className="pago-group bg-black bg-opacity-25 p-3 rounded border border-secondary mb-3">
                <div className="nequi-info">
                  <p className="mb-1 text-white"><i className="fa-solid fa-mobile-screen-button"></i> <strong>Número de Nequi:</strong> 323 603 5070</p>
                  <p className="small text-white">Escanea el código QR desde tu app Nequi para transferir:</p>
                </div>
                <div className="qr-container text-center mt-2 ">
                  <img src="../Imagenes/qr-nequi.png" alt="Código QR Nequi" style={{ maxWidth: '200px' }} className="rounded" />
                </div>
              </div>
            )}

            {metodoPago === "contraentrega" && (
              <div className="pago-group mb-3">
                <label className="form-label"><i className="fa-solid fa-coins"></i> ¿Con cuanto pagas? ($)</label>
                <input 
                  type="number" 
                  className="form-control bg-black text-white border-secondary"
                  value={monto} 
                  onChange={(e) => setMonto(e.target.value)} 
                  placeholder="0.00" 
                  step="0.01" 
                  min="0" 
                  required={metodoPago !== "nequi"} 
                />
              </div>
            )}

            <div className="pago-actions d-flex gap-2 mt-4">
              <button type="submit" className="btn btn-primary fw-bold flex-grow-1 py-2">
                <i className="fa-solid fa-check me-2"></i> Realizar Pago
              </button>
              <Link to="/carrito" className="btn btn-outline-light py-2">
                <i className="fa-solid fa-arrow-left me-1"></i> Volver
              </Link>
            </div>
          </form>

          {mensajeExito && (
            <div className="mensaje-exito alert alert-success mt-3" role="alert">
              <i className="fa-solid fa-circle-check me-2"></i> ¡Pago realizado con éxito!
            </div>
          )}
          {mensajeError && (
            <div className="mensaje-error alert alert-danger mt-3" role="alert">
              <i className="fa-solid fa-circle-exclamation me-2"></i> Error al procesar el pago.
            </div>
          )}
        </div>
      </div>

      <Footer />

      {/* Modal de actualizar datos */}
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