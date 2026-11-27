import React, { useEffect, useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import '../CSS/CSS_unificado.css';
import '../CSS/administrador.css';

export default function Administrador() {
  const navigate = useNavigate();
  const [adminNombre, setAdminNombre] = useState('Usuario');
  const [adminRol, setAdminRol] = useState('Rol');
  const [adminAvatar, setAdminAvatar] = useState('US');

  const SESSION_KEY = 'tecnocash_session';

  useEffect(() => {
    const session = localStorage.getItem(SESSION_KEY);
    if (session) {
      try {
        const usuario = JSON.parse(session);
        const rol = usuario.rol || 'Rol';
        const nombre = usuario.nombre_completo || usuario.nombre || 'Usuario';

        setAdminNombre(nombre);
        setAdminRol(rol);

        // Iniciales avatar
        const partes = nombre.trim().split(' ');
        const iniciales = partes.length >= 2 ? partes[0][0] + partes[1][0] : partes[0].substring(0, 2);
        setAdminAvatar(iniciales.toUpperCase());

        aplicarPermisosPorRol(rol);
      } catch (e) {
        console.error("Error al leer la sesión", e);
        navigate('/inicio_sesion');
      }
    } else {
      navigate('/inicio_sesion');
    }
  }, []);

  const aplicarPermisosPorRol = (rolUsuario) => {
    const tarjetas = document.querySelectorAll('.admin-card');
    tarjetas.forEach(tarjeta => {
      const rolesPermitidos = tarjeta.getAttribute('data-roles') 
        ? tarjeta.getAttribute('data-roles').split(',').map(r => r.trim()) 
        : [];

      if (rolesPermitidos.includes(rolUsuario)) {
        tarjeta.style.display = 'block';
      } else {
        tarjeta.style.display = 'none';
      }
    });
  };

  const cerrarSesion = () => {
    localStorage.removeItem(SESSION_KEY);
    navigate('/');
  };

  return (
    <>
      {/* NAVBAR ACTUALIZADO (Coherente con la vista del cliente) */}
      <nav>
        <div className="logo">
          <Link to="/">
            <img src="../Imagenes/Logo Tecno Cash.jpeg" alt="Logo" height="60px" />
          </Link>
        </div>

        {/* Barra de búsqueda con la estructura visual del cliente */}
        <div className="search-container" style={{ display: 'flex', alignItems: 'center', flex: 1, maxWidth: '600px', margin: '0 20px' }}>
          <div className="search-box" style={{ width: '100%', display: 'flex', alignItems: 'center' }}>
            <i className="fa-solid fa-magnifying-glass" style={{ paddingLeft: '15px' }}></i>
            <input 
              type="text" 
              placeholder="Busca en el panel..." 
              style={{ width: '100%', border: 'none', background: 'transparent', outline: 'none', padding: '10px' }}
            />
          </div>
        </div>

        {/* Iconos de la derecha alineados y estilizados */}
        <div className="nav-icons" style={{ display: 'flex', alignItems: 'center', gap: '15px' }}>
          <div className="user-badge" title="Administrador Activo" style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(255,255,255,0.05)', padding: '6px 12px', borderRadius: '20px' }}>
            <span className="user-avatar-letra" style={{ background: '#0066ff', color: '#fff', width: '28px', height: '28px', borderRadius: '50%', display: 'flex', alignItems: 'center', justifyContent: 'center', fontWeight: 'bold', fontSize: '14px' }}>
              {adminAvatar}
            </span>
            <span className="user-nombre-txt" style={{ color: '#fff', fontSize: '14px', fontWeight: '500' }}>
              {adminNombre}
            </span>
          </div>

          <span 
            onClick={cerrarSesion} 
            title="Cerrar sesión" 
            style={{ cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center', width: '40px', height: '40px', borderRadius: '50%', background: 'rgba(220, 53, 69, 0.1)' }}
          >
            <i className="fa-solid fa-right-from-bracket" style={{ color: '#ff4d4d', fontSize: '18px' }}></i>
          </span>
        </div>
      </nav>

      <div className="admin-container">
        <div className="admin-header">
          <h1><i className="fa-solid fa-shield-haltered"></i> Panel de Control</h1>
          
        </div>

        <div className="dashboard-grid">
          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => navigate('/gestion_clientes')}>
            <i className="fa-solid fa-users"></i>
            <h3>Gestión de Clientes</h3>
            <p>Administrar clientes, ver listado, editar y eliminar usuarios registrados</p>
          </div>

          {/* Empleado, Administrador */}
          <div className="admin-card" data-roles="Empleado,Administrador" onClick={() => navigate('/gestion_productos')}>
            <i className="fa-solid fa-boxes"></i>
            <h3>Gestión de Productos</h3>
            <p>Agregar, editar, eliminar productos y gestionar inventario</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => navigate('/gestion_ventas')}>
            <i className="fa-solid fa-chart-line"></i>
            <h3>Gestión de Ventas</h3>
            <p>Ver todas las ventas realizadas</p>
          </div>

          {/* Domiciliario */}
          <div className="admin-card" data-roles="Domiciliario" onClick={() => window.location.href='./gestion_historial_ventas.html'}>
            <i className="fa-solid fa-chart-line"></i>
            <h3>Gestión de Ventas</h3>
            <p>Ver todas las ventas realizadas, generar reportes y facturas</p>
          </div>

          {/* Domiciliario, Administrador */}
          <div className="admin-card" data-roles="Domiciliario,Administrador" onClick={() => window.location.href='./gestion_detalle_ventas.html'}>
            <i className="fa-solid fa-file-invoice-dollar"></i>
            <h3>Detalle Ventas</h3>
            <p>Administrar pedidos y ventas de los clientes</p>
          </div>

          {/* Empresa Domiciliario */}
          <div className="admin-card" data-roles="Empresa Domiciliarios" onClick={() => window.location.href='./gestion_domiciliarios.html'}>
            <i className="fa-solid fa-motorcycle"></i>
            <h3>Gestión de Domiciliarios</h3>
            <p>Administrar repartidores, rutas y estados de entregas</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_empresa_domiciliario.html'}>
            <i className="fa-solid fa-building"></i>
            <h3>Gestión de Empresas Domiciliarios</h3>
            <p>Administrar empresas y sus domiciliarios</p>
          </div>

          {/* Domiciliario, Administrador */}
          <div className="admin-card" data-roles="Domiciliario,Administrador" onClick={() => window.location.href='./gestion_entrega.html'}>
            <i className="fa-solid fa-truck-ramp-box"></i>
            <h3>Gestión de Entregas</h3>
            <p>Administrar rutas y estados de entregas</p>
          </div>

          {/* Empleado */}
          <div className="admin-card" data-roles="Empleado" onClick={() => window.location.href='./gestion_comentarios.html'}>
            <i className="fa-solid fa-comments"></i>
            <h3>Gestión de Comentarios</h3>
            <p>Revisar, responder y moderar comentarios y quejas de clientes</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_categorias.html'}>
            <i className="fa-solid fa-tags"></i>
            <h3>Gestión de Categorías</h3>
            <p>Crear, editar y eliminar categorías de productos</p>
          </div>

          {/* Empresa Proveedor */}
          <div className="admin-card" data-roles="Empresa Proveedor" onClick={() => window.location.href='./gestion_proveedores.html'}>
            <i className="fa-solid fa-truck-fast"></i>
            <h3>Gestión de Proveedores</h3>
            <p>Administrar empresas proveedoras y sus datos de contacto</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_empresa_proveedor.html'}>
            <i className="fa-solid fa-building"></i>
            <h3>Gestión de Empresas Proveedoras</h3>
            <p>Administrar empresas proveedoras y sus datos de contacto</p>
          </div>

          {/* Empleados */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_empleados.html'}>
            <i className="fa-solid fa-id-badge"></i>
            <h3>Gestión de Empleados</h3>
            <p>Administrar personal, roles y permisos del sistema</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_designacion_de_roles.html'}>
            <i className="fa-solid fa-user-tag"></i>
            <h3>Designación de Roles</h3>
            <p>Asignar roles a usuarios: Cliente, Empleado, Domiciliario o Proveedor</p>
          </div>

          {/* Empleado */}
          <div className="admin-card" data-roles="Empleado" onClick={() => window.location.href='./gestion_inventario.html'}>
            <i className="fa-solid fa-warehouse"></i>
            <h3>Gestión de Inventario</h3>
            <p>Agregar, editar y gestionar inventario</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_marcas.html'}>
            <i className="fa-solid fa-copyright"></i>
            <h3>Gestión de Marcas</h3>
            <p>Agregar, editar y gestionar marcas</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_chatbot.html'}>
            <i className="fa-solid fa-robot"></i>
            <h3>Gestión de ChatBot</h3>
            <p>Visualizar las respuestas pre-hechas del chatbot</p>
          </div>

          {/* Proveedor */}
          <div className="admin-card" data-roles="Proveedor" onClick={() => window.location.href='./gestion_compras.html'}>
            <i className="fa-solid fa-cart-shopping"></i>
            <h3>Gestión de Compras</h3>
            <p>Administrar pedidos y compras de los clientes</p>
          </div>

          {/* Empleado */}
          <div className="admin-card" data-roles="Empleado" onClick={() => window.location.href='./agregar_compra.html'}>
            <i className="fa-solid fa-cart-shopping"></i>
            <h3>Agregar compra</h3>
            <p>Solicitar productos a los proveedores</p>
          </div>

          {/* Proveedor, Administrador */}
          <div className="admin-card" data-roles="Proveedor,Administrador" onClick={() => window.location.href='./gestion_detalle_compras.html'}>
            <i className="fa-solid fa-clipboard-list"></i>
            <h3>Gestión de Detalle Compras</h3>
            <p>Administrar pedidos y compras de los clientes</p>
          </div>

          {/* Administrador */}
          <div className="admin-card" data-roles="Administrador" onClick={() => window.location.href='./gestion_rol.html'}>
            <i className="fa-solid fa-user-tag"></i>
            <h3>Gestión Rol</h3>
            <p>Administrar los roles que hay</p>
          </div>
        </div>
      </div>

      <footer className="py-5 text-white">
        <div className="container">
          <div className="row g-4">
            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Síguenos</h4>
              <div className="d-flex flex-column gap-2">
                <a href="https://whatsapp.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/whatsapp.webp" height="40" className="me-2 rounded" alt="WA" /> WhatsApp
                </a>
                <a href="https://instagram.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/instagram.avif" height="40" className="me-2 rounded" alt="IG" /> Instagram
                </a>
                <a href="https://tiktok.com" target="_blank" rel="noopener noreferrer" className="btn btn-outline-light btn-sm text-start">
                  <img src="/Imagenes/tiktok.jpg" height="40" className="me-2 rounded" alt="TT" /> TikTok
                </a>
              </div>
            </div>

            <div className="col-12 col-md-4">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase"><i className="fa-solid fa-location-dot me-2 text-danger"></i>Ubicación</h4>
              <iframe src="https://www.google.com/maps/embed?pb=!3m2!1ses-419!2sco!4v1786226627997!5m2!1ses-419!2sco!6m8!1m7!1s_CKVzYCTH5wWKMx1BpajIQ!2m2!1d4.60439794386406!2d-74.18991955041412!3f59.98820884016945!4f6.684295832828923!5f0.7820865974627469" width="100%" height="160" className="rounded border-0" allowFullScreen="" loading="lazy" title="Tienda"></iframe>
            </div>

            <div className="col-12 col-md-4 d-flex flex-column gap-2">
              <h4 className="fw-bold mb-3 fs-6 text-uppercase">Información y Ayuda</h4>
              <button className="btn btn-outline-light btn-sm text-start ">Exportar Políticas de privacidad PDF</button>
              <button className="btn btn-outline-light btn-sm text-start ">Exportar Términos y condiciones PDF</button>
              <a href="./Paginas/comentarios.html" className=" py-3 btn btn-outline-light btn-sm fw-bold text-strat mt-2 ">Deja Tu Queja y Comentario</a>
            </div>
          </div>
          <div className="text-center text-white border-top border-secondary mt-4 pt-3 small">
            Derechos de autor: Tecno Cash
          </div>
        </div>
      </footer>

    </>
  );
}