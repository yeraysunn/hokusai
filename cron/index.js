// HOKUSAI · reloj de los recordatorios de redes (ver wrangler.toml)
export default {
  async scheduled(event, env, ctx) {
    ctx.waitUntil(fetch(env.TICK_URL, { method: 'POST', headers: { 'x-key': env.RECORDATORIOS_KEY || '' } })
      .then(r => r.text()).then(t => console.log('tick', t)).catch(e => console.log('tick error', e && e.message)));
  }
};
