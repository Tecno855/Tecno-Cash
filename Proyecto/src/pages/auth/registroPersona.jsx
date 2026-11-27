import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import '../../style/global.css/CSS_unificado.css';
import '../../style/auth/registro.css';
import { apiFetch, leerJson } from '../../services/api';


export default function RegistroPersona({
  rol = 'Domiciliario',
  titulo = 'Registrar domiciliario',
  subtitulo = 'Completa los datos para crear el registro',
  redirigirA = null,
  onSuccess = null,
}) {
  const navigate = useNavigate();

  // Estados de los campos
  const [documento, setDocumento] = useState('');
  const [nombre, setNombre] = useState('');
  const [apellido, setApellido] = useState('');
  const [correo, setCorreo] = useState('');
  const [pass, setPass] = useState('');

  // Estados de mensajes
  const [loading, setLoading] = useState(false);
  const [mensajeError, setMensajeError] = useState('');
  const [mensajeExito, setMensajeExito] = useState('');

  const emailValido = (valor) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(valor);

  const mostrarError = (texto) => {
    setMensajeError(texto);
    setTimeout(() => setMensajeError(''), 5000);
  };

  const limpiarFormulario = () => {
    setDocumento('');
    setNombre('');
    setApellido('');
    setCorreo('');
    setPass('');
  };

  const doRegistro = async (e) => {
    if (e) e.preventDefault();

    // Validaciones básicas
    if (!documento.trim() || !nombre.trim() || !apellido.trim() || !correo.trim() || !pass) {
      mostrarError('Completa todos los campos obligatorios.');
      return;
    }

    if (pass.length < 8) {
      mostrarError('La contraseña debe tener mínimo 8 caracteres.');
      return;
    }

    if (isNaN(documento.trim()) || documento.trim().length < 6) {
      mostrarError('El número de documento no es válido.');
      return;
    }

    if (!emailValido(correo)) {
      mostrarError('Ingresa un correo válido.');
      return;
    }

    setLoading(true);
    setMensajeError('');

    try {
      // El servidor valida duplicados, cifra la contraseña y guarda en la tabla domiciliario.
      // Lo registra la empresa de domicilios que tiene la sesión iniciada (o el administrador).
      const responsePost = await apiFetch('/api/domiciliarios', {
        method: 'POST',
        body: JSON.stringify({
          documento: documento.trim(),
          nombre: nombre.trim(),
          apellido: apellido.trim(),
          correo: correo.trim(),
          password: pass,
        }),
      });
      const datos = await leerJson(responsePost);

      if (!responsePost.ok) {
        const sinPermiso = responsePost.status === 401 || responsePost.status === 403;
        mostrarError(
          sinPermiso
            ? 'Solo una empresa de domicilios puede registrar domiciliarios. Inicia sesión con tu empresa.'
            : datos?.error || 'Error al guardar el registro en el servidor.'
        );
        return;
      }

      onRegistroExitoso(datos);
    } catch (error) {
      console.error(error);
      mostrarError('No se pudo conectar con el servidor. ¿Está corriendo "npm run server"?');
    } finally {
      setLoading(false);
    }
  };

const onRegistroExitoso = async (creado) => {
  const rolTexto = rol.toLowerCase();

  limpiarFormulario();
  setMensajeExito(`✓ ${rol} registrado con éxito.`);

  if (onSuccess) onSuccess(creado);

  await Swal.fire({
    background: '#171b23',
    color: '#f4f6fb',
    confirmButtonColor: '#4c8dff',
    title: '¡Registro exitoso!',
    text: `${rol} registrado con éxito.`,
    icon: 'success',
    timer: 1600,
    showConfirmButton: false,
  });

  setMensajeExito('');
  if (redirigirA) navigate(redirigirA);
};
  return (
    <div className="modal-box">
      <div className="modal-header">
        <div className="ic">
          <i className="fa-solid fa-user-plus"></i>
        </div>
        <div>
          <h2>{titulo}</h2>
          <p className="sub">{subtitulo}</p>
        </div>
      </div>

      <form onSubmit={doRegistro}>
        <div className="mfield">
          <label htmlFor="rp-documento">Número de documento</label>
          <input
            type="text"
            id="rp-documento"
            placeholder="1234567890"
            value={documento}
            onChange={(e) => setDocumento(e.target.value)}
          />
        </div>

        <div className="two-col">
          <div className="mfield">
            <label htmlFor="rp-nombre">Nombre</label>
            <input
              type="text"
              id="rp-nombre"
              placeholder="Ej: Juan"
              value={nombre}
              onChange={(e) => setNombre(e.target.value)}
            />
          </div>
          <div className="mfield">
            <label htmlFor="rp-apellido">Apellido</label>
            <input
              type="text"
              id="rp-apellido"
              placeholder="Ej: Pérez"
              value={apellido}
              onChange={(e) => setApellido(e.target.value)}
            />
          </div>
        </div>

        <div className="mfield">
          <label htmlFor="rp-correo">Correo electrónico</label>
          <input
            type="email"
            id="rp-correo"
            placeholder="correo@ejemplo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
          />
        </div>

        <div className="mfield">
          <label htmlFor="rp-pass">Contraseña</label>
          <input
            type="password"
            id="rp-pass"
            placeholder="Mínimo 8 caracteres"
            value={pass}
            onChange={(e) => setPass(e.target.value)}
          />
        </div>

        {loading && (
          <div style={{ display: 'block', marginBottom: '10px' }}>
            <i className="fa-solid fa-circle-notch fa-spin"></i> Registrando...
          </div>
        )}

        <button className="btn-modal" type="submit" disabled={loading}>
          <span>Registrar {rol.toLowerCase()}</span>
          <i className="fa-solid fa-user-plus"></i>
        </button>
      </form>

      {mensajeExito && (
        <div className="success-bar ok" style={{ display: 'block', marginTop: '10px' }}>
          {mensajeExito}
        </div>
      )}
      {mensajeError && (
        <div className="success-bar err" style={{ display: 'block', marginTop: '10px' }}>
          {mensajeError}
        </div>
      )}
    </div>
  );
}