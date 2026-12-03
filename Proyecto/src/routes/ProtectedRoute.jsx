import React from 'react';
import { Navigate } from 'react-router-dom';

export default function ProtectedRoute({ roles, children }) {
  let sesion = null;

  try {
    const sesionGeneral = JSON.parse(localStorage.getItem('tecnocash_session') || 'null');
    const sesionEmpresa = JSON.parse(localStorage.getItem('sesionEmpresa') || 'null');
    const sesionDomiciliario = JSON.parse(localStorage.getItem('sesionDomiciliario') || 'null');
    const sesionProveedor = JSON.parse(localStorage.getItem('sesionProveedor') || 'null');

    if (roles?.includes('Domiciliario') && sesionDomiciliario) {
      sesion = { ...sesionDomiciliario, rol: sesionDomiciliario.rol || 'Domiciliario' };
    } else if (roles?.includes('Proveedor') && sesionProveedor) {
      sesion = { ...sesionProveedor, rol: sesionProveedor.rol || 'Proveedor' };
    } else if ((roles?.includes('Empresa Domiciliarios') || roles?.includes('Empresa Proveedor')) && sesionEmpresa) {
      sesion = { ...sesionEmpresa, rol: sesionEmpresa.rol || 'Empresa Domiciliarios' };
    } else if (sesionGeneral) {
      sesion = sesionGeneral;
    }
  } catch {
    sesion = null;
  }

  // Auto-asignación de rol si es un proveedor autenticado en la sesión general
  if (sesion && (!sesion.rol || sesion.rol === 'Domiciliario')) {
    if (roles?.includes('Proveedor') && (sesion.prv_documento || sesion.rol?.toLowerCase() === 'proveedor')) {
      sesion.rol = 'Proveedor';
    }
  }

  if (!sesion) return <Navigate to="/inicio_sesion" replace />;

  if (roles) {
    const rolActual = String(sesion.rol || '').trim().toLowerCase();
    const rolesPermitidos = roles.map((r) => String(r).trim().toLowerCase());
    
    if (!rolesPermitidos.includes(rolActual)) {
      // Excepción flexible para proveedores
      if (rolesPermitidos.includes('proveedor') && (sesion.prv_documento || sesion.rol?.toLowerCase() === 'proveedor')) {
        return children;
      }
      return <Navigate to="/" replace />;
    }
  }

  return children;
}