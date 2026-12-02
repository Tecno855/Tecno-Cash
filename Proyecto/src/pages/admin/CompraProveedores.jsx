import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { apiFetch, mensajeError } from '../../services/api';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';
import '../../style/admin/gestion_compra_proveedores.css';

const hoy = () => new Date().toISOString().slice(0, 10);

const inicial = () => ({
  prv_documento: '',
  com_fecha: hoy(),
  com_estado: 'En proceso',
  pro_codigo: '',
  dco_cantidad: '1',
  dco_precio: '',
});

const cop = (n) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(n) || 0);

const inputStyle = {
  width: '100%',
  padding: 11,
  borderRadius: 8,
  border: '1px solid #343a46',
  background: '#10141b',
  color: '#fff',
  boxSizing: 'border-box',
};

// La API devuelve { id, fecha, proveedor, total, estado, productos[] }; esta pantalla muestra com_* / dco_*
const aVista = (c) => ({
  com_codigo: c.id,
  com_fecha: c.fecha,
  proveedor: c.proveedor,
  com_precio_total: c.total,
  com_estado: c.estado,
  detalles: (c.productos || []).map((d) => ({
    dco_id: d.id,
    producto: d.nombre,
    dco_cantidad: d.cantidad,
    dco_precio: d.precio,
    dco_subtotal: d.subtotal,
    dco_estado: d.estado,
  })),
});

const claseEstado = (estado) =>
  estado === 'Completada'
    ? 'is-done'
    : estado === 'Cancelada'
      ? 'is-cancelled'
      : 'is-progress';

export default function CompraProveedores() {
  const nav = useNavigate();

  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [compras, setCompras] = useState([]);
  const [form, setForm] = useState(inicial());
  const [cargando, setCargando] = useState(true);
  const [detalle, setDetalle] = useState(null);

  const cargar = async () => {
    try {
      const [p, pr, c] = await Promise.all([
        apiFetch('/api/proveedores'),
        apiFetch('/api/productos'),
        apiFetch('/api/compras'),
      ]);
      if (!p.ok || !pr.ok || !c.ok) throw new Error();

      setProveedores(await p.json());
      setProductos(await pr.json());
      setCompras((await c.json()).map(aVista));
    } catch {
      Swal.fire('Error', 'No se pudo cargar la información de compras.', 'error');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargar();
  }, []);

  const change = (e) => {
    setForm((v) => ({ ...v, [e.target.name]: e.target.value }));
  };

  const cambiarProducto = (e) => {
    const prodId = e.target.value;
    const prod = productos.find((x) => String(x.id) === prodId);
    setForm((v) => ({
      ...v,
      pro_codigo: prodId,
      dco_precio: prod ? String(prod.precio) : v.dco_precio,
    }));
  };

  const total = Number(form.dco_cantidad || 0) * Number(form.dco_precio || 0);

  const guardar = async (e) => {
    e.preventDefault();

    const body = {
      proveedor: form.prv_documento,
      fecha: form.com_fecha,
      estado: form.com_estado,
      productos: [
        {
          productoId: Number(form.pro_codigo),
          cantidad: Number(form.dco_cantidad),
          precio: Number(form.dco_precio),
        },
      ],
    };

    try {
      const r = await apiFetch('/api/compras', {
        method: 'POST',
        body: JSON.stringify(body),
      });
      if (!r.ok) throw new Error(await mensajeError(r));

      setForm(inicial());
      await cargar();
      Swal.fire({
        icon: 'success',
        title: 'Compra registrada',
        timer: 1300,
        showConfirmButton: false,
      });
    } catch (err) {
      Swal.fire('Error', err.message || 'No se pudo registrar la compra.', 'error');
    }
  };

  const editarDetalle = async (d) => {
    const { value } = await Swal.fire({
      title: `Editar detalle #${d.dco_id}`,
      html: `
        <input id="cant" type="number" min="1" class="swal2-input" placeholder="Cantidad" value="${d.dco_cantidad}">
        <input id="precio" type="number" min="1" class="swal2-input" placeholder="Precio unitario" value="${d.dco_precio}">
      `,
      focusConfirm: false,
      showCancelButton: true,
      preConfirm: () => ({
        cantidad: Number(document.getElementById('cant').value),
        precio: Number(document.getElementById('precio').value),
      }),
    });

    if (!value) return;

    const r = await apiFetch(`/api/detalle-compras/${d.dco_id}`, {
      method: 'PATCH',
      body: JSON.stringify(value),
    });
    if (!r.ok) return Swal.fire('Error', await mensajeError(r), 'error');

    await cargar();
    setDetalle(null);
  };

  const borrarDetalle = async (id) => {
    const res = await Swal.fire({
      title: '¿Eliminar este producto de la compra?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Eliminar',
    });
    if (!res.isConfirmed) return;

    const r = await apiFetch(`/api/detalle-compras/${id}`, { method: 'DELETE' });
    if (!r.ok) return Swal.fire('Error', await mensajeError(r), 'error');

    await cargar();
    setDetalle(null);
  };

  const borrarCompra = async (id) => {
    const res = await Swal.fire({
      title: '¿Eliminar la compra completa?',
      text: 'También se eliminarán sus detalles.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Eliminar',
    });
    if (!res.isConfirmed) return;

    const r = await apiFetch(`/api/compras/${id}`, { method: 'DELETE' });
    if (!r.ok) return Swal.fire('Error', await mensajeError(r), 'error');

    await cargar();
  };

  const estado = async (c) => {
    const { value } = await Swal.fire({
      title: 'Estado de compra',
      input: 'select',
      inputOptions: {
        'En proceso': 'En proceso',
        Completada: 'Completada',
        Cancelada: 'Cancelada',
      },
      inputValue: c.com_estado,
      showCancelButton: true,
    });
    if (!value) return;

    const r = await apiFetch(`/api/compras/${c.com_codigo}`, {
      method: 'PATCH',
      body: JSON.stringify({ estado: value }),
    });
    if (!r.ok) return Swal.fire('Error', await mensajeError(r), 'error');

    cargar();
  };

  return (
    <main
      className="tc-admin-main tc-crud-page"
      style={{ width: '100%', padding: 24, boxSizing: 'border-box' }}
    >
      <header className="tc-admin-topbar">
        <button
          onClick={() => nav('/administrador')}
          className="tc-admin-icon-button"
        >
          <i className="fa-solid fa-arrow-left" />
        </button>
        <div className="tc-admin-page-title">
          <span>Compras y detalle de compras</span>
          <small>Adquisiciones realizadas a proveedores</small>
        </div>
      </header>

      <div style={{ maxWidth: 1200, margin: '24px auto' }}>
        <section className="tc-admin-panel tc-crud-card" style={{ padding: 24 }}>
          <div className="tc-crud-card-heading">
            <div>
              <span className="tc-crud-eyebrow">ADQUISICIONES</span>
              <h2>Registrar compra</h2>
              <p>Registra los productos adquiridos a tus proveedores.</p>
            </div>
            <span className="tc-crud-heading-icon">
              <i className="fa-solid fa-cart-plus" />
            </span>
          </div>

          <form
            className="tc-crud-form"
            onSubmit={guardar}
            style={{
              display: 'grid',
              gridTemplateColumns: 'repeat(auto-fit,minmax(190px,1fr))',
              gap: 14,
              marginTop: 18,
            }}
          >
            <label className="tc-crud-field">
              Proveedor
              <select
                required
                name="prv_documento"
                value={form.prv_documento}
                onChange={change}
                style={inputStyle}
              >
                <option value="">Seleccionar proveedor</option>
                {proveedores.map((p) => (
                  <option key={p.documento} value={p.documento}>
                    {p.nombre} {p.apellido}
                  </option>
                ))}
              </select>
            </label>

            <label className="tc-crud-field">
              Producto
              <select
                required
                name="pro_codigo"
                value={form.pro_codigo}
                onChange={cambiarProducto}
                style={inputStyle}
              >
                <option value="">Seleccionar producto</option>
                {productos.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.nombre}
                  </option>
                ))}
              </select>
            </label>

            <label className="tc-crud-field">
              Cantidad
              <input
                required
                min="1"
                type="number"
                name="dco_cantidad"
                value={form.dco_cantidad}
                onChange={change}
                style={inputStyle}
              />
            </label>

            <label className="tc-crud-field">
              Precio unitario
              <input
                required
                min="1"
                type="number"
                name="dco_precio"
                value={form.dco_precio}
                onChange={change}
                style={inputStyle}
              />
            </label>

            <label className="tc-crud-field">
              Fecha
              <input
                required
                max={hoy()}
                type="date"
                name="com_fecha"
                value={form.com_fecha}
                onChange={change}
                style={inputStyle}
              />
            </label>

            <label className="tc-crud-field">
              Estado
              <select
                name="com_estado"
                value={form.com_estado}
                onChange={change}
                style={inputStyle}
              >
                <option>En proceso</option>
                <option>Completada</option>
                <option>Cancelada</option>
              </select>
            </label>

            <div style={{ alignSelf: 'end' }}>
              <b>Total: {cop(total)}</b>
              <button
                className="tc-admin-primary-button"
                style={{ display: 'block', marginTop: 8 }}
                type="submit"
              >
                Registrar compra
              </button>
            </div>
          </form>
        </section>

        <section
          className="tc-admin-panel tc-crud-card"
          style={{ padding: 24, marginTop: 20 }}
        >
          <div className="tc-crud-card-heading">
            <div>
              <span className="tc-crud-eyebrow">REGISTROS</span>
              <h2>Historial de compras</h2>
              <p>Consulta cada compra y revisa los productos asociados.</p>
            </div>
            <span className="tc-crud-heading-icon">
              <i className="fa-solid fa-clock-rotate-left" />
            </span>
          </div>

          {cargando ? (
            'Cargando...'
          ) : (
            <div className="tc-crud-table-wrap" style={{ overflowX: 'auto' }}>
              <table
                className="tc-crud-table"
                style={{ width: '100%', borderCollapse: 'collapse', marginTop: 14 }}
              >
                <thead>
                  <tr>
                    {['Código', 'Fecha', 'Proveedor', 'Total', 'Estado', 'Detalles', 'Acciones'].map(
                      (x) => (
                        <th key={x} style={{ padding: 10, textAlign: 'left' }}>
                          {x}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {compras.map((c) => (
                    <tr key={c.com_codigo} style={{ borderTop: '1px solid #333' }}>
                      <td>{c.com_codigo}</td>
                      <td>{String(c.com_fecha).slice(0, 10)}</td>
                      <td>{c.proveedor}</td>
                      <td>{cop(c.com_precio_total)}</td>
                      <td>
                        <span className={`tc-crud-status ${claseEstado(c.com_estado)}`}>
                          {c.com_estado}
                        </span>
                      </td>
                      <td>
                        <button
                          className="tc-crud-btn tc-crud-btn-soft"
                          onClick={() => setDetalle(c)}
                        >
                          Ver {c.detalles.length} producto(s)
                        </button>
                      </td>
                      <td>
                        <button
                          className="tc-crud-btn tc-crud-btn-soft"
                          onClick={() => estado(c)}
                        >
                          Estado
                        </button>{' '}
                        <button
                          className="tc-crud-btn tc-crud-btn-danger"
                          onClick={() => borrarCompra(c.com_codigo)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {!compras.length && <p>No hay compras registradas.</p>}
            </div>
          )}
        </section>

        {detalle && (
          <section
            className="tc-admin-panel tc-crud-card"
            style={{ padding: 24, marginTop: 20 }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between' }}>
              <h2>Detalle de compra #{detalle.com_codigo}</h2>
              <button onClick={() => setDetalle(null)}>Cerrar</button>
            </div>
            <p>
              Proveedor: {detalle.proveedor} · Fecha:{' '}
              {String(detalle.com_fecha).slice(0, 10)}
            </p>
            <div className="tc-crud-table-wrap" style={{ overflowX: 'auto' }}>
              <table className="tc-crud-table" style={{ width: '100%' }}>
                <thead>
                  <tr>
                    {['ID detalle', 'Producto', 'Cantidad', 'Precio', 'Subtotal', 'Estado', 'Acciones'].map(
                      (x) => (
                        <th key={x} style={{ padding: 8, textAlign: 'left' }}>
                          {x}
                        </th>
                      )
                    )}
                  </tr>
                </thead>
                <tbody>
                  {detalle.detalles.map((d) => (
                    <tr key={d.dco_id}>
                      <td>{d.dco_id}</td>
                      <td>{d.producto}</td>
                      <td>{d.dco_cantidad}</td>
                      <td>{cop(d.dco_precio)}</td>
                      <td>{cop(d.dco_subtotal)}</td>
                      <td>
                        <span className={`tc-crud-status ${claseEstado(d.dco_estado)}`}>
                          {d.dco_estado}
                        </span>
                      </td>
                      <td>
                        <button
                          className="tc-crud-btn tc-crud-btn-soft"
                          onClick={() => editarDetalle(d)}
                        >
                          Editar
                        </button>{' '}
                        <button
                          className="tc-crud-btn tc-crud-btn-danger"
                          onClick={() => borrarDetalle(d.dco_id)}
                        >
                          Eliminar
                        </button>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}
      </div>
    </main>
  );
}