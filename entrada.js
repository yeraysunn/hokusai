// HOKUSAI · selector al entrar en la portada: domicilio, recoger o buffet.
// Discreto a propósito: tarjeta pequeña abajo, sin fondo oscuro ni bloquear el scroll.
// Sale una vez por visita; se esconde sola al bajar por la página; con la ✕ no vuelve en 3 días.
(function () {
  var SES = 'hokusai-entrada', NO = 'hokusai-entrada-no', DIAS = 3;
  try {
    if (sessionStorage.getItem(SES)) return;
    var no = +localStorage.getItem(NO) || 0;
    if (Date.now() - no < DIAS * 864e5) return;
  } catch (e) {}
  var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var el, abierta = false;

  var OPC = [
    { href: '/pedir/?modo=domicilio', ico: 'ph-moped', jp: 'デマエ', t: 'A DOMICILIO', s: 'Te lo llevamos', bg: '#FFE600', fg: '#141414' },
    { href: '/pedir/?modo=recoger', ico: 'ph-shopping-bag', jp: 'モチカエリ', t: 'RECOGER', s: 'Pásate a por él', bg: '#FAF3E3', fg: '#141414' },
    { href: '/reservar', ico: 'ph-bowl-food', jp: 'タベホーダイ', t: 'BUFFET', s: 'Reserva mesa', bg: '#D7263D', fg: '#FAF3E3' }
  ];

  function css() {
    var s = document.createElement('style');
    s.textContent =
      '.hk-ent{position:fixed;left:12px;right:12px;bottom:12px;z-index:90;max-width:520px;margin:0 auto;padding:12px 12px 12px;background:#FAF3E3;color:#141414;border:3px solid #141414;border-radius:10px;box-shadow:5px 5px 0 #141414;font-family:"DM Sans",system-ui,sans-serif;transform:translateY(calc(100% + 30px));transition:transform .45s cubic-bezier(.2,.9,.25,1.15)}' +
      '.hk-ent.on{transform:none}' +
      '.hk-ent__top{display:flex;align-items:center;gap:8px;margin:0 2px 10px}' +
      '.hk-ent__top small{font:900 11px "Noto Sans JP",sans-serif;letter-spacing:.12em;color:#D7263D}' +
      '.hk-ent__top b{font:400 20px/1 Anton,sans-serif;letter-spacing:.04em}' +
      '.hk-ent__x{margin-left:auto;width:36px;height:36px;flex:none;display:grid;place-items:center;background:none;border:2px solid #141414;border-radius:50%;color:#141414;font-size:16px;cursor:pointer}' +
      '.hk-ent__x:hover{background:#141414;color:#FAF3E3}' +
      '.hk-ent__g{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}' +
      '.hk-ent__o{position:relative;display:flex;flex-direction:column;align-items:flex-start;gap:2px;min-height:84px;padding:9px 10px;border:3px solid #141414;border-radius:8px;box-shadow:3px 3px 0 #141414;text-decoration:none;overflow:hidden;transition:transform .12s,box-shadow .12s}' +
      '.hk-ent__o:hover{transform:translate(-2px,-2px);box-shadow:5px 5px 0 #141414}' +
      '.hk-ent__o:active{transform:translate(2px,2px);box-shadow:1px 1px 0 #141414}' +
      '.hk-ent__o i{font-size:24px}' +
      '.hk-ent__o b{font:400 17px/1.05 Anton,sans-serif;letter-spacing:.04em}' +
      '.hk-ent__o span{font-size:12.5px;line-height:1.2;opacity:.85}' +
      '.hk-ent__o em{position:absolute;right:6px;top:4px;font:900 10px "Noto Sans JP",sans-serif;font-style:normal;writing-mode:vertical-rl;opacity:.35}' +
      '@media (max-width:360px){.hk-ent__o b{font-size:15px}.hk-ent__o span{font-size:11.5px}}' +
      '@media (prefers-reduced-motion:reduce){.hk-ent{transition:none}}';
    document.head.appendChild(s);
  }

  function crea() {
    css();
    el = document.createElement('aside');
    el.className = 'hk-ent';
    el.setAttribute('aria-label', 'Pedir o reservar en HOKUSAI');
    el.innerHTML = '<div class="hk-ent__top"><small>モード</small><b>ELIGE TU MODO</b>' +
      '<button type="button" class="hk-ent__x" aria-label="Cerrar">✕</button></div>' +
      '<div class="hk-ent__g">' + OPC.map(function (o) {
        return '<a class="hk-ent__o" href="' + o.href + '" style="background:' + o.bg + ';color:' + o.fg + '">' +
          '<em aria-hidden="true">' + o.jp + '</em><i class="ph-bold ' + o.ico + '" aria-hidden="true"></i><b>' + o.t + '</b><span>' + o.s + '</span></a>';
      }).join('') + '</div>';
    document.body.appendChild(el);
    el.querySelector('.hk-ent__x').onclick = function () {
      try { localStorage.setItem(NO, String(Date.now())); } catch (e) {}
      cierra();
    };
  }

  function abre() {
    if (abierta) return;
    try { sessionStorage.setItem(SES, '1'); } catch (e) {}
    if (!el) crea();
    abierta = true;
    requestAnimationFrame(function () { requestAnimationFrame(function () { el.classList.add('on'); }); });
    window.addEventListener('scroll', alBajar, { passive: true });
    document.addEventListener('keydown', alEsc);
  }
  function cierra() {
    if (!abierta) return;
    abierta = false;
    el.classList.remove('on');
    window.removeEventListener('scroll', alBajar);
    document.removeEventListener('keydown', alEsc);
    setTimeout(function () { if (el && !abierta) { el.remove(); el = null; } }, reduce ? 0 : 500);
  }
  // Al bajar más de media pantalla deja ver la web
  function alBajar() { if (window.scrollY > window.innerHeight * 0.5) cierra(); }
  function alEsc(e) { if (e.key === 'Escape') cierra(); }

  function inicio() {
    // Si está el aviso de cookies, espera a que lo respondan para no apilar dos avisos
    var c = window.hokusaiCookies;
    if (c && !c.get()) {
      window.addEventListener('hokusai-consent', function () { setTimeout(abre, 700); }, { once: true });
    } else setTimeout(abre, 1200);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', inicio); else inicio();
})();
