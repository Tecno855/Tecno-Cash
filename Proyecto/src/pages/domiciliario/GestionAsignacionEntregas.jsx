import React, { useEffect, useState } from 'react';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css'; // estilos de tabla y paginador compartidos
import '../../style/admin/gestion_tienda.css';
import '../../style/admin/gestion_ventas.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_ENTREGAS = '/api/entregas/mis-entregas';
const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

const formatoMoneda = (val) => '$' + Number(val || 0).toLocaleString('es-CO');

const resumenProductos = (venta) => {
  if (Array.isArray(venta.productos) && venta.productos.length > 0) {
    return venta.productos
      .map((p) => `${p.cantidad ?? p.dv_cantidad ?? 1}× ${p.nombre ?? p.pro_nombre ?? 'Producto'}`)
      .join(', ');
  }
  if (typeof venta.productos === 'string' && venta.productos.trim()) {
    return venta.productos;
  }
  return 'Sin productos';
};

const esPendiente = (venta) => String(venta.estado || '').toLowerCase() === 'en proceso';

const claseBadge = (estado) => {
  const e = String(estado || '').toLowerCase();
  if (e === 'completada' || e === 'pagado') return 'disponible';
  if (e === 'en proceso') return 'en_proceso';
  return 'agotado';
};

const obtenerMetodoPago = (v) => v.metodoPago || v.tipoPago || 'N/A';

// Lo que el repartidor necesita saber para cobrar
const textoCobro = (v) =>
  obtenerMetodoPago(v) === 'Contraentrega'
    ? formatoMoneda(v.total ?? v.totalVenta)
    : `Pagado por ${obtenerMetodoPago(v)}`;

const COLUMNAS = [
  { titulo: 'ID Venta', render: (v) => <strong>{v.ventaId ?? v.id}</strong> },
  { titulo: 'Cliente', render: (v) => v.cliente },
  { titulo: 'Dirección', render: (v) => v.direccion || 'Sin dirección' },
  { titulo: 'Nombre del que recibe', render: (v) => v.recibe || v.cliente },
  { titulo: 'Producto', render: resumenProductos },
  { titulo: 'Tipo Pago', render: obtenerMetodoPago },
  { titulo: 'Cobrar al entregar', render: textoCobro },
  { titulo: 'Fecha', render: (v) => (v.fecha ? new Date(v.fecha).toLocaleDateString() : 'N/A') },
  { titulo: 'Estado', render: (v) => <span className={`badge ${claseBadge(v.estado)}`}>{v.estado}</span> },
];

const OPCIONES_ESTADO = [
  { value: 'todos', label: 'Todas mis entregas' },
  { value: 'en proceso', label: 'Pendientes' },
  { value: 'completada', label: 'Entregadas' },
];

export default function GestionEntregas({ onVolver }) {
  const [entregas, setEntregas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('en proceso');
  const [detalle, setDetalle] = useState(null);
  const [guardando, setGuardando] = useState(false);

  const cargarEntregas = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch(API_ENTREGAS);
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudieron cargar tus entregas'));
      const data = await res.json();
      setEntregas(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || 'No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarEntregas();
  }, []);

  const textoBusqueda = busqueda.trim().toLowerCase();
  const entregasFiltradas = entregas.filter((v) => {
    const estadoStr = String(v.estado || '').toLowerCase();
    const coincideEstado = filtroEstado === 'todos' || estadoStr === filtroEstado;

    const coincideTexto =
      !textoBusqueda ||
      Object.values(v).some((val) => {
        if (Array.isArray(val)) {
          return val.some((prod) => JSON.stringify(prod).toLowerCase().includes(textoBusqueda));
        }
        return String(val ?? '').toLowerCase().includes(textoBusqueda);
      });

    return coincideEstado && coincideTexto;
  });

  const pag = usePaginacion(entregasFiltradas, {
    porPaginaInicial: 5,
    reinicio: [textoBusqueda, filtroEstado],
  });

  const pendientes = entregas.filter(esPendiente).length;

  const abrirDetalle = (venta) => setDetalle(venta);
  const cerrarDetalle = () => setDetalle(null);

  const marcarEntregada = async () => {
    if (!detalle) return;

    const { isConfirmed } = await Swal.fire({
      icon: 'question',
      title: '¿Marcar como entregada?',
      text: `La entrega #${detalle.id} (venta #${detalle.ventaId ?? detalle.id}) pasará a Completada.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, entregada',
      cancelButtonText: 'Cancelar',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      setGuardando(true);
      const res = await apiFetch(`${API_ENTREGAS}/${detalle.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: 'Completada' }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo actualizar la entrega'));

      const actualizada = await res.json();
      setEntregas((prev) =>
        prev.map((v) =>
          v.id === detalle.id ? { ...v, ...actualizada, estado: actualizada?.estado || 'Completada' } : v
        )
      );
      cerrarDetalle();
      Swal.fire({
        icon: 'success',
        title: 'Entrega completada',
        timer: 1500,
        showConfirmButton: false,
        ...swalOscuro,
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.message || 'No se pudo actualizar la entrega.',
        ...swalOscuro,
      });
    } finally {
      setGuardando(false);
    }
  };

  return (
    <>
      <div className="admin-container">
        <div className="admin-header">
          <h1><i className="fa-solid fa-map-location-dot"></i> Gestión de Entrega</h1>
          {onVolver && (
            <button type="button" className="btn-agregar" onClick={onVolver}>
              <i className="fa-solid fa-arrow-left"></i> Volver al panel
            </button>
          )}
        </div>

        {cargando && <p className="text-muted">Cargando tus entregas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <p className="text-muted">
              {pendientes === 0
                ? 'No tienes entregas pendientes.'
                : `Tienes ${pendientes} entrega(s) pendiente(s).`}
            </p>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por cliente, dirección, producto, quien recibe..."
              selects={[{ value: filtroEstado, onChange: setFiltroEstado, opciones: OPCIONES_ESTADO }]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={entregas.length}
              totalFiltrado={entregasFiltradas.length}
              onEditar={abrirDetalle}
              etiqueta="Entregas"
              vacioSinDatos="Aún no tienes entregas asignadas"
              vacioSinResultados="No se encontraron entregas con ese filtro"
            />
          </>
        )}
      </div>

      {detalle && (
        <div className="modal-editar active" id="modal-editar" onClick={cerrarDetalle}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" type="button" onClick={cerrarDetalle}>&times;</button>

            <div className="modal-header">
              <div className="ic"><i className="fa-solid fa-truck-fast"></i></div>
              <div>
                <h2>Entrega #{detalle.id}</h2>
                <p className="sub">Revisa los datos del pedido y confirma cuando lo entregues</p>
              </div>
            </div>

            <form className="form-editar" onSubmit={(e) => { e.preventDefault(); marcarEntregada(); }}>
              <div className="two-col">
                <div className="mfield">
                  <label>Cliente</label>
                  <input type="text" value={detalle.cliente} readOnly disabled />
                </div>
                <div className="mfield">
                  <label>Quien recibe</label>
                  <input type="text" value={detalle.recibe || detalle.cliente} readOnly disabled />
                </div>
              </div>

              <div className="mfield">
                <label>Dirección</label>
                <input type="text" value={detalle.direccion || 'Sin dirección'} readOnly disabled />
              </div>

              <div className="mfield">
                <label>Producto</label>
                <input type="text" value={resumenProductos(detalle)} readOnly disabled />
              </div>

              <div className="two-col">
                <div className="mfield">
                  <label>Tipo Pago</label>
                  <input type="text" value={obtenerMetodoPago(detalle)} readOnly disabled />
                </div>
                <div className="mfield">
                  <label>Cobrar al entregar</label>
                  <input type="text" value={textoCobro(detalle)} readOnly disabled />
                </div>
              </div>

              {obtenerMetodoPago(detalle) === 'Contraentrega' && (
                <div className="two-col">
                  <div className="mfield">
                    <label>El cliente paga con</label>
                    <input type="text" value={formatoMoneda(detalle.pagaCon)} readOnly disabled />
                  </div>
                  <div className="mfield">
                    <label>Vueltas a devolver</label>
                    <input type="text" value={formatoMoneda(detalle.vueltas)} readOnly disabled />
                  </div>
                </div>
              )}

              <div className="mfield">
                <label>Estado</label>
                <input type="text" value={detalle.estado} readOnly disabled />
              </div>

              <div className="modal-actions">
                {esPendiente(detalle) && (
                  <button type="submit" className="btn-guardar-edit" disabled={guardando}>
                    {guardando ? 'Guardando...' : 'Marcar como entregada'}
                  </button>
                )}
                <button type="button" className="btn-cancelar-edit" onClick={cerrarDetalle}>Cerrar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}