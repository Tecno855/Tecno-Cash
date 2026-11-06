import React from 'react';
import { BrowserRouter, Routes, Route } from 'react-router-dom';
import './CSS/CSS_unificado.css';
import Index from './components/Index'; 
import Catalogo from './components/Catalogo'; 
import Administrador from './components/Administrador'; 
import Inicio_sesion from './components/InicioSesion'; 
import Carrito from './components/Carrito';
import Registro from './components/Registro';
import GestionClientes from './components/GestionClientes';
import GestionProductos from './components/GestionProductos';
import ProtectedRoute from './components/ProtectedRoute';
import FormularioPago from './components/FormularioPago';
import GestionVentas from './components/GestionVentas';

// esto es pa lo del panel de administrador (no los clientes)
const ROLES_INTERNOS = ['Administrador', 'Empleado', 'Proveedor', 'Empresa Proveedor', 'Empresa Domiciliarios', 'Domiciliario'];

export default function App() {
  return (
    <BrowserRouter>
      <Routes>
  {/* esto es la ruta por defecto*/}
  <Route path="/" element={<Index />} />
  
  {/* y esto son las otras rutas */}
  <Route path="/index.html" element={<Index />} />
  <Route path="/administrador" element={<ProtectedRoute roles={ROLES_INTERNOS}><Administrador /></ProtectedRoute>} />
  <Route path="/inicio_sesion" element={<Inicio_sesion />} />
  <Route path="/catalogo" element={<Catalogo />} />
  <Route path="/carrito" element={<Carrito />} />
  <Route path="/registro" element={<Registro />} />
  <Route path="/gestion_clientes" element={<ProtectedRoute roles={['Administrador']}><GestionClientes /></ProtectedRoute>} />
  <Route path="/gestion_productos" element={<ProtectedRoute roles={['Administrador', 'Empleado']}><GestionProductos /></ProtectedRoute>} />
  <Route path="/formulario_pago" element={<FormularioPago />} />
  <Route path="/gestion_ventas" element={<ProtectedRoute roles={['Administrador']}><GestionVentas /></ProtectedRoute>} />
</Routes>
    </BrowserRouter>
  );
}