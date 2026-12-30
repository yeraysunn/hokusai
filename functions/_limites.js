// HOKUSAI · límite de intentos por IP (no crea ninguna ruta). La IP se guarda cifrada, nunca en claro, y se borra en 1 día.
let lista = false;
async function tabla(DB) {
  if (lista) return;
  await DB.prepare('CREATE TABLE IF NOT EXISTS limites (clave TEXT NOT NULL, momento INTEGER NOT NULL)').run();
  await DB.prepare('CREATE INDEX IF NOT EXISTS idx_limites ON limites(clave, momento)').run();
  lista = true;
}
async function claveDe(env, request, tipo) {
  const ip = request.headers.get('cf-connecting-ip') || 'local';
  const h = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(`hokusai-limite:${env.ADMIN_PASSWORD || ''}:${ip}`));
  return tipo + ':' + [...new Uint8Array(h)].slice(0, 12).map(b => b.toString(16).padStart(2, '0')).join('');
}
const ahora = () => Math.floor(Date.now() / 1000);

// ¿Ha llegado ya a «max» en los últimos «segundos»?
export async function superado(env, request, tipo, max, segundos) {
  await tabla(env.DB);
  const r = await env.DB.prepare('SELECT COUNT(*) n FROM limites WHERE clave=? AND momento>?').bind(await claveDe(env, request, tipo), ahora() - segundos).first();
  return r.n >= max;
}
// Reserva un intento ANTES de comprobar nada (así no se cuelan muchos a la vez). topes = [[máx, segundos, mensaje], …]
// → { id } o { error }. Con borrarIntento() se quita si al final era correcto.
export async function reservarIntento(env, request, tipo, topes) {
  await tabla(env.DB);
  const clave = await claveDe(env, request, tipo), t = ahora();
  const { id } = await env.DB.prepare('INSERT INTO limites (clave,momento) VALUES (?,?) RETURNING rowid AS id').bind(clave, t).first();
  for (const [max, segundos, error] of topes) {
    const { n } = await env.DB.prepare('SELECT COUNT(*) n FROM limites WHERE clave=? AND momento>?').bind(clave, t - segundos).first();
    if (n > max) { await borrarIntento(env, id); return { error }; }
  }
  return { id };
}
export const borrarIntento = (env, id) => env.DB.prepare('DELETE FROM limites WHERE rowid=?').bind(id).run();
export async function apuntar(env, request, tipo) {
  await tabla(env.DB);
  await env.DB.prepare('INSERT INTO limites (clave,momento) VALUES (?,?)').bind(await claveDe(env, request, tipo), ahora()).run();
  if (Math.random() < 0.02) await env.DB.prepare('DELETE FROM limites WHERE momento<?').bind(ahora() - 86400).run();
}
