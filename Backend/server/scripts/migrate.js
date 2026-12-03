// Ajustes pequeños e idempotentes que se aplican al arrancar el servidor (se pueden repetir sin problema).
import { pool } from '../db.js';

const PASOS = [
  'ALTER TABLE comentarios ADD COLUMN IF NOT EXISTS cmt_asunto VARCHAR(80) NULL AFTER tco_id',
  'ALTER TABLE comentarios ADD COLUMN IF NOT EXISTS cmt_fecha_respuesta DATE NULL',
  'ALTER TABLE comentarios MODIFY id_empleado INT(11) NULL',
  'ALTER TABLE comentarios MODIFY cmt_respuesta_empleado VARCHAR(500) NULL',
  'ALTER TABLE comentarios MODIFY cmt_calificacion DECIMAL(10,2) NULL',
  "ALTER TABLE comentarios MODIFY cmt_estado ENUM('Respondido','Pendiente') NOT NULL DEFAULT 'Pendiente'",
  // Valores iniciales: solo si la tabla está vacía (así lo que el administrador elimine no reaparece al reiniciar)
  "INSERT INTO tipo_comentarios (tco_nombre) SELECT t.n FROM (SELECT 'Petición' AS n UNION ALL SELECT 'Queja' UNION ALL SELECT 'Reclamo' UNION ALL SELECT 'Sugerencia' UNION ALL SELECT 'Felicitacion' UNION ALL SELECT 'Pregunta') t WHERE NOT EXISTS (SELECT 1 FROM tipo_comentarios)",
  // Empresas de domicilios: se amplía la tabla para la pantalla "Gestión de empresas"
  'ALTER TABLE empresa_domiciliarios MODIFY edo_direccion VARCHAR(250) NOT NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_nit VARCHAR(30) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_telefono VARCHAR(20) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_correo VARCHAR(100) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_imagen MEDIUMTEXT NULL',
  "ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_estado ENUM('Activo','Inactivo') NOT NULL DEFAULT 'Activo'",
  // Productos: código visible (SKU), activo/inactivo e imagen en base64 (cabe en MEDIUMTEXT)
  'ALTER TABLE productos ADD COLUMN IF NOT EXISTS pro_sku VARCHAR(30) NULL',
  'ALTER TABLE productos ADD COLUMN IF NOT EXISTS pro_activo TINYINT(1) NOT NULL DEFAULT 1',
  'ALTER TABLE productos MODIFY pro_imagen MEDIUMTEXT NOT NULL',
  "UPDATE productos SET pro_sku = CONCAT('PRO-', LPAD(pro_codigo, 3, '0')) WHERE pro_sku IS NULL OR pro_sku = ''",
  'ALTER TABLE productos ADD UNIQUE INDEX IF NOT EXISTS uq_productos_sku (pro_sku)',
  "INSERT INTO categoria (cat_nombre) SELECT t.n FROM (SELECT 'Celulares' AS n UNION ALL SELECT 'Computadores' UNION ALL SELECT 'Tablets' UNION ALL SELECT 'Audio' UNION ALL SELECT 'Accesorios' UNION ALL SELECT 'Almacenamiento' UNION ALL SELECT 'Otros') t WHERE NOT EXISTS (SELECT 1 FROM categoria)",
  // Ventas: los pedidos de la tienda aún no tienen domiciliario asignado y llevan costo de envío
  'ALTER TABLE venta MODIFY dom_documento BIGINT(12) NULL',
  'ALTER TABLE venta ADD COLUMN IF NOT EXISTS ven_envio INT(10) NOT NULL DEFAULT 0',
  'ALTER TABLE venta MODIFY ven_con_cuanto_va_a_pagar INT(50) NOT NULL DEFAULT 0',
  'ALTER TABLE venta MODIFY ven_nombres_persona_que_recibe VARCHAR(100) NOT NULL',
  'ALTER TABLE venta MODIFY ven_apellidos_persona_que_recibe VARCHAR(100) NOT NULL DEFAULT \'\'',
  // Chat bot: la pantalla de administración guarda pasos sin cliente, sin botones y sin siguiente paso
  'ALTER TABLE chat_bot MODIFY id_cliente INT(11) NULL',
  "ALTER TABLE chat_bot MODIFY cbt_palabras_clave VARCHAR(255) NOT NULL DEFAULT ''",
  'ALTER TABLE chat_bot MODIFY cbt_respuesta_texto VARCHAR(500) NOT NULL',
  'ALTER TABLE chat_bot MODIFY cbt_botones_opciones VARCHAR(500) NULL',
  'ALTER TABLE chat_bot MODIFY cbt_id_siguiente_paso INT(11) NULL',
  'ALTER TABLE chat_bot MODIFY cbt_final INT(100) NOT NULL DEFAULT 0',
  'ALTER TABLE chat_bot MODIFY cbt_fallback INT(100) NOT NULL DEFAULT 0',
  // Productos que registra una empresa proveedora (panel del proveedor)
  'ALTER TABLE productos ADD COLUMN IF NOT EXISTS epr_id INT(10) NULL',
  'ALTER TABLE productos ADD FOREIGN KEY IF NOT EXISTS fk_productos_empresa_proveedor (epr_id) REFERENCES empresa_proveedor (epr_id) ON DELETE SET NULL ON UPDATE CASCADE',
  // Contraseñas cifradas (~170 caracteres): si la columna es más corta la base las corta en silencio y luego no se puede ingresar
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_password VARCHAR(255) NULL',
  'ALTER TABLE empresa_domiciliarios MODIFY edo_password VARCHAR(255) NULL',
  'ALTER TABLE empresa_proveedor ADD COLUMN IF NOT EXISTS epr_password VARCHAR(255) NULL',
  'ALTER TABLE empresa_proveedor MODIFY epr_password VARCHAR(255) NULL',
  'ALTER TABLE proveedores ADD COLUMN IF NOT EXISTS prv_password VARCHAR(255) NULL',
  'ALTER TABLE proveedores MODIFY prv_password VARCHAR(255) NULL',
  'ALTER TABLE domiciliario MODIFY `contraseña` VARCHAR(255) NOT NULL',
  // Compras: el pedido se hace a una EMPRESA proveedora y ella lo asigna a uno de sus proveedores registrados
  'ALTER TABLE compra ADD COLUMN IF NOT EXISTS epr_id INT(10) NULL AFTER prv_documento',
  'UPDATE compra c JOIN proveedores p ON p.prv_documento = c.prv_documento SET c.epr_id = p.epr_id WHERE c.epr_id IS NULL',
  'ALTER TABLE compra MODIFY prv_documento BIGINT(12) NULL',
  'ALTER TABLE compra ADD FOREIGN KEY IF NOT EXISTS fk_compra_empresa (epr_id) REFERENCES empresa_proveedor (epr_id) ON UPDATE CASCADE',
  `CREATE OR REPLACE VIEW vw_historial_compras AS
    SELECT c.com_codigo, c.com_fecha, c.com_precio_total, c.com_estado,
           ep.epr_nombre AS empresa_proveedor,
           IFNULL(CONCAT(pr.prv_nombre, ' ', pr.prv_apellido), 'Sin asignar') AS proveedor_encargado,
           pr.prv_correo AS prv_correo
    FROM compra c
    LEFT JOIN proveedores pr ON pr.prv_documento = c.prv_documento
    JOIN empresa_proveedor ep ON ep.epr_id = COALESCE(c.epr_id, pr.epr_id)`,
  // Recuperación de contraseña: se guarda solo el HASH del token (si alguien lee la base no puede usarlo)
  `CREATE TABLE IF NOT EXISTS recuperacion_clave (
    rec_id INT(11) NOT NULL AUTO_INCREMENT,
    rec_tipo ENUM('usuario','domiciliario','empresa_domiciliaria','empresa_proveedora') NOT NULL,
    rec_ref VARCHAR(30) NOT NULL,
    rec_token_hash CHAR(64) NOT NULL,
    rec_expira DATETIME NOT NULL,
    rec_usado TINYINT(1) NOT NULL DEFAULT 0,
    rec_creado DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    PRIMARY KEY (rec_id),
    UNIQUE KEY uq_rec_token (rec_token_hash),
    KEY idx_rec_cuenta (rec_tipo, rec_ref)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_general_ci`,
];

export async function migrar() {
  for (const sql of PASOS) {
    try {
      await pool.query(sql);
    } catch (error) {
      console.warn(`[migración] omitido: ${sql.slice(0, 60)}… (${error.code || error.message})`);
    }
  }
}
