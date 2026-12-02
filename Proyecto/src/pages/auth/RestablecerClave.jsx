import React, { useEffect, useState } from 'react';
import { Link, useNavigate, useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import MarcoAuth from '../../components/MarcoAuth';
import { apiFetch, leerJson } from '../../services/api';

const MIN_CLAVE = 8;
// Cada tipo de cuenta inicia sesión en su propia pantalla
const LOGIN_POR_TIPO = {
  usuario: '/inicio_sesion',
  domiciliario: '/loginPersona',
  proveedor: '/loginPersona',
  empresa_domiciliaria: '/loginEmpresa',
  empresa_proveedora: '/loginEmpresa',
};

export default function RestablecerClave() {
  const navigate = useNavigate();
  const [params] = useSearchParams();
  const token = params.get('token') || '';

  const [estado, setEstado] = useState('verificando'); // verificando | valido | invalido
  const [clave, setClave] = useState('');
  const [confirmar, setConfirmar] = useState('');
  const [ver, setVer] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    let cancelado = false;
    if (!token) { setEstado('invalido'); return undefined; }
    apiFetch(`/api/auth/verificar-clave-token?token=${encodeURIComponent(token)}`)
      .then(leerJson)
      .then((d) => { if (!cancelado) setEstado(d?.valido ? 'valido' : 'invalido'); })
      .catch(() => { if (!cancelado) setEstado('invalido'); });
    return () => { cancelado = true; };
  }, [token]);

  const guardar = async (e) => {
    e.preventDefault();
    setError('');
    if (clave.length < MIN_CLAVE) return setError(`La contraseña debe tener mínimo ${MIN_CLAVE} caracteres.`);
    if (clave !== confirmar) return setError('Las contraseñas no coinciden.');

    // Solo la llamada al servidor cuenta como "error de conexión"; lo que viene después no
    let res;
    let datos;
    try {
      setLoading(true);
      res = await apiFetch('/api/auth/restablecer-clave', { method: 'POST', body: JSON.stringify({ token, password: clave }) });
      datos = await leerJson(res);
    } catch {
      setLoading(false);
      return setError('No se pudo conectar con el servidor. Inténtalo de nuevo.');
    }
    setLoading(false);

    if (!res.ok) {
      // Enlace vencido o ya usado: no tiene sentido reintentar con el mismo
      if (/enlace/i.test(datos?.error || '')) return setEstado('invalido');
      return setError(datos?.error || 'No se pudo cambiar la contraseña. Inténtalo de nuevo.');
    }

    await Swal.fire({
      background: '#171b23', color: '#f4f6fb', confirmButtonColor: '#4c8dff',
      icon: 'success', title: 'Contraseña actualizada', text: 'Ya puedes iniciar sesión con tu nueva contraseña.',
      confirmButtonText: 'Ir a iniciar sesión',
    });
    navigate(LOGIN_POR_TIPO[datos?.tipo] || '/inicio_sesion');
  };

  if (estado === 'verificando') {
    return (
      <MarcoAuth icono="fa-key" titulo="Nueva contraseña" subtitulo="Verificando el enlace…">
        <div className="login-loading"><i className="fa-solid fa-circle-notch fa-spin"></i> Verificando…</div>
      </MarcoAuth>
    );
  }

  if (estado === 'invalido') {
    return (
      <MarcoAuth icono="fa-link-slash" titulo="Enlace no válido" subtitulo="No se puede restablecer">
        <div className="success-bar err" role="alert">El enlace no es válido o ya venció. Solicita uno nuevo.</div>
        <button type="button" className="btn-modal" style={{ marginTop: '18px' }} onClick={() => navigate('/recuperar_clave')}>
          Solicitar un enlace nuevo
        </button>
        <p className="switch-txt"><Link to="/inicio_sesion">Volver a iniciar sesión</Link></p>
      </MarcoAuth>
    );
  }

  const ojo = {
    position: 'absolute', right: '12px', top: '50%', transform: 'translateY(-50%)', cursor: 'pointer', color: '#718096',
  };

  return (
    <MarcoAuth icono="fa-lock" titulo="Nueva contraseña" subtitulo="Elige una contraseña segura">
      <form onSubmit={guardar} noValidate>
        <div className="mfield">
          <label htmlFor="rn-clave">Nueva contraseña</label>
          <div style={{ position: 'relative' }}>
            <input
              type={ver ? 'text' : 'password'}
              id="rn-clave"
              placeholder={`Mínimo ${MIN_CLAVE} caracteres`}
              value={clave}
              onChange={(e) => setClave(e.target.value)}
              autoComplete="new-password"
              autoFocus
              maxLength={100}
            />
            <i className={`fa-solid ${ver ? 'fa-eye-slash' : 'fa-eye'}`} onClick={() => setVer(!ver)} style={ojo} title={ver ? 'Ocultar' : 'Mostrar'}></i>
          </div>
        </div>

        <div className="mfield">
          <label htmlFor="rn-confirmar">Confirmar contraseña</label>
          <input
            type={ver ? 'text' : 'password'}
            id="rn-confirmar"
            placeholder="Repite la contraseña"
            value={confirmar}
            onChange={(e) => setConfirmar(e.target.value)}
            autoComplete="new-password"
            maxLength={100}
          />
        </div>

        {loading && (
          <div className="login-loading"><i className="fa-solid fa-circle-notch fa-spin"></i> Guardando…</div>
        )}

        <button type="submit" className="btn-modal" disabled={loading}>
          Guardar contraseña
        </button>

        {error && <div className="success-bar err" role="alert">{error}</div>}
      </form>
    </MarcoAuth>
  );
}
