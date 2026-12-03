import React, { useCallback, useEffect, useMemo, useState } from 'react';
import Swal from 'sweetalert2';
import Paginacion from '../../components/Paginacion';
import { usePaginacion } from '../../hooks/usePaginacion';
import { apiFetch, mensajeError } from '../../services/api';

const COLORES_COMPRA = {
  'En proceso': { background: 'rgba(255,190,60,0.2)', color: '#ffbe3c' },
  Completada: { background: 'rgba(40,167,69,0.2)', color: '#28a745' },
  Cancelada: { background: 'rgba(255,95,95,0.2)', color: '#ff5f5f' },
};

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };
const celda = { padding: '10px' };
const estiloSelect = { padding: '4px 8px', borderRadius: '4px', border: '1px solid #333', fontSize: '12px' };
const opcion = { background: '#171b23', color: '#f3f4f7' };
const formatearFecha = (f) => (f ? String(f).slice(0, 10) : '—');
const formatearPrecio = (v) =>
  Number.isNaN(Number(v))
    ? '—'
    : Number(v).toLocaleString('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 });

const Insignia = ({ estado }) => (
  <span style={{ padding: '4px 10px', borderRadius: '999px', fontSize: '12px', ...(COLORES_COMPRA[estado] || COLORES_COMPRA['En proceso']) }}>
    {estado || 'En proceso'}
  </span>
);

/**
 * modo:
 *  - 'asignar'   (empresa proveedora → "Pedidos de compra"): elige cuál de sus proveedores registrados atiende cada pedido
 *  - 'despachos' (proveedor → "Despachos"): actualiza el estado de los pedidos que le asignaron
 *  - 'lectura'   solo consulta
 */
export default function PedidosCompraPanel({
  titulo = 'Pedidos de compra',
  subtitulo = 'Pedidos que la tienda te ha solicitado y siguen en proceso.',
  soloEnProceso = true,
  modo = 'lectura',
}) {
  const [pedidos, setPedidos] = useState([]);
  const [proveedores, setProveedores] = useState([]); // proveedores registrados de la empresa (solo modo asignar)
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');

  const cargarPedidos = useCallback(async () => {
    setCargando(true);
    try {
      const res = await apiFetch('/api/proveedor/pedidos');
      if (!res.ok) {
        setError(await mensajeError(res));
        setPedidos([]);
        return;
      }
      const data = await res.json();
      setError('');
      setPedidos(Array.isArray(data) ? data : []);
      if (modo === 'asignar') {
        const r = await apiFetch('/api/proveedor/contactos');
        if (r.ok) setProveedores(await r.json());
      }
    } catch {
      setPedidos([]);
      setError('No se pudieron cargar los pedidos. Verifica servidor y MySQL.');
    } finally {
      setCargando(false);
    }
  }, [modo]);

  useEffect(() => {
    cargarPedidos();
  }, [cargarPedidos]);

  const pedidosFiltrados = useMemo(
    () => pedidos.filter((p) => (soloEnProceso === null ? true : soloEnProceso ? p.estado === 'En proceso' : p.estado !== 'En proceso')),
    [pedidos, soloEnProceso],
  );

  const pag = usePaginacion(pedidosFiltrados, { porPaginaInicial: 10 });

  const avisarError = (texto) => Swal.fire({ icon: 'error', title: 'No se pudo actualizar', text: texto, ...swalOscuro });
  const avisarOk = (titulo2) => Swal.fire({ icon: 'success', title: titulo2, timer: 1400, showConfirmButton: false, ...swalOscuro });

  const llamar = async (url, cuerpo) => {
    try {
      const res = await apiFetch(url, { method: 'PATCH', body: JSON.stringify(cuerpo) });
      if (!res.ok) {
        await avisarError(await mensajeError(res));
        return false;
      }
      return true;
    } catch {
      await avisarError('No se pudo conectar con el servidor.');
      return false;
    }
  };

  // Empresa: asignar (o dejar sin asignar) el pedido a uno de sus proveedores
  const asignarPedido = async (pedido, documento) => {
    if (documento === (pedido.prv_documento || '')) return;
    if (await llamar(`/api/proveedor/pedidos/${pedido.id}/asignar`, { proveedor: documento || null })) {
      await cargarPedidos();
      await avisarOk(documento ? `Pedido #${pedido.id} asignado` : `Pedido #${pedido.id} sin asignar`);
    }
  };

  // Proveedor: marcar el pedido como completado o cancelado
  const cambiarEstadoPedido = async (pedido, nuevoEstado) => {
    if (!nuevoEstado || nuevoEstado === pedido.estado) return;
    const { isConfirmed } = await Swal.fire({
      icon: 'question',
      title: `¿Marcar el pedido #${pedido.id} como ${nuevoEstado}?`,
      text: 'Una vez cambiado, ya no se puede modificar.',
      showCancelButton: true,
      confirmButtonText: 'Sí, cambiar',
      cancelButtonText: 'Volver',
      ...swalOscuro,
    });
    if (!isConfirmed) {
      await cargarPedidos(); // devuelve el selector a su valor real
      return;
    }
    if (await llamar(`/api/proveedor/pedidos/${pedido.id}`, { estado: nuevoEstado })) {
      await cargarPedidos();
      await avisarOk(`Pedido #${pedido.id} ${nuevoEstado.toLowerCase()}`);
    } else {
      await cargarPedidos();
    }
  };

  const columnas = ['Pedido', 'Fecha', modo === 'asignar' ? 'Proveedor asignado' : 'Contacto', 'Productos', 'Total', 'Estado'];
  const sinPedidos = soloEnProceso === null
    ? 'La empresa aún no te ha asignado pedidos.'
    : soloEnProceso
    ? modo === 'despachos' ? 'No tienes despachos pendientes.' : modo === 'asignar' ? 'No hay pedidos en proceso.' : 'No tienes pedidos en proceso.'
    : 'Aún no hay suministros completados o cancelados.';

  const celdaProveedor = (c) => {
    if (modo !== 'asignar') return c.contacto || '—';
    if (c.estado !== 'En proceso') return c.contacto || 'Sin asignar';
    return (
      <select
        value={c.prv_documento || ''}
        aria-label={`Proveedor del pedido #${c.id}`}
        onChange={(e) => asignarPedido(c, e.target.value)}
        style={{ ...estiloSelect, minWidth: '170px', background: '#1d2330', color: '#f3f4f7' }}
      >
        <option value="" style={opcion}>Sin asignar</option>
        {proveedores.map((p) => (
          <option key={p.prv_documento} value={String(p.prv_documento)} style={opcion}>
            {p.prv_nombre} {p.prv_apellido}
          </option>
        ))}
      </select>
    );
  };

  const celdaEstado = (c) => {
    if (modo !== 'despachos' || c.estado !== 'En proceso') return <Insignia estado={c.estado} />;
    return (
      <select
        value={c.estado}
        aria-label={`Estado del pedido #${c.id}`}
        onChange={(e) => cambiarEstadoPedido(c, e.target.value)}
        style={{ ...estiloSelect, ...COLORES_COMPRA['En proceso'] }}
      >
        {['En proceso', 'Completada', 'Cancelada'].map((est) => (
          <option key={est} value={est} style={opcion}>{est}</option>
        ))}
      </select>
    );
  };

  return (
    <section className="tc-admin-panel">
      <div className="tc-admin-section-heading">
        <div>
          <h2>{titulo}</h2>
          <p>{subtitulo}</p>
        </div>
        <button type="button" className="tc-admin-primary-button" onClick={cargarPedidos}>
          <i className="fa-solid fa-rotate" /> Actualizar
        </button>
      </div>

      {error && (
        <div className="tc-admin-error">
          <i className="fa-solid fa-triangle-exclamation" /> {error}
        </div>
      )}

      {!error && cargando && <p className="tc-admin-empty">Cargando...</p>}

      {!error && !cargando && pedidosFiltrados.length === 0 && <p className="tc-admin-empty">{sinPedidos}</p>}

      {!error && !cargando && pedidosFiltrados.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table style={{ width: '100%', borderCollapse: 'collapse', color: '#fff', marginTop: '15px' }}>
            <thead>
              <tr style={{ borderBottom: '1px solid #444', textAlign: 'left', fontSize: '14px', color: '#aaa' }}>
                {columnas.map((col) => (
                  <th key={col} style={celda}>{col}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {pag.itemsPagina.map((c) => (
                <tr key={c.id} style={{ borderBottom: '1px solid #222', fontSize: '14px', verticalAlign: 'top' }}>
                  <td style={celda}>#{c.id}</td>
                  <td style={{ ...celda, whiteSpace: 'nowrap' }}>{formatearFecha(c.fecha)}</td>
                  <td style={celda}>{celdaProveedor(c)}</td>
                  <td style={celda}>
                    {!Array.isArray(c.productos) || c.productos.length === 0
                      ? '—'
                      : c.productos.map((d, i) => (
                          <div key={`${c.id}-${i}`}>
                            {d.cantidad} × {d.producto}{' '}
                            <small style={{ color: '#aaa' }}>({formatearPrecio(d.precio)})</small>
                          </div>
                        ))}
                  </td>
                  <td style={{ ...celda, whiteSpace: 'nowrap' }}>{formatearPrecio(c.total)}</td>
                  <td style={celda}>{celdaEstado(c)}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <Paginacion {...pag.propsPaginacion} etiqueta="Pedidos" />
        </div>
      )}
    </section>
  );
}
