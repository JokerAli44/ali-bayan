/* ============================================================
   router.js — app bar, tab bar, routing, boot
   ============================================================ */
(function (A) {
  'use strict';
  var Q = window.Q, $ = Q.$, $$ = Q.$$, ar = Q.ar, esc = Q.esc;

  var barCfg = { home: true };

  var TABS = [
    { id: 'home', href: '#/', label: 'الرئيسية', note: 'البداية', icon: 'fihrist' },
    { id: 'index', href: '#/index', label: 'المصحف', note: 'اقرأ', icon: 'book' },
    { id: 'saved', href: '#/saved', label: 'المحفوظات', note: 'لك', icon: 'bookmark' },
    { id: 'settings', href: '#/settings', label: 'الإعدادات', note: 'اضبط', icon: 'gear' }
  ];
  var activeTab = 'home';

  // the bar is a printed register: one cell per section, an icon and a word
  // for each, and a brass bead that points at the cell he is standing in
  function tabLinks(active) {
    return TABS.map(function (it) {
      return '<a class="tab" href="' + it.href + '"' + (it.id === active ? ' aria-current="page"' : '') +
        ' aria-label="' + esc(it.label) + '">' +
        '<i class="tab__bead" aria-hidden="true"></i>' +
        '<span class="tab__ic" aria-hidden="true">' + (Q.icons[it.icon] || '') + '</span>' +
        '<span class="tab__lb">' + esc(it.label) + '</span>' +
        '</a>';
    }).join('');
  }
  function navLinks(active) {
    return TABS.map(function (it) {
      return '<a href="' + it.href + '"' + (it.id === active ? ' aria-current="page"' : '') + '>' +
        it.label + '</a>';
    }).join('');
  }

  A.bar = function (cfg) {
    barCfg = cfg || { home: true };
    var bar = document.getElementById('bar');
    var actions = '';
    if (barCfg.home) {
      actions = '<a class="iconbtn" href="#/search" aria-label="بحث" title="بحث">' + Q.icons.search + '</a>' +
        '<button class="iconbtn" type="button" data-open-settings aria-label="الإعدادات" title="الإعدادات">' + Q.icons.gear + '</button>';
    } else {
      var list = barCfg.actions || [];
      var hasSettings = false;
      list.forEach(function (a) {
        if (a.act === 'settings') hasSettings = true;
        actions += '<button class="iconbtn" type="button" data-bar-act="' + a.act + '" aria-label="' + esc(a.label) + '" title="' + esc(a.label) + '">' + a.icon + '</button>';
      });
      if (!hasSettings) {
        actions += '<button class="iconbtn" type="button" data-open-settings aria-label="الإعدادات" title="الإعدادات">' + Q.icons.gear + '</button>';
      }
    }
    var back = (!barCfg.home && barCfg.back)
      ? '<a class="iconbtn iconbtn--plain" href="' + barCfg.back + '" aria-label="رجوع">' + Q.icons.back + '</a>'
      : '';
    bar.innerHTML = '<div class="bar__in">' + back +
      '<div class="bar__t"><h1 class="bar__title">' + esc(barCfg.title || 'القرآن الكريم') + '</h1>' +
      '<p class="bar__sub">' + esc(barCfg.sub || 'مصحف · تفسير · تلاوة') + '</p></div>' +
      '<nav class="topnav" aria-label="أقسام التطبيق">' + navLinks(activeTab) + '</nav>' +
      actions + '</div>';
    $$('[data-open-settings]', bar).forEach(function (b) {
      b.addEventListener('click', function () { A.openSettingsSheet(); });
    });
    bar.onclick = null;
  };

  A.barRefresh = function () { A.bar(barCfg); };

  A.tabs = function (active) {
    activeTab = active || 'home';
    document.getElementById('tabsIn').innerHTML = tabLinks(activeTab);
    var tn = document.querySelector('#bar .topnav');
    if (tn) tn.innerHTML = navLinks(activeTab);
  };

  function parse() {
    var h = location.hash.replace(/^#\/?/, '');
    var qs = '', qi = h.indexOf('?');
    if (qi !== -1) { qs = h.slice(qi + 1); h = h.slice(0, qi); }
    var params = {};
    qs.split('&').forEach(function (kv) {
      if (!kv) return;
      var p = kv.split('=');
      params[decodeURIComponent(p[0])] = decodeURIComponent((p[1] || '').replace(/\+/g, ' '));
    });
    return { parts: h.split('/').filter(Boolean), params: params };
  }

  var current = null;

  // after a view has painted: order the entrance, start the counters, then
  // hand the ornaments their one-shot draw (first paint of a screen only)
  var animTimer = null;
  function settle(p, key) {
    Promise.resolve(p).then(function () {
      var main = document.getElementById('main');
      Q.stagger(main);
      if (A.afterRoute) A.afterRoute(key);
      Q.bindCounts(main);
      Q.observeReveal(main);
      clearTimeout(animTimer);
      if (Q.fresh(key)) {
        main.dataset.anim = '1';
        animTimer = setTimeout(function () { main.dataset.anim = '0'; }, 1200);
      } else {
        main.dataset.anim = '0';
      }
    }).catch(function () {});
  }

  A.route = function () {
    var r = parse();
    // a sheet or a help note never survives a page change
    var staleTip = document.querySelector('.tip');
    if (staleTip) staleTip.remove();
    if (Q.closeSheet) Q.closeSheet(true); // a page change closes it silently, no history games
    var main = document.getElementById('main');
    main.classList.remove('page-in', 'no-top');
    void main.offsetWidth;
    main.classList.add('page-in');
    window.scrollTo(0, 0);
    current = r;
    var key = (r.parts[0] || 'home') + (r.parts[0] === 's' ? '/' + (r.parts[1] || '') : '');

    if (r.parts[0] === 's' && r.parts[1]) {
      var n = parseInt(r.parts[1], 10);
      if (n >= 1 && n <= 114) {
        if (r.params.mode === 'tafsir' || r.params.mode === 'mushaf') Q.setSetting('mode', r.params.mode);
        var a = r.parts[2] ? parseInt(r.parts[2], 10) : 0;
        settle(A.viewReader(n, a > 0 ? a : 0), key);
        return;
      }
    }
    if (r.parts[0] === 'p') { settle(A.viewPage(r.parts[1]), key); return; }
    if (r.parts[0] === 'index') { settle(A.viewIndex(r.params.tab), key); return; }
    if (r.parts[0] === 'saved') { settle(A.viewSaved(r.params.tab), key); return; }
    if (r.parts[0] === 'settings') { settle(A.viewSettings(), key); return; }
    if (r.parts[0] === 'search') { settle(A.viewSearch(r.params.q || ''), key); return; }
    if (r.parts[0] === 'guide') { settle(A.viewGuide(), key); return; }
    if (r.parts[0] === 'khatma') { settle(A.viewKhatma(), key); return; }
    settle(A.viewHome(), key);
  };

  A.refreshReader = function () {
    if (current && current.parts[0] === 's') {
      var n = parseInt(current.parts[1], 10);
      A.viewReader(n, A.getReaderAyah ? A.getReaderAyah() : 0);
    }
  };

  window.addEventListener('hashchange', A.route);

  /* ---------------- mini player buttons ---------------- */

  document.getElementById('pPlay').addEventListener('click', function () { Q.audio.toggle(); });
  document.getElementById('pPrev').addEventListener('click', function () { Q.audio.step(-1); });
  document.getElementById('pNext').addEventListener('click', function () { Q.audio.step(1); });
  document.getElementById('pClose').addEventListener('click', function () { Q.audio.stop(); });
  document.getElementById('pPlay').innerHTML = Q.icons.play;
  document.getElementById('pPrev').innerHTML = Q.icons.prev;
  document.getElementById('pNext').innerHTML = Q.icons.next;
  document.getElementById('pClose').innerHTML = Q.icons.close;

  /* ---------------- boot ---------------- */

  Q.applyTheme();
  Q.applySize();
  A.route();

  if (Q.bindPlayerCtl) Q.bindPlayerCtl();

  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost' || location.hostname === '127.0.0.1')) {
    // a shipped fix must never sit invisible on the phone: the worker checks
    // for a new build on every open, and when it takes over the page reloads
    // once, by itself, so what he sees is the build that was shipped
    var hadWorker = !!navigator.serviceWorker.controller;
    var reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', function () {
      if (!hadWorker || reloaded) return;
      reloaded = true;
      location.reload();
    });
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).then(function (reg) {
      if (reg && reg.update) reg.update().catch(function () {});
    }).catch(function () {});
  }
})(window.App);
