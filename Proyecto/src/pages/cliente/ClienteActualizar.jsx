import React, { useEffect, useState } from 'react';
import { useOutletContext } from 'react-router-dom';
import { SESSION_KEY } from '../../utils/utilidades';
import { apiFetch } from '../../services/api';

// ---------- AJUSTA AQUÍ (solo si lo necesitas) ----------
const RECURSOS = ['api/usuarios']; // colecciones de la API donde se busca al cliente (la primera se usa para crearlo)
const TIPOS_DOC = ['Cédula de ciudadanía', 'Cédula de extranjería', 'Tarjeta de identidad', 'Pasaporte'];
// Nombres posibles de cada dato; el primero es el que se usa si el registro no tiene ninguno
const ALIAS = {
  nombre: ['nombre_completo', 'nombreCompleto', 'nombre'],
  nacimiento: ['fecha_nacimiento', 'fechaNacimiento', 'nacimiento'],
  celular: ['celular', 'telefono', 'telefono_celular'],
  tipoDoc: ['tipo_documento', 'tipoDocumento', 'tipoDoc'],
  documento: ['documento', 'numero_documento', 'numeroDocumento', 'cedula'],
  direccion: ['direccion', 'dirección'],
  correo: ['correo', 'email', 'correo_electronico'],
};
// ---------------------------------------------------------

const leer = (obj, campo) => {
  if (!obj) return '';
  for (const k of ALIAS[campo]) if (obj[k] != null && obj[k] !== '') return obj[k];
  return '';
};
const llave = (obj, campo) => ALIAS[campo].find((k) => obj && k in obj) || ALIAS[campo][0];

// Contraseña: se detecta por el nombre del campo (contraseña, contrasena, password, clave...)
const ES_CLAVE = /contra|pass|clave/i;
const claveKey = (obj) =>
  obj ? Object.keys(obj).find((k) => ES_CLAVE.test(k) && obj[k] != null && typeof obj[k] !== 'object') : undefined;
const clavesDe = (obj) =>
  obj
    ? Object.keys(obj)
        .filter((k) => ES_CLAVE.test(k) && obj[k] != null && obj[k] !== '' && typeof obj[k] !== 'object')
        .map((k) => String(obj[k]))
    : [];
const esHash = (s) => /^\$2[aby]\$/.test(s) || /^[a-f0-9]{64}$/i.test(s); // bcrypt o sha-256

// ¿Este registro de la API es el cliente de la sesión?
const coincide = (u) => (c) => {
  const doc = String(leer(u, 'documento'));
  const cor = String(leer(u, 'correo')).toLowerCase();
  if (doc || cor) {
    return (doc && String(leer(c, 'documento')) === doc) || (cor && String(leer(c, 'correo')).toLowerCase() === cor);
  }
  return u.id != null && String(c.id) === String(u.id);
};

const vacio = { nombre: '', nacimiento: '', celular: '', tipoDoc: '', documento: '', direccion: '', correo: '' };

export default function ClienteActualizar() {
  const { usuario, toast } = useOutletContext();
  const [datos, setDatos] = useState(vacio);
  const [coinc, setCoinc] = useState([]); // todos los registros de la API que son de este cliente: [{ recurso, registro }]
  const [sinConexion, setSinConexion] = useState(false);
  const [claveActual, setClaveActual] = useState('');
  const [claveNueva, setClaveNueva] = useState('');
  const [claveRepetir, setClaveRepetir] = useState('');
  const [cambiarClave, setCambiarClave] = useState(false);
  const [errores, setErrores] = useState({});
  const [cargando, setCargando] = useState(true);
  const [guardando, setGuardando] = useState(false);

  const destino = coinc[0] || null;

  useEffect(() => {
    let vivo = true;
    (async () => {
      let conexion = false;
      const halladas = [];
      for (const rec of RECURSOS) {
        try {
          const r = await apiFetch(`/${rec}`);
          if (!r.ok) continue;
          conexion = true;
          const lista = await r.json();
          if (!Array.isArray(lista)) continue;
          lista.filter(coincide(usuario)).forEach((x) => halladas.push({ recurso: rec, registro: x }));
        } catch { /* sigue con la siguiente colección */ }
      }
      if (!vivo) return;
      // Si no está en la API, se usan los datos de la sesión
      const base = halladas[0] ? halladas[0].registro : usuario;
      setDatos({
        nombre: leer(base, 'nombre') || leer(usuario, 'nombre'),
        nacimiento: leer(base, 'nacimiento'),
        celular: leer(base, 'celular'),
        tipoDoc: leer(base, 'tipoDoc'),
        documento: leer(base, 'documento'),
        direccion: leer(base, 'direccion'),
        correo: leer(base, 'correo'),
      });
      setCoinc(halladas);
      setSinConexion(!conexion);
      setCargando(false);
    })();
    return () => { vivo = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Contraseñas guardadas que se pueden comparar (sin las cifradas)
  const planas = [...coinc.flatMap((m) => clavesDe(m.registro)), ...clavesDe(usuario)].filter((c) => !esHash(c));
  const pedirActual = planas.length > 0;

  const cambiar = (campo) => (e) => {
    setDatos((d) => ({ ...d, [campo]: e.target.value }));
    setErrores((x) => ({ ...x, [campo]: '' }));
  };

  const validar = () => {
    const e = {};
    if (!datos.nombre.trim()) e.nombre = 'Escribe tu nombre completo';
    if (!datos.nacimiento) e.nacimiento = 'Indica tu fecha de nacimiento';
    else if (new Date(datos.nacimiento) > new Date()) e.nacimiento = 'La fecha no puede ser futura';
    if (!/^\d{7,12}$/.test(String(datos.celular).replace(/\s/g, ''))) e.celular = 'Escribe un celular válido (solo números)';
    if (!datos.tipoDoc) e.tipoDoc = 'Elige el tipo de documento';
    if (!String(datos.documento).trim()) e.documento = 'Escribe tu número de documento';
    if (!datos.direccion.trim()) e.direccion = 'Escribe tu dirección';
    if (!/^\S+@\S+\.\S+$/.test(datos.correo.trim())) e.correo = 'Escribe un correo válido';

    if (cambiarClave) {
      if (pedirActual && !planas.some((c) => c.trim() === claveActual.trim()))
        e.claveActual = 'La contraseña actual no es correcta';
      if (claveNueva.length < 6) e.claveNueva = 'Debe tener al menos 6 caracteres';
      if (claveRepetir !== claveNueva) e.claveRepetir = 'Las contraseñas no coinciden';
    }
    setErrores(e);
    return Object.keys(e).length === 0;
  };

  const guardar = async (ev) => {
    ev.preventDefault();
    if (!validar()) { toast('Revisa los campos marcados'); return; }
    setGuardando(true);
    try {
      const rec = destino?.recurso || RECURSOS[0];
      const rl = await apiFetch(`/${rec}`);
      if (!rl.ok) throw new Error();
      const lista = await rl.json();

      // Evita correos o documentos repetidos con otros clientes
      const idActual = destino?.registro?.id;
      const otros = lista.filter((c) => idActual == null || String(c.id) !== String(idActual));
      const rep = {};
      if (otros.some((c) => String(leer(c, 'documento')) === String(datos.documento).trim()))
        rep.documento = 'Ese documento ya está registrado';
      if (otros.some((c) => String(leer(c, 'correo')).toLowerCase() === datos.correo.trim().toLowerCase()))
        rep.correo = 'Ese correo ya está registrado';
      if (Object.keys(rep).length) {
        setErrores(rep);
        toast('Revisa los campos marcados');
        return;
      }

      const molde = destino?.registro || {};
      const cambios = {
        [llave(molde, 'nombre')]: datos.nombre.trim(),
        [llave(molde, 'nacimiento')]: datos.nacimiento,
        [llave(molde, 'celular')]: String(datos.celular).trim(),
        [llave(molde, 'tipoDoc')]: datos.tipoDoc,
        [llave(molde, 'documento')]: String(datos.documento).trim(),
        [llave(molde, 'direccion')]: datos.direccion.trim(),
        [llave(molde, 'correo')]: datos.correo.trim(),
      };
      if (cambiarClave) cambios[claveKey(molde) || 'contrasena'] = claveNueva;

      let r;
      if (destino) {
        r = await apiFetch(`/${rec}/${destino.registro.id}`, {
          method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(cambios),
        });
      } else {
        // El cliente aún no existe en la API: se crea
        const nuevo = { ...(usuario.id != null ? { id: usuario.id } : {}), ...cambios, rol: usuario.rol || 'Cliente' };
        r = await apiFetch(`/${rec}`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(nuevo),
        });
      }
      if (r.status === 409 || r.status === 400) {
        const info = await r.json().catch(() => ({}));
        if (info.campo) setErrores({ [info.campo]: info.error });
        toast(info.error || 'Revisa los campos marcados');
        return;
      }
      if (!r.ok) throw new Error();
      const guardado = await r.json();

      // Si cambió la contraseña, la actualiza también en los demás registros del cliente (para que el login siga funcionando)
      let resto = coinc.slice(1);
      if (cambiarClave) {
        resto = await Promise.all(resto.map(async (m) => {
          const k = claveKey(m.registro);
          if (!k) return m;
          try {
            const rr = await apiFetch(`/${m.recurso}/${m.registro.id}`, {
              method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ [k]: claveNueva }),
            });
            if (rr.ok) return { ...m, registro: await rr.json() };
          } catch { /* se deja como estaba */ }
          return m;
        }));
      }
      setCoinc([{ recurso: rec, registro: guardado }, ...resto]);
      setSinConexion(false);

      // Actualiza la sesión (sin contraseña) para que el resto de la página vea los datos nuevos
      const sinClave = Object.fromEntries(Object.entries(cambios).filter(([k]) => !ES_CLAVE.test(k)));
      localStorage.setItem(SESSION_KEY, JSON.stringify({
        ...usuario, ...sinClave,
        nombre_completo: datos.nombre.trim(), correo: datos.correo.trim(), documento: String(datos.documento).trim(),
      }));

      setClaveActual(''); setClaveNueva(''); setClaveRepetir(''); setCambiarClave(false);
      toast('¡Listo! Actualizamos tus datos');
    } catch {
      toast('No se pudo guardar. Revisa que el servidor esté encendido (npm run server)');
    } finally {
      setGuardando(false);
    }
  };

  if (cargando) return <div className="cl-empty">Cargando...</div>;

  const tipos = datos.tipoDoc && !TIPOS_DOC.includes(datos.tipoDoc) ? [datos.tipoDoc, ...TIPOS_DOC] : TIPOS_DOC;
  const rejilla = { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: '0 16px' };
  const msgError = (k) => errores[k] && (
    <span className="cl-sm" role="alert" style={{ color: '#ff6b6b', display: 'block', marginTop: 4 }}>{errores[k]}</span>
  );
  const marca = (k) => (errores[k] ? { borderColor: '#ff6b6b' } : undefined);
  const limpiarClaves = () => {
    setCambiarClave(false); setClaveActual(''); setClaveNueva(''); setClaveRepetir('');
    setErrores((x) => ({ ...x, claveActual: '', claveNueva: '', claveRepetir: '' }));
  };

  return (
    <>
      <h1 className="cl-hi">Mi perfil</h1>
      <p className="cl-lead">Cambia solo lo que necesites y guarda. Tus datos se actualizan al instante.</p>
      {sinConexion && (
        <div className="cl-empty" style={{ marginBottom: 16 }}>
          No pudimos conectar con la tienda. Puedes llenar el formulario, pero no se guardará hasta que la API esté encendida.
        </div>
      )}

      <form onSubmit={guardar} noValidate>
        <section className="cl-panel">
          <h3>Datos personales</h3>
          <div style={rejilla}>
            <div>
              <label htmlFor="cl-nombre">Nombre completo</label>
              <input className="cl-fld" id="cl-nombre" value={datos.nombre} onChange={cambiar('nombre')} style={marca('nombre')} />
              {msgError('nombre')}
            </div>
            <div>
              <label htmlFor="cl-nac">Fecha de nacimiento</label>
              <input className="cl-fld" id="cl-nac" type="date" value={datos.nacimiento} onChange={cambiar('nacimiento')} style={marca('nacimiento')} />
              {msgError('nacimiento')}
            </div>
            <div>
              <label htmlFor="cl-cel">Celular</label>
              <input className="cl-fld" id="cl-cel" type="tel" inputMode="numeric" maxLength={12} value={datos.celular} onChange={cambiar('celular')} style={marca('celular')} />
              {msgError('celular')}
            </div>
            <div>
              <label htmlFor="cl-tdoc">Tipo de documento</label>
              <select className="cl-fld" id="cl-tdoc" value={datos.tipoDoc} onChange={cambiar('tipoDoc')} style={marca('tipoDoc')}>
                <option value="">Selecciona...</option>
                {tipos.map((t) => <option key={t} value={t}>{t}</option>)}
              </select>
              {msgError('tipoDoc')}
            </div>
            <div>
              <label htmlFor="cl-doc">Número de documento</label>
              <input className="cl-fld" id="cl-doc" inputMode="numeric" value={datos.documento} onChange={cambiar('documento')} style={marca('documento')} />
              {msgError('documento')}
            </div>
            <div>
              <label htmlFor="cl-dir">Dirección</label>
              <input className="cl-fld" id="cl-dir" value={datos.direccion} onChange={cambiar('direccion')} style={marca('direccion')} />
              {msgError('direccion')}
            </div>
          </div>
          <label htmlFor="cl-correo">Correo electrónico</label>
          <input className="cl-fld" id="cl-correo" type="email" value={datos.correo} onChange={cambiar('correo')} style={marca('correo')} />
          {msgError('correo')}
        </section>

        <section className="cl-panel" style={{ marginTop: 16 }}>
          <h3>Contraseña</h3>
          <p className="cl-sm">Es opcional. Si no quieres cambiarla, déjala como está.</p>
          {!cambiarClave ? (
            <button type="button" className="cl-btn" onClick={() => setCambiarClave(true)}>Cambiar mi contraseña</button>
          ) : (
            <>
              <div style={rejilla}>
                {pedirActual && (
                  <div>
                    <label htmlFor="cl-ca">Contraseña actual</label>
                    <input className="cl-fld" id="cl-ca" type="password" autoComplete="current-password" value={claveActual}
                      onChange={(e) => { setClaveActual(e.target.value); setErrores((x) => ({ ...x, claveActual: '' })); }} style={marca('claveActual')} />
                    {msgError('claveActual')}
                  </div>
                )}
                {pedirActual && <div />}
                <div>
                  <label htmlFor="cl-cn">Nueva contraseña</label>
                  <input className="cl-fld" id="cl-cn" type="password" autoComplete="new-password" value={claveNueva}
                    onChange={(e) => { setClaveNueva(e.target.value); setErrores((x) => ({ ...x, claveNueva: '' })); }} style={marca('claveNueva')} />
                  {msgError('claveNueva')}
                </div>
                <div>
                  <label htmlFor="cl-cr">Repite la nueva contraseña</label>
                  <input className="cl-fld" id="cl-cr" type="password" autoComplete="new-password" value={claveRepetir}
                    onChange={(e) => { setClaveRepetir(e.target.value); setErrores((x) => ({ ...x, claveRepetir: '' })); }} style={marca('claveRepetir')} />
                  {msgError('claveRepetir')}
                </div>
              </div>
              <button type="button" className="cl-btn" style={{ marginTop: 8 }} onClick={limpiarClaves}>
                No cambiar contraseña
              </button>
            </>
          )}
        </section>

        <button type="submit" className="cl-btn cl-p" disabled={guardando} style={{ marginTop: 16 }}>
          {guardando ? 'Guardando...' : 'Guardar cambios'}
        </button>
      </form>
    </>
  );
}