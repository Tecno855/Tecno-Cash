import React, { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css'; // se reutiliza el mismo diseño (clases gp-*)
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API = '/api/empresas-domiciliarias';
const TIPOS_VEHICULO = ['Moto', 'Bicicleta', 'Carro', 'Camioneta', 'Camión', 'Mixto'];
const IMAGEN_MAX_MB = 5;
const IMAGEN_MAX_LADO = 400; // un logo no necesita más: así se guarda ligero en MySQL
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formVacio = {
  nit: '', nombre: '', tipoVehiculo: 'Moto', contacto: '', telefono: '', correo: '',
  direccion: '', tarifa: '', tiempoEntrega: '', descripcion: '', imagen: '', estado: 'Activo', password: '',
};

const aviso = (icon, title, text, extra) =>
  Swal.fire({ icon, title, text, background: '#0d0d12', color: '#f3f4f7', ...extra });
const exito = (title) => aviso('success', title, undefined, { timer: 1500, showConfirmButton: false });

const textoError = (err, porDefecto) =>
  err instanceof TypeError
    ? 'No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?'
    : err?.message || porDefecto;

const formatoPrecio = (valor) =>
  new Intl.NumberFormat('es-CO', { style: 'currency', currency: 'COP', maximumFractionDigits: 0 }).format(Number(valor) || 0);

const esActiva = (e) => (e.estado || 'Activo') === 'Activo';

const archivoABase64 = (archivo) =>
  new Promise((resolve, reject) => {
    const lector = new FileReader();
    lector.onerror = () => reject(new Error('No se pudo leer el archivo'));
    lector.onload = () => {
      const img = new Image();
      img.onerror = () => reject(new Error('Imagen no válida'));
      img.onload = () => {
        const escala = Math.min(1, IMAGEN_MAX_LADO / Math.max(img.width, img.height));
        const canvas = document.createElement('canvas');
        canvas.width = Math.round(img.width * escala);
        canvas.height = Math.round(img.height * escala);
        const ctx = canvas.getContext('2d');
        ctx.fillStyle = '#ffffff'; // fondo blanco para PNG con transparencia
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        resolve(canvas.toDataURL('image/jpeg', 0.85));
      };
      img.src = lector.result;
    };
    lector.readAsDataURL(archivo);
  });

const Campo = ({ label, children }) => (
  <div className="gp-field">
    <label>{label}</label>
    {children}
  </div>
);

const Opciones = ({ lista }) => lista.map((t) => <option key={t} value={t}>{t}</option>);

const COLUMNAS = [
  {
    titulo: 'Logo',
    render: (e) => e.imagen
      ? <img src={e.imagen} alt={e.nombre} className="gp-thumb" loading="lazy" />
      : <div className="gp-thumb gp-thumb-empty" title="Sin logo"><i className="bi bi-image"></i></div>,
  },
  { titulo: 'NIT', className: 'gp-mono', render: (e) => e.nit },
  { titulo: 'Empresa', className: 'gp-name', render: (e) => e.nombre },
  { titulo: 'Vehículo', render: (e) => e.tipoVehiculo },
  { titulo: 'Teléfono', render: (e) => e.telefono || '—' },
  { titulo: 'Dirección', render: (e) => e.direccion || '—' },
  { titulo: 'Domiciliarios', render: (e) => e.domiciliarios ?? 0 },
  { titulo: 'Tarifa', render: (e) => formatoPrecio(e.tarifa) },
  { titulo: 'Estado', render: (e) => <Badge estado={e.estado} /> },
];

export default function GestionEmpresas() {
  const [empresas, setEmpresas] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(formVacio);
  const [busqueda, setBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState('Todos');
  const [filtroRapido, setFiltroRapido] = useState('todos'); // todos | activo | inactivo

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  const cargarEmpresas = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch(API);
      if (!res.ok) throw new Error(await mensajeError(res, 'Respuesta no válida'));
      setEmpresas(await res.json());
    } catch (err) {
      setError(textoError(err, 'No se pudo conectar con la API.'));
    } finally {
      setCargando(false);
    }
  };

  const cerrarModal = () => { setModalAbierto(false); setEditando(null); };

  useEffect(() => { cargarEmpresas(); }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const resumen = useMemo(() => {
    const activas = empresas.filter(esActiva).length;
    const conTarifa = empresas.filter((e) => Number(e.tarifa) > 0);
    const conteo = empresas.reduce((acc, e) => {
      const t = e.tipoVehiculo || 'Mixto';
      return { ...acc, [t]: (acc[t] || 0) + 1 };
    }, {});
    const tipos = Object.entries(conteo).map(([nombre, total]) => ({ nombre, total })).sort((a, b) => b.total - a.total);

    return {
      total: empresas.length,
      activas,
      inactivas: empresas.length - activas,
      tarifaPromedio: conTarifa.length ? conTarifa.reduce((s, e) => s + Number(e.tarifa), 0) / conTarifa.length : 0,
      tipos,
      maxTipo: tipos[0]?.total || 1,
      listaInactivas: empresas.filter((e) => e.estado === 'Inactivo').slice(0, 5),
    };
  }, [empresas]);

  const texto = busqueda.trim().toLowerCase();
  const filtradas = empresas.filter((e) =>
    (filtroTipo === 'Todos' || e.tipoVehiculo === filtroTipo) &&
    (!texto || [e.nombre, e.nit, e.contacto, e.direccion].some((c) => String(c ?? '').toLowerCase().includes(texto))) &&
    (filtroRapido === 'todos' || (e.estado || 'Activo').toLowerCase() === filtroRapido)
  );
  const pag = usePaginacion(filtradas, { porPaginaInicial: 10, reinicio: [texto, filtroTipo, filtroRapido] });

  const hayFiltros = filtroTipo !== 'Todos' || filtroRapido !== 'todos' || texto;
  const limpiarFiltros = () => { setBusqueda(''); setFiltroTipo('Todos'); setFiltroRapido('todos'); };
  const alternarRapido = (valor) => setFiltroRapido((f) => (f === valor ? 'todos' : valor));

  const abrirModal = (empresa = null) => {
    setEditando(empresa);
    setForm(
      empresa
        ? {
            ...formVacio,
            ...Object.fromEntries(Object.entries(empresa).filter(([k, v]) => k in formVacio && v != null)),
            tipoVehiculo: empresa.tipoVehiculo || 'Mixto',
            password: '', // en edición vacía = conservar la actual
          }
        : formVacio
    );
    setModalAbierto(true);
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });
  const campo = (name) => ({ name, value: form[name], onChange: handleChange });

  const handleImagen = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    if (!archivo.type.startsWith('image/'))
      return aviso('warning', 'Archivo no válido', 'Selecciona un archivo de imagen (JPG, PNG, WEBP...).');
    if (archivo.size > IMAGEN_MAX_MB * 1024 * 1024)
      return aviso('warning', 'Imagen muy pesada', `La imagen no puede superar los ${IMAGEN_MAX_MB} MB.`);

    try {
      const imagen = await archivoABase64(archivo);
      setForm((f) => ({ ...f, imagen }));
    } catch {
      aviso('error', 'Error', 'No se pudo cargar la imagen.');
    }
  };

  const guardarEmpresa = async (ev) => {
    ev.preventDefault();

    const nombre = form.nombre.trim();
    const nit = form.nit.trim();
    const telefono = form.telefono.trim();
    const correo = form.correo.trim();
    const direccion = form.direccion.trim();
    const tarifa = Number(form.tarifa);
    const tiempoEntrega = form.tiempoEntrega === '' ? '' : Number(form.tiempoEntrega);
    const nitRepetido = empresas.some((e) => e.id !== editando?.id && String(e.nit).toLowerCase() === nit.toLowerCase());

    const reglas = [
      [!nombre || !nit, 'Campos obligatorios', 'El NIT y el nombre no pueden estar vacíos.'],
      [!direccion, 'Campo obligatorio', 'Escribe la dirección de la empresa.'],
      [!/^\d{7,10}$/.test(telefono.replace(/[\s-]/g, '')), 'Teléfono no válido', 'Ingresa un teléfono de 7 a 10 dígitos.'],
      [correo && !EMAIL.test(correo), 'Correo no válido', 'Revisa el formato del correo electrónico.'],
      [form.tarifa === '' || Number.isNaN(tarifa) || tarifa < 0, 'Tarifa no válida', 'Ingresa una tarifa igual o mayor a 0.'],
      [tiempoEntrega !== '' && (!Number.isInteger(tiempoEntrega) || tiempoEntrega < 0), 'Tiempo no válido', 'El tiempo de entrega debe ser un número entero de minutos.'],
      [nitRepetido, 'NIT duplicado', 'Ya existe otra empresa con ese NIT.', 'error'],
    ];
    const falla = reglas.find((r) => r[0]);
    if (falla) return aviso(falla[3] || 'warning', falla[1], falla[2]);

    const datos = {
      ...form, nit, nombre, telefono, correo, direccion, tarifa, tiempoEntrega,
      contacto: form.contacto.trim(),
      descripcion: form.descripcion.trim(),
    };

    try {
      const res = await apiFetch(editando ? `${API}/${editando.id}` : API, {
        method: editando ? 'PATCH' : 'POST',
        body: JSON.stringify(datos),
      });
      if (!res.ok) throw new Error(await mensajeError(res));
      const eraEdicion = Boolean(editando);
      cerrarModal();
      await cargarEmpresas();
      exito(eraEdicion ? 'Empresa actualizada' : 'Empresa registrada');
    } catch (err) {
      aviso('error', 'Error', textoError(err, editando ? 'No se pudo actualizar la empresa.' : 'No se pudo registrar la empresa.'));
    }
  };

  const eliminarEmpresa = async (e) => {
    const { isConfirmed } = await aviso('warning', '¿Eliminar empresa?', `Se eliminará "${e.nombre}". Esta acción no se puede deshacer.`, {
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
    });
    if (!isConfirmed) return;

    try {
      const res = await apiFetch(`${API}/${e.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error(await mensajeError(res));
      await cargarEmpresas();
      exito('Empresa eliminada');
    } catch (err) {
      aviso('error', 'Error', textoError(err, 'No se pudo eliminar la empresa.'));
    }
  };

  const CHIPS = [
    { id: 'todos', label: 'Todas', n: resumen.total },
    { id: 'activo', label: 'Activas', n: resumen.activas },
    { id: 'inactivo', label: 'Inactivas', n: resumen.inactivas },
  ];

  const KPIS = [
    { id: 'todos', icon: 'bi-building', label: 'Empresas', value: resumen.total, hint: 'registradas' },
    { id: 'activo', icon: 'bi-check2-circle', label: 'Activas', value: resumen.activas, hint: 'disponibles para domicilios' },
    { id: 'tarifa', icon: 'bi-cash-stack', label: 'Tarifa promedio', value: formatoPrecio(resumen.tarifaPromedio), hint: 'costo por domicilio', estatico: true },
    { id: 'inactivo', icon: 'bi-x-octagon', label: 'Inactivas', value: resumen.inactivas, hint: 'sin servicio', peligro: true },
  ];

  return (
    <div className="gp-page">
      <nav className="gp-nav">
        <Link to="/administrador" className="gp-logo">
          <img src="/Imagenes/Logo Tecno Cash.jpeg" alt="Tecno Cash" style={{ height: 44 }} />
        </Link>
        <div className="gp-user">
          <span className="gp-avatar"><i className="bi bi-person-fill"></i></span>
          <span>Hola, <strong>{sesion?.nombre_completo || sesion?.nombre || 'Administrador'}</strong></span>
        </div>
      </nav>

      <main className="gp-main">
        <header className="gp-header">
          <div>
            <h1><i className="bi bi-truck"></i> Empresas Domiciliarias</h1>
            <p>Administración de las empresas encargadas de realizar los domicilios.</p>
          </div>
          <div className="gp-header-actions">
            <button type="button" className="gp-btn gp-btn-light" onClick={() => abrirModal()}>
              <i className="bi bi-plus-lg"></i> Nueva empresa
            </button>
            <Link to="/administrador" className="gp-btn gp-btn-ghost">
              <i className="bi bi-arrow-left"></i> Volver al panel
            </Link>
          </div>
        </header>

        {cargando && <div className="gp-state"><span className="gp-spinner"></span> Cargando empresas...</div>}
        {error && (
          <div className="gp-state gp-state-error">
            <i className="bi bi-exclamation-triangle"></i> {error}
            <button className="gp-btn gp-btn-ghost" onClick={cargarEmpresas}>
              <i className="bi bi-arrow-clockwise"></i> Reintentar
            </button>
          </div>
        )}

        {!cargando && !error && (
          <>
            <section className="gp-kpis" aria-label="Resumen de empresas">
              {KPIS.map((k) => {
                const contenido = (
                  <>
                    <span className="gp-kpi-icon"><i className={`bi ${k.icon}`}></i></span>
                    <span className="gp-kpi-label">{k.label}</span>
                    <span className="gp-kpi-value">{k.value}</span>
                    <span className="gp-kpi-hint">{k.hint}</span>
                  </>
                );
                return k.estatico ? (
                  <div key={k.id} className="gp-kpi gp-kpi-static" title={k.value}>{contenido}</div>
                ) : (
                  <button
                    key={k.id}
                    className={`gp-kpi ${k.peligro ? 'gp-kpi-danger' : ''} ${filtroRapido === k.id ? 'is-active' : ''}`}
                    onClick={() => alternarRapido(k.id)}
                  >
                    {contenido}
                  </button>
                );
              })}
            </section>

            <section className="gp-panels">
              <div className="gp-panel">
                <h2><i className="bi bi-bar-chart-line"></i> Empresas por tipo de vehículo</h2>
                {resumen.tipos.length === 0 ? (
                  <p className="gp-muted">Aún no hay empresas para mostrar.</p>
                ) : (
                  <ul className="gp-bars">
                    {resumen.tipos.map((t) => (
                      <li key={t.nombre}>
                        <button
                          onClick={() => setFiltroTipo((f) => (f === t.nombre ? 'Todos' : t.nombre))}
                          className={filtroTipo === t.nombre ? 'is-active' : ''}
                          title={`Filtrar por ${t.nombre}`}
                        >
                          <span className="gp-bar-name">{t.nombre}</span>
                          <span className="gp-bar-track">
                            <span className="gp-bar-fill" style={{ width: `${(t.total / resumen.maxTipo) * 100}%` }}></span>
                          </span>
                          <span className="gp-bar-num">{t.total}</span>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="gp-panel">
                <h2><i className="bi bi-bell"></i> Empresas inactivas</h2>
                {resumen.listaInactivas.length === 0 ? (
                  <p className="gp-muted gp-ok"><i className="bi bi-check-circle"></i> Todas las empresas están activas.</p>
                ) : (
                  <ul className="gp-alerts">
                    {resumen.listaInactivas.map((e) => (
                      <li key={e.id}>
                        <div className="gp-alert-info">
                          <strong>{e.nombre}</strong>
                          <small>{e.nit}{e.direccion ? ` · ${e.direccion}` : ''}</small>
                        </div>
                        <span className="gp-pill is-danger">Inactiva</span>
                        <button className="gp-icon-btn" title="Editar" onClick={() => abrirModal(e)}>
                          <i className="bi bi-pencil-fill"></i>
                        </button>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </section>

            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por nombre, NIT, contacto o dirección"
              selects={[{
                value: filtroTipo,
                onChange: setFiltroTipo,
                ariaLabel: 'Filtrar por tipo de vehículo',
                opciones: [{ value: 'Todos', label: 'Todos los vehículos' }, ...TIPOS_VEHICULO],
              }]}
              chips={CHIPS}
              chipActivo={filtroRapido}
              onChip={setFiltroRapido}
              hayFiltros={hayFiltros}
              onLimpiar={limpiarFiltros}
            />

            <TablaGestion
              variante="gp"
              columnas={COLUMNAS}
              pag={pag}
              totalGeneral={empresas.length}
              totalFiltrado={filtradas.length}
              onEditar={abrirModal}
              onEliminar={eliminarEmpresa}
              etiqueta="Empresas"
              vacioSinDatos="No hay empresas registradas."
              vacioSinResultados="Ninguna empresa coincide con los filtros."
            />
          </>
        )}
      </main>

      <div className={`gp-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="gp-modal" role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar"><i className="bi bi-x-lg"></i></button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-truck"></i></div>
            <div>
              <h2>{editando ? 'Editar empresa' : 'Nueva empresa'}</h2>
              <div className="sub">{editando ? `NIT: ${editando.nit}` : 'Completa los datos de la empresa domiciliaria'}</div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarEmpresa}>
              <div className="gp-two">
                <Campo label="NIT"><input {...campo('nit')} /></Campo>
                <Campo label="Tipo de vehículo">
                  <select {...campo('tipoVehiculo')}><Opciones lista={TIPOS_VEHICULO} /></select>
                </Campo>
              </div>
              <Campo label="Nombre de la empresa"><input {...campo('nombre')} /></Campo>
              <div className="gp-two">
                <Campo label="Persona de contacto"><input {...campo('contacto')} /></Campo>
                <Campo label="Teléfono"><input type="tel" {...campo('telefono')} /></Campo>
              </div>
              <div className="gp-two">
                <Campo label="Correo electrónico"><input type="email" {...campo('correo')} /></Campo>
                <Campo label="Contraseña">
                  <input type="password" {...campo('password')} placeholder={editando ? 'Dejar en blanco para mantener actual' : 'Ingrese la contraseña'} />
                </Campo>
              </div>
              <Campo label="Dirección"><input maxLength={250} {...campo('direccion')} /></Campo>
              <div className="gp-two">
                <Campo label="Tarifa por domicilio (COP)"><input type="number" min="0" step="any" {...campo('tarifa')} /></Campo>
                <Campo label="Tiempo de entrega (min)"><input type="number" min="0" step="1" {...campo('tiempoEntrega')} /></Campo>
              </div>
              <Campo label="Estado">
                <select {...campo('estado')}><Opciones lista={['Activo', 'Inactivo']} /></select>
              </Campo>
              <Campo label="Descripción"><textarea rows="3" {...campo('descripcion')} /></Campo>

              <Campo label="Logo de la empresa">
                <div className="gp-upload">
                  <div className="gp-upload-preview">
                    {form.imagen ? <img src={form.imagen} alt="Vista previa" /> : <i className="bi bi-image"></i>}
                  </div>
                  <div className="gp-upload-actions">
                    <label htmlFor="imagen-empresa" className="gp-btn gp-btn-ghost">
                      <i className="bi bi-upload"></i> {form.imagen ? 'Cambiar logo' : 'Subir logo'}
                    </label>
                    <input id="imagen-empresa" type="file" accept="image/*" onChange={handleImagen} hidden />
                    {form.imagen && (
                      <button type="button" className="gp-link-danger" onClick={() => setForm((f) => ({ ...f, imagen: '' }))}>
                        <i className="bi bi-trash"></i> Quitar logo
                      </button>
                    )}
                    <small>JPG, PNG o WEBP. Máximo {IMAGEN_MAX_MB} MB.</small>
                  </div>
                </div>
              </Campo>

              <button type="submit" className="gp-btn gp-btn-light gp-submit">
                {editando ? 'Guardar cambios' : 'Registrar empresa'}
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}