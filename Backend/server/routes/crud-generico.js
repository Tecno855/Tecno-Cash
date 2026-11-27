// CRUD genérico para tablas simples: describes la tabla una vez y obtienes
// GET /api/<ruta>, GET /api/<ruta>/:id, POST, PATCH y DELETE.
// Para conectar otra tabla solo agrega un bloque más en la lista TABLAS de abajo.
import { Router } from 'express';
import { pool } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';

const personal = requiereRol('Administrador', 'Empleado');

// campos: { nombreEnLaApi: 'columna_en_mysql' }  (la clave primaria va aparte en "pk")
const TABLAS = [
  { ruta: 'categorias', tabla: 'categoria', pk: 'cat_codigo', campos: { nombre: 'cat_nombre' }, requeridos: ['nombre'] },
  { ruta: 'marcas', tabla: 'marca', pk: 'mar_id', campos: { nombre: 'mar_nombre' }, requeridos: ['nombre'] },
  {
    ruta: 'inventario', tabla: 'inventario', pk: 'inv_codigo',
    campos: { producto: 'pro_codigo', stock: 'inv_stock', stockMinimo: 'inv_stock_minimo', stockMaximo: 'inv_stock_maximo', estado: 'inv_estado' },
    requeridos: ['producto', 'stock', 'stockMinimo', 'stockMaximo', 'estado'],
  },
    {
    ruta: 'chatbot', tabla: 'chat_bot', pk: 'cbt_id',
    campos: {
      cliente: 'id_cliente',
      palabrasClave: 'cbt_palabras_clave',
      respuesta: 'cbt_respuesta_texto',
      botones: 'cbt_botones_opciones',
      siguientePaso: 'cbt_id_siguiente_paso',
      final: 'cbt_final',
      fallback: 'cbt_fallback',
    },
    requeridos: ['respuesta'],
    porDefecto: { final: 0, fallback: 0 },
  },

];

const router = Router();

for (const t of TABLAS) {
  const aApi = (fila) => {
    const o = { id: fila[t.pk] };
    for (const [api, col] of Object.entries(t.campos)) o[api] = fila[col];
    return o;
  };
  // Convierte lo que manda la pantalla a columnas de MySQL (ignora campos desconocidos)
  const aColumnas = (body, creando) => {
    const datos = {};
    const base = creando ? { ...(t.porDefecto || {}), ...body } : body;
    for (const [api, col] of Object.entries(t.campos)) if (base[api] !== undefined) datos[col] = base[api];
    if (creando) {
      for (const r of t.requeridos || []) {
        if (base[r] === undefined || base[r] === '') throw new ErrorHttp(400, `Falta el campo "${r}".`, { campo: r });
      }
    }
    if (!Object.keys(datos).length) throw new ErrorHttp(400, 'No hay datos para guardar.');
    return datos;
  };
  const leer = async (id) => {
    const [[f]] = await pool.query(`SELECT * FROM \`${t.tabla}\` WHERE \`${t.pk}\` = ?`, [id]);
    return f ? aApi(f) : null;
  };

  router.get(`/${t.ruta}`, personal, ruta(async (_req, res) => {
    const [filas] = await pool.query(`SELECT * FROM \`${t.tabla}\` ORDER BY \`${t.pk}\``);
    res.json(filas.map(aApi));
  }));

  router.get(`/${t.ruta}/:id`, personal, ruta(async (req, res) => {
    const f = await leer(req.params.id);
    if (!f) throw new ErrorHttp(404, 'El registro no existe.');
    res.json(f);
  }));

  router.post(`/${t.ruta}`, personal, ruta(async (req, res) => {
    const [r] = await pool.query(`INSERT INTO \`${t.tabla}\` SET ?`, [aColumnas(req.body || {}, true)]);
    res.status(201).json(await leer(r.insertId));
  }));

  router.patch(`/${t.ruta}/:id`, personal, ruta(async (req, res) => {
    if (!(await leer(req.params.id))) throw new ErrorHttp(404, 'El registro no existe.');
    await pool.query(`UPDATE \`${t.tabla}\` SET ? WHERE \`${t.pk}\` = ?`, [aColumnas(req.body || {}, false), req.params.id]);
    res.json(await leer(req.params.id));
  }));

  router.delete(`/${t.ruta}/:id`, requiereRol('Administrador'), ruta(async (req, res) => {
    if (!(await leer(req.params.id))) throw new ErrorHttp(404, 'El registro no existe.');
    await pool.query(`DELETE FROM \`${t.tabla}\` WHERE \`${t.pk}\` = ?`, [req.params.id]); // si está en uso, util.js responde 409
    res.json({ eliminado: true });
  }));
}

export default router;
