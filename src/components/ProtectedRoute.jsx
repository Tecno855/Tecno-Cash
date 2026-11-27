import React from 'react';
import { Navigate } from 'react-router-dom';

const SESSION_KEY = 'tecnocash_session';

// Protege una ruta: exige sesión iniciada y, si se indica, que el rol esté permitido.
export default function ProtectedRoute({ roles, children }) {
  let sesion = null;
  try {
    sesion = JSON.parse(localStorage.getItem(SESSION_KEY) || 'null');
  } catch {
    sesion = null;
  }

  // Sin sesión -> al login
  if (!sesion) return <Navigate to="/inicio_sesion" replace />;

  // Con sesión pero sin permiso -> al inicio
  if (roles && !roles.includes(sesion.rol)) return <Navigate to="/" replace />;

  return children;
}
