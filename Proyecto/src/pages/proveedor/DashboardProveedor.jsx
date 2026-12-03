import React from 'react';
import PanelPortal from '../../components/PanelUsuariosDP';
import PedidosCompraPanel from './PedidosCompraPanel';

// Cada opción del menú pinta su pantalla con el botón de volver al inicio
const Vista = ({ volver, children }) => (
  <>
    <div style={{ marginBottom: '20px' }}>
      <button type="button" className="tc-admin-primary-button" onClick={volver}>
        <i className="fa-solid fa-arrow-left" /> Volver al inicio
      </button>
    </div>
    {children}
  </>
);

const CONFIG = {
  sessionKey: 'tecnocash_session',
  rolPorDefecto: 'Proveedor',
  nombrePanel: 'Panel Proveedor',
  nombrePortal: 'Portal de Proveedor',
  estadoSidebar: 'Proveedor Activo',
  etiquetaMenu: 'Menú de proveedor',
  eyebrow: 'ZONA DE PROVEEDOR',
  textoBienvenida: 'Desde aquí puedes revisar los pedidos de compra y gestionar los despachos que realizas a la tienda.',
  iconoBienvenida: 'fa-boxes-packing',
  secciones: [
    {
      title: 'Operaciones de Suministro',
      items: [
        {
          view: 'pedidos', title: 'Pedidos de Compra', icon: 'fa-file-invoice', valor: 'Pedidos', pista: 'solicitudes recibidas',
          detalle: 'Consulta los pedidos que tu empresa te ha asignado.',
          mensajeIcono: 'fa-file-invoice',
          mensaje: 'Aquí verás las órdenes de compra que tu empresa te asignó.',
          render: (volver) => (
            <Vista volver={volver}>
              <PedidosCompraPanel
                titulo="Pedidos de compra"
                subtitulo="Pedidos que tu empresa te ha asignado: pendientes, completados y cancelados."
                soloEnProceso={null}
                modo="lectura"
              />
            </Vista>
          ),
        },
        {
          view: 'despachos', title: 'Despachos', icon: 'fa-truck-ramp-box', valor: 'Envíos', pista: 'actualizar estados',
          detalle: 'Actualiza el estado de los pedidos que te asignaron: completado o cancelado.',
          mensajeIcono: 'fa-truck-ramp-box',
          mensaje: 'Aquí actualizas el estado de cada pedido asignado.',
          render: (volver) => (
            <Vista volver={volver}>
              <PedidosCompraPanel
                titulo="Despachos"
                subtitulo="Pedidos asignados a ti que siguen en proceso. Márcalos como completados o cancelados cuando corresponda."
                soloEnProceso={true}
                modo="despachos"
              />
            </Vista>
          ),
        },
      ],
    },
  ],
};

export default function DashboardProveedor() {
  return <PanelPortal config={CONFIG} />;
}
