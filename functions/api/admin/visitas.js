// GET /api/admin/visitas?dias=7|30|90 → movimientos: una fila por persona y día, con la hora a la que entra,
// de dónde viene, qué páginas mira y qué botones pulsa. Sin datos personales: el «visitante» cambia cada día.
import { json, ahoraMadrid, sumarDias } from '../../_lib.js';
import { columnasVisitas, horaMadrid } from '../../_visitas.js';

export async function onRequestGet({ request, env }) {
  await columnasVisitas(env.DB);
  const d = parseInt(new URL(request.url).searchParams.get('dias'));
  const dias = [7, 30, 90].includes(d) ? d : 7;
  const desde = sumarDias(ahoraMadrid().fecha, -(dias - 1));
  const { results } = await env.DB.prepare(
    'SELECT id, dia, visitante, pagina, origen, evento, creado, dispositivo, pais FROM visitas WHERE dia>=? ORDER BY id DESC LIMIT 3000').bind(desde).all();
  const grupos = new Map();
  for (const r of results.reverse()) { // de la más antigua a la más reciente
    const k = r.dia + '|' + r.visitante;
    let g = grupos.get(k);
    if (!g) grupos.set(k, g = { dia: r.dia, hora: horaMadrid(r.creado), origen: null, dispositivo: null, pais: null, paginas: [], acciones: [] });
    g.ultimo = r.id; g.hasta = horaMadrid(r.creado);
    g.dispositivo = g.dispositivo || r.dispositivo; g.pais = g.pais || r.pais;
    if (r.evento) { if (!g.acciones.includes(r.evento)) g.acciones.push(r.evento); }
    else {
      if (!g.origen && r.origen !== 'Interno') g.origen = r.origen;
      if (g.paginas[g.paginas.length - 1] !== r.pagina) g.paginas.push(r.pagina);
    }
  }
  const visitas = [...grupos.values()].sort((a, b) => b.ultimo - a.ultimo).slice(0, 100)
    .map(({ ultimo, ...g }) => ({ ...g, paginas: g.paginas.slice(0, 12) }));
  return json({ ok: true, dias, desde, visitas });
}
