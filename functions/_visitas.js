// HOKUSAI · estadísticas de la web: columnas añadidas después (24-12-2026) y ayudas de fecha

let listas = false;
// Añade «dispositivo» y «pais» a la tabla visitas la primera vez (las visitas de antes se quedan sin ese dato)
export async function columnasVisitas(DB) {
  if (listas) return;
  for (const c of ['dispositivo', 'pais']) {
    try { await DB.prepare(`ALTER TABLE visitas ADD COLUMN ${c} TEXT`).run(); }
    catch (e) { if (!/duplicate column/i.test(String(e && e.message))) throw e; }
  }
  listas = true;
}

export function dispositivoDe(ua) {
  if (/iPad|Tablet/i.test(ua)) return 'tablet';
  if (/Mobi|Android|iPhone/i.test(ua)) return 'movil';
  return 'ordenador';
}

// «creado» se guarda en UTC (YYYY-MM-DD HH:MM:SS) → hora de Madrid
const fmtHora = new Intl.DateTimeFormat('en-GB', { timeZone: 'Europe/Madrid', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
export const horaMadrid = creado => fmtHora.format(new Date(String(creado).replace(' ', 'T') + 'Z'));
