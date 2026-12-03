import { Router } from 'express';
import { pool, transaccion } from '../db.js';
import { requiereRol } from '../middleware/auth.js';
import { ruta, ErrorHttp, sinTildes } from '../utils/util.js';
import { asegurarEmpleado } from '../utils/usuarios-comun.js';

const router = Router();

const SQL_COMENTARIOS = `
  SELECT cm.cmt_id, cm.id_cliente, cm.tco_id, tc.tco_nombre, cm.cmt_asunto, cm.cmt_comentario, cm.cmt_fecha,
         cm.id_empleado, cm.cmt_respuesta_empleado, cm.cmt_fecha_respuesta, cm.cmt_calificacion, cm.cmt_estado,
         p.nombres, p.apellidos, p.correo, p.numero_documento,
         pe.nombres AS emp_nombres, pe.apellidos AS emp_apellidos
  FROM comentarios cm
  JOIN cliente c ON c.id_cliente = cm.id_cliente
  JOIN persona p ON p.id_persona = c.id_persona
  JOIN tipo_comentarios tc ON tc.tco_id = cm.tco_id
  LEFT JOIN empleado e ON e.id_empleado = cm.id_empleado
  LEFT JOIN persona pe ON pe.id_persona = e.id_persona`;

const fechaCorta = (iso) => {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  return m ? `${m[3]}/${m[2]}/${m[1]}` : String(iso || '');
};

// Misma forma que tenían los comentarios del JSON (nombre, tipo, mensaje, respuesta...).
// El correo y el documento solo se envían al personal y al dueño del comentario.
function forma(f, sesion) {
  const staff = sesion && ['Administrador', 'Empleado'].includes(sesion.rol);
  const mio = sesion && sesion.idCliente && sesion.idCliente === f.id_cliente;
  const base = {
    id: f.cmt_id,
    nombre: `${f.nombres} ${f.apellidos}`.trim(),
    tipo: sinTildes(f.tco_nombre),
    tipoNombre: f.tco_nombre,
    asunto: f.cmt_asunto || f.tco_nombre,
    mensaje: f.cmt_comentario,
    calificacion: f.cmt_calificacion == null ? 0 : Number(f.cmt_calificacion),
    fecha: fechaCorta(f.cmt_fecha),
    fechaISO: f.cmt_fecha,
    estado: f.cmt_estado,
    respuesta: f.cmt_respuesta_empleado || '',
    fechaRespuesta: f.cmt_fecha_respuesta ? fechaCorta(f.cmt_fecha_respuesta) : '',
    respondidoPor: f.emp_nombres ? `${f.emp_nombres} ${f.emp_apellidos}`.trim() : '',
  };
  if (staff || mio) {
    base.email = f.correo;
    base.correo = f.correo;
    base.documento = f.numero_documento;
  }
  return base;
}

// LISTAR (público: se muestran en el inicio de la tienda)
router.get('/comentarios', ruta(async (req, res) => {
  const [filas] = await pool.query(`${SQL_COMENTARIOS} ORDER BY cm.cmt_id ASC`);
  res.json(filas.map((f) => forma(f, req.sesion)));
}));

// CREAR (solo clientes con sesión iniciada)
router.post('/comentarios', requiereRol('Cliente'), ruta(async (req, res) => {
  const b = req.body || {};
  const mensaje = String(b.mensaje || '').trim();
  if (!mensaje) throw new ErrorHttp(400, 'Escribe tu mensaje antes de enviarlo.');
  if (mensaje.length > 500) throw new ErrorHttp(400, 'El mensaje no puede pasar de 500 caracteres.');
  const asunto = String(b.asunto || '').trim().slice(0, 80) || null;
  const calificacion = b.calificacion === undefined || b.calificacion === '' ? null : Number(b.calificacion);
  if (calificacion !== null && !(calificacion >= 1 && calificacion <= 5)) throw new ErrorHttp(400, 'La calificación debe estar entre 1 y 5.');
  if (!req.sesion.idCliente) throw new ErrorHttp(403, 'Tu cuenta no está registrada como cliente.');

  const [tipos] = await pool.query('SELECT tco_id, tco_nombre FROM tipo_comentarios');
  const buscado = sinTildes(b.tipo || 'sugerencia');
  const tipo = b.tipoId !== undefined && b.tipoId !== ''
    ? tipos.find((t) => t.tco_id === Number(b.tipoId))
    : tipos.find((t) => sinTildes(t.tco_nombre) === buscado);
  if (!tipo) throw new ErrorHttp(400, 'El tipo de comentario no es válido.');

  const [r] = await pool.query(
    `INSERT INTO comentarios (id_cliente, tco_id, cmt_asunto, cmt_comentario, cmt_fecha, id_empleado, cmt_respuesta_empleado, cmt_calificacion, cmt_estado)
     VALUES (?, ?, ?, ?, CURDATE(), NULL, NULL, ?, 'Pendiente')`,
    [req.sesion.idCliente, tipo.tco_id, asunto, mensaje, calificacion],
  );
  const [[creado]] = await pool.query(`${SQL_COMENTARIOS} WHERE cm.cmt_id = ?`, [r.insertId]);
  res.status(201).json(forma(creado, req.sesion));
}));

// RESPONDER (empleado o administrador). Si ya tenía respuesta, la reemplaza.
router.patch('/comentarios/:id/responder', requiereRol('Administrador', 'Empleado'), ruta(async (req, res) => {
  const id = Number(req.params.id);
  const respuesta = String(req.body?.respuesta || '').trim();
  if (!respuesta) throw new ErrorHttp(400, 'Escribe la respuesta antes de enviarla.');
  if (respuesta.length > 500) throw new ErrorHttp(400, 'La respuesta no puede pasar de 500 caracteres.');

  await transaccion(async (conn) => {
    const [[comentario]] = await conn.query('SELECT cmt_id FROM comentarios WHERE cmt_id = ?', [id]);
    if (!comentario) throw new ErrorHttp(404, 'El comentario no existe.');

    let idEmpleado = req.sesion.idEmpleado;
    if (!idEmpleado) {
      const [[u]] = await conn.query('SELECT id_persona FROM usuario WHERE id_usuario = ?', [req.sesion.id]);
      idEmpleado = await asegurarEmpleado(conn, u.id_persona, req.sesion.rol);
    }
    await conn.query(
      "UPDATE comentarios SET cmt_respuesta_empleado = ?, id_empleado = ?, cmt_estado = 'Respondido', cmt_fecha_respuesta = CURDATE() WHERE cmt_id = ?",
      [respuesta, idEmpleado, id],
    );
  });

  const [[final]] = await pool.query(`${SQL_COMENTARIOS} WHERE cm.cmt_id = ?`, [id]);
  res.json(forma(final, req.sesion));
}));

export default router;
