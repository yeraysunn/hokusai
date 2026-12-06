// POST /api/recordatorios/tick  (cabecera x-key = RECORDATORIOS_KEY)
// Lo llama cada 5 minutos el Worker «hokusai-cron» (carpeta /cron). Avisa por Telegram al chat de la oficina
// de TODOS los locales (Hokusai, M7 Tarragona, M7 Salou…) (TELEGRAM_OFICINA_CHAT_ID; si no está, no manda nada: nunca al grupo de reservas) de las publicaciones de redes que toca subir:
//   · a las 10:00 (hora de Madrid) un resumen de lo que hay que publicar hoy
//   · a la hora de cada publicación, su aviso con el archivo y el texto listo para copiar
// Las publicaciones están en la tabla «publicaciones» (se cargan con publicaciones/sync.mjs).
import { json, tg } from '../../_lib.js';

const HORA_RESUMEN = '10:00';
const RETRASO_MAX_MIN = 180;   // si el aviso se retrasa más de 3 h (p. ej. el cron estuvo parado), ya no se manda

const esc = s => String(s ?? '').replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c]));
// 'YYYY-MM-DD HH:MM' en hora de Madrid
function madrid(d) {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' })
    .formatToParts(d).map(x => [x.type, x.value]));
  return `${p.year}-${p.month}-${p.day} ${p.hour}:${p.minute}`;
}
const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
const diaNombre = ymd => { const [y, m, d] = ymd.split('-').map(Number); return DIAS[new Date(Date.UTC(y, m - 1, d)).getUTCDay()] + ' ' + d + '/' + m; };
const ICONO = { post: '🖼', story: '⏱', reel: '🎬', carrusel: '🗂', tiktok: '🎵' };
const ICO = t => ICONO[String(t || '').toLowerCase()] || '📣';
const linea = p => `${ICO(p.tipo)} <b>${esc(p.cuando.slice(11))}</b> · <b>${esc(p.local || 'Hokusai')}</b> · ${esc(p.tipo)} ${esc(p.red)} — ${esc(p.titulo)}`;

export async function onRequestPost({ request, env }) {
  if (!env.RECORDATORIOS_KEY || request.headers.get('x-key') !== env.RECORDATORIOS_KEY) return json({ ok: false }, 403);
  // SOLO al chat de la oficina: nunca al grupo de reservas de Hokusai (lo ve el cliente)
  const chat = String(env.TELEGRAM_OFICINA_CHAT_ID || '').trim();
  if (!chat || chat === String(env.TELEGRAM_CHAT_ID || '').trim()) return json({ ok: true, nada: 'sin chat de oficina' });
  const ahora = madrid(new Date()), hoy = ahora.slice(0, 10);
  const limite = madrid(new Date(Date.now() - RETRASO_MAX_MIN * 60e3));
  const hecho = [];

  // 1 · Resumen diario
  if (ahora.slice(11) >= HORA_RESUMEN) {
    const ya = await env.DB.prepare("SELECT 1 FROM recordatorios_log WHERE clave=?").bind('resumen:' + hoy).first();
    if (!ya) {
      const { results } = await env.DB.prepare("SELECT * FROM publicaciones WHERE substr(cuando,1,10)=? AND estado!='cancelada' ORDER BY cuando, local").bind(hoy).all();
      if (results.length) {
        await tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true,
          text: `📅 <b>Hoy ${esc(diaNombre(hoy))} toca publicar (${results.length})</b>\n\n` + results.map(linea).join('\n') + '\n\nOs aviso a cada hora con el archivo y el texto.' });
      }
      await env.DB.prepare("INSERT OR IGNORE INTO recordatorios_log (clave) VALUES (?)").bind('resumen:' + hoy).run();
      hecho.push('resumen');
    }
  }

  // 2 · Avisos a la hora de cada publicación
  const { results: toca } = await env.DB.prepare("SELECT * FROM publicaciones WHERE avisado=0 AND estado!='cancelada' AND cuando<=? AND cuando>=? ORDER BY cuando LIMIT 10").bind(ahora, limite).all();
  for (const p of toca) {
    const txt = `📣 <b>¡Toca publicar en ${esc(p.local || 'Hokusai')}!</b> · ${esc(p.cuando.slice(11))}\n${ICO(p.tipo)} ${esc(p.tipo)} ${esc(p.red)} — ${esc(p.titulo)}\n` +
      (p.archivo ? `\n📁 <code>${esc(p.archivo)}</code>\n` : '') +
      (p.nota ? `\n📝 ${esc(p.nota)}\n` : '') +
      (p.pie ? `\n<b>Texto (toca para copiar):</b>\n<code>${esc(p.pie)}</code>` : '');
    const r = await tg(env, 'sendMessage', { chat_id: chat, parse_mode: 'HTML', disable_web_page_preview: true, text: txt });
    if (r && r.ok) { await env.DB.prepare('UPDATE publicaciones SET avisado=1 WHERE id=?').bind(p.id).run(); hecho.push(p.id); }
  }
  return json({ ok: true, ahora, hecho });
}
