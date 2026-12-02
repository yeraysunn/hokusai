// GET  /api/pedidos/estado?t=TOKEN → estado del pedido (página de seguimiento del cliente)
// POST /api/pedidos/estado {t, accion:'cancelar'} → el cliente lo cancela (solo mientras está pendiente)
import { json, err, body, clean } from '../../_lib.js';
import { pedidoPublico, refrescarPedido, LOCAL } from '../../_pedidos.js';

export async function onRequestGet({ request, env }) {
  const t = clean(new URL(request.url).searchParams.get('t'), 40);
  if (!t) return err('Falta el enlace del pedido.');
  const p = await env.DB.prepare('SELECT * FROM pedidos WHERE token=?').bind(t).first();
  if (!p) return err('No encontramos este pedido.', 404);
  return json({ ok: true, pedido: pedidoPublico(p), local: LOCAL, telefono: env.TELEFONO || '622 01 59 96' });
}

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  const t = clean(d?.t, 40);
  if (!t || d.accion !== 'cancelar') return err('Petición no válida.');
  const p = await env.DB.prepare('SELECT * FROM pedidos WHERE token=?').bind(t).first();
  if (!p) return err('No encontramos este pedido.', 404);
  const tel = env.TELEFONO || '622 01 59 96';
  if (p.estado !== 'pendiente') return err(p.estado === 'cancelado' ? 'Este pedido ya está cancelado.' : `Ya lo estamos preparando: para cambiarlo llámanos al ${tel}.`, 409);
  // Si el ticket ya había salido por la impresora, vuelve a salir marcado como ANULADO
  const r = await env.DB.prepare(`UPDATE pedidos SET estado='cancelado', gestionado_por='el cliente', impreso=CASE WHEN impreso IS NULL THEN datetime('now') ELSE NULL END WHERE id=? AND estado='pendiente'`).bind(p.id).run();
  if (!r.meta.changes) return err(`Ya lo estamos preparando: para cambiarlo llámanos al ${tel}.`, 409);
  const np = { ...p, estado: 'cancelado', gestionado_por: 'el cliente' };
  await refrescarPedido(env, np);
  return json({ ok: true, pedido: pedidoPublico(np) });
}
