import React, { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { apiFetch, mensajeError } from '../../services/api';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/administrador.css';
import '../../style/admin/gestion_compra_proveedores.css';

const hoy = () => new Date().toISOString().slice(0, 10);

const inicial = () => ({
  epr_id: '',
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

export default function CompraProveedores() {
  const nav = useNavigate();

  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [form, setForm] = useState(inicial());
  const [cargando, setCargando] = useState(true);

  const cargar = async () => {
    try {
      const [p, pr] = await Promise.all([
        apiFetch('/api/empresas-proveedoras'),
        apiFetch('/api/productos'),
      ]);
      if (!p.ok || !pr.ok) throw new Error();

      setProveedores(await p.json());
      setProductos(await pr.json());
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
      empresa: Number(form.epr_id),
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
          <span>Comprar a proveedores</span>
          <small>Registrar una compra a una empresa proveedora</small>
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
              Empresa proveedora
              <select
                required
                name="epr_id"
                value={form.epr_id}
                onChange={change}
                style={inputStyle}
              >
                <option value="">Seleccionar empresa</option>
                {proveedores.map((e) => (
                  <option key={e.id} value={e.id}>
                    {e.nombre}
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
      </div>
    </main>
  );
}