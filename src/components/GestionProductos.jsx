import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../CSS/CSS_unificado.css';
import '../CSS/gestion_clientes.css'; 

const API_PRODUCTOS = 'http://localhost:3000/productos';

const CATEGORIAS = [
  'Celulares',
  'Computadores',
  'Tablets',
  'Audio',
  'Accesorios',
  'Almacenamiento',
  'Otros',
];

const STOCK_BAJO = 5;

// Imágenes: tamaño máximo del archivo original y tamaño al que se reduce para guardarla
const IMAGEN_MAX_MB = 5;
const IMAGEN_MAX_LADO = 800;

const swalOscuro = { background: '#171b23', color: '#f3f4f7' };

const formVacio = {
  codigo: '',
  nombre: '',
  categoria: 'Celulares',
  marca: '',
  precio: '',
  stock: '',
  descripcion: '',
  imagen: '',
  estado: 'Activo',
};

const formatoPrecio = (valor) =>
  new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(Number(valor) || 0);

// Lee el archivo, lo reduce y lo devuelve como texto base64 (para guardarlo en el JSON de la API)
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

export default function GestionProductos() {
  const [productos, setProductos] = useState([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState('');
  const [modalAbierto, setModalAbierto] = useState(false);
  const [editando, setEditando] = useState(null);
  const [form, setForm] = useState(formVacio);
  const [busqueda, setBusqueda] = useState('');
  const [filtroCategoria, setFiltroCategoria] = useState('Todas');

  // Sesión actual para mostrar el nombre del admin en la barra
  const sesion = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');

  // READ: traer productos
  const cargarProductos = async () => {
    try {
      setCargando(true);
      setError('');
      const res = await fetch(API_PRODUCTOS);
      if (!res.ok) throw new Error('Respuesta no válida');
      setProductos(await res.json());
    } catch {
      setError('No se pudo conectar con la API. ¿Está corriendo "npm run api"?');
    } finally {
      setCargando(false);
    }
  };

  useEffect(() => {
    cargarProductos();
  }, []);

  // Filtro por categoría + búsqueda por nombre, código o marca
  const textoBusqueda = busqueda.trim().toLowerCase();
  const productosFiltrados = productos.filter((p) => {
    const coincideCategoria = filtroCategoria === 'Todas' || p.categoria === filtroCategoria;
    const coincideTexto =
      !textoBusqueda ||
      [p.nombre, p.codigo, p.marca].some((campo) =>
        String(campo ?? '').toLowerCase().includes(textoBusqueda)
      );
    return coincideCategoria && coincideTexto;
  });

  // Abrir modal para CREAR
  const abrirCreacion = () => {
    setEditando(null);
    setForm(formVacio);
    setModalAbierto(true);
  };

  // Abrir modal para EDITAR
  const abrirEdicion = (p) => {
    setEditando(p);
    setForm({
      codigo: p.codigo || '',
      nombre: p.nombre || '',
      categoria: p.categoria || 'Otros',
      marca: p.marca || '',
      precio: p.precio ?? '',
      stock: p.stock ?? '',
      descripcion: p.descripcion || '',
      imagen: p.imagen || '',
      estado: p.estado || 'Activo',
    });
    setModalAbierto(true);
  };

  const cerrarModal = () => {
    setModalAbierto(false);
    setEditando(null);
  };

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  // Subir imagen: valida, reduce y guarda en el formulario como base64
  const handleImagen = async (e) => {
    const archivo = e.target.files?.[0];
    e.target.value = ''; // permite volver a elegir el mismo archivo
    if (!archivo) return;

    if (!archivo.type.startsWith('image/')) {
      Swal.fire({ icon: 'warning', title: 'Archivo no válido', text: 'Selecciona un archivo de imagen (JPG, PNG, WEBP...).', ...swalOscuro });
      return;
    }
    if (archivo.size > IMAGEN_MAX_MB * 1024 * 1024) {
      Swal.fire({ icon: 'warning', title: 'Imagen muy pesada', text: `La imagen no puede superar los ${IMAGEN_MAX_MB} MB.`, ...swalOscuro });
      return;
    }

    try {
      const base64 = await archivoABase64(archivo);
      setForm((f) => ({ ...f, imagen: base64 }));
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo cargar la imagen.', ...swalOscuro });
    }
  };

  const quitarImagen = () => setForm((f) => ({ ...f, imagen: '' }));

  // CREATE / UPDATE: POST si es nuevo, PATCH si se está editando
  const guardarProducto = async (e) => {
    e.preventDefault();

    const nombre = form.nombre.trim();
    const codigo = form.codigo.trim();
    const precio = Number(form.precio);
    const stock = Number(form.stock);

    if (!nombre || !codigo) {
      Swal.fire({ icon: 'warning', title: 'Campos obligatorios', text: 'El código y el nombre no pueden estar vacíos.', ...swalOscuro });
      return;
    }

    if (form.precio === '' || Number.isNaN(precio) || precio < 0) {
      Swal.fire({ icon: 'warning', title: 'Precio no válido', text: 'Ingresa un precio igual o mayor a 0.', ...swalOscuro });
      return;
    }

    if (form.stock === '' || !Number.isInteger(stock) || stock < 0) {
      Swal.fire({ icon: 'warning', title: 'Stock no válido', text: 'El stock debe ser un número entero igual o mayor a 0.', ...swalOscuro });
      return;
    }

    const codigoRepetido = productos.some(
      (p) => (!editando || p.id !== editando.id) && String(p.codigo).toLowerCase() === codigo.toLowerCase()
    );
    if (codigoRepetido) {
      Swal.fire({ icon: 'error', title: 'Código duplicado', text: 'Ya existe otro producto con ese código.', ...swalOscuro });
      return;
    }

    const datos = {
      ...form,
      codigo,
      nombre,
      marca: form.marca.trim(),
      imagen: form.imagen,
      descripcion: form.descripcion.trim(),
      precio,
      stock,
    };

    try {
      const res = await fetch(editando ? `${API_PRODUCTOS}/${editando.id}` : API_PRODUCTOS, {
        method: editando ? 'PATCH' : 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(datos),
      });
      if (!res.ok) throw new Error();
      const eraEdicion = Boolean(editando);
      cerrarModal();
      await cargarProductos();
      Swal.fire({
        icon: 'success',
        title: eraEdicion ? 'Producto actualizado' : 'Producto creado',
        timer: 1500,
        showConfirmButton: false,
        ...swalOscuro,
      });
    } catch {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: editando ? 'No se pudo actualizar el producto.' : 'No se pudo crear el producto.',
        ...swalOscuro,
      });
    }
  };

  // DELETE: eliminar con confirmación
  const eliminarProducto = async (p) => {
    const { isConfirmed } = await Swal.fire({
      icon: 'warning',
      title: '¿Eliminar producto?',
      text: `Se eliminará "${p.nombre}". Esta acción no se puede deshacer.`,
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#ff5f5f',
      ...swalOscuro,
    });
    if (!isConfirmed) return;

    try {
      const res = await fetch(`${API_PRODUCTOS}/${p.id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error();
      await cargarProductos();
      Swal.fire({ icon: 'success', title: 'Producto eliminado', timer: 1500, showConfirmButton: false, ...swalOscuro });
    } catch {
      Swal.fire({ icon: 'error', title: 'Error', text: 'No se pudo eliminar el producto.', ...swalOscuro });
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
          <h1><i className="bi bi-box-seam-fill"></i> Gestión de Productos</h1>

          <div style={{ display: 'flex', gap: 10, flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn-modal"
              style={{ width: 'auto', padding: '8px 16px', margin: 0 }}
              onClick={abrirCreacion}
            >
              <i className="bi bi-plus-lg"></i> Nuevo producto
            </button>

            <Link
              to="/administrador"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', backgroundColor: 'rgba(255, 255, 255, 0.08)', color: '#f3f4f7', padding: '8px 16px',
                borderRadius: '8px', textDecoration: 'none', fontSize: '14px', fontWeight: '500', border: '1px solid rgba(255, 255, 255, 0.1)', transition: 'all 0.3s ease'
              }}
            >
              <i className="bi bi-arrow-left"></i> Volver al panel
            </Link>
          </div>
        </div>

        {cargando && <p>Cargando productos...</p>}
        {error && <p style={{ color: '#ff5f5f' }}>{error}</p>}

        {!cargando && !error && (
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 12 }}>
            <input
              className="filter-select"
              style={{ minWidth: 280 }}
              placeholder="Buscar por nombre, código o marca"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
            />
            <select className="filter-select" value={filtroCategoria} onChange={(e) => setFiltroCategoria(e.target.value)}>
              <option value="Todas">Todas las categorías</option>
              {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
            </select>
          </div>
        )}

        {!cargando && !error && (
          <div className="table-container">
            <table>
              <thead>
                <tr>
                  <th>Imagen</th>
                  <th>Código</th>
                  <th>Nombre</th>
                  <th>Categoría</th>
                  <th>Marca</th>
                  <th>Precio</th>
                  <th>Stock</th>
                  <th>Estado</th>
                  <th>Acciones</th>
                </tr>
              </thead>
              <tbody>
                {productos.length === 0 && (
                  <tr><td colSpan="9">No hay productos registrados.</td></tr>
                )}
                {productos.length > 0 && productosFiltrados.length === 0 && (
                  <tr><td colSpan="9">Ningún producto coincide con la búsqueda.</td></tr>
                )}
                {productosFiltrados.map((p) => (
                  <tr key={p.id}>
                    <td>
                      {p.imagen ? (
                        <img
                          src={p.imagen}
                          alt={p.nombre}
                          style={{ width: 48, height: 48, objectFit: 'cover', borderRadius: 8, display: 'block' }}
                        />
                      ) : (
                        <div
                          style={{ width: 48, height: 48, borderRadius: 8, display: 'flex', alignItems: 'center', justifyContent: 'center',
                            background: 'rgba(255, 255, 255, 0.06)', color: '#8b91a0' }}
                          title="Sin imagen"
                        >
                          <i className="bi bi-image"></i>
                        </div>
                      )}
                    </td>
                    <td>{p.codigo}</td>
                    <td>{p.nombre}</td>
                    <td>{p.categoria}</td>
                    <td>{p.marca || '—'}</td>
                    <td>{formatoPrecio(p.precio)}</td>
                    <td>
                      <span style={Number(p.stock) <= STOCK_BAJO ? { color: '#ff5f5f', fontWeight: 600 } : undefined}>
                        {p.stock}
                      </span>
                      {Number(p.stock) <= STOCK_BAJO && (
                        <small style={{ color: '#ff5f5f', marginLeft: 6 }}>
                          {Number(p.stock) === 0 ? 'Agotado' : 'Stock bajo'}
                        </small>
                      )}
                    </td>
                    <td>
                      <span className={`badge ${String(p.estado || 'Activo').toLowerCase()}`}>
                        {p.estado || 'Activo'}
                      </span>
                    </td>
                    <td>
                      <div className="acciones">
                        <button className="btn-editar" title="Editar" onClick={() => abrirEdicion(p)}>
                          <i className="bi bi-pencil-fill"></i>
                        </button>
                        <button className="btn-eliminar" title="Eliminar" onClick={() => eliminarProducto(p)}>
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

      {/* Modal de creación / edición */}
      <div className={`modal-overlay ${modalAbierto ? 'active' : ''}`} onClick={cerrarModal}>
        <div className="modal-box" onClick={(e) => e.stopPropagation()}>
          <button className="close-btn" onClick={cerrarModal} aria-label="Cerrar">
            <i className="bi bi-x-lg"></i>
          </button>
          <div className="modal-header">
            <div className="ic"><i className="bi bi-box-seam"></i></div>
            <div>
              <h2>{editando ? 'Editar producto' : 'Nuevo producto'}</h2>
              <div className="sub">
                {editando ? `Código: ${editando.codigo}` : 'Completa los datos del producto'}
              </div>
            </div>
          </div>

          {modalAbierto && (
            <form onSubmit={guardarProducto}>
              <div className="two-col">
                <div className="mfield">
                  <label>Código</label>
                  <input name="codigo" value={form.codigo} onChange={handleChange} />
                </div>
                <div className="mfield">
                  <label>Marca</label>
                  <input name="marca" value={form.marca} onChange={handleChange} />
                </div>
              </div>
              <div className="mfield">
                <label>Nombre del producto</label>
                <input name="nombre" value={form.nombre} onChange={handleChange} />
              </div>
              <div className="two-col">
                <div className="mfield">
                  <label>Precio (COP)</label>
                  <input type="number" min="0" step="any" name="precio" value={form.precio} onChange={handleChange} />
                </div>
                <div className="mfield">
                  <label>Stock</label>
                  <input type="number" min="0" step="1" name="stock" value={form.stock} onChange={handleChange} />
                </div>
              </div>
              <div className="two-col">
                <div className="mfield">
                  <label>Categoría</label>
                  <select name="categoria" value={form.categoria} onChange={handleChange}>
                    {CATEGORIAS.map((c) => <option key={c} value={c}>{c}</option>)}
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
              <div className="mfield">
                <label>Descripción</label>
                <textarea name="descripcion" rows="3" value={form.descripcion} onChange={handleChange} />
              </div>

              {/* Imagen del producto: vista previa + subir / cambiar / quitar */}
              <div className="mfield">
                <label>Imagen del producto</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: 14, flexWrap: 'wrap' }}>
                  <div
                    style={{ width: 96, height: 96, borderRadius: 10, overflow: 'hidden', flexShrink: 0, display: 'flex', alignItems: 'center',
                      justifyContent: 'center', background: 'rgba(255, 255, 255, 0.06)', border: '1px dashed rgba(255, 255, 255, 0.2)', color: '#8b91a0', fontSize: 28 }}
                  >
                    {form.imagen ? (
                      <img src={form.imagen} alt="Vista previa" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <i className="bi bi-image"></i>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                    <label
                      htmlFor="imagen-producto"
                      style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', padding: '8px 14px', borderRadius: 8,
                        background: 'rgba(255, 255, 255, 0.08)', border: '1px solid rgba(255, 255, 255, 0.1)', color: '#f3f4f7', fontSize: 14, width: 'fit-content' }}
                    >
                      <i className="bi bi-upload"></i> {form.imagen ? 'Cambiar imagen' : 'Subir imagen'}
                    </label>
                    <input id="imagen-producto" type="file" accept="image/*" onChange={handleImagen} style={{ display: 'none' }} />

                    {form.imagen && (
                      <button
                        type="button"
                        onClick={quitarImagen}
                        style={{ background: 'none', border: 'none', color: '#ff5f5f', cursor: 'pointer', padding: 0, textAlign: 'left', fontSize: 13 }}
                      >
                        <i className="bi bi-trash"></i> Quitar imagen
                      </button>
                    )}
                    <small style={{ color: '#8b91a0' }}>JPG, PNG o WEBP. Máximo {IMAGEN_MAX_MB} MB.</small>
                  </div>
                </div>
              </div>

              <button type="submit" className="btn-modal">
                {editando ? 'Guardar cambios' : 'Crear producto'}
              </button>
            </form>
          )}
        </div>
      </div>
    </>
  );
}