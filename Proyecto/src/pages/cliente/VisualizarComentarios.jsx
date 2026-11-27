import { useState, useEffect } from "react";
import { useNavigate, Link } from "react-router-dom";
import '../../style/global.css/CSS_unificado.css';
import '../../style/cliente/index.css';
import '../../style/components/chatbot.css';
import '../../style/auth/actualizar_datos.css';
import { API_DB } from '../../services/api';
import Footer from '../../components/Footer';
import Paginacion from '../../components/Paginacion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_COMENTARIOS = `${API_DB}/api/comentarios`;
const SESSION_KEY = "tecnocash_session";

const COLOR_TIPO = {
  comentario: "secondary",
  queja: "danger",
  sugerencia: "info",
  felicitacion: "success",
};

export default function ListaComentarios() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [sesionVerificada, setSesionVerificada] = useState(false);
  const [nombreUsuario, setNombreUsuario] = useState('');
  const [inicialAvatar, setInicialAvatar] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);

  const [comentarios, setComentarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState("");
  const pagCom = usePaginacion(comentarios, { porPaginaInicial: 6 });

  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [telefono, setTelefono] = useState('');
  const [direccion, setDireccion] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');

  useEffect(() => {
    verificarSesion();
    cargarComentariosAPI();
  }, []);

  const verificarSesion = () => {
    const sesionGuardada = localStorage.getItem(SESSION_KEY);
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
    setSesionVerificada(true);
  };

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    setSesion(null);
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

  const cargarComentariosAPI = async () => {
    try {
      const respuesta = await fetch(API_COMENTARIOS);
      if (!respuesta.ok) throw new Error("No se pudieron cargar los comentarios");
      let lista = await respuesta.json();
      setComentarios([...lista].reverse());
    } catch (err) {
      console.error("Error al cargar comentarios:", err);
      setError("No se pudo conectar con el servidor de la API.");
    } finally {
      setCargando(false);
    }
  };

  if (!sesionVerificada) return <div className="min-vh-100 bg-black" aria-label="Cargando Tecno Cash" />;

  return (
    <div className="d-flex flex-column min-vh-100 py-3 bg-black text-light">
      <nav className="navbar navbar-expand-lg navbar-black bg-black border-bottom border-secondary px-3 sticky-top shadow">
        <div className="container-fluid">
          <Link className="navbar-brand" to="/">
            <img src="/Imagenes/Logo%20Tecno%20Cash.jpeg" height="60" className="rounded-2" alt="Logo" />
          </Link>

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
          </div>

          <div className="d-flex align-items-center gap-3">
            {!sesion ? (
              <div id="auth-icons" className="d-flex gap-2 align-items-center">
                <button className="btn btn-outline-light btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/registro')}>
                  <i className="fa-solid fa-user-plus me-1"></i> Registrarse
                </button>
                <button className="btn btn-primary btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/inicio_sesion')}>
                  <i className="fa-solid fa-user-check me-1"></i> Entrar
                </button>
                <button className="btn btn-outline-warning btn-sm rounded-pill px-3 py-2" onClick={() => navigate('/loginEmpresa')}>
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

      <div className="page-body flex-grow-1 container py-5">
        <div className="mb-4">
          <Link to="/" className="btn btn-outline-light btn-sm rounded-pill px-3">
            <i className="fa-solid fa-arrow-left me-2"></i> Volver al inicio
          </Link>
        </div>

        <h2 className="text-white fw-bold mb-4 border-bottom border-primary pb-2 d-inline-block">
          Opiniones y Comentarios Registrados
        </h2>

        {cargando && (
          <div className="text-white py-4">
            <i className="fa-solid fa-spinner fa-spin me-2"></i> Cargando comentarios...
          </div>
        )}

        {error && <div className="alert alert-danger">{error}</div>}

        {!cargando && !error && comentarios.length === 0 && (
          <div className="text-white-50 py-3">No hay comentarios ni quejas registradas todavía.</div>
        )}

        <div className="row g-4">
          {pagCom.itemsPagina.map((item, index) => {
            const calif = parseInt(item.calificacion) || 0;
            const tipo = item.tipo || 'comentario';
            return (
              <div key={item.id || index} className="col-12 col-md-4">
                <div className="card h-100 bg-dark text-white border-secondary p-3 rounded-4 shadow-sm">
                  <div className="d-flex justify-content-between align-items-center mb-2">
                    <span className={`badge ${tipo === 'queja' ? 'bg-danger' : 'bg-success'}`}>
                      {tipo}
                    </span>
                    <div>
                      {[1, 2, 3, 4, 5].map((i) => (
                        <i key={i} className={`fa-${i <= calif ? 'solid' : 'regular'} fa-star text-warning small`}></i>
                      ))}
                    </div>
                  </div>
                  <p className="mb-1 small"><strong>De:</strong> {item.nombre}</p>
                  {item.correo && <p className="mb-1 small text-muted">{item.correo}</p>}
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
          })}
        </div>

        <Paginacion {...pagCom.propsPaginacion} opciones={[3, 6, 12, 24]} etiqueta="Comentarios" />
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