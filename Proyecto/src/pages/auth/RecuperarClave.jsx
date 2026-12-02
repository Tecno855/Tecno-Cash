import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import MarcoAuth from '../../components/MarcoAuth';
import { apiFetch, leerJson } from '../../services/api';

const esCorreo = (c) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(c);

export default function RecuperarClave() {
  const [correo, setCorreo] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [enviado, setEnviado] = useState(false);

  const enviar = async (e) => {
    e.preventDefault();
    const limpio = correo.trim().toLowerCase();
    setError('');
    if (!limpio) return setError('Escribe tu correo electrónico.');
    if (!esCorreo(limpio) || limpio.length > 100) return setError('Ingresa un correo válido.');

    try {
      setLoading(true);
      const res = await apiFetch('/api/auth/olvide-clave', { method: 'POST', body: JSON.stringify({ correo: limpio }) });
      const datos = await leerJson(res);
      if (!res.ok) return setError(datos?.error || 'No se pudo procesar la solicitud. Inténtalo de nuevo.');
      setCorreo(limpio);
      setEnviado(true);
    } catch {
      setError('No se pudo conectar con el servidor. Verifica que esté encendido e inténtalo de nuevo.');
    } finally {
      setLoading(false);
    }
  };

  if (enviado) {
    return (
      <MarcoAuth icono="fa-envelope-circle-check" titulo="Revisa tu correo" subtitulo="Solicitud enviada">
        <div className="success-bar ok" role="status">
          Si <strong>{correo}</strong> está registrado, te enviamos un enlace para crear una nueva contraseña.
        </div>
        <p className="switch-txt" style={{ marginTop: '18px' }}>
          El enlace es de un solo uso y vence en 30 minutos. Si no lo ves, revisa la carpeta de spam.
        </p>
        <button type="button" className="btn-modal" style={{ marginTop: '18px' }} onClick={() => { setEnviado(false); setCorreo(''); }}>
          Usar otro correo
        </button>
        <p className="switch-txt"><Link to="/inicio_sesion">Volver a iniciar sesión</Link></p>
      </MarcoAuth>
    );
  }

  return (
    <MarcoAuth icono="fa-key" titulo="Recuperar contraseña" subtitulo="Te enviaremos un enlace a tu correo">
      <form onSubmit={enviar} noValidate>
        <div className="mfield">
          <label htmlFor="rc-correo">Correo electrónico</label>
          <input
            type="email"
            id="rc-correo"
            placeholder="correo@ejemplo.com"
            value={correo}
            onChange={(e) => setCorreo(e.target.value)}
            autoComplete="email"
            autoFocus
            maxLength={100}
          />
        </div>

        {loading && (
          <div className="login-loading">
            <i className="fa-solid fa-circle-notch fa-spin"></i> Enviando…
          </div>
        )}

        <button type="submit" className="btn-modal" disabled={loading}>
          Enviar enlace
        </button>

        {error && <div className="success-bar err" role="alert">{error}</div>}
      </form>

      <p className="switch-txt">¿Ya la recordaste? <Link to="/inicio_sesion">Inicia sesión</Link></p>
      <p className="switch-txt" style={{ fontSize: '0.8rem' }}>
        Domiciliarios y empresas: usa el correo guardado en tu cuenta. Si no tienes uno, pide a la tienda que restablezca tu contraseña.
      </p>
    </MarcoAuth>
  );
}
