// Pedido por teléfono: lo apunta el personal en el panel cuando un cliente llama.
// GET  /api/admin/pedido-telefono?tel=… → último pedido de ese teléfono (para rellenar nombre y dirección)
//                                        + la carta para llevar de hoy con precios y las reglas del reparto
// POST /api/admin/pedido-telefono {tipo, nombre, telefono, items:[{id,uds}], direccion?, notas_dir?, lat?, lng?, hora?, minutos, pago, cambio?, comentarios?, descuento, sin_envio}
// Precios siempre de la carta del servidor. Entra ya ACEPTADO, sale por la impresora (impreso = NULL) y avisa al grupo de Telegram
// marcado «POR TELÉFONO». No aplica las reglas de la web (horario, pausa, mínimo, dirección del mapa): eso lo decide quien coge el teléfono.
import { json, err, body, clean, digits, token, ahoraMadrid, tg } from '../../_lib.js';
import { cartaVigente, categorias, reglas, envioDe, descuentoDe, zonaDe, hhmm, textoPedido, botonesPedido, chatPedidos, sueltosDe, MAX_UDS, MAX_LINEAS, MAX_TOTAL } from '../../_pedidos.js';

const ultimos9 = t => digits(t).slice(-9);

export async function onRequestGet({ request, env }) {
  const tel = ultimos9(new URL(request.url).searchParams.get('tel'));
  if (tel) {
    if (tel.length < 9) return json({ ok: true, cliente: null });
    const p = await env.DB.prepare(`SELECT nombre, direccion, notas_dir, lat, lng,
        (SELECT COUNT(*) FROM pedidos b WHERE replace(replace(b.telefono,' ',''),'.','') LIKE '%' || ?1 AND b.estado='entregado') entregados
      FROM pedidos WHERE replace(replace(telefono,' ',''),'.','') LIKE '%' || ?1 ORDER BY (direccion IS NOT NULL) DESC, id DESC LIMIT 1`).bind(tel).first();
    return json({ ok: true, cliente: p || null });
  }
  const carta = await cartaVigente(env);
  return json({
    ok: true, reglas: reglas(env), categorias: categorias(carta),
    carta: carta.map(x => ({ id: x.id, cat: x.cat, num: x.num, nombre: x.largo, precio: x.precio, agotado: x.agotado }))
  });
}

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  if (!d) return err('Petición no válida.');
  const tipo = d.tipo === 'domicilio' ? 'domicilio' : 'recoger', dom = tipo === 'domicilio';
  const nombre = clean(d.nombre, 60), telefono = clean(d.telefono, 30), comentarios = clean(d.comentarios, 300);
  if (nombre.length < 2) return err('Escribe el nombre del cliente.');
  if (digits(telefono).length < 9) return err('Escribe el teléfono del cliente (9 cifras).');

  const carta = Object.fromEntries((await cartaVigente(env)).map(x => [x.id, x]));
  const pedidos = Array.isArray(d.items) ? d.items : [];
  if (!pedidos.length) return err('El pedido está vacío: añade algún plato.');
  if (pedidos.length > MAX_LINEAS) return err('Demasiados platos distintos en un pedido.');
  const items = []; let subtotal = 0;
  for (const it of pedidos) {
    const x = carta[String(it?.id)], uds = parseInt(it?.uds);
    if (!x) return err('Algún plato ya no está en la carta. Recarga la página.', 409);
    if (!(uds >= 1 && uds <= MAX_UDS)) return err('Revisa las cantidades.');
    const ya = items.find(y => y.id === x.id);
    if (ya) ya.uds = Math.min(MAX_UDS, ya.uds + uds); else items.push({ id: x.id, num: x.num, nombre: x.largo, precio: x.precio, uds });
    subtotal += x.precio * uds;
  }
  subtotal = items.reduce((s, l) => s + l.precio * l.uds, 0);

  const r = reglas(env);
  let direccion = null, notas_dir = null, lat = null, lng = null;
  if (dom) {
    direccion = clean(d.direccion, 160); notas_dir = clean(d.notas_dir, 160) || null;
    if (direccion.length < 4) return err('Escribe la dirección de entrega.');
    const la = Number(d.lat), ln = Number(d.lng);
    if (d.lat != null && d.lat !== '' && Number.isFinite(la) && Number.isFinite(ln) && zonaDe(r, la, ln)) { lat = la; lng = ln; }
  }
  // Las mismas cuentas que la web, con dos casillas para el local: quitar el envío o el descuento por recoger
  const envio = d.sin_envio ? 0 : envioDe(r, tipo, subtotal);
  const descuento = d.descuento === false ? 0 : descuentoDe(r, tipo, sueltosDe(items));
  const total = subtotal - descuento + envio;
  if (total > MAX_TOTAL) return err('Pedido demasiado grande para apuntarlo aquí.');

  let cambio = null;
  const pago = d.pago === 'tarjeta' ? 'tarjeta' : 'efectivo';
  if (pago === 'efectivo' && String(d.cambio ?? '').trim() !== '') {
    const c = Math.round(Number(String(d.cambio).replace(',', '.')) * 100);
    if (!Number.isFinite(c) || c > 100000 || c < total) return err(`«Paga con» tiene que ser al menos el total, o déjalo vacío.`);
    cambio = c;
  }

  // Hora: la que pide el cliente o, si es «lo antes posible», ahora + los minutos que se le dicen por teléfono
  const now = ahoraMadrid();
  const hora = /^([01]\d|2[0-3]):[0-5]\d$/.test(String(d.hora || '')) ? String(d.hora) : null;
  const min = Math.max(5, Math.min(180, parseInt(d.minutos) || 30));
  const hora_lista = hora || hhmm(Math.ceil((now.min + min) / 5) * 5);

  const t = 'tel-' + token(20);
  const ins = await env.DB.prepare(`INSERT INTO pedidos (token,tipo,fecha,hora,hora_lista,nombre,telefono,email,direccion,notas_dir,lat,lng,comentarios,pago,cambio,items,subtotal,descuento,envio,total,estado,gestionado_por,impreso)
    VALUES (?,?,?,?,?,?,?,NULL,?,?,?,?,?,?,?,?,?,?,?,?,'aceptado','Teléfono',NULL)`)
    .bind(t, tipo, now.fecha, hora, hora_lista, nombre, telefono, direccion, notas_dir, lat, lng, comentarios || null, pago, cambio, JSON.stringify(items), subtotal, descuento, envio, total).run();
  const id = ins.meta.last_row_id;
  const p = { id, token: t, tipo, fecha: now.fecha, hora, hora_lista, nombre, telefono, email: null, direccion, notas_dir, lat, lng, comentarios: comentarios || null, pago, cambio, items: JSON.stringify(items), subtotal, descuento, envio, total, estado: 'aceptado', gestionado_por: 'Teléfono' };
  // Aviso al grupo (para seguirlo desde Telegram como los demás). Si falla, el pedido sigue: ya está en el panel y en la impresora.
  const chat = chatPedidos(env);
  if (chat && env.TELEGRAM_BOT_TOKEN) {
    const res = await tg(env, 'sendMessage', { chat_id: chat, text: textoPedido(p), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: botonesPedido(p) }).catch(() => null);
    if (res?.ok) await env.DB.prepare('UPDATE pedidos SET tg_chat=?, tg_msg=? WHERE id=?').bind(String(res.result.chat.id), res.result.message_id, id).run();
  }
  return json({ ok: true, id, total, hora_lista });
}
