// HOKUSAI · días que cambian el horario normal (normalmente: martes cerrado).
// Fechas YYYY-MM-DD. Lo mismo está copiado en Reservar.dc.html (calendario).
export const ABRE_EXTRA = ['2026-12-08', '2027-01-05'];   // martes que abrimos
export const CIERRA_EXTRA = ['2026-12-09', '2027-01-07']; // días que cerramos
// Días sin descanso (Yeray, 8-12-2026): además se puede reservar por la tarde, de 16:30 a 19:15 (cada 15 min)
export const SEGUIDO = ['2026-12-08'];
export const horaTardeExtra = (fecha, hora) => SEGUIDO.includes(fecha) && /^\d\d:(00|15|30|45)$/.test(hora) && hora >= '16:30' && hora <= '19:15';
export function cerrado(fecha) {
  if (CIERRA_EXTRA.includes(fecha)) return true;
  return new Date(fecha + 'T12:00:00Z').getUTCDay() === 2 && !ABRE_EXTRA.includes(fecha);
}

// Nochevieja: el 31 por la noche es el menú especial (32,95 € · de 3 a 8 años 15,95 €)
// y las últimas llegadas son a las 22:45. Lo mismo está en Reservar.dc.html.
export const NOCHEVIEJA = '2026-12-31';
export const NV_ULTIMA = '22:45';
// Noche del 31 completa (Yeray, 26-12-2026): la web ya no admite reservas esa noche. Para reabrir: false aquí y en Reservar.dc.html.
export const NV_COMPLETO = true;
// Quien se queda a las campanadas solo puede coger las mesas que quedan (el restaurante, 23-12-2026):
// una de 4 y una de 2 (la de 4 ya está reservada y la de 2 se quitó el 26-12-2026). Una reserva pendiente o confirmada ocupa la mesa; si se rechaza o cancela, vuelve a salir.
export const NV_MESAS = { 2: 0, 4: 1 };
export const NV_SI = m => `SE QUEDA A LAS CAMPANADAS · MESA DE ${m}`;
export const NV_NO = 'NO SE QUEDA A LAS CAMPANADAS (se va antes de las 12)';
export const mesaNv = n => n <= 2 ? 2 : n <= 4 ? 4 : 0;
export const NV_OCUPADAS = `SELECT COUNT(*) FROM reservas WHERE fecha='${NOCHEVIEJA}' AND hora>='17:00' AND estado IN ('pendiente','confirmada','llego') AND comentarios LIKE ?`;
export async function mesasNvLibres(env) {
  const out = {};
  for (const m of Object.keys(NV_MESAS)) {
    const n = await env.DB.prepare(`SELECT (${NV_OCUPADAS}) n`).bind(NV_SI(m) + '%').first();
    out[m] = Math.max(0, NV_MESAS[m] - n.n);
  }
  return out;
}
export const esNocheNv = (fecha, hora) => fecha === NOCHEVIEJA && String(hora) >= '17:00';
