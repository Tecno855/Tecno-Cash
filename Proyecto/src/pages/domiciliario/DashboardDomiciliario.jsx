import React from 'react';
import PanelPortal from '../../components/PanelUsuariosDP';
import GestionAsignacionEntregas from './GestionAsignacionEntregas';
import GestionEntregas from '../admin/GestionEntregas';

const CONFIG = {
  sessionKey: 'tecnocash_session',
  rolPorDefecto: 'Domiciliario',
  nombrePanel: 'Panel Domicilios',
  nombrePortal: 'Portal de Domiciliario',
  estadoSidebar: 'Repartidor Activo',
  etiquetaMenu: 'Menú de domiciliario',
  eyebrow: 'ZONA DE REPARTIDOR',
  textoBienvenida:
    'Desde aquí puedes consultar las ventas asignadas, gestionar tus rutas, actualizar el estado de tus entregas y subir la evidencia fotográfica.',
  iconoBienvenida: 'fa-motorcycle',
  secciones: [
    {
      title: 'Operaciones de Reparto',
      items: [
        {
          view: 'entregas',
          title: 'Gestión de Entrega',
          icon: 'fa-map-location-dot',
          valor: 'Rutas',
          pista: 'actualizar estados',
          render: (volver) => <GestionAsignacionEntregas onVolver={volver} />,
        },
        {
          view: 'evidencia',
          title: 'Evidencia de Entrega',
          icon: 'fa-camera',
          valor: 'Fotos',
          pista: 'comprobar entregas',
          detalle: 'Sube el comprobante fotográfico de las entregas realizadas.',
          mensajeIcono: 'fa-info-circle',
          mensaje: 'Selecciona una entrega para adjuntar su evidencia fotográfica.',
          render: (volver) => <GestionEntregas onVolver={volver} />,
        },
      ],
    },
  ],
};

export default function DashboardDomiciliario() {
  return <PanelPortal config={CONFIG} />;
}