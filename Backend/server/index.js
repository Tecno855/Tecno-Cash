import express from 'express';
import cors from 'cors';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { config } from './config.js';
import { pool } from './db.js';
import { migrar } from './scripts/migrate.js';
import { sesionOpcional, CLAVE_PENDIENTE } from './middleware/auth.js';
import { manejadorErrores } from './utils/util.js';
import authRutas from './routes/auth.js';
import entregasRoutes from './routes/entregas.js';
import usuariosRutas from './routes/usuarios.js';
import comentariosRutas from './routes/comentarios.js';
import proveedoresRutas from './routes/proveedores.js';
import empresasRutas from './routes/empresas.js';
import empresasDomiciliariasRutas from './routes/empresas-domiciliarias.js';
import productosRutas from './routes/productos.js';
import ventasRutas from './routes/ventas.js';
import comprasRutas from './routes/compras.js';
import crudGenerico from './routes/crud-generico.js';
import tiposComentarioRutas from './routes/tipos-comentario.js';
import proveedorProductosRutas from './routes/proveedor-productos.js';
import chatbotPublicoRutas from './routes/chatbot-publico.js';
import proveedorPedidosRutas from './routes/proveedor-pedidos.js';
import inventarioRutas from './routes/inventario.js';
import recuperacionRutas from './routes/recuperacion.js';


const __dirname = path.dirname(fileURLToPath(import.meta.url));
const carpetaEvidencias = path.resolve(__dirname, '../public/evidencias');

const app = express();
app.use(cors());
app.use(express.json({ limit: '10mb' }));
app.use(sesionOpcional);

// Sirve las imágenes de evidencia guardadas en public/evidencias
app.use('/evidencias', express.static(carpetaEvidencias));

app.get('/api/salud', (_req, res) => res.json({ ok: true }));
app.use('/api/auth', authRutas);
app.use('/api/auth', recuperacionRutas);
app.use('/api/entregas', entregasRoutes);
app.use('/api', usuariosRutas);
app.use('/api', comentariosRutas);
app.use('/api', proveedoresRutas); 
app.use('/api', empresasRutas);
app.use('/api', empresasDomiciliariasRutas);
app.use('/api', productosRutas);
app.use('/api', ventasRutas);
app.use('/api', comprasRutas);
app.use('/api', tiposComentarioRutas);
app.use('/api', proveedorProductosRutas);
app.use('/api', proveedorPedidosRutas);
app.use('/api', chatbotPublicoRutas);
app.use('/api', inventarioRutas);
app.use('/api', crudGenerico);
app.use('/api', (_req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));
app.use(manejadorErrores);

try {
  await pool.query('SELECT 1');
} catch (error) {
  console.error(`\nNo se pudo conectar a MySQL (${config.db.host}:${config.db.port}, base "${config.db.database}").`);
  console.error('Revisa que MySQL esté encendido en XAMPP y que la base exista. Detalle:', error.code || error.message, '\n');
  process.exit(1);
}

await migrar();

const [[{ pendientes }]] = await pool.query('SELECT COUNT(*) AS pendientes FROM usuario WHERE password_hash = ?', [CLAVE_PENDIENTE]);
if (pendientes > 0) {
  console.warn(`Hay ${pendientes} usuario(s) sin contraseña. Ejecuta: npm run reset-passwords`);
}

app.listen(config.puerto, () => {
  console.log(`API de TecnoCash lista en http://localhost:${config.puerto}  (base: ${config.db.database})`);
});