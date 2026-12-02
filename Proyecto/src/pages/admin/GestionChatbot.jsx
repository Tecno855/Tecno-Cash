import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_CHATBOT = '/api/chatbot';

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const FORM_VACIO = {
  cliente: '',
  palabrasClave: '',
  respuesta: '',
  botones: '',
  siguientePaso: '',
  final: false,
  fallback: false,
};

const esVerdadero = (v) => v === true || v === 1 || v === '1';

const aTexto = (v) => (v == null ? '' : typeof v === 'string' ? v : JSON.stringify(v));

const recortar = (txt, max = 50) => {
  const s = String(txt ?? '');
  return s.length > max ? `${s.slice(0, max)}…` : s || '—';
};

const COLUMNAS = [
  { titulo: 'ID', className: 'gp-mono', render: (r) => r.id },
  { titulo: 'Cliente', className: 'gp-mono', render: (r) => r.cliente ?? '—' },
  { titulo: 'Palabras clave', className: 'gp-name', render: (r) => recortar(r.palabrasClave, 40) },
  { titulo: 'Respuesta', render: (r) => recortar(r.respuesta, 60) },
  { titulo: 'Botones', render: (r) => recortar(aTexto(r.botones), 30) },
  { titulo: 'Siguiente paso', className: 'gp-mono', render: (r) => r.siguientePaso ?? '—' },
  { titulo: 'Final', render: (r) => (esVerdadero(r.final) ? 'Sí' : 'No') },
  { titulo: 'Fallback', render: (r) => (esVerdadero(r.fallback) ? 'Sí' : 'No') },
];

function Kpi({ icono, label, valor, hint }) {
  return (
    <div className="gp-kpi">
      <span className="gp-kpi-icon"><i className={`bi ${icono}`} /></span>
      <span className="gp-kpi-label">{label}</span>
      <span className="gp-kpi-value">{valor}</span>
      <span className="gp-kpi-hint">{hint}</span>
    </div>
  );
}

export default function GestionChatBot() {
  const [pasos, setPasos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null); // null = creando
  const [form, setForm] = useState(FORM_VACIO);
  const [busqueda, setBusqueda] = useState('');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarPasos = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_CHATBOT);
      if (!res.ok) throw new Error();
      setPasos(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  useEffect(() => { cargarPasos(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    if (!q) return pasos;
    return pasos.filter((r) =>
      [r.id, r.cliente, r.palabrasClave, r.respuesta, aTexto(r.botones)]
        .some((c) => String(c ?? '').toLowerCase().includes(q)),
    );
  }, [pasos, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda] });

  const hayFiltros = Boolean(busqueda);
  const limpiarFiltros = () => setBusqueda('');

  const totalFinales = pasos.filter((p) => esVerdadero(p.final)).length;
  const totalFallback = pasos.filter((p) => esVerdadero(p.fallback)).length;

  const cambiar = (campo, valor) => setForm((f) => ({ ...f, [campo]: valor }));

  const abrirCreacion = () => { setEditando(null); setForm(FORM_VACIO); setModalAbierto(true); };
  const abrirEdicion = (r) => {
    setEditando(r);
    setForm({
      cliente: r.cliente ?? '',
      palabrasClave: r.palabrasClave || '',
      respuesta: r.respuesta || '',
      botones: aTexto(r.botones),
      siguientePaso: r.siguientePaso ?? '',
      final: esVerdadero(r.final),
      fallback: esVerdadero(r.fallback),
    });
    setModalAbierto(true);
  };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };

  const guardarPaso = async (e) => {
    e.preventDefault();

    const palabras = form.palabrasClave.trim();
    const respuesta = form.respuesta.trim();
    const botones = form.botones.trim();

    if (!respuesta) return swalWarn('Campo obligatorio', 'La respuesta del bot no puede estar vacía.');
    if (!palabras && !form.fallback)
      return swalWarn('Campo obligatorio', 'Escribe las palabras clave o marca el paso como fallback.');

    if (botones) {
      try {
        if (!Array.isArray(JSON.parse(botones))) throw new Error();
      } catch {
        return swalWarn('Botones inválidos', 'Los botones deben ser un arreglo JSON. Ej: ["Ver productos","Soporte"]');
      }
    }

    if (editando && String(form.siguientePaso) === String(editando.id))
      return swalWarn('Paso inválido', 'Un paso no puede apuntar a sí mismo como siguiente paso.');

    const payload = {
      cliente: form.cliente === '' ? null : Number(form.cliente),
      palabrasClave: palabras,
      respuesta: respuesta,
      botones: botones || null,
      siguientePaso: form.siguientePaso === '' ? null : Number(form.siguientePaso),
      final: form.final ? 1 : 0,
      fallback: form.fallback ? 1 : 0,
    };

    try {
      const res = await apiFetch(editando ? `${API_CHATBOT}/${editando.id}` : API_CHATBOT, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify(payload),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo guardar el paso del chat bot.'));
      const fueEdicion = Boolean(editando);
      cerrarModal();
      await cargarPasos();
      swalOk(fueEdicion ? 'Paso actualizado' : 'Paso creado');
    } catch (err) {
      swalErr(err.message || 'No se pudo guardar el paso del chat bot.');
    }
  };

  const eliminarPaso = async (r) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar paso?',
      text: `Se eliminará el paso #${r.id}. Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`${API_CHATBOT}/${r.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar el paso.'));
      await cargarPasos();
      swalOk('Paso eliminado');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar el paso.'); }
  };

  return (
    <div className="gp-page">
      <nav className="gp-nav">
        <Link to="/administrador" className="gp-logo">
          <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 44 }} />
        </Link>
        <div className="gp-user">
          <span className="gp-avatar"><i className="bi bi-person-fill" /></span>
          <span>Hola, <strong>{sesion?.nombre || 'Administrador'}</strong></span>
        </div>
      </nav>

      <main className="gp-main">
        <header className="gp-header">
          <div>
            <h1><i className="bi bi-robot" /> Gestión de Chat Bot</h1>
            <p>Administración de las respuestas y el flujo de conversación del bot.</p>
          </div>
          <div className="gp-header-actions">
            <button className="gp-btn gp-btn-light" onClick={abrirCreacion}><i className="bi bi-plus-lg" /> Nuevo paso</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando chat bot...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarPasos}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen del chat bot">
              <Kpi icono="bi-chat-dots" label="Pasos" valor={pasos.length} hint="registrados" />
              <Kpi icono="bi-flag" label="Finales" valor={totalFinales} hint="cierran la conversación" />
              <Kpi icono="bi-life-preserver" label="Fallback" valor={totalFallback} hint="respuestas por defecto" />
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por ID, cliente, palabras clave o respuesta"
              selects={[]}
              chips={[]}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={pasos.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarPaso}
              etiqueta="Pasos del chat bot"
              vacioSinDatos="Aún no hay pasos. Crea el primero con «Nuevo paso»."
              vacioSinResultados="Ningún paso coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-robot" /></div>
            <div>
              <h2>{editando ? 'Editar paso' : 'Nuevo paso'}</h2>
              <div className="sub">{editando ? `ID: ${editando.id}` : 'Respuesta del chat bot'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarPaso}>
              <div className="gp-field">
                <label>ID del cliente (opcional)</label>
                <input
                  type="number"
                  min="1"
                  name="cliente"
                  value={form.cliente}
                  onChange={(e) => cambiar('cliente', e.target.value)}
                />
                <small style={{ color: '#8d93a3', marginTop: 6, lineHeight: 1.4 }}>Vacío = el paso lo ve cualquier visitante. Con un ID de cliente, solo lo ve ese cliente.</small>
              </div>

              <div className="gp-field">
                <label>Palabras clave</label>
                <input
                  name="palabrasClave"
                  value={form.palabrasClave}
                  onChange={(e) => cambiar('palabrasClave', e.target.value)}
                  placeholder="hola, buenas, precio"
                  autoFocus
                />
                <small style={{ color: '#8d93a3', marginTop: 6, lineHeight: 1.4 }}>Separadas por comas. Si el mensaje del cliente contiene alguna, el bot usa esta respuesta (máx. 255 caracteres).</small>
              </div>

              <div className="gp-field">
                <label>Respuesta del bot</label>
                <textarea
                  name="respuesta"
                  rows={4}
                  value={form.respuesta}
                  onChange={(e) => cambiar('respuesta', e.target.value)}
                />
              </div>

              <div className="gp-field">
                <label>Botones de opciones (arreglo JSON)</label>
                <textarea
                  name="botones"
                  rows={2}
                  value={form.botones}
                  onChange={(e) => cambiar('botones', e.target.value)}
                  placeholder='["Ver productos","Hablar con un asesor"]'
                />
                <small style={{ color: '#8d93a3', marginTop: 6, lineHeight: 1.4 }}>Cada botón envía su texto como mensaje: para que lleve a otro paso, escribe ese texto como palabra clave del otro paso.</small>
              </div>

              <div className="gp-field">
                <label>Siguiente paso</label>
                <select
                  name="siguientePaso"
                  value={form.siguientePaso}
                  onChange={(e) => cambiar('siguientePaso', e.target.value)}
                >
                  <option value="">Ninguno</option>
                  {pasos
                    .filter((p) => !editando || p.id !== editando.id)
                    .map((p) => (
                      <option key={p.id} value={p.id}>
                        #{p.id} · {recortar(p.palabrasClave || p.respuesta, 40)}
                      </option>
                    ))}
                </select>
              </div>

              <div className="gp-field">
                <label>
                  <input
                    type="checkbox"
                    checked={form.final}
                    onChange={(e) => cambiar('final', e.target.checked)}
                  />{' '}
                  Paso final (cierra la conversación)
                </label>
              </div>

              <div className="gp-field">
                <label>
                  <input
                    type="checkbox"
                    checked={form.fallback}
                    onChange={(e) => cambiar('fallback', e.target.checked)}
                  />{' '}
                  Respuesta fallback (cuando el bot no entiende)
                </label>
              </div>

              <button type="submit" className="gp-btn gp-btn-light gp-submit">
                {editando ? 'Guardar cambios' : 'Crear paso'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}