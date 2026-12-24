// Reserva por teléfono: la apunta el personal desde la caja cuando un cliente llama. Entra ya CONFIRMADA.
// GET  /api/admin/reserva-nueva → {ok:true} (la caja mira si esta ruta existe)
// POST /api/admin/reserva-nueva {fecha, hora, adultos, ninos, bebes, nombre, telefono, email?, comentarios?, campanadas?}
// No aplica las reglas pensadas para la web (horas cerradas a mano, aforo por franja, una por teléfono): eso lo decide quien coge el teléfono.
// Sí respeta los días cerrados y las mesas que quedan para las campanadas.
import { json, err, body, clean, digits, validEmail, token, HORAS, ahoraMadrid, sumarDias, tg, textoReserva, botonesReserva, avisarCliente } from '../../_lib.js';
import { cerrado, esNocheNv, horaTardeExtra, NV_MESAS, NV_SI, NV_NO, NV_OCUPADAS, mesaNv } from '../../_horario.js';

export const onRequestGet = () => json({ ok: true });

export async function onRequestPost({ request, env, waitUntil }) {
  const d = await body(request);
  if (!d) return err('Petición no válida.');
  const n = (v, max) => Math.max(0, Math.min(max, parseInt(v) || 0));
  const fecha = clean(d.fecha, 10), hora = clean(d.hora, 5), adultos = n(d.adultos, 60), ninos = n(d.ninos, 60), bebes = n(d.bebes, 20);
  const nombre = clean(d.nombre, 80), telefono = clean(d.telefono, 30), email = clean(d.email, 120).toLowerCase();
  let comentarios = clean(d.comentarios, 300);

  const hoy = ahoraMadrid().fecha;
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha) || fecha < hoy || fecha > sumarDias(hoy, 365)) return err('Ese día no vale.');
  if (cerrado(fecha)) return err('Ese día estamos cerrados.');
  if (!HORAS.includes(hora) && !horaTardeExtra(fecha, hora)) return err('Elige una hora.');
  if (adultos + ninos < 1) return err('Pon cuántas personas son.');
  if (nombre.length < 2) return err('Escribe el nombre.');
  if (digits(telefono).length < 9) return err('Escribe el teléfono.');
  if (email && !validEmail(email)) return err('Revisa el email.');

  // Nochevieja: hay que saber si se quedan a las campanadas, porque solo quedan las mesas de NV_MESAS
  let mesa = 0;
  if (esNocheNv(fecha, hora)) {
    if (d.campanadas !== 'si' && d.campanadas !== 'no') return json({ ok: false, error: '¿Se quedan a las campanadas?', campanadas: true }, 422);
    if (d.campanadas === 'si' && !(mesa = mesaNv(adultos + ninos))) return err('Para las campanadas solo hay mesas para 4 personas como máximo.', 409);
    comentarios = (mesa ? NV_SI(mesa) : NV_NO) + (comentarios ? ' · ' + comentarios : '');
  }

  const t = token(), quien = 'Teléfono';
  const ins = await env.DB.prepare(`INSERT INTO reservas (token,fecha,hora,adultos,ninos,bebes,nombre,telefono,email,comentarios,cumple,trona,carrito,estado,gestionada_por) SELECT ?,?,?,?,?,?,?,?,?,?,0,0,0,'confirmada',?` + (mesa ? ` WHERE (${NV_OCUPADAS}) < ?` : ''))
    .bind(t, fecha, hora, adultos, ninos, bebes, nombre, telefono, email || null, comentarios || null, quien, ...(mesa ? [NV_SI(mesa) + '%', NV_MESAS[mesa]] : [])).run();
  if (mesa && !ins.meta.changes) return err(`Ya no quedan mesas de ${mesa} para las campanadas.`, 409);

  const id = ins.meta.last_row_id, r = { id, token: t, fecha, hora, adultos, ninos, bebes, nombre, telefono, email: email || null, comentarios: comentarios || null, estado: 'confirmada', gestionada_por: quien };
  waitUntil((async () => {
    const res = await tg(env, 'sendMessage', { chat_id: env.TELEGRAM_CHAT_ID, text: textoReserva(r), parse_mode: 'HTML', reply_markup: botonesReserva(r) });
    if (res?.ok) await env.DB.prepare('UPDATE reservas SET tg_chat=?, tg_msg=? WHERE id=?').bind(String(res.result.chat.id), res.result.message_id, id).run();
    await avisarCliente(env, r);
  })().catch(e => console.log('reserva por teléfono: aviso', e.message)));
  return json({ ok: true, reserva: { id, estado: r.estado } }, 201);
}
