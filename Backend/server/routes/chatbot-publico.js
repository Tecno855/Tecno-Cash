// Reglas del chat bot que lee la tienda (el widget de ayuda). La edición está en /api/chatbot (solo personal).
import { Router } from 'express';
import { pool } from '../db.js';
import { ruta } from '../utils/util.js';

const router = Router();

// Los botones se guardan como arreglo JSON (["Ver productos","Soporte"]); si no lo es, se separan por comas
function leerBotones(texto) {
  if (!texto) return [];
  try {
    const j = JSON.parse(texto);
    if (Array.isArray(j)) return j.map((b) => String(b).trim()).filter(Boolean);
  } catch { /* no era JSON */ }
  return String(texto).split(',').map((b) => b.trim()).filter(Boolean);
}

// Público: sirven las reglas generales (sin cliente) y, si hay sesión de cliente, las suyas
router.get('/chatbot-reglas', ruta(async (req, res) => {
  const idCliente = req.sesion?.idCliente || null;
  const [filas] = await pool.query(
    'SELECT * FROM chat_bot WHERE id_cliente IS NULL OR id_cliente = ? ORDER BY cbt_id',
    [idCliente],
  );
  res.json(filas.map((f) => ({
    id: f.cbt_id,
    palabrasClave: String(f.cbt_palabras_clave || '').split(',').map((k) => k.trim()).filter(Boolean),
    respuesta: f.cbt_respuesta_texto,
    botones: leerBotones(f.cbt_botones_opciones),
    siguientePaso: f.cbt_id_siguiente_paso || null,
    final: Boolean(f.cbt_final),
    fallback: Boolean(f.cbt_fallback),
  })));
}));

export default router;
