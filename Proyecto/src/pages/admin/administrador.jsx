import React, { useEffect, useMemo, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';
import { apiFetch } from '../../services/api';

const SESSION_KEY = 'tecnocash_session';
const STOCK_BAJO = 5;

const ADMIN_SECTIONS = [
  {
    title: 'Personas y roles',
    icon: 'fa-users',
    items: [
      { title: 'Usuarios y roles', description: 'Consultar usuarios y asignar su rol', icon: 'fa-user-group', roles: ['Administrador'], action: 'route', to: '/gestion_clientes' },
      { title: 'Empleados', description: 'Administrar el personal de Tecno Cash', icon: 'fa-id-badge', roles: ['Administrador'], action: 'legacy', to: './gestion_empleados.html' },
      { title: 'Domiciliarios', description: 'Administrar repartidores y sus datos', icon: 'fa-motorcycle', roles: ['Empresa Domiciliarios'], action: 'legacy', to: './gestion_domiciliarios.html' },
      { title: 'Designación de roles', description: 'Asignar el rol de Cliente, Empleado o Administrador', icon: 'fa-user-tag', roles: ['Administrador'], action: 'route', to: '/gestion_clientes' },
      { title: 'Roles', description: 'Consultar y administrar los roles del sistema', icon: 'fa-users-gear', roles: ['Administrador'], action: 'legacy', to: './gestion_roles' },
    ],
  },
  {
    title: 'Catálogo e inventario',
    icon: 'fa-box',
    items: [
      { title: 'Productos', description: 'Agregar, editar y administrar productos', icon: 'fa-boxes-stacked', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_productos' },
      { title: 'Categorías', description: 'Organizar las categorías del catálogo', icon: 'fa-tags', roles: ['Administrador'], action: 'legacy', to: './gestion_categorias' },
      { title: 'Marcas', description: 'Administrar las marcas de los productos', icon: 'fa-copyright', roles: ['Administrador'], action: 'legacy', to: './gestion_marcas' },
      { title: 'Inventario', description: 'Consultar existencias y movimientos', icon: 'fa-warehouse', roles: ['Empleado'], action: 'legacy', to: './gestion_inventario.html' },
    ],
  },
  {
    title: 'Ventas y entregas',
    icon: 'fa-cart-shopping',
    items: [
      { title: 'Ventas', description: 'Consultar las ventas realizadas', icon: 'fa-chart-line', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_ventas' },
      { title: 'Historial de ventas', description: 'Consultar ventas y generar reportes', icon: 'fa-chart-line', roles: ['Domiciliario'], action: 'legacy', to: './gestion_historial_ventas.html' },
      { title: 'Detalle de ventas', description: 'Consultar el detalle de pedidos y ventas', icon: 'fa-file-invoice-dollar', roles: ['Domiciliario', 'Administrador'], action: 'legacy', to: './gestion_detalle_ventas.html' },
      { title: 'Entregas', description: 'Administrar entregas y evidencias fotográficas', icon: 'fa-truck-ramp-box', roles: ['Administrador'], action: 'route', to: '/gestion_entregas' },
      { title: 'Empresas de domicilios', description: 'Administrar empresas de mensajería', icon: 'fa-building', roles: ['Administrador'], action: 'route', to: '/gestion_empresa_domiciliario' },
    ],
  },
  {
    title: 'Compras y proveedores',
    icon: 'fa-truck-fast',
    items: [
      { title: 'Proveedores', description: 'Agregar, editar y eliminar proveedores', icon: 'fa-truck-fast', roles: ['Administrador'], action: 'route', to: '/gestion_proveedores' },
      { title: 'Empresas proveedoras', description: 'Administrar empresas proveedoras', icon: 'fa-building', roles: ['Administrador'], action: 'route', to: '/gestion_empresa_proveedor' },
      { title: 'Comprar a proveedores', description: 'Realizar compras de productos a los proveedores', icon: 'fa-basket-shopping', roles: ['Administrador'], action: 'route', to: '/compra_proveedores' },
      { title: 'Compras', description: 'Consultar compras y sus detalles de productos', icon: 'fa-cart-shopping', roles: ['Administrador'], action: 'route', to: '/compra_proveedores' },
      { title: 'Agregar compra', description: 'Solicitar productos a proveedores', icon: 'fa-circle-plus', roles: ['Empleado'], action: 'legacy', to: './agregar_compra.html' },
      { title: 'Detalle de compras', description: 'Consultar los productos de cada compra', icon: 'fa-clipboard-list', roles: ['Administrador'], action: 'route', to: '/compra_proveedores' },
    ],
  },
  {
    title: 'Soporte',
    icon: 'fa-comments',
    items: [
      { title: 'Comentarios', description: 'Revisar y responder comentarios de clientes', icon: 'fa-comments', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_comentarios' },
      { title: 'Tipo_comentarios', description: 'Revisar y responder comentarios de clientes', icon: 'fa-comments', roles: ['Administrador'], action: 'route', to: '/gestion_tipo_comentarios' },
      { title: 'Chatbot', description: 'Administrar las respuestas del asistente', icon: 'fa-robot', roles: ['Administrador'], action: 'legacy', to: './gestion_chatbot' },
    ],
  },
];

const formatCurrency = (value) => new Intl.NumberFormat('es-CO', {
  style: 'currency', currency: 'COP', notation: 'compact', maximumFractionDigits: 1,
}).format(Number(value) || 0);

const stockOf = (product) => Math.max(0, Number(product.stock) || 0);

export default function Administrador() {
  const navigate = useNavigate();
  const [adminNombre, setAdminNombre] = useState('Administrador');
  const [adminRol, setAdminRol] = useState('Administrador');
  const [adminAvatar, setAdminAvatar] = useState('AD');
  const [productos, setProductos] = useState([]);
  const [errorProductos, setErrorProductos] = useState('');
  const [cargandoProductos, setCargandoProductos] = useState(true);
  const [menuColapsado, setMenuColapsado] = useState(false);
  const [menuMovilAbierto, setMenuMovilAbierto] = useState(false);
  const [perfilAbierto, setPerfilAbierto] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [comentariosPendientes, setComentariosPendientes] = useState(null);

  useEffect(() => {
    let activo = true;
    apiFetch('/api/productos')
      .then((response) => {
        if (!response.ok) throw new Error('No fue posible consultar los productos');
        return response.json();
      })
      .then((data) => {
        if (activo) setProductos(Array.isArray(data) ? data : []);
      })
      .catch(() => {
        if (activo) setErrorProductos('No se pudo cargar el resumen. Verifica que el servidor y MySQL estén encendidos (npm run server).');
      })
      .finally(() => {
        if (activo) setCargandoProductos(false);
      });
    return () => { activo = false; };
  }, []);

  // Comentarios de clientes sin responder (vienen de la base de datos)
  useEffect(() => {
    let activo = true;
    apiFetch('/api/comentarios')
      .then((r) => (r.ok ? r.json() : []))
      .then((lista) => { if (activo) setComentariosPendientes(lista.filter((c) => c.estado === 'Pendiente').length); })
      .catch(() => { if (activo) setComentariosPendientes(null); });
    return () => { activo = false; };
  }, []);

  useEffect(() => {
    const session = localStorage.getItem(SESSION_KEY);
    if (!session) {
      navigate('/inicio_sesion');
      return;
    }
    try {
      const user = JSON.parse(session);
      const role = user.rol || 'Rol';
      const name = user.nombre_completo || user.nombre || 'Usuario';
      setAdminNombre(name);
      setAdminRol(role);
      const parts = name.trim().split(/\s+/);
      setAdminAvatar((parts.length > 1 ? parts[0][0] + parts[1][0] : parts[0].slice(0, 2)).toUpperCase());
    } catch (error) {
      console.error('Error al leer la sesión', error);
      navigate('/inicio_sesion');
    }
  }, [navigate]);

  const permisos = useMemo(() => ADMIN_SECTIONS.map((section) => ({
    ...section,
    items: section.items.filter((item) => item.roles.includes(adminRol)),
  })).filter((section) => section.items.length > 0), [adminRol]);

  const productosActivos = productos.filter((product) => !['inactivo', 'desactivado'].includes(String(product.estado || 'activo').toLowerCase()));
  const productosBajos = productos.filter((product) => stockOf(product) > 0 && stockOf(product) <= STOCK_BAJO).sort((a, b) => stockOf(a) - stockOf(b));
  const productosAgotados = productos.filter((product) => stockOf(product) === 0);
  const unidadesInventario = productos.reduce((sum, product) => sum + stockOf(product), 0);
  const valorInventario = productos.reduce((sum, product) => sum + (Number(product.precio) || 0) * stockOf(product), 0);
  const categorias = Object.entries(productos.reduce((counts, product) => {
    const category = product.categoria || 'Otros';
    const normalized = category.charAt(0).toUpperCase() + category.slice(1);
    counts[normalized] = (counts[normalized] || 0) + 1;
    return counts;
  }, {})).sort((a, b) => b[1] - a[1]);
  const maxCategoria = Math.max(1, ...categorias.map(([, count]) => count));

  const cerrarSesion = async () => {
    setPerfilAbierto(false);

    const res = await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      confirmButtonColor: '#4c8dff',
      cancelButtonColor: '#2c3340',
      title: '¿Cerrar sesión?',
      text: 'Se cerrará tu sesión actual en el panel.',
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Sí, cerrar sesión',
      cancelButtonText: 'Cancelar',
      reverseButtons: true,
    });

    if (!res.isConfirmed) return;

    localStorage.removeItem(SESSION_KEY);

    await Swal.fire({
      background: '#171b23',
      color: '#f4f6fb',
      title: 'Sesión cerrada',
      text: 'Has salido de tu cuenta correctamente.',
      icon: 'success',
      timer: 1300,
      showConfirmButton: false,
    });

    navigate('/');
  };

  const ejecutarAccion = (item) => {
    setMenuMovilAbierto(false);
    if (item.action === 'route') navigate(item.to);
    else window.location.href = item.to;
  };

  const filtrarItems = (items) => items.filter((item) =>
    `${item.title} ${item.description}`.toLowerCase().includes(busqueda.trim().toLowerCase()));

  return (
    <div className={`tc-admin ${menuColapsado ? 'tc-admin--collapsed' : ''} ${menuMovilAbierto ? 'tc-admin--mobile-open' : ''}`}>
      <aside className="tc-admin-sidebar" aria-label="Menú de administración">
        <div className="tc-admin-brand-row">
          <Link to="/administrador" className="tc-admin-brand" aria-label="Tecno Cash, inicio administrativo">
            <span className="tc-admin-brand-mark">TC</span>
            <span className="tc-admin-brand-name">Tecno Cash</span>
          </Link>
          <button type="button" className="tc-admin-icon-button tc-admin-collapse" onClick={() => setMenuColapsado((value) => !value)} aria-label="Contraer o expandir menú">
            <i className="fa-solid fa-bars" />
          </button>
        </div>
        <nav className="tc-admin-nav">
          <button type="button" className="tc-admin-nav-link is-active" onClick={() => { setBusqueda(''); setMenuMovilAbierto(false); }}>
            <i className="fa-solid fa-house" /><span>Inicio</span>
          </button>
          {permisos.map((section) => (
            <div className="tc-admin-nav-section" key={section.title}>
              <p className="tc-admin-nav-heading">{section.title}</p>
              {section.items.map((item) => (
                <button type="button" className="tc-admin-nav-link" key={item.title} onClick={() => ejecutarAccion(item)} title={item.title}>
                  <i className={`fa-solid ${item.icon}`} /><span>{item.title}</span>
                </button>
              ))}
            </div>
          ))}
        </nav>
        <div className="tc-admin-sidebar-foot"><span className="tc-admin-status-dot" /> Sistema administrativo</div>
      </aside>

      <button type="button" className="tc-admin-veil" aria-label="Cerrar menú" onClick={() => setMenuMovilAbierto(false)} />

      <main className="tc-admin-main">
        <header className="tc-admin-topbar">
          <button type="button" className="tc-admin-icon-button tc-admin-mobile-menu" onClick={() => setMenuMovilAbierto(true)} aria-label="Abrir menú">
            <i className="fa-solid fa-bars" />
          </button>
          <div className="tc-admin-page-title"><span>Inicio</span><small>{adminRol === 'Empleado' ? 'Panel de empleado' : 'Panel de administración'}</small></div>
          <div className="tc-admin-topbar-actions">
            <label className="tc-admin-search">
              <i className="fa-solid fa-magnifying-glass" />
              <input type="search" value={busqueda} onChange={(event) => setBusqueda(event.target.value)} placeholder="Buscar una gestión..." aria-label="Buscar una gestión" />
            </label>
            <div className="tc-admin-profile-wrap">
              <button type="button" className="tc-admin-profile" onClick={() => setPerfilAbierto((value) => !value)} aria-expanded={perfilAbierto}>
                <span className="tc-admin-avatar">{adminAvatar}</span>
                <span className="tc-admin-profile-copy"><strong>{adminNombre}</strong><small>Rol: {adminRol}</small></span>
                <i className="fa-solid fa-chevron-down" />
              </button>
              {perfilAbierto && (
                <div className="tc-admin-profile-menu">
                  {String(adminRol).toLowerCase() === 'empleado' && (
                    <button
                      type="button"
                      onClick={() => {
                        setPerfilAbierto(false);
                        navigate('/');
                      }}
                    >
                      Ver tienda
                    </button>
                  )}
                  <button type="button" onClick={cerrarSesion}>Cerrar sesión</button>
                </div>
              )}
            </div>
          </div>
        </header>

        <div className="tc-admin-content">
          <section className="tc-admin-welcome">
            <div><p className="tc-admin-eyebrow">CENTRO DE CONTROL</p><h1>{adminRol === 'Empleado' ? 'Panel de empleado' : 'Panel de administración'}</h1><p>Gestiona tu tienda y supervisa el estado general del inventario.</p></div>
            <span className="tc-admin-welcome-icon"><i className="fa-solid fa-chart-pie" /></span>
          </section>

          <section className="tc-admin-inventory" aria-label="Resumen del inventario">
            <div className="tc-admin-section-heading">
              <div><h2>Resumen de productos</h2><p>Indicadores actualizados del catálogo y las existencias.</p></div>
              <button type="button" className="tc-admin-primary-button" onClick={() => navigate('/gestion_productos')}><i className="fa-solid fa-plus" /> Gestionar productos</button>
            </div>

            {errorProductos ? <div className="tc-admin-error"><i className="fa-solid fa-triangle-exclamation" /> {errorProductos}</div> : (
              <>
                <div className="tc-admin-kpis">
                  <button type="button" className="tc-admin-kpi" onClick={() => navigate('/gestion_productos')}><span className="tc-admin-kpi-icon"><i className="fa-solid fa-cubes-stacked" /></span><span className="tc-admin-kpi-label">Productos</span><strong>{cargandoProductos ? '—' : productos.length}</strong><small>en el catálogo</small></button>
                  <button type="button" className="tc-admin-kpi" onClick={() => navigate('/gestion_productos')}><span className="tc-admin-kpi-icon"><i className="fa-regular fa-circle-check" /></span><span className="tc-admin-kpi-label">Activos</span><strong>{cargandoProductos ? '—' : productosActivos.length}</strong><small>{cargandoProductos ? 'Cargando...' : `${productos.length - productosActivos.length} inactivos`}</small></button>
                  <div className="tc-admin-kpi tc-admin-kpi-static"><span className="tc-admin-kpi-icon"><i className="fa-solid fa-money-bill-wave" /></span><span className="tc-admin-kpi-label">Valor del inventario</span><strong className="tc-admin-kpi-money">{cargandoProductos ? '—' : formatCurrency(valorInventario)}</strong><small>{cargandoProductos ? 'Cargando...' : `${unidadesInventario} unidades en stock`}</small></div>
                  <button type="button" className="tc-admin-kpi tc-admin-kpi-warning" onClick={() => navigate('/gestion_productos')}><span className="tc-admin-kpi-icon"><i className="fa-solid fa-triangle-exclamation" /></span><span className="tc-admin-kpi-label">Stock bajo</span><strong>{cargandoProductos ? '—' : productosBajos.length}</strong><small>entre 1 y {STOCK_BAJO} unidades</small></button>
                  <button type="button" className="tc-admin-kpi tc-admin-kpi-danger" onClick={() => navigate('/gestion_productos')}><span className="tc-admin-kpi-icon"><i className="fa-regular fa-circle-xmark" /></span><span className="tc-admin-kpi-label">Agotados</span><strong>{cargandoProductos ? '—' : productosAgotados.length}</strong><small>sin existencias</small></button>
                  <button type="button" className="tc-admin-kpi tc-admin-kpi-warning" onClick={() => navigate('/gestion_comentarios')}><span className="tc-admin-kpi-icon"><i className="fa-solid fa-comments" /></span><span className="tc-admin-kpi-label">Comentarios</span><strong>{comentariosPendientes === null ? '—' : comentariosPendientes}</strong><small>por responder</small></button>
                </div>

                <div className="tc-admin-inventory-panels">
                  <section className="tc-admin-panel"><h3><i className="fa-solid fa-chart-column" /> Productos por categoría</h3>
                    {cargandoProductos ? <p className="tc-admin-empty">Cargando categorías...</p> : categorias.length ? <ul className="tc-admin-category-bars">{categorias.map(([name, count]) => <li key={name}><span>{name}</span><div className="tc-admin-track"><span style={{ width: `${(count / maxCategoria) * 100}%` }} /></div><b>{count}</b></li>)}</ul> : <p className="tc-admin-empty">Aún no hay productos registrados.</p>}
                  </section>
                  <section className="tc-admin-panel"><h3><i className="fa-regular fa-bell" /> Requieren reposición</h3>
                    {cargandoProductos ? <p className="tc-admin-empty">Revisando existencias...</p> : productosBajos.length ? <ul className="tc-admin-restock-list">{productosBajos.slice(0, 5).map((product) => <li key={product.id || product.codigo || product.nombre}><span className="tc-admin-restock-info"><strong>{product.nombre}</strong><small>{product.codigo || 'Sin código'} · {product.marca || 'Sin marca'}</small></span><span className="tc-admin-stock-pill">{stockOf(product)} und.</span><button type="button" aria-label={`Editar ${product.nombre}`} title="Ir a gestión de productos" onClick={() => navigate('/gestion_productos')}><i className="fa-solid fa-pen" /></button></li>)}</ul> : <p className="tc-admin-empty"><i className="fa-solid fa-circle-check" /> No hay productos que requieran reposición.</p>}
                  </section>
                </div>
              </>
            )}
          </section>

          <section className="tc-admin-management" aria-label="Gestiones administrativas">
            <div className="tc-admin-section-heading"><div><h2>Gestiones del sistema</h2><p>Accede a los módulos disponibles según tu rol.</p></div></div>
            {permisos.map((section) => {
              const visibleItems = filtrarItems(section.items);
              if (!visibleItems.length) return null;
              return <section className="tc-admin-management-section" key={section.title}>
                <h3><i className={`fa-solid ${section.icon}`} /> {section.title}</h3>
                <div className="tc-admin-management-grid">{visibleItems.map((item) => <button type="button" className="tc-admin-management-card" key={item.title} onClick={() => ejecutarAccion(item)}><span className="tc-admin-management-icon"><i className={`fa-solid ${item.icon}`} /></span><span className="tc-admin-management-copy"><strong>{item.title}</strong><small>{item.description}</small></span><i className="fa-solid fa-arrow-up-right-from-square tc-admin-card-arrow" /></button>)}</div>
              </section>;
            })}
            {busqueda && !permisos.some((section) => filtrarItems(section.items).length) && <p className="tc-admin-no-results">No se encontraron gestiones para “{busqueda}”.</p>}
          </section>
        </div>
      </main>
    </div>
  );
}