// HOKUSAI · pedidos online (para recoger y a domicilio)
// Carta con precios, horario, reglas de envío, avisos de Telegram / email y ticket de la impresora.
import { CATS, MENU, IMG, PIMG } from '../carta-data.js';
import { SHELVES } from '../bebidas-data.js';
import { PRICE } from '../precios-data.js';
import { esc, ahoraMadrid, tg, mail, plantillaMail, telefonoTxt, TZ } from './_lib.js';

// ── Ajustes del servicio ───────────────────────────────────
export const LOCAL = { direccion: 'Carrer del Carrilet, 9', cp: '43840', ciudad: 'Salou', lat: 41.08272, lng: 1.13267 };
// Reparto solo en Salou: el buscador filtra por municipio y esto es el cinturón de seguridad
export const ZONA = { nombre: 'Salou', latMin: 41.045, latMax: 41.11, lngMin: 1.08, lngMax: 1.2 };
// Servicio [abre, cierra] en minutos. Martes cerrado, igual que las reservas.
const TURNOS = [[12 * 60 + 30, 16 * 60 + 30], [19 * 60 + 30, 23 * 60 + 30]];
// Minutos hasta tenerlo listo (recoger) o entregado (domicilio). A domicilio son 40 min COMO MÁXIMO:
// es lo que se le promete al cliente en /pedir, y los botones de aceptar no ofrecen más que eso.
export const PREP = { recoger: 20, domicilio: 40 };
const ULTIMA = 15;                                           // última hora que se puede elegir: 15 min antes de cerrar
const ASAP_FIN = 45;                                         // «lo antes posible» se admite hasta 45 min antes de cerrar
export const TIEMPOS = { recoger: [15, 20, 30, 45], domicilio: [20, 30, PREP.domicilio] }; // botones «en X min» al aceptar
export const MAX_UDS = 30, MAX_LINEAS = 60, MAX_TOTAL = 50000; // por plato · platos distintos · céntimos por pedido
// Postres que no viajan bien
const NO_LLEVAR = /^helado/i;

const euros = (v, def) => { const n = Number(String(v ?? '').replace(',', '.')); return Math.round((Number.isFinite(n) && String(v ?? '').trim() !== '' ? n : def) * 100); };
// Reglas del reparto (céntimos). Se cambian en wrangler.toml sin tocar código.
const pct = (v, def) => { const n = Number(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && String(v ?? '').trim() !== '' ? Math.max(0, Math.min(50, n)) : def; };
export const reglas = env => ({ minimo: euros(env.PEDIDO_MINIMO, 15), envio: euros(env.PEDIDO_ENVIO, 2.5), envioGratis: euros(env.PEDIDO_ENVIO_GRATIS, 25), descRecoger: pct(env.PEDIDO_DESCUENTO_RECOGER, 10) });
export const envioDe = (r, tipo, subtotal) => tipo === 'domicilio' && !(r.envioGratis > 0 && subtotal >= r.envioGratis) ? r.envio : 0;
// Descuento (céntimos) por venir a recogerlo al local: un % del subtotal. La web hace la misma cuenta para enseñarlo.
export const descuentoDe = (r, tipo, subtotal) => tipo === 'recoger' && r.descRecoger > 0 ? Math.round(subtotal * r.descRecoger / 100) : 0;

export const eur = c => (c / 100).toFixed(2).replace('.', ',') + ' €';
export const hhmm = t => { t = ((t % 1440) + 1440) % 1440; return String(Math.floor(t / 60)).padStart(2, '0') + ':' + String(t % 60).padStart(2, '0'); };
export const lineas = p => { try { return JSON.parse(p.items) || []; } catch { return []; } };

// ── Carta para llevar ──────────────────────────────────────
// Platos con precio en precios-data.js + postres + refrescos. Cada uno: id estable para el carrito y
// «clave» igual que la del panel de la carta (agotado hoy, oculto, nombre, precio…).
const PREFIJO = { uramaki: 'Uramaki', nigiri: 'Nigiri', gunkan: 'Gunkan', temaki: 'Temaki', tartar: 'Tártar', sashimi: 'Sashimi', tataki: 'Tataki' };
const minus = s => s.charAt(0).toLowerCase() + s.slice(1);
const slug = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const aCent = v => { const s = String(v ?? '').replace(/[\s€]/g, '').replace(',', '.'); const n = Number(s); return s && Number.isFinite(n) && n > 0 ? Math.round(n * 100) : null; };
// Nombre completo para ticket y avisos: «Nigiri salmón», «Ramune fresa»
const largoDe = (pre, nombre) => pre && !nombre.toLowerCase().startsWith(pre.toLowerCase()) ? `${pre} ${minus(nombre)}` : nombre;

function cartaBase() {
  const out = [];
  for (const c of CATS) {
    for (const [num, nombre, desc, al, precioTxt] of MENU[c.id] || []) {
      const postre = c.id === 'postre';
      const precio = postre ? aCent(precioTxt) : (PRICE[num] ? Math.round(PRICE[num] * 100) : null);
      if (!precio || (postre && NO_LLEVAR.test(nombre))) continue;
      out.push({
        id: num ? 'p' + num : 'd-' + slug(nombre), clave: `p:${c.id}:${num || nombre}`, pre: PREFIJO[c.id] || '',
        cat: c.label, jp: c.jp, num: num || '', nombre, desc: desc || '', al: al ?? null, precio,
        foto: num && IMG[num] ? `/assets/platos/${IMG[num]}.jpg` : PIMG[nombre] ? '/' + PIMG[nombre] : ''
      });
    }
  }
  for (const sh of SHELVES) {
    const pre = sh.label === 'Ramune' ? 'Ramune' : '';
    for (const [n, p, img] of sh.items) out.push({
      id: 'b-' + slug((pre ? pre + ' ' : '') + n), clave: `b:${sh.label}:${n}`, pre,
      cat: 'Bebidas', jp: '飲み物', num: '', nombre: n, desc: '', al: '', precio: Math.round(p * 100),
      foto: `/assets/bebidas/${img}.png`, bebida: 1
    });
  }
  return out;
}
const BASE = cartaBase();

// Carta de hoy: aplica lo que se haya tocado en el panel (oculto, agotado hoy, nombre, descripción, precio)
export async function cartaVigente(env) {
  const hoy = ahoraMadrid().fecha;
  const { results } = await env.DB.prepare('SELECT * FROM carta_cambios').all();
  const ov = Object.fromEntries(results.map(r => [r.clave, r]));
  return BASE.filter(x => !ov[x.clave]?.oculto).map(x => {
    const o = ov[x.clave] || {};
    const nombre = o.nombre || x.nombre;
    return { ...x, nombre, largo: largoDe(x.pre, nombre), desc: o.descripcion || x.desc, precio: aCent(o.precio) || x.precio, agotado: o.agotado_dia === hoy ? 1 : 0 };
  });
}
export const categorias = carta => [...new Map(carta.map(x => [x.cat, { label: x.cat, jp: x.jp }])).values()];

// ── Horario ────────────────────────────────────────────────
export async function pausado(env) {
  const r = await env.DB.prepare(`SELECT valor FROM ajustes WHERE clave='pedidos_pausa'`).first();
  return !!r && r.valor === ahoraMadrid().fecha; // la pausa caduca sola al día siguiente
}
// → { abierta, asap, horas: {recoger:[HH:MM…], domicilio:[…]}, motivo }
export function horario(now, pausa) {
  const martes = new Date(now.fecha + 'T12:00:00Z').getUTCDay() === 2;
  const horas = { recoger: [], domicilio: [] };
  let asap = false, quedanEnTurno = false;
  if (!martes) for (const [ini, fin] of TURNOS) {
    const antes = horas.recoger.length;
    for (const tipo of ['recoger', 'domicilio']) {
      const desde = Math.max(ini, now.min) + PREP[tipo];
      for (let t = Math.ceil(desde / 15) * 15; t <= fin - ULTIMA; t += 15) horas[tipo].push(hhmm(t));
    }
    // Estamos dentro de este turno y todavía queda alguna hora de este mismo turno
    if (now.min >= ini && now.min < fin && horas.recoger.length > antes) quedanEnTurno = true;
    if (now.min >= ini && now.min <= fin - ASAP_FIN) asap = true;
  }
  const quedan = horas.recoger.length > 0;
  const abierta = !martes && !pausa && (asap || quedan);
  let motivo = '';
  if (martes) motivo = 'Los martes cerramos. Vuelve mañana y te lo preparamos.';
  else if (pausa) motivo = 'Ahora mismo la cocina va a tope y no podemos coger más pedidos online.';
  else if (!abierta) motivo = 'Por hoy ya no cogemos más pedidos online. Mañana más.';
  else if (!asap && quedanEnTurno) motivo = 'Estamos a punto de cerrar cocina: elige una de las horas que quedan.';
  else if (!asap) motivo = `Ahora la cocina está cerrada, pero puedes dejar tu pedido hecho y elegir la hora (desde las ${horas.recoger[0]}).`;
  return { abierta, asap: abierta && asap, horas: abierta ? horas : { recoger: [], domicilio: [] }, motivo };
}

// ── Textos ─────────────────────────────────────────────────
const ESTADO_TG = { pendiente: '⏳ Pendiente', aceptado: '✅ ACEPTADO', listo: '🥡 LISTO PARA RECOGER', entregado: '✔️ ENTREGADO', rechazado: '❌ RECHAZADO', cancelado: '🚫 CANCELADO POR EL CLIENTE' };
export const esDom = p => p.tipo === 'domicilio';
const pagoTxt = p => p.pago === 'tarjeta' ? 'Tarjeta' + (esDom(p) ? ' (llevar datáfono)' : '')
  : 'Efectivo' + (p.cambio && p.cambio > p.total ? ` · paga con ${eur(p.cambio)} → cambio ${eur(p.cambio - p.total)}` : '');
// «2 × 161. Uramaki salmón y aguacate»: el número de carta con punto, para no confundirlo con la cantidad
const lineaTxt = l => `${l.uds} × ${l.num ? l.num + '. ' : ''}${l.nombre}`;

export function textoPedido(p) {
  const dom = esDom(p);
  const mapa = dom && p.lat ? `https://www.google.com/maps/search/?api=1&amp;query=${p.lat},${p.lng}` : '';
  const estado = p.estado === 'listo' && dom ? '🛵 EN REPARTO' : ESTADO_TG[p.estado] || p.estado;
  return `${dom ? '🛵' : '🥡'} <b>Pedido #${p.id} · ${dom ? 'A DOMICILIO' : 'PARA RECOGER'}</b>\n\n` +
    `👤 <b>Nombre:</b> ${esc(p.nombre)}\n` +
    `📞 <b>Teléfono:</b> ${esc(telefonoTxt(p.telefono))}\n` +
    (p.email ? `📧 <b>Email:</b> ${esc(p.email)}\n` : '') +
    (dom ? `📍 <b>Dirección:</b> ${mapa ? `<a href="${mapa}">${esc(p.direccion)}</a>` : esc(p.direccion)}${p.notas_dir ? ' · ' + esc(p.notas_dir) : ''}\n` : '') +
    `🕐 <b>${dom ? 'Entrega' : 'Recogida'}:</b> ${p.hora ? 'hoy a las ' + p.hora : 'lo antes posible'}\n` +
    `💳 <b>Pago:</b> ${esc(pagoTxt(p))}\n\n` +
    lineas(p).map(l => `${esc(lineaTxt(l))} · ${eur(l.precio * l.uds)}`).join('\n') +
    (p.descuento ? `\nDescuento por recoger · −${eur(p.descuento)}` : '') +
    (dom ? `\nEnvío · ${p.envio ? eur(p.envio) : 'gratis'}` : '') +
    (p.comentarios ? `\n\n📝 <b>Comentarios:</b> ${esc(p.comentarios)}` : '') +
    `\n\n💶 <b>Total: ${eur(p.total)}</b>` +
    (p.estado !== 'pendiente' ? `\n\n${estado}` + (p.hora_lista && ['aceptado', 'listo'].includes(p.estado) ? ` · ${dom ? 'llega' : 'recoge'} a las <b>${p.hora_lista}</b>` : '') + (p.gestionado_por ? ` · ${esc(p.gestionado_por)}` : '') : '');
}

export function botonesPedido(p) {
  const dom = esDom(p), id = p.id;
  const fila = (...b) => b.map(([text, callback_data]) => ({ text, callback_data }));
  if (p.estado === 'pendiente') return { inline_keyboard: [
    p.hora ? fila([`✅ Aceptar para las ${p.hora}`, `pa:${id}:0`]) : fila(...(TIEMPOS[p.tipo] || TIEMPOS.recoger).map(m => [`✅ ${m} min`, `pa:${id}:${m}`])),
    fila(['❌ Rechazar', `pn:${id}`], ['🖨 Reimprimir', `pp:${id}`])
  ] };
  if (p.estado === 'aceptado') return { inline_keyboard: [fila([dom ? '🛵 Sale a reparto' : '🥡 Listo para recoger', `pl:${id}`]), fila(['🖨 Reimprimir', `pp:${id}`], ['↩ Deshacer', `pu:${id}`])] };
  if (p.estado === 'listo') return { inline_keyboard: [fila(['✔️ Entregado', `pe:${id}`]), fila(['↩ Deshacer', `pu:${id}`])] };
  if (['entregado', 'rechazado'].includes(p.estado)) return { inline_keyboard: [fila(['↩ Deshacer', `pu:${id}`])] };
  return { inline_keyboard: [] };
}

// Chat de Telegram de los pedidos: el suyo propio si se configura, si no el grupo de reservas
export const chatPedidos = env => String(env.TELEGRAM_PEDIDOS_CHAT_ID || env.TELEGRAM_CHAT_ID || '').trim();

export async function refrescarPedido(env, p) {
  if (!p.tg_chat || !p.tg_msg) return;
  await tg(env, 'editMessageText', { chat_id: p.tg_chat, message_id: p.tg_msg, text: textoPedido(p), parse_mode: 'HTML', disable_web_page_preview: true, reply_markup: botonesPedido(p) });
}

export async function avisarClientePedido(env, p) {
  if (!p.email) return;
  const site = env.SITE_URL || 'https://hokusaisalou.com', tel = env.TELEFONO || '622 01 59 96', dom = esDom(p);
  const boton = { href: `${site}/pedir/pedido/?t=${p.token}`, txt: 'VER MI PEDIDO' };
  const resumen = `<p style="font-size:15px;line-height:1.7;margin:14px 0 0">${lineas(p).map(l => `${esc(lineaTxt(l))} · ${eur(l.precio * l.uds)}`).join('<br>')}` +
    (p.descuento ? `<br>Descuento por recoger · −${eur(p.descuento)}` : '') +
    (dom ? `<br>Envío · ${p.envio ? eur(p.envio) : 'gratis'}` : '') + `<br><b>Total: ${eur(p.total)}</b> · pagas al ${dom ? 'recibir' : 'recoger'} (${p.pago === 'tarjeta' ? 'tarjeta' : 'efectivo'})</p>`;
  const donde = dom ? `📍 ${esc(p.direccion)}${p.notas_dir ? ', ' + esc(p.notas_dir) : ''}` : `📍 ${LOCAL.direccion} · ${LOCAL.ciudad}`;
  if (p.estado === 'aceptado') {
    await mail(env, p.email, `Pedido #${p.id} confirmado · ${dom ? 'llega' : 'recógelo'} a las ${p.hora_lista} · HOKUSAI`, plantillaMail('¡Pedido en marcha! チュウモン OK',
      `<p style="margin:0 0 14px;font-size:16px">${esc(p.nombre)}, ya estamos con tu pedido <b>#${p.id}</b> 🍣</p>` +
      `<p style="font-size:18px;line-height:1.6;margin:0">🕐 <b>${dom ? 'Te llega sobre las' : 'Recógelo a las'} ${p.hora_lista}</b><br><span style="font-size:15px">${donde}</span></p>${resumen}` +
      `<p style="margin:16px 0 0;font-size:14px">¿Algún cambio? Llámanos al ${tel}.</p>`, boton));
  } else if (p.estado === 'rechazado') {
    await mail(env, p.email, `No podemos preparar tu pedido #${p.id} · HOKUSAI`, plantillaMail('Lo sentimos 🙏',
      `<p style="margin:0 0 14px;font-size:16px">${esc(p.nombre)}, ahora mismo no podemos preparar tu pedido <b>#${p.id}</b>. No se te ha cobrado nada.</p>` +
      `<p style="margin:0;font-size:14px">Prueba un poco más tarde o llámanos al ${tel}.</p>`, { href: `${site}/pedir/`, txt: 'VOLVER A LA CARTA' }));
  } else if (p.estado === 'listo') {
    await mail(env, p.email, dom ? `Tu pedido #${p.id} va de camino 🛵 · HOKUSAI` : `Tu pedido #${p.id} está listo 🥡 · HOKUSAI`, plantillaMail(dom ? '¡Va de camino! デマエ' : '¡Listo para recoger! デキタ',
      `<p style="margin:0 0 14px;font-size:16px">${esc(p.nombre)}, ${dom ? 'tu pedido acaba de salir del restaurante.' : 'tu pedido te espera en el mostrador.'}</p>` +
      `<p style="font-size:15px;line-height:1.6;margin:0">${donde}<br><b>Total: ${eur(p.total)}</b> · ${p.pago === 'tarjeta' ? 'tarjeta' : 'efectivo'}</p>`, boton));
  }
}

// ── Cambios de estado (los usan los botones de Telegram y el panel) ──
// accion: aceptar (min = minutos, 0 = la hora que pidió) | rechazar | listo | entregado | deshacer | reimprimir
export async function accionPedido(env, id, accion, quien, min) {
  const p = await env.DB.prepare('SELECT * FROM pedidos WHERE id=?').bind(id).first();
  if (!p) return { ok: false, error: 'No existe ese pedido.' };
  if (accion === 'reimprimir') {
    await env.DB.prepare('UPDATE pedidos SET impreso=NULL WHERE id=?').bind(id).run();
    return { ok: true, pedido: { ...p, impreso: null }, msg: 'Enviado a la impresora 🖨' };
  }
  let estado = null, hora_lista = p.hora_lista, avisar = false, msg = '';
  if (accion === 'aceptar' && p.estado === 'pendiente') {
    const m = parseInt(min) || 0;
    estado = 'aceptado'; avisar = true;
    hora_lista = m > 0 ? hhmm(ahoraMadrid().min + m) : (p.hora || hhmm(ahoraMadrid().min + PREP[p.tipo]));
    msg = `Aceptado ✅ · ${hora_lista}`;
  } else if (accion === 'rechazar' && p.estado === 'pendiente') { estado = 'rechazado'; avisar = true; msg = 'Rechazado'; }
  else if (accion === 'listo' && p.estado === 'aceptado') { estado = 'listo'; avisar = true; msg = esDom(p) ? 'En reparto 🛵' : 'Listo 🥡'; }
  else if (accion === 'entregado' && ['aceptado', 'listo'].includes(p.estado)) { estado = 'entregado'; msg = 'Entregado ✔️'; }
  else if (accion === 'deshacer') {
    estado = { entregado: 'listo', listo: 'aceptado', aceptado: 'pendiente', rechazado: 'pendiente' }[p.estado] || null;
    if (estado === 'pendiente') hora_lista = null;
    msg = 'Deshecho ↩';
  }
  if (!estado) return { ok: false, error: p.estado === 'cancelado' ? 'El cliente lo canceló.' : 'Ya estaba ' + p.estado + '.', pedido: p };
  const r = await env.DB.prepare('UPDATE pedidos SET estado=?, hora_lista=?, gestionado_por=? WHERE id=? AND estado=?').bind(estado, hora_lista, quien, id, p.estado).run();
  if (!r.meta.changes) return { ok: false, error: 'Otra persona lo acaba de cambiar.', pedido: p };
  const np = { ...p, estado, hora_lista, gestionado_por: quien };
  await refrescarPedido(env, np);
  if (avisar) await avisarClientePedido(env, np);
  return { ok: true, pedido: np, msg };
}

// Lo que ve el cliente en su página de seguimiento
export const pedidoPublico = p => ({
  id: p.id, tipo: p.tipo, estado: p.estado, hora: p.hora, hora_lista: p.hora_lista, nombre: p.nombre,
  direccion: p.direccion, notas_dir: p.notas_dir, pago: p.pago, comentarios: p.comentarios,
  items: lineas(p).map(l => ({ num: l.num, nombre: l.nombre, uds: l.uds, precio: l.precio })),
  subtotal: p.subtotal, descuento: p.descuento || 0, envio: p.envio, total: p.total
});

// ── Ticket de la impresora ─────────────────────────────────
// Líneas: '-' = raya · {t, c: centrado, g: doble tamaño, n: negrita}
const partir = (txt, w) => {
  const out = []; let l = '';
  for (const pal of String(txt).split(/\s+/).filter(Boolean)) {
    let x = pal;
    while (x.length > w) { if (l) { out.push(l); l = ''; } out.push(x.slice(0, w)); x = x.slice(w); }
    if (!l) l = x; else if (l.length + 1 + x.length <= w) l += ' ' + x; else { out.push(l); l = x; }
  }
  if (l) out.push(l);
  return out.length ? out : [''];
};
const num2 = c => (c / 100).toFixed(2).replace('.', ',');
const cuandoHecho = creado => {
  const d = new Date(String(creado || '').replace(' ', 'T') + 'Z');
  if (isNaN(d)) return '';
  const o = Object.fromEntries(new Intl.DateTimeFormat('en-GB', { timeZone: TZ, day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).formatToParts(d).map(x => [x.type, x.value]));
  return `${o.day}/${o.month} ${o.hour}:${o.minute}`;
};

export function ticketLineas(p, ancho = 48) {
  const dom = esDom(p), L = [], mitad = Math.floor(ancho / 2);
  const fila = (izq, der, w = ancho) => izq + ' '.repeat(Math.max(1, w - izq.length - der.length)) + der;
  const texto = (t, o = {}) => partir(t, o.g ? mitad : ancho).forEach(x => L.push({ t: x, ...o }));
  if (['cancelado', 'rechazado'].includes(p.estado)) { texto('** ANULADO **', { c: 1, g: 1, n: 1 }); texto(p.estado === 'cancelado' ? 'Cancelado por el cliente' : 'Rechazado por el restaurante', { c: 1, n: 1 }); L.push('-'); }
  texto('HOKUSAI SUSHI', { c: 1, n: 1 });
  texto(dom ? 'A DOMICILIO' : 'PARA RECOGER', { c: 1, g: 1, n: 1 });
  texto(`PEDIDO #${p.id}`, { c: 1, g: 1, n: 1 });
  L.push('-');
  const cuando = p.hora_lista || p.hora;
  texto((dom ? 'ENTREGA ' : 'RECOGIDA ') + (cuando || 'YA'), { g: 1, n: 1 });
  if (!cuando) texto('Lo antes posible', { n: 1 });
  const hecho = cuandoHecho(p.creado); if (hecho) texto('Pedido hecho: ' + hecho);
  L.push('-');
  texto(p.nombre, { n: 1 });
  texto('Tel: ' + telefonoTxt(p.telefono));
  if (dom) { texto(p.direccion || '', { n: 1 }); if (p.notas_dir) texto(p.notas_dir, { n: 1 }); texto(ZONA.nombre); }
  L.push('-');
  for (const l of lineas(p)) {
    const precio = num2(l.precio * l.uds), cab = `${l.uds} x `;
    const trozos = partir((l.num ? l.num + '. ' : '') + l.nombre, ancho - cab.length - precio.length - 1);
    trozos.forEach((x, i) => L.push({ t: i ? ' '.repeat(cab.length) + x : fila(cab + x, precio), n: 1 }));
  }
  L.push('-');
  if (dom) { L.push({ t: fila('Subtotal', num2(p.subtotal)) }); L.push({ t: fila('Envio', p.envio ? num2(p.envio) : 'GRATIS') }); }
  else if (p.descuento) { L.push({ t: fila('Subtotal', num2(p.subtotal)) }); L.push({ t: fila('Dto. por recoger', '-' + num2(p.descuento)) }); }
  L.push({ t: fila('TOTAL', num2(p.total), mitad), g: 1, n: 1 });
  texto('PAGO: ' + (p.pago === 'tarjeta' ? 'TARJETA' + (dom ? ' (llevar datafono)' : '') : 'EFECTIVO'), { n: 1 });
  if (p.pago !== 'tarjeta' && p.cambio && p.cambio > p.total) texto(`Paga con ${num2(p.cambio)} - cambio ${num2(p.cambio - p.total)}`, { n: 1 });
  if (p.comentarios) { L.push('-'); texto('NOTA: ' + p.comentarios, { n: 1 }); }
  return L;
}

// Solo caracteres que están en el mismo sitio en las tablas PC437 y PC850: salen bien en cualquier Xprinter
const CP = { 'Ç': 0x80, 'ü': 0x81, 'é': 0x82, 'â': 0x83, 'ä': 0x84, 'à': 0x85, 'ç': 0x87, 'ê': 0x88, 'ë': 0x89, 'è': 0x8A, 'ï': 0x8B, 'î': 0x8C, 'ì': 0x8D, 'Ä': 0x8E, 'É': 0x90, 'ô': 0x93, 'ö': 0x94, 'ò': 0x95, 'û': 0x96, 'ù': 0x97, 'Ö': 0x99, 'Ü': 0x9A, 'á': 0xA0, 'í': 0xA1, 'ó': 0xA2, 'ú': 0xA3, 'ñ': 0xA4, 'Ñ': 0xA5, 'ª': 0xA6, 'º': 0xA7, '¿': 0xA8, '¡': 0xAD };
function codificar(txt) {
  const out = [];
  for (const ch of String(txt).replace(/[“”«»]/g, '"').replace(/[‘’]/g, "'").replace(/[–—]/g, '-').replace(/…/g, '...').replace(/€/g, 'EUR').replace(/[·•]/g, '-').replace(/×/g, 'x')) {
    const c = ch.charCodeAt(0);
    if (c >= 0x20 && c < 0x7F) out.push(c);
    else if (CP[ch]) out.push(CP[ch]);
    else { const s = ch.normalize('NFD').replace(/[̀-ͯ]/g, ''); if (s.length === 1 && s.charCodeAt(0) >= 0x20 && s.charCodeAt(0) < 0x7F) out.push(s.charCodeAt(0)); }
  }
  return out;
}
// Ticket en ESC/POS (lo que entiende la Xprinter). ancho: 48 = papel de 80 mm · 32 = papel de 58 mm
export function ticketEscpos(p, ancho = 48) {
  const b = [0x1B, 0x40, 0x1C, 0x2E, 0x1B, 0x74, 0x02]; // reinicia · quita el modo chino · tabla PC850
  for (const l of ticketLineas(p, ancho)) {
    const o = l === '-' ? { t: '-'.repeat(ancho) } : l;
    b.push(0x1B, 0x61, o.c ? 1 : 0, 0x1B, 0x45, o.n ? 1 : 0, 0x1D, 0x21, o.g ? 0x11 : 0x00, ...codificar(o.t), 0x0A);
  }
  b.push(0x1D, 0x21, 0x00, 0x1B, 0x45, 0x00, 0x1B, 0x61, 0x00, 0x1B, 0x64, 0x04, 0x1D, 0x56, 0x42, 0x00); // avanza y corta
  return new Uint8Array(b);
}
export const base64 = bytes => { let s = ''; for (const x of bytes) s += String.fromCharCode(x); return btoa(s); };
