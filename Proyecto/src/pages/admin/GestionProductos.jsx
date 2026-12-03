import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_PRODUCTOS = '/api/productos';
const API_CATEGORIAS = '/api/categorias';
const API_MARCAS = '/api/marcas';
const STOCK_BAJO = 5;
const IMAGEN_MAX_MB = 5;
const IMAGEN_MAX_LADO = 800;

const FORM_VACIO = {
  codigo: '', nombre: '', categoria: '', marca: '',
  precio: '', stock: '', descripcion: '', imagen: '', estado: 'Activo',
};

const fmtPrecio = (v) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(v) || 0);
const fmtCompacto = (v) => new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', notation: 'compact', maximumFractionDigits: 1 }).format(Number(v) || 0);

const swalBase = { background: '#0d0d12', color: '#f3f4f7' };
const swalOk = (title) => Swal.fire({ icon: 'success', title, timer: 1500, showConfirmButton: false, ...swalBase });
const swalErr = (text, title = 'Error') => Swal.fire({ icon: 'error', title, text, ...swalBase });
const swalWarn = (title, text) => Swal.fire({ icon: 'warning', title, text, ...swalBase });

const archivoABase64 = (archivo) => new Promise((resolve, reject) => {
  const lector = new FileReader();
  lector.onerror = () => reject(new Error('No se pudo leer el archivo'));
  lector.onload = () => {
    const img = new Image();
    img.onerror = () => reject(new Error('Imagen no válida'));
    img.onload = () => {
      const escala = Math.min(1, IMAGEN_MAX_LADO / Math.max(img.width, img.height));
      const c = document.createElement('canvas');
      c.width = Math.round(img.width * escala);
      c.height = Math.round(img.height * escala);
      const ctx = c.getContext('2d');
      ctx.fillStyle = '#fff';
      ctx.fillRect(0, 0, c.width, c.height);
      ctx.drawImage(img, 0, 0, c.width, c.height);
      resolve(c.toDataURL('image/jpeg', 0.85));
    };
    img.src = lector.result;
  };
  lector.readAsDataURL(archivo);
});

const coincideRapido = (p, filtro) => {
  const stock = Number(p.stock) || 0;
  const estado = p.estado || 'Activo';
  switch (filtro) {
    case 'activo':   return estado === 'Activo';
    case 'inactivo': return estado === 'Inactivo';
    case 'bajo':     return stock > 0 && stock <= STOCK_BAJO;
    case 'agotado':  return stock === 0;
    default:         return true;
  }
};

const COLUMNAS = [
  {
    titulo: 'Imagen',
    render: (p) => p.imagen
      ? <img src={p.imagen} alt={p.nombre} className="gp-thumb" loading="lazy" />
      : <div className="gp-thumb gp-thumb-empty" title="Sin imagen"><i className="bi bi-image" /></div>,
  },
  { titulo: 'Código', className: 'gp-mono', render: (p) => p.codigo },
  { titulo: 'Nombre', className: 'gp-name', render: (p) => p.nombre },
  { titulo: 'Categoría', render: (p) => p.categoria },
  { titulo: 'Marca', render: (p) => p.marca || '—' },
  { titulo: 'Precio', render: (p) => fmtPrecio(p.precio) },
  {
    titulo: 'Stock',
    render: (p) => {
      const stock = Number(p.stock) || 0;
      const critico = stock <= STOCK_BAJO;
      return (
        <>
          <span className={critico ? 'gp-stock-low' : ''}>{p.stock}</span>
          {critico && <small className="gp-stock-tag">{stock === 0 ? 'Agotado' : 'Stock bajo'}</small>}
        </>
      );
    },
  },
  { titulo: 'Estado', render: (p) => <Badge estado={p.estado} /> },
];

function Kpi({ activo, onClick, icono, label, valor, hint, variante = '', estatico }) {
  const Tag = estatico ? 'div' : 'button';
  return (
    <Tag className={`gp-kpi ${variante} ${activo ? 'is-active' : ''}`} onClick={onClick}>
      <span className="gp-kpi-icon"><i className={`bi ${icono}`} /></span>
      <span className="gp-kpi-label">{label}</span>
      <span className="gp-kpi-value">{valor}</span>
      <span className="gp-kpi-hint">{hint}</span>
    </Tag>
  );
}

export default function GestionProductos() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(FORM_VACIO);
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('Todas');
  const [filtroRapido, setFiltroRapido] = useState('todos');

  const sesion = useMemo(() => JSON.parse(localStorage.getItem('tecnocash_session') || 'null'), []);

  const cargarProductos = async () => {
    try {
      setCargando(true); setError('');
      const res = await apiFetch(API_PRODUCTOS);
      if (!res.ok) throw new Error();
      setProductos(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally { setCargando(false); }
  };

  // Categorías y marcas salen de la base (las que se crean en "Gestión de categorías" y "Gestión de marca")
  const [categoriasBD, setCategoriasBD] = useState([]);
  const [marcasBD, setMarcasBD] = useState([]);
  const cargarListas = async () => {
    try {
      const [rc, rm] = await Promise.all([apiFetch(API_CATEGORIAS), apiFetch(API_MARCAS)]);
      if (rc.ok) setCategoriasBD((await rc.json()).map((c) => c.nombre ?? c.cat_nombre).filter(Boolean));
      if (rm.ok) setMarcasBD((await rm.json()).map((m) => m.nombre ?? m.mar_nombre).filter(Boolean));
    } catch { /* si falla, los selectores quedan con lo que ya tenga el producto */ }
  };

  useEffect(() => { cargarProductos(); cargarListas(); }, []);

  useEffect(() => { if (modalAbierto) cargarListas(); }, [modalAbierto]);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const resumen = useMemo(() => {
    const stock = (p) => Number(p.stock) || 0;
    const activos = productos.filter((p) => (p.estado || 'Activo') === 'Activo').length;
    const agotados = productos.filter((p) => stock(p) === 0).length;
    const bajos = productos.filter((p) => stock(p) > 0 && stock(p) <= STOCK_BAJO).length;
    const unidades = productos.reduce((a, p) => a + stock(p), 0);
    const valor = productos.reduce((a, p) => a + (Number(p.precio) || 0) * stock(p), 0);

    const conteo = {};
    productos.forEach((p) => { const c = p.categoria || 'Otros'; conteo[c] = (conteo[c] || 0) + 1; });
    const categorias = Object.entries(conteo).map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total);
    const alertas = [...productos].filter((p) => stock(p) <= STOCK_BAJO).sort((a, b) => stock(a) - stock(b)).slice(0, 5);

    return { total: productos.length, activos, inactivos: productos.length - activos, agotados, bajos, unidades, valor, categorias, alertas, maxCategoria: categorias[0]?.total || 1 };
  }, [productos]);

  const filtrados = useMemo(() => {
    const q = busqueda.trim().toLowerCase();
    return productos.filter((p) => {
      if (filtroCategoria !== 'Todas' && p.categoria !== filtroCategoria) return false;
      if (!coincideRapido(p, filtroRapido)) return false;
      if (!q) return true;
      return [p.nombre, p.codigo, p.marca].some((c) => String(c ?? '').toLowerCase().includes(q));
    });
  }, [productos, busqueda, filtroCategoria, filtroRapido]);

  const opcionesCategoria = useMemo(() => {
    const s = new Set(categoriasBD);
    if (form.categoria) s.add(form.categoria);
    return [...s];
  }, [categoriasBD, form.categoria]);
  const opcionesMarca = useMemo(() => {
    const s = new Set(marcasBD.filter((m) => m.toLowerCase() !== 'sin marca'));
    if (form.marca && form.marca.toLowerCase() !== 'sin marca') s.add(form.marca);
    return [...s];
  }, [marcasBD, form.marca]);

  const pag = usePaginacion(filtrados, { porPaginaInicial: 10, reinicio: [busqueda, filtroCategoria, filtroRapido] });

  const hayFiltros = filtroCategoria !== 'Todas' || filtroRapido !== 'todos' || busqueda;
  const limpiarFiltros = () => { setBusqueda(''); setFiltroCategoria('Todas'); setFiltroRapido('todos'); };
  const alternarRapido = (v) => setFiltroRapido((f) => (f === v ? 'todos' : v));

  const abrirCreacion = () => { setEditando(null); setForm(FORM_VACIO); setModalAbierto(true); };
  const abrirEdicion = (p) => {
    setEditando(p);
    setForm({
      codigo: p.codigo || '', nombre: p.nombre || '', categoria: p.categoria || 'Otros',
      marca: p.marca || '', precio: p.precio ?? '', stock: p.stock ?? '',
      descripcion: p.descripcion || '', imagen: p.imagen || '', estado: p.estado || 'Activo',
    });
    setModalAbierto(true);
  };
  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const handleImagen = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = '';
    if (!archivo) return;

    if (!archivo.type.startsWith('image/')) return swalWarn('Archivo no válido', 'Selecciona un archivo de imagen (JPG, PNG, WEBP...).');
    if (archivo.size > IMAGEN_MAX_MB * 1024 * 1024) return swalWarn('Imagen muy pesada', `La imagen no puede superar los ${IMAGEN_MAX_MB} MB.`);

    try {
      const base64 = await archivoABase64(archivo);
      setForm((f) => ({ ...f, imagen: base64 }));
    } catch {
      swalErr('No se pudo cargar la imagen.');
    }
  };

  const guardarProducto = async (e) => {
    e.preventDefault();
    const nombre = form.nombre.trim();
    const codigo = form.codigo.trim();
    const precio = Number(form.precio);
    const stock = Number(form.stock);

    if (!nombre || !codigo) return swalWarn('Campos obligatorios', 'El código y el nombre no pueden estar vacíos.');
    if (!form.categoria) return swalWarn('Categoría obligatoria', 'Selecciona una categoría. Si no existe, créala primero en "Gestión de categorías".');
    if (form.precio === '' || Number.isNaN(precio) || precio < 0) return swalWarn('Precio no válido', 'Ingresa un precio igual o mayor a 0.');
    if (form.stock === '' || !Number.isInteger(stock) || stock < 0) return swalWarn('Stock no válido', 'El stock debe ser un entero igual o mayor a 0.');
    if (productos.some((p) => (!editando || p.id !== editando.id) && String(p.codigo).toLowerCase() === codigo.toLowerCase()))
      return swalErr('Ya existe otro producto con ese código.', 'Código duplicado');

    const datos = { ...form, codigo, nombre, marca: form.marca.trim(), descripcion: form.descripcion.trim(), precio, stock };

    try {
      const res = await apiFetch(editando ? `${API_PRODUCTOS}/${editando.id}` : API_PRODUCTOS, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify(datos),
      });
      if (!res.ok) throw new Error(await mensajeError(res, editando ? 'No se pudo actualizar el producto.' : 'No se pudo crear el producto.'));
      const eraEdicion = Boolean(editando);
      cerrarModal();
      await cargarProductos();
      swalOk(eraEdicion ? 'Producto actualizado' : 'Producto creado');
    } catch (err) {
      swalErr(err.message || (editando ? 'No se pudo actualizar el producto.' : 'No se pudo crear el producto.'));
    }
  };

  const eliminarProducto = async (p) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning', title: '¿Eliminar producto?',
      text: `Se eliminará "${p.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true, confirmButtonText: 'Sí, eliminar', cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f', ...swalBase,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`${API_PRODUCTOS}/${p.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar el producto.'));
      await cargarProductos();
      swalOk('Producto eliminado');
    } catch (err) { swalErr(err.message || 'No se pudo eliminar el producto.'); }
  };

  const CHIPS = [
    { id: 'todos', label: 'Todos', n: resumen.total },
    { id: 'activo', label: 'Activos', n: resumen.activos },
    { id: 'inactivo', label: 'Inactivos', n: resumen.inactivos },
    { id: 'bajo', label: 'Stock bajo', n: resumen.bajos },
    { id: 'agotado', label: 'Agotados', n: resumen.agotados },
  ];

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
            <h1><i className="bi bi-box-seam-fill" /> Gestión de Productos</h1>
            <p>Resumen del inventario y administración del catálogo.</p>
          </div>
          <div className="gp-header-actions">
            <button type="button" className="gp-btn gp-btn-light" onClick={abrirCreacion}><i className="bi bi-plus-lg" /> Nuevo producto</button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost"><i className="bi bi-arrow-left" /> Volver al panel</Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner" /> Cargando productos...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle" /> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarProductos}><i className="bi bi-arrow-clockwise" /> Reintentar</button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de productos">
              <Kpi activo={filtroRapido === 'todos'} onClick={() => setFiltroRapido('todos')} icono="bi-boxes" label="Productos" valor={resumen.total} hint="en el catálogo" />
              <Kpi activo={filtroRapido === 'activo'} onClick={() => alternarRapido('activo')} icono="bi-check2-circle" label="Activos" valor={resumen.activos} hint={`${resumen.inactivos} inactivos`} />
              <Kpi estatico icono="bi-cash-stack" label="Valor del inventario" valor={fmtCompacto(resumen.valor)} hint={`${resumen.unidades} unidades en stock`} />
              <Kpi activo={filtroRapido === 'bajo'} onClick={() => alternarRapido('bajo')} icono="bi-exclamation-triangle" label="Stock bajo" valor={resumen.bajos} hint={`${STOCK_BAJO} unidades o menos`} variante="gp-kpi-warn" />
              <Kpi activo={filtroRapido === 'agotado'} onClick={() => alternarRapido('agotado')} icono="bi-x-octagon" label="Agotados" valor={resumen.agotados} hint="sin existencias" variante="gp-kpi-danger" />
            </section>

            <section className="gp-panels">
              <div className="gp-panel">
                <h2><i className="bi bi-bar-chart-line" /> Productos por categoría</h2>
                {resumen.categorias.length === 0 ? <p className="gp-muted">Aún no hay productos para mostrar.</p> : (
                  <ul className="gp-bars">
                    {resumen.categorias.map((c) => (
                      <li key={c.nombre}>
                        <button onClick={() => setFiltroCategoria((f) => (f === c.nombre ? 'Todas' : c.nombre))} className={filtroCategoria === c.nombre ? 'is-active' : ''} title={`Filtrar por ${c.nombre}`}>
                          <span className="gp-bar-name">{c.nombre}</span>
                          <span className="gp-bar-track"><span className="gp-bar-fill" style={{ width: `${(c.total / resumen.maxCategoria) * 100}%` }} /></span>
                          <span className="gp-bar-num">{c.total}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="gp-panel">
                <h2><i className="bi bi-bell" /> Requieren reposición</h2>
                {resumen.alertas.length === 0 ? <p className="gp-muted gp-ok"><i className="bi bi-check-circle" /> Todo el inventario está en un buen nivel.</p> : (
                  <ul className="gp-alerts">
                    {resumen.alertas.map((p) => {
                      const agotado = (Number(p.stock) || 0) === 0;
                      return (
                        <li key={p.id}>
                          <div className="gp-alert-info">
                            <strong>{p.nombre}</strong>
                            <small>{p.codigo}{p.marca ? ` · ${p.marca}` : ''}</small>
                          </div>
                          <span className={`gp-pill ${agotado ? 'is-danger' : 'is-warn'}`}>{agotado ? 'Agotado' : `${p.stock} und.`}</span>
                          <button className="gp-icon-btn" title="Editar" onClick={() => abrirEdicion(p)}><i className="bi bi-pencil-fill" /></button>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por nombre, código o marca"
              selects={[{
                value: filtroCategoria,
                onChange: setFiltroCategoria,
                ariaLabel: 'Filtrar por categoría',
                opciones: [{ value: 'Todas', label: 'Todas las categorías' }, ...categoriasBD],
              }]}
              chips={CHIPS}
              chipActivo={filtroRapido}
              onChip={setFiltroRapido}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={productos.length}
              totalFiltrado={filtrados.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarProducto}
              etiqueta="Productos"
              vacioSinDatos="No hay productos registrados."
              vacioSinResultados="Ningún producto coincide con los filtros."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg" /></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-box-seam" /></div>
            <div>
              <h2>{editando ? 'Editar producto' : 'Nuevo producto'}</h2>
              <div className="sub">{editando ? `Código: ${editando.codigo}` : 'Completa los datos del producto'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarProducto}>
              <div className="gp-two">
                <div className="gp-field"><label>Código</label><input name="codigo" value={form.codigo} onChange={handleChange} /></div>
                <div className="gp-field"><label>Marca</label>
                  <select name="marca" value={form.marca} onChange={handleChange}>
                    <option value="">Sin marca</option>
                    {opcionesMarca.map((m) => <option key={m} value={m}>{m}</option>)}
                  </select>
                </div>
              </div>
              <div className="gp-field"><label>Nombre del producto</label><input name="nombre" value={form.nombre} onChange={handleChange} /></div>
              <div className="gp-two">
                <div className="gp-field"><label>Precio (COP)</label><input type="number" min="0" step="any" name="precio" value={form.precio} onChange={handleChange} /></div>
                <div className="gp-field"><label>Stock</label><input type="number" min="0" step="1" name="stock" value={form.stock} onChange={handleChange} /></div>
              </div>
              <div className="gp-two">
                <div className="gp-field"><label>Categoría</label>
                  <select name="categoria" value={form.categoria} onChange={handleChange}>
                    <option value="">Selecciona una categoría</option>
                    {opcionesCategoria.map((c) => <option key={c} value={c}>{c}</option>)}
                  </select>
                </div>
                <div className="gp-field"><label>Estado</label>
                  <select name="estado" value={form.estado} onChange={handleChange}>
                    <option value="Activo">Activo</option><option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>
              <div className="gp-field"><label>Descripción</label><textarea name="descripcion" rows="3" value={form.descripcion} onChange={handleChange} /></div>

              <div className="gp-field">
                <label>Imagen del producto</label>
                <div className="gp-upload">
                  <div className="gp-upload-preview">{form.imagen ? <img src={form.imagen} alt="Vista previa" /> : <i className="bi bi-image" />}</div>
                  <div className="gp-upload-actions">
                    <label htmlFor="imagen-producto" className="gp-btn gp-btn-ghost"><i className="bi bi-upload" /> {form.imagen ? 'Cambiar imagen' : 'Subir imagen'}</label>
                    <input id="imagen-producto" type="file" accept="image/*" onChange={handleImagen} hidden />
                    {form.imagen && <button type="button" className="gp-link-danger" onClick={() => setForm((f) => ({ ...f, imagen: '' }))}><i className="bi bi-trash" /> Quitar imagen</button>}
                    <small>JPG, PNG o WEBP. Máximo {IMAGEN_MAX_MB} MB.</small>
                  </div>
                </div>
              </div>

              <button type="submit" className="gp-btn gp-btn-light gp-submit">{editando ? 'Guardar cambios' : 'Crear producto'}</button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}