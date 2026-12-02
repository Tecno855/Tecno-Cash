import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css';
import '../../style/admin/gestion_tienda.css';
import { apiFetch, leerJson } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API = '/api/empresas-proveedoras';
const MIN_CLAVE = 6;
const VACIO = { nombre: '', correo: '', password: '', direccion: '' };
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const COLUMNAS = [
  { titulo: 'Código', render: (e) => e.id },
  { titulo: 'Nombre', render: (e) => e.nombre },
  { titulo: 'Correo', render: (e) => e.correo || '—' },
  { titulo: 'Dirección', render: (e) => e.direccion },
  { titulo: 'Proveedores', render: (e) => e.proveedores },
];

const estiloVolver = {
  display: 'inline-flex', alignItems: 'center', gap: 8, backgroundColor: 'rgba(255, 255, 255, 0.08)',
  color: '#f3f4f7', padding: '8px 16px', borderRadius: 8, textDecoration: 'none', fontSize: 14,
  fontWeight: 500, border: '1px solid rgba(255, 255, 255, 0.1)',
};

const aviso = (icon, title, text, extra) =>
  Swal.fire({ icon, title, text, background: '#171b23', color: '#f3f4f7', ...extra });
const exito = (title) => aviso('success', title, undefined, { timer: 1500, showConfirmButton: false });
const errorConexion = () => aviso('error', 'Error', 'No se pudo conectar con el servidor.');

const Campo = ({ label, name, form, errores, children, ...props }) => (
  <div className="mfield">
    <label>{label}</label>
    {children || <input name={name} value={form[name]} {...props} />}
    {errores[name] && <div className="tc-error">{errores[name]}</div>}
  </div>
);

export default function GestionEmpresasProveedoras() {
  const [empresas, setEmpresas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [modal, setModal] = useState(null); // null | 'nueva' | empresa
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);
  const [verClave, setVerClave] = useState(false);

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');
  const editando = modal && modal !== 'nueva' ? modal : null;

  const cargar = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch(API);
      if (!res.ok) throw new Error();
      setEmpresas(await res.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const q = busqueda.trim().toLowerCase();
  const visibles = empresas.filter((e) => !q || [e.nombre, e.correo, e.direccion].some((v) => String(v ?? '').toLowerCase().includes(q)));
  const pag = usePaginacion(visibles, { porPaginaInicial: 10, reinicio: [busqueda] });

  const abrir = (em = null) => {
    setForm(em ? { nombre: em.nombre, correo: em.correo || '', password: '', direccion: em.direccion } : VACIO);
    setErrores({});
    setVerClave(false);
    setModal(em || 'nueva');
  };
  const cerrar = () => { if (!guardando) setModal(null); };
  const cambiar = (e) => {
    setForm({ ...form, [e.target.name]: e.target.value });
    setErrores({ ...errores, [e.target.name]: '' });
  };

  const guardar = async (e) => {
    e.preventDefault();
    const correo = form.correo.trim();
    const nuevos = {};

    if (!form.nombre.trim()) nuevos.nombre = 'Escribe el nombre de la empresa.';
    if (!correo) nuevos.correo = 'Escribe el correo de la empresa.';
    else if (!EMAIL.test(correo)) nuevos.correo = 'Revisa el formato del correo.';
    if (!editando && !form.password) nuevos.password = 'Escribe una contraseña.';
    else if (form.password && form.password.length < MIN_CLAVE) nuevos.password = `Debe tener al menos ${MIN_CLAVE} caracteres.`;
    if (!form.direccion.trim()) nuevos.direccion = 'Escribe la dirección.';
    if (Object.keys(nuevos).length) return setErrores(nuevos);

    setGuardando(true);
    try {
      const datos = { nombre: form.nombre.trim(), correo, direccion: form.direccion.trim() };
      if (form.password) datos.password = form.password; // vacía al editar = no se envía

      const res = await apiFetch(editando ? `${API}/${editando.id}` : API, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify(datos),
      });
      if (!res.ok) {
        const info = await leerJson(res);
        return info?.campo
          ? setErrores({ [info.campo]: info.error })
          : aviso('error', 'No se pudo guardar', info?.error || 'Intenta de nuevo.');
      }
      setModal(null);
      await cargar();
      exito(editando ? 'Empresa actualizada' : 'Empresa creada');
    } catch {
      errorConexion();
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (em) => {
    const { isConfirmed } = await aviso('warning', '¿Eliminar empresa?', `Se eliminará ${em.nombre}. Esta acción no se puede deshacer.`, {
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
    });
    if (!isConfirmed) return;

    try {
      const res = await apiFetch(`${API}/${em.id}`, { method: 'DELETE' });
      if (!res.ok) {
        const info = await leerJson(res);
        return aviso('error', 'No se pudo eliminar', info?.error || 'Intenta de nuevo.');
      }
      await cargar();
      exito('Empresa eliminada');
    } catch {
      errorConexion();
    }
  };

  const props = { form, errores, onChange: cambiar }; // props comunes de los campos

  return (
    <>
      <nav>
        <div className="logo">
          <Link to="/administrador"><img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 40 }} /></Link>
        </div>
        <div className="welcome-admin">
          <i className="bi bi-person-circle"></i>
          <span>Hola, <strong className="admin-name">{sesion?.nombre_completo || 'Administrador'}</strong></span>
        </div>
      </nav>

      <main className="admin-container">
        <div className="admin-header tc-barra">
          <h1><i className="bi bi-building"></i> Empresas proveedoras</h1>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="tc-btn-nuevo" onClick={() => abrir()}><i className="bi bi-plus-lg"></i> Nueva empresa</button>
            <Link to="/administrador" style={estiloVolver}><i className="bi bi-arrow-left"></i> Volver al panel</Link>
          </div>
        </div>

        {cargando && <p>Cargando empresas...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por nombre, correo o dirección"
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={empresas.length}
              totalFiltrado={visibles.length}
              onEditar={abrir}
              onEliminar={eliminar}
              etiqueta="Empresas"
              vacioSinDatos="No hay empresas proveedoras registradas."
              vacioSinResultados="Ninguna empresa coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`modal-overlay ${modal ? 'active' : ''}`} onClick={cerrar}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrar} aria-label="Cerrar"><i className="bi bi-x-lg"></i></button>
          <div className="modal-header">
            <div className="ic"><i className="bi bi-building"></i></div>
            <div>
              <h2>{editando ? 'Editar empresa' : 'Nueva empresa proveedora'}</h2>
              {editando && <div className="sub">Código: {editando.id}</div>}
            </div>
          </div>

          {modal && (
            <form onSubmit={guardar} noValidate>
              <Campo label="Nombre" name="nombre" maxLength={100} {...props} />
              <Campo label="Correo electrónico" name="correo" type="email" maxLength={100} autoComplete="off" {...props} />
              <Campo label={editando ? 'Nueva contraseña (opcional)' : 'Contraseña'} name="password" {...props}>
                <div style={{ position: 'relative' }}>
                  <input
                    type={verClave ? 'text' : 'password'}
                    name="password"
                    value={form.password}
                    onChange={cambiar}
                    autoComplete="new-password"
                    placeholder={editando ? 'Déjala vacía para conservar la actual' : `Mínimo ${MIN_CLAVE} caracteres`}
                    style={{ paddingRight: 42, width: '100%', boxSizing: 'border-box' }}
                  />
                  <button
                    type="button"
                    onClick={() => setVerClave((v) => !v)}
                    aria-label={verClave ? 'Ocultar contraseña' : 'Mostrar contraseña'}
                    style={{ position: 'absolute', right: 10, top: '50%', transform: 'translateY(-50%)', background: 'none', border: 0, color: 'inherit', cursor: 'pointer', opacity: 0.7 }}
                  >
                    <i className={`bi ${verClave ? 'bi-eye-slash' : 'bi-eye'}`}></i>
                  </button>
                </div>
              </Campo>
              <Campo label="Dirección" name="direccion" maxLength={250} {...props} />
              <button type="submit" className="btn-modal" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar'}</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}