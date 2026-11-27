import React from 'react';
import PanelPortal from '../../components/PanelUsuariosDP';
import EvidenciaEntrega from './EvidenciaEntrega';

const CONFIG = {
  sessionKey: 'sesionDomiciliario',
  rolPorDefecto: 'Domiciliario',
  nombrePanel: 'Panel Domicilios',
  nombrePortal: 'Portal de Domiciliario',
  estadoSidebar: 'Repartidor Activo',
  etiquetaMenu: 'Menú de domiciliario',
  eyebrow: 'ZONA DE REPARTIDOR',
  textoBienvenida: 'Desde aquí puedes consultar las ventas asignadas, gestionar tus rutas, actualizar el estado de tus entregas y subir la evidencia fotográfica.',
  iconoBienvenida: 'fa-motorcycle',
  secciones: [
    {
      title: 'Operaciones de Reparto',
      items: [
        {
          view: 'ventas', title: 'Gestión de Ventas', icon: 'fa-cash-register', valor: 'Ver', pista: 'pedidos y ventas',
          detalle: 'Consulta las transacciones y pedidos listos para despacho.',
          mensajeIcono: 'fa-info-circle',
          mensaje: 'Módulo de ventas conectado para el repartidor. Aquí visualizarás el listado de ventas aprobadas pendientes por entregar.',
        },
        {
          view: 'entregas', title: 'Gestión de Entrega', icon: 'fa-map-location-dot', valor: 'Rutas', pista: 'actualizar estados',
          detalle: 'Administra las rutas asignadas y cambia el estado de los pedidos (En camino, Entregado, etc.).',
          mensajeIcono: 'fa-truck-fast',
          mensaje: 'Módulo de gestión de entregas activo. Aquí podrás actualizar el estatus operativo de cada paquete en ruta.',
        },
        {
          view: 'evidencia', title: 'Evidencia de Entrega', icon: 'fa-camera', valor: 'Fotos', pista: 'comprobar entregas',
          render: (volver) => <EvidenciaEntrega onVolver={volver} />,
        },
      ],
    },
  ],
};

export default function DashboardDomiciliario() {
  return <PanelPortal config={CONFIG} />;
}