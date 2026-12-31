// POST /api/pedidos/crear → guarda el pedido, avisa al grupo de Telegram y lo manda a la impresora de tickets
import { json, err, body, clean, digits, validEmail, token, ahoraMadrid, tg } from '../../_lib.js';
import { cartaVigente, horario, pausado, reglas, envioDe, descuentoDe, zonaDe, eur, textoPedido, botonesPedido, chatPedidos, sueltosDe, boxNombre, ZONA, BOXES, MAX_BOXES, MAX_UDS, MAX_LINEAS, MAX_TOTAL } from '../../_pedidos.js';

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  if (!d) return err('Petición no válida.');
  if (d.web) return json({ ok: true, token: 'x' }); // honeypot: bots

  const tel = env.TELEFONO || '622 01 59 96';
  const tipo = d.tipo === 'domicilio' ? 'domicilio' : 'recoger', dom = tipo === 'domicilio';
  const nombre = clean(d.nombre, 60), telefono = clean(d.telefono, 30), email = clean(d.email, 120).toLowerCase();
  const comentarios = clean(d.comentarios, 300), hora = clean(d.hora, 5);
  const pago = d.pago === 'tarjeta' ? 'tarjeta' : 'efectivo';

  if (nombre.length < 2) return err('Escribe tu nombre.');
  if (digits(telefono).length < 9) return err('Escribe tu móvil.');
  if (email && !validEmail(email)) return err('Revisa el email.');
  if (!d.privacidad) return err('Tienes que aceptar las condiciones y la política de privacidad.');

  // Platos: el precio y el nombre salen siempre de la carta del servidor, nunca del navegador
  const carta = Object.fromEntries((await cartaVigente(env)).map(x => [x.id, x]));
  const pedidos = Array.isArray(d.items) ? d.items : [], packs = Array.isArray(d.boxes) ? d.boxes : [];
  if (!pedidos.length && !packs.length) return err('Tu pedido está vacío.');
  if (pedidos.length > MAX_LINEAS) return err(`Para pedidos tan grandes llámanos al ${tel}.`);
  const items = []; let subtotal = 0;
  for (const it of pedidos) {
    const x = carta[String(it?.id)], uds = parseInt(it?.uds);
    if (!x) return err('Algún plato ya no está en la carta. Recarga la página y revisa tu pedido.', 409);
    if (x.agotado) return err(`«${x.largo}» se ha agotado hoy. Quítalo del pedido.`, 409);
    if (!(uds >= 1 && uds <= MAX_UDS)) return err('Revisa las cantidades del pedido.');
    if (items.some(y => y.id === x.id)) return err('Revisa tu pedido: hay un plato repetido.');
    items.push({ id: x.id, num: x.num, nombre: x.largo, precio: x.precio, uds });
    subtotal += x.precio * uds;
  }

  // BOX: solo para recoger, con los platos justos y las bebidas que entran en el pack
  if (packs.length) {
    if (dom) return err('Los BOX son solo para recoger en el local. Quítalos del pedido o elige recoger.');
    if (packs.length > MAX_BOXES) return err(`Como máximo ${MAX_BOXES} BOX por pedido. Para más, llámanos al ${tel}.`);
    for (const bx of packs) {
      const b = BOXES.find(y => y.id === String(bx?.box));
      const dentro = Array.isArray(bx?.items) ? bx.items : [];
      if (!b || !dentro.length || dentro.length > 40) return err('Revisa los BOX del pedido. Recarga la página si sigue fallando.', 409);
      let platos = 0, bebidas = 0; const det = [], vistos = new Set();
      for (const it of dentro) {
        const x = carta[String(it?.id)], uds = parseInt(it?.uds);
        if (!x) return err('Algún plato de tu BOX ya no está en la carta. Recarga la página y revísalo.', 409);
        if (x.agotado) return err(`«${x.largo}» se ha agotado hoy. Cámbialo en tu BOX.`, 409);
        if (!(uds >= 1 && uds <= b.platos) || vistos.has(x.id)) return err('Revisa lo que llevan tus BOX.');
        if (x.bebida && !x.enBox) return err(`«${x.largo}» no entra en el BOX: pídelo aparte, a su precio.`);
        vistos.add(x.id);
        if (x.bebida) bebidas += uds; else platos += uds;
        det.push({ id: x.id, num: x.num, nombre: x.largo, uds });
      }
      if (platos !== b.platos) return err(`El BOX ${b.id} lleva ${b.platos} platos y has elegido ${platos}.`);
      if (bebidas > b.bebidas) return err(b.bebidas ? `En el BOX ${b.id} entran como máximo ${b.bebidas} bebida${b.bebidas > 1 ? 's' : ''}.` : `El BOX ${b.id} no lleva bebida: pídela aparte.`);
      items.push({ id: 'box' + b.id, num: '', nombre: boxNombre(b), precio: b.precio, uds: 1, box: 1, det });
      subtotal += b.precio;
    }
  }

  const r = reglas(env);
  let direccion = null, notas_dir = null, lat = null, lng = null;
  if (dom) {
    direccion = clean(d.direccion, 160); notas_dir = clean(d.notas_dir, 160) || null;
    lat = Number(d.lat); lng = Number(d.lng);
    if (direccion.length < 5 || !/\d/.test(direccion) || !Number.isFinite(lat) || !Number.isFinite(lng)) return err('Elige tu dirección de la lista (calle y número).');
    const zona = zonaDe(r, lat, lng);
    if (!zona) return err(`Ahí no llegamos: solo repartimos en ${ZONA.nombre}. Puedes pedir para recoger en el local.`);
    if (!d.confirma_ubicacion) return err('Confirma que la dirección y el punto del mapa son correctos.');
    if (subtotal < zona.minimo) return err(`El pedido mínimo a domicilio${zona.id === 'salou' ? '' : ' en ' + zona.nombre} es de ${eur(zona.minimo)}. Para recoger en el local no hay mínimo.`);
  }
  const envio = envioDe(r, tipo, subtotal), descuento = descuentoDe(r, tipo, sueltosDe(items)), total = subtotal - descuento + envio;
  if (total > MAX_TOTAL) return err(`Para pedidos de más de ${eur(MAX_TOTAL)} llámanos al ${tel} y lo preparamos contigo.`);

  let cambio = null;
  if (pago === 'efectivo' && String(d.cambio ?? '').trim() !== '') {
    const c = Math.round(Number(String(d.cambio).replace(',', '.')) * 100);
    if (!Number.isFinite(c) || c > 100000) return err('Revisa el importe con el que vas a pagar.');
    if (c < total) return err(`Has puesto que pagas con ${eur(c)}, pero el total es ${eur(total)}.`);
    cambio = c;
  }

  // Horario
  const now = ahoraMadrid();
  const h = horario(now, await pausado(env));
  if (!h.abierta) return err(h.motivo + ` Puedes llamarnos al ${tel}.`, 409);
  if (dom && h.sinReparto) return err(h.sinReparto, 409);
  if (hora ? !h.horas[tipo].includes(hora) : !h.asap) return err(hora ? 'Esa hora ya no está disponible. Elige otra.' : 'Elige a qué hora lo quieres.', 409);

  // Frenos: un mismo móvil no puede tener más de 5 pedidos en marcha (Yeray, 19-12-2026; antes 2), ni entrar una avalancha de golpe
  const [act, rafaga] = await env.DB.batch([
    env.DB.prepare(`SELECT COUNT(*) n FROM pedidos WHERE fecha=? AND telefono=? AND estado IN ('pendiente','aceptado','listo')`).bind(now.fecha, telefono),
    env.DB.prepare(`SELECT COUNT(*) n FROM pedidos WHERE creado >= datetime('now','-10 minutes')`)
  ]);
  if (act.results[0].n >= 5) return err(`Ya tienes pedidos en marcha con este móvil. Si quieres cambiar algo llámanos al ${tel}.`, 409);
  if (rafaga.results[0].n >= 25) return err(`Estamos recibiendo muchos pedidos a la vez. Llámanos al ${tel}.`, 503);

  // «impreso» se guarda marcado hasta que el aviso de Telegram sale bien: así la impresora no saca un pedido que luego se borra
  const t = token();
  const ins = await env.DB.prepare(`INSERT INTO pedidos (token,tipo,fecha,hora,nombre,telefono,email,direccion,notas_dir,lat,lng,comentarios,pago,cambio,items,subtotal,descuento,envio,total,impreso) VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,?,'espera')`)
    .bind(t, tipo, now.fecha, hora || null, nombre, telefono, email || null, direccion, notas_dir, lat, lng, comentarios || null, pago, cambio, JSON.stringify(items), subtotal, descuento, envio, total).run();
  const id = ins.meta.last_row_id;
  const p = { id, token: t, tipo, fecha: now.fecha, hora: hora || null, hora_lista: null, nombre, telefono, email: email || null, direccion, notas_dir, lat, lng, comentarios: comentarios || null, pago, cambio, items: JSON.stringify(items), subtotal, descuento, envio, total, estado: 'pendiente' };

  const res = await tg(env, 'sendMessage', { chat_id: chatPedidos(env), text: textoPedido(p), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: botonesPedido(p) });
  if (!res?.ok) {
    // Si el equipo no recibe el aviso no damos el pedido por hecho
    await env.DB.prepare('DELETE FROM pedidos WHERE id=?').bind(id).run();
    console.log('telegram error (pedido)', JSON.stringify(res));
    return err(`No se pudo enviar el pedido. Llámanos al ${tel} y te lo cogemos por teléfono.`, 503);
  }
  await env.DB.prepare('UPDATE pedidos SET tg_chat=?, tg_msg=?, impreso=NULL WHERE id=?').bind(String(res.result.chat.id), res.result.message_id, id).run();
  return json({ ok: true, id, token: t });
}
