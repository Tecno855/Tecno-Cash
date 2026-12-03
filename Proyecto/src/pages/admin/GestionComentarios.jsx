import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css';
import '../../style/admin/gestion_tienda.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };
const MAX = 500;
const estrellas = (n) => '★'.repeat(n) + '☆'.repeat(Math.max(0, 5 - n));

export default function GestionComentarios() {
  const [comentarios, setComentarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [filtro, setFiltro] = useState('Pendiente');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [tipos, setTipos] = useState([]); // tipos de comentario de la base
  const [busqueda, setBusqueda] = useState('');
  const [respondiendo, setRespondiendo] = useState(null);
  const [texto, setTexto] = useState('');
  const [enviando, setEnviando] = useState(false);

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  const cargar = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch('/api/comentarios');
      if (!res.ok) throw new Error();
      setComentarios([...(await res.json())].reverse()); // los más recientes primero
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
    apiFetch('/api/tipo_comentarios')
      .then((r) => (r.ok ? r.json() : []))
      .then((d) => setTipos(Array.isArray(d) ? d : []))
      .catch(() => {});
  }, []);

  const pendientes = comentarios.filter((c) => c.estado === 'Pendiente').length;
  const q = busqueda.trim().toLowerCase();
  const visibles = comentarios.filter((c) => {
    const coincideEstado = filtro === 'Todos' || c.estado === filtro;
    const coincideTipo = filtroTipo === 'Todos' || c.tipoNombre === filtroTipo;
    const coincideTexto = !q || [c.nombre, c.correo, c.asunto, c.mensaje].some((v) => String(v ?? '').toLowerCase().includes(q));
    return coincideEstado && coincideTipo && coincideTexto;
  });
  const pag = usePaginacion(visibles, { porPaginaInicial: 10, reinicio: [filtro, filtroTipo, busqueda] });

  const abrir = (c) => { setRespondiendo(c); setTexto(c.respuesta || ''); };
  const cerrar = () => { if (!enviando) setRespondiendo(null); };

  const enviar = async (e) => {
    e.preventDefault();
    if (!texto.trim()) {
      Swal.fire({ icon: 'warning', title: 'Falta la respuesta', text: 'Escribe la respuesta antes de enviarla.', ...swalOscuro });
      return;
    }
    setEnviando(true);
    try {
      const res = await apiFetch(`/api/comentarios/${respondiendo.id}/responder`, {
        method: 'PATCH',
        body: JSON.stringify({ respuesta: texto.trim() }),
      });
      if (!res.ok) {
        Swal.fire({ icon: 'error', title: 'No se pudo enviar', text: await mensajeError(res), ...swalOscuro });
        return;
      }
      setRespondiendo(null);
      await cargar();
      Swal.fire({ icon: 'success', title: 'Respuesta enviada', text: 'El cliente la verá en su sección de comentarios.', timer: 1800, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    } finally {
      setEnviando(false);
    }
  };

  const COLUMNAS = [
    { titulo: 'Fecha', render: (c) => c.fecha },
    {
      titulo: 'Cliente',
      render: (c) => <>{c.nombre}<br /><small style={{ color: 'var(--text-mid)' }}>{c.correo}</small></>,
    },
    { titulo: 'Tipo', render: (c) => c.tipoNombre },
    {
      titulo: 'Mensaje',
      className: 'tc-mensaje',
      render: (c) => (
        <>
          <strong>{c.asunto}</strong>
          <small>{c.mensaje}</small>
          {c.respuesta && (
            <div className="tc-respuesta">
              <b>Respuesta{c.respondidoPor ? ` de ${c.respondidoPor}` : ''}:</b> {c.respuesta}
            </div>
          )}
        </>
      ),
    },
    { titulo: 'Calificación', className: 'tc-estrellas', render: (c) => estrellas(c.calificacion) },
    { titulo: 'Estado', render: (c) => <Badge estado={c.estado} /> },
  ];

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/administrador">
            <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 40 }} />
          </Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>Hola, <strong className="admin-name">{sesion?.nombre_completo || 'Usuario'}</strong></span>
        </div>
      </nav>

      <main className="admin-container">
        <div className="admin-header tc-barra">
          <h1><i className="bi bi-chat-dots-fill"></i> Comentarios de clientes</h1>
          <Link
            to="/administrador"
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', color: '#f3f4f7', padding: '8px 16px', borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: '500', border: '1px solid rgba(255, 255, 255, 0.1)' }}
          >
            <i className="bi bi-arrow-left"></i> Volver al panel
          </Link>
        </div>

        {cargando && <p>Cargando comentarios...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por cliente, asunto o mensaje"
              selects={[{
                value: filtro,
                onChange: setFiltro,
                opciones: [
                  { value: 'Pendiente', label: `Pendientes (${pendientes})` },
                  { value: 'Respondido', label: 'Respondidos' },
                  { value: 'Todos', label: 'Todos' },
                ],
              }, {
                value: filtroTipo,
                onChange: setFiltroTipo,
                ariaLabel: 'Filtrar por tipo',
                opciones: [{ value: 'Todos', label: 'Todos los tipos' }, ...tipos.map((t) => ({ value: t.nombre, label: t.nombre }))],
              }]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={comentarios.length}
              totalFiltrado={visibles.length}
              etiqueta="Comentarios"
              vacioSinDatos="Todavía no hay comentarios."
              vacioSinResultados="No hay comentarios con ese filtro."
              accionesExtra={(c) => (
                <button className="btn-editar" title={c.respuesta ? 'Editar respuesta' : 'Responder'} onClick={() => abrir(c)}>
                  <i className={`bi ${c.respuesta ? 'bi-pencil-fill' : 'bi-reply-fill'}`}></i>
                </button>
              )}
            />
          </>
        )}
      </main>

      <div className={`modal-overlay ${respondiendo ? 'active' : ''}`} onClick={cerrar}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrar} aria-label="Cerrar"><i className="bi bi-x-lg"></i></button>
          <div className="modal-header">
            <div className="ic"><i className="bi bi-reply-fill"></i></div>
            <div>
              <h2>Responder comentario</h2>
              <div className="sub">{respondiendo?.nombre} · {respondiendo?.tipoNombre}</div>
            </div>
          </div>
          {respondiendo && (
            <form onSubmit={enviar}>
              <div className="mfield">
                <label>Mensaje del cliente</label>
                <div className="tc-respuesta" style={{ marginTop: 0 }}>
                  <strong>{respondiendo.asunto}</strong><br />{respondiendo.mensaje}
                </div>
              </div>
              <div className="mfield">
                <label htmlFor="respuesta">Tu respuesta</label>
                <textarea id="respuesta" maxLength={MAX} value={texto} onChange={(e) => setTexto(e.target.value)} placeholder="Escribe la respuesta para el cliente" autoFocus />
              </div>
              <div className="tc-contador">{texto.length}/{MAX}</div>
              <button type="submit" className="btn-modal" disabled={enviando}>{enviando ? 'Enviando...' : 'Enviar respuesta'}</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}