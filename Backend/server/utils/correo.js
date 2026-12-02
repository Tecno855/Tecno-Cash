// Envío de correos. Con SMTP configurado (.env) manda el correo de verdad; sin él, imprime el mensaje en la consola
// del servidor para poder probar en local sin servicios externos.
import nodemailer from 'nodemailer';
import { config } from '../config.js';

let transporte = null;
const hayCorreo = () => Boolean(config.correo.host);

function obtenerTransporte() {
  if (!transporte) {
    const { host, port, seguro, usuario, clave } = config.correo;
    transporte = nodemailer.createTransport({
      host,
      port,
      secure: seguro,
      ...(usuario ? { auth: { user: usuario, pass: clave } } : {}),
    });
  }
  return transporte;
}

export const escaparHtml = (t) =>
  String(t ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Devuelve { enviado: true } o { enviado: false, simulado: true } cuando no hay SMTP
export async function enviarCorreo({ para, asunto, texto, html }) {
  if (!hayCorreo()) {
    console.log(`\n[correo simulado] (sin SMTP_HOST en .env, no se envía nada)\n  Para:   ${para}\n  Asunto: ${asunto}\n${texto.split('\n').map((l) => '  | ' + l).join('\n')}\n`);
    return { enviado: false, simulado: true };
  }
  await obtenerTransporte().sendMail({ from: config.correo.remitente, to: para, subject: asunto, text: texto, html });
  return { enviado: true };
}

// Plantilla sencilla y compatible con cualquier cliente de correo
export function plantilla({ titulo, saludo, parrafos, boton, enlace, pie }) {
  const ps = parrafos.map((p) => `<p style="margin:0 0 14px;color:#2b2f3a;font-size:15px;line-height:1.5">${escaparHtml(p)}</p>`).join('');
  const bot = boton && enlace
    ? `<p style="margin:22px 0"><a href="${escaparHtml(enlace)}" style="background:#4c8dff;color:#fff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:600;display:inline-block">${escaparHtml(boton)}</a></p>
       <p style="margin:0 0 14px;color:#6b7280;font-size:13px">Si el botón no funciona, copia y pega este enlace en tu navegador:<br><span style="word-break:break-all">${escaparHtml(enlace)}</span></p>`
    : '';
  const html = `<div style="font-family:Arial,Helvetica,sans-serif;background:#f4f6fb;padding:24px">
  <div style="max-width:520px;margin:auto;background:#fff;border-radius:12px;padding:28px">
    <h2 style="margin:0 0 18px;color:#111827">${escaparHtml(titulo)}</h2>
    <p style="margin:0 0 14px;color:#2b2f3a;font-size:15px">${escaparHtml(saludo)}</p>
    ${ps}${bot}
    <p style="margin:18px 0 0;color:#9ca3af;font-size:12px">${escaparHtml(pie || 'Tecno Cash')}</p>
  </div></div>`;
  const texto = [saludo, '', ...parrafos, ...(enlace ? ['', `${boton || 'Abrir enlace'}: ${enlace}`] : []), '', pie || 'Tecno Cash'].join('\n');
  return { html, texto };
}
