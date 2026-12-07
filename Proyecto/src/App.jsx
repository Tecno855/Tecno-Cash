import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './style/global.css/CSS_unificado.css';

import Index from './components/index';
import Catalogo from './pages/cliente/catalogo';
import Administrador from './pages/admin/administrador';
import Inicio_sesion from './pages/auth/InicioSesion';
import Carrito from './pages/cliente/carrito';
import Registro from './pages/auth/registro';
import GestionClientes from './pages/admin/GestionClientes';
import GestionProductos from './pages/admin/GestionProductos';
import ProtectedRoute from './routes/ProtectedRoute';
import PanelLayout from './components/PanelLayout';
import FormularioPago from './components/FormularioPago';
import GestionVentas from './pages/admin/GestionVentas';
import GestionComentarios from './pages/admin/GestionComentarios';
import GestionProveedores from './pages/admin/GestionProveedores';
import GestionEmpresasProveedoras from './pages/admin/GestionEmpresasProveedoras';
import GestionEmpresasDomiciliarios from './pages/admin/GestionEmpresasDomiciliarios';
import RedirigirCliente from './routes/RedirigirCliente';
import ClienteLayout from './pages/cliente/ClienteLayout';
import ClienteActualizar from './pages/cliente/ClienteActualizar';
import DashboardEmpresaDomiciliarios from './pages/domiciliario/DashboardEmpresaDomiciliarios';
import VisualizarComentarios from './pages/cliente/VisualizarComentarios';
import DashboardDomiciliario from './pages/domiciliario/DashboardDomiciliario';
import ChatBot from './components/ChatBot';
import DashboardEmpresaProveedor from './pages/proveedor/DashboardEmpresaProveedor';
import CompraProveedores from './pages/admin/CompraProveedores';
import DashboardProveedor from './pages/proveedor/DashboardProveedor';
import GestionEntregas from './pages/admin/GestionEntregas';
import GestionMarca from './pages/admin/GestionMarca';
import GestionRoles from './pages/admin/GestionRoles';
import GestionAsignacionEntregas from './pages/domiciliario/GestionAsignacionEntregas';

import LoginEmpresa from './pages/auth/loginEmpresa';
import LoginPersona from './pages/auth/loginPersona';
import RecuperarClave from './pages/auth/RecuperarClave';
import RestablecerClave from './pages/auth/RestablecerClave';
import RegistroEmpresa from './pages/auth/registroEmpresa';
import RegistroPersona from './pages/auth/registroPersona';

import {
  Inicio as ClienteInicio,
  Catalogo as ClienteCatalogo,
  Carrito as ClienteCarrito,
  Pedidos as ClientePedidos,
  Comentarios as ClienteComentarios,
  Chatbot as ClienteChatbot,
} from './pages/cliente/ClientePaginas';
import GestionTiposComentario from './pages/admin/GestionTipoComentario';
import GestionChatBot from './pages/admin/GestionChatbot';
import GestionCategorias from './pages/admin/GestionCategorias';
import GestionCompras from './pages/admin/GestionCompras';
import GestionInventario from './pages/admin/GestionInventario';
import GestionDetalleVentas from './pages/admin/GestionDetalleVentas';
import AsignacionEntregas from './pages/domiciliario/AsignacionEntregas';

const ROLES_INTERNOS = [
  'Administrador', 'Empleado', 'Proveedor',
  'Empresa Proveedor', 'Empresa Domiciliarios', 'Domiciliario'
];

const RUTAS_PRINCIPALES = [
  { path: '/', element: <Index />, redirect: '/cliente' },
  { path: '/index.html', element: <Index />, redirect: '/cliente' },
  { path: '/catalogo', element: <Catalogo />, redirect: '/cliente/catalogo' },
  { path: '/carrito', element: <Carrito />, redirect: '/cliente/carrito' },

  { path: '/loginEmpresa', element: <LoginEmpresa /> },
  { path: '/loginPersona', element: <LoginPersona /> },
  { path: '/registroEmpresa', element: <RegistroEmpresa /> },
  { path: '/registroPersona', element: <RegistroPersona /> },
  { path: '/inicio_sesion', element: <Inicio_sesion /> },
  { path: '/recuperar_clave', element: <RecuperarClave /> },
  { path: '/restablecer_clave', element: <RestablecerClave /> },
  { path: '/registro', element: <Registro /> },
  { path: '/VisualizarComentarios', element: <VisualizarComentarios /> },
  { path: '/formulario_pago', element: <FormularioPago /> },

  { path: '/administrador', element: <Administrador />, roles: ROLES_INTERNOS },
  { path: '/dashboardEmpresaDomiciliarios', element: <DashboardEmpresaDomiciliarios />, roles: ['Empresa Domiciliarios'] },
  { path: '/dashboardEmpresaProveedor', element: <DashboardEmpresaProveedor />, roles: ['Empresa Proveedor'] },
  { path: '/dashboard_proveedor', element: <DashboardProveedor />, roles: ['Proveedor'] },
  { path: '/dashboard_domiciliario', element: <DashboardDomiciliario />, roles: ['Domiciliario'] },
  { path: '/gestion_clientes', element: <GestionClientes modo="usuarios" />, roles: ['Administrador'] },
  { path: '/gestion_empleados', element: <GestionClientes modo="empleados" />, roles: ['Administrador'] },
  { path: '/gestion_designacion_roles', element: <GestionClientes modo="designacion" />, roles: ['Administrador'] },
  { path: '/gestion_productos', element: <GestionProductos />, roles: ['Administrador', 'Empleado'] },
  { path: '/gestion_ventas', element: <GestionVentas />, roles: ['Administrador', 'Empleado'] },
  { path: '/gestion_detalle_ventas', element: <GestionDetalleVentas />, roles: ['Administrador', 'Empleado'] },
  { path: '/gestion_comentarios', element: <GestionComentarios />, roles: ['Administrador', 'Empleado'] },
  { path: '/gestion_proveedores', element: <GestionProveedores />, roles: ['Administrador'] },
  { path: '/gestion_empresa_proveedor', element: <GestionEmpresasProveedoras />, roles: ['Administrador'] },
  { path: '/gestion_empresa_domiciliario', element: <GestionEmpresasDomiciliarios />, roles: ['Administrador'] },
  { path: '/compra_proveedores', element: <CompraProveedores />, roles: ['Administrador'] },
  { path: '/gestion_entregas', element: <GestionEntregas />, roles: ['Administrador', 'Empresa Domiciliarios'] },
  { path: '/gestion_marcas', element: <GestionMarca />, roles: ['Administrador'] },
  { path: '/gestion_roles', element: <GestionRoles />, roles: ['Administrador'] },
  { path: '/gestion_tipo_comentarios', element: <GestionTiposComentario />, roles: ['Administrador'] },
  { path: '/gestion_chatbot', element: <GestionChatBot />, roles: ['Administrador'] },
  { path: '/gestion_categorias', element: <GestionCategorias />, roles: ['Administrador'] },
  { path: '/gestion_compras', element: <GestionCompras />, roles: ['Administrador'] },
  { path: '/gestion_inventario', element: <GestionInventario />, roles: ['Administrador', 'Empleado'] },
  { path: '/asignar_entregas', element: <AsignacionEntregas />, roles: ['Empresa Domiciliarios'] },
  { path: '/gestion_asignacion_entregas', element: <GestionAsignacionEntregas/>, roles: ['Domiciliario'] },
];

const RUTAS_CLIENTE = [
  { index: true, element: <ClienteInicio /> },
  { path: 'catalogo', element: <ClienteCatalogo /> },
  { path: 'carrito', element: <ClienteCarrito /> },
  { path: 'pedidos', element: <ClientePedidos /> },
  { path: 'comentarios', element: <ClienteComentarios /> },
  { path: 'chatbot', element: <ClienteChatbot /> },
  { path: 'actualizar', element: <ClienteActualizar /> },
];

export default function App() {
  // Las pantallas de gestión van dentro del marco común (barra lateral + barra superior);
  // los inicios de cada rol (dashboards) ya traen su propia barra lateral.
  const llevaPanel = (path) => /^\/(gestion_|compra_|asignar_)/.test(path);

  const renderElement = ({ path, element, roles, redirect }) => {
    if (roles) {
      return (
        <ProtectedRoute roles={roles}>
          {llevaPanel(path) ? <PanelLayout>{element}</PanelLayout> : element}
        </ProtectedRoute>
      );
    }
    if (redirect) return <RedirigirCliente a={redirect}>{element}</RedirigirCliente>;
    return element;
  };

  return (
    <BrowserRouter>
      <Routes>
        {RUTAS_PRINCIPALES.map((ruta) => (
          <Route key={ruta.path} path={ruta.path} element={renderElement(ruta)} />
        ))}

        <Route
          path="/cliente"
          element={
            <ProtectedRoute roles={['Cliente', 'Empleado']}>
              <ClienteLayout />
            </ProtectedRoute>
          }
        >
          {RUTAS_CLIENTE.map((sub, i) => (
            <Route key={sub.path || i} index={sub.index} path={sub.path} element={sub.element} />
          ))}
        </Route>
      </Routes>

      <ChatBot />
    </BrowserRouter>
  );
}