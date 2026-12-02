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
const API_DOMICILIARIOS = '/api/domiciliarios';
const API_ENTREGAS = '/api/entregas';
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

const OPCIONES_FILTRO = [
  { value: 'todos', label: 'Todas las ventas' },
  { value: 'sin asignar', label: 'Sin domiciliario' },
  { value: 'asignadas', label: 'Con domiciliario' },
];

const OPCIONES_ESTADO = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'completada', label: 'Completada' },
  { value: 'en proceso', label: 'En proceso' },
  { value: 'cancelada', label: 'Cancelada' },
];

// Tolera que el backend devuelva { documento, nombre } o { documento, nombres, apellidos }
const normalizarDomiciliario = (d) => ({
  documento: String(d.documento ?? d.dom_documento ?? ''),
  nombre: (d.nombre ?? `${d.nombres ?? ''} ${d.apellidos ?? ''}`).trim(),
});

const obtenerRutaPanel = (sesion) => {
  const rol = String(sesion?.rol || '').toLowerCase();
  const tipo = String(sesion?.tipo || '').toLowerCase();

  if (
    rol.includes('empresa domicili') ||
    rol.includes('empresadomicili') ||
    tipo === 'domiciliaria'
  ) {
    return '/dashboardEmpresaDomiciliarios';
  }
  if (rol.includes('proveedor') || tipo === 'proveedora') {
    return '/dashboardEmpresaProveedor';
  }
  if (rol === 'domiciliario') {
    return '/domiciliario';
  }
  return '/administrador';
};

// Crea o actualiza la fila en la tabla `entrega` para que aparezca en el portal del domiciliario
async function sincronizarEntrega(ventaId, domiciliarioDoc) {
  if (!domiciliarioDoc) return;

  const resCrear = await apiFetch(API_ENTREGAS, {
    method: 'POST',
    body: JSON.stringify({
      venta: ventaId,
      domiciliario: domiciliarioDoc,
      estado: 'En proceso',
    }),
  });

  if (resCrear.ok) return;

  // Si la venta ya tiene entrega registrada (409), actualizamos el domiciliario asignado
  if (resCrear.status === 409) {
    const resLista = await apiFetch(API_ENTREGAS);
    if (resLista.ok) {
      const lista = await resLista.json();
      const existente = Array.isArray(lista)
        ? lista.find((e) => Number(e.ventaId ?? e.ven_codigo) === Number(ventaId))
        : null;

      if (existente?.id) {
        const resPatch = await apiFetch(`${API_ENTREGAS}/${existente.id}`, {
          method: 'PATCH',
          body: JSON.stringify({ domiciliario: domiciliarioDoc }),
        });
        if (!resPatch.ok) {
          throw new Error(await mensajeError(resPatch, 'No se pudo actualizar la entrega asignada'));
        }
        return;
      }
    }
  }

  throw new Error(await mensajeError(resCrear, 'No se pudo registrar la entrega para el domiciliario'));
}

export default function AsignacionEntregas() {
  const [ventas, setVentas] = useState([]);
  const [domiciliarios, setDomiciliarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroAsignacion, setFiltroAsignacion] = useState('todos');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({});
  const [guardando, setGuardando] = useState(false);

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');
  const rutaPanel = obtenerRutaPanel(sesion);

  const cargarDatos = async () => {
    try {
      setCargando(true);
      setError('');
      const [resVentas, resDoms] = await Promise.all([apiFetch(API_VENTAS), apiFetch(API_DOMICILIARIOS)]);
      if (!resVentas.ok) throw new Error('ventas');
      if (!resDoms.ok) throw new Error('domiciliarios');
      const dataVentas = await resVentas.json();
      const dataDoms = await resDoms.json();
      setVentas(Array.isArray(dataVentas) ? dataVentas : []);
      setDomiciliarios(Array.isArray(dataDoms) ? dataDoms.map(normalizarDomiciliario) : []);
    } catch {
      setError('No se pudo conectar con el servidor de ventas. ¿Está corriendo "npm run server" y MySQL en XAMPP?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarDatos();
  }, []);

  const nombreDomiciliario = (documento) => {
    if (!documento) return null;
    const d = domiciliarios.find((x) => x.documento === String(documento));
    return d ? d.nombre : `Doc. ${documento}`;
  };

  const COLUMNAS = [
    { titulo: 'ID Venta', render: (v) => <strong>{v.id}</strong> },
    { titulo: 'Cliente', render: (v) => v.cliente },
    { titulo: 'Producto', render: resumenProductos },
    { titulo: 'Precio Total', render: (v) => formatoMoneda(v.total) },
    { titulo: 'Tipo Pago', render: (v) => v.metodoPago },
    { titulo: 'Nombre del que recibe', render: (v) => v.recibe || v.cliente },
    { titulo: 'Fecha', render: (v) => (v.fecha ? new Date(v.fecha).toLocaleDateString() : 'N/A') },
    {
      titulo: 'Domiciliario',
      render: (v) =>
        v.domiciliario ? (
          <span className="badge disponible">{nombreDomiciliario(v.domiciliario)}</span>
        ) : (
          <span className="badge en_proceso">Sin asignar</span>
        ),
    },
    { titulo: 'Estado', render: (v) => <span className={`badge ${claseBadge(v.estado)}`}>{v.estado}</span> },
  ];

  const textoBusqueda = busqueda.trim().toLowerCase();
  const ventasFiltradas = ventas.filter((v) => {
    const estadoStr = String(v.estado || '').toLowerCase();
    const coincideEstado = filtroEstado === 'todos' || estadoStr === filtroEstado.toLowerCase();

    const coincideAsignacion =
      filtroAsignacion === 'todos' ||
      (filtroAsignacion === 'sin asignar' ? !v.domiciliario : !!v.domiciliario);

    const nombreDom = (nombreDomiciliario(v.domiciliario) || '').toLowerCase();
    const coincideTexto =
      !textoBusqueda ||
      nombreDom.includes(textoBusqueda) ||
      Object.values(v).some((val) => {
        if (Array.isArray(val)) {
          return val.some((prod) => JSON.stringify(prod).toLowerCase().includes(textoBusqueda));
        }
        return String(val ?? '').toLowerCase().includes(textoBusqueda);
      });

    return coincideEstado && coincideAsignacion && coincideTexto;
  });

  const pag = usePaginacion(ventasFiltradas, {
    porPaginaInicial: 5,
    reinicio: [textoBusqueda, filtroEstado, filtroAsignacion],
  });

  const abrirAsignacion = (venta) => {
    setEditando(venta);
    setForm({ domiciliario: venta.domiciliario || '' });
  };

  const cerrarAsignacion = () => setEditando(null);
  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const ventaCancelada = editando && String(editando.estado).toLowerCase() === 'cancelada';

  const guardarAsignacion = async (e) => {
    e.preventDefault();
    if (guardando || !editando) return;
    try {
      setGuardando(true);
      const docSeleccionado = form.domiciliario || null;

      const res = await apiFetch(`${API_VENTAS}/${editando.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ domiciliario: docSeleccionado }),
      });
      if (!res.ok) throw new Error(await mensajeError(res, 'Error al asignar el domiciliario'));

      const ventaActualizada = await res.json();

      if (docSeleccionado) {
        await sincronizarEntrega(editando.id, docSeleccionado);
      }

      setVentas((prev) => prev.map((v) => (v.id === editando.id ? ventaActualizada : v)));
      cerrarAsignacion();
      Swal.fire({
        icon: 'success',
        title: docSeleccionado ? 'Domiciliario asignado' : 'Asignación retirada',
        timer: 1500,
        showConfirmButton: false,
        ...swalOscuro,
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.message || 'No se pudo asignar el domiciliario.',
        ...swalOscuro,
      });
    } finally {
      setGuardando(false);
    }
  };

  const sinAsignar = ventas.filter(
    (v) => !v.domiciliario && String(v.estado).toLowerCase() !== 'cancelada'
  ).length;

  return (
    <>
      <nav>
        <div className="logo">
          <Link to={rutaPanel}>
            <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 40 }} />
          </Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>
            Hola, <strong className="admin-name">{sesion?.nombre || sesion?.nombre_completo || 'Usuario'}</strong>
          </span>
        </div>
      </nav>

      <div className="admin-container">
        <div className="admin-header">
          <h1><i className="fa-solid fa-truck-fast"></i> Asignación de Entregas</h1>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            {!cargando && !error && (
              <span className="text-muted">
                {sinAsignar === 0
                  ? 'Todas las ventas vigentes tienen domiciliario'
                  : `${sinAsignar} venta(s) pendientes de asignar`}
              </span>
            )}
            <Link to={rutaPanel} className="btn-cancelar-edit" style={{ textDecoration: 'none' }}>
              &larr; Volver al panel
            </Link>
          </div>
        </div>

        {cargando && <p className="text-muted">Cargando ventas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por cliente, producto, domiciliario..."
              selects={[
                { value: filtroAsignacion, onChange: setFiltroAsignacion, opciones: OPCIONES_FILTRO },
                { value: filtroEstado, onChange: setFiltroEstado, opciones: OPCIONES_ESTADO },
              ]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={ventas.length}
              totalFiltrado={ventasFiltradas.length}
              onEditar={abrirAsignacion}
              etiqueta="Ventas"
              vacioSinDatos="No se encontraron registros de ventas"
              vacioSinResultados="No se encontraron registros de ventas"
            />
          </>
        )}
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>

      {editando && (
        <div className="modal-editar active" id="modal-editar" onClick={cerrarAsignacion}>
          <div className="modal-box" onClick={(e) => e.stopPropagation()}>
            <button className="close-btn" type="button" onClick={cerrarAsignacion}>&times;</button>

            <div className="modal-header">
              <div className="ic"><i className="fa-solid fa-truck-fast"></i></div>
              <div>
                <h2>Asignar Domiciliario</h2>
                <p className="sub">Elija quién entregará esta venta</p>
              </div>
            </div>

            <form className="form-editar" onSubmit={guardarAsignacion}>
              <div className="two-col">
                <div className="mfield">
                  <label>ID Venta</label>
                  <input type="text" value={editando.id} readOnly disabled />
                </div>
                <div className="mfield">
                  <label>Estado</label>
                  <input type="text" value={editando.estado} readOnly disabled />
                </div>
              </div>

              <div className="mfield">
                <label>Cliente</label>
                <input type="text" value={editando.cliente} readOnly disabled />
              </div>

              <div className="mfield">
                <label>Producto</label>
                <input type="text" value={resumenProductos(editando)} readOnly disabled />
              </div>

              <div className="two-col">
                <div className="mfield">
                  <label>Recibe</label>
                  <input type="text" value={editando.recibe || editando.cliente} readOnly disabled />
                </div>
                <div className="mfield">
                  <label>Total a cobrar</label>
                  <input
                    type="text"
                    value={
                      editando.metodoPago === 'Contraentrega'
                        ? formatoMoneda(editando.total)
                        : `${formatoMoneda(editando.total)} (Nequi)`
                    }
                    readOnly
                    disabled
                  />
                </div>
              </div>

              <div className="mfield">
                <label htmlFor="selectDomiciliario">Domiciliario</label>
                <select
                  id="selectDomiciliario"
                  name="domiciliario"
                  value={form.domiciliario}
                  onChange={handleChange}
                  disabled={ventaCancelada}
                >
                  <option value="">Sin asignar</option>
                  {domiciliarios.map((d) => (
                    <option key={d.documento} value={d.documento}>
                      {d.nombre} — Doc. {d.documento}
                    </option>
                  ))}
                </select>
                {ventaCancelada && (
                  <p className="text-muted" style={{ marginTop: 6 }}>
                    Una venta cancelada no se puede asignar.
                  </p>
                )}
                {!ventaCancelada && domiciliarios.length === 0 && (
                  <p className="text-muted" style={{ marginTop: 6 }}>
                    No hay domiciliarios registrados todavía.
                  </p>
                )}
              </div>

              <div className="modal-actions">
                <button type="submit" className="btn-guardar-edit" disabled={ventaCancelada || guardando}>
                  {guardando ? 'Guardando...' : 'Guardar asignación'}
                </button>
                <button type="button" className="btn-cancelar-edit" onClick={cerrarAsignacion}>Cancelar</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </>
  );
}