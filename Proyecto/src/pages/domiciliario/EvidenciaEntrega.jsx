import React, { useEffect, useRef, useState } from 'react';
import { apiFetch, leerJson, API_DB } from '../../services/api';

const MAX_FOTOS = 3, MAX_MB = 5, STORAGE_KEY = 'tecnocash_evidencias_entrega';

const S = {
  flexRow: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '12px' },
  btn: (bg, col, border) => ({ display: 'inline-flex', alignItems: 'center', gap: '8px', borderRadius: '8px', fontWeight: 600, cursor: 'pointer', background: bg, color: col, border: `1px solid ${border}`, fontSize: '13px', padding: '9px 14px' }),
  input: { width: '100%', background: '#1a1a1a', border: '1px solid #333', borderRadius: '8px', color: '#fff', padding: '10px 12px', fontSize: '14px', fontFamily: 'inherit', boxSizing: 'border-box' },
  caja: { padding: '20px', background: '#111', borderRadius: '8px', color: '#fff', marginTop: '15px' },
  miniatura: (w, h, r) => ({ position: 'relative', width: w, height: h, borderRadius: r, overflow: 'hidden', border: '1px solid #333' }),
};

const resolverUrl = (r) => r?.startsWith('http') ? r : `${String(API_DB || '').replace(/\/+$/, '')}/${r?.startsWith('/') ? r.slice(1) : r}`;

export default function EvidenciaEntrega({ onVolver }) {
  const [form, setForm] = useState({ pedido: '', receptor: '', observaciones: '' });
  const [fotos, setFotos] = useState([]);
  const [enviando, setEnviando] = useState(false);
  const [mensaje, setMensaje] = useState(null);
  const [mostrarEvidencias, setMostrarEvidencias] = useState(false);
  const [fotoAmpliada, setFotoAmpliada] = useState(null);
  const [guardadas, setGuardadas] = useState(() => {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch { return []; }
  });

  const inputRef = useRef(null);
  const fotosRef = useRef(fotos);
  fotosRef.current = fotos;

  useEffect(() => {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(guardadas)); } catch {}
  }, [guardadas]);

  useEffect(() => () => fotosRef.current.forEach(f => URL.revokeObjectURL(f.url)), []);

  const handleChange = (e) => setForm({ ...form, [e.target.name]: e.target.value });

  const agregarFotos = (e) => {
    const nuevas = Array.from(e.target.files || []);
    e.target.value = '';
    if (!nuevas.length) return;

    let error = '';
    const validas = nuevas.filter(file => {
      if (!file.type.startsWith('image/')) { error = 'Solo imágenes.'; return false; }
      if (file.size > MAX_MB * 1024 * 1024) { error = `Máximo ${MAX_MB} MB por foto.`; return false; }
      return true;
    });

    const cupo = MAX_FOTOS - fotos.length;
    if (validas.length > cupo) error = `Máximo ${MAX_FOTOS} fotos.`;

    const aceptadas = validas.slice(0, cupo).map(file => ({
      id: `${file.name}-${Math.random()}`, file, url: URL.createObjectURL(file)
    }));

    setFotos(prev => [...prev, ...aceptadas]);
    setMensaje(error ? { tipo: 'err', texto: error } : null);
  };

  const quitarFoto = (id) => {
    setFotos(prev => {
      const q = prev.find(f => f.id === id);
      if (q) URL.revokeObjectURL(q.url);
      return prev.filter(f => f.id !== id);
    });
  };

  const enviar = async (e) => {
    e.preventDefault();
    if (!form.pedido.trim()) return setMensaje({ tipo: 'err', texto: 'Ingresa el número de pedido.' });
    if (!fotos.length) return setMensaje({ tipo: 'err', texto: 'Agrega al menos una foto.' });

    setEnviando(true);
    setMensaje(null);

    try {
      const data = new FormData();
      Object.entries(form).forEach(([k, v]) => data.append(k, v.trim()));
      fotos.forEach(f => data.append('fotos', f.file));

      const res = await apiFetch('/api/entregas/evidencia', { method: 'POST', body: data });
      const json = await leerJson(res);

      if (!res.ok) return setMensaje({ tipo: 'err', texto: json?.error || 'Error al guardar.' });

      const nueva = {
        id: Date.now(), ...form,
        fotos: json?.fotos || [],
        fecha: new Date().toLocaleString('es-CO')
      };

      setGuardadas(prev => [nueva, ...prev]);
      setMostrarEvidencias(true);
      fotos.forEach(f => URL.revokeObjectURL(f.url));
      setFotos([]);
      setForm({ pedido: '', receptor: '', observaciones: '' });
      setMensaje({ tipo: 'ok', texto: '✓ Evidencia registrada correctamente.' });
    } catch {
      setMensaje({ tipo: 'err', texto: 'No se pudo conectar con el servidor.' });
    } finally {
      setEnviando(false);
    }
  };

  return (
    <section className="tc-admin-panel">
      <div style={{ ...S.flexRow, marginBottom: '20px' }}>
        <button type="button" onClick={onVolver} style={S.btn('#262b36', '#e5e7eb', '#3f4654')}>
          <i className="fa-solid fa-arrow-left" /> Volver al inicio
        </button>
        <button type="button" onClick={() => setMostrarEvidencias(v => !v)} style={S.btn(mostrarEvidencias ? '#1d4ed8' : '#2563eb', '#fff', '#3b82f6')}>
          <i className={`fa-solid ${mostrarEvidencias ? 'fa-eye-slash' : 'fa-images'}`} />
          {mostrarEvidencias ? 'Ocultar guardadas' : `Ver guardadas (${guardadas.length})`}
        </button>
      </div>

      <div className="tc-admin-section-heading">
        <div>
          <h2>Evidencia de Entrega</h2>
          <p>Sube las fotos que comprueban la entrega del pedido.</p>
        </div>
      </div>

      <form onSubmit={enviar} style={S.caja}>
        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', color: '#aaa', fontSize: '13px', marginBottom: '6px' }}>Número de pedido</label>
          <input name="pedido" value={form.pedido} onChange={handleChange} placeholder="Ej: 1024" style={S.input} />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', color: '#aaa', fontSize: '13px', marginBottom: '6px' }}>Recibió (opcional)</label>
          <input name="receptor" value={form.receptor} onChange={handleChange} placeholder="Ej: María Gómez" style={S.input} maxLength={80} />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <label style={{ display: 'block', color: '#aaa', fontSize: '13px', marginBottom: '6px' }}>Observaciones (opcional)</label>
          <textarea name="observaciones" value={form.observaciones} onChange={handleChange} rows={3} placeholder="Ej: Entregado en portería" style={{ ...S.input, resize: 'vertical' }} maxLength={300} />
        </div>

        <div style={{ marginBottom: '16px' }}>
          <span style={{ display: 'block', color: '#aaa', fontSize: '13px', marginBottom: '6px' }}>Fotos de la entrega</span>
          <input ref={inputRef} type="file" accept="image/*" capture="environment" multiple onChange={agregarFotos} style={{ display: 'none' }} />
          
          <button type="button" onClick={() => inputRef.current?.click()} disabled={fotos.length >= MAX_FOTOS} style={{ ...S.btn('#1e293b', '#f8fafc', '#475569'), opacity: fotos.length >= MAX_FOTOS ? 0.5 : 1 }}>
            <i className="fa-solid fa-camera" /> {fotos.length >= MAX_FOTOS ? 'Límite alcanzado' : `Tomar foto (${fotos.length}/${MAX_FOTOS})`}
          </button>
          
          <p style={{ color: '#888', fontSize: '12px', marginTop: '6px' }}>Máximo {MAX_FOTOS} fotos, {MAX_MB} MB cada una.</p>

          {fotos.length > 0 && (
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '12px', marginTop: '14px' }}>
              {fotos.map(f => (
                <div key={f.id} style={S.miniatura('110px', '110px', '8px')}>
                  <img src={f.url} alt="Previa" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                  <button type="button" onClick={() => quitarFoto(f.id)} style={{ position: 'absolute', top: 4, right: 4, width: 26, height: 26, borderRadius: '50%', background: '#dc2626', color: '#fff', border: '0', cursor: 'pointer' }}>
                    <i className="fa-solid fa-xmark" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {mensaje && <p style={{ color: mensaje.tipo === 'ok' ? '#28a745' : '#ff6b6b', fontSize: '14px' }}>{mensaje.texto}</p>}

        <button type="submit" disabled={enviando} style={{ ...S.btn('#16a34a', '#fff', '#22c55e'), opacity: enviando ? 0.65 : 1 }}>
          <i className={`fa-solid ${enviando ? 'fa-circle-notch fa-spin' : 'fa-cloud-arrow-up'}`} />
          {enviando ? 'Guardando...' : 'Guardar evidencia'}
        </button>
      </form>

      {mostrarEvidencias && (
        <div style={S.caja}>
          <div style={S.flexRow}>
            <h3>Guardadas ({guardadas.length})</h3>
            {guardadas.length > 0 && (
              <button type="button" onClick={() => { setGuardadas([]); localStorage.removeItem(STORAGE_KEY); }} style={S.btn('#2b1618', '#fca5a5', '#7f1d1d')}>
                <i className="fa-solid fa-trash" /> Limpiar historial
              </button>
            )}
          </div>

          {!guardadas.length ? <p style={{ color: '#aaa', fontSize: '13px' }}>Aún no hay evidencias.</p> : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '12px', marginTop: '14px' }}>
              {guardadas.map(ev => (
                <div key={ev.id} style={{ background: '#171717', border: '1px solid #2b2b2b', borderRadius: '8px', padding: '14px' }}>
                  <div style={S.flexRow}>
                    <span style={{ background: '#2563eb', color: '#fff', padding: '3px 9px', borderRadius: '999px', fontSize: '12px' }}>Pedido #{ev.pedido}</span>
                    <span style={{ color: '#888', fontSize: '12px' }}>{ev.fecha}</span>
                  </div>
                  {ev.receptor && <p style={{ color: '#aaa', fontSize: '13px', margin: '4px 0' }}><strong>Recibió:</strong> {ev.receptor}</p>}
                  {ev.observaciones && <p style={{ color: '#aaa', fontSize: '13px', margin: '4px 0' }}><strong>Obs:</strong> {ev.observaciones}</p>}
                  
                  {ev.fotos?.length > 0 && (
                    <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px', marginTop: '10px' }}>
                      {ev.fotos.map((foto, i) => {
                        const url = resolverUrl(foto);
                        return <img key={i} src={url} alt="Evidencia" style={{ ...S.miniatura('84px', '84px', '6px'), cursor: 'pointer', objectFit: 'cover' }} onClick={() => setFotoAmpliada(url)} />;
                      })}
                    </div>
                  )}
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {fotoAmpliada && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.85)', display: 'flex', alignItems: 'center', justifyContent: 'center', zIndex: 9999, padding: '20px' }} onClick={() => setFotoAmpliada(null)}>
          <div style={{ position: 'relative', background: '#141414', padding: '12px', borderRadius: '10px' }} onClick={e => e.stopPropagation()}>
            <button type="button" onClick={() => setFotoAmpliada(null)} style={{ ...S.btn('#27272a', '#fff', '#52525b'), marginBottom: '8px' }}>
              <i className="fa-solid fa-xmark" /> Cerrar
            </button>
            <img src={fotoAmpliada} alt="Ampliada" style={{ maxWidth: '82vw', maxHeight: '72vh', display: 'block', borderRadius: '6px' }} />
          </div>
        </div>
      )}
    </section>
  );
}