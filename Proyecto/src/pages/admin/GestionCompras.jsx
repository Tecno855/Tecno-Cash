import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css'; 
import '../../style/admin/gestion_tienda.css';
import '../../style/admin/gestion_ventas.css'; 
import '../../style/admin/gestion_compras_entregas.css';
import { apiFetch, leerJson, mensajeError } from '../../services/api';
import { swalOscuro, moneda, fechaCorta, hoy, claseBadge } from '../../utils/formato';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const ESTADOS = ['Completada', 'En proceso', 'Cancelada'];
const OPCIONES_ESTADO = [
  { value: 'todos', label: 'Todos los estados' },
  { value: 'completada', label: 'Completada' },
  { value: 'en proceso', label: 'En proceso' },
  { value: 'cancelada', label: 'Cancelada' },
];
async function llamar(ruta, metodo = 'GET', cuerpo) {
  const res = await apiFetch(ruta, {
    method: metodo,
    body: cuerpo ? JSON.stringify(cuerpo) : undefined,
  });
  if (!res.ok) throw new Error(await mensajeError(res));
  return leerJson(res);
}

const avisar = (titulo, texto) =>
  Swal.fire({ icon: 'warning', title: titulo, text: texto, ...swalOscuro });

const fallo = (error) =>
  Swal.fire({
    icon: 'error',
    title: 'Error',
    text: error.message || 'No se pudo completar la acción.',
    ...swalOscuro,
  });

const exito = (titulo) =>
  Swal.fire({
    icon: 'success',
    title: titulo,
    timer: 1500,
    showConfirmButton: false,
    ...swalOscuro,
  });

const productosDe = (c) => (Array.isArray(c?.productos) ? c.productos : []);

let contadorLineas = 0;
const lineaNueva = () => ({
  clave: ++contadorLineas,
  productoId: '',
  cantidad: '1',
  precio: '',
});

const resumenProductos = (c) => {
  const lista = productosDe(c);
  return lista.length
    ? lista.map((p) => `${p.cantidad}× ${p.nombre}`).join(', ')
    : 'Sin productos';
};

const Estado = ({ estado }) => (
  <span className={`badge ${claseBadge(estado)}`}>{estado || 'Sin estado'}</span>
);

const Dato = ({ etiqueta, children }) => (
  <div className="tc2-dato">
    <span>{etiqueta}</span>
    <strong>{children}</strong>
  </div>
);

// El pedido se le hace a una EMPRESA proveedora; ella decide cuál de sus proveedores lo atiende
const OpcionesProveedor = ({ proveedores }) =>
  proveedores.map((e) => (
    <option key={e.id} value={e.id}>
      {e.nombre}
    </option>
  ));

const OpcionesProducto = ({ productos, ocultos = new Set() }) =>
  productos
    .filter((p) => !ocultos.has(String(p.id)))
    .map((p) => (
      <option key={p.id} value={p.id}>
        {p.codigo} · {p.nombre}
      </option>
    ));

function FormularioNuevaCompra({ proveedores, productos, onCerrar, onCreada }) {
  const [proveedor, setProveedor] = useState('');
  const [fecha, setFecha] = useState(hoy());
  const [estado, setEstado] = useState('En proceso');
  const [lineas, setLineas] = useState(() => [lineaNueva()]);
  const [guardando, setGuardando] = useState(false);

  const cambiar = (clave, campos) =>
    setLineas((ls) => ls.map((l) => (l.clave === clave ? { ...l, ...campos } : l)));

  const elegirProducto = (clave, productoId) => {
    const p = productos.find((x) => String(x.id) === String(productoId));
    cambiar(clave, {
      productoId,
      precio: p?.precio != null ? String(p.precio) : '',
    });
  };

  const usados = (clave) =>
    new Set(
      lineas
        .filter((l) => l.clave !== clave && l.productoId)
        .map((l) => String(l.productoId))
    );

  const total = lineas.reduce(
    (a, l) => a + (Number(l.cantidad) || 0) * (Number(l.precio) || 0),
    0
  );

  const guardar = async (e) => {
    e.preventDefault();
    if (!proveedor) {
      return avisar('Falta la empresa', 'Selecciona la empresa proveedora a la que le haces el pedido.');
    }
    if (!fecha || fecha > hoy()) {
      return avisar('Fecha inválida', 'La fecha no puede estar vacía ni ser futura.');
    }
    for (const [i, l] of lineas.entries()) {
      const n = `Producto ${i + 1}: `;
      if (!l.productoId) {
        return avisar('Falta un producto', `${n}selecciona el producto.`);
      }
      if (!Number.isInteger(Number(l.cantidad)) || Number(l.cantidad) < 1) {
        return avisar('Cantidad inválida', `${n}la cantidad debe ser un entero mayor a 0.`);
      }
      if (!(Number(l.precio) > 0)) {
        return avisar('Precio inválido', `${n}el precio debe ser mayor a 0.`);
      }
    }

    setGuardando(true);
    try {
      const compra = await llamar('/api/compras', 'POST', {
        empresa: Number(proveedor),
        fecha,
        estado,
        productos: lineas.map((l) => ({
          productoId: Number(l.productoId),
          cantidad: Number(l.cantidad),
          precio: Number(l.precio),
        })),
      });
      onCreada(compra);
      exito('Compra registrada');
    } catch (error) {
      fallo(error);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal-editar active" onClick={onCerrar}>
      <div className="modal-box ancho" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn" type="button" onClick={onCerrar}>
          &times;
        </button>
        <div className="modal-header">
          <div className="ic">
            <i className="fa-solid fa-basket-shopping"></i>
          </div>
          <div>
            <h2>Nueva compra</h2>
            <p className="sub">
              Registra la compra y los productos que le compras al proveedor. Las unidades entran al inventario.
            </p>
          </div>
        </div>

        <form className="form-editar" onSubmit={guardar} noValidate>
          <div className="mfield">
            <label htmlFor="nc-proveedor">Empresa proveedora</label>
            <select
              id="nc-proveedor"
              value={proveedor}
              onChange={(e) => setProveedor(e.target.value)}
            >
              <option value="">Selecciona una empresa</option>
              <OpcionesProveedor proveedores={proveedores} />
            </select>
          </div>

          <div className="two-col">
            <div className="mfield">
              <label htmlFor="nc-fecha">Fecha de la compra</label>
              <input
                id="nc-fecha"
                type="date"
                max={hoy()}
                value={fecha}
                onChange={(e) => setFecha(e.target.value)}
              />
            </div>
            <div className="mfield">
              <label htmlFor="nc-estado">Estado</label>
              <select
                id="nc-estado"
                value={estado}
                onChange={(e) => setEstado(e.target.value)}
              >
                <option value="Completada">Completada</option>
                <option value="En proceso">En proceso</option>
              </select>
            </div>
          </div>

          <h3 className="tc2-seccion">
            <i className="fa-solid fa-clipboard-list"></i> Detalle de la compra
          </h3>

          {lineas.map((l) => {
            const prod = productos.find((p) => String(p.id) === String(l.productoId));
            return (
              <div key={l.clave} className="tc2-linea">
                <div className="mfield">
                  <label>Producto</label>
                  <select
                    value={l.productoId}
                    onChange={(e) => elegirProducto(l.clave, e.target.value)}
                  >
                    <option value="">Selecciona un producto</option>
                    <OpcionesProducto productos={productos} ocultos={usados(l.clave)} />
                  </select>
                </div>
                <div className="mfield">
                  <label>Cantidad</label>
                  <input
                    type="number"
                    min="1"
                    step="1"
                    value={l.cantidad}
                    onChange={(e) => cambiar(l.clave, { cantidad: e.target.value })}
                  />
                </div>
                <div className="mfield">
                  <label>Precio unitario</label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    value={l.precio}
                    onChange={(e) => cambiar(l.clave, { precio: e.target.value })}
                  />
                </div>
                <div className="mfield">
                  <label>Subtotal</label>
                  <div
                    className="tc2-subtotal"
                    title={prod ? `Stock actual: ${prod.stock}` : ''}
                  >
                    {moneda((Number(l.cantidad) || 0) * (Number(l.precio) || 0))}
                  </div>
                </div>
                <button
                  type="button"
                  className="tc2-icono peligro"
                  title="Quitar producto"
                  disabled={lineas.length === 1}
                  onClick={() => setLineas((ls) => ls.filter((x) => x.clave !== l.clave))}
                >
                  <i className="bi bi-trash-fill"></i>
                </button>
              </div>
            );
          })}

          <button
            type="button"
            className="tc2-btn-sec"
            onClick={() => setLineas((ls) => [...ls, lineaNueva()])}
            disabled={lineas.length >= 50}
          >
            <i className="fa-solid fa-plus"></i> Agregar otro producto
          </button>

          <div className="tc2-total">
            <span>Total de la compra</span>
            <strong>{moneda(total)}</strong>
          </div>

          <div className="modal-actions">
            <button type="submit" className="btn-guardar-edit" disabled={guardando}>
              {guardando ? 'Guardando...' : 'Registrar compra'}
            </button>
            <button type="button" className="btn-cancelar-edit" onClick={onCerrar}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

function FormularioEditarCompra({ compra, proveedores, onCerrar, onGuardada }) {
  const [form, setForm] = useState({
    proveedor: String(compra.empresaId ?? ''),
    fecha: compra.fecha,
    estado: compra.estado,
  });
  const [guardando, setGuardando] = useState(false);
  const bloqueada = compra.estado === 'Cancelada';
  const cambiar = (e) => setForm((f) => ({ ...f, [e.target.name]: e.target.value }));

  const guardar = async (e) => {
    e.preventDefault();
    const cambios = {};
    if (form.proveedor !== String(compra.empresaId ?? '')) cambios.empresa = Number(form.proveedor);
    if (form.fecha !== compra.fecha) cambios.fecha = form.fecha;
    if (form.estado !== compra.estado) cambios.estado = form.estado;
    if (!Object.keys(cambios).length) return onCerrar();
    if (!form.fecha || form.fecha > hoy()) {
      return avisar('Fecha inválida', 'La fecha no puede estar vacía ni ser futura.');
    }

    if (cambios.estado === 'Cancelada') {
      const { isConfirmed } = await Swal.fire({
        icon: 'warning',
        title: '¿Cancelar la compra?',
        text: `Se descontarán ${compra.unidades ?? 0} unidad(es) del inventario y la compra no se podrá reactivar.`,
        showCancelButton: true,
        confirmButtonText: 'Sí, cancelar compra',
        cancelButtonText: 'Volver',
        confirmButtonColor: '#ff5f5f',
        ...swalOscuro,
      });
      if (!isConfirmed) return;
    }

    setGuardando(true);
    try {
      onGuardada(await llamar(`/api/compras/${compra.id}`, 'PATCH', cambios));
      exito('Compra actualizada');
    } catch (error) {
      fallo(error);
    } finally {
      setGuardando(false);
    }
  };

  return (
    <div className="modal-editar active" onClick={onCerrar}>
      <div className="modal-box" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn" type="button" onClick={onCerrar}>
          &times;
        </button>
        <div className="modal-header">
          <div className="ic">
            <i className="fa-solid fa-cart-shopping"></i>
          </div>
          <div>
            <h2>Editar compra #{compra.id}</h2>
            <p className="sub">Los productos se editan desde el detalle de la compra.</p>
          </div>
        </div>

        {bloqueada && (
          <div className="tc2-aviso">
            <i className="fa-solid fa-lock"></i> Esta compra está cancelada y ya no se puede modificar.
          </div>
        )}

        <form className="form-editar" onSubmit={guardar} noValidate>
          <div className="mfield">
            <label>N.º de compra</label>
            <input type="text" value={compra.id} readOnly disabled />
          </div>
          <div className="mfield">
            <label htmlFor="ec-proveedor">Empresa proveedora</label>
            <select
              id="ec-proveedor"
              name="proveedor"
              value={form.proveedor}
              onChange={cambiar}
              disabled={bloqueada}
            >
              <OpcionesProveedor proveedores={proveedores} />
            </select>
          </div>
          <div className="two-col">
            <div className="mfield">
              <label htmlFor="ec-fecha">Fecha</label>
              <input
                id="ec-fecha"
                name="fecha"
                type="date"
                max={hoy()}
                value={form.fecha}
                onChange={cambiar}
                disabled={bloqueada}
              />
            </div>
            <div className="mfield">
              <label htmlFor="ec-estado">Estado</label>
              <select
                id="ec-estado"
                name="estado"
                value={form.estado}
                onChange={cambiar}
                disabled={bloqueada}
              >
                {ESTADOS.map((s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ))}
              </select>
            </div>
          </div>
          <div className="mfield">
            <label>Total (suma del detalle)</label>
            <input type="text" value={moneda(compra.total)} readOnly disabled />
          </div>
          <div className="modal-actions">
            <button
              type="submit"
              className="btn-guardar-edit"
              disabled={guardando || bloqueada}
            >
              {guardando ? 'Guardando...' : 'Guardar cambios'}
            </button>
            <button type="button" className="btn-cancelar-edit" onClick={onCerrar}>
              Cancelar
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
function DetalleCompra({ compra, productos, onCerrar, onCambio }) {
  const [editando, setEditando] = useState(null); // { id, cantidad, precio }
  const [nueva, setNueva] = useState({ productoId: '', cantidad: '1', precio: '' });
  const [ocupado, setOcupado] = useState(false);
  const editable = compra.estado !== 'Cancelada';
  const detalleProductos = productosDe(compra);

  const operar = async (fn, mensaje) => {
    setOcupado(true);
    try {
      onCambio(await fn());
      if (mensaje) exito(mensaje);
      return true;
    } catch (error) {
      fallo(error);
      return false;
    } finally {
      setOcupado(false);
    }
  };

  const validar = (cantidad, precio) => {
    if (!Number.isInteger(Number(cantidad)) || Number(cantidad) < 1) {
      avisar('Cantidad inválida', 'La cantidad debe ser un entero mayor a 0.');
      return false;
    }
    if (!(Number(precio) > 0)) {
      avisar('Precio inválido', 'El precio debe ser mayor a 0.');
      return false;
    }
    return true;
  };

  const guardarLinea = async () => {
    if (!validar(editando.cantidad, editando.precio)) return;
    const ok = await operar(
      () =>
        llamar(`/api/detalle-compras/${editando.id}`, 'PATCH', {
          cantidad: Number(editando.cantidad),
          precio: Number(editando.precio),
        }),
      'Producto actualizado'
    );
    if (ok) setEditando(null);
  };

  const quitarLinea = async (l) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Quitar este producto?',
      text: `Se quitará "${l.nombre}" de la compra y se descontarán ${l.cantidad} unidad(es) del inventario.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, quitar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (isConfirmed) {
      operar(() => llamar(`/api/detalle-compras/${l.id}`, 'DELETE'), 'Producto quitado');
    }
  };

  const agregarLinea = async () => {
    if (!nueva.productoId) {
      return avisar('Falta el producto', 'Selecciona el producto que quieres agregar.');
    }
    if (!validar(nueva.cantidad, nueva.precio)) return;
    const ok = await operar(
      () =>
        llamar(`/api/compras/${compra.id}/detalles`, 'POST', {
          productoId: Number(nueva.productoId),
          cantidad: Number(nueva.cantidad),
          precio: Number(nueva.precio),
        }),
      'Producto agregado'
    );
    if (ok) setNueva({ productoId: '', cantidad: '1', precio: '' });
  };

  const elegirNuevo = (productoId) => {
    const p = productos.find((x) => String(x.id) === String(productoId));
    setNueva((n) => ({
      ...n,
      productoId,
      precio: p?.precio != null ? String(p.precio) : '',
    }));
  };

  const yaEnCompra = new Set(detalleProductos.map((p) => String(p.productoId)));
  const prodNueva = productos.find((p) => String(p.id) === String(nueva.productoId));

  return (
    <div className="modal-editar active" onClick={onCerrar}>
      <div className="modal-box ancho" onClick={(e) => e.stopPropagation()}>
        <button className="close-btn" type="button" onClick={onCerrar}>
          &times;
        </button>
        <div className="modal-header">
          <div className="ic">
            <i className="fa-solid fa-clipboard-list"></i>
          </div>
          <div>
            <h2>Detalle de la compra #{compra.id}</h2>
            <p className="sub">Productos que le compraste al proveedor en esta compra.</p>
          </div>
        </div>

        <div className="tc2-resumen">
          <Dato etiqueta="Empresa">{compra.empresa}</Dato>
          <Dato etiqueta="Proveedor asignado">{compra.proveedor}</Dato>
          <Dato etiqueta="Documento">{compra.proveedorDocumento || '—'}</Dato>
          <Dato etiqueta="Fecha">{fechaCorta(compra.fecha)}</Dato>
          <Dato etiqueta="Estado">
            <Estado estado={compra.estado} />
          </Dato>
          <Dato etiqueta="Total">{moneda(compra.total)}</Dato>
        </div>

        {!editable && (
          <div className="tc2-aviso" style={{ marginTop: 14 }}>
            <i className="fa-solid fa-lock"></i> Compra cancelada: el detalle es solo de consulta.
          </div>
        )}

        <h3 className="tc2-seccion">
          <i className="fa-solid fa-boxes-stacked"></i> Productos ({detalleProductos.length})
        </h3>

        <div className="tc2-tabla-wrap">
          <table className="tc2-mini">
            <thead>
              <tr>
                <th>ID detalle</th>
                <th>Código</th>
                <th>Producto</th>
                <th>Cantidad</th>
                <th>Precio unitario</th>
                <th>Subtotal</th>
                <th>Estado</th>
                {editable && <th>Acciones</th>}
              </tr>
            </thead>
            <tbody>
              {detalleProductos.map((l) => {
                const enEdicion = editando?.id === l.id;
                return (
                  <tr key={l.id}>
                    <td>{l.id}</td>
                    <td>{l.codigo}</td>
                    <td>
                      <strong>{l.nombre}</strong>
                    </td>
                    <td>
                      {enEdicion ? (
                        <input
                          className="tc2-input-mini"
                          type="number"
                          min="1"
                          step="1"
                          style={{ width: 80 }}
                          value={editando.cantidad}
                          onChange={(e) =>
                            setEditando({ ...editando, cantidad: e.target.value })
                          }
                        />
                      ) : (
                        l.cantidad
                      )}
                    </td>
                    <td>
                      {enEdicion ? (
                        <input
                          className="tc2-input-mini"
                          type="number"
                          min="0"
                          step="any"
                          value={editando.precio}
                          onChange={(e) =>
                            setEditando({ ...editando, precio: e.target.value })
                          }
                        />
                      ) : (
                        moneda(l.precio)
                      )}
                    </td>
                    <td>
                      {moneda(
                        enEdicion
                          ? (Number(editando.cantidad) || 0) * (Number(editando.precio) || 0)
                          : l.subtotal
                      )}
                    </td>
                    <td>
                      <Estado estado={l.estado} />
                    </td>
                    {editable && (
                      <td>
                        <div className="tc2-iconos">
                          {enEdicion ? (
                            <>
                              <button
                                type="button"
                                className="tc2-icono ok"
                                title="Guardar"
                                disabled={ocupado}
                                onClick={guardarLinea}
                              >
                                <i className="bi bi-check-lg"></i>
                              </button>
                              <button
                                type="button"
                                className="tc2-icono"
                                title="Cancelar"
                                disabled={ocupado}
                                onClick={() => setEditando(null)}
                              >
                                <i className="bi bi-x-lg"></i>
                              </button>
                            </>
                          ) : (
                            <>
                              <button
                                type="button"
                                className="tc2-icono"
                                title="Editar"
                                disabled={ocupado}
                                onClick={() =>
                                  setEditando({
                                    id: l.id,
                                    cantidad: String(l.cantidad),
                                    precio: String(l.precio),
                                  })
                                }
                              >
                                <i className="bi bi-pencil-fill"></i>
                              </button>
                              <button
                                type="button"
                                className="tc2-icono peligro"
                                title="Quitar"
                                disabled={ocupado}
                                onClick={() => quitarLinea(l)}
                              >
                                <i className="bi bi-trash-fill"></i>
                              </button>
                            </>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>

        <div className="tc2-total">
          <span>{compra.unidades ?? 0} unidad(es) · Total</span>
          <strong>{moneda(compra.total)}</strong>
        </div>

        {editable && (
          <>
            <h3 className="tc2-seccion">
              <i className="fa-solid fa-circle-plus"></i> Agregar producto a la compra
            </h3>
            <div className="tc2-linea agregar">
              <div className="mfield">
                <label>Producto</label>
                <select
                  value={nueva.productoId}
                  onChange={(e) => elegirNuevo(e.target.value)}
                >
                  <option value="">Selecciona un producto</option>
                  <OpcionesProducto productos={productos} ocultos={yaEnCompra} />
                </select>
              </div>
              <div className="mfield">
                <label>Cantidad</label>
                <input
                  type="number"
                  min="1"
                  step="1"
                  value={nueva.cantidad}
                  onChange={(e) => setNueva({ ...nueva, cantidad: e.target.value })}
                />
              </div>
              <div className="mfield">
                <label>Precio unitario</label>
                <input
                  type="number"
                  min="0"
                  step="any"
                  value={nueva.precio}
                  onChange={(e) => setNueva({ ...nueva, precio: e.target.value })}
                />
              </div>
              <button
                type="button"
                className="tc2-btn-sec"
                style={{ height: 44 }}
                disabled={ocupado}
                onClick={agregarLinea}
              >
                <i className="fa-solid fa-plus"></i> Agregar
              </button>
            </div>
            {prodNueva && (
              <p className="tc2-ayuda">
                Stock actual de {prodNueva.nombre}: {prodNueva.stock} unidad(es).
              </p>
            )}
          </>
        )}

        <div className="modal-actions">
          <button type="button" className="btn-cancelar-edit" onClick={onCerrar}>
            Cerrar
          </button>
        </div>
      </div>
    </div>
  );
}
const COLUMNAS = [
  { titulo: 'N.º compra', render: (c) => <strong>{c.id}</strong> },
  {
    titulo: 'Proveedor',
    render: (c) => (
      <>
        {c.proveedor}
        <small className="tc2-sub">{c.empresa}</small>
      </>
    ),
  },
  { titulo: 'Fecha', render: (c) => fechaCorta(c.fecha) },
  {
    titulo: 'Productos',
    render: (c) => (
      <span className="tc2-recorte" title={resumenProductos(c)}>
        {resumenProductos(c)}
      </span>
    ),
  },
  { titulo: 'Unidades', render: (c) => c.unidades ?? 0 },
  { titulo: 'Total', render: (c) => moneda(c.total) },
  { titulo: 'Estado', render: (c) => <Estado estado={c.estado} /> },
];

export default function GestionCompras() {
  const [compras, setCompras] = useState([]);
  const [proveedores, setProveedores] = useState([]);
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEstado, setFiltroEstado] = useState('todos');
  const [modal, setModal] = useState(null); // { tipo: 'nueva' | 'editar' | 'detalle', id? }

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  const recargarProductos = () =>
    llamar('/api/productos').then(setProductos).catch(() => {});

  useEffect(() => {
    let activo = true;
    Promise.all([
      llamar('/api/compras'),
      llamar('/api/empresas-proveedoras').catch(() => []),
      llamar('/api/productos').catch(() => []),
    ])
      .then(([c, pv, pr]) => {
        if (!activo) return;
        setCompras(Array.isArray(c) ? c : []);
        setProveedores(Array.isArray(pv) ? pv : []);
        setProductos(Array.isArray(pr) ? pr : []);
      })
      .catch(
        (e) =>
          activo &&
          setError(
            e.message ||
              'No se pudo conectar con el servidor de compras. ¿Está corriendo "npm run dev" en Backend y MySQL en XAMPP?'
          )
      )
      .finally(() => activo && setCargando(false));

    return () => {
      activo = false;
    };
  }, []);

  const texto = busqueda.trim().toLowerCase();
  const filtradas = compras.filter((c) => {
    const estadoCompra = String(c?.estado || '').toLowerCase();
    if (filtroEstado !== 'todos' && estadoCompra !== filtroEstado) return false;
    if (!texto) return true;

    const pajar = [
      c?.id,
      c?.proveedor,
      c?.empresa,
      c?.proveedorDocumento,
      c?.fecha,
      fechaCorta(c?.fecha),
      c?.estado,
      c?.total,
      ...productosDe(c).flatMap((p) => [p?.nombre, p?.codigo]),
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();

    return pajar.includes(texto);
  });

  const pag = usePaginacion(filtradas, {
    porPaginaInicial: 5,
    reinicio: [texto, filtroEstado],
  });

  const reemplazar = (compra) => {
    setCompras((prev) => prev.map((c) => (c.id === compra.id ? compra : c)));
    recargarProductos();
  };

  const eliminar = async (compra) => {
    const vigente = compra.estado !== 'Cancelada';
    const cantProductos = productosDe(compra).length;
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar compra?',
      text: `Se eliminará la compra #${compra.id} con sus ${cantProductos} producto(s) de detalle.${vigente ? ` También se descontarán ${compra.unidades ?? 0} unidad(es) del inventario.` : ''}`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      await llamar(`/api/compras/${compra.id}`, 'DELETE');
      setCompras((prev) => prev.filter((c) => c.id !== compra.id));
      recargarProductos();
      exito('Compra eliminada');
    } catch (e) {
      fallo(e);
    }
  };

  const compraActiva = modal?.id ? compras.find((c) => c.id === modal.id) : null;

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/administrador">
            <img
              src="/Imagenes/Logo Tecno Cash.jpeg"
              alt="Tecno Cash"
              style={{ height: 40 }}
            />
          </Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>
            Hola, <strong className="admin-name">{sesion?.nombre || 'Administrador'}</strong>
          </span>
        </div>
      </nav>

      <div className="admin-container">
        <div className="admin-header">
          <h1>
            <i className="fa-solid fa-cart-shopping"></i> Gestión de Compras
          </h1>
          <button className="btn-agregar" onClick={() => setModal({ tipo: 'nueva' })}>
            <i className="fa-solid fa-plus"></i> Nueva compra
          </button>
        </div>

        {cargando && <p className="text-muted">Cargando compras...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por proveedor, producto, fecha, N.º..."
              selects={[
                {
                  value: filtroEstado,
                  onChange: setFiltroEstado,
                  opciones: OPCIONES_ESTADO,
                },
              ]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={compras.length}
              totalFiltrado={filtradas.length}
              onEditar={(c) => setModal({ tipo: 'editar', id: c.id })}
              onEliminar={eliminar}
              accionesExtra={(c) => (
                <button
                  className="btn-editar"
                  title="Ver detalle"
                  onClick={() => setModal({ tipo: 'detalle', id: c.id })}
                >
                  <i className="bi bi-list-ul"></i>
                </button>
              )}
              etiqueta="Compras"
              vacioSinDatos="Todavía no hay compras registradas"
              vacioSinResultados="No se encontraron compras con esos filtros"
            />
          </>
        )}
      </div>

      <div className="copyright">Derechos de autor: Tecno Cash</div>

      {modal?.tipo === 'nueva' && (
        <FormularioNuevaCompra
          proveedores={proveedores}
          productos={productos}
          onCerrar={() => setModal(null)}
          onCreada={(compra) => {
            setCompras((prev) => [compra, ...prev]);
            recargarProductos();
            setModal({ tipo: 'detalle', id: compra.id });
          }}
        />
      )}

      {modal?.tipo === 'editar' && compraActiva && (
        <FormularioEditarCompra
          compra={compraActiva}
          proveedores={proveedores}
          onCerrar={() => setModal(null)}
          onGuardada={(compra) => {
            reemplazar(compra);
            setModal(null);
          }}
        />
      )}

      {modal?.tipo === 'detalle' && compraActiva && (
        <DetalleCompra
          compra={compraActiva}
          productos={productos}
          onCerrar={() => setModal(null)}
          onCambio={reemplazar}
        />
      )}
    </>
  );
}