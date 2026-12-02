import React from 'react';
import { Navigate } from 'react-router-dom';
import { leerSesion, esCliente } from '../utils/utilidades';

// Vistas públicas (la de siempre): si quien entra es un cliente con sesión,
// se le manda a su interfaz de usuario logueado. Si no hay sesión, ve la vista de siempre.
export default function RedirigirCliente({ a, children }) {
  return esCliente(leerSesion()) ? <Navigate to={a} replace /> : children;
}
