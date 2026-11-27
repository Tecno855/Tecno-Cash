// Ajustes pequeños e idempotentes que se aplican al arrancar el servidor (se pueden repetir sin problema).
import { pool } from '../db.js';

const PASOS = [
  'ALTER TABLE comentarios ADD COLUMN IF NOT EXISTS cmt_asunto VARCHAR(80) NULL AFTER tco_id',
  'ALTER TABLE comentarios ADD COLUMN IF NOT EXISTS cmt_fecha_respuesta DATE NULL',
  'ALTER TABLE comentarios MODIFY id_empleado INT(11) NULL',
  'ALTER TABLE comentarios MODIFY cmt_respuesta_empleado VARCHAR(500) NULL',
  'ALTER TABLE comentarios MODIFY cmt_calificacion DECIMAL(10,2) NULL',
  "ALTER TABLE comentarios MODIFY cmt_estado ENUM('Respondido','Pendiente') NOT NULL DEFAULT 'Pendiente'",
  "INSERT IGNORE INTO tipo_comentarios (tco_nombre) VALUES ('Petición'), ('Queja'), ('Reclamo'), ('Sugerencia'), ('Felicitacion'), ('Pregunta')",
  // Empresas de domicilios: se amplía la tabla para la pantalla "Gestión de empresas"
  'ALTER TABLE empresa_domiciliarios MODIFY edo_direccion VARCHAR(250) NOT NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_nit VARCHAR(30) NULL',
  "ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_tipo_vehiculo VARCHAR(20) NOT NULL DEFAULT 'Moto'",
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_contacto VARCHAR(100) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_telefono VARCHAR(20) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_correo VARCHAR(100) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_tarifa DECIMAL(12,2) NOT NULL DEFAULT 0',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_tiempo_entrega INT(10) NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_descripcion TEXT NULL',
  'ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_imagen MEDIUMTEXT NULL',
  "ALTER TABLE empresa_domiciliarios ADD COLUMN IF NOT EXISTS edo_estado ENUM('Activo','Inactivo') NOT NULL DEFAULT 'Activo'",
  // Productos: código visible (SKU), activo/inactivo e imagen en base64 (cabe en MEDIUMTEXT)
  'ALTER TABLE productos ADD COLUMN IF NOT EXISTS pro_sku VARCHAR(30) NULL',
  'ALTER TABLE productos ADD COLUMN IF NOT EXISTS pro_activo TINYINT(1) NOT NULL DEFAULT 1',
  'ALTER TABLE productos MODIFY pro_imagen MEDIUMTEXT NOT NULL',
  "UPDATE productos SET pro_sku = CONCAT('PRO-', LPAD(pro_codigo, 3, '0')) WHERE pro_sku IS NULL OR pro_sku = ''",
  'ALTER TABLE productos ADD UNIQUE INDEX IF NOT EXISTS uq_productos_sku (pro_sku)',
  "INSERT IGNORE INTO categoria (cat_nombre) VALUES ('Celulares'), ('Computadores'), ('Tablets'), ('Audio'), ('Accesorios'), ('Almacenamiento'), ('Otros')",
  // Ventas: los pedidos de la tienda aún no tienen domiciliario asignado y llevan costo de envío
  'ALTER TABLE venta MODIFY dom_documento BIGINT(12) NULL',
  'ALTER TABLE venta ADD COLUMN IF NOT EXISTS ven_envio INT(10) NOT NULL DEFAULT 0',
  'ALTER TABLE venta MODIFY ven_con_cuanto_va_a_pagar INT(50) NOT NULL DEFAULT 0',
  'ALTER TABLE venta MODIFY ven_nombres_persona_que_recibe VARCHAR(100) NOT NULL',
  'ALTER TABLE venta MODIFY ven_apellidos_persona_que_recibe VARCHAR(100) NOT NULL DEFAULT \'\'',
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
