// HOKUSAI · días que cambian el horario normal (normalmente: martes cerrado).
// Fechas YYYY-MM-DD. Lo mismo está copiado en Reservar.dc.html (calendario).
export const ABRE_EXTRA = ['2026-12-08'];   // martes que abrimos
export const CIERRA_EXTRA = ['2026-12-09']; // días que cerramos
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
export const esNocheNv = (fecha, hora) => fecha === NOCHEVIEJA && String(hora) >= '17:00';
