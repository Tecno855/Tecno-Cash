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
