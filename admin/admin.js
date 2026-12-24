// HOKUSAI · utilidades del panel: llamadas a la API, avisos, barra de arriba y menú.
// El panel usa el diseño y la dinámica del de Hanaki (decisión de Yeray, 14-12-2026): menú abajo en el móvil y a la izquierda en el ordenador.
// Uso en cada página: <main class="wrap">…</main> y HK.header('reservas', 'Reservas').
(function () {
  var A = window.HK = {};
  A.esc = function (s) { return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]; }); };
  A.fmt = function (n) { return String(Math.round(Number(n) || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, '.'); };
  A.api = function (url, data, method) {
    return fetch(url, data || method ? { method: method || 'POST', headers: { 'content-type': 'application/json' }, body: data ? JSON.stringify(data) : undefined, cache: 'no-store' } : { cache: 'no-store' })
      .then(function (r) { return r.json().catch(function () { return { ok: false, error: 'Error de conexión' }; }); })
      .then(function (j) { if (j && j.login) { location.href = '/admin/?volver=' + encodeURIComponent(location.pathname + location.search); throw new Error('login'); } return j; });
  };

  // Aviso abajo (encima del menú). mal = en rojo
  var t;
  A.toast = function (msg, mal) {
    var el = document.getElementById('toast');
    if (!el) { el = document.createElement('div'); el.id = 'toast'; el.setAttribute('role', 'status'); document.body.appendChild(el); }
    el.textContent = msg; el.className = mal ? 'mal' : ''; el.hidden = false;
    el.style.animation = 'none'; void el.offsetWidth; el.style.animation = '';
    clearTimeout(t); t = setTimeout(function () { el.hidden = true; }, 3200);
  };

  var I = function (d) { return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>'; };
  // [id, enlace, nombre en el móvil, icono, nombre en el ordenador]
  var TABS = [
    ['reservas', '/admin/reservas/', 'Reservas', I('<rect x="3.5" y="5" width="17" height="15.5" rx="3.2"/><path d="M3.5 10.2h17M8 3v3.6M16 3v3.6"/><path d="M8.6 15.2l2.3 2.3 4.5-4.6"/>')],
    ['fidelidad', '/admin/fidelidad/', 'Tarjetas', I('<rect x="2.5" y="5" width="19" height="14" rx="3.2"/><path d="M12 8.6l1.1 2.2 2.4.4-1.7 1.7.4 2.4-2.2-1.1-2.2 1.1.4-2.4-1.7-1.7 2.4-.4z"/>')],
    ['carta', '/admin/carta/', 'Carta', I('<path d="M12 6.6C10.2 5.2 7.6 4.6 4 4.6v13.2c3.6 0 6.2.6 8 2 1.8-1.4 4.4-2 8-2V4.6c-3.6 0-6.2.6-8 2z"/><path d="M12 6.6v13.2"/>')],
    ['estadisticas', '/admin/estadisticas/', 'Stats', I('<path d="M4 20.2h16"/><path d="M7 16.4v-4.6M12 16.4V5.2M17 16.4V9.4" stroke-width="2.6"/>'), 'Estadísticas'],
    ['pedidos', '/admin/pedidos/', 'Pedidos', I('<path d="M5.2 8.4h13.6l-.9 10.4a2 2 0 0 1-2 1.8H8.1a2 2 0 0 1-2-1.8z"/><path d="M9 8.4V7a3 3 0 0 1 6 0v1.4"/><path d="M9.3 12.4a2.7 2.7 0 0 0 5.4 0"/>')],
    // Pedido apuntado a mano cuando llaman: abre la ficha de «Nuevo pedido por teléfono» en Pedidos
    ['manual', '/admin/pedidos/?manual=1', 'Manual', I('<path d="M5 4h3.2l1.6 4-2 1.3a11 11 0 0 0 6.9 6.9l1.3-2 4 1.6V19a1.6 1.6 0 0 1-1.7 1.6A16 16 0 0 1 3.4 5.7 1.6 1.6 0 0 1 5 4z"/>'), 'Pedido manual']
  ];
  var SALIR = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M9.5 4H6.5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h3"/><path d="M15 16l4-4-4-4M19 12H9.5"/></svg>';

  // Globo con las reservas por confirmar (de hoy y de otros días) en la pestaña Reservas
  A.pendientes = function (n) {
    try { sessionStorage.setItem('hk_pend', n || 0); } catch (e) {}
    document.querySelectorAll('nav.tabs a[data-t="reservas"]').forEach(function (a) {
      var g = a.querySelector('.globo');
      if (!n) { if (g) g.remove(); return; }
      if (!g) { g = document.createElement('span'); g.className = 'globo'; a.querySelector('.ic').appendChild(g); }
      g.textContent = n > 99 ? '99+' : n; g.setAttribute('aria-label', n + ' por confirmar');
    });
  };
  function pedirPendientes() {
    if (document.hidden) return;
    A.api('/api/admin/reservas').then(function (j) {
      if (j && j.ok) A.pendientes((j.resumen.pendientes || 0) + (j.otrasPendientes || []).reduce(function (s, o) { return s + o.n; }, 0));
    }).catch(function () {});
  }

  // Barra de arriba (logo, título, salir) y menú. actual = id de la pestaña de la página
  A.header = function (actual, titulo) {
    var main = document.querySelector('main') || document.body;
    main.insertAdjacentHTML('afterbegin',
      '<header class="cab"><a class="marca" href="/admin/"><img src="/assets/favicon.png" alt="Hokusai"></a><h1 class="tit">' + A.esc(titulo || 'Panel') + '</h1>' +
      '<div class="cab-acc"><button type="button" id="salir" title="Salir">' + SALIR + '<span>Salir</span></button></div></header>' +
      '<nav class="tabs" aria-label="Menú del panel"><a class="tb-marca" href="/admin/"><img src="/assets/favicon.png" alt=""><b>HOKUSAI</b></a>' + TABS.map(function (x) {
        var on = x[0] === actual;
        return '<a class="tb' + (on ? ' on' : '') + (x[0] === 'manual' ? ' manual' : '') + '" data-t="' + x[0] + '" href="' + x[1] + '"' + (on ? ' aria-current="page"' : '') + '>' +
          '<span class="ic">' + (on ? '<i class="pill"></i>' : '') + x[3] + '</span><span class="tx">' + (x[4] ? '<span class="tx-c">' + x[2] + '</span><span class="tx-l">' + x[4] + '</span>' : x[2]) + '</span></a>';
      }).join('') + '</nav>');
    document.getElementById('salir').onclick = function () { A.api('/api/admin/login', null, 'DELETE').then(function () { location.href = '/admin/'; }); };
    var n = 0; try { n = +sessionStorage.getItem('hk_pend') || 0; } catch (e) {}
    if (n) A.pendientes(n);
    if (actual !== 'reservas') { pedirPendientes(); setInterval(pedirPendientes, 60000); }
  };
})();
