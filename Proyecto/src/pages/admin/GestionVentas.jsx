import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css'; // estilos de tabla y paginador compartidos
import '../../style/admin/gestion_tienda.css';
import '../../style/admin/gestion_ventas.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API_VENTAS = '/api/ventas';
const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

const formatoMoneda = (val) => '$' + Number(val || 0).toLocaleString('es-CO');

const resumenProductos = (venta) =>
  venta.productos && venta.productos.length > 0
    ? venta.productos.map((p) => `${p.cantidad}× ${p.nombre}`).join(', ')
    : 'Sin productos';

const claseBadge = (estado) => {
  const e = String(estado || '').toLowerCase();
  if (e === 'pagado' || e === 'completada') return 'disponible';
  if (e === 'en proceso') return 'en_proceso';
  return 'agotado';
};

const COLUMNAS = [
  { titulo: 'ID Venta', render: (v) => <strong>{v.id}</strong> },
  { titulo: 'Cliente', render: (v) => v.cliente },
  { titulo: 'Producto', render: resumenProductos },
  { titulo: 'Precio Total', render: (v) => formatoMoneda(v.total) },
  { titulo: 'Tipo Pago', render: (v) => v.metodoPago },
  { titulo: 'Cuanto va a pagar', render: (v) => formatoMoneda(v.pagaCon || v.total) },
  { titulo: 'Nombre del que recibe', render: (v) => v.recibe || v.cliente },
  { titulo: 'Fecha', render: (v) => (v.fecha ? new Date(v.fecha).toLocaleDateString() : 'N/A') },
  { titulo: 'Documento domiciliario', render: (v) => v.domiciliario || 'Sin asignar' },
  { titulo: 'Estado', render: (v) => <span className={`badge ${claseBadge(v.estado)}`}>{v.estado}</span> },
];

const OPCIONES_ESTADO = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'completada', label: 'Completada' },
  { value: 'en proceso', label: 'En proceso' },
  { value: 'cancelada', label: 'Cancelada' },
];

export default function GestionVentas() {
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({});

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  const cargarVentas = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch(API_VENTAS);
      if (!res.ok) throw new Error('No se pudo conectar con el servidor de ventas');
      const data = await res.json();
      setVentas(Array.isArray(data) ? data : []);
    } catch {
      setError('No se pudo conectar con el servidor de ventas. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargarVentas(); }, []);

  const textoBusqueda = busqueda.trim().toLowerCase();
  const ventasFiltradas = ventas.filter((v) => {
    const estadoStr = String(v.estado || '').toLowerCase();
    const coincideEstado = filtroEstado === 'todos' || estadoStr === filtroEstado.toLowerCase();

    const coincideTexto = !textoBusqueda || Object.values(v).some((val) => {
      if (Array.isArray(val)) {
        return val.some((prod) => JSON.stringify(prod).toLowerCase().includes(textoBusqueda));
      }
      return String(val ?? '').toLowerCase().includes(textoBusqueda);
    });

    return coincideEstado && coincideTexto;
  });
  const pag = usePaginacion(ventasFiltradas, { porPaginaInicial: 5, reinicio: [textoBusqueda, filtroEstado] });

  const abrirEdicion = (venta) => {
    setEditando(venta);
    setForm({
      cliente: venta.cliente || '',
      producto: resumenProductos(venta),
      total: venta.total || 0,
      metodoPago: venta.metodoPago || 'Contraentrega',
      pagaCon: venta.pagaCon || venta.total || 0,
      estado: venta.estado || 'En proceso',
    });
  };

  const cerrarEdicion = () => setEditando(null);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

    const guardarCambios = async (e) => {
    e.preventDefault();
    try {
      const res = await apiFetch(`${API_VENTAS}/${editando.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          metodoPago: form.metodoPago,
          pagaCon: parseFloat(form.pagaCon) || 0,
          estado: form.estado,
        }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'Error al actualizar en el servidor'));

      const ventaActualizada = await res.json();
      setVentas(ventas.map((v) => (v.id === editando.id ? ventaActualizada : v)));
      cerrarEdicion();
      Swal.fire({ icon: 'success', title: 'Venta actualizada', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message || 'No se pudo actualizar la venta.', ...swalOscuro });
    }
  };

  const eliminarVenta = async (venta) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar venta?',
      text: `¿Estás seguro de eliminar la venta ${venta.id}?`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      const res = await apiFetch(`${API_VENTAS}/${venta.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res, 'No se pudo eliminar la venta.'));

      setVentas(ventas.filter((v) => v.id !== venta.id));
      Swal.fire({ icon: 'success', title: 'Venta eliminada', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: err.message || 'No se pudo eliminar la venta.', ...swalOscuro });
    }
  };

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/administrador">
            <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 40 }} />
          </Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>Hola, <strong className="admin-name">{sesion?.nombre || 'Administrador'}</strong></span>
        </div>
      </nav>

      <div className="admin-container">
        <div className="admin-header">
          <h1><i className="fa-solid fa-chart-line"></i> Gestion de Ventas</h1>
          <button className="btn-agregar" onClick={() => Swal.fire({ icon: 'info', title: 'Reporte', text: 'Generando reporte de ventas...', ...swalOscuro })}>
            <i className="fa-solid fa-file-export"></i> Exportar reporte
          </button>
        </div>

        {cargando && <p className="text-muted">Cargando ventas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por cliente, producto, documento..."
              selects={[{ value: filtroEstado, onChange: setFiltroEstado, opciones: OPCIONES_ESTADO }]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={ventas.length}
              totalFiltrado={ventasFiltradas.length}
              onEditar={abrirEdicion}
              onEliminar={eliminarVenta}
              etiqueta="Ventas"
              vacioSinDatos="No se encontraron registros de ventas"
              vacioSinResultados="No se encontraron registros de ventas"
            />
          </>
        )}
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>

      {editando && (
        <div className="modal-editar active" id="modal-editar" onClick={cerrarEdicion}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" type="button" onClick={cerrarEdicion}>&times;</button>

            <div className="modal-header">
              <div className="ic"><i className="fa-solid fa-cart-shopping"></i></div>
              <div>
                <h2>Editar Venta</h2>
                <p className="sub">Modifique la información del registro de venta seleccionado</p>
              </div>
            </div>

            <form className="form-editar" onSubmit={guardarCambios}>
              <div className="mfield">
                <label>ID Venta</label>
                <input type="text" value={editando.id} readOnly disabled />
              </div>

              <div className="mfield">
                <label htmlFor="ventaCliente">Cliente</label>
                <input type="text" id="ventaCliente" name="cliente" value={form.cliente} readOnly disabled />
              </div>

              <div className="mfield">
                <label htmlFor="ventaProducto">Producto</label>
                <input type="text" id="ventaProducto" name="producto" value={form.producto} readOnly disabled />
              </div>

              <div className="two-col">
                <div className="mfield">
                  <label htmlFor="ventaPrecioTotal">Precio Total</label>
                  <input type="number" id="ventaPrecioTotal" name="total" value={form.total} readOnly disabled />
                </div>
                <div className="mfield">
                  <label htmlFor="ventaMontoPago">Cuánto va a pagar</label>
                  <input type="number" id="ventaMontoPago" name="pagaCon" value={form.pagaCon} onChange={handleChange} required />
                </div>
              </div>

              <div className="two-col">
                <div className="mfield">
                  <label htmlFor="selectTipoPago">Tipo Pago</label>
                  <select id="selectTipoPago" name="metodoPago" value={form.metodoPago} onChange={handleChange} required>
                    <option value="Contraentrega">Contraentrega</option>
                    <option value="Nequi">Nequi</option>
                  </select>
                </div>
                <div className="mfield">
                  <label htmlFor="selectEstadoVenta">Estado</label>
                  <select id="selectEstadoVenta" name="estado" value={form.estado} onChange={handleChange} required>
                    <option value="En proceso">En proceso</option>
                    <option value="Completada">Completada</option>
                    <option value="Cancelada">Cancelada</option>
                  </select>
                </div>
              </div>

              <div className="modal-actions">
                <button type="submit" className="btn-guardar-edit">Guardar Cambios</button>
                <button type="button" className="btn-cancelar-edit" onClick={cerrarEdicion}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}