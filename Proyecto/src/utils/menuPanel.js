// Menú de navegación compartido por todos los paneles (barra lateral y tarjetas del inicio).
// Un solo lugar para que el administrador, el empleado y las empresas vean siempre el mismo menú.

export const ADMIN_SECTIONS = [
  {
    title: 'Personas y roles',
    icon: 'fa-users',
    items: [
      { title: 'Usuarios y roles', description: 'Consultar y editar los datos de las cuentas de usuario', icon: 'fa-user-group', roles: ['Administrador'], action: 'route', to: '/gestion_clientes' },
      { title: 'Empleados', description: 'Administrar el personal: cargo, pago mensual y fecha de ingreso', icon: 'fa-id-badge', roles: ['Administrador'], action: 'route', to: '/gestion_empleados' },
      { title: 'Designación de roles', description: 'Asignar el rol de Cliente, Empleado o Administrador', icon: 'fa-user-tag', roles: ['Administrador'], action: 'route', to: '/gestion_designacion_roles' },
      { title: 'Roles', description: 'Consultar y administrar los roles del sistema', icon: 'fa-users-gear', roles: ['Administrador'], action: 'route', to: '/gestion_roles' },
    ],
  },
  {
    title: 'Catálogo e inventario',
    icon: 'fa-box',
    items: [
      { title: 'Productos', description: 'Agregar, editar y administrar productos', icon: 'fa-boxes-stacked', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_productos' },
      { title: 'Categorías', description: 'Organizar las categorías del catálogo', icon: 'fa-tags', roles: ['Administrador'], action: 'route', to: '/gestion_categorias' },
      { title: 'Marcas', description: 'Administrar las marcas de los productos', icon: 'fa-copyright', roles: ['Administrador'], action: 'route', to: '/gestion_marcas' },
      { title: 'Inventario', description: 'Consultar y ajustar existencias, mínimos y máximos', icon: 'fa-warehouse', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_inventario' },
    ],
  },
  {
    title: 'Ventas y entregas',
    icon: 'fa-cart-shopping',
    items: [
      { title: 'Ventas', description: 'Consultar las ventas realizadas', icon: 'fa-chart-line', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_ventas' },
      { title: 'Detalle de ventas', description: 'Consultar cada producto vendido y su subtotal', icon: 'fa-file-invoice-dollar', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_detalle_ventas' },
      { title: 'Entregas', description: 'Mis entregas asignadas y su estado', icon: 'fa-truck-ramp-box', roles: ['Domiciliario'], action: 'route', to: '/gestion_asignacion_entregas' },
      { title: 'Entregas', description: 'Entregas del domiciliario con su evidencia fotográfica', icon: 'fa-truck-ramp-box', roles: ['Administrador'], action: 'route', to: '/gestion_entregas' },
      { title: 'Empresas de domicilios', description: 'Administrar empresas de mensajería', icon: 'fa-building', roles: ['Administrador'], action: 'route', to: '/gestion_empresa_domiciliario' },
    ],
  },
  {
    title: 'Compras y proveedores',
    icon: 'fa-truck-fast',
    items: [
      { title: 'Empresas proveedoras', description: 'Administrar empresas proveedoras', icon: 'fa-building', roles: ['Administrador'], action: 'route', to: '/gestion_empresa_proveedor' },
      { title: 'Comprar a proveedores', description: 'Realizar compras de productos a los proveedores', icon: 'fa-basket-shopping', roles: ['Administrador'], action: 'route', to: '/compra_proveedores' },
      { title: 'Compras y detalle', description: 'Ver, editar y eliminar compras con los productos de cada una', icon: 'fa-clipboard-list', roles: ['Administrador'], action: 'route', to: '/gestion_compras' },
    ],
  },
  {
    title: 'Soporte',
    icon: 'fa-comments',
    items: [
      { title: 'Comentarios', description: 'Revisar y responder comentarios de clientes', icon: 'fa-comments', roles: ['Administrador', 'Empleado'], action: 'route', to: '/gestion_comentarios' },
      { title: 'Tipos de comentario', description: 'Administrar los tipos: queja, reclamo, pregunta...', icon: 'fa-tags', roles: ['Administrador'], action: 'route', to: '/gestion_tipo_comentarios' },
      { title: 'Chatbot', description: 'Administrar las respuestas del asistente', icon: 'fa-robot', roles: ['Administrador'], action: 'route', to: '/gestion_chatbot' },
    ],
  },
];

// Empresa de domiciliarios: sus pantallas propias (las vistas internas viven en su inicio)
export const EMPRESA_DOMICILIARIOS_SECTIONS = [
  {
    title: 'Entregas y rutas',
    icon: 'fa-route',
    items: [
      { title: 'Asignación de entregas', description: 'Administrar rutas y estados de entrega', icon: 'fa-map-location-dot', roles: ['Empresa Domiciliarios'], action: 'route', to: '/asignar_entregas' },
      { title: 'Historial de entregas', description: 'Consultar el registro de pedidos entregados', icon: 'fa-clock-rotate-left', roles: ['Empresa Domiciliarios'], action: 'route', to: '/gestion_entregas' },
    ],
  },
];

export const DOMICILIARIO_SECTIONS = [
  {
    title: 'Operaciones de reparto',
    icon: 'fa-truck-ramp-box',
    items: [
      { title: 'Gestión de entrega', description: 'Actualizar el estado de tus entregas', icon: 'fa-map-location-dot', roles: ['Domiciliario'], action: 'route', to: '/gestion_asignacion_entregas' },
    ],
  },
];

// Qué menú le toca a cada rol: dónde queda su inicio, cómo se llama su portal y qué secciones ve.
export function menuPorRol(rol) {
  if (rol === 'Empresa Domiciliarios') {
    return { inicio: '/dashboardEmpresaDomiciliarios', marca: 'ED', nombre: 'Portal Domicilios', subtitulo: 'Portal de empresa de domicilios', pie: 'Módulo de domiciliarios', secciones: EMPRESA_DOMICILIARIOS_SECTIONS };
  }
  if (rol === 'Domiciliario') {
    return { inicio: '/dashboard_domiciliario', marca: 'DV', nombre: 'Panel Domicilios', subtitulo: 'Portal de domiciliario', pie: 'Repartidor activo', secciones: DOMICILIARIO_SECTIONS };
  }
  const secciones = ADMIN_SECTIONS
    .map((s) => ({ ...s, items: s.items.filter((i) => i.roles.includes(rol)) }))
    .filter((s) => s.items.length > 0);
  return {
    inicio: '/administrador',
    marca: 'TC',
    nombre: 'Tecno Cash',
    subtitulo: rol === 'Empleado' ? 'Panel de empleado' : 'Panel de administración',
    pie: 'Sistema administrativo',
    secciones,
  };
}
