import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import Paginacion from '../../components/Paginacion';
import { usePaginacion } from '../../hooks/usePaginacion';
import { apiFetch } from '../../services/api';
import '../../style/global.css/CSS_unificado.css';
import '../../style/components/chatbot.css';
import '../../style/auth/actualizar_datos.css';
import Footer from '../../components/Footer';

const REFRESCO_MS = 5000;
const CARRITO_KEY = "tecnocash_cart";
const SESSION_KEY = 'tecnocash_session';
const OCULTOS = ['id', 'nombre', 'imagen', 'precio', 'stock', 'marca', 'categoria', 'descripcion'];

const formatoPrecio = (val) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(val) || 0);

function Tarjeta({ p, toast, onVer }) {
  const stock = Number(p.stock) || 0;
  const agotado = stock <= 0;
  return (
    <article className="cl-card" onClick={() => onVer?.(p)} style={onVer ? { cursor: 'pointer' } : undefined}>
      <div className="cl-th">
        {p.imagen ? <img src={p.imagen} alt={p.nombre || 'Producto'} /> : <div className="cl-no-img">Sin imagen</div>}
        {agotado && <span className="cl-tag">Agotado</span>}
      </div>
      <h4>{p.nombre}</h4>
      <div>
        <div className="cl-pr">{formatoPrecio(p.precio)}</div>
        <span className="cl-sm">{agotado ? 'Vuelve pronto' : `${stock} disponibles`}</span>
      </div>
      <button type="button" className="cl-add" disabled={agotado} onClick={(e) => { e.stopPropagation(); toast(p); }}>
        {agotado ? 'No disponible' : 'Agregar al carrito'}
      </button>
    </article>
  );
}

function DetalleProducto({ p, toast, onCerrar }) {
  const stock = Number(p.stock) || 0;
  const agotado = stock <= 0;

  useEffect(() => {
    const esc = (e) => { if (e.key === 'Escape') onCerrar(); };
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar]);

  const extras = Object.entries(p).filter(([k, v]) => !OCULTOS.includes(k) && v !== '' && v != null && typeof v !== 'object');

  return (
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}>
      <section className="cl-panel card bg-dark text-white border-secondary p-4 shadow-lg" onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
        <button onClick={onCerrar} style={{ position: 'absolute', top: 12, right: 16, fontSize: 24, background: 'none', border: 'none', cursor: 'pointer', color: '#fff' }}>×</button>
        {p.imagen && <img src={p.imagen} alt={p.nombre} style={{ width: '100%', maxHeight: 260, objectFit: 'contain', marginBottom: 12 }} />}
        <h2 style={{ margin: '0 0 4px', fontSize: '1.5rem' }}>{p.nombre}</h2>
        <p className="cl-sm text-muted" style={{ margin: '0 0 12px' }}>{[p.marca, p.categoria].filter(Boolean).join(' · ')}</p>
        <div className="cl-pr text-primary fw-bold fs-4" style={{ marginBottom: 8 }}>{formatoPrecio(p.precio)}</div>
        <p className="cl-sm">{agotado ? 'Producto agotado por ahora' : `${stock} unidades disponibles`}</p>
        {p.descripcion && <p style={{ margin: '12px 0' }}>{p.descripcion}</p>}
        {extras.length > 0 && (
          <ul style={{ paddingLeft: 18, margin: '12px 0' }}>
            {extras.map(([k, v]) => (<li key={k}><b style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}:</b> {String(v)}</li>))}
          </ul>
        )}
        <button className="btn btn-primary w-100 fw-bold mt-3" disabled={agotado} onClick={() => { onCerrar(); toast(p); }}>
          {agotado ? 'No disponible' : 'Agregar al carrito'}
        </button>
      </section>
    </div>
  );
}

export default function Catalogo() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [usuarioInfo, setUsuarioInfo] = useState({ nombre: '', avatar: '' });
  const [busqueda, setBusqueda] = useState('');
  const [categoria, setCategoria] = useState('todos');
  const [modalCarrito, setModalCarrito] = useState(false);
  const [prodSeleccionado, setProdSeleccionado] = useState(null);
  const [cantidad, setCantidad] = useState(1);
  const [prodDetalle, setProdDetalle] = useState(null);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [errorCarga, setErrorCarga] = useState('');

  const cargarProductos = async (silencioso = false) => {
    try {
      if (!silencioso) setCargando(true);
      const res = await apiFetch('/api/productos');
      if (!res.ok) throw new Error();
      setProductos(await res.json() || []);
      setErrorCarga('');
    } catch {
      if (!silencioso) setErrorCarga('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?');
    } finally {
      if (!silencioso) setCargando(false);
    }
  };

  const leerSesion = () => {
    const s = localStorage.getItem(SESSION_KEY);
    if (!s) {
      setSesion(null);
      setUsuarioInfo({ nombre: '', avatar: '' });
      return;
    }
    try {
      const u = JSON.parse(s);
      const n = u.nombre || u.nombre_completo || u.nombres || "Cliente";
      setUsuarioInfo({ nombre: n, avatar: n.charAt(0).toUpperCase() });
      setSesion(u);
    } catch {
      localStorage.removeItem(SESSION_KEY);
      setSesion(null);
      setUsuarioInfo({ nombre: '', avatar: '' });
    }
  };

  useEffect(() => {
    leerSesion();
    cargarProductos();
    const interval = setInterval(() => cargarProductos(true), REFRESCO_MS);
    const onVisibility = () => {
      if (document.visibilityState === 'visible') {
        leerSesion();
        cargarProductos(true);
      }
    };
    window.addEventListener('focus', onVisibility);
    document.addEventListener('visibilitychange', onVisibility);
    return () => {
      clearInterval(interval);
      window.removeEventListener('focus', onVisibility);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, []);

  const cerrarSesion = async () => {
    const res = await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      confirmButtonColor: '#4c8dff',
      cancelButtonColor: '#2c3340',
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    });

    if (!res.isConfirmed) return;

    localStorage.removeItem(SESSION_KEY);
    setSesion(null);
    setUsuarioInfo({ nombre: '', avatar: '' });

    await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      title: 'Sesión cerrada',
      text: 'Has salido de tu cuenta correctamente.',
      icon: 'success',
      timer: 1200,
      showConfirmButton: false,
    });

    navigate('/');
  };

  const agregarAlCarrito = (e) => {
    e.preventDefault();
    if (!prodSeleccionado) return;
    const stock = Number(prodSeleccionado.stock) || 0;
    const cant = Number(cantidad);

    if (cant < 1 || cant > stock) return alert(`Cantidad inválida o superior al stock (${stock}).`);

    let carrito = [];
    try { carrito = JSON.parse(localStorage.getItem(CARRITO_KEY) || "[]"); } catch { carrito = []; }

    const itemExistente = carrito.find((i) => String(i.id) === String(prodSeleccionado.id));
    const actual = Number(itemExistente?.cantidad) || 0;

    if (actual + cant > stock) return alert(`Ya tienes ${actual} unidades en el carrito.`);

    if (itemExistente) {
      itemExistente.cantidad = actual + cant;
    } else {
      carrito.push({
        id: prodSeleccionado.id, nombre: prodSeleccionado.nombre, marca: prodSeleccionado.marca || "",
        categoria: prodSeleccionado.categoria || "", precio: Number(prodSeleccionado.precio) || 0,
        imagen: prodSeleccionado.imagen || "", stock, cantidad: cant
      });
    }

    localStorage.setItem(CARRITO_KEY, JSON.stringify(carrito));
    setModalCarrito(false);
    setProdSeleccionado(null);
    setCantidad(1);
    alert("Producto agregado al carrito correctamente.");
  };

  const activos = productos.filter((p) => p.estado !== 'Inactivo');
  const categorias = [...new Set(activos.map((p) => p.categoria).filter(Boolean))];
  const catActiva = categoria === 'todos' || categorias.includes(categoria) ? categoria : 'todos';

  const textoQ = busqueda.trim().toLowerCase();
  const filtrados = activos.filter((p) =>
    (!textoQ || [p.nombre, p.marca, p.codigo].some((c) => String(c ?? '').toLowerCase().includes(textoQ))) &&
    (catActiva === 'todos' || p.categoria === catActiva)
  );

  const pag = usePaginacion(filtrados, { porPaginaInicial: 12, reinicio: [textoQ, catActiva] });

  return (
    <div className="bg-black text-light min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 py-2 sticky-top">
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <Link className="navbar-brand m-0" to="/">
            <img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="45" className="rounded-2" alt="Logo" />
          </Link>
          <div className="search-wrap flex-grow-1 mx-3" style={{ maxWidth: '800px' }}>
            <div className="input-group">
              <span className="input-group-text bg-secondary border-0 text-white"><i className="fa-solid fa-magnifying-glass"></i></span>
              <input
                type="text"
                className="form-control bg-black text-white border-0 shadow-none"
                placeholder="Busca en el catálogo..."
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                autoComplete="off"
              />
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            {!sesion ? (
              <div className="d-flex gap-2">
                <button type="button" className="btn btn-outline-light btn-sm rounded-pill px-3" onClick={() => navigate('/registro')}>
                  <i className="fa-solid fa-user-plus"></i> Registrarse
                </button>
                <button type="button" className="btn btn-primary btn-sm rounded-pill px-3" onClick={() => navigate('/inicio_sesion')}>
                  <i className="fa-solid fa-user-check"></i> Entrar
                </button>
              </div>
            ) : (
              <div className="d-flex align-items-center gap-2">
                <div className="user-chip d-flex align-items-center gap-2 bg-secondary bg-opacity-25 px-2 py-1 rounded-pill">
                  <div className="avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 28, height: 28, fontSize: '12px' }}>
                    {usuarioInfo.avatar}
                  </div>
                  <div className="welcome-text d-none d-sm-flex flex-column lh-1">
                    <span className="text-muted small" style={{ fontSize: '10px' }}>Bienvenido/a</span>
                    <span className="fw-bold text-white small" style={{ fontSize: '12px' }}>{usuarioInfo.nombre}</span>
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-sm btn-outline-light rounded-circle"
                  onClick={() => navigate('/pedidos_cliente')}
                  title="Mis pedidos"
                >
                  <i className="fa-solid fa-box-open"></i>
                </button>
                <button
                  type="button"
                  className="btn btn-sm btn-danger rounded-pill px-2"
                  onClick={cerrarSesion}
                  title="Cerrar sesión"
                >
                  <i className="fa-solid fa-right-from-bracket"></i> Cerrar sesión
                </button>
              </div>
            )}
            <Link to="/carrito" className="text-white fs-5 ms-2"><i className="fa-solid fa-cart-shopping"></i></Link>
          </div>
        </div>
      </nav>

      <div className="container py-5 flex-grow-1">
        <div className="row mb-4 align-items-center">
          <div className="col-12 col-md-6">
            <h1 className="fw-bold text-white display-6 mb-1">Catálogo de Productos</h1>
            <p className="text-white m-0">Explora nuestra selección exclusiva de tecnología y audio</p>
          </div>
          <div className="col-12 col-md-6 text-md-end mt-3 mt-md-0">
            <div className="btn-group flex-wrap" role="group">
              <button type="button" className={`btn btn-sm ${catActiva === 'todos' ? 'btn-primary' : 'btn-outline-secondary text-white'}`} onClick={() => setCategoria('todos')}>Todos</button>
              {categorias.map((cat) => (
                <button key={cat} type="button" className={`btn btn-sm ${catActiva === cat ? 'btn-primary' : 'btn-outline-secondary text-white'}`} onClick={() => setCategoria(cat)}>{cat}</button>
              ))}
            </div>
          </div>
        </div>

        <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
          {cargando ? <div className="col-12 text-center py-5 text-muted">Cargando productos...</div> :
           errorCarga ? <div className="col-12 text-center py-5" style={{ color: '#ff5f5f' }}><i className="fa-solid fa-triangle-exclamation fs-1 mb-3"></i><p>{errorCarga}</p></div> :
           filtrados.length === 0 ? <div className="col-12 text-center py-5 text-white"><i className="fa-solid fa-box-open fs-1 mb-3"></i><p>No se encontraron productos.</p></div> :
           pag.itemsPagina.map((prod) => (
             <div className="col" key={prod.id}>
               <Tarjeta p={prod} toast={(p) => { setProdSeleccionado(p); setCantidad(1); setModalCarrito(true); }} onVer={setProdDetalle} />
             </div>
           ))}
        </div>
        <Paginacion {...pag.propsPaginacion} opciones={[8, 12, 24, 48]} etiqueta="Productos" />
      </div>

      <Footer />

      {modalCarrito && prodSeleccionado && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark text-white border-secondary shadow-lg">
              <div className="modal-header border-secondary">
                <h5 className="modal-title"><i className="fa-solid fa-cart-plus me-2"></i> Agregar producto al carrito</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setModalCarrito(false)}></button>
              </div>
              <div className="modal-body">
                <div className="d-flex align-items-center gap-3 mb-3">
                  {prodSeleccionado.imagen ? <img src={prodSeleccionado.imagen} alt={prodSeleccionado.nombre} style={{ width: '90px', height: '90px', objectFit: 'contain' }} /> : <div className="bg-secondary bg-opacity-25 rounded d-flex align-items-center justify-content-center" style={{ width: '90px', height: '90px' }}><i className="fa-solid fa-image fs-2 text-secondary"></i></div>}
                  <div>
                    <h6 className="fw-bold mb-1">{prodSeleccionado.nombre}</h6>
                    {prodSeleccionado.marca && <p className="text-muted small mb-1">{prodSeleccionado.marca}</p>}
                    <p className="text-primary fw-bold mb-1">{formatoPrecio(prodSeleccionado.precio)}</p>
                    <small className="text-muted">Disponibles: {Number(prodSeleccionado.stock) || 0}</small>
                  </div>
                </div>
                <form onSubmit={agregarAlCarrito}>
                  <div className="mb-3">
                    <label className="form-label">Cantidad</label>
                    <input type="number" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" min="1" max={Number(prodSeleccionado.stock) || 1} value={cantidad} onChange={(e) => setCantidad(e.target.value)} required />
                  </div>
                  <div className="d-flex gap-2">
                    <button type="button" className="btn btn-outline-light w-50" onClick={() => setModalCarrito(false)}>Cancelar</button>
                    <button type="submit" className="btn btn-primary w-50 fw-bold"><i className="fa-solid fa-cart-plus me-2"></i> Agregar</button>
                  </div>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}

      {prodDetalle && <DetalleProducto p={prodDetalle} toast={(p) => { setProdSeleccionado(p); setCantidad(1); setModalCarrito(true); }} onCerrar={() => setProdDetalle(null)} />}
    </div>
  );
}