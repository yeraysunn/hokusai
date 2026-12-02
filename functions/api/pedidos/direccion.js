// GET /api/pedidos/direccion?q=via roma 10 → direcciones donde repartimos (buscador del reparto a domicilio):
// todo Salou y, de Cambrils, solo Vilafortuny. Cada portal vuelve con su zona y su pedido mínimo.
// Fuente: CartoCiudad, el callejero oficial del Instituto Geográfico Nacional (gratis, sin clave).
import { json, clean } from '../../_lib.js';
import { ZONA, ZONAS, reglas, zonaDe, zonaSalou, lugarDe } from '../../_pedidos.js';

const MENORES = new Set(['de', 'del', 'la', 'las', 'el', 'els', 'les', 'los', 'i', 'y', 'dels', 'en', 'a']);
const ARTICULO = /^(de|del|dels|de la|de les|de los|de las|de l['’]|d['’]|la|el|els|les|los|las|l['’]|en|na)$/i;
// «CALLE CARRILET (DEL), Salou» → «Calle del Carrilet» · «VIA ROMA 10, Salou» → «Via Roma 10»
// «AVINGUDA DIPUTACIO 150, Vilafortuny (Cambrils)» → «Avinguda Diputacio 150» · «AVENIDA DIPUTACIO (Cambrils)» → «Avenida Diputacio»
function bonito(a, muni) {
  let s = String(a || '').replace(/"/g, "'").trim(); // el callejero escribe «D"ALMANSA»
  if (muni) s = s.replace(new RegExp('\\s*\\(' + muni + '\\)\\s*$', 'i'), '');
  s = s.replace(/,[^,]*$/, '').trim();
  let art = '';
  // Entre paréntesis va el artículo («(DEL)») o una aclaración del callejero («(VILAFORTUNY)»), que se quita
  s = s.replace(/\s*\(([^)]+)\)/g, (_, x) => { if (ARTICULO.test(x.trim()) && !art) art = x.trim(); return ''; });
  const p = s.split(/\s+/);
  if (art && p.length > 1) p.splice(1, 0, art);
  return p.map((w, i) => { const l = w.toLowerCase(); return i && MENORES.has(l) ? l : l.replace(/(^|[-'’])(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/^([DL])(['’])/, (m, a, b) => (i ? a.toLowerCase() : a) + b); }).join(' ');
}

// Poblaciones de Cambrils donde sí repartimos (así las llama el callejero): sirve para las calles, que vienen sin coordenadas
const VILAFORTUNY = /^(vilafortuny|mas d.en bosc)$/i;

async function buscar(muni, q) {
  const url = 'https://www.cartociudad.es/geocoder/api/geocoder/candidates?limit=8&countrycodes=es&municipio_filter=' + encodeURIComponent(muni) + '&q=' + encodeURIComponent(q);
  const r = await fetch(url, { headers: { accept: 'application/json' }, cf: { cacheTtl: 86400, cacheEverything: true } });
  const lista = r.ok ? await r.json() : [];
  return (Array.isArray(lista) ? lista : []).filter(x => x.muni === muni);
}

export async function onRequestGet({ request, env }) {
  const q = clean(new URL(request.url).searchParams.get('q'), 120);
  if (q.length < 3) return json({ ok: true, resultados: [] });
  const r = reglas(env), vf = ZONAS.find(z => z.id === 'vf');
  const listas = await Promise.all(ZONA.municipios.map(m => buscar(m, q).catch(() => null)));
  if (listas.every(l => l === null)) return json({ ok: false, resultados: [], error: 'El buscador de direcciones no responde ahora mismo. Inténtalo otra vez o llámanos.' });
  const vistos = new Set();
  const resultados = listas.flatMap(l => l || []).map(x => {
    const salou = x.muni === 'Salou';
    if (x.type === 'callejero') {
      // De Cambrils solo las calles que pasan por Vilafortuny
      if (!salou && !String(x.poblacion || '').split(',').some(p => VILAFORTUNY.test(p.trim()))) return null;
      return { tipo: 'calle', texto: bonito(x.address, x.muni), cp: String(x.postalCode || '').split(' ')[0], lugar: salou ? 'Salou' : lugarDe(vf) };
    }
    if (x.type !== 'portal' || !x.lat || !x.lng) return null;
    // Un portal de Salou siempre se reparte (si el mapa lo deja justo fuera, cuenta como Salou); uno de Cambrils, solo dentro de Vilafortuny
    const z = zonaDe(r, x.lat, x.lng) || (salou ? zonaSalou(r) : null);
    if (!z || (!salou && z.id !== 'vf')) return null;
    return { tipo: 'portal', texto: bonito(x.address, x.muni), cp: x.postalCode || '', lat: Math.round(x.lat * 1e6) / 1e6, lng: Math.round(x.lng * 1e6) / 1e6, lugar: lugarDe(z), zona: z.id, minimo: z.minimo };
  }).filter(x => x && !vistos.has(x.tipo + x.texto + x.lugar) && vistos.add(x.tipo + x.texto + x.lugar))
    .sort((a, b) => (a.tipo === 'portal' ? 0 : 1) - (b.tipo === 'portal' ? 0 : 1)).slice(0, 10);
  return json({ ok: true, resultados }, 200, { 'cache-control': 'public, max-age=3600' });
}
