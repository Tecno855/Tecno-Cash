import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './CSS/CSS_unificado.css';
import Index from './components/index'; 
import Catalogo from './components/catalogo'; 
import Administrador from './components/administrador'; 
import Inicio_sesion from './components/inicio_sesion'; 
import Carrito from './components/carrito';
import Registro from './components/registro';
import GestionClientes from './components/gestion_clientes';
import GestionProductos from './components/gestion_productos';
import ProtectedRoute from './components/ProtectedRoute';

// esto es pa lo del panel de administrador (menos los pvtos clientes)
const ROLES_INTERNOS = ['Administrador', 'Empleado', 'Proveedor', 'Empresa Proveedor', 'Empresa Domiciliarios', 'Domiciliario'];

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
  {/* putito esto es la ruta por defecto*/}
  <Route path="/" element={<Index />} />
  
  {/* y esta mrda son las otras rrutas */}
  <Route path="/index.html" element={<Index />} />
  <Route path="/administrador" element={<ProtectedRoute roles={ROLES_INTERNOS}><Administrador /></ProtectedRoute>} />
  <Route path="/inicio_sesion" element={<Inicio_sesion />} />
  <Route path="/catalogo" element={<Catalogo />} />
  <Route path="/carrito" element={<Carrito />} />
  <Route path="/registro" element={<Registro />} />
  <Route path="/gestion_clientes" element={<ProtectedRoute roles={['Administrador']}><GestionClientes /></ProtectedRoute>} />
  <Route path="/gestion_productos" element={<ProtectedRoute roles={['Administrador']}><GestionProductos /></ProtectedRoute>} />
</Routes>
    </BrowserRouter>
  );
}