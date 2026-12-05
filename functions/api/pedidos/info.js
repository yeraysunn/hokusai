// GET /api/pedidos/info → carta para llevar de hoy, horario y reglas del reparto (página /pedir)
import { json, ahoraMadrid } from '../../_lib.js';
import { cartaVigente, categorias, horario, pausado, reglas, PREP, LOCAL, ZONA, ZONAS, BOXES, MAX_BOXES } from '../../_pedidos.js';

export async function onRequestGet({ env }) {
  const [carta, pausa] = await Promise.all([cartaVigente(env), pausado(env)]);
  return json({
    ok: true, ...horario(ahoraMadrid(), pausa), prep: PREP, ...reglas(env),
    zona: ZONA.nombre, zonas: ZONAS, boxes: BOXES, maxBoxes: MAX_BOXES, local: LOCAL, telefono: env.TELEFONO || '622 01 59 96',
    categorias: categorias(carta),
    carta: carta.map(x => ({ id: x.id, cat: x.cat, num: x.num, nombre: x.nombre, largo: x.largo, desc: x.desc, al: x.al, precio: x.precio, foto: x.foto, icono: x.icono || '', bebida: x.bebida || 0, enBox: x.enBox || 0, agotado: x.agotado }))
  });
}
