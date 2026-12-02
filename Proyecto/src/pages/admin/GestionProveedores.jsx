import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_clientes.css';
import '../../style/admin/gestion_tienda.css';
import { apiFetch, leerJson } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };
const ESTADOS = ['Disponible', 'Ocupado', 'En descanso'];
const VACIO = { documento: '', nombre: '', apellido: '', correo: '', epr_id: '', estado: 'Disponible' };

const COLUMNAS = [
  { titulo: 'Documento', render: (p) => p.documento },
  { titulo: 'Nombre', render: (p) => `${p.nombre} ${p.apellido}` },
  { titulo: 'Correo', render: (p) => p.correo },
  { titulo: 'Empresa', render: (p) => p.empresa },
  { titulo: 'Estado', render: (p) => <Badge estado={p.estado} /> },
  { titulo: 'Compras', render: (p) => p.compras },
];

export default function GestionProveedores() {
  const [proveedores, setProveedores] = useState([]);
  const [empresas, setEmpresas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [busqueda, setBusqueda] = useState('');
  const [filtroEmpresa, setFiltroEmpresa] = useState('Todas');
  const [modal, setModal] = useState(null); // null | 'nuevo' | proveedor que se edita
  const [form, setForm] = useState(VACIO);
  const [errores, setErrores] = useState({});
  const [guardando, setGuardando] = useState(false);

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');
  const editando = modal && modal !== 'nuevo' ? modal : null;

  const cargar = async () => {
    try {
      setCargando(true);
      setError('');
      const [rp, re] = await Promise.all([apiFetch('/api/proveedores'), apiFetch('/api/empresas-proveedoras')]);
      if (!rp.ok || !re.ok) throw new Error();
      setProveedores(await rp.json());
      setEmpresas(await re.json());
    } catch {
      setError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => { cargar(); }, []);

  const q = busqueda.trim().toLowerCase();
  const visibles = proveedores.filter((p) => {
    const coincideEmpresa = filtroEmpresa === 'Todas' || String(p.epr_id) === filtroEmpresa;
    const coincideTexto = !q || [p.documento, p.nombre, p.apellido, p.correo, p.empresa].some((v) => String(v ?? '').toLowerCase().includes(q));
    return coincideEmpresa && coincideTexto;
  });
  const pag = usePaginacion(visibles, { porPaginaInicial: 10, reinicio: [busqueda, filtroEmpresa] });

  const abrirNuevo = () => {
    setForm({ ...VACIO, epr_id: empresas[0]?.id ?? '' });
    setErrores({});
    setModal('nuevo');
  };
  const abrirEdicion = (p) => {
    setForm({ documento: p.documento, nombre: p.nombre, apellido: p.apellido, correo: p.correo, epr_id: p.epr_id, estado: p.estado });
    setErrores({});
    setModal(p);
  };
  const cerrar = () => { if (!guardando) setModal(null); };
  const cambiar = (e) => { setForm({ ...form, [e.target.name]: e.target.value }); setErrores({ ...errores, [e.target.name]: '' }); };

  const guardar = async (e) => {
    e.preventDefault();
    const nuevosErrores = {};
    if (!editando && !/^\d{6,12}$/.test(form.documento.trim())) nuevosErrores.documento = 'Entre 6 y 12 números.';
    if (!form.nombre.trim()) nuevosErrores.nombre = 'Escribe el nombre.';
    if (!form.apellido.trim()) nuevosErrores.apellido = 'Escribe el apellido.';
    if (!/^\S+@\S+\.\S+$/.test(form.correo.trim())) nuevosErrores.correo = 'Escribe un correo válido.';
    if (!form.epr_id) nuevosErrores.epr_id = 'Elige una empresa.';
    if (Object.keys(nuevosErrores).length) { setErrores(nuevosErrores); return; }

    setGuardando(true);
    try {
      const cuerpo = { nombre: form.nombre.trim(), apellido: form.apellido.trim(), correo: form.correo.trim(), epr_id: Number(form.epr_id), estado: form.estado };
      const res = editando
        ? await apiFetch(`/api/proveedores/${editando.documento}`, { method: 'PATCH', body: JSON.stringify(cuerpo) })
        : await apiFetch('/api/proveedores', { method: 'POST', body: JSON.stringify({ ...cuerpo, documento: form.documento.trim() }) });
      if (!res.ok) {
        const info = await leerJson(res);
        if (info?.campo) setErrores({ [info.campo]: info.error });
        else Swal.fire({ icon: 'error', title: 'No se pudo guardar', text: info?.error || 'Intenta de nuevo.', ...swalOscuro });
        return;
      }
      setModal(null);
      await cargar();
      Swal.fire({ icon: 'success', title: editando ? 'Proveedor actualizado' : 'Proveedor creado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    } finally {
      setGuardando(false);
    }
  };

  const eliminar = async (p) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar proveedor?',
      text: `Se eliminará a ${p.nombre} ${p.apellido}. Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;
    try {
      const res = await apiFetch(`/api/proveedores/${p.documento}`, { method: 'DELETE' });
      if (!res.ok) {
        const info = await leerJson(res);
        Swal.fire({ icon: 'error', title: 'No se pudo eliminar', text: info?.error || 'Intenta de nuevo.', ...swalOscuro });
        return;
      }
      await cargar();
      Swal.fire({ icon: 'success', title: 'Proveedor eliminado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo conectar con el servidor.', ...swalOscuro });
    }
  };

  const campoError = (c) => errores[c] && <div className="tc-error">{errores[c]}</div>;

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
          <span>Hola, <strong className="admin-name">{sesion?.nombre_completo || 'Administrador'}</strong></span>
        </div>
      </nav>

      <main className="admin-container">
        <div className="admin-header tc-barra">
          <h1><i className="bi bi-truck"></i> Proveedores</h1>
          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button className="tc-btn-nuevo" onClick={abrirNuevo} disabled={!empresas.length} title={empresas.length ? '' : 'Primero crea una empresa proveedora'}>
              <i className="bi bi-plus-lg"></i> Nuevo proveedor
            </button>
            <Link
              to="/administrador"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', color: '#f3f4f7', padding: '8px 16px', borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: '500', border: '1px solid rgba(255, 255, 255, 0.1)' }}
            >
              <i className="bi bi-arrow-left"></i> Volver al panel
            </Link>
          </div>
        </div>

        {cargando && <p>Cargando proveedores...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <>
            <FiltrosGestion
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por documento, nombre, correo o empresa"
              selects={[{
                value: filtroEmpresa,
                onChange: setFiltroEmpresa,
                opciones: [
                  { value: 'Todas', label: 'Todas las empresas' },
                  ...empresas.map((em) => ({ value: String(em.id), label: em.nombre })),
                ],
              }]}
            />
            <TablaGestion
              columnas={COLUMNAS}
              pag={pag}
              getKey={(p) => p.documento}
              totalGeneral={proveedores.length}
              totalFiltrado={visibles.length}
              onEditar={abrirEdicion}
              onEliminar={eliminar}
              etiqueta="Proveedores"
              vacioSinDatos="No hay proveedores registrados."
              vacioSinResultados="Ningún proveedor coincide con la búsqueda."
            />
          </>
        )}
      </main>

      <div className={`modal-overlay ${modal ? 'active' : ''}`} onClick={cerrar}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrar} aria-label="Cerrar"><i className="bi bi-x-lg"></i></button>
          <div className="modal-header">
            <div className="ic"><i className="bi bi-truck"></i></div>
            <div>
              <h2>{editando ? 'Editar proveedor' : 'Nuevo proveedor'}</h2>
              {editando && <div className="sub">Documento: {editando.documento}</div>}
            </div>
          </div>
          {modal && (
            <form onSubmit={guardar} noValidate>
              {!editando && (
                <div className="mfield">
                  <label>Documento</label>
                  <input name="documento" value={form.documento} onChange={cambiar} inputMode="numeric" placeholder="Ej: 900123456" />
                  {campoError('documento')}
                </div>
              )}
              <div className="two-col">
                <div className="mfield">
                  <label>Nombre</label>
                  <input name="nombre" value={form.nombre} onChange={cambiar} maxLength={50} />
                  {campoError('nombre')}
                </div>
                <div className="mfield">
                  <label>Apellido</label>
                  <input name="apellido" value={form.apellido} onChange={cambiar} maxLength={60} />
                  {campoError('apellido')}
                </div>
              </div>
              <div className="mfield">
                <label>Correo</label>
                <input type="email" name="correo" value={form.correo} onChange={cambiar} maxLength={50} />
                {campoError('correo')}
              </div>
              <div className="two-col">
                <div className="mfield">
                  <label>Empresa proveedora</label>
                  <select name="epr_id" value={form.epr_id} onChange={cambiar}>
                    {empresas.map((em) => <option key={em.id} value={em.id}>{em.nombre}</option>)}
                  </select>
                  {campoError('epr_id')}
                </div>
                <div className="mfield">
                  <label>Estado</label>
                  <select name="estado" value={form.estado} onChange={cambiar}>
                    {ESTADOS.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                </div>
              </div>
              <button type="submit" className="btn-modal" disabled={guardando}>{guardando ? 'Guardando...' : 'Guardar'}</button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}