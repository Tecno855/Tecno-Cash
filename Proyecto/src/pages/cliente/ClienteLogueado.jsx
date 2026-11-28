import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/cliente/portal_cliente.css';
import { API_DB, apiFetch } from '../../services/api';
import Footer from '../../components/Footer';

const money = (value) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', maximumFractionDigits: 0,
}).format(Number(value) || 0);

const NAV = [
  { id: 'inicio', label: 'Inicio', icon: 'fa-house', kind: 'section' },
  { id: 'catalogo', label: 'Catálogo', icon: 'fa-border-all', kind: 'route', to: '/catalogo' },
  { id: 'carrito', label: 'Carrito', icon: 'fa-cart-shopping', kind: 'route', to: '/carrito' },
  { id: 'pedidos', label: 'Mis pedidos', icon: 'fa-box-open', kind: 'legacy', to: './Paginas/pedidos_cliente.html' },
  { id: 'comentarios', label: 'Comentarios', icon: 'fa-message', kind: 'section' },
  { id: 'chatbot', label: 'Ayuda y soporte', icon: 'fa-headset', kind: 'section' },
];

export default function ClienteLogueado({ sesion, onCerrarSesion }) {
  const navigate = useNavigate();
  const [menuAbierto, setMenuAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [productos, setProductos] = useState([]);
  const [comentarios, setComentarios] = useState([]);
  const [busqueda, setBusqueda] = useState('');

  const nombre = sesion?.nombre || sesion?.nombre_completo || sesion?.nombres || 'Cliente';
  const correo = sesion?.correo || sesion?.email || 'Tu cuenta Tecno Cash';
  const iniciales = nombre.trim().split(/\s+/).slice(0, 2).map((parte) => parte[0]).join('').toUpperCase();

  useEffect(() => {
    let activo = true;
    const cargarDatos = async () => {
      try {
        const [productosRes, comentariosRes] = await Promise.all([
          apiFetch('/api/productos'),
          fetch(`${API_DB}/api/comentarios`),
        ]);
        if (productosRes.ok) {
          const data = await productosRes.json();
          if (activo) setProductos(Array.isArray(data) ? data : []);
        }
        if (comentariosRes.ok) {
          const data = await comentariosRes.json();
          if (activo) setComentarios(Array.isArray(data) ? data.slice(-2).reverse() : []);
        }
      } catch (error) {
        console.warn('No fue posible cargar el resumen del cliente:', error);
      }
    };
    cargarDatos();
    return () => { activo = false; };
  }, []);

  const productosActivos = useMemo(
    () => productos.filter((p) => !['inactivo', 'desactivado'].includes(String(p.estado || 'activo').toLowerCase())),
    [productos],
  );
  const productosFiltrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productosActivos.filter((p) => !q || [p.nombre, p.marca, p.categoria].some((v) => String(v || '').toLowerCase().includes(q)));
  }, [productosActivos, busqueda]);
  const carrito = useMemo(() => {
    try {
      const data = JSON.parse(localStorage.getItem('tecnocash_cart') || '[]');
      return Array.isArray(data) ? data : [];
    } catch {
      return [];
    }
  }, []);
  const unidadesCarrito = carrito.reduce((sum, item) => sum + (Number(item.cantidad) || 0), 0);

  const cerrarSesion = async () => {
    setPerfilAbierto(false);
    setMenuAbierto(false);

    const res = await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      confirmButtonColor: '#4c8dff',
      cancelButtonColor: '#2c3340',
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual en Tecno Cash.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    });

    if (!res.isConfirmed) return;

    localStorage.removeItem('tecnocash_session');

    await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      title: 'Sesión cerrada',
      text: 'Has salido de tu cuenta correctamente.',
      icon: 'success',
      timer: 1200,
      showConfirmButton: false,
    });

    if (typeof onCerrarSesion === 'function') {
      onCerrarSesion();
    } else {
      navigate('/', { replace: true });
      window.location.reload();
    }
  };

  const navegar = (item) => {
    setMenuAbierto(false);
    if (item.kind === 'route') navigate(item.to);
    else if (item.kind === 'legacy') window.location.assign(item.to);
    else {
      document.getElementById(`cliente-${item.id}`)?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  };

  return (
    <div className={`tc-client-portal ${menuAbierto ? 'tc-client-portal--menu-open' : ''}`}>
      <aside className="tc-client-sidebar">
        <div className="tc-client-brand-row">
          <Link to="/" className="tc-client-brand">
            <span className="tc-client-brand-mark">TC</span>
            <span><strong>Tecno Cash</strong><small>Tu espacio de compra</small></span>
          </Link>
          <button className="tc-client-icon-btn tc-client-mobile-close" type="button" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú">
            <i className="fa-solid fa-xmark" />
          </button>
        </div>

        <div className="tc-client-account">
          <span className="tc-client-avatar">{iniciales || 'C'}</span>
          <span className="tc-client-account-copy"><strong>{nombre}</strong><small>Cliente Tecno Cash</small></span>
        </div>

        <p className="tc-client-nav-caption">MI ESPACIO</p>
        <nav className="tc-client-nav" aria-label="Navegación del cliente">
          {NAV.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`tc-client-nav-link ${item.id === 'inicio' ? 'is-active' : ''}`}
              onClick={() => navegar(item)}
            >
              <i className={`fa-solid ${item.icon}`} />
              <span>{item.label}</span>
              {item.id === 'carrito' && unidadesCarrito > 0 && <b className="tc-client-nav-badge">{unidadesCarrito}</b>}
            </button>
          ))}
        </nav>

        <div className="tc-client-sidebar-bottom">
          <div className="tc-client-help-card">
            <span className="tc-client-help-icon"><i className="fa-solid fa-headset" /></span>
            <strong>¿Necesitas ayuda?</strong>
            <small>Estamos aquí para acompañarte.</small>
            <button type="button" onClick={() => navegar(NAV.find((item) => item.id === 'chatbot'))}>Ver opciones <i className="fa-solid fa-arrow-right" /></button>
          </div>
          <button type="button" className="tc-client-logout" onClick={cerrarSesion}>
            <i className="fa-solid fa-right-from-bracket" /> Cerrar sesión
          </button>
        </div>
      </aside>

      <button type="button" className="tc-client-overlay" onClick={() => setMenuAbierto(false)} aria-label="Cerrar menú" />

      <main className="tc-client-main">
        <header className="tc-client-topbar">
          <div className="tc-client-topbar-left">
            <button type="button" className="tc-client-icon-btn tc-client-menu-toggle" onClick={() => setMenuAbierto(true)} aria-label="Abrir menú">
              <i className="fa-solid fa-bars" />
            </button>
            <div><span className="tc-client-eyebrow">ÁREA DE CLIENTES</span><strong>Mi cuenta</strong></div>
          </div>
          <div className="tc-client-topbar-actions">
            <Link to="/carrito" className="tc-client-cart-link" aria-label="Abrir carrito">
              <i className="fa-solid fa-cart-shopping" /><span>Carrito</span>
              {unidadesCarrito > 0 && <b>{unidadesCarrito}</b>}
            </Link>
            <div className="tc-client-profile-wrap">
              <button type="button" className="tc-client-profile-button" onClick={() => setPerfilAbierto((open) => !open)} aria-expanded={perfilAbierto}>
                <span className="tc-client-avatar tc-client-avatar--small">{iniciales || 'C'}</span>
                <span className="tc-client-profile-copy"><strong>{nombre}</strong><small>{correo}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-client-profile-menu">
                  <button type="button" onClick={() => { setPerfilAbierto(false); navigate('/catalogo'); }}>
                    <i className="fa-solid fa-user-pen" /> Administrar mis datos
                  </button>
                  <button type="button" onClick={cerrarSesion}>
                    <i className="fa-solid fa-right-from-bracket" /> Cerrar sesión
                  </button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-client-content" id="cliente-inicio">
          <section className="tc-client-welcome">
            <div>
              <span className="tc-client-kicker"><i className="fa-solid fa-sparkles" /> BIENVENIDO DE NUEVO</span>
              <h1>¡Hola, {nombre.split(' ')[0]}!</h1>
              <p>Qué bueno tenerte aquí. Explora lo último en tecnología y encuentra algo que te encante.</p>
              <Link to="/catalogo" className="tc-client-primary-btn">Explorar catálogo <i className="fa-solid fa-arrow-right" /></Link>
            </div>
            <div className="tc-client-welcome-art" aria-hidden="true">
              <span className="tc-client-orbit tc-client-orbit-one" />
              <span className="tc-client-orbit tc-client-orbit-two" />
              <i className="fa-solid fa-laptop" />
              <i className="fa-solid fa-headphones" />
              <i className="fa-solid fa-mobile-screen-button" />
            </div>
          </section>

          <section className="tc-client-quick-stats" aria-label="Resumen de cuenta">
            <article className="tc-client-stat-card"><span className="tc-client-stat-icon"><i className="fa-solid fa-box-open" /></span><div><small>Productos en tienda</small><strong>{productosActivos.length}</strong><span>Disponibles en catálogo</span></div></article>
            <article className="tc-client-stat-card"><span className="tc-client-stat-icon"><i className="fa-solid fa-cart-shopping" /></span><div><small>En tu carrito</small><strong>{unidadesCarrito}</strong><span>Unidades agregadas</span></div></article>
            <article className="tc-client-stat-card"><span className="tc-client-stat-icon"><i className="fa-solid fa-user-check" /></span><div><small>Tu cuenta</small><strong>Activa</strong><span>Sesión iniciada</span></div></article>
          </section>

          <section className="tc-client-section" id="cliente-catalogo">
            <div className="tc-client-section-heading">
              <div><span className="tc-client-kicker">DESCUBRE</span><h2>Catálogo destacado</h2><p>Encuentra productos para acompañar tu día.</p></div>
              <Link to="/catalogo" className="tc-client-text-link">Ver todo el catálogo <i className="fa-solid fa-arrow-right" /></Link>
            </div>
            <div className="tc-client-search">
              <i className="fa-solid fa-magnifying-glass" />
              <input type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar por producto, marca o categoría..." aria-label="Buscar productos destacados" />
            </div>
            {productosFiltrados.length ? (
              <div className="tc-client-products">
                {productosFiltrados.slice(0, 4).map((producto) => {
                  const stock = Number(producto.stock) || 0;
                  return (
                    <article className="tc-client-product-card" key={producto.id}>
                      <div className="tc-client-product-image">
                        {producto.imagen ? <img src={producto.imagen} alt={producto.nombre} loading="lazy" /> : <i className="fa-solid fa-image" />}
                        {stock <= 0 && <span className="tc-client-product-tag">Agotado</span>}
                      </div>
                      <div className="tc-client-product-info">
                        <small>{producto.categoria || 'Tecnología'}</small>
                        <h3>{producto.nombre}</h3>
                        {producto.marca && <span>{producto.marca}</span>}
                        <strong>{money(producto.precio)}</strong>
                      </div>
                      <Link to="/catalogo" className="tc-client-product-action">Ver producto <i className="fa-solid fa-arrow-right" /></Link>
                    </article>
                  );
                })}
              </div>
            ) : (
              <div className="tc-client-empty">{productos.length ? 'No encontramos productos con esa búsqueda.' : 'Los productos aparecerán aquí cuando el catálogo esté disponible.'}</div>
            )}
          </section>

          <section className="tc-client-lower-grid">
            <article className="tc-client-feature-panel" id="cliente-pedidos">
              <span className="tc-client-panel-icon"><i className="fa-solid fa-truck-fast" /></span>
              <span className="tc-client-kicker">TUS COMPRAS</span>
              <h2>¿Listo para tu próximo pedido?</h2>
              <p>Consulta el estado de tus compras y mantente al tanto de tus entregas.</p>
              <a href="./Paginas/pedidos_cliente.html" className="tc-client-secondary-btn">Consultar mis pedidos <i className="fa-solid fa-arrow-right" /></a>
            </article>
            <article className="tc-client-comments-panel" id="cliente-comentarios">
              <div className="tc-client-section-heading compact"><div><span className="tc-client-kicker">TE ESCUCHAMOS</span><h2>Comentarios recientes</h2></div><a href="./Paginas/comentarios.html" className="tc-client-text-link">Ver más</a></div>
              {comentarios.length ? comentarios.map((comentario, index) => (
                <div className="tc-client-comment" key={comentario.id || index}>
                  <span className="tc-client-comment-avatar">{String(comentario.nombre || comentario.usuario || 'T').charAt(0).toUpperCase()}</span>
                  <div><strong>{comentario.nombre || comentario.usuario || 'Cliente Tecno Cash'}</strong><p>{comentario.comentario || comentario.mensaje || comentario.descripcion || 'Gracias por compartir tu opinión.'}</p></div>
                </div>
              )) : <p className="tc-client-muted">Tus opiniones nos ayudan a mejorar. Comparte tus comentarios con nuestro equipo.</p>}
              <a href="./Paginas/comentarios.html" className="tc-client-secondary-btn">Dejar un comentario <i className="fa-solid fa-arrow-right" /></a>
            </article>
          </section>

          <section className="tc-client-support-strip" id="cliente-chatbot">
            <span className="tc-client-support-icon"><i className="fa-solid fa-comments" /></span>
            <div><strong>¿Tienes alguna pregunta?</strong><p>Consulta disponibilidad, envíos y otros detalles de tu compra.</p></div>
            <Link to="/catalogo" className="tc-client-text-link">Ir a la tienda <i className="fa-solid fa-arrow-right" /></Link>
          </section>

          <Footer />
        </div>
      </main>
    </div>
  );
}