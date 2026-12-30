// POST /api/admin/login {password} → cookie de sesión 30 días
// GET  /api/admin/login → ¿hay sesión?   ·   DELETE → cerrar sesión
import { json, body } from '../../_lib.js';
import { passwordOk, crearSesion, cerrarSesion, sesionOk } from '../../_admin.js';
import { reservarIntento, borrarIntento } from '../../_limites.js';

export async function onRequestPost({ request, env }) {
  if (!env.ADMIN_PASSWORD) return json({ ok: false, error: 'Falta configurar ADMIN_PASSWORD en Cloudflare.' }, 503);
  // Máximo 8 contraseñas fallidas cada 15 minutos por IP (y 60 al día)
  const intento = await reservarIntento(env, request, 'login', [
    [8, 900, 'Demasiados intentos fallidos. Espera 15 minutos y vuelve a probar.'],
    [60, 86400, 'Demasiados intentos fallidos hoy desde esta conexión. Prueba con los datos del móvil o mañana.']
  ]);
  if (intento.error) return json({ ok: false, error: intento.error }, 429);
  const d = await body(request);
  if (!(await passwordOk(env, d?.password))) {
    await new Promise(r => setTimeout(r, 1200)); // frena a quien prueba contraseñas
    return json({ ok: false, error: 'Contraseña incorrecta.' }, 401);
  }
  await borrarIntento(env, intento.id); // solo cuentan los fallidos
  return json({ ok: true }, 200, { 'set-cookie': await crearSesion(env) });
}
export async function onRequestGet({ request, env }) {
  return json({ ok: await sesionOk(request, env) });
}
export async function onRequestDelete() {
  return json({ ok: true }, 200, { 'set-cookie': cerrarSesion() });
}
