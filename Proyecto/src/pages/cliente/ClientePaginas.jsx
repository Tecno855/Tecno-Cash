import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useOutletContext } from 'react-router-dom';
import { ENVIO, leerCarrito, guardarCarrito, pesos, imgSrc, fechaLarga } from '../../utils/utilidades';
import { apiFetch } from '../../services/api';
import { buscarRegla, cadenaDePasos, cargarReglas, normalizar, reglaFallback } from '../../utils/chatbotReglas';
import Paginacion from '../../components/Paginacion';
import { usePaginacion } from '../../hooks/usePaginacion';

// ---------- ayudas ----------
function useApi(ruta, version = 0) {
  const [datos, setDatos] = useState(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    let vivo = true;
    apiFetch(`/${ruta}`)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => vivo && setDatos(d))
      .catch(() => vivo && setError(true));
    return () => { vivo = false; };
  }, [ruta, version]);
  return [datos, error];
}

const Estado = ({ datos, error, children }) => {
  if (error) return <div className="cl-empty">No pudimos conectar con la tienda. Revisa que el servidor y MySQL estén encendidos (npm run server).</div>;
  if (!datos) return <div className="cl-empty">Cargando...</div>;
  return children;
};

const esMia = (u) => (x) =>
  (u.documento && String(x.documento) === String(u.documento)) || (u.correo && (x.correo === u.correo || x.email === u.correo));

const estrellas = (n) => '★'.repeat(n) + '☆'.repeat(5 - n);

function agregar(p, toast) {
  const carrito = leerCarrito();
  const stock = Number(p.stock) || 0;
  const item = carrito.find((x) => String(x.id) === String(p.id));
  if ((item?.cantidad || 0) >= stock) { toast('Ya tienes todas las unidades disponibles'); return; }
  if (item) item.cantidad += 1;
  else carrito.push({ id: p.id, nombre: p.nombre, marca: p.marca || '', categoria: p.categoria || '', precio: Number(p.precio) || 0, imagen: p.imagen || '', stock, cantidad: 1 });
  guardarCarrito(carrito);
  toast('¡Listo! Lo agregamos a tu carrito');
}

function Tarjeta({ p, toast, onVer }) {
  const stockNum = Number(p.stock) || 0;
  const agotado = stockNum <= 0;
  
  return (
    <article
      className="cl-card"
      onClick={() => onVer?.(p)}
      onKeyDown={(e) => e.key === 'Enter' && onVer?.(p)}
      role={onVer ? 'button' : undefined}
      tabIndex={onVer ? 0 : undefined}
      style={onVer ? { cursor: 'pointer' } : undefined}
    >
      <div className="cl-th">
        {p.imagen ? <img src={imgSrc(p.imagen)} alt={p.nombre || 'Producto'} /> : <div className="cl-no-img">Sin imagen</div>}
        {agotado && <span className="cl-tag">Agotado</span>}
      </div>
      <h4>{p.nombre}</h4>
      <div>
        <div className="cl-pr">{pesos(p.precio)}</div>
        <span className="cl-sm">{agotado ? 'Vuelve pronto' : `${stockNum} disponibles`}</span>
      </div>
      <button type="button" className="cl-add" disabled={agotado} onClick={(e) => { e.stopPropagation(); agregar(p, toast); }}>
        {agotado ? 'No disponible' : 'Agregar al carrito'}
      </button>
    </article>
  );
}

// ---------- Detalle de producto (ventana) ----------
const OCULTOS = ['id', 'nombre', 'imagen', 'precio', 'stock', 'marca', 'categoria', 'descripcion'];

function DetalleProducto({ p, toast, onCerrar }) {
  const stockNum = Number(p.stock) || 0;
  const agotado = stockNum <= 0;

  useEffect(() => {
    const esc = (e) => e.key === 'Escape' && onCerrar();
    window.addEventListener('keydown', esc);
    return () => window.removeEventListener('keydown', esc);
  }, [onCerrar]);

  const extras = Object.entries(p).filter(([k, v]) => !OCULTOS.includes(k) && v !== '' && v != null && typeof v !== 'object');

  return (
    <div onClick={onCerrar} style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,.65)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 16, zIndex: 1000 }}>
      <section className="cl-panel" role="dialog" aria-modal="true" aria-label={p.nombre} onClick={(e) => e.stopPropagation()} style={{ maxWidth: 560, width: '100%', maxHeight: '90vh', overflowY: 'auto', position: 'relative' }}>
        <button onClick={onCerrar} aria-label="Cerrar" style={{ position: 'absolute', top: 8, right: 12, fontSize: 24, background: 'none', border: 'none', cursor: 'pointer', color: 'inherit' }}>×</button>

        {p.imagen && <img src={imgSrc(p.imagen)} alt={p.nombre} style={{ width: '100%', maxHeight: 260, objectFit: 'contain', marginBottom: 12 }} />}
        <h2 style={{ margin: '0 0 4px' }}>{p.nombre}</h2>
        <p className="cl-sm" style={{ margin: '0 0 12px' }}>{[p.marca, p.categoria].filter(Boolean).join(' · ')}</p>
        <div className="cl-pr" style={{ marginBottom: 8 }}>{pesos(p.precio)}</div>
        <p className="cl-sm">{agotado ? 'Producto agotado por ahora' : `${stockNum} unidades disponibles`}</p>

        {p.descripcion && <p style={{ margin: '12px 0' }}>{p.descripcion}</p>}
        {extras.length > 0 && (
          <ul style={{ paddingLeft: 18, margin: '12px 0' }}>
            {extras.map(([k, v]) => (<li key={k}><b style={{ textTransform: 'capitalize' }}>{k.replace(/_/g, ' ')}:</b> {String(v)}</li>))}
          </ul>
        )}

        <button className="cl-btn cl-p cl-btn-full" disabled={agotado} onClick={() => agregar(p, toast)}>
          {agotado ? 'No disponible' : 'Agregar al carrito'}
        </button>
      </section>
    </div>
  );
}

// ---------- Inicio ----------
export function Inicio() {
  const { usuario, toast } = useOutletContext();
  const [prods, errP] = useApi('api/productos');
  const [ventas] = useApi('api/ventas');
  const [sel, setSel] = useState(null);
  const carrito = leerCarrito();
  const cant = carrito.reduce((a, p) => a + (Number(p.cantidad) || 0), 0);
  const subtotal = carrito.reduce((a, p) => a + (Number(p.cantidad) || 0) * (Number(p.precio) || 0), 0);
  const ultimo = (ventas || []).filter(esMia(usuario)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha))[0];
  const nombre = (usuario.nombre || usuario.nombre_completo || 'cliente').split(' ')[0];

  return (
    <>
      <h1 className="cl-hi">Hola, {nombre}</h1>
      <p className="cl-lead">Aquí ves cómo va tu último pedido y algunas ideas para tu próxima compra.</p>
      <div className="cl-two">
        <section className="cl-panel">
          <h3>Tu último pedido</h3>
          {ultimo ? (
            <>
              <p><b>{pesos(ultimo.total)}</b> · <span className="cl-st cl-ok">{ultimo.estado}</span></p>
              <p className="cl-sm">{fechaLarga(ultimo.fecha)} · {(ultimo.productos || []).length} producto(s)</p>
              <Link className="cl-btn" to="/cliente/pedidos">Ver mis pedidos</Link>
            </>
          ) : <p>Aún no has hecho pedidos.</p>}
        </section>
        <section className="cl-panel">
          <h3>Tu carrito</h3>
          <p>{cant ? `${cant} producto(s) por ${pesos(subtotal)}` : 'Aún no has agregado nada.'}</p>
          <Link className="cl-btn" to="/cliente/carrito">Ver carrito</Link>
        </section>
      </div>
      <h2>Productos para ti</h2>
      <Estado datos={prods} error={errP}>
        <div className="cl-strip">
          {(prods || []).slice(0, 4).map((p) => <Tarjeta key={p.id} p={p} toast={toast} onVer={setSel} />)}
        </div>
      </Estado>
      {sel && <DetalleProducto p={sel} toast={toast} onCerrar={() => setSel(null)} />}
    </>
  );
}

// ---------- Catalogo ----------
export function Catalogo() {
  const { toast } = useOutletContext();
  const [prods, error] = useApi('api/productos');
  const [cat, setCat] = useState('Todos');
  const [q, setQ] = useState('');
  const [sel, setSel] = useState(null);
  const cats = ['Todos', ...new Set((prods || []).map((p) => p.categoria).filter(Boolean))];
  const lista = (prods || []).filter((p) => (cat === 'Todos' || p.categoria === cat) && String(p.nombre).toLowerCase().includes(q.trim().toLowerCase()));
  const pagLista = usePaginacion(lista, { porPaginaInicial: 12, reinicio: [cat, q] });
  return (
    <Estado datos={prods} error={error}>
      <div className="cl-tools">
        <input value={q} onChange={(e) => setQ(e.target.value)} type="search" placeholder="¿Qué estás buscando?" aria-label="Buscar productos" />
        <div className="cl-chips">
          {cats.map((c) => <button key={c} className="cl-chip" aria-pressed={c === cat} onClick={() => setCat(c)}>{c}</button>)}
        </div>
      </div>
      <div className="cl-grid">
        {lista.length ? pagLista.itemsPagina.map((p) => <Tarjeta key={p.id} p={p} toast={toast} onVer={setSel} />)
          : <div className="cl-empty">No encontramos nada con esa búsqueda. Prueba con otro nombre o categoría.</div>}
      </div>
      <Paginacion {...pagLista.propsPaginacion} opciones={[8, 12, 24, 48]} etiqueta="Productos" />
      {sel && <DetalleProducto p={sel} toast={toast} onCerrar={() => setSel(null)} />}
    </Estado>
  );
}

// ---------- Carrito ----------
export function Carrito() {
  const navigate = useNavigate();
  const [items, setItems] = useState(leerCarrito());
  const cambiar = (nuevo) => { setItems(nuevo); guardarCarrito(nuevo); };
  const cantidad = (i, d) => {
    const n = items.map((x) => ({ ...x }));
    const v = n[i].cantidad + d;
    if (v <= 0) n.splice(i, 1);
    else if (!n[i].stock || v <= n[i].stock) n[i].cantidad = v;
    cambiar(n);
  };
  const quitar = (i) => cambiar(items.filter((_, k) => k !== i));
  const pagCarrito = usePaginacion(items, { porPaginaInicial: 5 });
  const sub = items.reduce((a, p) => a + p.cantidad * p.precio, 0);
  const envio = items.length ? ENVIO : 0;
  return (
    <>
      <h1 className="cl-hi">Tu carrito</h1>
      <p className="cl-lead">Revisa tu pedido. En el siguiente paso eliges cómo pagar.</p>
      <div className="cl-cols">
        <div>
          {items.length ? pagCarrito.itemsPagina.map((p, k) => (
            <div className="cl-row" key={p.id || pagCarrito.inicio + k}>
              <div className="cl-e">{p.imagen && <img src={imgSrc(p.imagen)} alt="" />}</div>
              <div>
                <b>{p.nombre}</b><span className="cl-sm">{pesos(p.precio)} c/u</span>
                <div className="cl-q">
                  <button onClick={() => cantidad(pagCarrito.inicio + k, -1)} aria-label="Quitar uno">−</button>{p.cantidad}
                  <button onClick={() => cantidad(pagCarrito.inicio + k, 1)} aria-label="Agregar uno">+</button>
                </div>
              </div>
              <button className="cl-x" onClick={() => quitar(pagCarrito.inicio + k)} aria-label={`Eliminar ${p.nombre}`}>×</button>
            </div>
          )) : <div className="cl-empty">Todavía no hay nada aquí. <Link to="/cliente/catalogo" className="cl-link-accent">Ir al catálogo</Link></div>}
          <Paginacion {...pagCarrito.propsPaginacion} opciones={[3, 5, 10]} etiqueta="Productos" />
        </div>
        <section className="cl-panel">
          <h3>Resumen</h3>
          <div className="cl-tl"><span>Subtotal</span><span>{pesos(sub)}</span></div>
          <div className="cl-tl"><span>Envío</span><span>{pesos(envio)}</span></div>
          <div className="cl-tl cl-t"><span>Total</span><span>{pesos(sub + envio)}</span></div>
          <button className="cl-btn cl-p cl-btn-full" disabled={!items.length} onClick={() => navigate('/formulario_pago')}>
            Continuar al pago
          </button>
        </section>
      </div>
    </>
  );
}

// ---------- Mis pedidos ----------
export function Pedidos() {
  const { usuario } = useOutletContext();
  const [ventas, errorVentas] = useApi('api/ventas');
  const [prods] = useApi('api/productos');
  const mias = (ventas || []).filter(esMia(usuario)).sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  const pagPedidos = usePaginacion(mias, { porPaginaInicial: 5 });

  return (
    <>
      <h1 className="cl-hi">Mis pedidos</h1>
      <p className="cl-lead">Aquí encuentras todo lo que has comprado y en qué estado va.</p>
      <Estado datos={ventas} error={errorVentas}>
        {mias.length ? pagPedidos.itemsPagina.map((o, index) => {
          const prim = o.productos?.[0];
          let img = prim?.imagen || prim?.img;
          if (!img && prim && prods) {
            img = prods.find((p) => String(p.id) === String(prim.id) || String(p.nombre).toLowerCase() === String(prim.nombre).toLowerCase())?.imagen;
          }
          return (
            <div className="cl-ord" key={o.id}>
              <div className="cl-ot" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: 0, background: '#111' }}>
                {img ? <img src={imgSrc(img)} alt={prim?.nombre || 'Producto'} style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} /> : <div className="cl-no-img" style={{ fontSize: '10px', textAlign: 'center', color: '#888' }}>Sin imagen</div>}
              </div>
              <b>#{mias.length - (pagPedidos.inicio + index)}</b>
              <div>
                {(o.productos || []).map((p) => `${p.cantidad}× ${p.nombre}`).join(', ')}
                <br /><span className="cl-sm">{fechaLarga(o.fecha)} · {o.metodoPago}</span>
              </div>
              <b>{pesos(o.total)}</b>
              <span className="cl-st cl-ok">{o.estado}</span>
            </div>
          );
        }) : <div className="cl-empty">Todavía no tienes pedidos. <Link to="/cliente/catalogo" className="cl-link-accent">Ir al catálogo</Link></div>}
        <Paginacion {...pagPedidos.propsPaginacion} opciones={[3, 5, 10]} etiqueta="Pedidos" />
      </Estado>
    </>
  );
}

// ---------- Comentarios ----------
export function Comentarios() {
  const { usuario, toast } = useOutletContext();
  const [version, setVersion] = useState(0);
  const [coms, error] = useApi('api/comentarios', version);
  const [tiposBD] = useApi('api/tipo_comentarios'); // los crea el administrador en "Tipos de comentario"
  const TIPOS = Array.isArray(tiposBD) ? tiposBD : [];
  const [tipoId, setTipoId] = useState(null);
  const tipoActual = TIPOS.find((t) => t.id === tipoId) || TIPOS.find((t) => /sugerencia/i.test(t.nombre)) || TIPOS[0];
  const [asunto, setAsunto] = useState('');
  const [mensaje, setMensaje] = useState('');
  const [est, setEst] = useState(5);
  const mios = (coms || []).filter(esMia(usuario)).reverse();
  const pagMios = usePaginacion(mios, { porPaginaInicial: 5 });

  const enviar = async () => {
    if (!mensaje.trim()) { toast('Escribe tu mensaje antes de enviarlo'); return; }
    if (!tipoActual) { toast('No hay tipos de comentario disponibles'); return; }
    try {
      const r = await apiFetch('/api/comentarios', {
        method: 'POST',
        body: JSON.stringify({ tipoId: tipoActual.id, asunto: asunto.trim() || tipoActual.nombre, mensaje: mensaje.trim(), calificacion: est }),
      });
      if (!r.ok) throw new Error();
      setAsunto(''); setMensaje(''); setVersion((v) => v + 1);
      toast('¡Gracias! Recibimos tu mensaje');
    } catch { toast('No se pudo enviar. Revisa que el servidor esté encendido (npm run server)'); }
  };

  return (
    <>
      <h1 className="cl-hi">Cuéntanos qué piensas</h1>
      <p className="cl-lead">Una duda, una queja o una idea: la leemos y te respondemos aquí mismo.</p>
      <div className="cl-cols">
        <section className="cl-panel">
          <h3>Nuevo mensaje</h3>
          <div className="cl-chips">
            {TIPOS.map((t) => <button key={t.id} className="cl-chip" aria-pressed={t.id === tipoActual?.id} onClick={() => setTipoId(t.id)}>{t.nombre}</button>)}
          </div>
          <label htmlFor="cl-asunto">Asunto</label>
          <input className="cl-fld" id="cl-asunto" maxLength={80} value={asunto} onChange={(e) => setAsunto(e.target.value)} />
          <label htmlFor="cl-msg">Tu mensaje</label>
          <textarea className="cl-fld" id="cl-msg" maxLength={500} value={mensaje} onChange={(e) => setMensaje(e.target.value)} placeholder="Escribe aquí (máximo 500 caracteres)" />
          <label>Tu calificación</label>
          <div className="cl-stars">
            {[1, 2, 3, 4, 5].map((n) => (<button key={n} onClick={() => setEst(n)} aria-label={`${n} de 5 estrellas`} aria-pressed={n === est}>{n <= est ? '★' : '☆'}</button>))}
          </div>
          <button className="cl-btn cl-p" onClick={enviar}>Enviar mensaje</button>
        </section>
        <div>
          {error ? <div className="cl-empty">No pudimos cargar tus mensajes.</div>
            : mios.length ? pagMios.itemsPagina.map((c) => (
              <div className="cl-cm" key={c.id}>
                <div className="cl-who"><span>{c.asunto || c.tipo}</span><span className="cl-stars">{estrellas(Number(c.calificacion) || 0)}</span></div>
                <p>{c.mensaje}</p><span className="cl-sm">{c.fecha}</span>
                {c.respuesta ? <div className="cl-rp"><b>Equipo Tecno Cash:</b> {c.respuesta}</div> : <div className="cl-rp">Pendiente de respuesta. Te avisaremos pronto.</div>}
              </div>
            )) : <div className="cl-empty">Aún no has enviado mensajes.</div>}
          <Paginacion {...pagMios.propsPaginacion} opciones={[3, 5, 10]} etiqueta="Mensajes" />
        </div>
      </div>
    </>
  );
}

// ---------- Chatbot ----------
// Usa los pasos que el administrador guarda en MySQL (tabla chat_bot) y, además, respuestas con datos en vivo.
export function Chatbot() {
  const [prods] = useApi('api/productos');
  const [reglas, setReglas] = useState([]);
  const [texto, setTexto] = useState('');
  const [botones, setBotones] = useState([]); // botones del último paso del administrador
  const [chat, setChat] = useState([['b', 'Hola, soy el asistente de Tecno Cash. ¿Qué quieres saber?']]);
  useEffect(() => { cargarReglas().then(setReglas); }, []);

  const RESP = {
    'Disponibilidad': () => (prods || []).map((p) => `${p.nombre}: ${Number(p.stock) > 0 ? p.stock + ' disponibles' : 'agotado'}`).join('. ') + '.',
    'Envíos y pago': () => `El envío cuesta ${pesos(ENVIO)}. Eliges el método de pago al finalizar la compra.`,
    'Horario': () => 'Atendemos de 8 a. m. a 6 p. m.',
  };

  // Primero lo configurado en la base de datos; luego los temas con datos en vivo; al final el "fallback"
  const responder = (q) => {
    const regla = buscarRegla(q, reglas);
    if (regla) return cadenaDePasos(regla, reglas);
    const entrada = normalizar(q);
    if (/(disponib|stock|hay |agotad)/.test(entrada)) return [{ respuesta: RESP['Disponibilidad'](), botones: [] }];
    if (/(envio|domicilio|pago|pagar)/.test(entrada)) return [{ respuesta: RESP['Envíos y pago'](), botones: [] }];
    if (/(horario|hora|atienden|abierto)/.test(entrada)) return [{ respuesta: RESP['Horario'](), botones: [] }];
    const respaldo = reglaFallback(reglas);
    if (respaldo) return cadenaDePasos(respaldo, reglas);
    return [{ respuesta: 'No estoy seguro de haber entendido. Prueba con disponibilidad, envíos y pago, o el horario.', botones: [] }];
  };

  const decir = (k) => { setBotones([]); setChat((c) => [...c, ['u', k], ['b', RESP[k]()]]); };
  const preguntar = (q) => {
    const limpio = String(q).trim();
    if (!limpio) return;
    const pasos = responder(limpio);
    setChat((c) => [...c, ['u', limpio], ...pasos.map((p) => ['b', p.respuesta])]);
    setBotones(pasos[pasos.length - 1].botones || []);
    setTexto('');
  };

  return (
    <>
      <h1 className="cl-hi">Asistente virtual</h1>
      <p className="cl-lead">Pregúntame por disponibilidad, envíos o el horario de atención.</p>
      <section className="cl-panel cl-chat">
        <div className="cl-msgs" aria-live="polite">
          {chat.map(([w, t], i) => <div key={i} className={'cl-m' + (w === 'u' ? ' cl-u' : '')}>{t}</div>)}
        </div>
        <div className="cl-chips">
          {Object.keys(RESP).map((k) => <button key={k} className="cl-chip" onClick={() => decir(k)}>{k}</button>)}
          {botones.map((b) => <button key={b} className="cl-chip" onClick={() => preguntar(b)}>{b}</button>)}
        </div>
        <form onSubmit={(e) => { e.preventDefault(); preguntar(texto); }} style={{ display: 'flex', gap: 8, marginTop: 12 }}>
          <input
            value={texto}
            onChange={(e) => setTexto(e.target.value)}
            placeholder="Escribe tu pregunta..."
            maxLength={200}
            aria-label="Escribe tu pregunta"
            style={{ flex: 1, height: 38, padding: '0 14px', borderRadius: 999, border: '1px solid var(--line)', background: 'var(--s1)', color: 'var(--hi)' }}
          />
          <button type="submit" className="cl-chip" disabled={!texto.trim()}>Enviar</button>
        </form>
      </section>
    </>
  );
}
