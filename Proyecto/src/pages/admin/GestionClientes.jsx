import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css';
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const ROLES_INICIALES = ['Administrador', 'Empleado', 'Cliente'];

// Una sola pantalla, tres rutas: cada una muestra y permite solo lo suyo
//  - usuarios    (/gestion_clientes)            datos de las cuentas: editar, inactivar, eliminar
//  - empleados   (/gestion_empleados)           solo empleados, con cargo, pago mensual y fecha de ingreso
//  - designacion (/gestion_designacion_roles)   asignar el rol (Cliente / Empleado / Administrador) a cada usuario
const MODOS = {
  usuarios: {
    titulo: 'Usuarios y roles',
    icono: 'bi-people-fill',
    placeholder: 'Buscar por nombre, correo o documento',
    vacioSinDatos: 'No hay usuarios registrados.',
    vacioSinResultados: 'Ningún usuario coincide con la búsqueda.',
    etiqueta: 'Usuarios',
  },
  empleados: {
    titulo: 'Gestión de empleados',
    icono: 'bi-person-badge-fill',
    placeholder: 'Buscar por nombre, documento, cargo o fecha de ingreso',
    vacioSinDatos: 'Aún no hay empleados. Asigna el rol Empleado desde "Designación de roles".',
    vacioSinResultados: 'Ningún empleado coincide con la búsqueda.',
    etiqueta: 'Empleados',
  },
  designacion: {
    titulo: 'Designación de roles',
    icono: 'bi-person-gear',
    placeholder: 'Buscar por nombre, correo o documento',
    vacioSinDatos: 'No hay usuarios registrados.',
    vacioSinResultados: 'Ningún usuario coincide con la búsqueda.',
    etiqueta: 'Usuarios',
  },
};

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

const hoyISO = () => new Date().toISOString().slice(0, 10);

const formatPagoMensual = (valor) => {
  if (valor === null || valor === undefined || valor === '') return '—';
  const numero = Number(valor);
  if (Number.isNaN(numero)) return String(valor);
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(numero);
};

const formatFechaIngreso = (valor) => {
  if (!valor) return '—';
  return String(valor).slice(0, 10);
};

const obtenerCargoUsuario = (u) => u?.cargo ?? u?.puesto ?? '';
const obtenerPagoUsuario = (u) => u?.salario ?? u?.pago_mensual ?? u?.pagoMensual ?? '';
const obtenerFechaIngreso = (u) => u?.fecha_ingreso ?? u?.fechaIngreso ?? '';

export default function GestionClientes({ modo = 'usuarios' }) {
  const cfg = MODOS[modo] || MODOS.usuarios;
  const [usuarios, setUsuarios] = useState([]);
  const [ROLES, setRoles] = useState(ROLES_INICIALES);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('Todos');

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  // READ: traer usuarios registrados (y los roles disponibles) desde la base de datos
  const cargarUsuarios = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch('/api/usuarios');
      if (!res.ok) throw new Error('Respuesta no válida');
      setUsuarios(await res.json());
      const rolesRes = await apiFetch('/api/roles');
      if (rolesRes.ok) setRoles((await rolesRes.json()).map((r) => r.nombre));
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  const textoBusqueda = busqueda.trim().toLowerCase();
  const usuariosBase = modo === 'empleados' ? usuarios.filter((u) => u.rol === 'Empleado') : usuarios;
  const usuariosFiltrados = usuariosBase.filter((u) => {
    const coincideRol = filtroRol === 'Todos' || u.rol === filtroRol;
    const esEmp = u.rol === 'Empleado';
    const coincideTexto =
      !textoBusqueda ||
      [
        u.nombre_completo,
        u.correo,
        u.documento,
        esEmp ? obtenerCargoUsuario(u) : '',
        esEmp ? obtenerFechaIngreso(u) : '',
      ].some((campo) => String(campo ?? '').toLowerCase().includes(textoBusqueda));
    return coincideRol && coincideTexto;
  });
  const pag = usePaginacion(usuariosFiltrados, {
    porPaginaInicial: 10,
    reinicio: [textoBusqueda, filtroRol],
  });

  const abrirEdicion = (u) => {
    setEditando(u);
    const esEmp = u.rol === 'Empleado';
    const fechaActual = esEmp ? obtenerFechaIngreso(u) : '';
    setForm({
      nombre_completo: u.nombre_completo || '',
      correo: u.correo || '',
      celular: u.celular || '',
      direccion: u.direccion || '',
      rol: u.rol || 'Cliente',
      estado: u.estado || 'Activo',
      cargo: esEmp ? obtenerCargoUsuario(u) : '',
      salario: esEmp ? obtenerPagoUsuario(u) : '',
      fecha_ingreso: fechaActual ? String(fechaActual).slice(0, 10) : '',
    });
  };

  const cerrarEdicion = () => setEditando(null);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setForm((prev) => ({
      ...prev,
      [name]: value,
      ...(name === 'rol' && value !== 'Empleado'
        ? { cargo: '', salario: '', fecha_ingreso: '' }
        : name === 'rol' && value === 'Empleado' && !prev.fecha_ingreso
          ? { fecha_ingreso: hoyISO() }
          : {}),
    }));
  };

  const solicitarDatosEmpleado = async (
    usuarioBase,
    cargoInicial = '',
    pagoInicial = '',
    fechaInicial = ''
  ) => {
    const fechaPorDefecto = fechaInicial ? String(fechaInicial).slice(0, 10) : hoyISO();

    const { value: datosEmpleado, isConfirmed } = await Swal.fire({
      title: 'Datos del empleado',
      html: `
        <div style="text-align:left;display:flex;flex-direction:column;gap:12px;margin-top:8px;">
          <div>
            <label for="swal-cargo" style="display:block;font-size:13px;margin-bottom:4px;">Cargo</label>
            <input
              id="swal-cargo"
              class="swal2-input"
              style="margin:0;width:100%;box-sizing:border-box;"
              placeholder="Ej: Auxiliar de bodega"
              value="${String(cargoInicial).replace(/"/g, '&quot;')}"
            />
          </div>
          <div>
            <label for="swal-pago" style="display:block;font-size:13px;margin-bottom:4px;">Salario / Pago mensual (COP)</label>
            <input
              id="swal-pago"
              type="number"
              min="1"
              step="any"
              class="swal2-input"
              style="margin:0;width:100%;box-sizing:border-box;"
              placeholder="Ej: 1500000"
              value="${String(pagoInicial).replace(/"/g, '&quot;')}"
            />
          </div>
          <div>
            <label for="swal-fecha" style="display:block;font-size:13px;margin-bottom:4px;">Fecha de ingreso</label>
            <input
              id="swal-fecha"
              type="date"
              class="swal2-input"
              style="margin:0;width:100%;box-sizing:border-box;"
              value="${fechaPorDefecto}"
            />
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Guardar rol y datos',
      cancelButtonText: 'Cancelar',
      ...swalOscuro,
      preConfirm: () => {
        const cargo = document.getElementById('swal-cargo')?.value?.trim() || '';
        const pagoRaw = document.getElementById('swal-pago')?.value?.trim() || '';
        const fechaIngreso = document.getElementById('swal-fecha')?.value || '';
        const pagoNum = Number(pagoRaw);

        if (!cargo) {
          Swal.showValidationMessage('Ingresa el cargo del empleado.');
          return false;
        }
        if (!pagoRaw || Number.isNaN(pagoNum) || pagoNum <= 0) {
          Swal.showValidationMessage('Ingresa un salario o pago mensual válido mayor a 0.');
          return false;
        }
        if (!fechaIngreso) {
          Swal.showValidationMessage('Selecciona la fecha de ingreso.');
          return false;
        }
        return { cargo, salario: pagoNum, fecha_ingreso: fechaIngreso };
      },
    });

    if (!isConfirmed || !datosEmpleado) return null;
    return {
      ...datosEmpleado,
      usuario: usuarioBase,
    };
  };

  // UPDATE: PATCH para no tocar la contraseña
  const guardarCambios = async (e) => {
    e.preventDefault();

    if (!form.nombre_completo.trim() || !form.correo.trim()) {
      Swal.fire({
        icon: 'warning',
        title: 'Campos obligatorios',
        text: 'El nombre y el correo no pueden estar vacíos.',
        ...swalOscuro,
      });
      return;
    }

    const esEmpleado = form.rol === 'Empleado';
    const cargoLimpio = (form.cargo || '').trim();
    const pagoNumero = Number(form.salario);
    const fechaIngreso = form.fecha_ingreso || hoyISO();

    if (esEmpleado) {
      if (!cargoLimpio) {
        Swal.fire({
          icon: 'warning',
          title: 'Cargo obligatorio',
          text: 'Debes indicar el cargo del empleado.',
          ...swalOscuro,
        });
        return;
      }
      if (form.salario === '' || form.salario === null || Number.isNaN(pagoNumero) || pagoNumero <= 0) {
        Swal.fire({
          icon: 'warning',
          title: 'Pago mensual obligatorio',
          text: 'Debes ingresar un salario / pago mensual válido.',
          ...swalOscuro,
        });
        return;
      }
    }

    try {
      const payload = {
        ...form,
        correo: form.correo.trim(),
        nombre_completo: form.nombre_completo.trim(),
        cargo: esEmpleado ? cargoLimpio : null,
        salario: esEmpleado ? pagoNumero : null,
        fecha_ingreso: esEmpleado ? fechaIngreso : null,
      };

      const res = await apiFetch(`/api/usuarios/${editando.id}`, {
        method: 'PATCH',
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const texto = await mensajeError(res, 'No se pudo actualizar el usuario.');
        Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: texto, ...swalOscuro });
        return;
      }
      cerrarEdicion();
      await cargarUsuarios();
      Swal.fire({
        icon: 'success',
        title: 'Usuario actualizado',
        timer: 1500,
        showConfirmButton: false,
        ...swalOscuro,
      });
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo conectar con el servidor.',
        ...swalOscuro,
      });
    }
  };

  const cambiarRol = async (u, nuevoRol) => {
    if (nuevoRol === u.rol) return;

    let datosEmpleadoExtra = { cargo: null, salario: null, fecha_ingreso: null };

    if (nuevoRol === 'Empleado') {
      const capturado = await solicitarDatosEmpleado(
        u,
        obtenerCargoUsuario(u),
        obtenerPagoUsuario(u),
        obtenerFechaIngreso(u)
      );
      if (!capturado) return;
      datosEmpleadoExtra = {
        cargo: capturado.cargo,
        salario: capturado.salario,
        fecha_ingreso: capturado.fecha_ingreso,
      };
    } else {
      const { isConfirmed } = await Swal.fire({
        icon: 'question',
        title: '¿Cambiar el rol?',
        text: `${u.nombre_completo} pasará de ${u.rol} a ${nuevoRol}.`,
        showCancelButton: true,
        confirmButtonText: 'Sí, cambiar',
        cancelButtonText: 'Cancelar',
        ...swalOscuro,
      });
      if (!isConfirmed) return;
    }

    try {
      const res = await apiFetch(`/api/usuarios/${u.id}`, {
        method: 'PATCH',
        body: JSON.stringify({
          rol: nuevoRol,
          ...datosEmpleadoExtra,
        }),
      });
      if (!res.ok) {
        Swal.fire({
          icon: 'error',
          title: 'No se pudo cambiar el rol',
          text: await mensajeError(res),
          ...swalOscuro,
        });
        return;
      }
      await cargarUsuarios();
      Swal.fire({
        icon: 'success',
        title: 'Rol actualizado',
        text: `${u.nombre_completo} ahora es ${nuevoRol}.`,
        timer: 1800,
        showConfirmButton: false,
        ...swalOscuro,
      });
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo conectar con el servidor.',
        ...swalOscuro,
      });
    }
  };

  const eliminarUsuario = async (u) => {
    if (sesion && (sesion.id === u.id || String(sesion.documento) === String(u.documento))) {
      Swal.fire({
        icon: 'warning',
        title: 'Acción no permitida',
        text: 'No puedes eliminar tu propia cuenta mientras tienes la sesión activa.',
        ...swalOscuro,
      });
      return;
    }

    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar usuario?',
      text: `Se eliminará a ${u.nombre_completo}. Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      const res = await apiFetch(`/api/usuarios/${u.id}`, { method: 'DELETE' });
      if (!res.ok) {
        Swal.fire({
          icon: 'error',
          title: 'No se pudo eliminar',
          text: await mensajeError(res, 'No se pudo eliminar el usuario.'),
          ...swalOscuro,
        });
        return;
      }
      const datos = await res.json();
      await cargarUsuarios();
      Swal.fire(
        datos.inactivado
          ? { icon: 'info', title: 'Usuario inactivado', text: datos.mensaje, ...swalOscuro }
          : { icon: 'success', title: 'Usuario eliminado', timer: 1500, showConfirmButton: false, ...swalOscuro }
      );
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: 'No se pudo eliminar el usuario.',
        ...swalOscuro,
      });
    }
  };

  const colDocumento = { titulo: 'Documento', render: (u) => u.documento };
  const colNombre = { titulo: 'Nombre', render: (u) => u.nombre_completo };
  const colCorreo = { titulo: 'Correo', render: (u) => u.correo };
  const colCelular = { titulo: 'Celular', render: (u) => u.celular || '—' };
  const colEstado = { titulo: 'Estado', render: (u) => <Badge estado={u.estado} /> };
  const colRolTexto = { titulo: 'Rol', render: (u) => u.rol };
  const colRolSelect = {
    titulo: 'Rol',
    render: (u) => (
      <select
        className="filter-select"
        style={{ marginBottom: 0, padding: '6px 10px' }}
        value={u.rol}
        disabled={sesion?.id === u.id}
        title={sesion?.id === u.id ? 'No puedes cambiar tu propio rol' : 'Cambiar rol'}
        onChange={(e) => cambiarRol(u, e.target.value)}
      >
        {ROLES.map((r) => (
          <option key={r} value={r}>
            {r}
          </option>
        ))}
      </select>
    ),
  };
  const colCargo = { titulo: 'Cargo', render: (u) => obtenerCargoUsuario(u) || '—' };
  const colPago = { titulo: 'Pago mensual', render: (u) => formatPagoMensual(obtenerPagoUsuario(u)) };
  const colIngreso = { titulo: 'Fecha ingreso', render: (u) => formatFechaIngreso(obtenerFechaIngreso(u)) };

  const COLUMNAS_POR_MODO = {
    usuarios: [colDocumento, colNombre, colCorreo, colCelular, colRolTexto, colEstado],
    empleados: [colDocumento, colNombre, colCorreo, colCelular, colCargo, colPago, colIngreso, colEstado],
    designacion: [colDocumento, colNombre, colCorreo, colRolSelect, colEstado],
  };
  const COLUMNAS = COLUMNAS_POR_MODO[modo] || COLUMNAS_POR_MODO.usuarios;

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
          <span>
            Hola,{' '}
            <strong className="admin-name">
              {sesion?.nombre_completo || sesion?.nombre || 'Administrador'}
            </strong>
          </span>
        </div>
      </nav>

      <main className="admin-container">
        <div className="admin-header">
          <h1>
            <i className={`bi ${cfg.icono}`}></i> {cfg.titulo}
          </h1>
          <Link
            to="/administrador"
            style={{
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              backgroundColor: 'rgba(255, 255, 255, 0.08)',
              color: '#f3f4f7',
              padding: '8px 16px',
              borderRadius: '8px',
              textDecoration: 'none',
              fontSize: '14px',
              fontWeight: '500',
              border: '1px solid rgba(255, 255, 255, 0.1)',
              transition: 'all 0.3s ease',
            }}
          >
            <i className="bi bi-arrow-left"></i> Volver al panel
          </Link>
        </div>

        {cargando && <p>Cargando usuarios...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder={cfg.placeholder}
              selects={
                modo === 'empleados'
                  ? []
                  : [
                      {
                        value: filtroRol,
                        onChange: setFiltroRol,
                        opciones: [{ value: 'Todos', label: 'Todos los roles' }, ...ROLES],
                      },
                    ]
              }
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={usuariosBase.length}
              totalFiltrado={usuariosFiltrados.length}
              onEditar={modo === 'designacion' ? undefined : abrirEdicion}
              onEliminar={modo === 'usuarios' ? eliminarUsuario : undefined}
              etiqueta={cfg.etiqueta}
              vacioSinDatos={cfg.vacioSinDatos}
              vacioSinResultados={cfg.vacioSinResultados}
            />
          </>
        )}
      </main>

      <div className={`modal-overlay ${editando ? 'active' : ''}`} onClick={cerrarEdicion}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrarEdicion} aria-label="Cerrar">
            <i className="bi bi-x-lg"></i>
          </button>
          <div className="modal-header">
            <div className="ic">
              <i className="bi bi-person-gear"></i>
            </div>
            <div>
              <h2>Editar usuario</h2>
              <div className="sub">Documento: {editando?.documento}</div>
            </div>
          </div>

          {editando && (
            <form onSubmit={guardarCambios}>
              <div className="mfield">
                <label>Nombre completo</label>
                <input
                  name="nombre_completo"
                  value={form.nombre_completo}
                  onChange={handleChange}
                />
              </div>
              <div className="mfield">
                <label>Correo</label>
                <input
                  type="email"
                  name="correo"
                  value={form.correo}
                  onChange={handleChange}
                />
              </div>
              <div className="two-col">
                <div className="mfield">
                  <label>Celular</label>
                  <input name="celular" value={form.celular} onChange={handleChange} />
                </div>
                <div className="mfield">
                  <label>Dirección</label>
                  <input name="direccion" value={form.direccion} onChange={handleChange} />
                </div>
              </div>
              <div className="two-col">
                <div className="mfield">
                  <label>Rol</label>
                  <input value={form.rol} disabled title='El rol se cambia en "Designación de roles"' />
                </div>
                <div className="mfield">
                  <label>Estado</label>
                  <select name="estado" value={form.estado} onChange={handleChange}>
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
              </div>

              {form.rol === 'Empleado' && (
                <>
                  <div className="two-col">
                    <div className="mfield">
                      <label>Cargo</label>
                      <input
                        name="cargo"
                        placeholder="Ej: Auxiliar de bodega"
                        value={form.cargo || ''}
                        onChange={handleChange}
                      />
                    </div>
                    <div className="mfield">
                      <label>Pago mensual</label>
                      <input
                        type="number"
                        min="1"
                        step="any"
                        name="salario"
                        placeholder="Ej: 1500000"
                        value={form.salario ?? ''}
                        onChange={handleChange}
                      />
                    </div>
                  </div>
                  <div className="mfield">
                    <label>Fecha de ingreso</label>
                    <input
                      type="date"
                      name="fecha_ingreso"
                      value={form.fecha_ingreso || ''}
                      onChange={handleChange}
                    />
                  </div>
                </>
              )}

              <button type="submit" className="btn-modal">
                Guardar cambios
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}