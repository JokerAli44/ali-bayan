/* ============================================================
   core.js — shared state, data, audio, sheets, share image
   ============================================================ */
window.Q = (function () {
  'use strict';

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var AR = '٠١٢٣٤٥٦٧٨٩';
  function ar(n) { return String(n).replace(/[0-9]/g, function (d) { return AR[+d]; }); }
  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }
  function norm(s) {
    return String(s || '')
      .replace(/[\u0610-\u061A\u064B-\u065F\u0670\u06D6-\u06ED\u08D3-\u08FF\u0640]/g, '')
      .replace(/\u0622|\u0623|\u0625|\u0671/g, '\u0627')
      .replace(/\u0624/g, '\u0648').replace(/\u0626|\u06CC/g, '\u064A')
      .replace(/\u0621/g, '')
      .replace(/[^\u0621-\u064A\s]/g, ' ')
      .replace(/\s+/g, ' ').trim();
  }
  function pad3(n) { return String(n).padStart(3, '0'); }
  function stripTags(html) {
    var d = document.createElement('div');
    d.innerHTML = html || '';
    var t = d.textContent || '';
    if (t.indexOf('<') !== -1) {
      // source text can carry escaped markup ('&lt;span&gt;'); decode once more
      var d2 = document.createElement('div');
      d2.innerHTML = t;
      t = d2.textContent || '';
    }
    return t.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
  }
  function store(k, fb) {
    try { var v = localStorage.getItem(k); return v === null ? fb : v; } catch (e) { return fb; }
  }
  function save(k, v) { try { localStorage.setItem(k, String(v)); } catch (e) {} }
  function drop(k) { try { localStorage.removeItem(k); } catch (e) {} }

  function loadJSON(k, fb) {
    try { var v = JSON.parse(localStorage.getItem(k)); return v == null ? fb : v; } catch (e) { return fb; }
  }

  var J = {
    read: loadJSON,
    write: function (k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch (e) {} }
  };

  /* ---------------- state ---------------- */

  var SIZES = [0.85, 1, 1.15, 1.3, 1.5];
  var state = {
    meta: null,
    surahs: null,
    juz: null,
    cache: new Map(),
    search: null,
    settings: {
      theme: document.documentElement.dataset.theme || 'day',
      ornament: store('q.ornament', 'rich'),
      frame: store('q.frame', '1'),
      size: Number(store('q.size', '1')) || 1,
      mode: store('q.mode', 'mushaf'),
      tafsir: store('q.tafsir', 'muyassar'),
      reciter: store('q.reciter', 'shuraim'),
      help: store('q.help', '1'),
      style: store('q.style', 'uthmani'),
      tajweed: (store('q.tajweed', '0') === '1' || store('q.tajweed', 'false') === 'true' ? true : (store('q.tajweed', '0') === 'true'))
    },
    last: J.read('q.last', null),
    bookmarks: J.read('q.bookmarks', []),
    notes: J.read('q.notes', {})
  };
  if (!Array.isArray(state.bookmarks)) state.bookmarks = [];
  if (!state.notes || typeof state.notes !== 'object') state.notes = {};
  if (SIZES.indexOf(state.settings.size) === -1) state.settings.size = 1;
  if (state.settings.mode !== 'tafsir') state.settings.mode = 'mushaf';
  if (['uthmani', 'indopak', 'simple'].indexOf(state.settings.style) === -1) state.settings.style = 'uthmani';

  var THEMES = [
    { id: 'day', label: 'نهاري', note: 'ورق فاتح وحبر دافئ' },
    { id: 'warm', label: 'ورقي دافئ', note: 'ورق مائل للأصفر' },
    { id: 'night', label: 'ليلي', note: 'خلفية داكنة هادية' },
    { id: 'contrast', label: 'تباين عالٍ', note: 'أوضح قراءة ممكنة' }
  ];
  var THEME_IDS = ['day', 'warm', 'night', 'contrast'];
  var ORNAMENTS = [
    { id: 'simple', label: 'بسيط', note: 'خطوط رفيعة فقط' },
    { id: 'rich', label: 'غني', note: 'زخرفة كاملة' }
  ];
  function applyTheme() {
    var t = THEME_IDS.indexOf(state.settings.theme) === -1 ? 'day' : state.settings.theme;
    var root = document.documentElement;
    root.dataset.theme = t;
    root.dataset.mode = (t === 'night') ? 'dark' : 'light';
    var m = document.querySelector('meta[name="theme-color"]');
    if (m) m.setAttribute('content', t === 'night' ? '#0c1613' : (t === 'warm' ? '#f3e8d2' : (t === 'contrast' ? '#ffffff' : '#0d4436')));
    applyOrnament();
  }
  function applyOrnament() {
    var root = document.documentElement;
    root.dataset.orn = state.settings.ornament === 'simple' ? 'simple' : 'rich';
    root.dataset.frame = String(state.settings.frame) === '0' ? 'off' : 'on';
  }
  function setOrnament(v) { state.settings.ornament = v; save('q.ornament', v); applyOrnament(); }
  function setFrame(v) { state.settings.frame = v ? '1' : '0'; save('q.frame', state.settings.frame); applyOrnament(); }
  function applySize() {
    document.documentElement.style.setProperty('--q-scale', state.settings.size);
  }
  var themeTimer = null;
  function setTheme(t) {
    state.settings.theme = t; save('q.theme', t);
    if (!motionOK()) { applyTheme(); return; }
    // a snapshot cross-fade of the whole palette: no colour passes through mud
    if (document.startViewTransition) {
      try { document.startViewTransition(applyTheme); return; } catch (e) {}
    }
    var root = document.documentElement;
    root.classList.add('theming');
    applyTheme();
    clearTimeout(themeTimer);
    themeTimer = setTimeout(function () { root.classList.remove('theming'); }, 440);
  }
  function toggleTheme() { setTheme(state.settings.theme === 'night' ? 'day' : 'night'); }
  function stepSize(dir) {
    var i = SIZES.indexOf(state.settings.size);
    if (i === -1) i = 1;
    i = Math.min(SIZES.length - 1, Math.max(0, i + dir));
    state.settings.size = SIZES[i];
    save('q.size', state.settings.size);
    applySize();
  }
  function setSetting(k, v) {
    state.settings[k] = v;
    save('q.' + k, k === 'tajweed' ? (v ? '1' : '0') : v);
  }

  /* ---------------- data ---------------- */

  async function getJSON(path) {
    var res = await fetch(path, { cache: 'force-cache' });
    if (!res.ok) throw new Error('HTTP ' + res.status + ' — ' + path);
    return res.json();
  }
  async function getMeta() {
    if (state.meta) return state.meta;
    var d = await getJSON('data/surahs.json');
    state.meta = d; state.surahs = d.surahs;
    try { await getPages(); } catch (e) {}     // the ward is counted in pages
    return d;
  }
  async function getJuz() {
    if (state.juz) return state.juz;
    state.juz = await getJSON('data/juz.json');
    return state.juz;
  }
  async function getSurah(n) {
    if (state.cache.has(n)) return state.cache.get(n);
    var d = await getJSON('data/surah/' + pad3(n) + '.json');
    if (!d || !d.verses || !d.verses.length) throw new Error('empty surah payload');
    state.cache.set(n, d);
    return d;
  }

  /* ---------------- text editions + tajweed ---------------- */

  var STYLES = [
    { id: 'uthmani', label: 'عثماني', note: 'الرسم العثماني — خط أميري قرآن', font: 'Amiri Quran', file: 'fonts/amiri-quran-0.woff2' },
    { id: 'indopak', label: 'إندوباك', note: 'رسم إندوباك — خط شهرزاد', font: 'Scheherazade New', file: 'fonts/scheherazade-400.woff2' },
    { id: 'simple', label: 'مبسّط', note: 'إملائي مبسّط — خط نسخ', font: 'Noto Naskh Arabic', file: 'fonts/naskh-400.woff2' }
  ];
  function styleInfo(id) {
    for (var i = 0; i < STYLES.length; i++) if (STYLES[i].id === id) return STYLES[i];
    return STYLES[0];
  }

  var edCache = new Map(), tjCache = new Map();
  async function getEdition(n, style) {
    style = style || state.settings.style;
    if (style === 'uthmani') {
      var su = await getSurah(n);
      return { n: n, v: su.verses.map(function (x) { return x.text; }) };
    }
    var k = style + ':' + n;
    if (edCache.has(k)) return edCache.get(k);
    var d = await getJSON('data/edition/' + style + '/' + pad3(n) + '.json');
    if (!d || !d.v || !d.v.length) throw new Error('empty edition payload');
    edCache.set(k, d);
    return d;
  }
  async function getTajweed(n) {
    if (tjCache.has(n)) return tjCache.get(n);
    var d = await getJSON('data/tajweed/' + pad3(n) + '.json');
    if (!d || !d.v || !d.v.length) throw new Error('empty tajweed payload');
    tjCache.set(n, d);
    return d;
  }

  // rule codes come from the source markup (alquran.cloud quran-tajweed);
  // nothing here classifies a letter, it only names and colours a given code
  var TAJWEED = {
    h: { label: 'همزة الوصل', color: '#8b8270', ghost: 1 },
    l: { label: 'لام شمسية', color: '#8b8270', ghost: 1 },
    s: { label: 'حرف زائد لا يُنطق', color: '#8b8270', ghost: 1 },
    n: { label: 'مدّ طبيعي (حركتان)', color: '#537fff' },
    p: { label: 'مدّ جائز (بدل / عارض)', color: '#4050ff' },
    o: { label: 'مدّ واجب (متصل / منفصل)', color: '#2144c1' },
    m: { label: 'مدّ لازم', color: '#000ebd' },
    q: { label: 'قلقلة', color: '#dd0008' },
    f: { label: 'إخفاء', color: '#9400a8' },
    c: { label: 'إخفاء شفوي', color: '#d500b7' },
    w: { label: 'إدغام شفوي', color: '#58b800' },
    i: { label: 'إقلاب', color: '#26bffd' },
    a: { label: 'إدغام بغنة', color: '#169200' },
    u: { label: 'إدغام بغير غنة', color: '#0f6b00' },
    d: { label: 'إدغام متجانسين', color: '#7a7a7a' },
    g: { label: 'غنة', color: '#ff7e1e' }
  };
  var TAJWEED_ORDER = ['n', 'p', 'o', 'm', 'q', 'g', 'f', 'c', 'w', 'i', 'a', 'u', 'd', 'h', 'l', 's'];

  function tajweedHtml(markup) {
    var i = 0;
    function parse() {
      var out = '';
      while (i < markup.length) {
        var ch = markup.charAt(i);
        if (ch === ']') { i++; return out; }
        if (ch === '[') {
          i++;
          var code = markup.charAt(i); i++;
          if (markup.charAt(i) === ':') { while (i < markup.length && markup.charAt(i) !== '[') i++; }
          if (markup.charAt(i) !== '[') continue;
          i++;
          var inner = parse();
          out += TAJWEED[code]
            ? '<span class="tj tj-' + code + '">' + inner + '</span>'
            : inner;
        } else { out += esc(ch); i++; }
      }
      return out;
    }
    return parse();
  }

  /* ---------------- offline pack ---------------- */

  var OFFLINE_CACHE = 'quran-offline-v1';
  var SHELL_FILES = [
    './', 'index.html', 'css/style.css',
    'js/core.js', 'js/views.js', 'js/reader.js', 'js/router.js',
    'data/surahs.json', 'data/juz.json', 'data/search.json',
    'fonts/amiri-quran-0.woff2',
    'fonts/scheherazade-400.woff2', 'fonts/naskh-400.woff2', 'fonts/naskh-600.woff2',
    'fonts/plex-400.woff2', 'fonts/plex-500.woff2', 'fonts/plex-600.woff2'
  ];

  function offlineInfo() {
    var m = J.read('q.offline', null);
    return m && m.files ? m : null;
  }
  async function hasOfflineCache() {
    if (!('caches' in window)) return false;
    try { return !!(await caches.has(OFFLINE_CACHE)); } catch (e) { return false; }
  }
  async function clearOffline() {
    if ('caches' in window) { try { await caches.delete(OFFLINE_CACHE); } catch (e) {} }
    drop('q.offline');
  }

  async function downloadOffline(onProgress) {
    if (!('caches' in window)) throw new Error('المتصفح لا يدعم التخزين دون اتصال');
    var style = state.settings.style;
    var files = SHELL_FILES.slice();
    for (var i = 1; i <= 114; i++) {
      files.push('data/surah/' + pad3(i) + '.json');                       // نص + تفسير
      if (style !== 'uthmani') files.push('data/edition/' + style + '/' + pad3(i) + '.json');
      if (state.settings.tajweed) files.push('data/tajweed/' + pad3(i) + '.json');
    }
    var cache = await caches.open(OFFLINE_CACHE);
    var bytes = 0, done = 0, failed = 0;
    for (var f = 0; f < files.length; f++) {
      var url = new URL(files[f], location.href).href;
      try {
        var res = await fetch(url, { cache: 'no-store' });
        if (!res.ok) throw new Error('HTTP ' + res.status);
        var buf = await res.clone().arrayBuffer();
        bytes += buf.byteLength;
        await cache.put(url, res);
      } catch (e) { failed++; }
      done++;
      if (onProgress) onProgress({ done: done, total: files.length, bytes: bytes, failed: failed });
    }
    if (failed > files.length / 4) throw new Error('تعذّر تحميل ' + failed + ' ملفًا');
    var info = { style: style, tajweed: state.settings.tajweed, files: files.length - failed,
                 bytes: bytes, at: new Date().toISOString() };
    J.write('q.offline', info);
    return info;
  }

  function fmtBytes(b) {
    if (!b) return '٠';
    if (b < 1048576) return ar(Math.round(b / 1024)) + ' كيلوبايت';
    return ar((b / 1048576).toFixed(1)).replace('.', '٫') + ' ميجابايت';
  }


  async function getSearch() {
    if (state.search) return state.search;
    state.search = await getJSON('data/search.json');
    return state.search;
  }
  function surahMeta(n) { return (state.surahs && state.surahs[n - 1]) || null; }
  function surahName(n) { var s = surahMeta(n); return s ? s.name : ar(n); }
  function offset(n) { var s = surahMeta(n); return s ? s.offset : 0; }
  function key(s, a) { return s + ':' + a; }

  /* ---------------- bookmarks + notes ---------------- */

  function isSaved(s, a) {
    return state.bookmarks.some(function (b) { return b.s === s && b.a === a; });
  }
  function toggleSave(s, a) {
    if (isSaved(s, a)) {
      state.bookmarks = state.bookmarks.filter(function (b) { return !(b.s === s && b.a === a); });
      J.write('q.bookmarks', state.bookmarks);
      return false;
    }
    state.bookmarks.unshift({ s: s, a: a, ts: Date.now() });
    state.bookmarks = state.bookmarks.slice(0, 300);
    J.write('q.bookmarks', state.bookmarks);
    return true;
  }
  function noteOf(s, a) { return state.notes[key(s, a)] || null; }
  function saveNote(s, a, text) {
    var k = key(s, a);
    text = (text || '').trim();
    if (!text) { delete state.notes[k]; }
    else { state.notes[k] = { text: text, ts: Date.now() }; }
    J.write('q.notes', state.notes);
  }
  function notesCount() { return Object.keys(state.notes).length; }
  function setLast(s, a) {
    state.last = { s: s, a: a };
    J.write('q.last', state.last);
  }

  /* ---------------- icons ---------------- */

  var I = {
    fihrist: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4" stroke-linecap="round"><path d="M6.2 5v14.2"/><path d="M10 7.4h9.2M10 12h9.2M10 16.6h6.4"/><path d="M6.2 3.2l1.5 1.6-1.5 1.6-1.5-1.6z" fill="currentColor" stroke="none"/></svg>',
    book: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v13a1.6 1.6 0 0 0-1.6-1.6H4Z"/><path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v13a1.6 1.6 0 0 1 1.6-1.6H20Z"/></svg>',
    search: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round"><circle cx="11" cy="11" r="6.3"/><path d="M16 16l4.2 4.2"/></svg>',
    bookmark: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 4h11v16.5L12 16.4l-5.5 4.1Z"/></svg>',
    bookmarkOn: '<svg viewBox="0 0 24 24" fill="currentColor" stroke="currentColor" stroke-width="1.4" stroke-linejoin="round"><path d="M6.5 4h11v16.5L12 16.4l-5.5 4.1Z"/></svg>',
    note: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M5 4.5h14v10L14.5 19H5Z"/><path d="M14.5 19v-4.5H19"/><path d="M8.5 9h7M8.5 12.5h4"/></svg>',
    sliders: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M4 8.5h8.4M17.6 8.5H20M4 15.5h2.4M11.6 15.5H20"/><circle cx="15" cy="8.5" r="2.2"/><circle cx="9" cy="15.5" r="2.2"/></svg>',
    share: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 15.5V4"/><path d="M8 8l4-4 4 4"/><path d="M5.5 13v6.5h13V13"/></svg>',
    play: '<svg viewBox="0 0 24 24" fill="currentColor"><path d="M8 5.2v13.6L19 12Z"/></svg>',
    pause: '<svg viewBox="0 0 24 24" fill="currentColor"><rect x="7" y="5" width="3.6" height="14" rx="1"/><rect x="13.4" y="5" width="3.6" height="14" rx="1"/></svg>',
    next: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
    prev: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6l6 6-6 6"/></svg>',
    close: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"><path d="M6 6l12 12M18 6L6 18"/></svg>',
    gear: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M4 8h7.2M16.4 8H20"/><circle cx="13.8" cy="8" r="2.4"/><path d="M4 16h3.6M12.8 16H20"/><circle cx="10.2" cy="16" r="2.4"/></svg>',
    chevron: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M14 6l-6 6 6 6"/></svg>',
    chevronL: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M10 6l6 6-6 6"/></svg>',
    back: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M9 5l7 7-7 7"/></svg>',
    copy: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><rect x="8.5" y="8.5" width="11" height="11" rx="2"/><path d="M15.5 5.5h-11v11"/></svg>',
    download: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"><path d="M12 4v11"/><path d="M8 11.5l4 4 4-4"/><path d="M5.5 19.5h13"/></svg>',
    trash: '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round"><path d="M5 7h14M9.5 7V5h5v2M7 7l1 12.5h8L17 7"/></svg>',
  };

  /* ---------------- toast ---------------- */

  var toastTimer = null;
  function toast(msg) {
    var box = document.getElementById('toast');
    document.getElementById('toastText').textContent = msg;
    box.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { box.classList.remove('is-on'); }, 2200);
  }

  /* ---------------- the phone's back button ----------------
     Anything that covers the page takes one history entry, so the system back
     gesture closes it instead of walking the app backwards and leaving the
     panel open on top of a different screen. Closing from inside the panel
     gives the entry back, so the stack stays balanced. */
  var modalStack = [];
  var popGuard = 0;
  function modalPush(closeFn) {
    modalStack.push(closeFn);
    try { history.pushState({ q: 'surface' + modalStack.length }, ''); } catch (e) {}
  }
  function modalRelease(closeFn) {
    var i = modalStack.indexOf(closeFn);
    if (i === -1) return;
    modalStack.splice(i, 1);
    popGuard++;
    try { history.back(); } catch (e) { popGuard--; }
  }
  window.addEventListener('popstate', function () {
    if (popGuard > 0) { popGuard--; return; }
    var fn = modalStack.pop();
    if (fn) fn(true);
  });

  /* ---------------- sheet ---------------- */

  var sheetOpen = false;
  function openSheet(html, opts) {
    opts = opts || {};
    var root = document.getElementById('sheetRoot');
    root.hidden = false;
    root.innerHTML = '<div class="backdrop" data-close></div>' +
      '<div class="sheet" role="dialog" aria-modal="true" tabindex="-1" aria-label="' + esc(opts.label || 'لوحة') + '">' +
      '<div class="sheet__in"><div class="sheet__grab"></div>' + html + '</div></div>';
    sheetOpen = true;
    modalPush(closeSheet);
    document.body.style.overflow = 'hidden';
    var sheet = $('.sheet', root);
    sheet.addEventListener('click', function (e) {
      if (e.target.closest('[data-close]')) closeSheet();
    });
    $('.backdrop', root).addEventListener('click', closeSheet);
    if (opts.onMount) opts.onMount(sheet);
    setTimeout(function () { sheet.focus({ preventScroll: true }); }, 60);
    return sheet;
  }
  function closeSheet(byBack) {
    var root = document.getElementById('sheetRoot');
    if (!sheetOpen) return;
    root.hidden = true;
    root.innerHTML = '';
    sheetOpen = false;
    document.body.style.overflow = '';
    if (!byBack) modalRelease(closeSheet);
  }
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && sheetOpen) closeSheet();
  });

  /* ---------------- recitations ----------------
     Every entry below was checked against the source that serves it: a real
     per-ayah file for this surah range, not a guessed path. The everyayah
     archive is addressed by surah+ayah (SSSAAA); the islamic.network CDN is
     addressed by the running ayah number, so those two keep separate builders. */
  var RECITERS = [
    { id: 'shuraim',    label: 'سعود الشريم',            dir: 'Saood_ash-Shuraym_128kbps' },
    { id: 'dossari',    label: 'ياسر الدوسري',           dir: 'Yasser_Ad-Dussary_128kbps' },
    { id: 'sudais',     label: 'عبد الرحمن السديس',      dir: 'Abdurrahmaan_As-Sudais_192kbps' },
    { id: 'alafasy',    label: 'مشاري العفاسي',          dir: 'Alafasy_128kbps' },
    { id: 'maher',      label: 'ماهر المعيقلي',          dir: 'MaherAlMuaiqly128kbps' },
    { id: 'abdulbasit', label: 'عبد الباسط عبد الصمد',   dir: 'Abdul_Basit_Murattal_192kbps' },
    { id: 'minshawi',   label: 'محمد صديق المنشاوي',     dir: 'Minshawy_Murattal_128kbps' },
    { id: 'husary',     label: 'محمود خليل الحصري',      dir: 'Husary_128kbps' },
    { id: 'ayyoub',     label: 'محمد أيوب',              dir: 'Muhammad_Ayyoub_128kbps' },
    { id: 'shaatree',   label: 'أبو بكر الشاطري',        dir: 'Abu_Bakr_Ash-Shaatree_128kbps' },
    { id: 'jibreel',    label: 'محمد جبريل',             dir: 'Muhammad_Jibreel_128kbps' },
    { id: 'rifai',      label: 'هاني الرفاعي',           dir: 'Hani_Rifai_192kbps' },
    { id: 'ajamy',      label: 'أحمد بن علي العجمي',     islamic: 'ar.ahmedajamy' },
    { id: 'hudhaify',   label: 'علي بن عبد الرحمن الحذيفي', islamic: 'ar.hudhaify' }
  ];
  var LEGACY = {
    'ar.saoodshuraym': 'shuraim', 'ar.abdurrahmaansudais': 'sudais', 'ar.alafasy': 'alafasy',
    'ar.mahermuaiqly': 'maher', 'ar.abdulbasitmurattal': 'abdulbasit', 'ar.husary': 'husary',
    'ar.husarymujawwad': 'husary', 'ar.minshawi': 'minshawi', 'ar.minshawimujawwad': 'minshawi',
    'ar.muhammadayyoub': 'ayyoub', 'ar.shaatree': 'shaatree', 'ar.muhammadjibreel': 'jibreel',
    'ar.hanirifai': 'rifai', 'ar.ahmedajamy': 'ajamy', 'ar.hudhaify': 'hudhaify'
  };
  function pad3(n) { return ('00' + n).slice(-3); }
  function reciterDef(id) {
    id = LEGACY[id] || id;
    for (var i = 0; i < RECITERS.length; i++) if (RECITERS[i].id === id) return RECITERS[i];
    return RECITERS[0];
  }

  /* ---------------- audio ---------------- */

  var audioEl = document.getElementById('audio');
  var audio = {
    cur: null,
    playing: false,
    onChange: null,
    url: function (s, a) {
      var r = reciterDef(state.settings.reciter);
      if (r.islamic) return 'https://cdn.islamic.network/quran/audio/128/' + r.islamic + '/' + (offset(s) + a) + '.mp3';
      return 'https://everyayah.com/data/' + r.dir + '/' + pad3(s) + pad3(a) + '.mp3';
    },
    repeatLeft: 0,
    gapTimer: null,
    applyRate: function () {
      try { audioEl.playbackRate = Number(state.settings.speed) || 1; } catch (e) {}
    },
    play: function (s, a, again) {
      var bar0 = document.getElementById('pProg');
      if (bar0) bar0.style.width = '0%';
      audio.cur = { s: s, a: a };
      if (!again) audio.repeatLeft = Math.max(0, (Number(state.settings.repeat) || 1) - 1);
      audioEl.src = audio.url(s, a);
      audio.applyRate();
      var p = audioEl.play();
      if (p && p.catch) p.catch(function () { toast('تعذّر تشغيل التلاوة. اتأكد من الاتصال.'); });
      audio.playing = true;
      audio.render();
    },
    toggle: function () {
      if (!audio.cur) return;
      if (audioEl.paused) { audioEl.play(); audio.playing = true; }
      else { audioEl.pause(); audio.playing = false; }
      audio.render();
    },
    stop: function () {
      audioEl.pause();
      audioEl.removeAttribute('src');
      audio.playing = false;
      audio.cur = null;
      audio.render();
    },
    step: function (d) {
      if (!audio.cur) return;
      var m = surahMeta(audio.cur.s);
      var next = audio.cur.a + d;
      if (next < 1 || next > m.verses) { audio.stop(); return; }
      audio.play(audio.cur.s, next);
    },
    render: function () {
      var p = document.getElementById('player');
      var on = !!audio.cur;
      p.classList.toggle('is-on', on);
      p.setAttribute('aria-hidden', on ? 'false' : 'true');
      if (on) {
        var m = surahMeta(audio.cur.s);
        document.getElementById('pTitle').textContent = 'سورة ' + surahName(audio.cur.s) + ' · الآية ' + ar(audio.cur.a);
        document.getElementById('pSub').textContent = 'تلاوة ' + (state.meta && state.meta.reciters ? reciterLabel() : '');
        document.getElementById('pPlay').innerHTML = audio.playing ? I.pause : I.play;
        document.getElementById('pPlay').setAttribute('aria-label', audio.playing ? 'إيقاف مؤقت' : 'تشغيل');
      }
      if (audio.onChange) audio.onChange(audio.cur, audio.playing);
    }
  };
  /* ---------------- the khatma plan ----------------
     A plan is a number of days he chooses. The mushaf is divided by the surah
     table itself, so every day's ward begins exactly where the day before it
     ended, and it is measured in ayat and in the mushaf's own pages. Today's
     ward is a ceiling, not a target: the reader stops at its last ayah and
     says so in the app's own voice, and he can lift it for the day or end the
     plan if he wants to read on. */
  var KHATMA_DAYS = [30, 60, 90, 180];
  var KHATMA_MAX = 604;

  function todayKey() {
    var d = new Date();
    return d.getFullYear() + '-' + ('0' + (d.getMonth() + 1)).slice(-2) + '-' + ('0' + d.getDate()).slice(-2);
  }
  function khatmaState() {
    try {
      var raw = JSON.parse(localStorage.getItem('q.khatma') || 'null');
      if (raw && raw.days > 0) { raw.marks = raw.marks || {}; return raw; }
    } catch (e) {}
    return null;
  }
  function khatmaWrite(plan) {
    try { localStorage.setItem('q.khatma', JSON.stringify(plan)); } catch (e) {}
  }
  function khatmaSet(days) {
    if (!days) { try { localStorage.removeItem('q.khatma'); } catch (e) {} return; }
    var d = Math.max(1, Math.min(KHATMA_MAX, Math.round(days)));
    khatmaWrite({ days: d, start: todayKey(), marks: {} });
  }
  function khatmaDayNo(plan) {
    var a = new Date(plan.start + 'T00:00:00');
    var b = new Date(todayKey() + 'T00:00:00');
    var n = Math.round((b.getTime() - a.getTime()) / 86400000) + 1;
    return Math.max(1, Math.min(plan.days, n));
  }
  function khatmaMark(day) {
    var plan = khatmaState(); if (!plan) return null;
    var d = day || khatmaDayNo(plan);
    plan.marks[String(d)] = true;
    khatmaWrite(plan);
    return d;
  }
  function khatmaUnmark(day) {
    var plan = khatmaState(); if (!plan) return;
    delete plan.marks[String(day)];
    khatmaWrite(plan);
  }
  function khatmaFree(on) {
    var plan = khatmaState(); if (!plan) return;
    plan.free = on ? todayKey() : '';
    khatmaWrite(plan);
  }

  function verseIndex(s, a) {
    var surahs = (state.meta && state.meta.surahs) || [];
    var n = 0;
    for (var i = 0; i < surahs.length; i++) {
      if (surahs[i].number < s) n += surahs[i].verses;
      else if (surahs[i].number === s) { n += Math.max(0, Math.min(a - 1, surahs[i].verses - 1)); break; }
    }
    return n;
  }
  function versePos(idx) {
    var surahs = (state.meta && state.meta.surahs) || [];
    var left = Math.max(0, idx);
    for (var i = 0; i < surahs.length; i++) {
      if (left < surahs[i].verses) return { s: surahs[i].number, a: left + 1 };
      left -= surahs[i].verses;
    }
    return { s: 114, a: ((surahs[113] || {}).verses) || 6 };
  }
  function totalAyat() {
    var t = 0;
    ((state.meta && state.meta.surahs) || []).forEach(function (x) { t += x.verses; });
    return t;
  }
  async function getPages() {
    if (state.pages) return state.pages;
    state.pages = await getJSON('data/pages.json');
    return state.pages;
  }
  function pageStarts() {
    var pages = state.pages || [];
    if (state._pgIdx && state._pgIdx.length === pages.length) return state._pgIdx;
    state._pgIdx = pages.map(function (x) { return verseIndex(x.s, x.a); });
    return state._pgIdx;
  }
  function pageOf(s, a) {
    var pages = state.pages || [];
    if (!pages.length) return 0;
    var idx = verseIndex(s, a), st = pageStarts();
    var lo = 0, hi = pages.length - 1, best = 0;
    while (lo <= hi) {
      var mid = (lo + hi) >> 1;
      if (st[mid] <= idx) { best = mid; lo = mid + 1; } else hi = mid - 1;
    }
    return pages[best].p;
  }
  /* a day's ward is measured in the mushaf's own pages, because that is what
     a reader actually turns; the ayat count follows from the page break */
  function khatmaWardFor(plan, day) {
    var total = totalAyat();
    var pages = state.pages || [];
    var P = pages.length;
    if (!total) return null;
    if (!P) {                                   // pages not loaded yet: fall back to ayat
      var perDay = Math.ceil(total / plan.days);
      var f = (day - 1) * perDay, t = Math.min(total - 1, f + perDay - 1);
      return { fromIdx: f, toIdx: t, startPage: 0, endPage: 0, pages: 0, ayat: t - f + 1 };
    }
    var sp = Math.floor((day - 1) * P / plan.days) + 1;
    var ep = Math.floor(day * P / plan.days);
    if (ep < sp) ep = sp;
    if (ep > P) ep = P;
    var pFrom = pages[sp - 1], pTo = pages[ep - 1];
    var next = ep < P ? pages[ep] : null;
    var fromIdx = verseIndex(pFrom.s, pFrom.a);
    var toIdx = next ? Math.max(fromIdx, verseIndex(next.s, next.a) - 1) : total - 1;
    return {
      fromIdx: fromIdx, toIdx: toIdx, startPage: sp, endPage: ep,
      pages: ep - sp + 1, ayat: toIdx - fromIdx + 1
    };
  }
  function khatmaPlan() {
    var plan = khatmaState();
    if (!plan) return null;
    var total = totalAyat();
    if (!total) return null;
    var day = khatmaDayNo(plan);
    var w = khatmaWardFor(plan, day);
    var from = versePos(w.fromIdx), to = versePos(w.toIdx);
    var todayDone = !!plan.marks[String(day)];
    // progress: the furthest day marked done, or how far he has read today
    var doneIdx = 0;
    Object.keys(plan.marks || {}).forEach(function (k) {
      var d = Number(k);
      if (!d || d > plan.days) return;
      var ww = khatmaWardFor(plan, d);
      if (ww && ww.toIdx + 1 > doneIdx) doneIdx = ww.toIdx + 1;
    });
    var last = state.last;
    if (last && last.s) {
      var read = verseIndex(last.s, last.a) + 1;
      if (read > w.fromIdx) doneIdx = Math.max(doneIdx, Math.min(w.toIdx + 1, read));
    }
    doneIdx = Math.max(0, Math.min(total, doneIdx));
    return {
      days: plan.days, day: day, total: total,
      from: from, to: to, fromIdx: w.fromIdx, toIdx: w.toIdx,
      ayat: w.ayat, pageFrom: w.startPage, pageTo: w.endPage, pages: w.pages,
      perDay: w.ayat, perDayPages: w.pages,
      done: todayDone, doneDays: Object.keys(plan.marks || {}).length,
      freeToday: plan.free === todayKey(),
      doneAyat: doneIdx,
      pct: Math.round((doneIdx / total) * 100),
      daysLeft: Math.max(0, plan.days - day),
      marks: plan.marks || {}
    };
  }
  /* where the reader has to stop today, if anywhere */
  function khatmaGate(s, a) {
    var p = khatmaPlan();
    if (!p) return { blocked: false, ward: null };
    if (p.freeToday) return { blocked: false, ward: p, free: true };
    return { blocked: verseIndex(s, a) > p.toIdx, ward: p, done: p.done };
  }
  function khatmaJuzDone(juzList, doneIdx) {
    // a juz counts as read once the position has passed its last ayah
    var out = [];
    for (var i = 0; i < juzList.length; i++) {
      var st = verseIndex(juzList[i].s, juzList[i].a);
      var en = (i + 1 < juzList.length) ? verseIndex(juzList[i + 1].s, juzList[i + 1].a) : totalAyat();
      out.push({ start: st, end: en, done: doneIdx >= en, cur: doneIdx > st && doneIdx < en });
    }
    return out;
  }

  /* ---------------- the help mode ----------------
     On by default. While it is on, tapping a control explains it in place;
     turning it off in Settings stops every explanation, and turning it back
     on re-arms them, including the first-run tours. */
  var HELP = [
    { sel: '.tools .seg', text: 'أوضاع الصفحة: «المصحف» للقراءة وحدها، و«مع التفسير» يجيب التفسير جنب الآية.', block: false },
    { sel: '[data-bar-act="play-surah"]', text: 'زر التلاوة: يقرأ من الآية اللي أنت عندها، ويعلّمها، ويكمّل لوحده.', block: false },
    { sel: '[data-tajweed]', text: 'التجويد: يلوّن أحكام التجويد في النص من مصدر مجوّد.', block: false },
    { sel: '.tools__size', text: 'حجم خط المصحف: A+ يكبير و A− يصغّر، والمقاس بيتحفظ لك.', block: false },
    { sel: '.tools__style', text: 'الرسم: تختار بين الرسم العثماني وغيره من الرسوم المتاحة.', block: false },
    { sel: '.tabs a', text: 'الشريط ده للتنقل بين الرئيسية والمصحف والمحفوظات والإعدادات.', block: true },
    { sel: '.bar__back, .bar__go', text: 'السهم ده يرجّعك للشاشة اللي قبلها.', block: true },
    { sel: '.themepick__b', text: 'المظهر: نهاري، ورقي دافئ، ليلي، وتباين عالٍ. الاختيار بيتحفظ.', block: false },
    { sel: '.seg button', text: 'هنا تختار كثافة الزخرفة: بسيط أو غني.', block: false },
    { sel: '.set-row .switch', text: 'المفتاح ده: شغال = ختم نحاسي بكلمة «مفعّل»، مقفول = إطار فاضي بكلمة «مغلق».', block: false },
    { sel: '.stepper', text: 'حجم الخط: تصغير وتكبير، والمقاس بيتحفظ.', block: false },
    { sel: '[data-open-settings], .iconbtn[data-act="settings"]', text: 'الإعدادات: الخط والوضع والتفسير والقارئ.', block: false }
  ];
  function helpOn() { return String(state.settings.help) !== '0'; }
  function findHelp(el) {
    for (var i = 0; i < HELP.length; i++) {
      var t = el.closest ? el.closest(HELP[i].sel) : null;
      if (t) return { el: t, text: HELP[i].text, block: HELP[i].block };
    }
    return null;
  }
  function setHelp(on) {
    setSetting('help', on ? '1' : '0');
    if (on) {
      // turning it back on re-arms the first-run tours
      try {
        Object.keys(localStorage).forEach(function (k) {
          if (k.indexOf('q.tour.') === 0) localStorage.removeItem(k);
        });
      } catch (e) {}
    }
  }

  // A percentage is written the way Arabic writes it: the digits first in the
  // logical order, then the sign. In a right-to-left line the sign therefore
  // lands to the left of the digits, which is the order an Arabic reader
  // expects; forcing a left-to-right isolate would put the sign first instead.
  function pct(n) { return ar(n) + '٪'; }

  function reciterLabel() {
    return reciterDef(state.settings.reciter).label;
  }
  audioEl.addEventListener('ended', function () {
    if (!audio.cur) return;
    var gapMs = Math.max(0, Number(state.settings.gap) || 0) * 1000;
    clearTimeout(audio.gapTimer);
    function advance() {
      if (!audio.cur) return;
      var m = surahMeta(audio.cur.s);
      if (audio.cur.a < m.verses) { audio.play(audio.cur.s, audio.cur.a + 1); return; }
      // the recitation rolls on into the next surah, the way a recording would
      if (audio.cur.s < 114) {
        var ns = audio.cur.s + 1;
        audio.play(ns, 1);
        if (window.App && window.App.audioFollow) window.App.audioFollow(ns);
        return;
      }
      audio.playing = false;
      audio.render();
    }
    // the ayah again, as many times as he asked, then the pause, then the next
    if (audio.repeatLeft > 0) {
      audio.repeatLeft--;
      var cur = { s: audio.cur.s, a: audio.cur.a };
      audio.gapTimer = setTimeout(function () { audio.play(cur.s, cur.a, true); }, gapMs);
      return;
    }
    if (gapMs) audio.gapTimer = setTimeout(advance, gapMs);
    else advance();
  });
  // the rule above the player tracks the voice inside the current ayah
  audioEl.addEventListener('timeupdate', function () {
    var bar = document.getElementById('pProg');
    if (!bar) return;
    var d = audioEl.duration;
    bar.style.width = (d && isFinite(d)) ? Math.min(100, (audioEl.currentTime / d) * 100).toFixed(2) + '%' : '0%';
  });
  audioEl.addEventListener('pause', function () { audio.playing = false; audio.render(); });
  audioEl.addEventListener('play', function () { audio.playing = true; audio.render(); });

  /* ---------------- copy + share image ---------------- */

  function ayahText(s, a) {
    var surah = state.cache.get(s);
    if (!surah) return null;
    var v = surah.verses[a - 1];
    return v ? v.text : null;
  }
  async function copyAyah(s, a) {
    var t = ayahText(s, a);
    if (!t) { await getSurah(s); t = ayahText(s, a); }
    var txt = t + '\n\nسورة ' + surahName(s) + ' — الآية ' + ar(a);
    try {
      await navigator.clipboard.writeText(txt);
      toast('تم نسخ الآية');
    } catch (e) {
      var ta = document.createElement('textarea');
      ta.value = txt; document.body.appendChild(ta); ta.select();
      try { document.execCommand('copy'); toast('تم نسخ الآية'); } catch (e2) { toast('تعذّر النسخ'); }
      ta.remove();
    }
  }

  var SHARE = {
    ivory: { bg: '#fdfaf2', ink: '#1a1710', soft: '#6a6150', brass: '#ac893c', line: '#dcc596', mark: '#f1e3bd' },
    emerald: { bg: '#083527', ink: '#f8f2e3', soft: 'rgba(248,242,227,.68)', brass: '#c5a45c', line: 'rgba(197,164,92,.55)', mark: 'rgba(197,164,92,.18)' }
  };

  function wrapLines(ctx, text, maxW) {
    var words = String(text).split(/\s+/);
    var lines = [], cur = '';
    for (var i = 0; i < words.length; i++) {
      var t = cur ? cur + ' ' + words[i] : words[i];
      if (ctx.measureText(t).width <= maxW || !cur) cur = t;
      else { lines.push(cur); cur = words[i]; }
    }
    if (cur) lines.push(cur);
    return lines;
  }

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }

  function diamond(ctx, cx, cy, r, color) {
    ctx.beginPath();
    ctx.moveTo(cx, cy - r); ctx.lineTo(cx + r, cy); ctx.lineTo(cx, cy + r); ctx.lineTo(cx - r, cy);
    ctx.closePath(); ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.stroke();
  }

  /* the same drawn leaf the page uses, filled, with its vein */
  function leafMark(ctx, cx, cy, h, color) {
    var w = h * 0.64;
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.22, cy - h / 2);
    ctx.bezierCurveTo(cx + w * 0.98, cy - h * 0.14, cx + w * 0.74, cy + h * 0.3, cx - w * 0.2, cy + h / 2);
    ctx.bezierCurveTo(cx - w * 0.95, cy + h * 0.16, cx - w * 0.68, cy - h * 0.26, cx + w * 0.22, cy - h / 2);
    ctx.closePath();
    ctx.fillStyle = color; ctx.fill();
    ctx.beginPath();
    ctx.moveTo(cx + w * 0.14, cy - h * 0.32);
    ctx.quadraticCurveTo(cx - w * 0.12, cy, cx - w * 0.1, cy + h * 0.32);
    ctx.globalAlpha = .55; ctx.lineWidth = Math.max(1, h * 0.05); ctx.strokeStyle = color; ctx.stroke();
    ctx.restore();
  }

  /* a drawn leaf tucked into a frame corner: sx/sy point inward */
  function leaf(ctx, x, y, sx, sy, color) {
    ctx.save();
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.bezierCurveTo(x + sx * 16, y + sy * 2.5, x + sx * 15, y + sy * 15, x + sx * 3.4, y + sy * 17);
    ctx.bezierCurveTo(x + sx * 1.2, y + sy * 17, x, y + sy * 13, x, y);
    ctx.closePath();
    ctx.strokeStyle = color; ctx.lineWidth = 1.6; ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + sx * 2.4, y + sy * 4.2);
    ctx.quadraticCurveTo(x + sx * 7, y + sy * 9, x + sx * 5.2, y + sy * 14.4);
    ctx.lineWidth = 1.1; ctx.stroke();
    ctx.restore();
  }

  /* ---------------- the share card ----------------
     The card is laid out as real HTML and then rasterised through an SVG
     foreignObject, so the browser shapes and justifies the Arabic exactly as
     it does on the page. Drawing ayat into a canvas by hand broke the words
     apart; this does not. */
  var shareFontCache = null;
  async function shareFonts() {
    if (shareFontCache) return shareFontCache;
    function b64(url) {
      return fetch(url).then(function (r) { return r.arrayBuffer(); }).then(function (buf) {
        var bytes = new Uint8Array(buf), bin = '';
        for (var i = 0; i < bytes.length; i += 4096) {
          bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 4096));
        }
        return btoa(bin);
      }).catch(function () { return ''; });
    }
    var out = await Promise.all([
      b64('fonts/amiri-quran-0.woff2'),
      b64('fonts/plex-400.woff2'),
      b64('fonts/plex-600.woff2')
    ]);
    shareFontCache = out;
    return out;
  }

  function shareCss(pal, W, H, ratio) {
    var pad = ratio === '9:16' ? 76 : 104;
    return '' +
      '.sc-card{position:relative;box-sizing:border-box;width:' + W + 'px;height:' + H + 'px;padding:' + pad + 'px;' +
      'background:' + pal.bg + ';color:' + pal.ink + ';direction:rtl;font-family:"Amiri Quran",serif;overflow:hidden;' +
      'display:flex;flex-direction:column;align-items:center;}' +
      '.sc-wash{position:absolute;inset:0;background:radial-gradient(circle at 50% -10%,' + pal.mark + ',transparent 62%);opacity:.55;}' +
      '.sc-frame{position:absolute;inset:' + (pad - 46) + 'px;border:2px solid ' + pal.brass + ';opacity:.9;}' +
      '.sc-frame2{position:absolute;inset:' + (pad - 32) + 'px;border:1px solid ' + pal.line + ';opacity:.75;}' +
      '.sc-corner{position:absolute;width:46px;height:46px;color:' + pal.brass + ';opacity:.85;}' +
      '.sc-corner--tl{top:' + (pad - 32) + 'px;left:' + (pad - 32) + 'px;}' +
      '.sc-corner--tr{top:' + (pad - 32) + 'px;right:' + (pad - 32) + 'px;transform:scaleX(-1);}' +
      '.sc-corner--bl{bottom:' + (pad - 32) + 'px;left:' + (pad - 32) + 'px;transform:scaleY(-1);}' +
      '.sc-corner--br{bottom:' + (pad - 32) + 'px;right:' + (pad - 32) + 'px;transform:scale(-1,-1);}' +
      '.sc-top{position:relative;display:flex;align-items:center;gap:18px;width:100%;justify-content:center;}' +
      '.sc-top i{flex:1;height:1px;background:' + pal.line + ';max-width:180px;}' +
      '.sc-brand{font-size:' + (ratio === '9:16' ? 30 : 36) + 'px;color:' + pal.brass + ';letter-spacing:.02em;white-space:nowrap;}' +
      '.sc-bead{width:9px;height:9px;background:' + pal.brass + ';transform:rotate(45deg);margin:' + (ratio === '9:16' ? 16 : 20) + 'px auto 0;}' +
      '.sc-body{position:relative;flex:1;width:100%;min-height:0;display:flex;align-items:center;justify-content:center;padding:' + (ratio === '9:16' ? 40 : 48) + 'px 0;overflow:hidden;}' +
      '.sc-ayah{margin:0;width:100%;max-width:100%;text-align:center;line-height:2.05;font-family:"Amiri Quran",serif;word-spacing:.04em;overflow-wrap:break-word;}' +
      '.sc-rose{display:inline-flex;align-items:center;justify-content:center;box-sizing:border-box;' +
      'min-width:1.75em;height:1.75em;padding:0 .3em;margin-inline-start:.3em;white-space:nowrap;' +
      'border:2px solid ' + pal.brass + ';border-radius:999px;font-family:"IBM Plex Sans Arabic",sans-serif;' +
      'font-size:.36em;line-height:1;color:' + pal.brass + ';vertical-align:.3em;' +
      'box-shadow:inset 0 0 0 3px ' + pal.bg + ',inset 0 0 0 4px ' + pal.line + ';}' +
      '.sc-foot{position:relative;width:100%;text-align:center;}' +
      '.sc-foot i{display:block;height:1px;background:' + pal.line + ';margin-bottom:' + (ratio === '9:16' ? 18 : 22) + 'px;}' +
      '.sc-ref{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:' + (ratio === '9:16' ? 26 : 30) + 'px;color:' + pal.ink + ';margin:0;}' +
      '.sc-src{font-family:"IBM Plex Sans Arabic",sans-serif;font-size:' + (ratio === '9:16' ? 18 : 21) + 'px;color:' + pal.soft + ';margin:10px 0 0;letter-spacing:.02em;}';
  }

  var CORNER_SVG = '<svg xmlns="http://www.w3.org/2000/svg" class="sc-corner" viewBox="0 0 54 54" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round">' +
    '<path d="M1 53V22C1 10 10 1 22 1h31"/><path d="M7 53V23C7 13 13 7 23 7h30" stroke-opacity=".55"/>' +
    '<path d="M1 53c0-5.6 2.6-8.6 6.4-8.6 3 0 5 2 5 4.4 0 2-1.6 3.4-3.4 3.4" stroke-opacity=".85"/></svg>';

  function roseSvg(num, pal, px) {
    return '<svg xmlns="http://www.w3.org/2000/svg" width="' + px + '" height="' + px + '" viewBox="0 0 46 46" ' +
      'style="vertical-align:middle;margin-inline-start:10px;display:inline-block">' +
      '<circle cx="23" cy="23" r="20.6" fill="' + pal.bg + '" stroke="' + pal.brass + '" stroke-width="1.7"/>' +
      '<circle cx="23" cy="23" r="16.4" fill="none" stroke="' + pal.line + '" stroke-width="1"/>' +
      '<text x="23" y="24" text-anchor="middle" dominant-baseline="middle" ' +
      'font-family="IBM Plex Sans Arabic, sans-serif" font-size="13.5" fill="' + pal.brass + '">' + num + '</text></svg>';
  }

  function cardHtml(o) {
    var corners = ['tl', 'tr', 'bl', 'br'].map(function (k) {
      return CORNER_SVG.replace('class="sc-corner"', 'class="sc-corner sc-corner--' + k + '"');
    }).join('');
    return '<div class="sc-card">' +
      '<div class="sc-wash"></div>' +
      '<div class="sc-frame"></div><div class="sc-frame2"></div>' + corners +
      '<div class="sc-top"><i></i><span class="sc-brand">القرآن الكريم</span><i></i></div>' +
      '<div class="sc-bead"></div>' +
      '<div class="sc-body"><p class="sc-ayah" style="font-size:' + o.size + 'px">' + o.text +
      roseSvg(o.num, o.pal, Math.round(o.size * 0.66)) + '</p></div>' +
      '<div class="sc-foot"><i></i><p class="sc-ref">' + o.ref + '</p><p class="sc-src">مصحف · تفسير · تلاوة</p></div>' +
      '</div>';
  }

  function ensureShareStyle(css) {
    var id = 'shareCardStyle';
    var el = document.getElementById(id);
    if (!el) {
      el = document.createElement('style');
      el.id = id;
      document.head.appendChild(el);
    }
    el.textContent = css;
  }

  async function renderShare(canvas, opt) {
    var s = opt.s, a = opt.a, ratio = opt.ratio || '1:1', theme = opt.theme || 'ivory';
    var surah = await getSurah(s);
    var from = Math.max(1, opt.from || a), to = Math.min(surah.verses.length, opt.to || a);
    if (to < from) to = from;
    var span = surah.verses.slice(from - 1, to);
    var verse = span[0];
    var pal = SHARE[theme] || SHARE.ivory;
    var W = ratio === '9:16' ? 1080 : 1440;
    var H = ratio === '9:16' ? 1920 : 1440;
    canvas.width = W; canvas.height = H;
    var ctx = canvas.getContext('2d');
    ctx.fillStyle = pal.bg; ctx.fillRect(0, 0, W, H);

    var css = shareCss(pal, W, H, ratio);
    ensureShareStyle(css);

    // measure and fit in a hidden node that carries the same styles
    var holder = document.createElement('div');
    holder.style.cssText = 'position:fixed;left:-99999px;top:0;width:' + W + 'px;height:' + H + 'px;pointer-events:none;';
    document.body.appendChild(holder);
    var cap = ratio === '9:16' ? 96 : 112;
    var size = cap;
    function refLine() {
      return span.length > 1
        ? 'سورة ' + esc(surahName(s)) + ' · الآيات ' + ar(from) + '–' + ar(to)
        : 'سورة ' + esc(surahName(s)) + ' · الآية ' + ar(from);
    }
    // several ayat are separated by the same rosette the mushaf uses, so the
    // card reads as a page and not as a paragraph
    function bodyText(sz) {
      return span.map(function (v, i) {
        return esc(v.text) + (i < span.length - 1 ? roseSvg(v.n, pal, Math.round(sz * 0.5)) : '');
      }).join(' ');
    }
    // the largest size whose paragraph still fits the body, found by stepping down
    for (var pass = 0; pass < 32; pass++) {
      holder.innerHTML = cardHtml({
        size: size, text: bodyText(size), num: ar(to), pal: pal, ref: refLine()
      });
      var body = holder.querySelector('.sc-body');
      var ayah = holder.querySelector('.sc-ayah');
      var availH = body.clientHeight - (ratio === '9:16' ? 26 : 30);
      var needH = Math.ceil(ayah.getBoundingClientRect().height);
      if (needH <= availH) break;
      size -= 3;
      if (size <= 40) { size = 40; break; }
    }
    var html = cardHtml({
      size: size, text: bodyText(size), num: ar(to), pal: pal, ref: refLine()
    });
    holder.remove();

    var fonts = await shareFonts();
    var fontCss = '@font-face{font-family:"Amiri Quran";font-weight:400;src:url(data:font/woff2;base64,' + fonts[0] + ') format("woff2");}' +
      '@font-face{font-family:"IBM Plex Sans Arabic";font-weight:400;src:url(data:font/woff2;base64,' + fonts[1] + ') format("woff2");}' +
      '@font-face{font-family:"IBM Plex Sans Arabic";font-weight:600;src:url(data:font/woff2;base64,' + fonts[2] + ') format("woff2");}';
    var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + W + '" height="' + H + '">' +
      '<style>' + fontCss + css + '</style>' +
      '<foreignObject x="0" y="0" width="' + W + '" height="' + H + '">' +
      '<div xmlns="http://www.w3.org/1999/xhtml">' + html + '</div></foreignObject></svg>';

    var img = new Image();
    img.decoding = 'sync';
    await new Promise(function (resolve, reject) {
      img.onload = resolve;
      img.onerror = function () { reject(new Error('svg')); };
      img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
    }).catch(function () { return null; });
    if (img.complete && img.naturalWidth) {
      ctx.clearRect(0, 0, W, H);
      ctx.drawImage(img, 0, 0, W, H);
    }
    canvas.dataset.ready = '1';
  }


  /* ---------------- reading days ----------------
     One line per day the app was actually opened for reading. The streak is
     counted from that record, never from a guess. */
  function dayKey(d) {
    d = d || new Date();
    var m = d.getMonth() + 1, dd = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (dd < 10 ? '0' + dd : dd);
  }
  function daysLog() {
    var a = J.read('q.days', []);
    return Array.isArray(a) ? a.filter(function (x) { return typeof x === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(x); }) : [];
  }
  function markDay() {
    var k = dayKey(), a = daysLog();
    if (a.indexOf(k) !== -1) return false;
    a.push(k); a.sort();
    if (a.length > 800) a = a.slice(-800);
    J.write('q.days', a);
    return true;
  }
  function streaks() {
    var a = daysLog(), seen = {}, i;
    for (i = 0; i < a.length; i++) seen[a[i]] = 1;
    var cur = 0, d = new Date();
    if (!seen[dayKey(d)]) d.setDate(d.getDate() - 1);
    while (seen[dayKey(d)]) { cur++; d.setDate(d.getDate() - 1); }
    var best = 0, run = 0, prev = null;
    for (i = 0; i < a.length; i++) {
      var t = new Date(a[i] + 'T00:00:00');
      if (prev && Math.round((t - prev) / 86400000) === 1) run++; else run = 1;
      if (run > best) best = run;
      prev = t;
    }
    return { current: cur, longest: best, total: a.length };
  }
  function lastDays(count) {
    var seen = {}, a = daysLog(), i;
    for (i = 0; i < a.length; i++) seen[a[i]] = 1;
    var out = [], d = new Date();
    d.setDate(d.getDate() - (count - 1));
    for (i = 0; i < count; i++) {
      var k = dayKey(d);
      out.push({ key: k, on: !!seen[k], today: i === count - 1, n: d.getDate() });
      d.setDate(d.getDate() + 1);
    }
    return out;
  }

  /* ---------------- recitation controls ----------------
     Speed, ayah repeat and the pause between ayat. The audio engine already
     reads these three from settings; this is the hand that sets them. */
  function openReciteSheet() {
    var st = state.settings;
    function on(v, cur) { return Number(v) === Number(cur) ? ' is-on' : ''; }
    var speeds = [0.75, 1, 1.25, 1.5], reps = [1, 2, 3, 5], gaps = [0, 1, 2, 3];
    var sheet = openSheet(
      '<div class="sheet__head"><h2>تحكم التلاوة</h2>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + I.close + '</button></div>' +
      '<div class="set-col">' +
      '<div class="pc-row"><span class="pc-k">السرعة</span><div class="pc-opts">' +
      speeds.map(function (v) {
        return '<button class="kh-opt' + on(v, st.speed || 1) + '" type="button" data-speed="' + v + '"><span dir="ltr">' +
          (v === 1 ? 'عادي' : ar(String(v).replace('.', '٫')) + '×') + '</span></button>';
      }).join('') + '</div></div>' +
      '<div class="pc-row"><span class="pc-k">تكرار الآية</span><div class="pc-opts">' +
      reps.map(function (v) {
        return '<button class="kh-opt' + on(v, st.repeat || 1) + '" type="button" data-rep="' + v + '">' +
          (v === 1 ? 'مرة' : ar(v) + ' مرات') + '</button>';
      }).join('') + '</div></div>' +
      '<div class="pc-row"><span class="pc-k">وقفة بين الآيات</span><div class="pc-opts">' +
      gaps.map(function (v) {
        return '<button class="kh-opt' + on(v, st.gap || 0) + '" type="button" data-gap="' + v + '">' +
          (v === 0 ? 'بدون' : ar(v) + ' ثانية') + '</button>';
      }).join('') + '</div></div>' +
      '</div>' +
      '<p class="hint">التكرار يشتغل على الآية اللي بتتسمع؛ وبعده يروح لللي بعدها. الوقفة بتديك وقت تردّد ورا القارئ.</p>',
      { label: 'تحكم التلاوة' });

    function paint() {
      $$('[data-speed]', sheet).forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.speed) === Number(state.settings.speed || 1)); });
      $$('[data-rep]', sheet).forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.rep) === Number(state.settings.repeat || 1)); });
      $$('[data-gap]', sheet).forEach(function (b) { b.classList.toggle('is-on', Number(b.dataset.gap) === Number(state.settings.gap || 0)); });
    }
    sheet.addEventListener('click', function (e) {
      var b = e.target.closest('[data-speed],[data-rep],[data-gap]');
      if (!b) return;
      if (b.dataset.speed) { setSetting('speed', Number(b.dataset.speed)); if (audio.applyRate) audio.applyRate(); }
      if (b.dataset.rep) setSetting('repeat', Number(b.dataset.rep));
      if (b.dataset.gap) setSetting('gap', Number(b.dataset.gap));
      paint();
    });
  }
  function bindPlayerCtl() {
    var b = document.getElementById('pCtl');
    if (!b) return;
    b.innerHTML = I.sliders;
    b.addEventListener('click', function () { openReciteSheet(); });
  }

  /* ---------------- motion ---------------- */

  // physical, decelerating motion only: nothing bounces, nothing loops,
  // and the whole layer switches off under prefers-reduced-motion.
  function motionOK() {
    try { return !window.matchMedia('(prefers-reduced-motion: reduce)').matches; } catch (e) { return true; }
  }
  var seen = {};
  function fresh(key) {
    if (!motionOK() || seen[key]) return false;
    seen[key] = 1;
    return true;
  }
  function countUp(el, to, dur) {
    to = Number(to) || 0;
    dur = dur || 720;
    if (!motionOK()) { el.textContent = ar(to); return; }
    var t0 = 0;
    el.textContent = ar(0);
    function step(ts) {
      if (!t0) t0 = ts;
      var p = Math.min(1, (ts - t0) / dur);
      el.textContent = ar(Math.round(to * (1 - Math.pow(1 - p, 3))));
      if (p < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
  }
  function bindCounts(root) {
    var els = $$('[data-count]', root || document);
    if (!els.length) return;
    function run(el) {
      if (el.dataset.counted) return;
      el.dataset.counted = '1';
      countUp(el, el.dataset.count);
    }
    if (!('IntersectionObserver' in window)) { els.forEach(run); return; }
    var io = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { run(e.target); io.unobserve(e.target); } });
    }, { threshold: .3 });
    els.forEach(function (el) {
      var r = el.getBoundingClientRect();
      if (r.top < window.innerHeight && r.bottom > 0) run(el);
      else io.observe(el);
    });
  }
  // entrance order: 40ms apart, capped so a 286-ayah list never feels slow
  function stagger(root, cap) {
    cap = cap || 8;
    $$('.list > li, .tiles > *, .set-row, .set-col, .hit, .tjrow, .tnote, .card__rows > *', root || document).forEach(function (el, i) {
      el.style.setProperty('--i', String(Math.min(i, cap)));
    });
  }

  // a drawn rosette that blooms once and dissolves: confirmation, not a toast
  function petal(rot) {
    return '<path pathLength="100" transform="rotate(' + rot + ' 32 32)" d="M32 8.5c3.2 4.4 3.2 9.6 0 14-3.2-4.4-3.2-9.6 0-14z"/>';
  }
  var PING = '<svg viewBox="0 0 64 64" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" aria-hidden="true">' +
    '<circle cx="32" cy="32" r="22" pathLength="100" stroke-opacity=".45"/>' +
    '<circle cx="32" cy="32" r="12.5" pathLength="100"/>' +
    petal(0) + petal(60) + petal(120) + petal(180) + petal(240) + petal(300) +
    '<circle cx="32" cy="32" r="2.3" fill="currentColor" stroke="none"/>' +
    '</svg>';
  function ornamentPing(x, y) {
    if (!motionOK()) return;
    var d = document.createElement('div');
    d.className = 'orn-ping';
    d.setAttribute('aria-hidden', 'true');
    if (!x) {
      // never over the ayat: the seal blooms on the المحفوظات tab, where the ayah now lives
      var cands = $$('a[href="#/saved"]'), best = null;
      cands.forEach(function (a) {
        var r = a.getBoundingClientRect();
        if (r.width && (!best || r.top > best.top)) best = r;
      });
      if (best) { x = best.left + best.width / 2; y = best.top + best.height / 2 - 6; }
      else { x = window.innerWidth / 2; y = window.innerHeight - 44; }
    }
    d.style.left = Math.round(x) + 'px';
    d.style.top = Math.round(y) + 'px';
    d.innerHTML = PING;
    document.body.appendChild(d);
    setTimeout(function () { if (d.parentNode) d.parentNode.removeChild(d); }, 1000);
  }

  // an illuminated rosette for ayah numbers: two petal weights, a fine ring,
  // an inner rule, a warm disc behind the numeral and a hairline tie to the text
  function petal(rTip, rBase, w) {
    var yt = 32 - rTip, yb = 32 - rBase, L = yb - yt;
    return 'M36 ' + yt +
      'C' + (36 + w) + ' ' + (yt + L * 0.18) + ' ' + (36 + w) + ' ' + (yb - L * 0.18) + ' 36 ' + yb +
      'C' + (36 - w) + ' ' + (yb - L * 0.18) + ' ' + (36 - w) + ' ' + (yt + L * 0.18) + ' 36 ' + yt + 'Z';
  }
  function rosette() {
    var p = '', k;
    for (k = 0; k < 8; k++) {
      p += '<path class="rs-o" transform="rotate(' + (k * 45 + 22.5) + ' 36 32)" ' +
        'd="' + petal(26.0, 20.4, 2.4) + '"/>';
    }
    for (k = 0; k < 8; k++) {
      p += '<path class="rs-i" transform="rotate(' + (k * 45) + ' 36 32)" ' +
        'd="' + petal(19.2, 14.6, 1.5) + '"/>';
    }
    return '<svg class="rs" viewBox="0 0 74 64" fill="none" stroke="currentColor" aria-hidden="true">' +
      '<circle class="rs-disc" cx="36" cy="32" r="14.2" stroke="none"/>' +
      '<circle class="rs-disc2" cx="36" cy="32" r="14.2" stroke="none"/>' +
      '<circle class="rs-rule" cx="36" cy="32" r="19.8"/>' +
      '<circle class="rs-ring" cx="36" cy="32" r="26.4"/>' +
      p +
      '<path class="rs-tie" d="M62.6 32c3.4 0 5 1.8 8 1.8"/>' +
      '</svg>';
  }

  // the page re-inks when the script, mode or size changes: one gesture, no loop
  var inkT = null;
  function inkPulse() {
    if (!motionOK()) return;
    var m = document.querySelector('main');
    if (!m) return;
    m.dataset.ink = '1';
    clearTimeout(inkT);
    setTimeout(function () { stagger(document); }, 60);
    inkT = setTimeout(function () { m.dataset.ink = '0'; }, 900);
  }

  // the reader's bar tucks away as you read down and returns the moment you scroll up
  var barT = null, lastY = 0;
  function bindBarTuck() {
    window.addEventListener('scroll', function () {
      var bar = document.getElementById('bar');
      if (!bar) return;
      if (location.hash.indexOf('#/s/') !== 0) { bar.classList.remove('bar--tuck'); return; }
      var y = window.pageYOffset || 0;
      clearTimeout(barT);
      if (y < 60) bar.classList.remove('bar--tuck');
      else if (y > lastY + 8) bar.classList.add('bar--tuck');
      else if (y < lastY - 6) bar.classList.remove('bar--tuck');
      lastY = y;
    }, { passive: true });
  }

  document.addEventListener('click', function (e) {
    var t = e.target.closest && e.target.closest('[data-mode],[data-tajweed],[data-size],[data-style],.switch');
    if (t) inkPulse();
  }, true);
  document.addEventListener('change', function (e) {
    if (e.target && (e.target.id === 'styleSel' || e.target.id === 'tafsirSel')) inkPulse();
  }, true);
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', bindBarTuck);
  else bindBarTuck();

  /* ---------------- reveal ---------------- */

  var io = null;
  function observeReveal(root) {
    if (!('IntersectionObserver' in window)) {
      $$('.reveal', root).forEach(function (e) { e.classList.add('in'); });
      return;
    }
    if (io) io.disconnect();
    var items = $$('.reveal', root || document);
    io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add('in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.02 });
    items.forEach(function (e) {
      var r = e.getBoundingClientRect();
      if (r.top < window.innerHeight * 0.98 && r.bottom > 0) e.classList.add('in');
      else io.observe(e);
    });
    // never let a reveal stay hidden: after a beat, show whatever is left
    setTimeout(function () {
      items.forEach(function (e) { if (!e.classList.contains('in')) e.classList.add('in'); });
    }, 900);
  }


  /* ---------------- the basket: a deleted thing visibly goes in ---------------- */

  var BIN_SVG = '<svg class="bin__svg" viewBox="0 0 44 44" aria-hidden="true">' +
    '<path class="bin__mouth" d="M4.4 11.6c0-2.4 7.9-4.3 17.6-4.3s17.6 1.9 17.6 4.3-7.9 4.3-17.6 4.3S4.4 14 4.4 11.6z"/>' +
    '<path class="bin__rim" d="M5.6 14.1c4.5 2.6 28.3 2.6 32.8 0"/>' +
    '<path class="bin__body" d="M6.2 12.2 9.4 34.2c.3 2.5 2.1 4.4 4.6 4.4h12c2.5 0 4.3-1.9 4.6-4.4l3.2-22"/>' +
    '<path class="bin__weave" d="M8.7 22.4c7.6 2.1 19 2.1 26.6 0"/>' +
    '<path class="bin__weave" d="M10.1 30.2c6.5 1.5 17.3 1.5 23.8 0"/>' +
    '</svg>';

  function rectOf(el) {
    if (!el || !el.getBoundingClientRect) return null;
    var r = el.getBoundingClientRect();
    if (!r.width && !r.height) return null;
    return r;
  }

  /* slips: [{ text, from: Element|DOMRect }] — each one flies from where it stood into the basket */
  function binDrop(opts) {
    opts = opts || {};
    var done = opts.done || function () {};
    var slips = opts.slips || [];
    if (!motionOK() || !document.body) { done(); return; }

    var bin = document.createElement('div');
    bin.className = 'bin';
    bin.setAttribute('aria-hidden', 'true');
    bin.innerHTML = '<div class="bin__wrap">' + BIN_SVG + '</div>';
    document.body.appendChild(bin);
    var wrap = bin.querySelector('.bin__wrap');
    document.body.classList.add('is-binning');
    requestAnimationFrame(function () { bin.classList.add('is-open'); });

    var mouth = wrap.getBoundingClientRect();
    var tx = mouth.left + mouth.width / 2;
    var ty = mouth.top + 12;
    var delay = 0;

    slips.forEach(function (slip) {
      var from = rectOf(slip.from) || { left: tx - 40, top: ty - 130, width: 80, height: 22 };
      var el = document.createElement('div');
      el.className = 'bin__item';
      el.style.left = (from.left + from.width / 2 - 40) + 'px';
      el.style.top = (from.top + from.height / 2 - 12) + 'px';
      el.innerHTML = '<div class="bin__slip">' + esc(slip.text || '') + '</div>';
      document.body.appendChild(el);
      var dx = tx - (from.left + from.width / 2);
      var dy = ty - (from.top + from.height / 2);
      var anim = el.animate([
        { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 0 },
        { transform: 'translate(' + (dx * .5).toFixed(1) + 'px,' + (dy * .3 - 52).toFixed(1) + 'px) scale(.82) rotate(-8deg)', opacity: 1, offset: .55 },
        { transform: 'translate(' + dx.toFixed(1) + 'px,' + dy.toFixed(1) + 'px) scale(.12) rotate(-24deg)', opacity: .15, offset: 1 }
      ], { duration: 540, delay: delay, easing: 'cubic-bezier(.36,.72,.24,1)', fill: 'both' });
      anim.onfinish = function () {
        el.remove();
        wrap.classList.add('is-hit');
        setTimeout(function () { wrap.classList.remove('is-hit'); }, 360);
      };
      delay += 120;
    });

    setTimeout(function () {
      bin.classList.remove('is-open');
      setTimeout(function () {
        bin.classList.add('is-gone');
        done();
        setTimeout(function () { bin.remove(); document.body.classList.remove('is-binning'); }, 300);
      }, 210);
    }, delay + 560);
  }

  /* ---------------- a press you can see, even on a fast tap ---------------- */

  var PRESSABLE = '.btn, .iconbtn, .tile, .seg button, .themepick__b, .sheet-actions button, .field button, .tabs a, .fih__row, .row, .chip, .more, .hit, .pager a, .tools__tj, .tools__jump button, .stepper button, .amark';
  document.addEventListener('pointerdown', function (e) {
    var el = e.target && e.target.closest ? e.target.closest(PRESSABLE) : null;
    if (!el) return;
    el.classList.add('is-press');
    clearTimeout(el._pressT);
    el._pressT = setTimeout(function () { el.classList.remove('is-press'); }, 230);
  }, true);
  document.addEventListener('pointercancel', function (e) {
    var el = e.target && e.target.closest ? e.target.closest(PRESSABLE) : null;
    if (el) el.classList.remove('is-press');
  }, true);

  applyTheme();
  applySize();

  return {
    $: $, $$: $$, ar: ar, esc: esc, norm: norm, pad3: pad3, stripTags: stripTags,
    store: store, save: save, drop: drop, J: J,
    state: state, SIZES: SIZES,
    setTheme: setTheme, toggleTheme: toggleTheme, stepSize: stepSize, setSetting: setSetting,
    setOrnament: setOrnament, setFrame: setFrame, THEMES: THEMES, ORNAMENTS: ORNAMENTS,
    applyTheme: applyTheme, applySize: applySize,
    getMeta: getMeta, getJuz: getJuz, getSurah: getSurah, getSearch: getSearch,
    surahMeta: surahMeta, surahName: surahName, offset: offset, key: key,
    isSaved: isSaved, toggleSave: toggleSave, noteOf: noteOf, saveNote: saveNote,
    notesCount: notesCount, setLast: setLast,
    icons: I, toast: toast, openSheet: openSheet, closeSheet: closeSheet, binDrop: binDrop,
    modalPush: modalPush, modalRelease: modalRelease,
    audio: audio, ayahText: ayahText, copyAyah: copyAyah, renderShare: renderShare,
    observeReveal: observeReveal, reciterLabel: reciterLabel, reciters: RECITERS, reciterDef: reciterDef,
    helpOn: helpOn, findHelp: findHelp, setHelp: setHelp, pct: pct,
    khatmaPlan: khatmaPlan, khatmaSet: khatmaSet, khatmaState: khatmaState, KHATMA_DAYS: KHATMA_DAYS,
    khatmaMark: khatmaMark, khatmaUnmark: khatmaUnmark, khatmaFree: khatmaFree, khatmaGate: khatmaGate,
    khatmaDayNo: khatmaDayNo, khatmaJuzDone: khatmaJuzDone, verseIndex: verseIndex, versePos: versePos,
    totalAyat: totalAyat, pageOf: pageOf, getPages: getPages, todayKey: todayKey, KHATMA_MAX: KHATMA_MAX,
    dayKey: dayKey, daysLog: daysLog, markDay: markDay, streaks: streaks, lastDays: lastDays,
    openReciteSheet: openReciteSheet, bindPlayerCtl: bindPlayerCtl,
    motionOK: motionOK, fresh: fresh, countUp: countUp, bindCounts: bindCounts,
    stagger: stagger, ornamentPing: ornamentPing, PING: PING, rosette: rosette, inkPulse: inkPulse,
    STYLES: STYLES, styleInfo: styleInfo, getEdition: getEdition, getTajweed: getTajweed,
    TAJWEED: TAJWEED, TAJWEED_ORDER: TAJWEED_ORDER, tajweedHtml: tajweedHtml,
    downloadOffline: downloadOffline, offlineInfo: offlineInfo, clearOffline: clearOffline,
    hasOfflineCache: hasOfflineCache, fmtBytes: fmtBytes, OFFLINE_CACHE: OFFLINE_CACHE
  };
})();
