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

const celda = { padding: '10px' };
const formatearFecha = (f) => (f ? String(f).slice(0, 10) : '—');
const formatearPrecio = (v) =>
  Number.isNaN(Number(v))
    ? '—'
    : Number(v).toLocaleString('es-CO', {
        style: 'currency',
        currency: 'COP',
        maximumFractionDigits: 0,
      });

export default function PedidosCompraPanel({
  titulo = 'Pedidos de compra',
  subtitulo = 'Pedidos que la tienda te ha solicitado y siguen en proceso.',
  soloEnProceso = true,
  documentoProveedor = null,
}) {
  const [pedidos, setPedidos] = useState([]);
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
    } catch {
      setPedidos([]);
      setError('No se pudieron cargar los pedidos. Verifica servidor y MySQL.');
    } finally {
      setCargando(false);
    }
  }, []);

  useEffect(() => {
    cargarPedidos();
  }, [cargarPedidos]);

  const pedidosFiltrados = useMemo(() => {
    return pedidos.filter((p) => {
      const coincideEstado = soloEnProceso
        ? p.estado === 'En proceso'
        : p.estado !== 'En proceso';
      if (!coincideEstado) return false;
      if (!documentoProveedor) return true;
      const docPedido = String(
        p.prv_documento ?? p.documento_proveedor ?? p.id_proveedor ?? ''
      ).trim();
      return !docPedido || docPedido === String(documentoProveedor).trim();
    });
  }, [pedidos, soloEnProceso, documentoProveedor]);

  const pag = usePaginacion(pedidosFiltrados, { porPaginaInicial: 10 });

  const cambiarEstadoPedido = async (pedido, nuevoEstado) => {
    if (!nuevoEstado || nuevoEstado === pedido.estado) return;
    try {
      const res = await apiFetch(`/api/proveedor/pedidos/${pedido.id}`, {
        method: 'PATCH',
        body: JSON.stringify({ estado: nuevoEstado }),
      });
      if (!res.ok) {
        await Swal.fire({
          icon: 'error',
          title: 'No se pudo actualizar',
          text: await mensajeError(res),
          background: '#171b23',
          color: '#f3f4f7',
        });
        return;
      }
      await cargarPedidos();
      await Swal.fire({
        icon: 'success',
        title: `Pedido #${pedido.id} actualizado`,
        background: '#171b23',
        color: '#f3f4f7',
        timer: 1400,
        showConfirmButton: false,
      });
    } catch {
      await Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo conectar con el servidor.',
        background: '#171b23',
        color: '#f3f4f7',
      });
    }
  };

  return (
    <section className="tc-admin-panel">
      <div className="tc-admin-section-heading">
        <div>
          <h2>{titulo}</h2>
          <p>{subtitulo}</p>
        </div>
        <button
          type="button"
          className="tc-admin-primary-button"
          onClick={cargarPedidos}
        >
          <i className="fa-solid fa-rotate" /> Actualizar
        </button>
      </div>

      {error && (
        <div className="tc-admin-error">
          <i className="fa-solid fa-triangle-exclamation" /> {error}
        </div>
      )}

      {!error && cargando && <p className="tc-admin-empty">Cargando...</p>}

      {!error && !cargando && pedidosFiltrados.length === 0 && (
        <p className="tc-admin-empty">
          {soloEnProceso
            ? 'No tienes pedidos en proceso.'
            : 'Aún no hay suministros completados o cancelados.'}
        </p>
      )}

      {!error && !cargando && pedidosFiltrados.length > 0 && (
        <div style={{ overflowX: 'auto' }}>
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              color: '#fff',
              marginTop: '15px',
            }}
          >
            <thead>
              <tr
                style={{
                  borderBottom: '1px solid #444',
                  textAlign: 'left',
                  fontSize: '14px',
                  color: '#aaa',
                }}
              >
                {['Pedido', 'Fecha', 'Contacto', 'Productos', 'Total', 'Estado'].map(
                  (col) => (
                    <th key={col} style={celda}>
                      {col}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {pag.itemsPagina.map((c) => (
                <tr
                  key={c.id}
                  style={{
                    borderBottom: '1px solid #222',
                    fontSize: '14px',
                    verticalAlign: 'top',
                  }}
                >
                  <td style={celda}>#{c.id}</td>
                  <td style={{ ...celda, whiteSpace: 'nowrap' }}>
                    {formatearFecha(c.fecha)}
                  </td>
                  <td style={celda}>{c.contacto || '—'}</td>
                  <td style={celda}>
                    {!Array.isArray(c.productos) || c.productos.length === 0
                      ? '—'
                      : c.productos.map((d, i) => (
                          <div key={`${c.id}-${i}`}>
                            {d.cantidad} × {d.producto}{' '}
                            <small style={{ color: '#aaa' }}>
                              ({formatearPrecio(d.precio)})
                            </small>
                          </div>
                        ))}
                  </td>
                  <td style={{ ...celda, whiteSpace: 'nowrap' }}>
                    {formatearPrecio(c.total)}
                  </td>
                  <td style={celda}>
                    <select
                      value={c.estado || 'En proceso'}
                      aria-label={`Estado del pedido #${c.id}`}
                      onChange={(e) => cambiarEstadoPedido(c, e.target.value)}
                      style={{
                        padding: '4px 8px',
                        borderRadius: '4px',
                        border: '1px solid #333',
                        fontSize: '12px',
                        ...(COLORES_COMPRA[c.estado] || COLORES_COMPRA['En proceso']),
                      }}
                    >
                      {['En proceso', 'Completada', 'Cancelada'].map((est) => (
                        <option
                          key={est}
                          value={est}
                          style={{ background: '#171b23', color: '#f3f4f7' }}
                        >
                          {est}
                        </option>
                      ))}
                    </select>
                  </td>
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