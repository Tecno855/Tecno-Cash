import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import Paginacion from '../../components/Paginacion';
import { apiFetch, mensajeError } from '../../services/api';
import { usePaginacion } from '../../hooks/usePaginacion';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';

const SESSION_KEY = 'tecnocash_session';
const API = '/api/proveedor/productos';
const STOCK_BAJO = 10;
const FORMULARIO_VACIO = { codigo: '', nombre: '', categoria: '', precio: '', stock: '', descripcion: '' };

const SECCIONES = [
  {
    title: 'Catálogo de Productos',
    items: [
      { title: 'Registrar producto', icon: 'fa-box-open', view: 'registrar' },
      { title: 'Listar productos', icon: 'fa-list', view: 'listar' },
    ],
  },
  {
    title: 'Pedidos y Suministros',
    items: [
      { title: 'Pedidos de compra', icon: 'fa-file-invoice', to: './gestion_pedidos_proveedor.html' },
      { title: 'Historial de suministros', icon: 'fa-clock-rotate-left', to: './gestion_historial_ventas.html' },
    ],
  },
];

const TITULOS = { inicio: 'Inicio', registrar: 'Registrar Producto', listar: 'Catálogo de Productos' };

const COLORES_ESTADO = {
  Disponible: { background: 'rgba(40,167,69,0.2)', color: '#28a745' },
  Agotado: { background: 'rgba(255,190,60,0.2)', color: '#ffbe3c' },
  Descontinuado: { background: 'rgba(160,170,190,0.2)', color: '#a0aabe' },
};

const CAMPOS = [
  { name: 'codigo', label: 'Código' },
  { name: 'nombre', label: 'Nombre del producto' },
  { name: 'categoria', label: 'Categoría' },
  { name: 'precio', label: 'Precio (COP)', type: 'number', min: '0', step: 'any' },
  { name: 'stock', label: 'Stock inicial', type: 'number', min: '0', step: '1' },
];

const COLUMNAS = ['Código', 'Producto', 'Categoría', 'Precio', 'Stock', 'Estado', 'Acciones'];

const estiloInput = {
  width: '100%', padding: '10px 12px', borderRadius: '6px', border: '1px solid #333',
  background: '#0f1218', color: '#f3f4f7', fontSize: '14px', boxSizing: 'border-box',
};
const estiloEtiqueta = { display: 'block', marginBottom: '6px', fontSize: '13px', color: '#aaa' };
const celda = { padding: '10px' };
const estiloAccion = (borde, color) => ({ background: 'transparent', border: `1px solid ${borde}`, color, borderRadius: '6px', padding: '4px 8px', cursor: 'pointer' });

const aviso = (icon, title, text, extra) => Swal.fire({ icon, title, text, background: '#171b23', color: '#f3f4f7', ...extra });
const exito = (title) => aviso('success', title, undefined, { timer: 1500, showConfirmButton: false });

const formatearPrecio = (valor) =>
  Number.isNaN(Number(valor)) ? '—' : Number(valor).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

const estadoDe = (p) => String(p.estado || 'Disponible').toLowerCase();
const stockInvalido = (v) => v === '' || Number(v) < 0 || !Number.isInteger(Number(v));

// Hace la petición y muestra el error o el éxito. Devuelve true si todo salió bien.
async function llamar(ruta, opciones, tituloError, msgExito) {
  try {
    const res = await apiFetch(ruta, opciones);
    if (!res.ok) {
      aviso('error', tituloError, await mensajeError(res));
      return false;
    }
    if (msgExito) exito(msgExito);
    return true;
  } catch {
    aviso('error', 'Error', 'No se pudo conectar con el servidor.');
    return false;
  }
}

const Encabezado = ({ titulo, texto, children }) => (
  <div className="tc-admin-section-heading">
    <div><h2>{titulo}</h2><p>{texto}</p></div>
    {children}
  </div>
);

const BotonPrimario = ({ icono, children, ...props }) => (
  <button type="button" className="tc-admin-primary-button" {...props}>
    <i className={`fa-solid ${icono}`} /> {children}
  </button>
);

export default function DashboardEmpresaProveedor() {
  const navigate = useNavigate();
  const [sesion, setSesion] = useState(null);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [menuColapsado, setMenuColapsado] = useState(false);
  const [menuMovil, setMenuMovil] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [vista, setVista] = useState('inicio');
  const [busqueda, setBusqueda] = useState('');
  const [formulario, setFormulario] = useState(FORMULARIO_VACIO);
  const [guardando, setGuardando] = useState(false);

  // Sesión
  useEffect(() => {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      if (!raw) return navigate('/inicio_sesion');
      setSesion(JSON.parse(raw));
    } catch (e) {
      console.error('Error al leer la sesión', e);
      navigate('/inicio_sesion');
    }
  }, [navigate]);

  const nombre = sesion?.nombre_completo || sesion?.nombre || 'Empresa';
  const partes = nombre.trim().split(/\s+/);
  const avatar = (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();

  // Productos
  const cargarProductos = () => {
    setCargando(true);
    apiFetch(API)
      .then((res) => { if (!res.ok) throw new Error(); return res.json(); })
      .then((data) => { setError(''); setProductos(Array.isArray(data) ? data : []); })
      .catch(() => setError('No se pudo cargar el catálogo de productos. Verifica que el servidor (npm run server) y MySQL estén encendidos.'))
      .finally(() => setCargando(false));
  };
  useEffect(cargarProductos, []);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return q ? productos.filter((p) => [p.codigo, p.nombre, p.categoria].some((c) => String(c || '').toLowerCase().includes(q))) : productos;
  }, [productos, busqueda]);
  const pag = usePaginacion(filtrados, { porPaginaInicial: 10 });

  const disponibles = productos.filter((p) => estadoDe(p) === 'disponible').length;
  const stockBajo = productos.filter((p) => estadoDe(p) !== 'descontinuado' && Number(p.stock) <= STOCK_BAJO).length;
  const cifra = (n) => (cargando ? '—' : n);

  // Acciones
  const irA = (v) => { setVista(v); setMenuMovil(false); };

  const ejecutar = (item) => {
    if (item.view) irA(item.view);
    else { setMenuMovil(false); window.location.href = item.to; }
  };

  const registrar = async (e) => {
    e.preventDefault();
    const { codigo, nombre: nom, categoria, precio, stock, descripcion } = formulario;
    const reglas = [
      [!codigo.trim() || !nom.trim() || !categoria.trim(), 'Faltan datos', 'Código, nombre y categoría son obligatorios.'],
      [precio === '' || Number(precio) < 0, 'Precio inválido', 'Ingresa un precio igual o mayor a 0.'],
      [stockInvalido(stock), 'Stock inválido', 'Ingresa una cantidad entera igual o mayor a 0.'],
    ];
    const falla = reglas.find((r) => r[0]);
    if (falla) return aviso('warning', falla[1], falla[2]);

    setGuardando(true);
    const ok = await llamar(API, {
      method: 'POST',
      body: JSON.stringify({ codigo: codigo.trim(), nombre: nom.trim(), categoria: categoria.trim(), precio: Number(precio), stock: Number(stock), descripcion: descripcion.trim() }),
    }, 'No se pudo registrar', 'Producto registrado');
    setGuardando(false);
    if (ok) { setFormulario(FORMULARIO_VACIO); cargarProductos(); setVista('listar'); }
  };

  const actualizar = async (p, datos, tituloError, msgExito) => {
    if (await llamar(`${API}/${p.codigo}`, { method: 'PATCH', body: JSON.stringify(datos) }, tituloError, msgExito)) cargarProductos();
  };

  const cambiarEstado = (p, estado) => estado !== p.estado && actualizar(p, { estado }, 'No se pudo cambiar el estado');

  const actualizarStock = async (p) => {
    const { value: stock } = await aviso(undefined, 'Actualizar stock', `${p.nombre}. Stock actual: ${p.stock}.`, {
      input: 'number',
      inputValue: p.stock,
      inputAttributes: { min: 0, step: 1 },
      inputValidator: (v) => (stockInvalido(v) ? 'Ingresa un número entero igual o mayor a 0' : null),
      showCancelButton: true,
      confirmButtonText: 'Guardar',
      cancelButtonText: 'Cancelar',
    });
    if (stock !== undefined) actualizar(p, { stock: Number(stock) }, 'No se pudo guardar', 'Stock actualizado');
  };

  const eliminar = async (p) => {
    const { isConfirmed } = await aviso('warning', '¿Eliminar producto?', `Se eliminará ${p.nombre} del catálogo. Esta acción no se puede deshacer.`, {
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
    });
    if (isConfirmed && (await llamar(`${API}/${p.codigo}`, { method: 'DELETE' }, 'No se pudo eliminar', 'Producto eliminado'))) cargarProductos();
  };

  const cerrarSesion = () => { localStorage.removeItem(SESSION_KEY); navigate('/'); };

  const kpis = [
    ['fa-solid fa-boxes-stacked', 'Total Productos', cifra(productos.length), 'en catálogo'],
    ['fa-regular fa-circle-check', 'Disponibles', cifra(disponibles), 'listos para despacho'],
    ['fa-solid fa-triangle-exclamation', 'Stock bajo', cifra(stockBajo), `${STOCK_BAJO} unidades o menos`],
  ];

  return (
    <div className={`tc-admin ${menuColapsado ? 'tc-admin--collapsed' : ''} ${menuMovil ? 'tc-admin--mobile-open' : ''}`}>
      <aside className="tc-admin-sidebar" aria-label="Menú de empresa proveedora">
        <div className="tc-admin-brand-row">
          <Link to="#" onClick={() => setVista('inicio')} className="tc-admin-brand" aria-label="Tecno Cash, inicio proveedor">
            <span className="tc-admin-brand-mark">EP</span>
            <span className="tc-admin-brand-name">Portal Proveedor</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setMenuColapsado((v) => !v)} aria-label="Contraer menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>
        <nav className="tc-admin-nav">
          <button type="button" className={`tc-admin-nav-link ${vista === 'inicio' ? 'is-active' : ''}`} onClick={() => irA('inicio')}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {SECCIONES.map((s) => (
            <div className="tc-admin-nav-section" key={s.title}>
              <p className="tc-admin-nav-heading">{s.title}</p>
              {s.items.map((item) => (
                <button type="button" key={item.title} className={`tc-admin-nav-link ${item.view === vista ? 'is-active' : ''}`} onClick={() => ejecutar(item)}>
                  <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                </button>
              ))}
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
                  <button type="button" onClick={cerrarSesion}>Cerrar sesión</button>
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
                <Encabezado titulo="Resumen del catálogo" texto="Estado actual de los productos que suministras a la tienda.">
                  <BotonPrimario icono="fa-box-open" onClick={() => setVista('registrar')}>Registrar producto</BotonPrimario>
                </Encabezado>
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
              <div style={{ marginBottom: '20px' }}>
                <BotonPrimario icono="fa-arrow-left" onClick={() => setVista('inicio')} style={{ background: '#333', fontSize: '13px', padding: '6px 12px' }}>
                  Volver al inicio
                </BotonPrimario>
              </div>
              <Encabezado titulo="Registrar nuevo producto" texto="Ingresa los datos del producto para añadirlo a tu catálogo" />

              <form onSubmit={registrar} noValidate style={{ display: 'grid', gap: '16px', marginTop: '15px' }}>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '16px' }}>
                  {CAMPOS.map(({ label, ...props }) => (
                    <div key={props.name}>
                      <label htmlFor={`prod-${props.name}`} style={estiloEtiqueta}>{label}</label>
                      <input
                        id={`prod-${props.name}`}
                        type="text"
                        {...props}
                        value={formulario[props.name]}
                        onChange={(e) => setFormulario({ ...formulario, [props.name]: e.target.value })}
                        style={estiloInput}
                      />
                    </div>
                  ))}
                </div>
                <div>
                  <label htmlFor="prod-descripcion" style={estiloEtiqueta}>Descripción (opcional)</label>
                  <textarea
                    id="prod-descripcion"
                    rows={3}
                    value={formulario.descripcion}
                    onChange={(e) => setFormulario({ ...formulario, descripcion: e.target.value })}
                    style={{ ...estiloInput, resize: 'vertical' }}
                  />
                </div>
                <div>
                  <BotonPrimario icono="fa-floppy-disk" type="submit" disabled={guardando}>
                    {guardando ? 'Guardando...' : 'Guardar producto'}
                  </BotonPrimario>
                </div>
              </form>
            </section>
          )}

          {vista === 'listar' && (
            <section className="tc-admin-panel">
              <Encabezado titulo="Productos Registrados" texto="Listado completo de productos de tu catálogo.">
                <BotonPrimario icono="fa-box-open" onClick={() => setVista('registrar')}>Nuevo producto</BotonPrimario>
              </Encabezado>

              <div style={{ marginTop: '15px' }}>
                <input
                  type="search"
                  value={busqueda}
                  onChange={(e) => setBusqueda(e.target.value)}
                  placeholder="Buscar por código, nombre o categoría"
                  aria-label="Buscar productos"
                  style={{ ...estiloInput, maxWidth: '360px' }}
                />
              </div>

              {error ? (
                <div className="tc-admin-error"><i className="fa-solid fa-triangle-exclamation" /> {error}</div>
              ) : cargando ? (
                <p className="tc-admin-empty">Cargando productos...</p>
              ) : productos.length === 0 ? (
                <p className="tc-admin-empty">No hay productos registrados todavía.</p>
              ) : filtrados.length === 0 ? (
                <p className="tc-admin-empty">Ningún producto coincide con tu búsqueda.</p>
              ) : (
                <div style={{ overflowX: 'auto' }}>
                  <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff', marginTop: '15px' }}>
                    <thead>
                      <tr style={{ borderBottom: '1px solid #444', textAlign: 'left', fontSize: '14px', color: '#aaa' }}>
                        {COLUMNAS.map((c) => <th key={c} style={celda}>{c}</th>)}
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
                            <select
                              value={p.estado}
                              onChange={(e) => cambiarEstado(p, e.target.value)}
                              aria-label={`Estado de ${p.nombre}`}
                              style={{ padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', fontSize: '12px', ...(COLORES_ESTADO[p.estado] || COLORES_ESTADO.Disponible) }}
                            >
                              {Object.keys(COLORES_ESTADO).map((e) => <option key={e} value={e} style={{ background: '#171b23', color: '#f3f4f7' }}>{e}</option>)}
                            </select>
                          </td>
                          <td style={{ ...celda, whiteSpace: 'nowrap' }}>
                            <div style={{ display: 'flex', gap: '6px' }}>
                              <button type="button" title="Actualizar stock" onClick={() => actualizarStock(p)} style={estiloAccion('#444', '#fff')}>
                                <i className="fa-solid fa-boxes-stacked" />
                              </button>
                              <button type="button" title="Eliminar" onClick={() => eliminar(p)} style={estiloAccion('#553', '#ff5f5f')}>
                                <i className="fa-solid fa-trash" />
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                  <Paginacion {...pag.propsPaginacion} etiqueta="Productos" />
                </div>
              )}
            </section>
          )}
        </div>
      </main>
    </div>
  );
}