// GET  /api/admin/pedidos?fecha=YYYY-MM-DD → pedidos del día, resumen, pausa y estado de la impresora
// POST /api/admin/pedidos {id, accion, min?} → aceptar | rechazar | listo | entregado | deshacer | reimprimir
// POST /api/admin/pedidos {pausa: true|false} → deja de coger pedidos online por hoy / vuelve a cogerlos
import { json, err, body, clean, ahoraMadrid, fechaLarga, telefonoTxt } from '../../_lib.js';
import { accionPedido, lineas, pausado, horario, lugarPedido, porTelefono, TIEMPOS } from '../../_pedidos.js';

const ACCIONES = ['aceptar', 'rechazar', 'listo', 'entregado', 'deshacer', 'reimprimir'];

export async function onRequestGet({ request, env }) {
  const q = new URL(request.url).searchParams;
  const now = ahoraMadrid(), hoy = now.fecha;
  const fecha = /^\d{4}-\d{2}-\d{2}$/.test(q.get('fecha') || '') ? q.get('fecha') : hoy;
  const [ped, visto, cola] = await env.DB.batch([
    env.DB.prepare('SELECT * FROM pedidos WHERE fecha=? ORDER BY id DESC').bind(fecha),
    env.DB.prepare(`SELECT CAST(strftime('%s','now') - strftime('%s',valor) AS INTEGER) seg FROM ajustes WHERE clave='impresora_visto'`),
    env.DB.prepare(`SELECT COUNT(*) n FROM pedidos WHERE impreso IS NULL AND fecha=?`).bind(hoy)
  ]);
  const pedidos = ped.results.map(p => ({
    id: p.id, tipo: p.tipo, estado: p.estado, hora: p.hora, hora_lista: p.hora_lista, nombre: p.nombre, tel: telefonoTxt(p.telefono), email: p.email,
    direccion: p.direccion, notas_dir: p.notas_dir, lugar: p.tipo === 'domicilio' ? lugarPedido(p) : '', lat: p.lat, lng: p.lng, comentarios: p.comentarios, pago: p.pago, cambio: p.cambio,
    items: lineas(p), subtotal: p.subtotal, descuento: p.descuento || 0, envio: p.envio, total: p.total, impreso: p.impreso, creado: p.creado, gestionado_por: p.gestionado_por, telefonico: porTelefono(p) ? 1 : 0
  }));
  const hechos = pedidos.filter(p => ['aceptado', 'listo', 'entregado'].includes(p.estado));
  const pausa = await pausado(env);
  return json({
    ok: true, fecha, fechaTxt: fechaLarga(fecha), hoy, pedidos, tiempos: TIEMPOS, pausa, abierta: horario(now, pausa).abierta,
    resumen: {
      pedidos: hechos.length, importe: hechos.reduce((s, p) => s + p.total, 0),
      pendientes: pedidos.filter(p => p.estado === 'pendiente').length,
      domicilio: hechos.filter(p => p.tipo === 'domicilio').length, recoger: hechos.filter(p => p.tipo !== 'domicilio').length
    },
    // La impresora «está viva» si el programa del TPV ha preguntado por tickets hace menos de 2 minutos
    impresora: { configurada: !!env.IMPRESORA_KEY, segundos: visto.results[0]?.seg ?? null, cola: cola.results[0].n }
  });
}

export async function onRequestPost({ request, env }) {
  const d = await body(request);
  if (!d) return err('Petición no válida.');
  if ('pausa' in d) {
    if (d.pausa) await env.DB.prepare(`INSERT INTO ajustes (clave,valor) VALUES ('pedidos_pausa',?) ON CONFLICT(clave) DO UPDATE SET valor=excluded.valor`).bind(ahoraMadrid().fecha).run();
    else await env.DB.prepare(`DELETE FROM ajustes WHERE clave='pedidos_pausa'`).run();
    return json({ ok: true, pausa: !!d.pausa });
  }
  const id = parseInt(d.id), accion = clean(d.accion, 20);
  if (!id || !ACCIONES.includes(accion)) return err('Acción no válida.');
  const r = await accionPedido(env, id, accion, 'Panel', d.min);
  return r.ok ? json({ ok: true, estado: r.pedido.estado, msg: r.msg }) : err(r.error, 409);
}
