// Cola de la impresora de tickets. La consulta el programa del TPV (impresora/hokusai-impresora.ps1),
// que manda cada ticket tal cual a la Xprinter. Se protege con la clave IMPRESORA_KEY.
//
// GET  /api/impresora/cola            (cabecera x-impresora-key) → tickets pendientes en ESC/POS (base64)
//      ?ancho=48|42|32  columnas del papel (48 = 80 mm · 32 = 58 mm)   ?prueba=1  ticket de prueba
// POST /api/impresora/cola {id}       (cabecera x-impresora-key) → ese ticket ya ha salido
import { json, body, ahoraMadrid, sumarDias } from '../../_lib.js';
import { ticketEscpos, base64 } from '../../_pedidos.js';

function autorizado(request, env) {
  const clave = String(env.IMPRESORA_KEY || '').trim();
  const dada = String(request.headers.get('x-impresora-key') || new URL(request.url).searchParams.get('key') || '').trim();
  if (clave.length < 12 || dada.length !== clave.length) return false;
  let x = 0; for (let i = 0; i < clave.length; i++) x |= clave.charCodeAt(i) ^ dada.charCodeAt(i);
  return x === 0;
}
const no = env => json({ ok: false, error: env.IMPRESORA_KEY ? 'Clave de impresora incorrecta.' : 'Falta configurar IMPRESORA_KEY en Cloudflare.' }, env.IMPRESORA_KEY ? 403 : 503);

const PRUEBA = {
  id: 0, tipo: 'domicilio', estado: 'pendiente', hora: null, hora_lista: null, nombre: 'Prueba de impresora', telefono: '600000000',
  direccion: 'Carrer del Carrilet 9', notas_dir: '1º 2ª', pago: 'efectivo', cambio: 5000, comentarios: 'Si lees esto con la ñ y los acentos bien (á é í ó ú), la impresora está lista.',
  items: JSON.stringify([{ num: '161', nombre: 'Uramaki salmón y aguacate', precio: 450, uds: 2 }, { num: '21', nombre: 'Ramen de pollo', precio: 600, uds: 1 }, { num: '', nombre: 'Mochi té verde', precio: 550, uds: 1 }]),
  subtotal: 2050, envio: 250, total: 2300, creado: new Date().toISOString().slice(0, 19).replace('T', ' ')
};

export async function onRequestGet({ request, env }) {
  if (!autorizado(request, env)) return no(env);
  const q = new URL(request.url).searchParams;
  const ancho = [32, 42, 48].includes(parseInt(q.get('ancho'))) ? parseInt(q.get('ancho')) : 48;
  if (q.get('prueba') === '1') return json({ ok: true, espera: 5, tickets: [{ id: 0, escpos: base64(ticketEscpos({ ...PRUEBA, creado: new Date().toISOString().slice(0, 19).replace('T', ' ') }, ancho)) }] });

  const now = ahoraMadrid();
  const [cola] = await env.DB.batch([
    // Solo de hoy y de ayer: si el TPV estuvo apagado días no escupe pedidos viejos
    env.DB.prepare('SELECT * FROM pedidos WHERE impreso IS NULL AND fecha>=? ORDER BY id LIMIT 10').bind(sumarDias(now.fecha, -1)),
    // Latido para el panel («impresora conectada»). Como mucho una escritura cada 30 s.
    env.DB.prepare(`INSERT INTO ajustes (clave,valor) VALUES ('impresora_visto',datetime('now')) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor WHERE ajustes.valor < datetime('now','-30 seconds')`)
  ]);
  // Durante el servicio (y un rato antes) se pregunta cada 5 s; con el local cerrado, cada 30 s
  const servicio = (now.min >= 11 * 60 + 30 && now.min <= 17 * 60) || now.min >= 18 * 60 + 30;
  return json({ ok: true, espera: servicio ? 5 : 30, tickets: cola.results.map(p => ({ id: p.id, escpos: base64(ticketEscpos(p, ancho)) })) });
}

export async function onRequestPost({ request, env }) {
  if (!autorizado(request, env)) return no(env);
  const d = await body(request);
  const id = parseInt(d?.id);
  if (!id) return json({ ok: true }); // el ticket de prueba (id 0) no se apunta
  await env.DB.prepare(`UPDATE pedidos SET impreso=datetime('now') WHERE id=? AND impreso IS NULL`).bind(id).run();
  return json({ ok: true });
}
