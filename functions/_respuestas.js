// Responder al cliente desde Telegram (no crea ninguna ruta)
// Yeray, 19-12-2026: «poner en hanaki salou y hokusai lo de responder en telegram».
// En el grupo, alguien del equipo RESPONDE (deslizar / «Responder») al aviso de una reserva o de un pedido
// y lo que escribe le llega al cliente por email. El bot contesta en el hilo si se envió o no.
// El aviso se reconoce por tg_chat + tg_msg, que ya se guardan al crear la reserva o el pedido.
import { esc, mail, plantillaMail, fechaLarga, personasTxt, telefonoTxt } from './_lib.js';

const buscar = (env, tabla, chat, msg) => env.DB.prepare(`SELECT * FROM ${tabla} WHERE tg_chat=? AND tg_msg=?`).bind(String(chat), msg).first();

// Devuelve el texto para contestar en el hilo, o null si el mensaje no responde a un aviso (sigue como siempre).
export async function respuestaCliente(env, m, quien) {
  const orig = m.reply_to_message;
  const botId = String(env.TELEGRAM_BOT_TOKEN || '').trim().split(':')[0];
  if (!orig || String(orig.from?.id) !== botId) return null;
  const texto = String(m.text || '').trim();
  if (texto.startsWith('/')) return null;
  let tipo = 'reserva', x = await buscar(env, 'reservas', m.chat.id, orig.message_id);
  if (!x) { tipo = 'pedido'; x = await buscar(env, 'pedidos', m.chat.id, orig.message_id); }
  if (!x) return null;
  if (!texto) return '⚠️ Solo se puede contestar con texto.';
  const nombre = esc(x.nombre), tel = esc(telefonoTxt(x.telefono));
  if (!x.email) return `📵 ${nombre} no dejó email. Llama al ${tel}.`;

  const local = env.TELEFONO || '622 01 59 96';
  const dia = tipo === 'reserva' ? fechaLarga(x.fecha).toLowerCase().replace(',', '') : '';
  const sobre = tipo === 'reserva' ? `tu reserva del ${dia} a las ${x.hora} (${personasTxt(x)})` : `tu pedido #${x.id}`;
  const asunto = tipo === 'reserva' ? `Te respondemos · reserva del ${dia}, ${x.hora} · HOKUSAI` : `Te respondemos · pedido #${x.id} · HOKUSAI`;
  const cuerpo = `<p style="margin:0 0 14px;font-size:16px">Hola ${nombre}, sobre ${esc(sobre)}:</p>` +
    (x.comentarios ? `<p style="margin:0 0 4px;font-size:13px">Tu comentario:</p><p style="margin:0 0 16px;padding:8px 12px;border-left:4px solid #D7263D;font-size:14px;font-style:italic">${esc(x.comentarios)}</p>` : '') +
    `<p style="margin:0;padding:14px 16px;background:#FFE600;border:3px solid #141414;border-radius:6px;font-size:17px;line-height:1.5;white-space:pre-line">${esc(texto.slice(0, 2000))}</p>` +
    `<p style="margin:16px 0 0;font-size:14px">¿Algo más? Llámanos al ${local}.</p>`;
  let ok = false;
  try { ok = await mail(env, x.email, asunto, plantillaMail('Te respondemos', cuerpo), `hokusai-tg-${m.chat.id}-${m.message_id}`); }
  catch (e) { console.log('respuesta email', e && e.message); }
  console.log('respuesta telegram', tipo, x.id, quien, ok ? 'enviada' : 'fallo'); // sin datos del cliente
  return ok ? `✉️ Respuesta enviada a ${nombre} por email.` : `⚠️ No se pudo enviar el email a ${nombre}. Llama al ${tel}.`;
}
