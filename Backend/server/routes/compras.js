import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp } from '../utils/util.js';

const router = Router();
const admin = requiereRol('Administrador');
const SQL = `SELECT c.com_codigo, c.prv_documento, c.com_fecha, c.com_precio_total, c.com_estado,
 p.prv_nombre, p.prv_apellido, d.dco_id, d.dco_cantidad, d.pro_codigo, d.dco_precio, d.dco_subtotal, d.dco_estado,
 pr.pro_nombre, pr.pro_sku FROM compra c JOIN proveedores p ON p.prv_documento=c.prv_documento
 LEFT JOIN detalle_compra d ON d.com_codigo=c.com_codigo LEFT JOIN productos pr ON pr.pro_codigo=d.pro_codigo`;
router.get('/compras', admin, ruta(async (_req,res)=>{
 const [rows]=await pool.query(`${SQL} ORDER BY c.com_fecha DESC,c.com_codigo DESC`);
 const map=new Map(); for(const r of rows){ if(!map.has(r.com_codigo)) map.set(r.com_codigo,{com_codigo:r.com_codigo,prv_documento:r.prv_documento,proveedor:`${r.prv_nombre} ${r.prv_apellido}`,com_fecha:r.com_fecha,com_precio_total:r.com_precio_total,com_estado:r.com_estado,detalles:[]});
 if(r.dco_id) map.get(r.com_codigo).detalles.push({dco_id:r.dco_id,dco_cantidad:r.dco_cantidad,pro_codigo:r.pro_codigo,producto:r.pro_nombre,sku:r.pro_sku,dco_precio:r.dco_precio,dco_subtotal:r.dco_subtotal,dco_estado:r.dco_estado}); }
 res.json([...map.values()]);
}));
router.post('/compras',admin,ruta(async(req,res)=>{
 const b=req.body||{}; const proveedor=String(b.prv_documento||''); const fecha=b.com_fecha; const estado=b.com_estado||'En proceso'; const detalles=Array.isArray(b.detalles)?b.detalles:[];
 if(!proveedor||!fecha||!detalles.length) throw new ErrorHttp(400,'Selecciona proveedor, fecha y al menos un producto.');
 if(!['Completada','Cancelada','En proceso'].includes(estado)) throw new ErrorHttp(400,'Estado de compra inválido.');
 const id=await transaccion(async conn=>{ const [[p]]=await conn.query('SELECT prv_documento FROM proveedores WHERE prv_documento=?',[proveedor]); if(!p) throw new ErrorHttp(400,'Proveedor no válido.');
 let total=0; const items=[]; for(const x of detalles){const cantidad=Number(x.dco_cantidad),precio=Number(x.dco_precio),producto=Number(x.pro_codigo); if(!Number.isInteger(cantidad)||cantidad<1||!Number.isFinite(precio)||precio<=0) throw new ErrorHttp(400,'Cantidad o precio inválido.'); const [[pr]]=await conn.query('SELECT pro_codigo FROM productos WHERE pro_codigo=?',[producto]); if(!pr) throw new ErrorHttp(400,'Producto no válido.'); const subtotal=cantidad*precio; total+=subtotal; items.push({producto,cantidad,precio,subtotal});}
 const [c]=await conn.query('INSERT INTO compra (prv_documento,com_fecha,com_precio_total,com_estado) VALUES (?,?,?,?)',[proveedor,fecha,Math.round(total),estado]); for(const x of items) await conn.query('INSERT INTO detalle_compra (dco_cantidad,pro_codigo,com_codigo,dco_precio,dco_subtotal,dco_estado) VALUES (?,?,?,?,?,?)',[x.cantidad,x.producto,c.insertId,x.precio,x.subtotal,estado]); return c.insertId; });
 const [[compra]]=await pool.query('SELECT * FROM compra WHERE com_codigo=?',[id]); res.status(201).json(compra);
}));
router.patch('/compras/:id/estado',admin,ruta(async(req,res)=>{const estado=req.body?.com_estado;if(!['Completada','Cancelada','En proceso'].includes(estado)) throw new ErrorHttp(400,'Estado inválido.'); await transaccion(async conn=>{const [r]=await conn.query('UPDATE compra SET com_estado=? WHERE com_codigo=?',[estado,req.params.id]);if(!r.affectedRows)throw new ErrorHttp(404,'Compra no encontrada.');await conn.query('UPDATE detalle_compra SET dco_estado=? WHERE com_codigo=?',[estado,req.params.id]);});res.json({actualizado:true});}));
router.delete('/compras/:id',admin,ruta(async(req,res)=>{await transaccion(async conn=>{const [r]=await conn.query('DELETE FROM detalle_compra WHERE com_codigo=?',[req.params.id]);const [c]=await conn.query('DELETE FROM compra WHERE com_codigo=?',[req.params.id]);if(!c.affectedRows)throw new ErrorHttp(404,'Compra no encontrada.');});res.json({eliminado:true});}));
router.patch('/detalle-compras/:id',admin,ruta(async(req,res)=>{const b=req.body||{};const cantidad=Number(b.dco_cantidad),precio=Number(b.dco_precio),estado=b.dco_estado;if(!Number.isInteger(cantidad)||cantidad<1||!Number.isFinite(precio)||precio<=0)throw new ErrorHttp(400,'Cantidad o precio inválido.');if(!['Completada','Cancelada','En proceso'].includes(estado))throw new ErrorHttp(400,'Estado inválido.');await transaccion(async conn=>{const [r]=await conn.query('UPDATE detalle_compra SET dco_cantidad=?,dco_precio=?,dco_subtotal=?,dco_estado=? WHERE dco_id=?',[cantidad,precio,cantidad*precio,estado,req.params.id]);if(!r.affectedRows)throw new ErrorHttp(404,'Detalle no encontrado.');await conn.query('UPDATE compra c SET c.com_precio_total=(SELECT COALESCE(SUM(d.dco_subtotal),0) FROM detalle_compra d WHERE d.com_codigo=c.com_codigo) WHERE c.com_codigo=(SELECT com_codigo FROM detalle_compra WHERE dco_id=?)',[req.params.id]);});res.json({actualizado:true});}));
router.delete('/detalle-compras/:id',admin,ruta(async(req,res)=>{await transaccion(async conn=>{const [[d]]=await conn.query('SELECT com_codigo FROM detalle_compra WHERE dco_id=?',[req.params.id]);if(!d)throw new ErrorHttp(404,'Detalle no encontrado.');await conn.query('DELETE FROM detalle_compra WHERE dco_id=?',[req.params.id]);await conn.query('UPDATE compra SET com_precio_total=(SELECT COALESCE(SUM(dco_subtotal),0) FROM detalle_compra WHERE com_codigo=?) WHERE com_codigo=?',[d.com_codigo,d.com_codigo]);});res.json({eliminado:true});}));
export default router;
