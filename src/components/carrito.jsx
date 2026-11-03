import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/carrito.css';
import '../CSS/chatbot.css';
import '../CSS/actualizar_datos.css';

export default function Carrito() {
  const [usuarioSesion, setUsuarioSesion] = useState(null);
  const [navNombre, setNavNombre] = useState('');
  const [navAvatar, setNavAvatar] = useState('');
  const [carrito, setCarrito] = useState([]);

  const SESSION_KEY = 'tecnocash_session';

  // Obtener la clave única del carrito según el usuario autenticado o invitado por q esto diego lo pidio tambien pss
  const obtenerClaveCarrito = (sesionData) => {
    if (sesionData) {
      try {
        const usuario = JSON.parse(sesionData);
        const identificador = 
          usuario.documento ||
          usuario.id ||
          usuario.correo ||
          usuario.email ||
          'usuario';
        return `carrito_${identificador}`;
      } catch (e) {
        console.error("Error leyendo la sesión:", e);
      }
    }
    return "carrito_invitado";
  };

  // Cargar sesión y carrito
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
        cerrarSesion();
      }
    }

    // Cargar carrito del localStorage
    const claveCarrito = obtenerClaveCarrito(sesion);
    const carritoGuardado = JSON.parse(localStorage.getItem(claveCarrito)) || [];
    setCarrito(carritoGuardado);
  }, []);

  // Guardar cambios en el localStorage cada vez que el carrito se actualice
  const actualizarYGuardarCarrito = (nuevoCarrito) => {
    setCarrito(nuevoCarrito);
    const sesion = localStorage.getItem(SESSION_KEY);
    const claveCarrito = obtenerClaveCarrito(sesion);
    localStorage.setItem(claveCarrito, JSON.stringify(nuevoCarrito));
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

  const formatearPrecio = (numero) => {
    return "$" + Number(numero).toLocaleString("es-CO");
  };

  // Cálculos de subtotal, envío y total
  const subtotal = carrito.reduce((acc, item) => acc + (item.precio * item.cantidad), 0);
  const envio = subtotal > 0 ? 15000 : 0;
  const total = subtotal + envio;
  const totalCantidad = carrito.reduce((acc, item) => acc + item.cantidad, 0);

  const procederAlPago = () => {
    if (carrito.length === 0) {
      alert("⚠️ Tu carrito está vacío. Agrega productos antes de proceder al pago.");
      return;
    }
    window.location.href = "../Paginas/formulario_pago.html";
  };

  // Listado de productos recomendados para evitar repetir código en HTML todo es por diego waaaaaaaaaaaaaaaaaaaaaaaa
  const recomendacionesData = [
    {
      nombre: 'Airpods pro 2 con pantalla',
      precio: 79000,
      imagen: '../Imagenes/producto 4.jfif',
      categoria: 'Audífonos'
    },
    {
      nombre: 'smartWatch serie 10',
      precio: 95000,
      imagen: '../Imagenes/producto 7.jpg',
      categoria: 'Smartwatch'
    },
    {
      nombre: 'Earbuds True Wireless',
      precio: 220000,
      imagen: '../Imagenes/producto 9.webp',
      categoria: 'Earbuds'
    },
    {
      nombre: 'Cargador Inalámbrico 15W',
      precio: 55000,
      imagen: '../Imagenes/producto 12.webp',
      categoria: 'Cargador inalámbrico'
    }
  ];

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/">
            <img src="../Imagenes/Logo Tecno Cash.jpeg" alt="Logo" />
          </Link>
        </div>
        <div className="nav-icons">
          {/* Iconos para usuarios no autenticados */}
          {!usuarioSesion && (
            <div id="auth-icons">
              <span><Link to="/registro" title="Registrarse"><i className="fa-solid fa-user-plus"></i></Link></span>
              <span><Link to="/inicio_sesion" title="Iniciar sesión"><i className="fa-solid fa-user-check"></i></Link></span>
            </div>
          )}

          {/* Bloque de datos del usuario autenticado por q zi */}
          {usuarioSesion && (
            <div id="session-block" style={{ display: 'flex' }}>
              <div className="user-chip">
                <div className="avatar" id="nav-avatar">{navAvatar}</div>
                <div className="welcome-text">
                  <span>Bienvenido/a</span>
                  <span id="nav-nombre">{navNombre}</span>
                </div>
              </div>
              <button className="btn-editar-perfil" id="btn-cambiar-datos" title="Actualizar datos">
                <i className="fa-solid fa-user-pen"></i>
              </button>
              <button className="btn-editar-perfil" onClick={() => window.location.href='../Paginas/pedidos_cliente.html'} title="Mis pedidos">
                <i className="fa-solid fa-box-open"></i>
              </button>
              <button className="btn-logout" onClick={cerrarSesion}>
                <i className="fa-solid fa-right-from-bracket"></i> Cerrar sesión
              </button>
            </div>
          )}

          <span className="cart-badge">
            <i className="fa-solid fa-cart-shopping"></i>
            <span className="cart-count" id="cartCount">{totalCantidad}</span>
          </span>
        </div>
      </nav>

      <div className="page-body">
        <div className="carrito-container">
          <div className="carrito-header">
            <Link to="/catalogo" className="btn-volver">
              <i className="fa-solid fa-arrow-left"></i> Seguir comprando
            </Link>
            <h1><i className="fa-solid fa-cart-shopping"></i> Mi Carrito</h1>
          </div>

          <div className="carrito-grid">
            <div className="carrito-items" id="carritoItems">
              <br />
              {carrito.length === 0 ? (
                <div className="carrito-vacio">
                  <i className="fa-solid fa-cart-shopping"></i>
                  <br />
                  <h2>Tu carrito está vacío</h2> 
                  <br /><br /> 
                  <p>Agrega productos desde nuestro catálogo.</p>
                  <br />
                </div>
              ) : (
                carrito.map((producto, index) => (
                  <div className="carrito-item" key={index}>
                    <div className="item-img">
                      <img src={producto.imagen} alt={producto.nombre} />
                    </div>

                    <div className="item-info">
                      <h3>{producto.nombre}</h3>
                      <p className="item-cat">{producto.categoria || ""}</p>

                      <div className="item-actions">
                        <div className="qty-control">
                          <button className="qty-minus" onClick={() => cambiarCantidadCarrito(index, -1)}>-</button>
                          <span className="qty-num">{producto.cantidad}</span>
                          <button className="qty-plus" onClick={() => cambiarCantidadCarrito(index, 1)}>+</button>
                        </div>

                        <button className="btn-remove" onClick={() => eliminarProducto(index)}>
                          <i className="fa-solid fa-trash"></i> Eliminar
                        </button>
                      </div>
                    </div>

                    <div className="item-price">
                      <span className="price">{formatearPrecio(producto.precio * producto.cantidad)}</span>
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="carrito-resumen">
              <h2>Resumen del pedido</h2>
              <div className="resumen-line">
                <span>Subtotal</span>
                <span id="subtotal">{formatearPrecio(subtotal)}</span>
              </div>

              <div className="resumen-line">
                <span>Envío</span>
                <span id="envio">{formatearPrecio(envio)}</span>
              </div>

              <div className="resumen-line total">
                <span>Total</span>
                <span id="total">{formatearPrecio(total)}</span>
              </div>

              <button className="btn-comprar" onClick={procederAlPago}>Proceder al pago</button>
            </div>
          </div>

          <div className="recomendaciones">
            <h2>Quizás también te interese</h2>
            <div className="recomendaciones-grid">
              {recomendacionesData.map((rec, idx) => (
                <div className="rec-card" key={idx}>
                  <img src={rec.imagen} alt={rec.nombre} />
                  <h4>{rec.nombre}</h4>
                  <p>{formatearPrecio(rec.precio)}</p>
                  <button 
                    className="btn-agregar" 
                    onClick={() => agregarRecomendado(rec.nombre, rec.precio, rec.imagen, rec.categoria)}
                  >
                    <i className="fa-solid fa-cart-plus"></i> Agregar
                  </button>
                </div>
              ))}
            </div>
          </div>
        </div>

        <footer>
          <div className="footer-col social-col">
            <h4>Síguenos</h4>
            <div className="social-grid">
              <div className="social-btn">
                <a href="https://whatsapp.com/channel/0029VbBy3LC9Gv7LvocQv733" target="_blank" rel="noreferrer">
                  <img src="../Imagenes/whatsapp.webp" alt="WhatsApp" />
                  <span>WhatsApp</span>
                </a>
              </div>
              <div className="social-btn">
                <a href="https://www.instagram.com/somoslunek?igsh=MThkZHc1dTk4c3Zkbg==" target="_blank" rel="noreferrer">
                  <img src="../Imagenes/instagram.avif" alt="Instagram" />
                  <span>Instagram</span>
                </a>
              </div>
              <div className="social-btn">
                <a href="https://www.tiktok.com/@somoslunek?_r=1&_t=ZS-977hxJdzymQ" target="_blank" rel="noreferrer">
                  <img src="../Imagenes/tiktok.jpg" alt="TikTok" />
                  <span>TikTok</span>
                </a>
              </div>
            </div>
          </div>
          <div className="footer-col">
            <i className="fa-solid fa-location-dot icon"></i>
            <p className="title-footer">Ubicación</p>
            <iframe 
              src="https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469" 
              width="400" 
              height="350" 
              style={{ border: 0 }} 
              allowFullScreen="" 
              loading="lazy"
              title="Ubicación Tecno Cash"
            ></iframe>
            <h4>Tienda en físico</h4>
          </div>
          
          <div className="footer-col">
            <div className="pdf-label">Políticas de privacidad</div>
            <button className="btn-pdf">Exportar PDF</button>
            <div className="pdf-label">Términos y condiciones</div>
            <button className="btn-pdf">Exportar PDF</button>
            <div className="pdf-label">Queja y comentario</div>
            <a href="../Paginas/comentarios.html"><button className="btn-pdf">Deja Tu Queja y Comentario</button></a>
          </div>
        </footer>

        <div className="copyright">Derechos de autor: Tecno Cash</div>
      </div>
    </>
  );
}