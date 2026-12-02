import React, { useMemo } from 'react';
import PanelPortal from '../../components/PanelUsuariosDP';
import PedidosCompraPanel from './PedidosCompraPanel';

const CONFIG = {
  sessionKey: 'tecnocash_session',
  rolPorDefecto: 'Proveedor',
  nombrePanel: 'Panel Proveedor',
  nombrePortal: 'Portal de Proveedor',
  estadoSidebar: 'Proveedor Activo',
  etiquetaMenu: 'Menú de proveedor',
  eyebrow: 'ZONA DE PROVEEDOR',
  textoBienvenida: 'Desde aquí puedes administrar tus productos, revisar los pedidos de compra y gestionar los despachos que realizas a la tienda.',
  iconoBienvenida: 'fa-boxes-packing',
  secciones: [
    {
      title: 'Operaciones de Suministro',
      items: [
        {
          view: 'productos', title: 'Mis Productos', icon: 'fa-boxes-stacked', valor: 'Ver', pista: 'catálogo e inventario',
          detalle: 'Consulta y administra los productos que suministras a la tienda.',
          mensajeIcono: 'fa-info-circle',
          mensaje: 'Módulo de productos conectado para el proveedor. Aquí visualizarás tu catálogo, precios y existencias.',
        },
        {
          view: 'pedidos', title: 'Pedidos de Compra', icon: 'fa-file-invoice', valor: 'Pedidos', pista: 'solicitudes recibidas',
          detalle: 'Revisa los pedidos que la tienda te ha solicitado y confirma su atención.',
          mensajeIcono: 'fa-file-invoice',
          mensaje: 'Módulo de pedidos activo. Aquí verás las órdenes de compra pendientes, aprobadas y completadas.',
        },
        {
          view: 'despachos', title: 'Despachos', icon: 'fa-truck-ramp-box', valor: 'Envíos', pista: 'actualizar estados',
          detalle: 'Administra los envíos y cambia su estado (Preparando, En camino, Entregado, etc.).',
          mensajeIcono: 'fa-truck-ramp-box',
          mensaje: 'Módulo de despachos activo. Aquí podrás actualizar el estatus de cada suministro enviado.',
        },
      ],
    },
  ],
};

export default function DashboardProveedor() {
  const sesion = useMemo(() => {
    try {
      return JSON.parse(localStorage.getItem(CONFIG.sessionKey) || 'null');
    } catch {
      return null;
    }
  }, []);

  const renderVista = (view) => {
    if (view === 'pedidos') {
      return (
        <PedidosCompraPanel
          titulo="Pedidos de compra"
          subtitulo="Revisa los pedidos que la tienda te ha solicitado y confirma su atención."
          soloEnProceso={true}
          documentoProveedor={sesion?.documento ?? sesion?.prv_documento ?? null}
        />
      );
    }
    return null;
  };

  return <PanelPortal config={CONFIG} renderVista={renderVista} />;
}