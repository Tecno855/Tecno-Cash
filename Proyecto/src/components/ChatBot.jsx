import React, { useEffect, useRef, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import '../style/components/chatbot.css';
import { buscarRegla, cadenaDePasos, cargarReglas, reglaFallback } from '../utils/chatbotReglas';

const EMPRESA = {
  nombre: 'TecnoCash',
  horario: 'Lunes a viernes: 8:00 a. m. – 6:00 p. m.\nSábados: 9:00 a. m. – 1:00 p. m.\nDomingos y festivos: cerrado',
  whatsapp: '',
  correo: '',
  mediosPago: 'Tarjeta débito o crédito, PSE y transferencia',
  tiempoEntrega: '1 a 3 días hábiles',
  garantia: '30 días por defectos de fábrica',
};

const RUTAS = {
  catalogo: '/catalogo',
  carrito: '/carrito',
  login: '/inicio_sesion',
  registro: '/registro',
  comentarios: '/VisualizarComentarios',
};

const RUTAS_OCULTAS = ['/administrador', '/dashboard', '/gestion', '/cliente/chatbot', '/inicio_sesion', '/registro', '/login'];

const contactoAcciones = [
  ...(EMPRESA.whatsapp ? [{ texto: 'Chatear por WhatsApp', href: `https://wa.me/${EMPRESA.whatsapp}` }] : []),
  ...(EMPRESA.correo ? [{ texto: 'Enviar correo', href: `mailto:${EMPRESA.correo}` }] : []),
  { texto: 'Canal de WhatsApp', href: 'https://whatsapp.com/channel/0029VbBy3LC9Gv7LvocQv733' },
  { texto: 'Instagram', href: 'https://www.instagram.com/tecnocash_?rpxt=MWdlMnV4Mmc5bHhtcA==' },
  { texto: 'TikTok', href: 'https://www.tiktok.com/@tecnoflash.co?_r=1&_t=ZS-9BlPKBnz3B9' },
];

const INTENCIONES = [
  { id: 'saludo', claves: ['hola', 'buenas', 'hey', 'saludos'], respuesta: `¡Hola! Soy el asistente virtual de ${EMPRESA.nombre}. Elige un tema o escribe tu pregunta.` },
  { id: 'horario', chip: 'Horario de atención', claves: ['horario', 'hora', 'abierto', 'abren', 'cierran', 'atienden', 'atencion', 'dias'], respuesta: `Nuestro horario de atención es:\n${EMPRESA.horario}\n\nLa tienda en línea está disponible las 24 horas.` },
  { id: 'comprar', chip: 'Cómo comprar', claves: ['comprar', 'compra', 'pedido', 'pedir', 'ordenar', 'proceso'], respuesta: 'Comprar es sencillo:\n1. Elige tu producto en el catálogo.\n2. Agrégalo al carrito.\n3. Revisa tu carrito y completa el formulario de pago.', acciones: [{ texto: 'Ver catálogo', ruta: RUTAS.catalogo }, { texto: 'Ir al carrito', ruta: RUTAS.carrito }] },
  { id: 'productos', claves: ['producto', 'productos', 'vendes', 'audifonos', 'celular', 'celulares', 'tablet', 'tablets', 'catalogo', 'disponible'], respuesta: 'Vendemos audífonos, celulares y tablets. Mira todo lo disponible en el catálogo.', acciones: [{ texto: 'Ver catálogo', ruta: RUTAS.catalogo }] },
  { id: 'pagos', chip: 'Medios de pago', claves: ['pago', 'pagos', 'pagar', 'tarjeta', 'pse', 'transferencia', 'nequi', 'daviplata', 'precio', 'cuotas'], respuesta: `Medios de pago disponibles: ${EMPRESA.mediosPago}.\n\nElige el que prefieras al final de tu compra.` },
  { id: 'envios', chip: 'Envíos', claves: ['envio', 'envios', 'domicilio', 'entrega', 'demora', 'tarda', 'llega', 'despacho', 'cobertura'], respuesta: `Entregamos a domicilio. El tiempo estimado es de ${EMPRESA.tiempoEntrega}.\n\nEl costo de envío depende de tu zona.` },
  { id: 'garantia', chip: 'Garantía', claves: ['garantia', 'falla', 'danado', 'defecto', 'defectuoso', 'funciona', 'reparar', 'soporte'], respuesta: `Nuestros productos tienen garantía de ${EMPRESA.garantia}.\n\nSi presenta una falla, contáctanos con tu número de pedido y una foto o video.`, acciones: contactoAcciones.slice(0, 2) },
  { id: 'devoluciones', claves: ['devolucion', 'devolver', 'cambio', 'cambiar', 'reembolso', 'equivocado', 'cancelar'], respuesta: 'Si el producto llegó equivocado o con falla, escríbenos con tu número de pedido para indicarte el proceso.', acciones: contactoAcciones.slice(0, 2) },
  { id: 'cuenta', chip: 'Mi cuenta', claves: ['cuenta', 'registro', 'registrar', 'login', 'contrasena', 'clave', 'ingresar', 'usuario'], respuesta: 'Con una cuenta puedes comprar más rápido. Puedes crearla o iniciar sesión aquí:', acciones: [{ texto: 'Iniciar sesión', ruta: RUTAS.login }, { texto: 'Crear cuenta', ruta: RUTAS.registro }] },
  { id: 'comentarios', claves: ['comentario', 'opiniones', 'reseñas', 'resenas', 'calificacion', 'experiencias'], respuesta: 'Puedes leer lo que opinan otros clientes en la sección de comentarios.', acciones: [{ texto: 'Ver comentarios', ruta: RUTAS.comentarios }] },
  { id: 'contacto', chip: 'Contacto', claves: ['contacto', 'telefono', 'whatsapp', 'correo', 'email', 'asesor', 'persona', 'humano', 'hablar', 'ayuda', 'redes', 'ubicacion', 'direccion'], respuesta: 'Atendemos principalmente en línea. Para hablar con una persona, usa alguno de estos canales:', acciones: contactoAcciones },
  { id: 'gracias', claves: ['gracias', 'listo', 'perfecto', 'excelente', 'ok', 'vale', 'chao', 'adios'], respuesta: '¡Con gusto! Si necesitas algo más, aquí estaré.' },
];

const CHIPS = INTENCIONES.filter((i) => i.chip);
const NO_ENTENDI = { respuesta: 'No estoy seguro de haber entendido. Elige uno de los temas o contáctanos.', acciones: contactoAcciones };

const normalizar = (t) =>
  t.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9\s]/g, ' ').trim();

const buscarIntencion = (texto) => {
  const entrada = normalizar(texto);
  return INTENCIONES.find((int) => int.claves.some((c) => entrada.includes(normalizar(c)))) || null;
};

export default function ChatBot() {
  const { pathname } = useLocation();
  const navigate = useNavigate();
  const [abierto, setAbierto] = useState(false);
  const [escribiendo, setEscribiendo] = useState(false);
  const [texto, setTexto] = useState('');
  const [reglas, setReglas] = useState([]); // pasos del chat bot guardados en MySQL
  const [mensajes, setMensajes] = useState([{ id: 0, de: 'bot', texto: `¡Hola! Soy el asistente virtual de ${EMPRESA.nombre}. ¿En qué te puedo ayudar?` }]);

  const listaRef = useRef(null);
  const inputRef = useRef(null);
  const timerRef = useRef(null);
  const contadorRef = useRef(1);

  useEffect(() => () => clearTimeout(timerRef.current), []);
  useEffect(() => { cargarReglas().then(setReglas); }, []);
  useEffect(() => {
    if (listaRef.current) listaRef.current.scrollTop = listaRef.current.scrollHeight;
  }, [mensajes, escribiendo, abierto]);

  useEffect(() => {
    if (!abierto) return;
    inputRef.current?.focus();
    const onKey = (e) => e.key === 'Escape' && setAbierto(false);
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [abierto]);

  if (RUTAS_OCULTAS.some((p) => pathname.toLowerCase().startsWith(p))) return null;

  const agregar = (msg) => setMensajes((prev) => [...prev, { id: contadorRef.current++, ...msg }]);

  const enviar = (contenido, intencionForzada) => {
    const limpio = contenido.trim();
    if (!limpio || escribiendo) return;

    agregar({ de: 'yo', texto: limpio });
    setTexto('');
    setEscribiendo(true);

    // Orden de respuesta: lo que configuró el administrador, luego los temas fijos y por último el "fallback"
    const mostrar = (pasos, i = 0) => {
      const paso = pasos[i];
      agregar({ de: 'bot', texto: paso.respuesta, acciones: paso.acciones, botones: paso.botones });
      if (i + 1 < pasos.length) timerRef.current = setTimeout(() => mostrar(pasos, i + 1), 700);
      else setEscribiendo(false);
    };

    timerRef.current = setTimeout(() => {
      if (intencionForzada) return mostrar([{ respuesta: intencionForzada.respuesta, acciones: intencionForzada.acciones }]);
      const regla = buscarRegla(limpio, reglas);
      if (regla) return mostrar(cadenaDePasos(regla, reglas));
      const fija = buscarIntencion(limpio);
      if (fija) return mostrar([{ respuesta: fija.respuesta, acciones: fija.acciones }]);
      const respaldo = reglaFallback(reglas);
      if (respaldo) return mostrar(cadenaDePasos(respaldo, reglas));
      return mostrar([{ respuesta: NO_ENTENDI.respuesta, acciones: NO_ENTENDI.acciones }]);
    }, 600);
  };

  return (
    <div className="tc-chat">
      {abierto && (
        <section className="tc-chat__panel" role="dialog" aria-label={`Asistente de ${EMPRESA.nombre}`}>
          <header className="tc-chat__header">
            <div className="tc-chat__avatar" aria-hidden="true"><i className="fa-solid fa-headset"></i></div>
            <div className="tc-chat__titulos">
              <strong>Asistente de {EMPRESA.nombre}</strong>
              <span>Respuestas automáticas</span>
            </div>
            <button type="button" className="tc-chat__cerrar" onClick={() => setAbierto(false)} aria-label="Cerrar chat">
              <i className="fa-solid fa-xmark"></i>
            </button>
          </header>

          <div className="tc-chat__lista" ref={listaRef} aria-live="polite">
            {mensajes.map((m) => (
              <div key={m.id} className={`tc-chat__fila tc-chat__fila--${m.de}`}>
                <div className={`tc-chat__burbuja tc-chat__burbuja--${m.de}`}>{m.texto}</div>
                {m.botones?.length > 0 && (
                  <div className="tc-chat__acciones">
                    {m.botones.map((b) => (
                      <button key={b} type="button" className="tc-chat__accion" disabled={escribiendo} onClick={() => enviar(b)}>
                        {b}
                      </button>
                    ))}
                  </div>
                )}
                {m.acciones?.length > 0 && (
                  <div className="tc-chat__acciones">
                    {m.acciones.map((a) => (
                      <a
                        key={a.texto}
                        className="tc-chat__accion"
                        {...(a.href ? { href: a.href, target: '_blank', rel: 'noreferrer' } : { onClick: () => { navigate(a.ruta); setAbierto(false); } })}
                      >
                        {a.texto}
                      </a>
                    ))}
                  </div>
                )}
              </div>
            ))}
            {escribiendo && (
              <div className="tc-chat__fila tc-chat__fila--bot">
                <div className="tc-chat__burbuja tc-chat__burbuja--bot tc-chat__escribiendo" aria-label="Escribiendo">
                  <span /><span /><span />
                </div>
              </div>
            )}
          </div>

          <div className="tc-chat__chips" role="group" aria-label="Temas frecuentes">
            {CHIPS.map((c) => (
              <button key={c.id} type="button" className="tc-chat__chip" onClick={() => enviar(c.chip, c)} disabled={escribiendo}>
                {c.chip}
              </button>
            ))}
          </div>

          <form className="tc-chat__form" onSubmit={(e) => { e.preventDefault(); enviar(texto); }}>
            <input
              ref={inputRef}
              type="text"
              value={texto}
              onChange={(e) => setTexto(e.target.value)}
              placeholder="Escribe tu pregunta..."
              maxLength={200}
              aria-label="Escribe tu pregunta"
            />
            <button type="submit" disabled={!texto.trim() || escribiendo} aria-label="Enviar mensaje">
              <i className="fa-solid fa-paper-plane"></i>
            </button>
          </form>
        </section>
      )}

      <button
        type="button"
        className="tc-chat__boton"
        onClick={() => setAbierto((v) => !v)}
        aria-label={abierto ? 'Cerrar chat de ayuda' : 'Abrir chat de ayuda'}
        aria-expanded={abierto}
      >
        <i className={abierto ? 'fa-solid fa-xmark' : 'fa-solid fa-comment-dots'}></i>
      </button>
    </div>
  );
}