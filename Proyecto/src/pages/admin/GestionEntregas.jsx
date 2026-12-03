import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css'; // estilos de tabla y paginador compartidos
import '../../style/admin/gestion_tienda.css';
import '../../style/admin/gestion_ventas.css'; // badges y modal
import '../../style/admin/gestion_compras_entregas.css';
import { API_DB, apiFetch, leerJson, mensajeError } from '../../services/api';
import { swalOscuro, moneda, fechaCorta, hoy, claseBadge } from '../../utils/formato';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const MAX_FOTOS = 3;
const MAX_MB = 5;
const MAX_OBSERVACION = 250;

const OPCIONES_ESTADO = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'completada', label: 'Completada' },
  { value: 'en proceso', label: 'En proceso' },
];

// Las fotos se guardan como "/evidencias/archivo.jpg" y las sirve el servidor
const urlFoto = (r) => (/^https?:/.test(r) ? r : `${String(API_DB).replace(/\/+$/, '')}${String(r).startsWith('/') ? '' : '/'}${r}`);

async function llamar(ruta, metodo = 'GET', cuerpo) {
  const esForm = typeof FormData !== 'undefined' && cuerpo instanceof FormData;
  const res = await apiFetch(ruta, { method: metodo, body: cuerpo ? (esForm ? cuerpo : JSON.stringify(cuerpo)) : undefined });
  if (!res.ok) throw new Error(await mensajeError(res));
  return leerJson(res);
}

const avisar = (titulo, texto) => Swal.fire({ icon: 'warning', title: titulo, text: texto, ...swalOscuro });
const fallo = (error) => Swal.fire({ icon: 'error', title: 'Error', text: error.message || 'No se pudo completar la acción.', ...swalOscuro });
const exito = (titulo) => Swal.fire({ icon: 'success', title: titulo, timer: 1500, showConfirmButton: false, ...swalOscuro });

const Estado = ({ estado }) => <span className={`badge ${claseBadge(estado)}`}>{estado}</span>;
const Dato = ({ etiqueta, children, ancho }) => (
  <div className={`tc2-dato${ancho ? ' ancho-total' : ''}`}><span>{etiqueta}</span><strong>{children}</strong></div>
);

/* Visor de una foto a pantalla completa */
function Visor({ url, onCerrar }) {
  if (!url) return null;
  return (
    <div className="tc2-visor" onClick={onCerrar}>
      <button type="button" aria-label="Cerrar" onClick={onCerrar}>&times;</button>
      <img src={url} alt="Evidencia de entrega" onClick={(e) => e.stopPropagation()} />
    </div>
  );
}

function Miniaturas({ fotos, onAmpliar }) {
  if (!fotos.length) return <span className="tc2-sin-fotos">Sin fotos</span>;
  return (
    <div className="tc2-miniaturas">
      {fotos.map((f) => <img key={f} src={urlFoto(f)} alt="Evidencia" loading="lazy" onClick={() => onAmpliar(urlFoto(f))} />)}
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* DETALLE (todos los datos y las fotos en grande)                     */
/* ------------------------------------------------------------------ */
function DetalleEntrega({ entrega: e, onCerrar, onAmpliar }) {
  return (
    <div className="modal-editar active" onClick={onCerrar}>
      <div className="modal-box ancho" onClick={(ev) => ev.stopPropagation()}>
        <button className="close-btn" type="button" onClick={onCerrar}>&times;</button>
        <div className="modal-header">
          <div className="ic"><i className="fa-solid fa-truck-ramp-box"></i></div>
          <div>
            <h2>Entrega #{e.id}</h2>
            <p className="sub">Pedido #{e.ventaId} · {e.cliente}</p>
          </div>
        </div>

        <div className="tc2-resumen">
          <Dato etiqueta="Estado de la entrega"><Estado estado={e.estado} /></Dato>
          <Dato etiqueta="Fecha de entrega">{fechaCorta(e.fecha)}</Dato>
          <Dato etiqueta="Domiciliario">{e.domiciliario}</Dato>
          <Dato etiqueta="Documento domiciliario">{e.domiciliarioDocumento}</Dato>
          <Dato etiqueta="Cliente">{e.cliente}</Dato>
          <Dato etiqueta="Recibe">{e.recibe || '—'}</Dato>
          <Dato etiqueta="Tipo de pago">{e.tipoPago}</Dato>
          <Dato etiqueta="Total del pedido">{moneda(e.totalVenta)}</Dato>
          <Dato etiqueta="Estado del pedido">{e.estadoVenta}</Dato>
          <Dato etiqueta="Dirección del cliente" ancho>{e.direccion || '—'}</Dato>
          <Dato etiqueta="Observación" ancho>{e.observacion || 'Sin observaciones'}</Dato>
        </div>

        <h3 className="tc2-seccion"><i className="fa-solid fa-camera"></i> Evidencia fotográfica ({e.fotos.length})</h3>
        {e.fotos.length === 0 ? <p className="tc2-sin-fotos">Esta entrega todavía no tiene fotos.</p> : (
          <div className="tc2-galeria">
            {e.fotos.map((f) => (
              <div key={f} className="tc2-foto"><img src={urlFoto(f)} alt="Evidencia" onClick={() => onAmpliar(urlFoto(f))} /></div>
            ))}
          </div>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-cancelar-edit" onClick={onCerrar}>Cerrar</button>
        </div>
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* CREAR / EDITAR                                                      */
/* ------------------------------------------------------------------ */
function FormularioEntrega({ entrega, onCerrar, onGuardada, onAmpliar }) {
  const editando = Boolean(entrega);
  const [opciones, setOpciones] = useState(null); // { ventas, domiciliarios }
  const [errorCarga, setErrorCarga] = useState('');
  const [form, setForm] = useState({
    venta: entrega ? String(entrega.ventaId) : '',
    domiciliario: entrega ? entrega.domiciliarioDocumento : '',
    fecha: entrega?.fecha || hoy(),
    estado: entrega?.estado || 'En proceso',
    observacion: entrega?.observacion || '',
  });
  const [quitar, setQuitar] = useState([]); // fotos actuales que se van a quitar
  const [nuevas, setNuevas] = useState([]); // fotos nuevas { id, file, url }
  const [aviso, setAviso] = useState('');
  const [guardando, setGuardando] = useState(false);
  const inputRef = useRef(null);
  const nuevasRef = useRef(nuevas);

  useEffect(() => { nuevasRef.current = nuevas; }, [nuevas]);

  useEffect(() => {
    llamar('/api/entregas/opciones').then(setOpciones).catch((e) => setErrorCarga(e.message));
    return () => nuevasRef.current.forEach((f) => URL.revokeObjectURL(f.url)); // libera las vistas previas
  }, []);

  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));
  const actuales = entrega ? entrega.fotos : [];
  const conservadas = actuales.filter((f) => !quitar.includes(f));
  const totalFotos = conservadas.length + nuevas.length;

  const agregarFotos = (e) => {
    const elegidas = Array.from(e.target.files || []);
    e.target.value = '';
    let mensaje = '';
    const validas = elegidas.filter((f) => {
      if (!f.type.startsWith('image/')) { mensaje = 'Solo se permiten imágenes.'; return false; }
      if (f.size > MAX_MB * 1024 * 1024) { mensaje = `Cada foto puede pesar máximo ${MAX_MB} MB.`; return false; }
      return true;
    });
    const cupo = MAX_FOTOS - totalFotos;
    if (validas.length > cupo) mensaje = `Máximo ${MAX_FOTOS} fotos por entrega.`;
    const aceptadas = validas.slice(0, Math.max(0, cupo)).map((file) => ({ id: `${file.name}-${Math.random()}`, file, url: URL.createObjectURL(file) }));
    setNuevas((prev) => [...prev, ...aceptadas]);
    setAviso(mensaje);
  };

  const quitarNueva = (id) => setNuevas((prev) => {
    const f = prev.find((x) => x.id === id);
    if (f) URL.revokeObjectURL(f.url);
    return prev.filter((x) => x.id !== id);
  });

  const alternarQuitar = (foto) => setQuitar((q) => (q.includes(foto) ? q.filter((x) => x !== foto) : [...q, foto]));

  const guardar = async (e) => {
    e.preventDefault();
    if (!form.venta) return avisar('Falta el pedido', 'Selecciona el pedido que se entregó.');
    if (!form.domiciliario) return avisar('Falta el domiciliario', 'Selecciona quién hizo la entrega.');
    if (!form.fecha || form.fecha > hoy()) return avisar('Fecha inválida', 'La fecha no puede estar vacía ni ser futura.');
    if (form.estado === 'Completada' && totalFotos === 0) return avisar('Falta la evidencia', 'Para marcar la entrega como completada agrega al menos una foto.');

    const datos = new FormData();
    datos.append('venta', form.venta);
    datos.append('domiciliario', form.domiciliario);
    datos.append('fecha', form.fecha);
    datos.append('estado', form.estado);
    datos.append('observacion', form.observacion.trim());
    if (editando && quitar.length) datos.append('quitarFotos', JSON.stringify(quitar));
    nuevas.forEach((f) => datos.append('fotos', f.file));

    setGuardando(true);
    try {
      const guardada = await llamar(editando ? `/api/entregas/${entrega.id}` : '/api/entregas', editando ? 'PATCH' : 'POST', datos);
      onGuardada(guardada, editando);
      exito(editando ? 'Entrega actualizada' : 'Entrega registrada');
    } catch (error) {
      fallo(error);
    } finally {
      setGuardando(false);
    }
  };

  // Al editar, el pedido actual también debe aparecer en la lista (aunque ya "tenga" entrega)
  const ventas = opciones ? [...(editando ? [{ id: entrega.ventaId, cliente: entrega.cliente, total: entrega.totalVenta }] : []), ...opciones.ventas] : [];

  return (
    <div className="modal-editar active" onClick={onCerrar}>
      <div className="modal-box ancho" onClick={(ev) => ev.stopPropagation()}>
        <button className="close-btn" type="button" onClick={onCerrar}>&times;</button>
        <div className="modal-header">
          <div className="ic"><i className="fa-solid fa-truck-ramp-box"></i></div>
          <div>
            <h2>{editando ? `Editar entrega #${entrega.id}` : 'Nueva entrega'}</h2>
            <p className="sub">Registra la entrega del pedido y su evidencia fotográfica.</p>
          </div>
        </div>

        {errorCarga && <p className="tc2-error">{errorCarga}</p>}
        {!opciones && !errorCarga && <p className="text-muted">Cargando pedidos y domiciliarios...</p>}

        {opciones && (
          <form className="form-editar" onSubmit={guardar} noValidate>
            <div className="two-col">
              <div className="mfield">
                <label htmlFor="en-venta">Pedido (venta)</label>
                <select id="en-venta" name="venta" value={form.venta} onChange={cambiar}>
                  <option value="">Selecciona un pedido</option>
                  {ventas.map((v) => <option key={v.id} value={v.id}>#{v.id} · {v.cliente} · {moneda(v.total)}</option>)}
                </select>
                {!editando && ventas.length === 0 && <p className="tc2-ayuda">Todos los pedidos ya tienen una entrega registrada.</p>}
              </div>
              <div className="mfield">
                <label htmlFor="en-dom">Domiciliario</label>
                <select id="en-dom" name="domiciliario" value={form.domiciliario} onChange={cambiar}>
                  <option value="">Selecciona un domiciliario</option>
                  {opciones.domiciliarios.map((d) => <option key={d.documento} value={d.documento}>{d.nombre} · {d.documento}</option>)}
                </select>
              </div>
            </div>

            <div className="two-col">
              <div className="mfield">
                <label htmlFor="en-fecha">Fecha de entrega</label>
                <input id="en-fecha" name="fecha" type="date" max={hoy()} value={form.fecha} onChange={cambiar} />
              </div>
              <div className="mfield">
                <label htmlFor="en-estado">Estado</label>
                <select id="en-estado" name="estado" value={form.estado} onChange={cambiar}>
                  <option value="En proceso">En proceso</option>
                  <option value="Completada">Completada</option>
                </select>
              </div>
            </div>

            <div className="mfield">
              <label htmlFor="en-obs">Observación ({form.observacion.length}/{MAX_OBSERVACION})</label>
              <textarea id="en-obs" name="observacion" rows={3} maxLength={MAX_OBSERVACION} placeholder="Ej: Entregado en portería, recibió María Gómez" value={form.observacion} onChange={cambiar} />
            </div>

            <h3 className="tc2-seccion"><i className="fa-solid fa-camera"></i> Evidencia fotográfica ({totalFotos}/{MAX_FOTOS})</h3>
            <div className="tc2-galeria">
              {actuales.map((f) => {
                const marcada = quitar.includes(f);
                return (
                  <div key={f} className={`tc2-foto${marcada ? ' marcada' : ''}`}>
                    <img src={urlFoto(f)} alt="Evidencia" onClick={() => onAmpliar(urlFoto(f))} />
                    {marcada && <span className="etiqueta">Se quitará</span>}
                    <button type="button" className="quitar" title={marcada ? 'Conservar foto' : 'Quitar foto'} onClick={() => alternarQuitar(f)}>
                      <i className={`fa-solid ${marcada ? 'fa-rotate-left' : 'fa-xmark'}`}></i>
                    </button>
                  </div>
                );
              })}
              {nuevas.map((f) => (
                <div key={f.id} className="tc2-foto">
                  <img src={f.url} alt="Vista previa" onClick={() => onAmpliar(f.url)} />
                  <span className="etiqueta">Nueva</span>
                  <button type="button" className="quitar" title="Quitar foto" onClick={() => quitarNueva(f.id)}><i className="fa-solid fa-xmark"></i></button>
                </div>
              ))}
              {totalFotos < MAX_FOTOS && (
                <button type="button" className="tc2-subir" onClick={() => inputRef.current?.click()}>
                  <i className="fa-solid fa-camera"></i>
                  Agregar foto
                </button>
              )}
            </div>
            <input ref={inputRef} type="file" accept="image/*" multiple onChange={agregarFotos} style={{ display: 'none' }} />
            <p className="tc2-ayuda">Máximo {MAX_FOTOS} fotos de {MAX_MB} MB. Una entrega completada necesita al menos una.</p>
            {aviso && <p className="tc2-error">{aviso}</p>}

            <div className="modal-actions">
              <button type="submit" className="btn-guardar-edit" disabled={guardando}>{guardando ? 'Guardando...' : editando ? 'Guardar cambios' : 'Registrar entrega'}</button>
              <button type="button" className="btn-cancelar-edit" onClick={onCerrar}>Cancelar</button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

/* ------------------------------------------------------------------ */
/* PÁGINA                                                              */
/* ------------------------------------------------------------------ */
export default function GestionEntregas() {
  const [entregas, setEntregas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [modal, setModal] = useState(null); // { tipo: 'crear' | 'editar' | 'detalle', id? }
  const [visor, setVisor] = useState(null);

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');
  const esAdmin = sesion?.rol === 'Administrador';

  // Carga inicial de las entregas
  useEffect(() => {
    let activo = true;
    llamar('/api/entregas')
      .then((data) => activo && setEntregas(Array.isArray(data) ? data : []))
      .catch((e) => activo && setError(e.message || 'No se pudo conectar con el servidor de entregas. ¿Está corriendo "npm run dev" en Backend y MySQL en XAMPP?'))
      .finally(() => activo && setCargando(false));
    return () => { activo = false; };
  }, []);

  const texto = busqueda.trim().toLowerCase();
  const filtradas = entregas.filter((e) => {
    if (filtroEstado !== 'todos' && e.estado.toLowerCase() !== filtroEstado) return false;
    if (!texto) return true;
    return [e.id, `#${e.ventaId}`, e.ventaId, e.cliente, e.direccion, e.recibe, e.domiciliario, e.domiciliarioDocumento, e.fecha, fechaCorta(e.fecha), e.observacion, e.estado]
      .join(' ').toLowerCase().includes(texto);
  });
  const pag = usePaginacion(filtradas, { porPaginaInicial: 5, reinicio: [texto, filtroEstado] });

  const eliminar = async (e) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar entrega?',
      text: `Se eliminará la entrega #${e.id} del pedido #${e.ventaId}${e.fotos.length ? ` y sus ${e.fotos.length} foto(s)` : ''}.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar', confirmButtonColor: '#ff5f5f', ...swalOscuro,
    });
    if (!isConfirmed) return;
    try {
      await llamar(`/api/entregas/${e.id}`, 'DELETE');
      setEntregas((prev) => prev.filter((x) => x.id !== e.id));
      exito('Entrega eliminada');
    } catch (err) {
      fallo(err);
    }
  };

  const guardada = (entrega, eraEdicion) => {
    setEntregas((prev) => (eraEdicion ? prev.map((x) => (x.id === entrega.id ? entrega : x)) : [entrega, ...prev]));
    setModal(null);
  };

  const columnas = [
    { titulo: 'N.º entrega', render: (e) => <strong>{e.id}</strong> },
    { titulo: 'Pedido', render: (e) => `#${e.ventaId}` },
    { titulo: 'Cliente', render: (e) => e.cliente },
    { titulo: 'Dirección', render: (e) => <span className="tc2-recorte" title={e.direccion}>{e.direccion || '—'}</span> },
    { titulo: 'Recibe', render: (e) => e.recibe || '—' },
    { titulo: 'Domiciliario', render: (e) => <>{e.domiciliario}<small className="tc2-sub">{e.domiciliarioDocumento}</small></> },
    { titulo: 'Fecha', render: (e) => fechaCorta(e.fecha) },
    { titulo: 'Evidencia', render: (e) => <Miniaturas fotos={e.fotos} onAmpliar={setVisor} /> },
    { titulo: 'Observación', render: (e) => <span className="tc2-recorte" title={e.observacion}>{e.observacion || '—'}</span> },
    { titulo: 'Estado', render: (e) => <Estado estado={e.estado} /> },
  ];

  const activa = modal?.id ? entregas.find((e) => e.id === modal.id) : null;

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/administrador"><img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 40 }} /></Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>Hola, <strong className="admin-name">{sesion?.nombre || 'Administrador'}</strong></span>
        </div>
      </nav>

      <div className="admin-container">
        <div className="admin-header">
          <h1><i className="fa-solid fa-truck-ramp-box"></i> Gestión de Entregas</h1>
          {sesion?.rol !== 'Domiciliario' && (
            <button className="btn-agregar" onClick={() => setModal({ tipo: 'crear' })}>
              <i className="fa-solid fa-plus"></i> Nueva entrega
            </button>
          )}
        </div>

        {cargando && <p className="text-muted">Cargando entregas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por pedido, cliente, dirección, domiciliario..."
              selects={[{ value: filtroEstado, onChange: setFiltroEstado, opciones: OPCIONES_ESTADO }]}
            />
            <TablaGestion
              columnas={columnas}
              pag={pag}
              totalGeneral={entregas.length}
              totalFiltrado={filtradas.length}
              onEditar={(e) => setModal({ tipo: 'editar', id: e.id })}
              onEliminar={esAdmin ? eliminar : undefined}
              accionesExtra={(e) => (
                <button className="btn-editar" title="Ver detalle y fotos" onClick={() => setModal({ tipo: 'detalle', id: e.id })}>
                  <i className="bi bi-eye-fill"></i>
                </button>
              )}
              etiqueta="Entregas"
              vacioSinDatos="Todavía no hay entregas registradas"
              vacioSinResultados="No se encontraron entregas con esos filtros"
            />
          </>
        )}
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>

      {modal?.tipo === 'crear' && <FormularioEntrega onCerrar={() => setModal(null)} onGuardada={guardada} onAmpliar={setVisor} />}
      {modal?.tipo === 'editar' && activa && <FormularioEntrega entrega={activa} onCerrar={() => setModal(null)} onGuardada={guardada} onAmpliar={setVisor} />}
      {modal?.tipo === 'detalle' && activa && <DetalleEntrega entrega={activa} onCerrar={() => setModal(null)} onAmpliar={setVisor} />}
      <Visor url={visor} onCerrar={() => setVisor(null)} />
    </>
  );
}