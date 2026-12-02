import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../CSS/CSS_unificado.css';
import '../CSS/gestion_ventas.css';

const API_VENTAS = 'http://localhost:3000/ventas';
const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

export default function GestionVentas() {
  const [ventas, setVentas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  // Estados para búsqueda y filtros
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');

  // Paginación
  const [paginaActual, setPaginaActual] = useState(1);
  const registrosPorPagina = 5;

  // Estado del modal de edición
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({});

  // Sesión actual del administrador
  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  // READ: Cargar ventas desde la API (JSON-Server /ventas)
  const cargarVentas = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await fetch(API_VENTAS);
      if (!res.ok) throw new Error('No se pudo conectar con el servidor de ventas');
      const data = await res.json();
      setVentas(Array.isArray(data) ? data : []);
    } catch (err) {
      setError('No se pudo conectar con la API de ventas. ¿Está corriendo "npm run api"?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarVentas();
  }, []);

  const formatoMoneda = (val) => "$" + Number(val || 0).toLocaleString("es-CO");

  // Filtrado de datos por texto y estado
  const textoBusqueda = busqueda.trim().toLowerCase();
  const ventasFiltradas = ventas.filter((v) => {
    const estadoStr = String(v.estado || '').toLowerCase();
    const coincideEstado = filtroEstado === 'todos' || estadoStr === filtroEstado.toLowerCase();
    
    const coincideTexto = !textoBusqueda || Object.values(v).some((val) => {
      if (Array.isArray(val)) {
        return val.some(prod => JSON.stringify(prod).toLowerCase().includes(textoBusqueda));
      }
      return String(val ?? '').toLowerCase().includes(textoBusqueda);
    });

    return coincideEstado && coincideTexto;
  });

  // Lógica de Paginación
  const totalPaginas = Math.ceil(ventasFiltradas.length / registrosPorPagina) || 1;
  const inicio = (paginaActual - 1) * registrosPorPagina;
  const ventasPaginadas = ventasFiltradas.slice(inicio, inicio + registrosPorPagina);

  const cambiarPagina = (nuevaPagina) => {
    if (nuevaPagina >= 1 && nuevaPagina <= totalPaginas) {
      setPaginaActual(nuevaPagina);
    }
  };

  // Abrir modal de edición
  const abrirEdicion = (venta) => {
    setEditando(venta);
    const primerProducto = venta.productos && venta.productos.length > 0 ? venta.productos[0].nombre : '';
    setForm({
      cliente: venta.cliente || '',
      producto: primerProducto,
      total: venta.total || 0,
      metodoPago: venta.metodoPago || 'Efectivo',
      pagaCon: venta.pagaCon || venta.total || 0,
      estado: venta.estado || 'Pagado',
    });
  };

  const cerrarEdicion = () => setEditando(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // UPDATE: Guardar cambios de la venta mediante PATCH o PUT
  const guardarCambios = async (e) => {
    e.preventDefault();
    try {
      const ventaActualizada = {
        ...editando,
        cliente: form.cliente,
        total: parseFloat(form.total) || 0,
        metodoPago: form.metodoPago,
        pagaCon: parseFloat(form.pagaCon) || parseFloat(form.total) || 0,
        estado: form.estado,
      };

      const res = await fetch(`${API_VENTAS}/${editando.id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(ventaActualizada),
      });

      if (!res.ok) throw new Error('Error al actualizar en el servidor');

      setVentas(ventas.map(v => v.id === editando.id ? ventaActualizada : v));
      cerrarEdicion();
      Swal.fire({ icon: 'success', title: 'Venta actualizada', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch (err) {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo actualizar la venta.', ...swalOscuro });
    }
  };

  // DELETE: Eliminar venta
  const eliminarVenta = async (id) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar venta?',
      text: `¿Estás seguro de eliminar la venta ${id}?`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      const res = await fetch(`${API_VENTAS}/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();

      setVentas(ventas.filter(v => v.id !== id));
      Swal.fire({ icon: 'success', title: 'Venta eliminada', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo eliminar la venta.', ...swalOscuro });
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
        {/* HEADER */}
        <div className="admin-header">
          <h1><i className="fa-solid fa-chart-line"></i> Gestion de Ventas</h1>
          <button className="btn-agregar" onClick={() => Swal.fire({ icon: 'info', title: 'Reporte', text: 'Generando reporte de ventas...', ...swalOscuro })}>
            <i className="fa-solid fa-file-export"></i> Exportar reporte
          </button>
        </div>

        {/* FILTROS */}
        <div className="search-bar mb-3">
          <select 
            className="filter-select"
            value={filtroEstado}
            onChange={(e) => { setFiltroEstado(e.target.value); setPaginaActual(1); }}
          >
            <option value="todos">Todos los estados</option>
            <option value="pagado">Pagado</option>
            <option value="completada">Completada</option>
            <option value="en proceso">En proceso</option>
            <option value="cancelada">Cancelada</option>
          </select>
        </div>

        {cargando && <p className="text-muted">Cargando ventas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {/* TABLA DE HISTORIAL DE VENTAS */}
        {!cargando && !error && (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>ID Venta</th>
                  <th>Cliente</th>
                  <th>Producto</th>
                  <th>Precio Total</th>
                  <th>Tipo Pago</th>
                  <th>Cuanto va a pagar</th>
                  <th>Nombre del que recibe</th>
                  <th>Fecha</th>
                  <th>Documento domiciliario</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {ventasPaginadas.length === 0 ? (
                  <tr>
                    <td colSpan="11" style={{ textAlign: 'center', padding: '20px' }}>No se encontraron registros de ventas</td>
                  </tr>
                ) : (
                  ventasPaginadas.map((venta) => {
                    const nombreProducto = venta.productos && venta.productos.length > 0 ? venta.productos[0].nombre : "Producto genérico";
                    const estadoLower = String(venta.estado || '').toLowerCase();
                    
                    let badgeClase = "disponible";
                    if (estadoLower === "pagado" || estadoLower === "completada") {
                      badgeClase = "disponible";
                    } else if (estadoLower === "en proceso") {
                      badgeClase = "en_proceso";
                    } else {
                      badgeClase = "agotado";
                    }

                    return (
                      <tr key={venta.id}>
                        <td><strong>{venta.id}</strong></td>
                        <td>{venta.cliente}</td>
                        <td>{nombreProducto}</td>
                        <td>{formatoMoneda(venta.total)}</td>
                        <td>{venta.metodoPago}</td>
                        <td>{formatoMoneda(venta.pagaCon || venta.total)}</td>
                        <td>{venta.cliente}</td>
                        <td>{venta.fecha ? new Date(venta.fecha).toLocaleDateString() : 'N/A'}</td>
                        <td>N/A</td>
                        <td><span className={`badge ${badgeClase}`}>{venta.estado}</span></td>
                        <td className="acciones">
                          <button className="btn-editar" title="Editar" onClick={() => abrirEdicion(venta)}>
                            <i className="fa-solid fa-edit"></i>
                          </button>
                          <button className="btn-eliminar" title="Eliminar" onClick={() => eliminarVenta(venta.id)}>
                            <i className="fa-solid fa-trash"></i>
                          </button>
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {/* PAGINACIÓN */}
        {!cargando && totalPaginas > 1 && (
          <div className="paginacion mt-4">
            <button 
              className="page-btn flecha" 
              onClick={() => cambiarPagina(paginaActual - 1)}
              disabled={paginaActual === 1}
            >
              <i className="fa-solid fa-chevron-left"></i>
            </button>
            <div id="numerosPaginas" className="d-flex gap-1 align-items-center">
              {Array.from({ length: totalPaginas }, (_, i) => i + 1).map((num) => (
                <button
                  key={num}
                  className={`page-btn ${num === paginaActual ? 'active' : ''}`}
                  onClick={() => cambiarPagina(num)}
                >
                  {num}
                </button>
              ))}
            </div>
            <button 
              className="page-btn flecha" 
              onClick={() => cambiarPagina(paginaActual + 1)}
              disabled={paginaActual === totalPaginas}
            >
              <i className="fa-solid fa-chevron-right"></i>
            </button>
          </div>
        )}
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>

      {/* MODAL DE EDICIÓN / VER DETALLE DE VENTA */}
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
                <input type="text" id="ventaCliente" name="cliente" value={form.cliente} onChange={handleChange} required />
              </div>

              <div className="mfield">
                <label htmlFor="ventaProducto">Producto</label>
                <input type="text" id="ventaProducto" name="producto" value={form.producto} onChange={handleChange} required />
              </div>

              <div className="two-col">
                <div className="mfield">
                  <label htmlFor="ventaPrecioTotal">Precio Total</label>
                  <input type="number" id="ventaPrecioTotal" name="total" value={form.total} onChange={handleChange} required />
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
                    <option value="Tarjeta">Tarjeta</option>
                    <option value="Efectivo">Efectivo</option>
                    <option value="Transferencia">Transferencia</option>
                    <option value="contraentrega">Contraentrega</option>
                    <option value="nequi">Nequi</option>
                  </select>
                </div>
                <div className="mfield">
                  <label htmlFor="selectEstadoVenta">Estado</label>
                  <select id="selectEstadoVenta" name="estado" value={form.estado} onChange={handleChange} required>
                    <option value="Pagado">Pagado</option>
                    <option value="completada">Completada</option>
                    <option value="en proceso">En proceso</option>
                    <option value="cancelada">Cancelada</option>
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