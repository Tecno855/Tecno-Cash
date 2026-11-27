import { Router } from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import { fileURLToPath } from 'node:url';
import { requiereSesion, requiereRol } from '../middleware/auth.js';
import { pool } from '../db.js';
import { ruta, ErrorHttp } from '../utils/util.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const carpetaEvidencias = path.resolve(__dirname, '../../public/evidencias');
fs.mkdirSync(carpetaEvidencias, { recursive: true });

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, carpetaEvidencias),
  filename: (_req, file, cb) => {
    const ext = path.extname(file.originalname || '').toLowerCase() || '.jpg';
    const limpio = ext.replace(/[^a-z0-9.]/g, '');
    cb(null, `ev-${Date.now()}-${Math.round(Math.random() * 1e6)}${limpio}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024, files: 3 },
  fileFilter: (_req, file, cb) => {
    if (!file.mimetype.startsWith('image/')) {
      return cb(new ErrorHttp(400, 'Solo se permiten imágenes.'));
    }
    cb(null, true);
  },
});

const router = Router();
const admin = requiereRol('Administrador');

router.post('/foto', admin, upload.single('foto'), ruta(async(req,res)=>{ if(!req.file) throw new ErrorHttp(400,'Selecciona una fotografía.'); res.status(201).json({ruta:`/evidencias/${req.file.filename}`}); }));
router.get('/', admin, ruta(async (_req,res)=>{
 const [rows]=await pool.query(`SELECT e.*, CONCAT(d.dom_nombre,' ',d.dom_apellido) AS domiciliario, v.ven_precio_total FROM entrega e JOIN domiciliario d ON d.dom_documento=e.dom_documento JOIN venta v ON v.ven_codigo=e.ven_codigo ORDER BY e.ent_fecha DESC,e.ent_id DESC`);
 res.json(rows);
}));
router.post('/', admin, ruta(async (req,res)=>{
 const b=req.body||{}; const estado=b.ent_estado||'En proceso'; if(!b.ent_fecha||!b.ven_codigo||!b.dom_documento||!b.ent_evidencia_fotografica||!b.ent_observacion) throw new ErrorHttp(400,'Completa todos los campos de la entrega.'); if(!['Completada','En proceso'].includes(estado)) throw new ErrorHttp(400,'Estado inválido.');
 const [r]=await pool.query('INSERT INTO entrega (ent_evidencia_fotografica,ent_observacion,ent_fecha,ven_codigo,dom_documento,ent_estado) VALUES (?,?,?,?,?,?)',[b.ent_evidencia_fotografica,b.ent_observacion,b.ent_fecha,b.ven_codigo,b.dom_documento,estado]); res.status(201).json({ent_id:r.insertId,...b,ent_estado:estado});
}));
router.patch('/:id', admin, ruta(async(req,res)=>{const b=req.body||{};const estado=b.ent_estado;if(!['Completada','En proceso'].includes(estado))throw new ErrorHttp(400,'Estado inválido.');const [r]=await pool.query('UPDATE entrega SET ent_evidencia_fotografica=?,ent_observacion=?,ent_fecha=?,ven_codigo=?,dom_documento=?,ent_estado=? WHERE ent_id=?',[b.ent_evidencia_fotografica,b.ent_observacion,b.ent_fecha,b.ven_codigo,b.dom_documento,estado,req.params.id]);if(!r.affectedRows)throw new ErrorHttp(404,'Entrega no encontrada.');res.json({actualizado:true});}));
router.delete('/:id', admin, ruta(async(req,res)=>{const [r]=await pool.query('DELETE FROM entrega WHERE ent_id=?',[req.params.id]);if(!r.affectedRows)throw new ErrorHttp(404,'Entrega no encontrada.');res.json({eliminado:true});}));

router.post(
  '/evidencia',
  requiereSesion,
  upload.array('fotos', 3),
  ruta(async (req, res) => {
    const pedido = String(req.body?.pedido || '').trim();
    const receptor = String(req.body?.receptor || '').trim();
    const observaciones = String(req.body?.observaciones || '').trim();
    const archivos = req.files || [];

    if (!pedido) {
      throw new ErrorHttp(400, 'Ingresa el número de pedido.');
    }
    if (!archivos.length) {
      throw new ErrorHttp(400, 'Agrega al menos una foto como evidencia.');
    }

    const rutasGuardadas = archivos.map((f) => `/evidencias/${f.filename}`);

    res.status(201).json({
      mensaje: 'Evidencia registrada correctamente.',
      pedido,
      receptor,
      observaciones,
      fotos: rutasGuardadas,
    });
  })
);

export default router;