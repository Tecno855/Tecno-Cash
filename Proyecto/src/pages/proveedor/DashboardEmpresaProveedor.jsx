import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import Paginacion from '../../components/Paginacion';
import PedidosCompraPanel from './PedidosCompraPanel';
import { apiFetch, mensajeError } from '../../services/api';
import { usePaginacion } from '../../hooks/usePaginacion';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';

const SESSION_KEY = 'tecnocash_session';
const API_PRODS = '/api/proveedor/productos';
const API_CATS = '/api/categorias';
const API_PROVS = '/api/proveedor/contactos';
const STOCK_BAJO = 10;
const FORM_PROD = { codigo: '', nombre: '', categoria: '', precio: '', stock: '', descripcion: '', imagen: '' };
const FORM_PROV = { prv_documento: '', prv_nombre: '', prv_apellido: '', prv_correo: '', prv_password: '' };

const SECCIONES = [
  {
    title: 'Catálogo de Productos',
    items: [
      { title: 'Registrar producto', icon: 'fa-box-open', view: 'registrar' },
      { title: 'Listar productos', icon: 'fa-list', view: 'listar' },
    ],
  },
  {
    title: 'Proveedores y Suministros',
    items: [
      { title: 'Ver proveedores', icon: 'fa-address-book', view: 'proveedores' },
      { title: 'Crear proveedor', icon: 'fa-user-plus', view: 'crear_proveedor' },
      { title: 'Pedidos de compra', icon: 'fa-file-invoice', view: 'pedidos' },
      { title: 'Historial de suministros', icon: 'fa-clock-rotate-left', view: 'historial' },
    ],
  },
];

const TITULOS = {
  inicio: 'Inicio', registrar: 'Registrar Producto', listar: 'Catálogo de Productos',
  proveedores: 'Proveedores Registrados', crear_proveedor: 'Crear Proveedor',
  pedidos: 'Pedidos de Compra', historial: 'Historial de Suministros',
};

const COLORES_ESTADO = {
  Disponible: { background: 'rgba(40,167,69,0.2)', color: '#28a745' },
  Agotado: { background: 'rgba(255,190,60,0.2)', color: '#ffbe3c' },
  Descontinuado: { background: 'rgba(160,170,190,0.2)', color: '#a0aabe' },
  Pendiente: { background: 'rgba(90,150,255,0.2)', color: '#5a96ff' },
};
const COLORES_PROV = {
  Disponible: { background: 'rgba(40,167,69,0.2)', color: '#28a745' },
  Ocupado: { background: 'rgba(255,190,60,0.2)', color: '#ffbe3c' },
  'En descanso': { background: 'rgba(160,170,190,0.2)', color: '#a0aabe' },
};

const ESTADOS_EDITABLES = ['Disponible', 'Agotado', 'Descontinuado'];
const CAMPOS_PROD = [
  { name: 'codigo', label: 'Código', placeholder: 'PRO-009' },
  { name: 'nombre', label: 'Nombre del producto' },
  { name: 'precio', label: 'Precio (COP)', type: 'number', min: '0', step: 'any' },
  { name: 'stock', label: 'Stock inicial', type: 'number', min: '0', step: '1' },
];
const CAMPOS_PROV = [
  { name: 'prv_documento', label: 'Documento', type: 'number', placeholder: 'Ej. 1020304050' },
  { name: 'prv_nombre', label: 'Nombre' },
  { name: 'prv_apellido', label: 'Apellido' },
  { name: 'prv_correo', label: 'Correo', type: 'email', placeholder: 'correo@empresa.com' },
  { name: 'prv_password', label: 'Contraseña', type: 'password', placeholder: 'Mínimo 6 caracteres', autoComplete: 'new-password' },
];
const estiloInput = {
  width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #333',
  background: '#0f1218', color: '#f3f4f7', fontSize: '14px', boxSizing: 'border-box',
};
const estiloEtiqueta = { display: 'block', marginBottom: '6px', fontSize: '13px', color: '#aaa' };
const celda = { padding: '10px' };
const estiloAccion = (borde, color) => ({
  background: 'transparent', border: `1px solid ${borde}`, color, borderRadius: '6px', padding: '4px 8px', cursor: 'pointer',
});
const estiloVolver = { background: '#2a3140', color: '#f3f4f7', border: '1px solid #4b5568', fontSize: '13px', padding: '7px 14px' };

const aviso = (icon, title, text, extra) => Swal.fire({ icon, title, text, background: '#171b23', color: '#f3f4f7', ...extra });
const exito = (title) => aviso('success', title, undefined, { timer: 1500, showConfirmButton: false });
const formatearPrecio = (v) =>
  Number.isNaN(Number(v)) ? '—' : Number(v).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });
const estadoDe = (p) => String(p.estado || 'Disponible').toLowerCase();
const stockInvalido = (v) => v === '' || Number(v) < 0 || !Number.isInteger(Number(v));

const leerBase64 = (file) =>
  new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result || ''));
    reader.onerror = () => reject(new Error());
    reader.readAsDataURL(file);
  });

async function llamar(ruta, opciones, tituloError, msgExito) {
  try {
    const res = await apiFetch(ruta, opciones);
    if (!res.ok) return aviso('error', tituloError, await mensajeError(res)), false;
    if (msgExito) exito(msgExito);
    return true;
  } catch {
    return aviso('error', 'Error', 'No se pudo conectar con el servidor.'), false;
  }
}

const Encabezado = ({ titulo, texto, children }) => (
  <div className="tc-admin-section-heading">
    <div><h2>{titulo}</h2><p>{texto}</p></div>
    {children}
  </div>
);

const Boton = ({ icono, children, ...props }) => (
  <button type="button" className="tc-admin-primary-button" {...props}>
    <i className={`fa-solid ${icono}`} /> {children}
  </button>
);

const TablaFeedback = ({ error, cargando, vacio, msgVacio, children }) => {
  if (error) return <div className="tc-admin-error"><i className="fa-solid fa-triangle-exclamation" /> {error}</div>;
  if (cargando) return <p className="tc-admin-empty">Cargando...</p>;
  if (vacio) return <p className="tc-admin-empty">{msgVacio}</p>;
  return children;
};

export default function DashboardEmpresaProveedor() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [productos, setProductos] = useState([]);
  const [categorias, setCategorias] = useState([]);
  const [cargandoCats, setCargandoCats] = useState(false);
  const [errorCats, setErrorCats] = useState('');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [proveedores, setProveedores] = useState([]);
  const [cargandoProvs, setCargandoProvs] = useState(true);
  const [errorProvs, setErrorProvs] = useState('');
  const [menuColapsado, setMenuColapsado] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [vista, setVista] = useState('inicio');
  const [busqueda, setBusqueda] = useState('');
  const [form, setForm] = useState(FORM_PROD);
  const [formProv, setFormProv] = useState(FORM_PROV);
  const [guardando, setGuardando] = useState(false);
  const [guardandoProv, setGuardandoProv] = useState(false);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return navigate('/inicio_sesion');
      setSesion(JSON.parse(raw));
    } catch { navigate('/inicio_sesion'); }
  }, [navigate]);

  const nombre = sesion?.nombre_completo || sesion?.nombre || 'Empresa';
  const partes = nombre.trim().split(/\s+/);
  const avatar = (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();

  const cargarLista = (url, setDatos, setCarg, setErr, msgErr, mapFn) => {
    setCarg(true);
    apiFetch(url)
      .then((r) => { if (!r.ok) throw new Error(); return r.json(); })
      .then((d) => { const arr = Array.isArray(d) ? d : []; setErr(''); setDatos(mapFn ? arr.map(mapFn) : arr); })
      .catch(() => { setDatos([]); setErr(msgErr); })
      .finally(() => setCarg(false));
  };

  const cargarCategorias = () => cargarLista(API_CATS, setCategorias, setCargandoCats, setErrorCats, 'No se pudieron cargar las categorías desde la BD.', (c) => ({ id: c.cat_codigo ?? c.id, nombre: c.cat_nombre ?? c.nombre ?? '' }));
  const cargarProductos = () => cargarLista(API_PRODS, setProductos, setCargando, setError, 'No se pudo cargar el catálogo. Verifica servidor y MySQL.');
  const cargarProveedores = () => cargarLista(API_PROVS, setProveedores, setCargandoProvs, setErrorProvs, 'No se pudieron cargar los proveedores. Verifica servidor y MySQL.');

  useEffect(() => { cargarCategorias(); cargarProductos(); cargarProveedores(); }, []);
  useEffect(() => {
    if (vista === 'proveedores') cargarProveedores();
  }, [vista]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? productos.filter((p) => [p.codigo, p.nombre, p.categoria].some((c) => String(c || '').toLowerCase().includes(q))) : productos;
  }, [productos, busqueda]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10 });
  const pagProvs = usePaginacion(proveedores, { porPaginaInicial: 10 });

  const disponibles = productos.filter((p) => estadoDe(p) === 'disponible').length;
  const stockBajo = productos.filter((p) => estadoDe(p) !== 'descontinuado' && Number(p.stock) <= STOCK_BAJO).length;
  const cifra = (n) => (cargando ? '—' : n);
  const irA = (v) => { setVista(v); setMenuMovil(false); };

  const manejarImagen = async (e) => {
    const file = e.target.files?.[0];
    if (!file) return setForm((prev) => ({ ...prev, imagen: '' }));
    if (!file.type.startsWith('image/')) { e.target.value = ''; return aviso('warning', 'Archivo inválido', 'Selecciona una imagen válida.'); }
    try { const img = await leerBase64(file); setForm((prev) => ({ ...prev, imagen: img })); }
    catch { aviso('error', 'Error', 'No se pudo leer la imagen.'); }
  };

  const registrar = async (e) => {
    e.preventDefault();
    const { codigo, nombre: nom, categoria, precio, stock, descripcion, imagen } = form;
    const regla = [
      [!codigo.trim() || !nom.trim() || !categoria, 'Faltan datos', 'Código, nombre y categoría son obligatorios.'],
      [precio === '' || Number(precio) < 0, 'Precio inválido', 'Ingresa un precio igual o mayor a 0.'],
      [stockInvalido(stock), 'Stock inválido', 'Ingresa una cantidad entera igual o mayor a 0.'],
    ].find((r) => r[0]);
    if (regla) return aviso('warning', regla[1], regla[2]);

    setGuardando(true);
    const ok = await llamar(API_PRODS, {
      method: 'POST',
      body: JSON.stringify({ codigo: codigo.trim(), nombre: nom.trim(), categoria: Number(categoria), cat_codigo: Number(categoria), precio: Number(precio), stock: Number(stock), descripcion: descripcion.trim(), imagen, pro_imagen: imagen }),
    }, 'No se pudo registrar', 'Producto registrado: la tienda lo revisará para publicarlo');
    setGuardando(false);
    if (ok) { setForm(FORM_PROD); cargarProductos(); setVista('listar'); }
  };

  const crearProveedor = async (e) => {
    e.preventDefault();
    const { prv_documento, prv_nombre, prv_apellido, prv_correo, prv_password } = formProv;
const docNum = Number(String(prv_documento).trim());
const regla = [
  [!String(prv_documento).trim() || !Number.isInteger(docNum) || docNum <= 0, 'Documento inválido', 'Ingresa un número de documento válido.'],
  [!prv_nombre.trim() || !prv_apellido.trim(), 'Faltan datos', 'Nombre y apellido son obligatorios.'],
  [!prv_correo.trim() || !prv_correo.includes('@'), 'Correo inválido', 'Ingresa un correo electrónico válido.'],
  [!prv_password || prv_password.length < 6, 'Contraseña inválida', 'La contraseña debe tener al menos 6 caracteres.'],
].find((r) => r[0]);
if (regla) return aviso('warning', regla[1], regla[2]);

setGuardandoProv(true);
const ok = await llamar(API_PROVS, {
  method: 'POST',
  body: JSON.stringify({
    prv_documento: docNum,
    prv_nombre: prv_nombre.trim(),
    prv_apellido: prv_apellido.trim(),
    prv_correo: prv_correo.trim(),
    prv_password,
    epr_id: sesion?.id ?? sesion?.epr_id,
    prv_estado: 'Disponible',
  }),
}, 'No se pudo crear', 'Proveedor creado con estado Disponible');
    setGuardandoProv(false);
    if (ok) { setFormProv(FORM_PROV); cargarProveedores(); setVista('proveedores'); }
  };

  const actualizarProd = async (p, datos, tituloError, msgExito) => {
    if (await llamar(`${API_PRODS}/${encodeURIComponent(p.codigo)}`, { method: 'PATCH', body: JSON.stringify(datos) }, tituloError, msgExito)) cargarProductos();
  };

  const actualizarStock = async (p) => {
    const { value: stock } = await aviso(undefined, 'Actualizar stock', `${p.nombre}. Stock actual: ${p.stock}.`, {
      input: 'number', inputValue: p.stock, inputAttributes: { min: 0, step: 1 },
      inputValidator: (v) => (stockInvalido(v) ? 'Ingresa un número entero igual o mayor a 0' : null),
      showCancelButton: true, confirmButtonText: 'Guardar', cancelButtonText: 'Cancelar',
    });
    if (stock !== undefined) actualizarProd(p, { stock: Number(stock) }, 'No se pudo guardar', 'Stock actualizado');
  };

  const confirmarEliminar = async (titulo, texto, url, msgExito, recargar) => {
    const { isConfirmed } = await aviso('warning', titulo, texto, { showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar', confirmButtonColor: '#ff5f5f' });
    if (isConfirmed && (await llamar(url, { method: 'DELETE' }, 'No se pudo eliminar', msgExito))) recargar();
  };

  const kpis = [
    ['fa-solid fa-boxes-stacked', 'Total Productos', cifra(productos.length), 'en catálogo'],
    ['fa-regular fa-circle-check', 'Disponibles', cifra(disponibles), 'listos para despacho'],
    ['fa-solid fa-triangle-exclamation', 'Stock bajo', cifra(stockBajo), `${STOCK_BAJO} unidades o menos`],
  ];

  const renderCampos = (lista, estado, setEstado, prefijo) => (
    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
      {lista.map(({ label, ...props }) => (
        <div key={props.name}>
          <label htmlFor={`${prefijo}-${props.name}`} style={estiloEtiqueta}>{label}</label>
          <input id={`${prefijo}-${props.name}`} type="text" {...props} value={estado[props.name]}
            onChange={(e) => setEstado({ ...estado, [props.name]: e.target.value })} style={estiloInput} />
        </div>
      ))}
    </div>
  );

  return (
    <div className={`tc-admin ${menuColapsado ? 'tc-admin--collapsed' : ''} ${menuMovil ? 'tc-admin--mobile-open' : ''}`}>
      <aside className="tc-admin-sidebar" aria-label="Menú de empresa proveedora">
        <div className="tc-admin-brand-row">
          <Link to="#" onClick={() => setVista('inicio')} className="tc-admin-brand">
            <span className="tc-admin-brand-mark">EP</span>
            <span className="tc-admin-brand-name">Portal Proveedor</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setMenuColapsado((v) => !v)} aria-label="Contraer menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>
        <nav className="tc-admin-nav" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'flex-start', alignItems: 'stretch', flex: '1 1 auto', height: 'auto', maxHeight: 'none', overflowY: 'auto', gap: '2px', padding: '8px 10px' }}>
          <button type="button" className={`tc-admin-nav-link ${vista === 'inicio' ? 'is-active' : ''}`} style={{ margin: 0, padding: '8px 10px', width: '100%' }} onClick={() => irA('inicio')}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {SECCIONES.map((s) => (
            <div className="tc-admin-nav-section" key={s.title} style={{ margin: '8px 0 0', padding: 0 }}>
              <p className="tc-admin-nav-heading" style={{ margin: '0 0 3px', padding: '0 10px', fontSize: '11px' }}>{s.title}</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                {s.items.map((item) => (
                  <button type="button" key={item.title} className={`tc-admin-nav-link ${item.view === vista ? 'is-active' : ''}`} style={{ margin: 0, padding: '8px 10px', width: '100%' }} onClick={() => irA(item.view)}>
                    <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>
        <div className="tc-admin-sidebar-foot"><span className="tc-admin-status-dot" /> Módulo de Proveedores</div>
      </aside>

      <button type="button" className="tc-admin-veil" aria-label="Cerrar menú" onClick={() => setMenuMovil(false)} />

      <main className="tc-admin-main">
        <header className="tc-admin-topbar">
          <button type="button" className="tc-admin-icon-button tc-admin-mobile-menu" onClick={() => setMenuMovil(true)} aria-label="Abrir menú">
            <i className="fa-solid fa-bars" />
          </button>
          <div className="tc-admin-page-title"><span>{TITULOS[vista]}</span><small>Panel de Empresa Proveedora</small></div>
          <div className="tc-admin-topbar-actions">
            <div className="tc-admin-profile-wrap">
              <button type="button" className="tc-admin-profile" onClick={() => setPerfilAbierto((v) => !v)} aria-expanded={perfilAbierto}>
                <span className="tc-admin-avatar">{avatar}</span>
                <span className="tc-admin-profile-copy"><strong>{nombre}</strong><small>{sesion?.rol || 'Empresa Proveedor'}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-admin-profile-menu">
                  <button type="button" onClick={() => { setPerfilAbierto(false); navigate('/'); }}>Ver tienda</button>
                  <button type="button" onClick={() => { localStorage.removeItem(SESSION_KEY); navigate('/'); }}>Cerrar sesión</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-admin-content">
          {vista === 'inicio' && (
            <>
              <section className="tc-admin-welcome">
                <div>
                  <p className="tc-admin-eyebrow">CONTROL DE SUMINISTROS</p>
                  <h1>¡Hola, {nombre}!</h1>
                  <p>Administra tu catálogo, controla el inventario disponible y supervisa los pedidos de suministro.</p>
                </div>
                <span className="tc-admin-welcome-icon"><i className="fa-solid fa-boxes-packing" /></span>
              </section>
              <section className="tc-admin-inventory" aria-label="Indicadores de catálogo">
                <Encabezado titulo="Resumen del catálogo" texto="Estado actual de los productos que suministras a la tienda." />
                <div className="tc-admin-kpis">
                  {kpis.map(([icono, etiqueta, valor, pista]) => (
                    <button type="button" key={etiqueta} className="tc-admin-kpi" onClick={() => setVista('listar')}>
                      <span className="tc-admin-kpi-icon"><i className={icono} /></span>
                      <span className="tc-admin-kpi-label">{etiqueta}</span>
                      <strong>{valor}</strong>
                      <small>{pista}</small>
                    </button>
                  ))}
                </div>
              </section>
            </>
          )}

          {vista === 'registrar' && (
            <section className="tc-admin-panel" style={{ maxWidth: '650px', margin: '0 auto' }}>
              <div style={{ marginBottom: '20px' }}><Boton icono="fa-arrow-left" onClick={() => setVista('inicio')} style={estiloVolver}>Volver al inicio</Boton></div>
              <Encabezado titulo="Registrar nuevo producto" texto="Ingresa los datos del producto para añadirlo a tu catálogo" />
              <form onSubmit={registrar} noValidate style={{ display: 'grid', gap: '16px', marginTop: '15px' }}>
                {renderCampos(CAMPOS_PROD, form, setForm, 'prod')}
                <div>
                  <label htmlFor="prod-categoria" style={estiloEtiqueta}>Categoría</label>
                  <select id="prod-categoria" value={form.categoria} disabled={cargandoCats} onChange={(e) => setForm({ ...form, categoria: e.target.value })} style={estiloInput}>
                    <option value="">{cargandoCats ? 'Cargando categorías...' : 'Selecciona una categoría'}</option>
                    {categorias.map((c) => <option key={c.id} value={c.id}>{c.nombre}</option>)}
                  </select>
                  {errorCats && <small style={{ color: '#ffbe3c', display: 'block', marginTop: '4px' }}>{errorCats}</small>}
                </div>
                <div>
                  <label htmlFor="prod-imagen" style={estiloEtiqueta}>Imagen del producto</label>
                  <input id="prod-imagen" type="file" accept="image/*" onChange={manejarImagen} style={estiloInput} />
                  {form.imagen && <img src={form.imagen} alt="Vista previa" style={{ marginTop: '10px', maxHeight: '120px', borderRadius: '6px', border: '1px solid #333' }} />}
                </div>
                <div>
                  <label htmlFor="prod-descripcion" style={estiloEtiqueta}>Descripción (opcional)</label>
                  <textarea id="prod-descripcion" rows={3} value={form.descripcion} onChange={(e) => setForm({ ...form, descripcion: e.target.value })} style={{ ...estiloInput, resize: 'vertical' }} />
                </div>
                <div><Boton icono="fa-floppy-disk" type="submit" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar producto'}</Boton></div>
              </form>
            </section>
          )}

          {vista === 'crear_proveedor' && (
            <section className="tc-admin-panel" style={{ maxWidth: '650px', margin: '0 auto' }}>
              <div style={{ marginBottom: '20px' }}><Boton icono="fa-arrow-left" onClick={() => setVista('inicio')} style={estiloVolver}>Volver al inicio</Boton></div>
              <Encabezado titulo="Crear proveedor" texto="Registra una persona de contacto o proveedor vinculada a tu empresa." />
              <form onSubmit={crearProveedor} noValidate style={{ display: 'grid', gap: '16px', marginTop: '15px' }}>
                {renderCampos(CAMPOS_PROV, formProv, setFormProv, 'prov')}
                <div><Boton icono="fa-user-plus" type="submit" disabled={guardandoProv}>{guardandoProv ? 'Guardando...' : 'Crear proveedor'}</Boton></div>
              </form>
            </section>
          )}

          {vista === 'proveedores' && (
            <section className="tc-admin-panel">
              <Encabezado titulo="Proveedores Registrados" texto="Listado de proveedores asociados a tu empresa.">
                <Boton icono="fa-user-plus" onClick={() => setVista('crear_proveedor')}>Crear proveedor</Boton>
              </Encabezado>
              <TablaFeedback error={errorProvs} cargando={cargandoProvs} vacio={proveedores.length === 0} msgVacio="No hay proveedores registrados todavía.">
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff', marginTop: '15px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #444', textAlign: 'left', fontSize: '14px', color: '#aaa' }}>
                        {['Documento', 'Nombre y Apellido', 'Correo', 'Estado', 'Acciones'].map((c) => <th key={c} style={celda}>{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {pagProvs.itemsPagina.map((prv, i) => (
                        <tr key={prv.prv_documento || i} style={{ borderBottom: '1px solid #222', fontSize: '14px' }}>
                          <td style={celda}>{prv.prv_documento}</td>
                          <td style={celda}>{prv.prv_nombre} {prv.prv_apellido}</td>
                          <td style={celda}>{prv.prv_correo}</td>
                          <td style={celda}>
                            <select value={prv.prv_estado || 'Disponible'} aria-label={`Estado de ${prv.prv_nombre}`}
                              onChange={async (e) => { if (e.target.value !== prv.prv_estado && await llamar(`${API_PROVS}/${prv.prv_documento}`, { method: 'PATCH', body: JSON.stringify({ prv_estado: e.target.value }) }, 'No se pudo cambiar el estado')) cargarProveedores(); }}
                              style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', fontSize: '12px', ...(COLORES_PROV[prv.prv_estado] || COLORES_PROV.Disponible) }}>
                              {['Disponible', 'Ocupado', 'En descanso'].map((e) => <option key={e} value={e} style={{ background: '#171b23', color: '#f3f4f7' }}>{e}</option>)}
                            </select>
                          </td>
                          <td style={{ ...celda, whiteSpace: 'nowrap' }}>
                            <button type="button" title="Eliminar" onClick={() => confirmarEliminar('¿Eliminar proveedor?', `Se eliminará a ${prv.prv_nombre} ${prv.prv_apellido}.`, `${API_PROVS}/${prv.prv_documento}`, 'Proveedor eliminado', cargarProveedores)} style={estiloAccion('#553', '#ff5f5f')}>
                              <i className="fa-solid fa-trash" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Paginacion {...pagProvs.propsPaginacion} etiqueta="Proveedores" />
                </div>
              </TablaFeedback>
            </section>
          )}

          {vista === 'listar' && (
            <section className="tc-admin-panel">
              <Encabezado titulo="Productos Registrados" texto="Listado completo de productos de tu catálogo.">
                <Boton icono="fa-box-open" onClick={() => setVista('registrar')}>Nuevo producto</Boton>
              </Encabezado>
              <div style={{ marginTop: '15px' }}>
                <input type="search" value={busqueda} onChange={(e) => setBusqueda(e.target.value)} placeholder="Buscar por código, nombre o categoría" aria-label="Buscar productos" style={{ ...estiloInput, maxWidth: '360px' }} />
              </div>
              <TablaFeedback error={error} cargando={cargando} vacio={filtrados.length === 0} msgVacio={productos.length === 0 ? 'No hay productos registrados todavía.' : 'Ningún producto coincide con tu búsqueda.'}>
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff', marginTop: '15px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #444', textAlign: 'left', fontSize: '14px', color: '#aaa' }}>
                        {['Código', 'Producto', 'Categoría', 'Precio', 'Stock', 'Estado', 'Acciones'].map((c) => <th key={c} style={celda}>{c}</th>)}
                      </tr>
                    </thead>
                    <tbody>
                      {pag.itemsPagina.map((p, i) => (
                        <tr key={p.id || p.codigo || i} style={{ borderBottom: '1px solid #222', fontSize: '14px' }}>
                          <td style={celda}>{p.codigo}</td>
                          <td style={celda}>{p.nombre}</td>
                          <td style={celda}>{p.categoria}</td>
                          <td style={{ ...celda, whiteSpace: 'nowrap' }}>{formatearPrecio(p.precio)}</td>
                          <td style={{ ...celda, color: Number(p.stock) <= STOCK_BAJO ? '#ffbe3c' : '#fff' }}>{p.stock}</td>
                          <td style={celda}>
                            <select value={p.estado} aria-label={`Estado de ${p.nombre}`}
                              onChange={(e) => e.target.value !== p.estado && e.target.value !== 'Pendiente' && actualizarProd(p, { estado: e.target.value }, 'No se pudo cambiar el estado')}
                              style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', fontSize: '12px', ...(COLORES_ESTADO[p.estado] || COLORES_ESTADO.Disponible) }}>
                              {(p.estado === 'Pendiente' ? ['Pendiente'] : ESTADOS_EDITABLES).map((e) => <option key={e} value={e} style={{ background: '#171b23', color: '#f3f4f7' }}>{e}</option>)}
                            </select>
                          </td>
                          <td style={{ ...celda, whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button type="button" title="Actualizar stock" onClick={() => actualizarStock(p)} style={estiloAccion('#444', '#fff')}><i className="fa-solid fa-boxes-stacked" /></button>
                              <button type="button" title="Eliminar" onClick={() => confirmarEliminar('¿Eliminar producto?', `Se eliminará ${p.nombre} del catálogo.`, `${API_PRODS}/${encodeURIComponent(p.codigo)}`, 'Producto eliminado', cargarProductos)} style={estiloAccion('#553', '#ff5f5f')}><i className="fa-solid fa-trash" /></button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Paginacion {...pag.propsPaginacion} etiqueta="Productos" />
                </div>
              </TablaFeedback>
            </section>
          )}

          {(vista === 'pedidos' || vista === 'historial') && (
            <PedidosCompraPanel
              titulo={vista === 'pedidos' ? 'Pedidos de compra' : 'Historial de suministros'}
              subtitulo={
                vista === 'pedidos'
                  ? 'Pedidos que la tienda le hizo a tu empresa. Asigna cada uno a uno de tus proveedores registrados; él actualizará el estado desde "Despachos".'
                  : 'Pedidos que ya fueron completados o cancelados.'
              }
              soloEnProceso={vista === 'pedidos'}
              modo={vista === 'pedidos' ? 'asignar' : 'lectura'}
            />
          )}
        </div>
      </main>
    </div>
  );
}