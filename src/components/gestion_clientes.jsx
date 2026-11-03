import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../CSS/CSS_unificado.css';
import '../CSS/gestion_clientes.css';

const API_USUARIOS = 'http://localhost:3000/usuarios';

const ROLES = [
  'Administrador',
  'Empleado',
  'Proveedor',
  'Empresa Proveedor',
  'Empresa Domiciliarios',
  'Domiciliario',
  'Cliente',
];

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

export default function GestionClientes() {
  const [usuarios, setUsuarios] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [editando, setEditando] = useState(null); // usuario que se está editando
  const [form, setForm] = useState({});
  const [busqueda, setBusqueda] = useState('');
  const [filtroRol, setFiltroRol] = useState('Todos');

  // Sesión actual para mostrar el nombre y evitar que el admin se elimine a sí mismo por q donde no HAAAAAAAAAAAAAAAAAAAAAAAAHAHAHA
  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  // READ: traer usuarios registrados
  const cargarUsuarios = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await fetch(API_USUARIOS);
      if (!res.ok) throw new Error('Respuesta no válida');
      setUsuarios(await res.json());
    } catch {
      setError('No se pudo conectar con la API. ¿Está corriendo "npm run api"?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarUsuarios();
  }, []);

  // Filtro por rol y tambien búsqueda osea nombre documento y lo otro
  const textoBusqueda = busqueda.trim().toLowerCase();
  const usuariosFiltrados = usuarios.filter((u) => {
    const coincideRol = filtroRol === 'Todos' || u.rol === filtroRol;
    const coincideTexto =
      !textoBusqueda ||
      [u.nombre_completo, u.correo, u.documento].some((campo) =>
        String(campo ?? '').toLowerCase().includes(textoBusqueda)
      );
    return coincideRol && coincideTexto;
  });

  const abrirEdicion = (u) => {
    setEditando(u);
    setForm({
      nombre_completo: u.nombre_completo || '',
      correo: u.correo || '',
      celular: u.celular || u.telefono || '',
      direccion: u.direccion || '',
      rol: u.rol || 'Cliente',
      estado: u.estado || 'Activo',
    });
  };

  const cerrarEdicion = () => setEditando(null);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // UPDATE: guardar cambios osea que usamos un PATCH para no tocar la contraseña
  const guardarCambios = async (e) => {
    e.preventDefault();

    if (!form.nombre_completo.trim() || !form.correo.trim()) {
      Swal.fire({ icon: 'warning', title: 'Campos obligatorios', text: 'El nombre y el correo no pueden estar vacíos.', ...swalOscuro });
      return;
    }

    const correoRepetido = usuarios.some(
      (u) => u.id !== editando.id && u.correo?.toLowerCase() === form.correo.trim().toLowerCase()
    );
    if (correoRepetido) {
      Swal.fire({ icon: 'error', title: 'Correo duplicado', text: 'Ya existe otro usuario con ese correo.', ...swalOscuro });
      return;
    }

    try {
      const res = await fetch(`${API_USUARIOS}/${editando.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ...form, correo: form.correo.trim(), nombre_completo: form.nombre_completo.trim() }),
      });
      if (!res.ok) throw new Error();
      cerrarEdicion();
      await cargarUsuarios();
      Swal.fire({ icon: 'success', title: 'Usuario actualizado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo actualizar el usuario.', ...swalOscuro });
    }
  };

  // DELETE: eliminar con confirmación se lo tengo que explicar o que socia?
  const eliminarUsuario = async (u) => {
    if (sesion && String(sesion.documento) === String(u.documento)) {
      Swal.fire({ icon: 'warning', title: 'Acción no permitida', text: 'No puedes eliminar tu propia cuenta mientras tienes la sesión activa.', ...swalOscuro });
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
      const res = await fetch(`${API_USUARIOS}/${u.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      await cargarUsuarios();
      Swal.fire({ icon: 'success', title: 'Usuario eliminado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo eliminar el usuario.', ...swalOscuro });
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

      <main className="admin-container">
        <div className="admin-header">
          <h1><i className="bi bi-people-fill"></i> Gestión de Clientes</h1>
          
          <Link 
            to="/administrador" 
            style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', color: '#f3f4f7', padding: '8px 16px',
              borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: '500', border: '1px solid rgba(255, 255, 255, 0.1)', transition: 'all 0.3s ease'
            }}
          >
            <i className="bi bi-arrow-left"></i> Volver al panel
          </Link>
        </div>

        {cargando && <p>Cargando usuarios...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <input
              className="filter-select"
              style={{ minWidth: 280 }}
              placeholder="Buscar por nombre, correo o documento"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <select className="filter-select" value={filtroRol} onChange={(e) => setFiltroRol(e.target.value)}>
              <option value="Todos">Todos los roles</option>
              {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
        )}

        {!cargando && !error && (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Documento</th>
                  <th>Nombre</th>
                  <th>Correo</th>
                  <th>Celular</th>
                  <th>Rol</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {usuarios.length === 0 && (
                  <tr><td colSpan="7">No hay usuarios registrados.</td></tr>
                )}
                {usuarios.length > 0 && usuariosFiltrados.length === 0 && (
                  <tr><td colSpan="7">Ningún usuario coincide con la búsqueda.</td></tr>
                )}
                {usuariosFiltrados.map((u) => (
                  <tr key={u.id}>
                    <td>{u.documento}</td>
                    <td>{u.nombre_completo}</td>
                    <td>{u.correo}</td>
                    <td>{u.celular || u.telefono || '—'}</td>
                    <td>{u.rol}</td>
                    <td>
                      <span className={`badge ${String(u.estado || 'Activo').toLowerCase()}`}>
                        {u.estado || 'Activo'}
                      </span>
                    </td>
                    <td>
                      <div className="acciones">
                        <button className="btn-editar" title="Editar" onClick={() => abrirEdicion(u)}>
                          <i className="bi bi-pencil-fill"></i>
                        </button>
                        <button className="btn-eliminar" title="Eliminar" onClick={() => eliminarUsuario(u)}>
                          <i className="bi bi-trash-fill"></i>
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </main>

      {/* Modal de edición */}
      <div className={`modal-overlay ${editando ? 'active' : ''}`} onClick={cerrarEdicion}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrarEdicion} aria-label="Cerrar">
            <i className="bi bi-x-lg"></i>
          </button>
          <div className="modal-header">
            <div className="ic"><i className="bi bi-person-gear"></i></div>
            <div>
              <h2>Editar usuario</h2>
              <div className="sub">Documento: {editando?.documento}</div>
            </div>
          </div>

          {editando && (
            <form onSubmit={guardarCambios}>
              <div className="mfield">
                <label>Nombre completo</label>
                <input name="nombre_completo" value={form.nombre_completo} onChange={handleChange} />
              </div>
              <div className="mfield">
                <label>Correo</label>
                <input type="email" name="correo" value={form.correo} onChange={handleChange} />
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
                  <select name="rol" value={form.rol} onChange={handleChange}>
                    {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                  </select>
                </div>
                <div className="mfield">
                  <label>Estado</label>
                  <select name="estado" value={form.estado} onChange={handleChange}>
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </div>
            </div>
            <button type="submit" className="btn-modal">Guardar cambios</button>
          </form>
        )}
      </div>
    </div>
  </>
  );
}