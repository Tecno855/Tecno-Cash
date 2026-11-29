import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/admin/gestion_productos.css'; // se reutiliza el mismo diseño (clases gp-*)
import { apiFetch, mensajeError } from '../../services/api';
import FiltrosGestion from '../../components/FiltrosGestion';
import TablaGestion, { Badge } from '../../components/TablaGestion';
import { usePaginacion } from '../../hooks/usePaginacion';

const API = '/api/empresas-domiciliarias';
const IMAGEN_MAX_MB = 5;
const IMAGEN_MAX_LADO = 400; // un logo no necesita más: así se guarda ligero en MySQL
const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const formVacio = {
  nombre: '',
  direccion: '',
  imagen: '',
  telefono: '',
  nit: '',
  correo: '',
  estado: 'Activo',
  password: '',
};

const aviso = (icon, title, text, extra) =>
  Swal.fire({ icon, title, text, background: '#0d0d12', color: '#f3f4f7', ...extra });
const exito = (title) => aviso('success', title, undefined, { timer: 1500, showConfirmButton: false });

const textoError = (err, porDefecto) =>
  err instanceof TypeError
    ? 'No se pudo conectar con el servidor. ¿Está corriendo "npm run server" y MySQL encendido?'
    : err?.message || porDefecto;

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

const COLUMNAS = [
  {
    titulo: 'Logo',
    render: (e) =>
      e.imagen ? (
        <img src={e.imagen} alt={e.nombre} className="gp-thumb" loading="lazy" />
      ) : (
        <div className="gp-thumb gp-thumb-empty" title="Sin logo">
          <i className="bi bi-image"></i>
        </div>
      ),
  },
  { titulo: 'Nombre', className: 'gp-name', render: (e) => e.nombre },
  { titulo: 'NIT', className: 'gp-mono', render: (e) => e.nit || '—' },
  { titulo: 'Dirección', render: (e) => e.direccion || '—' },
  { titulo: 'Teléfono', render: (e) => e.telefono || '—' },
  { titulo: 'Correo', render: (e) => e.correo || '—' },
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
  const [filtroEstado, setFiltroEstado] = useState('todos');

  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  const cargarEmpresas = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await apiFetch(API);
      if (!res.ok) throw new Error(await mensajeError(res, 'Respuesta no válida'));
      const data = await res.json();
      setEmpresas(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(textoError(err, 'No se pudo conectar con la API.'));
    } finally {
      setCargando(false);
    }
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEditando(null);
  };

  useEffect(() => {
    cargarEmpresas();
  }, []);

  useEffect(() => {
    if (!modalAbierto) return;
    const onKey = (e) => e.key === 'Escape' && cerrarModal();
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [modalAbierto]);

  const texto = busqueda.trim().toLowerCase();
  const filtradas = empresas.filter(
    (e) =>
      (filtroEstado === 'todos' || String(e.estado || 'Activo').toLowerCase() === filtroEstado) &&
      (!texto ||
        [e.nombre, e.nit, e.direccion, e.telefono, e.correo].some((c) =>
          String(c ?? '').toLowerCase().includes(texto)
        ))
  );

  const pag = usePaginacion(filtradas, {
    porPaginaInicial: 10,
    reinicio: [texto, filtroEstado],
  });

  const abrirModal = (empresa = null) => {
    setEditando(empresa);
    setForm(
      empresa
        ? {
            nombre: empresa.nombre || '',
            direccion: empresa.direccion || '',
            imagen: empresa.imagen || '',
            telefono: empresa.telefono || '',
            nit: empresa.nit || '',
            correo: empresa.correo || '',
            estado: empresa.estado || 'Activo',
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
    e.target.value = '';
    if (!archivo) return;

    if (!archivo.type.startsWith('image/')) {
      return aviso('warning', 'Archivo no válido', 'Selecciona un archivo de imagen (JPG, PNG, WEBP...).');
    }
    if (archivo.size > IMAGEN_MAX_MB * 1024 * 1024) {
      return aviso('warning', 'Imagen muy pesada', `La imagen no puede superar los ${IMAGEN_MAX_MB} MB.`);
    }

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
    const direccion = form.direccion.trim();
    const telefono = form.telefono.trim();
    const nit = form.nit.trim();
    const correo = form.correo.trim();
    const nitRepetido =
      nit &&
      empresas.some((e) => e.id !== editando?.id && String(e.nit || '').toLowerCase() === nit.toLowerCase());

    const reglas = [
      [!nombre, 'Campo obligatorio', 'El nombre de la empresa no puede estar vacío.'],
      [!direccion, 'Campo obligatorio', 'Escribe la dirección de la empresa.'],
      [telefono && !/^\d{7,10}$/.test(telefono.replace(/[\s-]/g, '')), 'Teléfono no válido', 'Ingresa un teléfono de 7 a 10 dígitos.'],
      [correo && !EMAIL.test(correo), 'Correo no válido', 'Revisa el formato del correo electrónico.'],
      [!editando && !form.password.trim(), 'Contraseña obligatoria', 'Ingresa una contraseña para la empresa.'],
      [nitRepetido, 'NIT duplicado', 'Ya existe otra empresa con ese NIT.', 'error'],
    ];

    const falla = reglas.find((r) => r[0]);
    if (falla) return aviso(falla[3] || 'warning', falla[1], falla[2]);

    const datos = {
      nombre,
      direccion,
      imagen: form.imagen,
      telefono,
      nit,
      correo,
      estado: form.estado,
    };
    if (form.password.trim()) {
      datos.password = form.password.trim();
    }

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
      aviso(
        'error',
        'Error',
        textoError(err, editando ? 'No se pudo actualizar la empresa.' : 'No se pudo registrar la empresa.')
      );
    }
  };

  const eliminarEmpresa = async (e) => {
    const { isConfirmed } = await aviso(
      'warning',
      '¿Eliminar empresa?',
      `Se eliminará "${e.nombre}". Esta acción no se puede deshacer.`,
      {
        showCancelButton: true,
        confirmButtonText: 'Sí, eliminar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#ff5f5f',
      }
    );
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
            <p>Gestión de empresas domiciliarias.</p>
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
            <FiltrosGestion
              variante="gp"
              busqueda={busqueda}
              onBusqueda={setBusqueda}
              placeholder="Buscar por nombre, NIT, dirección, teléfono o correo"
              selects={[
                {
                  value: filtroEstado,
                  onChange: setFiltroEstado,
                  ariaLabel: 'Filtrar por estado',
                  opciones: [
                    { value: 'todos', label: 'Todos los estados' },
                    { value: 'activo', label: 'Activo' },
                    { value: 'inactivo', label: 'Inactivo' },
                  ],
                },
              ]}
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
          <button className="gp-close" onClick={cerrarModal} aria-label="Cerrar">
            <i className="bi bi-x-lg"></i>
          </button>
          <div className="gp-modal-head">
            <div className="ic"><i className="bi bi-truck"></i></div>
            <div>
              <h2>{editando ? 'Editar empresa' : 'Nueva empresa'}</h2>
              <div className="sub">
                {editando ? `Editando: ${editando.nombre}` : 'Completa los datos de la empresa domiciliaria'}
              </div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarEmpresa}>
              <Campo label="Nombre">
                <input {...campo('nombre')} />
              </Campo>

              <div className="gp-two">
                <Campo label="NIT">
                  <input {...campo('nit')} />
                </Campo>
                <Campo label="Teléfono">
                  <input type="tel" {...campo('telefono')} />
                </Campo>
              </div>

              <Campo label="Dirección">
                <input maxLength={250} {...campo('direccion')} />
              </Campo>

              <div className="gp-two">
                <Campo label="Correo">
                  <input type="email" {...campo('correo')} />
                </Campo>
                <Campo label="Estado">
                  <select {...campo('estado')}>
                    <option value="Activo">Activo</option>
                    <option value="Inactivo">Inactivo</option>
                  </select>
                </Campo>
              </div>

              <Campo label="Contraseña">
                <input
                  type="password"
                  {...campo('password')}
                  placeholder={editando ? 'Dejar en blanco para mantener la actual' : 'Ingresa una contraseña'}
                />
              </Campo>

              <Campo label="Logo (imagen)">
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
                      <button
                        type="button"
                        className="gp-link-danger"
                        onClick={() => setForm((f) => ({ ...f, imagen: '' }))}
                      >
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