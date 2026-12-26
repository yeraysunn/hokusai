// GET /api/reservas/disponibilidad?fecha=YYYY-MM-DD → horas completas ese día
import { json, err, clean, HORAS } from '../../_lib.js';
import { esNocheNv, NV_COMPLETO, NV_ULTIMA, NOCHEVIEJA, mesasNvLibres } from '../../_horario.js';

export async function onRequestGet({ request, env }) {
  const fecha = clean(new URL(request.url).searchParams.get('fecha'), 10);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(fecha)) return err('Fecha no válida.');
  const max = parseInt(env.MAX_PERSONAS_FRANJA || '40');
  const { results } = await env.DB.prepare(`SELECT hora, SUM(adultos+ninos) n FROM reservas WHERE fecha=? AND estado IN ('pendiente','confirmada') GROUP BY hora`).bind(fecha).all();
  const { results: cer } = await env.DB.prepare('SELECT hora FROM cierres WHERE fecha=?').bind(fecha).all();
  const nv = HORAS.filter(h => esNocheNv(fecha, h) && (NV_COMPLETO || h > NV_ULTIMA)); // Nochevieja: últimas llegadas 22:45
  const completas = [...new Set([...results.filter(x => x.n >= max).map(x => x.hora), ...cer.map(c => c.hora), ...nv])];
  const mesasNv = fecha === NOCHEVIEJA ? await mesasNvLibres(env) : undefined; // mesas que quedan para las campanadas
  return json({ ok: true, mesasNv, completas, libres: Object.fromEntries(results.map(x => [x.hora, Math.max(0, max - x.n)])) });
}
