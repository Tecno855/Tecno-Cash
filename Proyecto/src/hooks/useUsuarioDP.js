import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';

export function useSesionPortal(sessionKey, rolPorDefecto) {
  const navigate = useNavigate();
  const [usuario, setUsuario] = useState(null);

  useEffect(() => {
    const raw = localStorage.getItem(sessionKey);
    if (!raw) {
      navigate('/loginPersona');
      return;
    }
    try {
      setUsuario(JSON.parse(raw));
    } catch (error) {
      console.error(`Error al leer la sesión (${sessionKey})`, error);
      navigate('/loginPersona');
    }
  }, [sessionKey, navigate]);

  const nombre =
    `${usuario?.nombre || ''} ${usuario?.apellido || ''}`.trim() || usuario?.nombre_completo || rolPorDefecto;
  const partes = nombre.split(/\s+/);
  const avatar = (partes.length > 1 ? partes[0][0] + partes[1][0] : partes[0].slice(0, 2)).toUpperCase();

  const cerrarSesion = () => {
    localStorage.removeItem(sessionKey);
    navigate('/');
  };

  return {
    nombre,
    avatar,
    rol: usuario?.rol || rolPorDefecto,
    documento: usuario?.documento || '',
    correo: usuario?.correo || '',
    cerrarSesion,
  };
}