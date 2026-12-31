// HOKUSAI · pedidos online (para recoger y a domicilio)
// Carta con precios, horario, reglas de envío, avisos de Telegram / email y ticket de la impresora.
import { CATS, MENU, IMG, PIMG } from '../carta-data.js';
import { SHELVES, LISTS } from '../bebidas-data.js';
import { PRICE } from '../precios-data.js';
import { cerrado } from './_horario.js';
import { esc, ahoraMadrid, tg, mail, plantillaMail, telefonoTxt, pistaResponder, TZ } from './_lib.js';

// ── Ajustes del servicio ───────────────────────────────────
export const LOCAL = { direccion: 'Carrer del Carrilet, 9', cp: '43840', ciudad: 'Salou', lat: 41.08272, lng: 1.13267 };
// Reparto: Salou y, en Cambrils, solo Vilafortuny. El buscador filtra por municipio y zonaDe() es el cinturón de seguridad.
export const ZONA = { nombre: 'Salou y Vilafortuny', municipios: ['Salou', 'Cambrils'] };
// Zonas con pedido mínimo propio (céntimos). El resto de Salou usa PEDIDO_MINIMO (wrangler.toml).
// Polígonos [lat, lng] trazados sobre el callejero: Capellans/Cap Salou = al este de la calle Torremolinos (la línea que marcó Yeray; el borde va 15 m al este del eje, así la calle en sí cuenta como Salou) y al sur de la av. del Pla de Maset;
// Xalets/Mirador = entre la av. de la Pedrera, la C-31B, el límite con La Pineda y la av. del Pla de Maset;
// Vilafortuny = del límite con Salou a la Riera de Riudoms y de la playa a la N-340 (incluye Mas d'en Bosch). Mapa y cómo rehacerlo: scraps/mapa-reparto/.
export const ZONAS = [
  { id: 'vf', nombre: 'Vilafortuny', ciudad: 'Cambrils', minimo: 4000, pol: [[41.0718, 1.119], [41.07361, 1.11784], [41.0751, 1.11655], [41.07554, 1.11558], [41.08073, 1.10685], [41.08339, 1.10319], [41.08673, 1.10059], [41.0872, 1.096], [41.0868, 1.0895], [41.084, 1.0795], [41.0712, 1.0798], [41.0662, 1.0808], [41.0628, 1.0822], [41.06, 1.083], [41.065, 1.1]] },
  { id: 'cap', nombre: 'Capellans y Cap Salou', ciudad: 'Salou', minimo: 5000, pol: [[41.053, 1.15166], [41.065, 1.15166], [41.0665, 1.15166], [41.06683, 1.15228], [41.06726, 1.15317], [41.06775, 1.15405], [41.06804, 1.1544], [41.06855, 1.15474], [41.06905, 1.15509], [41.06942, 1.15553], [41.06994, 1.15613], [41.07037, 1.15641], [41.0707, 1.1562], [41.0699, 1.1592], [41.0692, 1.16195], [41.0683, 1.1641], [41.0678, 1.166], [41.0673, 1.1699], [41.0675, 1.1742], [41.0668, 1.1768], [41.0665, 1.1835], [41.053, 1.1835]] },
  { id: 'xal', nombre: 'Xalets y Mirador de Salou', ciudad: 'Salou', minimo: 4000, pol: [[41.0707, 1.1562], [41.0722, 1.1564], [41.0738, 1.1561], [41.0754, 1.1553], [41.0772, 1.1554], [41.0786, 1.154], [41.0802, 1.158], [41.082, 1.1622], [41.0836, 1.1664], [41.0851, 1.1697], [41.0826, 1.1707], [41.0794, 1.1717], [41.076, 1.1733], [41.0741, 1.174], [41.0712, 1.1745], [41.068, 1.1748], [41.0675, 1.1742], [41.0673, 1.1699], [41.0678, 1.166], [41.0683, 1.1641], [41.0692, 1.16195], [41.0699, 1.1592]] }
];
// Término municipal de Salou simplificado (OpenStreetMap), para saber si un punto cae dentro del reparto
const SALOU = [[41.07361, 1.11784], [41.07456, 1.12314], [41.07486, 1.12854], [41.07429, 1.13036], [41.07379, 1.12994], [41.0739, 1.13062], [41.0744, 1.1308], [41.07435, 1.13166], [41.07315, 1.13183], [41.07326, 1.12966], [41.07299, 1.13029], [41.07293, 1.13212], [41.07342, 1.13323], [41.07336, 1.1367], [41.07218, 1.14291], [41.07115, 1.14471], [41.07046, 1.14475], [41.07032, 1.14421], [41.0693, 1.14537], [41.06947, 1.14605], [41.06871, 1.14688], [41.06894, 1.14752], [41.06795, 1.14885], [41.06751, 1.14914], [41.06661, 1.14806], [41.06533, 1.14755], [41.06577, 1.14867], [41.06512, 1.15016], [41.06583, 1.15173], [41.06508, 1.15592], [41.06419, 1.15777], [41.06376, 1.1582], [41.063, 1.15786], [41.06231, 1.15843], [41.06156, 1.15829], [41.0609, 1.16082], [41.06014, 1.1612], [41.05917, 1.16056], [41.05942, 1.16133], [41.05891, 1.16184], [41.05858, 1.16143], [41.05844, 1.16205], [41.05593, 1.1605], [41.0557, 1.16486], [41.05653, 1.16718], [41.05613, 1.16805], [41.05527, 1.16786], [41.05547, 1.16862], [41.05507, 1.16923], [41.05501, 1.17019], [41.0546, 1.17015], [41.05546, 1.17226], [41.05671, 1.17336], [41.05737, 1.17294], [41.05818, 1.17348], [41.05994, 1.17533], [41.06254, 1.18017], [41.06364, 1.18034], [41.06438, 1.18161], [41.06514, 1.18167], [41.06573, 1.18099], [41.0669, 1.18334], [41.06597, 1.18102], [41.06632, 1.1806], [41.06574, 1.17714], [41.06608, 1.1758], [41.06797, 1.17437], [41.07429, 1.1737], [41.08412, 1.16998], [41.08487, 1.16951], [41.08348, 1.16651], [41.09091, 1.1631], [41.09096, 1.15585], [41.08919, 1.15577], [41.08907, 1.15136], [41.09497, 1.15205], [41.09478, 1.14667], [41.09653, 1.14446], [41.09659, 1.14212], [41.09692, 1.14207], [41.09656, 1.13713], [41.1017, 1.13525], [41.09786, 1.13247], [41.09444, 1.12894], [41.09457, 1.1257], [41.09596, 1.1239], [41.09511, 1.122], [41.09484, 1.11976], [41.09129, 1.11438], [41.09063, 1.11208], [41.08875, 1.10925], [41.08688, 1.10276], [41.08673, 1.10059], [41.08339, 1.10319], [41.08073, 1.10685], [41.0751, 1.11655]];
const dentro = (pol, lat, lng) => {
  let c = false;
  for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) {
    const [y1, x1] = pol[i], [y2, x2] = pol[j];
    if ((y1 > lat) !== (y2 > lat) && lng < (x2 - x1) * (lat - y1) / (y2 - y1) + x1) c = !c;
  }
  return c;
};
// ¿A menos de «m» metros del borde? Margen para los portales que el callejero pone justo en el límite municipal
const cerca = (pol, lat, lng, m) => {
  const kx = 111320 * Math.cos(lat * Math.PI / 180), ky = 111200;
  return pol.some((p, i) => {
    const q = pol[(i + 1) % pol.length], ax = (lng - p[1]) * kx, ay = (lat - p[0]) * ky, bx = (q[1] - p[1]) * kx, by = (q[0] - p[0]) * ky;
    const L = bx * bx + by * by, t = L ? Math.max(0, Math.min(1, (ax * bx + ay * by) / L)) : 0;
    return Math.hypot(ax - t * bx, ay - t * by) <= m;
  });
};
// Zona de reparto de un punto: una de ZONAS, el resto de Salou (mínimo general) o null si ahí no llegamos
export function zonaDe(r, lat, lng) {
  lat = Number(lat); lng = Number(lng);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  return ZONAS.find(z => dentro(z.pol, lat, lng)) || (dentro(SALOU, lat, lng) || cerca(SALOU, lat, lng, 250) ? zonaSalou(r) : null);
}
export const zonaSalou = r => ({ id: 'salou', nombre: 'Salou', ciudad: 'Salou', minimo: r.minimo });
// «Salou» · «Vilafortuny (Cambrils)» · «Capellans y Cap Salou (Salou)»: para el ticket, Telegram y el panel
export const lugarDe = z => !z || z.id === 'salou' ? 'Salou' : `${z.nombre} (${z.ciudad})`;
export const lugarPedido = p => lugarDe(p.lat != null ? zonaDe({ minimo: 0 }, p.lat, p.lng) : null);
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
// BOX: packs para recoger con un número fijo de platos (a elegir de la carta) y hasta X bebidas, a precio cerrado.
// Solo para recoger y sin el descuento por recoger. Precios en céntimos.
export const BOXES = [
  { id: '1', platos: 3, bebidas: 0, precio: 1495 },
  { id: '2', platos: 5, bebidas: 1, precio: 2195 },
  { id: '3', platos: 7, bebidas: 2, precio: 2995 },
  { id: '4', platos: 10, bebidas: 2, precio: 4195 },
  { id: '5', platos: 15, bebidas: 3, precio: 6095 },
  { id: '6', platos: 20, bebidas: 4, precio: 7995 },
  { id: '7', platos: 25, bebidas: 5, precio: 9695 }
];
export const MAX_BOXES = 10;
// Bebidas que entran en el BOX: refrescos, agua y zumos. Los Ramune y los tés y refrescos asiáticos se pagan aparte.
const BOX_BEBIDAS = /^(Refrescos|Zumos)$/;
// De las listas de bebidas, para llevar solo van los zumos (nada de alcohol ni cafés)
const LISTAS_LLEVAR = { Zumos: 'Zumo' };
export const boxNombre = b => `BOX ${b.id} · ${b.platos} platos` + (b.bebidas ? ` + ${b.bebidas} bebida${b.bebidas > 1 ? 's' : ''}` : '');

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
      foto: `/assets/bebidas/${img}.png`, bebida: 1, enBox: BOX_BEBIDAS.test(sh.label) ? 1 : 0
    });
  }
  for (const g of LISTS) {
    const pre = LISTAS_LLEVAR[g.label];
    if (!pre) continue;
    for (const [n, p] of g.rows) out.push({
      id: 'b-' + slug(pre + ' ' + n), clave: `b:${g.label}:${n}`, pre,
      cat: 'Bebidas', jp: '飲み物', num: '', nombre: n, desc: '', al: '', precio: Math.round(p * 100),
      foto: '', icono: g.icon, bebida: 1, enBox: BOX_BEBIDAS.test(g.label) ? 1 : 0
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
// Días sin reparto a domicilio (solo se puede recoger). Caduca solo al cambiar de día. Yeray, 31-12-2026: esta noche no se reparte.
const SIN_REPARTO = ['2026-12-31'];
export const MOTIVO_SIN_REPARTO = 'Hoy no repartimos a domicilio, pero puedes hacer tu pedido para recoger en el local.';
// → { abierta, asap, horas: {recoger:[HH:MM…], domicilio:[…]}, motivo, sinReparto }
export function horario(now, pausa) {
  const martes = cerrado(now.fecha); // martes u otro día de cierre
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
  if (martes) motivo = 'Hoy cerramos. Vuelve mañana y te lo preparamos.';
  else if (pausa) motivo = 'Ahora mismo la cocina va a tope y no podemos coger más pedidos online.';
  else if (!abierta) motivo = 'Por hoy ya no cogemos más pedidos online. Mañana más.';
  else if (!asap && quedanEnTurno) motivo = 'Estamos a punto de cerrar cocina: elige una de las horas que quedan.';
  else if (!asap) motivo = `Ahora la cocina está cerrada, pero puedes dejar tu pedido hecho y elegir la hora (desde las ${horas.recoger[0]}).`;
  const sinReparto = SIN_REPARTO.includes(now.fecha) ? MOTIVO_SIN_REPARTO : '';
  if (sinReparto) horas.domicilio = [];
  return { abierta, asap: abierta && asap, horas: abierta ? horas : { recoger: [], domicilio: [] }, motivo, sinReparto };
}

// ── Textos ─────────────────────────────────────────────────
const ESTADO_TG = { pendiente: '⏳ Pendiente', aceptado: '✅ ACEPTADO', listo: '🥡 LISTO PARA RECOGER', entregado: '✔️ ENTREGADO', rechazado: '❌ RECHAZADO', cancelado: '🚫 CANCELADO POR EL CLIENTE' };
export const esDom = p => p.tipo === 'domicilio';
// Pedido apuntado por el personal cuando el cliente llama (panel → Pedidos → «Pedido por teléfono»): su token empieza por «tel-»
export const porTelefono = p => String(p.token || '').startsWith('tel-');
const pagoTxt = p => p.pago === 'tarjeta' ? 'Tarjeta' + (esDom(p) ? ' (llevar datáfono)' : '')
  : 'Efectivo' + (p.cambio && p.cambio > p.total ? ` · paga con ${eur(p.cambio)} → cambio ${eur(p.cambio - p.total)}` : '');
// «2 × 161. Uramaki salmón y aguacate»: el número de carta con punto, para no confundirlo con la cantidad
const lineaTxt = l => `${l.uds} × ${l.num ? l.num + '. ' : ''}${l.nombre}`;
// Lo que lleva un BOX, una línea por plato o bebida
const detalle = l => Array.isArray(l.det) ? l.det : [];
const lineaHtml = (l, br) => `${esc(lineaTxt(l))} · ${eur(l.precio * l.uds)}` + detalle(l).map(d => `${br}    ↳ ${esc(lineaTxt(d))}`).join('');
// Subtotal de lo que no es BOX: sobre eso se calcula el descuento por recoger
export const sueltosDe = items => items.filter(l => !l.box).reduce((s, l) => s + l.precio * l.uds, 0);

export function textoPedido(p) {
  const dom = esDom(p);
  const mapa = dom && p.lat ? `https://www.google.com/maps/search/?api=1&amp;query=${p.lat},${p.lng}` : '';
  const estado = p.estado === 'listo' && dom ? '🛵 EN REPARTO' : ESTADO_TG[p.estado] || p.estado;
  return (porTelefono(p) ? '📞 <b>POR TELÉFONO</b> · lo apuntó el local\n' : '') + `${dom ? '🛵' : '🥡'} <b>Pedido #${p.id} · ${dom ? 'A DOMICILIO' : 'PARA RECOGER'}</b>\n\n` +
    `👤 <b>Nombre:</b> ${esc(p.nombre)}\n` +
    `📞 <b>Teléfono:</b> ${esc(telefonoTxt(p.telefono))}\n` +
    (p.email ? `📧 <b>Email:</b> ${esc(p.email)}\n` : '') +
    (dom ? `📍 <b>Dirección:</b> ${mapa ? `<a href="${mapa}">${esc(p.direccion)}</a>` : esc(p.direccion)}${p.notas_dir ? ' · ' + esc(p.notas_dir) : ''} · ${esc(lugarPedido(p))}\n` : '') +
    `🕐 <b>${dom ? 'Entrega' : 'Recogida'}:</b> ${p.hora ? 'hoy a las ' + p.hora : 'lo antes posible'}\n` +
    `💳 <b>Pago:</b> ${esc(pagoTxt(p))}\n\n` +
    lineas(p).map(l => lineaHtml(l, '\n')).join('\n') +
    (p.descuento ? `\nDescuento por recoger · −${eur(p.descuento)}` : '') +
    (dom ? `\nEnvío · ${p.envio ? eur(p.envio) : 'gratis'}` : '') +
    (p.comentarios ? `\n\n📝 <b>Comentarios:</b> ${esc(p.comentarios)}` : '') + pistaResponder(p) +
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
  const resumen = `<p style="font-size:15px;line-height:1.7;margin:14px 0 0">${lineas(p).map(l => lineaHtml(l, '<br>').replace(/    ↳/g, '&nbsp;&nbsp;&nbsp;↳')).join('<br>')}` +
    (p.descuento ? `<br>Descuento por recoger · −${eur(p.descuento)}` : '') +
    (dom ? `<br>Envío · ${p.envio ? eur(p.envio) : 'gratis'}` : '') + `<br><b>Total: ${eur(p.total)}</b> · pagas al ${dom ? 'recibir' : 'recoger'} (${p.pago === 'tarjeta' ? 'tarjeta' : 'efectivo'})</p>`;
  const donde = dom ? `📍 ${esc(p.direccion)}${p.notas_dir ? ', ' + esc(p.notas_dir) : ''} · ${esc(lugarPedido(p))}` : `📍 ${LOCAL.direccion} · ${LOCAL.ciudad}`;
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
  direccion: p.direccion, notas_dir: p.notas_dir, lugar: esDom(p) ? lugarPedido(p) : '', pago: p.pago, comentarios: p.comentarios,
  items: lineas(p).map(l => ({ num: l.num, nombre: l.nombre, uds: l.uds, precio: l.precio, det: detalle(l).map(d => ({ num: d.num, nombre: d.nombre, uds: d.uds })) })),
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
  if (porTelefono(p)) texto('POR TELEFONO', { c: 1, n: 1 });
  L.push('-');
  const cuando = p.hora_lista || p.hora;
  texto((dom ? 'ENTREGA ' : 'RECOGIDA ') + (cuando || 'YA'), { g: 1, n: 1 });
  if (!cuando) texto('Lo antes posible', { n: 1 });
  const hecho = cuandoHecho(p.creado); if (hecho) texto('Pedido hecho: ' + hecho);
  L.push('-');
  texto(p.nombre, { n: 1 });
  texto('Tel: ' + telefonoTxt(p.telefono));
  if (dom) { texto(p.direccion || '', { n: 1 }); if (p.notas_dir) texto(p.notas_dir, { n: 1 }); texto(lugarPedido(p), { n: 1 }); }
  L.push('-');
  for (const l of lineas(p)) {
    const precio = num2(l.precio * l.uds), cab = `${l.uds} x `;
    const trozos = partir((l.num ? l.num + '. ' : '') + l.nombre, ancho - cab.length - precio.length - 1);
    trozos.forEach((x, i) => L.push({ t: i ? ' '.repeat(cab.length) + x : fila(cab + x, precio), n: 1 }));
    for (const d of detalle(l)) {
      const sc = `   ${d.uds} x `;
      partir((d.num ? d.num + '. ' : '') + d.nombre, ancho - sc.length).forEach((x, i) => L.push({ t: (i ? ' '.repeat(sc.length) : sc) + x }));
    }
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
