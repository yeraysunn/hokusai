// GET /api/pedidos/direccion?q=via roma 10 → direcciones de Salou (buscador del reparto a domicilio)
// Fuente: CartoCiudad, el callejero oficial del Instituto Geográfico Nacional (gratis, sin clave).
import { json, clean } from '../../_lib.js';
import { ZONA } from '../../_pedidos.js';

const MENORES = new Set(['de', 'del', 'la', 'las', 'el', 'els', 'les', 'los', 'i', 'y', 'dels', 'en', 'a']);
// «CALLE CARRILET (DEL), Salou» → «Calle del Carrilet» · «VIA ROMA 10, Salou» → «Via Roma 10»
function bonito(a) {
  let s = String(a || '').replace(/,[^,]*$/, '').trim();
  let art = '';
  s = s.replace(/\s*\(([^)]+)\)/, (_, x) => { art = x; return ''; });
  const p = s.split(/\s+/);
  if (art && p.length > 1) p.splice(1, 0, art);
  return p.map((w, i) => { const l = w.toLowerCase(); return i && MENORES.has(l) ? l : l.replace(/(^|[-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()); }).join(' ');
}

export async function onRequestGet({ request }) {
  const q = clean(new URL(request.url).searchParams.get('q'), 120);
  if (q.length < 3) return json({ ok: true, resultados: [] });
  const url = 'https://www.cartociudad.es/geocoder/api/geocoder/candidates?limit=8&countrycodes=es&municipio_filter=' + encodeURIComponent(ZONA.nombre) + '&q=' + encodeURIComponent(q);
  try {
    const r = await fetch(url, { headers: { accept: 'application/json' }, cf: { cacheTtl: 86400, cacheEverything: true } });
    const lista = r.ok ? await r.json() : [];
    const vistos = new Set();
    const resultados = (Array.isArray(lista) ? lista : [])
      .filter(x => x.muni === ZONA.nombre && (x.type === 'callejero' || (x.type === 'portal' && x.lat && x.lng && x.lat >= ZONA.latMin && x.lat <= ZONA.latMax && x.lng >= ZONA.lngMin && x.lng <= ZONA.lngMax)))
      .map(x => x.type === 'portal'
        ? { tipo: 'portal', texto: bonito(x.address), cp: x.postalCode || '', lat: Math.round(x.lat * 1e6) / 1e6, lng: Math.round(x.lng * 1e6) / 1e6 }
        : { tipo: 'calle', texto: bonito(x.address), cp: x.postalCode || '' })
      .filter(x => !vistos.has(x.tipo + x.texto) && vistos.add(x.tipo + x.texto))
      .sort((a, b) => (a.tipo === 'portal' ? 0 : 1) - (b.tipo === 'portal' ? 0 : 1));
    return json({ ok: true, resultados }, 200, { 'cache-control': 'public, max-age=3600' });
  } catch (e) {
    return json({ ok: false, resultados: [], error: 'El buscador de direcciones no responde ahora mismo. Inténtalo otra vez o llámanos.' });
  }
}
