import { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Paginacion from '../../components/Paginacion';
import { usePaginacion } from '../../hooks/usePaginacion';
import { apiFetch } from '../../services/api';
import { cargarMiPerfil, guardarMiPerfil, perfilAFormulario } from '../../services/perfil';
import '../../style/global.css/CSS_unificado.css';
import '../../style/cliente/carrito.css';
import '../../style/components/chatbot.css';
import '../../style/auth/actualizar_datos.css';
import Footer from '../../components/Footer';

const CARRITO_KEY = 'tecnocash_cart';
const SESSION_KEY = 'tecnocash_session';

const formatoPesos = (val) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(val) || 0);

const resolverImagen = (ruta) => {
  if (!ruta) return '';
  const limpia = String(ruta).trim();
  return limpia.match(/^(http:\/\/|https:\/\/|data:image\/|\/)/) ? limpia : `/${limpia.replace(/^(\.\.\/)+/, '')}`;
};

export default function Carrito() {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(null);
  const [carrito, setCarrito] = useState([]);
  const [recomendaciones, setRecomendaciones] = useState([]);
  const [cargandoRec, setCargandoRec] = useState(true);
  const [modalAbierto, setModalAbierto] = useState(false);
  const [formDatos, setFormDatos] = useState({ nombre: '', apellido: '', correo: '', telefono: '', direccion: '', password: '', confirmPassword: '' });

  const pagCarrito = usePaginacion(carrito, { porPaginaInicial: 5 });

  useEffect(() => {
    const sesion = localStorage.getItem(SESSION_KEY);
    if (sesion) {
      try { setUsuario(JSON.parse(sesion)); } catch (e) { console.error(e); }
    }
    setCarrito(JSON.parse(localStorage.getItem(CARRITO_KEY)) || []);
    
    apiFetch('/api/productos')
      .then((r) => r.ok ? r.json() : [])
      .then((data) => setRecomendaciones(Array.isArray(data) ? data.filter(p => p.estado !== 'Inactivo').slice(0, 4) : []))
      .catch(() => setRecomendaciones([]))
      .finally(() => setCargandoRec(false));
  }, []);

  const actualizarCarrito = (nuevo) => {
    setCarrito(nuevo);
    localStorage.setItem(CARRITO_KEY, JSON.stringify(nuevo));
  };

  const modificarCantidad = (idx, delta) => {
    const copia = [...carrito];
    const item = copia[idx];
    if (!item) return;
    const nuevaCant = Number(item.cantidad || 0) + delta;
    const stock = Number(item.stock) || 0;

    if (nuevaCant <= 0) copia.splice(idx, 1);
    else if (stock > 0 && nuevaCant > stock) return alert(`Solo hay ${stock} unidades disponibles.`);
    else copia[idx] = { ...item, cantidad: nuevaCant };

    actualizarCarrito(copia);
  };

  const agregarRecomendado = (prod) => {
    const stock = Number(prod.stock) || 0;
    if (stock <= 0) return alert("Producto agotado.");

    const copia = [...carrito];
    const idx = copia.findIndex((i) => (prod.id != null ? String(i.id) === String(prod.id) : i.nombre === prod.nombre));

    if (idx !== -1) {
      if (copia[idx].cantidad + 1 > stock) return alert(`Límite de stock alcanzado (${stock}).`);
      copia[idx].cantidad += 1;
    } else {
      copia.push({
        id: prod.id, nombre: prod.nombre, descripcion: prod.descripcion || '',
        marca: prod.marca || '', categoria: prod.categoria || 'General',
        precio: Number(prod.precio) || 0, imagen: resolverImagen(prod.imagen), stock, cantidad: 1
      });
    }
    actualizarCarrito(copia);
  };

  // Los datos salen de MySQL (la sesión solo guarda lo básico) y se guardan allí
  const abrirModalDatos = async () => {
    const perfil = await cargarMiPerfil();
    setFormDatos({
      ...perfilAFormulario(perfil || { nombres: usuario?.nombre_completo, correo: usuario?.correo }),
      password: '',
      confirmPassword: '',
    });
    setModalAbierto(true);
  };

  const guardarDatos = async (e) => {
    e.preventDefault();
    if (formDatos.password && formDatos.password !== formDatos.confirmPassword) return alert("Las contraseñas no coinciden");

    const r = await guardarMiPerfil(formDatos);
    if (!r.ok) return alert(r.error);
    setUsuario(r.sesion);
    alert("Datos actualizados correctamente");
    setModalAbierto(false);
  };

  const nombreUsuario = usuario?.nombre || usuario?.nombre_completo || usuario?.nombres || "Cliente";
  const subtotal = carrito.reduce((acc, i) => acc + (Number(i.precio) * Number(i.cantidad)), 0);
  const envio = subtotal > 0 ? 15000 : 0;
  const totalCantidad = carrito.reduce((acc, i) => acc + Number(i.cantidad), 0);
  const recsFiltradas = recomendaciones.filter((rec) => !carrito.some((i) => String(i.id) === String(rec.id))).slice(0, 4);

  return (
    <div className="bg-black text-light min-vh-100 d-flex flex-column">
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 py-2 sticky-top shadow">
        <div className="container-fluid d-flex justify-content-between align-items-center">
          <Link className="navbar-brand m-0" to="/"><img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="45" className="rounded-2" alt="Logo" /></Link>
          <div className="search-wrap flex-grow-1 mx-3" style={{ maxWidth: '800px' }}>
            <div className="input-group">
              <span className="input-group-text bg-secondary border-0 text-white"><i className="fa-solid fa-magnifying-glass"></i></span>
              <input type="text" className="form-control bg-black text-white border-0 shadow-none" placeholder="Busca en el carrito..." readOnly />
            </div>
          </div>
          <div className="d-flex align-items-center gap-2">
            {!usuario ? (
              <div className="d-flex gap-2">
                <button className="btn btn-outline-light btn-sm rounded-pill px-3" onClick={() => navigate('/registro')}><i className="fa-solid fa-user-plus"></i> Registrarse</button>
                <button className="btn btn-primary btn-sm rounded-pill px-3" onClick={() => navigate('/inicio_sesion')}><i className="fa-solid fa-user-check"></i> Entrar</button>
              </div>
            ) : (
              <div className="d-flex align-items-center gap-2">
                <div className="user-chip d-flex align-items-center gap-2 bg-secondary bg-opacity-25 px-2 py-1 rounded-pill">
                  <div className="avatar bg-primary text-white rounded-circle d-flex align-items-center justify-content-center" style={{ width: 28, height: 28, fontSize: '12px' }}>{nombreUsuario.charAt(0).toUpperCase()}</div>
                  <div className="welcome-text d-none d-sm-flex flex-column lh-1">
                    <span className="text-muted small" style={{ fontSize: '10px' }}>Bienvenido/a</span>
                    <span className="fw-bold text-white small" style={{ fontSize: '12px' }}>{nombreUsuario}</span>
                  </div>
                </div>
                <button className="btn btn-sm btn-outline-info rounded-circle" onClick={abrirModalDatos} title="Actualizar datos"><i className="fa-solid fa-user-pen"></i></button>
                <button className="btn btn-sm btn-outline-light rounded-circle" onClick={() => navigate('/pedidos')} title="Mis pedidos"><i className="fa-solid fa-box-open"></i></button>
                <button className="btn btn-sm btn-danger rounded-pill px-2" onClick={() => { localStorage.removeItem(SESSION_KEY); setUsuario(null); window.location.reload(); }}><i className="fa-solid fa-right-from-bracket"></i></button>
              </div>
            )}
            <Link to="/carrito" className="text-white fs-5 ms-2 position-relative">
              <i className="fa-solid fa-cart-shopping"></i>
              {totalCantidad > 0 && <span className="position-absolute top-0 start-100 translate-middle badge rounded-pill bg-primary" style={{ fontSize: '10px' }}>{totalCantidad}</span>}
            </Link>
          </div>
        </div>
      </nav>

      <div className="page-body flex-grow-1 container py-4">
        <div className="carrito-container">
          <div className="carrito-header mb-4 d-flex justify-content-between align-items-center">
            <Link to="/catalogo" className="btn btn-outline-light btn-sm rounded-pill px-3"><i className="fa-solid fa-arrow-left me-2"></i> Seguir comprando</Link>
            <h1 className="h3 m-0"><i className="fa-solid fa-cart-shopping me-2"></i> Mi Carrito</h1>
          </div>

          <div className="carrito-grid row g-4">
            <div className="carrito-items col-lg-8">
              {carrito.length === 0 ? (
                <div className="carrito-vacio text-center py-5 bg-dark rounded-4 border border-secondary">
                  <i className="fa-solid fa-cart-shopping fs-1 text-secondary mb-3"></i>
                  <h2>Tu carrito está vacío</h2>
                  <p className="text-muted">Agrega productos desde nuestro catálogo.</p>
                  <Link to="/catalogo" className="btn btn-primary btn-sm rounded-pill px-4 mt-2">Ir al catálogo</Link>
                </div>
              ) : (
                pagCarrito.itemsPagina.map((prod, i) => {
                  const idxReal = pagCarrito.inicio + i;
                  return (
                    <div className="carrito-item card bg-dark text-white border-secondary mb-3 p-3 rounded-4 shadow-sm d-flex flex-row align-items-center justify-content-between" key={prod.id ?? idxReal}>
                      <div className="d-flex align-items-center gap-3">
                        <div className="item-img bg-black p-2 rounded-3" style={{ width: '80px', height: '80px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                          <img src={resolverImagen(prod.imagen)} alt={prod.nombre} className="img-fluid object-fit-contain" style={{ maxHeight: '70px' }} />
                        </div>
                        <div className="item-info">
                          <h5 className="fs-6 fw-bold mb-1">{prod.nombre}</h5>
                          <p className="small text-white mb-1">{prod.descripcion}</p>
                          <span className="badge bg-secondary bg-opacity-25 text-info text-uppercase" style={{ fontSize: '10px' }}>{prod.categoria}</span>
                        </div>
                      </div>
                      <div className="d-flex flex-column align-items-end gap-2">
                        <span className="price text-primary fw-bold">{formatoPesos(prod.precio * prod.cantidad)}</span>
                        <div className="item-actions d-flex align-items-center gap-2">
                          <div className="qty-control d-flex align-items-center bg-black rounded border border-secondary px-2">
                            <button className="btn btn-sm text-white p-0 px-1" onClick={() => modificarCantidad(idxReal, -1)}>-</button>
                            <span className="qty-num mx-2 small">{prod.cantidad}</span>
                            <button className="btn btn-sm text-white p-0 px-1" onClick={() => modificarCantidad(idxReal, 1)}>+</button>
                          </div>
                          <button className="btn btn-outline-danger btn-sm" onClick={() => { const c = [...carrito]; c.splice(idxReal, 1); actualizarCarrito(c); }} title="Eliminar"><i className="fa-solid fa-trash"></i></button>
                        </div>
                      </div>
                    </div>
                  );
                })
              )}
              <Paginacion {...pagCarrito.propsPaginacion} opciones={[3, 5, 10]} etiqueta="Productos" />
            </div>

            <div className="carrito-resumen col-lg-4">
              <div className="card bg-dark text-white border-secondary p-4 rounded-4 shadow-sm">
                <h2 className="fs-5 fw-bold mb-3">Resumen del pedido</h2>
                <div className="resumen-line d-flex justify-content-between py-1"><span className="text-muted">Subtotal</span><span>{formatoPesos(subtotal)}</span></div>
                <div className="resumen-line d-flex justify-content-between py-1"><span className="text-muted">Envío</span><span>{formatoPesos(envio)}</span></div>
                <div className="resumen-line total d-flex justify-content-between py-2 border-top border-secondary mt-2 fs-5">
                  <span className="fw-bold">Total</span><span className="fw-bold text-success">{formatoPesos(subtotal + envio)}</span>
                </div>
                <button className="btn btn-primary w-100 mt-3 fw-bold py-2 rounded-pill" onClick={() => { if (!carrito.length) return alert("⚠️ Tu carrito está vacío."); navigate('/formulario_pago'); }}>Proceder al pago</button>
              </div>
            </div>
          </div>

          <div className="recomendaciones mt-5">
            <h3 className="fs-5 fw-bold mb-3">Quizás también te interese</h3>
            <div className="row row-cols-1 row-cols-sm-2 row-cols-md-3 row-cols-lg-4 g-4">
              {cargandoRec ? <div className="col-12 text-center py-4 text-muted">Cargando recomendaciones...</div> :
               recsFiltradas.length === 0 ? <div className="col-12 text-center py-4 text-white">No hay productos recomendados.</div> :
               recsFiltradas.map((rec) => {
                 const stock = Number(rec.stock) || 0;
                 const agotado = stock <= 0;
                 return (
                   <div className="col" key={rec.id}>
                     <article className="cl-card">
                       <div className="cl-th">
                         {rec.imagen ? <img src={resolverImagen(rec.imagen)} alt={rec.nombre} className="object-fit-contain" /> : <div className="cl-no-img">Sin imagen</div>}
                         {agotado && <span className="cl-tag">Agotado</span>}
                       </div>
                       <h4>{rec.nombre}</h4>
                       <div>
                         <div className="cl-pr">{formatoPesos(rec.precio)}</div>
                         <span className="cl-sm">{agotado ? 'Vuelve pronto' : `${stock} disponibles`}</span>
                       </div>
                       <button type="button" className="cl-add" disabled={agotado} onClick={() => agregarRecomendado(rec)}>{agotado ? 'No disponible' : 'Agregar al carrito'}</button>
                     </article>
                   </div>
                 );
               })}
            </div>
          </div>
        </div>
      </div>

      <Footer />

      {modalAbierto && (
        <div className="modal fade show d-block" tabIndex="-1" style={{ backgroundColor: 'rgba(0,0,0,0.8)' }}>
          <div className="modal-dialog modal-dialog-centered">
            <div className="modal-content bg-dark text-white border-secondary shadow-lg p-3">
              <div className="modal-header border-secondary">
                <h5 className="modal-title"><i className="fa-solid fa-user-pen me-2"></i> Cambiar mis datos</h5>
                <button type="button" className="btn-close btn-close-white" onClick={() => setModalAbierto(false)}></button>
              </div>
              <div className="modal-body">
                <form onSubmit={guardarDatos}>
                  {['nombre', 'apellido', 'correo', 'telefono', 'direccion'].map((field) => (
                    <div className="mb-2" key={field}>
                      <label className="form-label small text-capitalize">{field}</label>
                      <input type={field === 'correo' ? 'email' : field === 'telefono' ? 'tel' : 'text'} className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={formDatos[field] || ''} onChange={(e) => setFormDatos({ ...formDatos, [field]: e.target.value })} required={field === 'nombre' || field === 'correo'} />
                    </div>
                  ))}
                  <div className="mb-2">
                    <label className="form-label small">Nueva contraseña (opcional)</label>
                    <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={formDatos.password} onChange={(e) => setFormDatos({ ...formDatos, password: e.target.value })} placeholder="Dejar en blanco para no cambiar" />
                  </div>
                  {formDatos.password && (
                    <div className="mb-2">
                      <label className="form-label small">Confirmar contraseña</label>
                      <input type="password" className="form-control bg-secondary bg-opacity-25 text-white border-secondary" value={formDatos.confirmPassword} onChange={(e) => setFormDatos({ ...formDatos, confirmPassword: e.target.value })} required />
                    </div>
                  )}
                  <button type="submit" className="btn btn-primary w-100 mt-3 fw-bold rounded-pill"><i className="fa-solid fa-floppy-disk me-2"></i> Guardar cambios</button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}