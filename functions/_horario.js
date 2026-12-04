// HOKUSAI · días que cambian el horario normal (normalmente: martes cerrado).
// Fechas YYYY-MM-DD. Lo mismo está copiado en Reservar.dc.html (calendario).
export const ABRE_EXTRA = ['2026-12-08'];   // martes que abrimos
export const CIERRA_EXTRA = ['2026-12-09']; // días que cerramos
export function cerrado(fecha) {
  if (CIERRA_EXTRA.includes(fecha)) return true;
  return new Date(fecha + 'T12:00:00Z').getUTCDay() === 2 && !ABRE_EXTRA.includes(fecha);
}
