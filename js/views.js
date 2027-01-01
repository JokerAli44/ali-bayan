/* ============================================================
   views.js — dashboard, index, saved, settings, search
   ============================================================ */
window.App = window.App || {};
(function (A) {
  'use strict';
  var Q = window.Q, $ = Q.$, $$ = Q.$$, ar = Q.ar, esc = Q.esc;

  // a switch's state is carried three ways: aria-checked for assistive tech,
  // the brass track and engraved check for the eye, and the word beside it
  function setSwitchState(b, on) {
    b.setAttribute('aria-checked', String(on));
    var row = b.parentElement;
    var st = row ? row.querySelector('.set-state') : null;
    if (st) { st.setAttribute('data-on', on ? '1' : '0'); st.textContent = on ? 'مفعّل' : 'مغلق'; }
  }

  A.FLOURISH = '<svg viewBox="0 0 52 14" width="52" height="14" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" aria-hidden="true">' +
    '<path pathLength="100" d="M2 7h12M38 7h12" stroke-opacity=".4"/>' +
    '<path pathLength="100" d="M22 8.6c-3.6 1.8-7.4.4-9-2-1.2-1.9.3-3.9 2.3-3.5 1.6.3 2 1.9 1.2 2.7-.7.7-1.9.3-1.9-.5"/>' +
    '<path pathLength="100" d="M30 8.6c3.6 1.8 7.4.4 9-2 1.2-1.9-.3-3.9-2.3-3.5-1.6.3-2 1.9-1.2 2.7.7.7 1.9.3 1.9-.5"/>' +
    '<path pathLength="100" d="M26 1.6c1.9 1.8 1.9 4.9 0 6.8-1.9-1.9-1.9-5 0-6.8z"/>' +
    '<path pathLength="100" d="M26 10.4c1.3 1.2 1.3 2.4 0 3.2-1.3-.8-1.3-2 0-3.2z" stroke-opacity=".6"/></svg>';

  A.ORN = '<svg class="orn" width="190" height="22" viewBox="0 0 190 22" fill="none" stroke="currentColor" stroke-width="1.1" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M8 11h44M138 11h44" stroke-opacity=".32"/>' +
    '<path d="M88 14.4c-9 4.2-18.4 1-22.4-5-3-4.8.8-9.8 5.8-8.8 4 .8 5 4.8 3 6.8-1.8 1.8-4.8.8-4.8-1.2"/>' +
    '<path d="M102 14.4c9 4.2 18.4 1 22.4-5 3-4.8-.8-9.8-5.8-8.8-4 .8-5 4.8-3 6.8 1.8 1.8 4.8.8 4.8-1.2"/>' +
    '<path d="M95 2.4c4.9 4.7 4.9 12.6 0 17.2-4.9-4.6-4.9-12.5 0-17.2z"/>' +
    '<path d="M95 6v10" stroke-opacity=".55"/>' +
    '<path d="M74.5 5.4c-2.4-1-3.6-3.4-3-5.2" stroke-opacity=".6"/>' +
    '<path d="M115.5 5.4c2.4-1 3.6-3.4 3-5.2" stroke-opacity=".6"/></svg>';

  A.footer = function () {
    return '<div class="foot">' +
      'النص القرآني: <a href="https://api.quran.com" target="_blank" rel="noopener">Quran.com API</a> (الرسم العثماني) · ' +
      'التفسير: الميسر والسعدي عبر <a href="https://api.quran.com" target="_blank" rel="noopener">Quran.com</a> · ' +
      'التلاوة: <a href="https://alquran.cloud" target="_blank" rel="noopener">cdn.islamic.network</a> · ' +
      'تحقّق النص: <bdi dir="ltr"><a href="https://tanzil.net" target="_blank" rel="noopener">Tanzil.net</a>.</bdi><br>' +
      'كل نص من مصدره كما هو، لا يُولَّد نص قرآني ولا تفسير. المحفوظات والملاحظات محفوظة على جهازك فقط.' +
      '</div>';
  };

  A.errorBlock = function (title, err, retryAttr) {
    return '<div class="err"><h2>' + esc(title) + '</h2>' +
      '<p>الملف ماقدرش يتحمّل من المصدر' + (err && err.message ? ' (<span dir="ltr">' + esc(err.message) + '</span>)' : '') +
      '. النص لا يُولَّد ولا يُستبدل بأي حال. اتأكد من الاتصال وجرّب تاني.</p>' +
      '<div class="err__actions"><button class="btn btn--primary" type="button" ' + (retryAttr || 'data-retry') + '>حاول تاني</button>' +
      '<a class="btn" href="#/">الرئيسية</a></div></div>';
  };

  /* ---------------- the help note ----------------
     While help mode is on, tapping a control raises a short note beside it
     that says what the control does. The note never blocks the page: it
     fades away by itself, or on «تمام». */
  var tipTimer = null;
  A.tip = function (el, text, actionLabel) {
    var old = document.querySelector('.tip');
    if (old) old.remove();
    clearTimeout(tipTimer);
    if (!el || !text) return;
    var tip = document.createElement('div');
    tip.className = 'tip';
    tip.setAttribute('role', 'status');
    tip.innerHTML = '<i class="tip__bead"></i><p class="tip__t">' + esc(text) + '</p>' +
      (actionLabel ? '<button class="tip__go" type="button">' + esc(actionLabel) + '</button>' : '') +
      '<button class="tip__x" type="button" aria-label="تمام">' + Q.icons.close + '</button>';
    document.body.appendChild(tip);
    var r = el.getBoundingClientRect();
    var w = tip.offsetWidth || 292;
    var h = tip.offsetHeight || 96;
    var vw = window.innerWidth, vh = window.innerHeight;
    var tabsEl = document.querySelector('.tabbar');
    var tabsH = tabsEl ? tabsEl.getBoundingClientRect().height : 0;
    var safeTop = 12, safeBottom = vh - Math.max(tabsH, 12) - 12, pad = 10;
    var startX = Math.round(Math.max(10, Math.min(vw - w - 10, r.left)));
    // the note must never sit on a control: it tries under the control, then
    // above it, then docked at the foot or the head of the screen, and takes
    // the first place where it covers nothing else that can be tapped
    var others = Array.prototype.filter.call(
      document.querySelectorAll('a, button, input, select, textarea, [role="button"], .kh-opt'),
      function (n) { return n !== el && !el.contains(n) && !tip.contains(n) && n.offsetParent !== null; }
    ).map(function (n) { return n.getBoundingClientRect(); });
    function covered(top) {
      var area = 0, a = { left: startX, right: startX + w, top: top, bottom: top + h };
      if (top < safeTop || top + h > safeBottom) area += 1e6;
      for (var i = 0; i < others.length; i++) {
        var o = others[i];
        var ox = Math.min(a.right, o.right) - Math.max(a.left, o.left);
        var oy = Math.min(a.bottom, o.bottom) - Math.max(a.top, o.top);
        if (ox > 0 && oy > 0) area += ox * oy;
      }
      return area;
    }
    var spots = [r.bottom + pad, r.top - h - pad, safeBottom - h, safeTop];
    var best = spots[0], bestScore = Infinity;
    for (var si = 0; si < spots.length; si++) {
      var sc = covered(spots[si]);
      if (sc < bestScore) { bestScore = sc; best = spots[si]; }
      if (sc === 0) break;
    }
    if (bestScore === 0 && (best === spots[2] || best === spots[3])) {
      // docked: the note runs the width of the page, clear of every control
      tip.classList.add('is-dock');
      tip.style.insetInlineStart = '12px';
      tip.style.insetInlineEnd = '12px';
      h = tip.offsetHeight || h;
      best = (best === spots[3]) ? safeTop : safeBottom - h;
    } else {
      tip.style.insetInlineStart = startX + 'px';
    }
    var finalTop = Math.round(Math.max(safeTop, Math.min(safeBottom - h, best)));
    if (finalTop < r.bottom + 4 && finalTop + h > r.top - 4) {
      // the clamp pushed it back onto the control: take the other side instead
      finalTop = (r.bottom + pad + h <= safeBottom) ? Math.round(r.bottom + pad)
        : Math.round(Math.max(safeTop, Math.min(safeBottom - h, r.top - h - pad)));
    }
    tip.style.top = finalTop + 'px';
    if (finalTop < r.top) tip.classList.add('is-above');   // bead points down at the control
    requestAnimationFrame(function () { tip.classList.add('is-in'); });
    tip.addEventListener('click', function (e) {
      if (e.target.closest('.tip__go')) {
        tip.remove(); clearTimeout(tipTimer);
        if (el && el.click) { A.helpBypass = true; el.click(); A.helpBypass = false; }
        return;
      }
      if (e.target.closest('.tip__x') || e.target === tip) { tip.remove(); clearTimeout(tipTimer); }
    });
    tipTimer = setTimeout(function () { if (tip.parentNode) tip.remove(); }, 6500);
  };

  A.helpTap = function (e) {
    if (A.helpBypass) return;
    if (!Q.helpOn || !Q.helpOn()) return;
    if (e.target.closest('.tip') || e.target.closest('.tour')) return;
    if (document.querySelector('.tour')) return; // the first-run tour is already explaining
    var hit = Q.findHelp(e.target);
    if (!hit) return;
    // navigation is held back for one tap so the note can be read; the note
    // then offers to run the control, so nothing is ever trapped
    if (hit.block) e.preventDefault();
    A.tip(hit.el, hit.text, hit.block ? 'نفّذها' : null);
  };

  /* ---------------- first-run guidance ----------------
     The app explains its own controls in place, once, the way a printed
     manual would: a small ruled note under the button it is talking about,
     the button itself outlined in brass, and nothing else dimmed. */
  A.tour = function (key, steps) {
    if (Q.helpOn && !Q.helpOn()) return false;
    try { if (localStorage.getItem('q.tour.' + key) === '1') return false; } catch (e) { return false; }
    if (!steps || !steps.length) return false;
    var i = 0;
    var oldTip = document.querySelector('.tip');
    if (oldTip) oldTip.remove();
    var root = document.createElement('div');
    root.className = 'tour';
    Q.modalPush(closeTour);
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-label', 'شرح الأزرار');
    document.body.appendChild(root);

    function clearLit() {
      var lit = document.querySelectorAll('.tour-lit');
      for (var k = 0; k < lit.length; k++) lit[k].classList.remove('tour-lit');
    }
    function finish(byBack) {
      clearLit();
      root.remove();
      try { localStorage.setItem('q.tour.' + key, '1'); } catch (e) {}
      if (!byBack && Q.modalRelease) Q.modalRelease(closeTour);
    }
    function closeTour(byBack) { finish(byBack); }
    function paint() {
      clearLit();
      var st = steps[i];
      var t = st.sel ? document.querySelector(st.sel) : null;
      root.innerHTML = '<div class="tour__in">' +
        '<div class="tour__head"><span class="tour__k">شرح ' + ar(i + 1) + ' من ' + ar(steps.length) + '</span>' +
        '<i class="tour__rule"></i><i class="tour__bead"></i></div>' +
        '<p class="tour__t">' + st.text + '</p>' +
        '<div class="tour__row"><button class="btn btn--sm btn--primary" type="button" data-tour="next">' +
        (i === steps.length - 1 ? 'تمام' : 'التالي') + '</button>' +
        '<button class="btn btn--sm btn--ghost" type="button" data-tour="skip">تخطّي الشرح</button>' +
        '<button class="btn btn--sm btn--ghost" type="button" data-tour="off">متظهرش تاني</button></div>' +
        '</div>';
      // the panel sits at the foot of the page, so the control it is talking
      // about is moved into the clear space above it, never left underneath
      if (t) {
        t.classList.add('tour-lit');
        var r = t.getBoundingClientRect();
        var panel = root.querySelector('.tour__in');
        var limit = panel ? panel.getBoundingClientRect().top - 14 : window.innerHeight - 190;
        if (r.top < 74 || r.bottom > limit) {
          var want = Math.max(0, window.scrollY + r.top - 116);
          try { window.scrollTo({ top: want, behavior: 'smooth' }); } catch (e) { window.scrollTo(0, want); }
        }
      }
    }
    root.addEventListener('click', function (e) {
      var b = e.target.closest('[data-tour]');
      if (!b) return;
      if (b.dataset.tour === 'skip') { finish(); return; }
      if (b.dataset.tour === 'off') { Q.setHelp(false); finish(); Q.toast('اتقفل الشرح. تقدر ترجّعه من الإعدادات.'); return; }
      if (i === steps.length - 1) { finish(); return; }
      i++;
      paint();
    });
    paint();
    return true;
  };

  A.skeleton = function (rows) {
    var h = '';
    for (var i = 0; i < (rows || 3); i++) h += '<div class="skel" style="width:' + (90 - i * 15) + '%"></div>';
    return h;
  };

  /* ---------------- dashboard ---------------- */

  /* ---------------- the reading streak ----------------
     Counted from the days the reader was actually opened, and shown as the
     last fortnight laid out like a register: a filled cell is a day read. */
  A.afterRoute = function (key) {
    if (key !== 'home') return;
    var main = document.getElementById('main');
    if (!main || main.querySelector('.streak')) return;
    var st = Q.streaks(), strip = Q.lastDays(14);
    var cells = strip.map(function (d) {
      return '<span class="streak__d' + (d.on ? ' is-on' : '') + (d.today ? ' is-today' : '') +
        '" title="' + d.key + '"><b>' + Q.ar(d.n) + '</b></span>';
    }).join('');
    var say = st.current > 1 ? Q.ar(st.current) + ' أيام ورا بعض'
      : (st.current === 1 ? 'النهارده أول يوم في الواصل' : 'لسه مفيش يوم متسجل');
    var el = document.createElement('section');
    el.className = 'sect streak';
    el.innerHTML =
      '<div class="sect__head"><h2>واصل القراءة</h2><span class="sect__n">' + say + '</span></div>' +
      '<div class="streak__grid">' + cells + '</div>' +
      '<p class="streak__foot"><span>أطول واصل: <b>' + Q.ar(st.longest) + '</b> يوم</span><i></i>' +
      '<span>أيام قراءة: <b>' + Q.ar(st.total) + '</b></span><i></i>' +
      '<span>آخر ١٤ يوم</span></p>';
    var cont = main.querySelector('.cont');
    if (cont && cont.parentNode === main) main.insertBefore(el, cont.nextSibling);
    else main.insertBefore(el, main.firstChild);
  };

  A.viewHome = async function () {
    A.bar({ home: true });
    A.tabs('home');
    var hero = document.getElementById('hero');
    hero.hidden = false;
    document.getElementById('heroIn').innerHTML =
      '<h1 class="display"><span class="w">القرآن</span> <span class="w">الكريم</span></h1>' +
      '<p class="lede" id="heroVerse">…</p>' +
      '<div class="hero__row">' +
      '<a class="btn btn--primary" href="#/s/1">' + Q.icons.book + ' ابدأ القراءة</a>' +
      '<a class="btn" href="#/search">' + Q.icons.search + ' ابحث في القرآن</a>' +
      '</div>';
    // the hero settles once per visit: words rise, then the verse, then the buttons
    hero.dataset.anim = '0';
    void hero.offsetWidth;
    hero.dataset.anim = '1';
    clearTimeout(hero._t);
    hero._t = setTimeout(function () { hero.dataset.anim = '0'; }, 1500);
    // hero line is a verse from the data, never typed by hand
    Q.getSurah(17).then(function (sr) {
      var v = sr.verses[81];
      var el = document.getElementById('heroVerse');
      if (v && el) {
        el.innerHTML = '<span style="font-family:var(--f-quran);font-size:1.35rem;line-height:2.1;display:block;color:rgba(248,242,227,.94)">' +
          esc(v.text) + '</span><span style="font-size:.68rem;letter-spacing:.06em;color:var(--brass-300)">سورة الإسراء · الآية ٨٢</span>';
      }
    }).catch(function () {});

    var main = document.getElementById('main');
    main.classList.add('no-top');
    main.innerHTML = '<div class="cont"><div class="skel" style="width:60%"></div></div>';

    var meta;
    try { meta = await Q.getMeta(); }
    catch (e) { main.innerHTML = A.errorBlock('تعذّر تحميل فهرس السور', e); A.bindRetry(); return; }

    var last = Q.state.last;
    var juzList = [];
    try { juzList = await Q.getJuz(); } catch (e) { juzList = []; }
    function juzOf(su, ay) {
      var j = 1;
      juzList.forEach(function (x) { if (x.s < su || (x.s === su && x.a <= ay)) j = x.juz; });
      return j;
    }

    // the continue-reading card is the showpiece of the screen: an illuminated panel,
    // a full rosette medallion, the surah name in Aref Ruqaa, then the way back in
    function contShow(o) {
      var panel = '<span class="cont__panel" aria-hidden="true">' +
        '<svg class="cont__rules" viewBox="0 0 100 100" preserveAspectRatio="none">' +
        '<path class="r1" pathLength="100" d="M0 1.2H100M100 1.2V100M100 100H0M0 100V1.2"/>' +
        '<path class="r2" pathLength="100" d="M0 5.6H100M100 5.6V100M100 100H0M0 100V5.6"/>' +
        '</svg>' +
        '<i class="cont__c cont__c--tl"></i><i class="cont__c cont__c--tr"></i>' +
        '<i class="cont__c cont__c--bl"></i><i class="cont__c cont__c--br"></i>' +
        '<span class="cont__cart">' + esc(o.label) + '</span>' +
        '</span>';
      var medal = '<span class="cont__medal">' +
        '<span class="cont__emb" aria-hidden="true">' + Q.rosette() + '</span>' +
        '<span class="cont__ink" aria-hidden="true">' + Q.rosette() + '</span>' +
        '<b class="cont__num">' + o.num + '</b></span>';
      var prog = o.pct == null ? '' :
        '<span class="cont__prog"><i style="width:' + o.pct + '%"></i></span>' +
        '<span class="cont__pc">' + o.pc + '</span>';
      return '<a class="cont cont--show reveal" href="' + o.href + '">' + panel + medal +
        '<span class="cont__nm"><i class="ln"></i><span class="cont__name">' + o.name + '</span><i class="ln"></i></span>' +
        '<p class="cont__meta">' + o.meta + '</p>' +
        '<span class="cont__cta">' + o.cta + Q.icons.chevron + '</span>' + prog + '</a>';
    }

    var contHtml;
    if (last && last.s >= 1 && last.s <= 114) {
      var sm = Q.surahMeta(last.s);
      var pct = Math.min(100, Math.round((last.a / sm.verses) * 100));
      contHtml = contShow({
        href: '#/s/' + last.s + '/' + last.a,
        label: 'متابعة القراءة',
        num: ar(last.s),
        name: 'سورة ' + esc(sm.name),
        meta: 'الآية ' + ar(last.a) + ' <i>·</i> الجزء ' + ar(juzOf(last.s, last.a)) + ' <i>·</i> ' + ar(sm.verses) + ' آية',
        cta: 'اقرأ من هنا',
        pct: pct,
        pc: 'أنت في الآية ' + ar(last.a) + ' من ' + ar(sm.verses)
      });
    } else {
      contHtml = contShow({
        href: '#/s/1',
        label: 'ابدأ من هنا',
        num: ar(1),
        name: 'سورة الفاتحة',
        meta: '٧ آيات <i>·</i> مكية <i>·</i> الجزء ١',
        cta: 'اقرأ من هنا'
      });
    }

    var bm = Q.state.bookmarks.slice(0, 3);
    var bmHtml = bm.length
      ? '<ul class="list">' + bm.map(function (b) {
          return '<li><a class="row" href="#/s/' + b.s + '/' + b.a + '" style="align-items:flex-start" ' +
            'data-bm data-bm-s="' + b.s + '" data-bm-a="' + b.a + '">' +
            '<span class="row__n">' + ar(b.a) + '</span>' +
            '<span style="flex:1;min-width:0"><span class="row__t">سورة ' + esc(Q.surahName(b.s)) + '</span>' +
            '<p class="ayah-line" style="margin-top:4px;color:var(--text-soft)"></p></span>' +
            '<span class="row__x">' + Q.icons.chevron + '</span></a></li>';
        }).join('') + '</ul>'
      : '<div class="empty"><strong>مفيش محفوظات لسه</strong>دوس على رقم الآية وأنت بتقرأ واختار «حفظ».</div>';

    var notesN = Q.notesCount();
    var s = Q.state.settings;

    // how far into the mushaf he is, counted from the surah table itself
    var seen = 0;
    (meta.surahs || []).forEach(function (x) { if (last && x.number < last.s) seen += x.verses; });
    var khatma = (last && last.s >= 1) ? Math.min(100, Math.round(((seen + last.a) / 6236) * 100)) : 0;

    var statsHtml =
      '<div class="stats reveal">' +
      '<a class="stats__c" href="#/saved"><b class="stats__n" data-count="' + Q.state.bookmarks.length + '">' + ar(0) + '</b>' +
      '<span class="stats__l">آية محفوظة</span></a>' +
      '<a class="stats__c" href="#/saved?tab=notes"><b class="stats__n" data-count="' + notesN + '">' + ar(0) + '</b>' +
      '<span class="stats__l">ملاحظة تدبّر</span></a>' +
      '<a class="stats__c" href="' + (last ? '#/s/' + last.s + '/' + last.a : '#/s/1') + '">' +
      '<b class="stats__n">' + Q.pct(khatma) + '</b><span class="stats__l">من الختمة</span></a>' +
      '</div>';

    var kp = Q.khatmaPlan ? Q.khatmaPlan() : null;
    var khatmaHtml = kp
      ? '<section class="sect reveal khatma"><div class="sect__head"><h2>خطة الختمة</h2>' +
        '<a class="more" href="#/khatma">الختمة ' + Q.icons.chevronL + '</a></div>' +
        '<div class="khatma__card">' +
        '<div class="khatma__top"><span class="khatma__k">ورد النهارده</span><i class="khatma__rule"></i>' +
        '<b class="khatma__d">اليوم ' + ar(kp.day) + ' من ' + ar(kp.days) + '</b></div>' +
        '<p class="khatma__range">من <b>سورة ' + esc(Q.surahName(kp.from.s)) + '</b> · الآية ' + ar(kp.from.a) +
        ' <span>إلى</span> <b>سورة ' + esc(Q.surahName(kp.to.s)) + '</b> · الآية ' + ar(kp.to.a) + '</p>' +
        '<div class="khatma__bar"><i style="width:' + kp.pct + '%"></i></div>' +
        '<div class="khatma__foot"><span>' + Q.pct(kp.pct) + ' من الختمة · ' + ar(kp.ayat) + ' آية' +
          (kp.pages ? ' · ' + ar(kp.pages) + ' صفحات' : '') + ' النهارده</span>' +
        '<a class="btn btn--sm btn--primary" href="#/s/' + kp.from.s + '/' + kp.from.a + '">اقرأ الورد</a></div>' +
        '</div></section>'
      : '';

    main.innerHTML =
      contHtml +
      statsHtml +
      '<div class="tiles reveal">' +
      '<a class="tile" href="#/index">' + Q.icons.fihrist + '<span>فهرس السور<small>سور وأجزاء</small></span></a>' +
      '<a class="tile" href="#/saved">' + Q.icons.bookmark + '<span>المحفوظات' +
        (Q.state.bookmarks.length
          ? '<small class="tile__stat"><b data-count="' + Q.state.bookmarks.length + '">' + ar(0) + '</b> آية</small><i class="tile__rule"></i>'
          : '<small>فارغة</small>') + '</span></a>' +
      '<a class="tile" href="#/saved?tab=notes">' + Q.icons.note + '<span>ملاحظاتي' +
        (notesN
          ? '<small class="tile__stat"><b data-count="' + notesN + '">' + ar(0) + '</b> ملاحظة</small><i class="tile__rule"></i>'
          : '<small>مفيش ملاحظات</small>') + '</span></a>' +
      '<a class="tile" href="#/settings">' + Q.icons.gear + '<span>الإعدادات<small>الخط والوضع والتفسير</small></span></a>' +
      '</div>' +
      '<div id="dailySlot"></div>' +
      khatmaHtml +
      (Q.state.bookmarks.length
        ? '<section class="sect reveal"><div class="sect__head"><h2>آخر ما حفظت</h2>' +
          '<a class="more" href="#/saved">الكل ' + Q.icons.chevronL + '</a></div>' + bmHtml + '</section>'
        : '') +
      '<section class="sect reveal"><div class="sect__head"><h2>فهرس المصحف</h2>' +
      '<a class="more" href="#/index">كل السور ' + Q.icons.chevronL + '</a></div>' +
      '<form class="field" id="homeSearch" role="search">' + Q.icons.search +
      '<input type="search" name="q" placeholder="ابحث في نص القرآن" aria-label="بحث" autocomplete="off">' +
      '<button type="submit">بحث</button></form>' +
      '<div style="display:flex;gap:var(--sp-2);margin-top:var(--sp-2);flex-wrap:wrap">' +
      '<a class="chip" href="#/index">كل السور</a>' +
      '<a class="chip" href="#/index?tab=juz">الأجزاء ٣٠</a>' +
      [['يس', 36], ['الرحمن', 55], ['الكهف', 18], ['الملك', 67]].map(function (x) {
        return '<a class="chip" href="#/s/' + x[1] + '">' + esc(x[0]) + '</a>';
      }).join('') + '</div>' +
      '<ul class="list" style="margin-top:var(--sp-3)">' +
      meta.surahs.slice(0, 6).map(function (sm2) {
        return '<li><a class="row" href="#/s/' + sm2.number + '">' +
          '<span class="row__n">' + ar(sm2.number) + '</span>' +
          '<span class="row__t">' + esc(sm2.name) + '</span>' +
          '<span class="row__s">' + esc(sm2.place) + ' · ' + ar(sm2.verses) + ' آية</span></a></li>';
      }).join('') + '</ul></section>' +
      A.footer();

    A.bindCommon(main);
    fillBookmarkText(main, bm);

    // آية اليوم: a fixed rotation over the mushaf, read from the surah file.
    // If the file cannot be read the card simply does not appear; the text is never invented.
    (function dailyAyah() {
      var picks = [[2, 255], [18, 10], [94, 5], [55, 13], [39, 53], [3, 139], [13, 28], [65, 3],
                   [24, 35], [51, 56], [21, 87], [40, 60], [16, 97], [29, 69], [57, 4], [68, 4],
                   [7, 56], [47, 7], [59, 22], [49, 13]];
      var now = new Date();
      var doy = Math.floor((now - new Date(now.getFullYear(), 0, 0)) / 86400000);
      var pick = picks[doy % picks.length];
      Q.getSurah(pick[0]).then(function (sr) {
        var v = sr && sr.verses ? sr.verses[pick[1] - 1] : null;
        var slot = document.getElementById('dailySlot');
        if (!v || !slot) return;
        slot.innerHTML = '<section class="daily reveal in">' +
          '<div class="daily__head"><span class="daily__kick">آية اليوم</span>' +
          '<i class="daily__rule"></i><i class="daily__bead"></i></div>' +
          '<p class="daily__t">' + esc(v.text) + '</p>' +
          '<div class="daily__foot"><span>سورة ' + esc(Q.surahName(pick[0])) + ' · الآية ' + ar(pick[1]) + '</span>' +
          '<a class="daily__go" href="#/s/' + pick[0] + '/' + pick[1] + '">اقرأ في سياقها ' + Q.icons.chevron + '</a></div>' +
          '</section>';
      }).catch(function () {});
    })();
    var hs = document.getElementById('homeSearch');
    if (hs) hs.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = hs.q.value.trim();
      location.hash = v ? '#/search?q=' + encodeURIComponent(v) : '#/search';
    });
    Q.observeReveal(main);
  };

  /* ---------------- the khatma section ----------------
     Its own screen: the plan, today's ward with its pages and ayat, the days
     as a register, and the thirty ajza with their page ranges. The reader
     itself stays plain mushaf reading; the ward only adds its two markers and
     its ceiling there. */
  A.viewKhatma = async function () {
    A.bar({ title: 'الختمة', sub: 'خطة · ورد · تقدّم', back: '#/' });
    A.tabs('home');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.classList.remove('no-top');
    main.innerHTML = '<div class="cont"><div class="skel" style="width:60%"></div></div>';

    var meta, juzList = [];
    try { meta = await Q.getMeta(); } catch (e) {
      main.innerHTML = A.errorBlock('تعذّر تحميل بيانات المصحف', e); A.bindRetry(); return;
    }
    try { juzList = await Q.getJuz(); } catch (e) { juzList = []; }
    try { await Q.getPages(); } catch (e) {}

    var total = Q.totalAyat();
    var kp = Q.khatmaPlan();
    var doneIdx = kp ? Math.min(kp.total, kp.doneAyat) : ((Q.state.last && Q.state.last.s) ? Q.verseIndex(Q.state.last.s, Q.state.last.a) + 1 : 0);
    var pct = total ? Math.round((doneIdx / total) * 100) : 0;

    // the ring: drawn, with the share of the mushaf read
    var R = 54, C = 2 * Math.PI * R;
    var ring = '<svg class="kh-ring" viewBox="0 0 128 128" aria-hidden="true">' +
      '<circle class="kh-ring__bg" cx="64" cy="64" r="' + R + '"/>' +
      '<circle class="kh-ring__fg" cx="64" cy="64" r="' + R + '" stroke-dasharray="' + C.toFixed(1) +
      '" stroke-dashoffset="' + (C * (1 - pct / 100)).toFixed(1) + '"/>' +
      '<circle class="kh-ring__in" cx="64" cy="64" r="' + (R - 9) + '"/>' +
      '</svg>';

    var heroMeta = kp
      ? '<div class="kh-hero__meta"><span>اليوم ' + ar(kp.day) + ' من ' + ar(kp.days) + '</span><i></i>' +
        '<span>' + ar(kp.perDayPages) + ' صفحات كل يوم</span><i></i>' +
        '<span>باقي ' + ar(kp.daysLeft) + ' يوم</span></div>'
      : '<div class="kh-hero__meta"><span>مفيش خطة لسه</span><i></i><span>اكتب عدد الأيام تحت ويبدأ الورد من النهارده</span></div>';

    // today's ward: the range, what it is worth in ayat and in pages, and the way in
    var ward = kp
      ? '<div class="kh-card' + (kp.done ? ' is-done' : '') + '">' +
        '<div class="kh-card__top"><span class="kh-k">ورد النهارده</span><i class="kh-rule"></i>' +
        '<b class="kh-day">اليوم ' + ar(kp.day) + '</b></div>' +
        '<p class="kh-range">من <b>سورة ' + esc(Q.surahName(kp.from.s)) + '</b> · الآية ' + ar(kp.from.a) +
        ' <span>إلى</span> <b>سورة ' + esc(Q.surahName(kp.to.s)) + '</b> · الآية ' + ar(kp.to.a) + '</p>' +
        '<div class="kh-chips">' +
        '<span class="kh-chip"><b>' + ar(kp.ayat) + '</b> آية</span>' +
        (kp.pages ? '<span class="kh-chip"><b>' + ar(kp.pages) + '</b> صفحات</span>' +
          '<span class="kh-chip kh-chip--soft">ص ' + ar(kp.pageFrom) + (kp.pageTo > kp.pageFrom ? '–' + ar(kp.pageTo) : '') + '</span>' : '') +
        '</div>' +
        '<div class="kh-acts">' +
        '<a class="btn btn--sm btn--primary" href="#/s/' + kp.from.s + '/' + kp.from.a + '">اقرأ الورد</a>' +
        (kp.done
          ? '<button class="btn btn--sm is-done" type="button" data-kh-undo="' + kp.day + '">' + Q.icons.check + ' خلص النهارده</button>'
          : '<button class="btn btn--sm" type="button" data-kh-done="' + kp.to.s + ':' + kp.to.a + '">خلّصته</button>') +
        '<a class="btn btn--sm btn--ghost" href="#/s/' + kp.to.s + '/' + kp.to.a + '">آخر الورد</a>' +
        '</div>' +
        (kp.done ? '<p class="kh-note">ورد النهارده خلص. الورد الجاي بكرة الصبح إن شاء الله، ومش هتقدر تقرا بعده النهارده إلا لو فتحت القراءة الحرة.</p>' : '') +
        (kp.freeToday ? '<p class="kh-note">القراءة الحرة مفتوحة النهارده. الورد لسه محسوب زي ما هو.</p>' : '') +
        '</div>'
      : '<div class="kh-card kh-card--empty"><b>لسه مفيش خطة</b>' +
        '<p>اكتب عدد الأيام اللي تحبها تحت، والتطبيق يقسّم لك المصحف ورد كل يوم بالآيات والصفحات.</p></div>';

    var juzDone = 0;
    var jz = Q.khatmaJuzDone(juzList, doneIdx);
    var juzHtml = juzList.map(function (j, i) {
      var st = jz[i];
      if (st.done) juzDone++;
      var p1 = Q.pageOf(j.s, j.a);
      var nextJ = juzList[i + 1];
      var p2 = nextJ ? Q.pageOf(nextJ.s, nextJ.a) : 604;
      if (p2 > p1) p2 -= 1;
      return '<a class="kh-juz' + (st.done ? ' is-done' : '') + (st.cur ? ' is-cur' : '') + '" href="#/s/' + j.s + '/' + j.a + '">' +
        '<b>' + ar(j.juz) + '</b><small>' + esc(Q.surahName(j.s)) + '</small>' +
        '<i>ص ' + ar(p1) + (p2 > p1 ? '–' + ar(p2) : '') + '</i></a>';
    }).join('');

    var daysHtml = '';
    if (kp) {
      var cells = '';
      for (var d = 1; d <= kp.days; d++) {
        var cls = kp.marks[String(d)] ? ' is-done' : (d === kp.day ? ' is-cur' : '');
        if (d > kp.day && !kp.marks[String(d)]) cls += ' is-wait';
        cells += '<span class="kh-day-cell' + cls + '">' + ar(d) + '</span>';
      }
      daysHtml = '<section class="sect"><div class="sect__head"><h2>أيام الخطة</h2>' +
        '<span class="sect__n">' + ar(kp.doneDays) + ' من ' + ar(kp.days) + '</span></div>' +
        '<div class="kh-days">' + cells + '</div></section>';
    }

    var planOpts = Q.KHATMA_DAYS.map(function (d) {
      var on = kp && kp.days === d;
      return '<button class="kh-opt' + (on ? ' is-on' : '') + '" type="button" data-kh-plan="' + d + '">' +
        ar(d) + ' يوم</button>';
    }).join('');

    var planLine = kp
      ? '<p class="kh-planline">' + ar(kp.days) + ' يوم · ' + ar(kp.perDayPages) + ' صفحات في اليوم · ' +
        ar(kp.perDay) + ' آية في اليوم</p>'
      : '<p class="kh-planline">المصحف ٦٠٤ صفحات و٦٢٣٦ آية، والتقسيم بيتحسب من جدول السور نفسه.</p>';

    main.innerHTML =
      '<div class="phead"><p class="phead__kick">متابعة الختمة</p><h2 class="phead__t">الختمة</h2>' +
      '<p class="hint">خطتك، وردك، وواصل فين في المصحف. القراءة نفسها زي ما هي من غير أي تعقيد.</p></div>' +
      '<section class="kh-hero">' + ring +
      '<div class="kh-hero__num"><b>' + Q.pct(pct) + '</b><span>من الختمة</span></div>' + heroMeta + '</section>' +
      ward +
      '<div class="kh-stats">' +
      '<div class="kh-stat"><b>' + ar(doneIdx) + '</b><span>آية مقروءة</span></div>' +
      '<div class="kh-stat"><b>' + ar(Math.max(0, total - doneIdx)) + '</b><span>باقية</span></div>' +
      '<div class="kh-stat"><b>' + ar(juzDone) + ' من ٣٠</b><span>أجزاء خلصت</span></div>' +
      '</div>' +
      '<section class="sect"><div class="sect__head"><h2>مدة الخطة</h2></div>' +
      '<div class="kh-field">' +
      '<label for="khDays">عدد الأيام</label>' +
      '<input id="khDays" type="text" inputmode="numeric" autocomplete="off" value="' + ar(kp ? kp.days : 30) + '" data-kh-days>' +
      '<button class="btn btn--sm btn--primary" type="button" data-kh-apply>ابدأ</button>' +
      '</div>' +
      '<div class="kh-presets">' + planOpts + '</div>' +
      planLine +
      '<div class="kh-links">' +
      (kp ? '<button class="btn btn--sm btn--ghost" type="button" data-kh-reset>ابدأ من النهارده</button>' : '') +
      (kp ? '<button class="btn btn--sm btn--ghost" type="button" data-kh-clear>اقف الخطة</button>' : '') +
      '</div></section>' +
      daysHtml +
      '<section class="sect"><div class="sect__head"><h2>الأجزاء الثلاثون</h2>' +
      '<a class="more" href="#/index?tab=juz">الفهرس ' + Q.icons.chevronL + '</a></div>' +
      '<div class="kh-juzgrid">' + juzHtml + '</div></section>' +
      A.footer();

    A.bindCommon(main);
    Q.observeReveal(main);
    Q.bindCounts(main);

    function fromAr(v) {
      return String(v == null ? '' : v).replace(/[٠-٩]/g, function (c) { return String('٠١٢٣٤٥٦٧٨٩'.indexOf(c)); })
        .replace(/[^0-9]/g, '');
    }
    function applyDays(n) {
      var d = Math.max(1, Math.min(604, Math.round(Number(fromAr(n)) || 0)));
      if (!d) { Q.toast('اكتب عدد أيام صحيح'); return; }
      Q.khatmaSet(d);
      Q.toast('خطة الختمة: ' + ar(d) + ' يوم');
      A.viewKhatma();
    }
    var daysInput = $('[data-kh-days]', main);
    var apply = $('[data-kh-apply]', main);
    if (apply) apply.addEventListener('click', function () { applyDays(daysInput ? daysInput.value : 0); });
    if (daysInput) daysInput.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') { e.preventDefault(); applyDays(daysInput.value); }
    });
    $$('[data-kh-plan]', main).forEach(function (b) {
      b.addEventListener('click', function () { applyDays(b.dataset.khPlan); });
    });
    var doneBtn = $('[data-kh-done]', main);
    if (doneBtn) doneBtn.addEventListener('click', function () {
      var p = doneBtn.dataset.khDone.split(':');
      Q.setLast(Number(p[0]), Number(p[1]));
      Q.khatmaMark();
      Q.toast('خلص ورد النهارده');
      A.viewKhatma();
    });
    var undoBtn = $('[data-kh-undo]', main);
    if (undoBtn) undoBtn.addEventListener('click', function () {
      Q.khatmaUnmark(Number(undoBtn.dataset.khUndo));
      Q.toast('اتشال تعليم النهارده');
      A.viewKhatma();
    });
    var reset = $('[data-kh-reset]', main);
    if (reset) reset.addEventListener('click', function () {
      if (kp) Q.khatmaSet(kp.days);
      Q.toast('الخطة بتبدأ من النهارده');
      A.viewKhatma();
    });
    var clear = $('[data-kh-clear]', main);
    if (clear) clear.addEventListener('click', function () {
      Q.khatmaSet(0);
      Q.toast('اتشالت الخطة');
      A.viewKhatma();
    });
  };

  /* ---------------- the illustrated guide ----------------
     Every control a new reader meets gets a small demonstration that shows
     the action happening: a drawn hand taps the control, the control answers.
     Nothing here is a screenshot; it is the app's own vocabulary, moving. */
  var DEMOS = [
    {
      id: 'modes', title: 'أوضاع العرض', note: 'المصحف للقراءة وحدها، ومع التفسير يجيب التفسير جنب الآية.',
      stage:
        '<div class="m-seg"><span class="m-b is-on" data-b="1">المصحف</span><span class="m-b" data-b="2">مع التفسير</span><i class="demo__tap" style="--tx:30%"></i></div>' +
        '<div class="m-page"><div class="m-ayat"><i></i><i></i><i></i></div>' +
        '<div class="m-tafsir"><b></b><u></u><u></u></div></div>' +
        ''
    },
    {
      id: 'rosette', title: 'رقم الآية', note: 'دوس على الوردة اللي جوه رقم الآية تفتح التلاوة والحفظ والملاحظة والتفسير والمشاركة.',
      stage:
        '<div class="m-rose"><span></span><b>٧</b><i class="demo__tap"></i></div>' +
        '<div class="m-panel"><i></i><i></i><i></i></div>' +
        ''
    },
    {
      id: 'play', title: 'التلاوة', note: 'زر التشغيل يقرأ من الآية اللي أنت عندها، ويعلّمها، ويكمّل لوحده.',
      stage:
        '<div class="m-player"><span class="m-play">' + '\u25B6' + '<i class="demo__tap"></i></span><span class="m-wave"><i></i><i></i><i></i><i></i><i></i></span></div>' +
        '<div class="m-line"><i></i><i></i><i class="m-lit"></i></div>' +
        ''
    },
    {
      id: 'tajweed', title: 'التجويد', note: 'تلوين أحكام التجويد من مصدر مجوّد، وكل لون له معناه في دليل الألوان.',
      stage:
        '<div class="m-tj"><span class="t1">قَالَ</span> <span class="t2">رَبِّ</span> <span class="t3">ٱلْعَٰلَمِينَ</span><i class="demo__tap"></i></div>' +
        '<div class="m-tjkey"><i class="k1"></i><i class="k2"></i><i class="k3"></i></div>' +
        ''
    },
    {
      id: 'size', title: 'حجم الخط', note: 'A+ يكبير خط المصحف و A− يصغّره، والمقاس بيتحفظ لك.',
      stage:
        '<div class="m-size"><span class="m-aa">A+<i class="demo__tap"></i></span><div class="m-para"><i></i><i></i><i></i></div></div>' +
        ''
    },
    {
      id: 'save', title: 'الحفظ', note: 'احفظ الآية من الوردة، وتلاقيها في المحفوظات على الرئيسية.',
      stage:
        '<div class="m-save"><span class="m-bm"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.4"><path d="M7 4h10v16l-5-3.6L7 20z"/></svg></span>' +
        '<span class="m-ping"></span><i class="demo__tap"></i></div>' +
        ''
    },
    {
      id: 'search', title: 'البحث', note: 'اكتب كلمة، والبحث يجيب الآية من نص المصحف نفسه.',
      stage:
        '<div class="m-field"><span class="m-typed">رحمة</span><i class="m-caret"></i><i class="demo__tap"></i></div>' +
        '<div class="m-hit"><b></b><i></i></div>' +
        ''
    },
    {
      id: 'theme', title: 'المظهر', note: 'نهاري، ورقي دافئ، ليلي، وتباين عالٍ. الاختيار بيتحفظ.',
      stage:
        '<div class="m-themes"><span class="m-sw s1"></span><span class="m-sw s2"></span><span class="m-sw s3"></span><span class="m-sw s4"></span><i class="demo__tap" style="--tx:62%"></i></div>' +
        ''
    }
  ];

  A.viewGuide = function () {
    A.bar({ title: 'دليل الاستخدام', sub: 'كل زر ووظيفته', back: '#/' });
    A.tabs('home');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.classList.remove('no-top');
    main.innerHTML =
      '<div class="phead"><p class="phead__kick">دليل مصوّر</p><h2 class="phead__t">إزاي تستخدم المصحف</h2>' +
      '<p class="hint">كل زر هنا بيتحرك قدامك ويوريك اللي بيعمله. الشرح مرة واحدة، وتقدر ترجع له من الإعدادات في أي وقت.</p></div>' +
      '<div class="demos">' +
      DEMOS.map(function (d) {
        return '<figure class="demo" data-demo="' + d.id + '"><div class="demo__stage">' + d.stage + '</div>' +
          '<figcaption><b>' + esc(d.title) + '</b><small>' + esc(d.note) + '</small></figcaption></figure>';
      }).join('') +
      '</div>' +
      '<div class="demo__foot"><a class="btn btn--primary btn--block" href="#/s/1">افتح المصحف وابدأ</a></div>' +
      A.footer();
    // the demonstrations only run while they are on screen
    var figs = main.querySelectorAll('.demo');
    if ('IntersectionObserver' in window) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) { en.target.classList.toggle('is-live', en.isIntersecting); });
      }, { rootMargin: '0px 0px -10% 0px', threshold: 0.25 });
      for (var i = 0; i < figs.length; i++) io.observe(figs[i]);
    } else {
      for (var j = 0; j < figs.length; j++) figs[j].classList.add('is-live');
    }
  };

  /* ---------------- index (surah + juz) ---------------- */

  A.viewIndex = async function (tab) {
    A.bar({ title: 'فهرس المصحف', sub: 'سور · أجزاء', back: '#/' });
    A.tabs('index');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.innerHTML = A.skeleton(4);
    var meta, juz;
    try { meta = await Q.getMeta(); juz = await Q.getJuz(); }
    catch (e) { main.innerHTML = A.errorBlock('تعذّر تحميل الفهرس', e); A.bindRetry(); return; }

    var active = tab === 'juz' ? 'juz' : 'surah';
    main.innerHTML =
      '<div class="phead"><p class="phead__kick">فهرس المصحف</p>' +
      '<h2 class="phead__t" id="idxTitle">' + (active === 'surah' ? 'السور' : 'الأجزاء') + '</h2>' +
      '<div class="phead__r" aria-hidden="true"></div></div>' +
      '<div class="seg" role="tablist">' +
      '<button type="button" role="tab" data-tab="surah" aria-pressed="' + (active === 'surah') + '">السور</button>' +
      '<button type="button" role="tab" data-tab="juz" aria-pressed="' + (active === 'juz') + '">الأجزاء</button></div>' +
      '<form class="field" id="filterForm" role="search">' + Q.icons.search +
      '<input type="search" name="q" placeholder="فلترة بالاسم أو الرقم" aria-label="فلترة" autocomplete="off"></form>' +
      '<div id="idxList"></div>' + A.footer();

    function renderList() {
      var q = Q.norm(document.querySelector('#filterForm input').value || '');
      var box = document.getElementById('idxList');
      if (active === 'surah') {
        var rows = meta.surahs.filter(function (s) {
          return !q || Q.norm(s.name).indexOf(q) !== -1 || String(s.number) === q;
        });
        box.innerHTML = rows.length
          ? '<div class="fih"><div class="fih__head"><span>العدد</span><span>السورة</span><span>الآيات</span></div>' +
            '<ul class="fih__list">' + rows.map(function (s) {
              return '<li><a class="fih__row" href="#/s/' + s.number + '">' +
                '<span class="fih__n"><span class="row__n">' + ar(s.number) + '</span></span>' +
                '<span class="fih__t">' + esc(s.name) + '<small>' + esc(s.place) + '</small></span>' +
                '<span class="fih__m">' + ar(s.verses) + '</span></a></li>';
            }).join('') + '</ul></div>'
          : '<div class="empty"><strong>مفيش نتايج</strong>جرّب اسم تاني.</div>';
      } else {
        box.innerHTML = '<div class="fih"><div class="fih__head"><span>العدد</span><span>الجزء</span><span>يبدأ من</span></div>' +
          '<ul class="fih__list">' + juz.map(function (j) {
            return '<li><a class="fih__row" href="#/s/' + j.s + '/' + j.a + '">' +
              '<span class="fih__n"><span class="row__n">' + ar(j.juz) + '</span></span>' +
              '<span class="fih__t">الجزء ' + ar(j.juz) + '<small>' + esc(Q.surahName(j.s)) + '</small></span>' +
              '<span class="fih__m">' + ar(j.a) + '</span></a></li>';
          }).join('') + '</ul></div>';
      }
    }
    renderList();
    document.querySelector('#filterForm').addEventListener('submit', function (e) { e.preventDefault(); });
    document.querySelector('#filterForm input').addEventListener('input', renderList);

    main.querySelector('.seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      active = b.dataset.tab;
      $$('.seg button', main).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      document.querySelector('#filterForm input').value = '';
      var t = document.getElementById('idxTitle');
      if (t) t.textContent = active === 'surah' ? 'السور' : 'الأجزاء';
      renderList();
      history.replaceState(null, '', '#/index' + (active === 'juz' ? '?tab=juz' : ''));
    });
  };

  /* ---------------- saved ---------------- */

  function fillBookmarkText(root, bms) {
    var uniq = {};
    bms.forEach(function (b) { uniq[b.s] = 1; });
    var keys = Object.keys(uniq).map(Number);
    Promise.all(keys.map(function (k) { return Q.getSurah(k).catch(function () { return null; }); }))
      .then(function (list) {
        var map = {};
        list.forEach(function (sr) { if (sr) map[sr.number] = sr; });
        $$('[data-bm]', root).forEach(function (el) {
          var sr = map[+el.dataset.bmS];
          if (!sr) return;
          var v = sr.verses[+el.dataset.bmA - 1];
          var line = el.querySelector('.ayah-line');
          if (v && line) line.textContent = v.text;
        });
      });
  }

  A.viewSaved = async function (tab) {
    A.bar({ title: 'المحفوظات', sub: 'آيات وملاحظات', back: '#/' });
    A.tabs('saved');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.innerHTML = A.skeleton(3);
    try { await Q.getMeta(); } catch (e) { main.innerHTML = A.errorBlock('تعذّر تحميل الفهرس', e); A.bindRetry(); return; }

    var active = tab === 'notes' ? 'notes' : 'bookmarks';
    var notes = Object.keys(Q.state.notes).map(function (k) {
      var p = k.split(':');
      return { s: +p[0], a: +p[1], text: Q.state.notes[k].text, ts: Q.state.notes[k].ts || 0 };
    }).sort(function (a, b) { return b.ts - a.ts; });
    var bms = Q.state.bookmarks.slice();

    function body() {
      if (active === 'bookmarks') {
        if (!bms.length) return '<div class="empty"><strong>مفيش آيات محفوظة</strong>وأنت بتقرأ، دوس على رقم الآية واختار «حفظ الآية».</div>';
        return '<ul class="list">' + bms.map(function (b) {
          return '<li><a class="row" href="#/s/' + b.s + '/' + b.a + '" style="align-items:flex-start" ' +
            'data-bm data-bm-s="' + b.s + '" data-bm-a="' + b.a + '">' +
            '<span class="row__n">' + ar(b.a) + '</span>' +
            '<span style="flex:1;min-width:0"><span class="row__t">سورة ' + esc(Q.surahName(b.s)) + ' · الآية ' + ar(b.a) + '</span>' +
            '<p class="ayah-line" style="margin-top:4px;color:var(--text-soft)"></p></span>' +
            '<span class="row__x">' + Q.icons.chevron + '</span></a></li>';
        }).join('') + '</ul>';
      }
      if (!notes.length) return '<div class="empty"><strong>مفيش ملاحظات</strong>دوّن خاطرة أو تدبر على أي آية، وهتفضل على جهازك.</div>';
      return '<ul class="list">' + notes.map(function (n) {
        return '<li><a class="row row--note" href="#/s/' + n.s + '/' + n.a + '">' +
          '<span class="row__n">' + ar(n.a) + '</span>' +
          '<span class="row__body"><span class="row__t">سورة ' + esc(Q.surahName(n.s)) + '</span>' +
          '<span class="row__meta">الآية ' + ar(n.a) + '</span>' +
          '<p class="note-line">' + esc(n.text) + '</p></span>' +
          '<span class="row__x">' + Q.icons.chevron + '</span></a></li>';
      }).join('') + '</ul>';
    }

    main.innerHTML =
      '<div class="phead"><p class="phead__kick">سجل القراءة</p>' +
      '<h2 class="phead__t" id="savedTitle">' + (active === 'bookmarks' ? 'الآيات المحفوظة' : 'الملاحظات') + '</h2>' +
      '<div class="phead__r" aria-hidden="true"></div></div>' +
      '<div class="seg" role="tablist">' +
      '<button type="button" data-tab="bookmarks" aria-pressed="' + (active === 'bookmarks') + '">الآيات (' + ar(bms.length) + ')</button>' +
      '<button type="button" data-tab="notes" aria-pressed="' + (active === 'notes') + '">الملاحظات (' + ar(notes.length) + ')</button></div>' +
      '<div id="savedBody">' + body() + '</div>' + A.footer();

    if (active === 'bookmarks') fillBookmarkText(main, bms);

    main.querySelector('.seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-tab]');
      if (!b) return;
      active = b.dataset.tab;
      $$('.seg button', main).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      document.getElementById('savedBody').innerHTML = body();
      var st = document.getElementById('savedTitle');
      if (st) st.textContent = active === 'bookmarks' ? 'الآيات المحفوظة' : 'الملاحظات';
      if (active === 'bookmarks') fillBookmarkText(main, bms);
      history.replaceState(null, '', '#/saved' + (active === 'notes' ? '?tab=notes' : ''));
    });
  };

  /* ---------------- settings page ---------------- */

  A.settingsControls = function (meta) {
    var s = Q.state.settings;
    return '<div class="set-col"><div class="set-col__t"><b>المظهر</b><small>ورق وألوان القراءة</small></div>' +
      '<div class="themepick" role="radiogroup" aria-label="المظهر">' +
      Q.THEMES.map(function (t) {
        return '<button class="themepick__b" type="button" role="radio" data-set-theme="' + t.id + '"' +
          ' aria-checked="' + (s.theme === t.id) + '" data-sw="' + t.id + '">' +
          '<span class="themepick__sw"></span><b>' + esc(t.label) + '</b><small>' + esc(t.note) + '</small></button>';
      }).join('') + '</div></div>' +
      '<div class="set-col"><div class="set-col__t"><b>زخرفة الصفحة</b><small>كم زخرفة تحب حول النص</small></div>' +
      '<div class="seg seg--wide" role="radiogroup" aria-label="زخرفة الصفحة">' +
      Q.ORNAMENTS.map(function (o) {
        return '<button type="button" data-set-orn="' + o.id + '" role="radio" aria-checked="' + (s.ornament === o.id) + '">' + esc(o.label) + '</button>';
      }).join('') + '</div></div>' +
      '<div class="set-row"><div class="set-row__t"><b>إطار الصفحة</b><small>إطار المصحف حول صفحة القراءة</small></div>' +
      '<span class="set-state" data-on="' + (String(s.frame) !== '0' ? '1' : '0') + '">' + (String(s.frame) !== '0' ? 'مفعّل' : 'مغلق') + '</span>' +
      '<button class="switch" type="button" role="switch" data-set-frame aria-checked="' + (String(s.frame) !== '0') + '" aria-label="إطار الصفحة"><span class="switch__tick" aria-hidden="true"></span></button></div>' +

      '<div class="set-row"><div class="set-row__t"><b>حجم خط المصحف</b><small>بين ٨٥٪ و ١٥٠٪</small></div>' +
      '<div class="stepper" dir="ltr"><button type="button" data-size="-1" aria-label="تصغير">A−</button>' +
      '<span>' + Q.pct(Math.round(s.size * 100)) + '</span>' +
      '<button type="button" data-size="1" aria-label="تكبير">A+</button></div></div>' +
      '<div class="set-row"><div class="set-row__t"><b>رسم النص</b><small>' + esc(Q.styleInfo(s.style).note) + '</small></div>' +
      '<select data-style aria-label="رسم النص">' +
      Q.STYLES.map(function (st) {
        return '<option value="' + st.id + '"' + (s.style === st.id ? ' selected' : '') + '>' + esc(st.label) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="set-row"><div class="set-row__t"><b>تلوين التجويد</b><small>أحكام ملوّنة من مصدر مجوّد</small></div>' +
      '<span class="set-state" data-on="' + (s.tajweed ? '1' : '0') + '">' + (s.tajweed ? 'مفعّل' : 'مغلق') + '</span>' +
      '<button class="switch" type="button" role="switch" data-toggle-tajweed aria-checked="' + (s.tajweed ? 'true' : 'false') + '" aria-label="تلوين التجويد"><span class="switch__tick" aria-hidden="true"></span></button></div>' +
      '<div class="set-row"><div class="set-row__t"><b>مصدر التفسير</b><small>يظهر جنب الآيات في وضع التفسير</small></div>' +
      '<select data-tafsir aria-label="مصدر التفسير">' +
      (meta.tafsirSources || []).map(function (t) {
        return '<option value="' + t.id + '"' + (s.tafsir === t.id ? ' selected' : '') + '>' + esc(t.label) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="set-row"><div class="set-row__t"><b>خطة الختمة</b><small>ورد يومي محدد، ويتحسب من جدول السور</small></div>' +
      '<a class="btn btn--sm" href="#/khatma">افتح الختمة</a></div>' +
      '<div class="set-row" hidden><div class="set-row__t"><b>خطة الختمة</b><small>ورد يومي محدد، ويتحسب من جدول السور</small></div>' +
      '<select data-khatma aria-label="خطة الختمة">' +
      Q.KHATMA_DAYS.map(function (d) {
        var cur = Q.khatmaState();
        var on = d === 0 ? !cur : (cur && cur.days === d);
        return '<option value="' + d + '"' + (on ? ' selected' : '') + '>' + (d ? 'في ' + ar(d) + ' يوم' : 'بدون خطة') + '</option>';
      }).join('') + '</select></div>' +
      '<div class="set-row"><div class="set-row__t"><b>شرح الأزرار</b><small>يشرح كل زر لما تدوس عليه، ويتشغّل مع أول فتحة</small></div>' +
      '<span class="set-state" data-on="' + (Q.helpOn() ? '1' : '0') + '">' + (Q.helpOn() ? 'مفعّل' : 'مغلق') + '</span>' +
      '<button class="switch" type="button" role="switch" data-toggle-help aria-checked="' + Q.helpOn() + '" aria-label="شرح الأزرار"><span class="switch__tick" aria-hidden="true"></span></button></div>' +
      '<div class="set-row"><div class="set-row__t"><b>دليل الاستخدام</b><small>كل زر ووظيفته، مشروح بالحركة</small></div>' +
      '<a class="btn btn--sm" href="#/guide">افتح الدليل</a></div>' +
      '<div class="set-row"><div class="set-row__t"><b>القارئ</b><small>للتلاوة الصوتية</small></div>' +
      '<select data-reciter aria-label="القارئ">' +
      Q.reciters.map(function (r) {
        return '<option value="' + r.id + '"' + (Q.reciterDef(s.reciter).id === r.id ? ' selected' : '') + '>' + esc(r.label) + '</option>';
      }).join('') + '</select></div>' +
      '<div class="preview-q" id="qPreview">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</div>';
  };

  A.bindSettings = function (root) {
    $$('[data-set-theme]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        Q.setTheme(b.dataset.setTheme);
        $$('[data-set-theme]', document).forEach(function (x) {
          x.setAttribute('aria-checked', String(x.dataset.setTheme === Q.state.settings.theme));
        });
        A.barRefresh();
      });
    });
    $$('[data-set-orn]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        Q.setOrnament(b.dataset.setOrn);
        $$('[data-set-orn]', document).forEach(function (x) {
          x.setAttribute('aria-checked', String(x.dataset.setOrn === Q.state.settings.ornament));
        });
      });
    });
    $$('[data-set-frame]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = String(Q.state.settings.frame) !== '0';
        Q.setFrame(!on);
        $$('[data-set-frame]', document).forEach(function (x) {
          setSwitchState(x, !on);
        });
      });
    });
    $$('[data-toggle-theme]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        Q.toggleTheme();
        $$('[data-toggle-theme]', document).forEach(function (x) {
          x.setAttribute('aria-checked', String(Q.state.settings.theme === 'dark'));
        });
        A.barRefresh();
      });
    });
    $$('[data-size]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        Q.stepSize(Number(b.dataset.size));
        $$('.stepper span', document).forEach(function (x) {
          x.textContent = Q.pct(Math.round(Q.state.settings.size * 100));
        });
      });
    });
    $$('[data-tafsir]', root).forEach(function (sel) {
      sel.addEventListener('change', function () {
        Q.setSetting('tafsir', sel.value);
        Q.toast('مصدر التفسير: ' + (sel.options[sel.selectedIndex].text));
        if (A.refreshReader) A.refreshReader();
      });
    });
    $$('[data-style]', root).forEach(function (sel) {
      sel.addEventListener('change', function () {
        Q.setSetting('style', sel.value);
        Q.toast('الرسم: ' + sel.options[sel.selectedIndex].text);
        if (A.refreshReader) A.refreshReader();
      });
    });
    $$('[data-toggle-help]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = !Q.helpOn();
        Q.setHelp(on);
        setSwitchState(b, on);
        Q.toast(on ? 'الشرح اتشغّل تاني' : 'الشرح اتقفل');
      });
    });
    if (!document.body.dataset.helpBound) {
      document.body.dataset.helpBound = '1';
      document.addEventListener('click', A.helpTap, true);
    }
    $$('[data-toggle-tajweed]', root).forEach(function (b) {
      b.addEventListener('click', function () {
        var on = !Q.state.settings.tajweed;
        Q.setSetting('tajweed', on);
        setSwitchState(b, on);
        Q.toast(on ? 'تم تشغيل تلوين التجويد' : 'تم إيقاف تلوين التجويد');
        if (A.refreshReader) A.refreshReader();
      });
    });
    var dl = $('[data-offline-dl]', root);
    if (dl) dl.addEventListener('click', function () { A.runOfflineDownload(dl); });
    var cl = $('[data-offline-clear]', root);
    if (cl) cl.addEventListener('click', function () { A.clearOfflinePack(); });
    $$('[data-khatma]', root).forEach(function (sel) {
      sel.addEventListener('change', function () {
        Q.khatmaSet(Number(sel.value) || 0);
        Q.toast(sel.value === '0' ? 'اتشالت خطة الختمة' : 'خطة الختمة: ' + sel.options[sel.selectedIndex].text);
      });
    });
    $$('[data-reciter]', root).forEach(function (sel) {
      sel.addEventListener('change', function () {
        Q.setSetting('reciter', sel.value);
        Q.toast('القارئ: ' + sel.options[sel.selectedIndex].text);
      });
    });
  };

  A.offlinePanel = function () {
    var info = Q.offlineInfo();
    var s = Q.state.settings;
    var style = Q.styleInfo(s.style);
    var stored = info
      ? 'محفوظ: ' + esc(Q.styleInfo(info.style).label) + (info.tajweed ? ' + التجويد' : '') +
        ' · ' + Q.fmtBytes(info.bytes) + ' · ' + ar(info.files) + ' ملف'
      : 'لسه مفيش حزمة محفوظة';
    return '<div class="sect"><div class="sect__head"><h2>القراءة دون إنترنت</h2></div>' +
      '<div class="card card--group offl">' +
      '<div class="card__head"><h3 class="card__title">حزمة القراءة دون إنترنت</h3>' +
      '<span class="card__fl">' + A.FLOURISH + '</span></div>' +
      '<div class="card__body">' +
      '<p class="offl__lead">نزّل حزمة واحدة تحوي نص المصحف كاملًا برسم «' + esc(style.label) + '»، والتفسير (الميسر والسعدي)، ' +
      'وخطوط الموقع، وصفحاته. بعدها الموقع يفتح ويقرأ بدون شبكة. التلاوة الصوتية تفضل تحتاج إنترنت.</p>' +
      '<p class="offl__state" id="offlState">' + stored + '</p>' +
      '<div class="offl__bar" id="offlBar" hidden><span id="offlFill"></span></div>' +
      '<div class="offl__row">' +
      '<button class="btn btn--primary btn--sm" type="button" data-offline-dl>نزّل الحزمة</button>' +
      (info ? '<button class="btn btn--sm" type="button" data-offline-clear>امسح الحزمة</button>' : '') +
      '</div></div></div></div>';
  };

  A.runOfflineDownload = async function (btn) {
    var bar = document.getElementById('offlBar');
    var fill = document.getElementById('offlFill');
    var stateEl = document.getElementById('offlState');
    if (bar) bar.hidden = false;
    if (btn) { btn.disabled = true; btn.textContent = 'جاري التنزيل…'; }
    try {
      var info = await Q.downloadOffline(function (p) {
        if (fill) fill.style.width = Math.round((p.done / p.total) * 100) + '%';
        if (stateEl) stateEl.textContent = 'نزّل ' + ar(p.done) + ' من ' + ar(p.total) + ' ملف · ' + Q.fmtBytes(p.bytes);
      });
      if (stateEl) stateEl.textContent = 'تم: ' + Q.fmtBytes(info.bytes) + ' · ' + ar(info.files) + ' ملف محفوظ على جهازك';
      Q.toast('الحزمة جاهزة للقراءة دون إنترنت');
      if (btn) { btn.disabled = false; btn.textContent = 'تحديث الحزمة'; }
      if (bar) bar.hidden = true;
    } catch (e) {
      if (stateEl) stateEl.textContent = 'تعذّر التنزيل: ' + e.message;
      if (btn) { btn.disabled = false; btn.textContent = 'حاول تاني'; }
      if (bar) bar.hidden = true;
    }
  };

  A.clearOfflinePack = async function () {
    await Q.clearOffline();
    Q.toast('تم مسح الحزمة');
    var main = document.getElementById('main');
    if (main.querySelector('[data-clear-last]')) A.viewSettings();
    else Q.closeSheet();
  };

  A.viewSettings = async function () {
    A.bar({ title: 'الإعدادات', sub: 'الخط · الوضع · التفسير · القارئ', back: '#/' });
    A.tabs('settings');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.innerHTML = A.skeleton(4);
    var meta;
    try { meta = await Q.getMeta(); } catch (e) { main.innerHTML = A.errorBlock('تعذّر تحميل الإعدادات', e); A.bindRetry(); return; }

    main.innerHTML =
      '<div class="phead"><p class="phead__kick">ضبط الصفحة</p>' +
      '<h2 class="phead__t">الإعدادات</h2><div class="phead__r" aria-hidden="true"></div></div>' +
      '<div class="chap"><span>الخط والوضع</span></div>' +
      '<div class="card card--flat"><div class="card__rows">' + A.settingsControls(meta) + '</div></div>' +
      '<div class="chap"><span>البيانات</span></div>' +
      '<div class="card card--flat">' +
      '<div class="card__rows">' +
      '<div class="set-row"><div class="set-row__t"><b>آخر موضع قراءة</b><small>' +
      (Q.state.last ? 'سورة ' + esc(Q.surahName(Q.state.last.s)) + ' · الآية ' + ar(Q.state.last.a) : 'لسه مفيش') +
      '</small></div><button class="btn btn--sm" type="button" data-clear-last>مسح</button></div>' +
      '<div class="set-row"><div class="set-row__t"><b>المحفوظات والملاحظات</b><small>' +
      '<b class="stat__n" data-count="' + Q.state.bookmarks.length + '">' + ar(0) + '</b> آية · ' +
      '<b class="stat__n" data-count="' + Q.notesCount() + '">' + ar(0) + '</b> ملاحظة، على جهازك فقط</small></div>' +
      '<button class="btn btn--sm" type="button" data-clear-all>مسح الكل</button></div>' +
      '</div></div>' +
      A.offlinePanel() +
      '<div class="chap"><span>عن الموقع</span></div>' +
      '<div class="card card--flat">' +
      '<div class="card__body"><p style="margin:0;font-family:var(--f-body);line-height:2;font-size:.95rem">' +
      'النص القرآني بالرسم العثماني من Quran.com API، والتفسير (الميسر والسعدي) من نفس المصدر، والتلاوة من cdn.islamic.network. ' +
      'كل نص يُعرض كما هو من مصدره ولا يُولَّد آليًا. المحفوظات والملاحظات تُخزَّن في متصفحك فقط، بدون حساب.</p></div></div>' +
      A.footer();

    A.bindSettings(main);
    main.querySelector('[data-clear-last]').addEventListener('click', function () {
      var from = this.getBoundingClientRect();
      Q.state.last = null; Q.drop('q.last');
      Q.binDrop({ slips: [{ text: 'آخر موضع قراءة', from: from }], done: function () { Q.toast('تم مسح آخر موضع'); A.viewSettings(); } });
    });
    main.querySelector('[data-clear-all]').addEventListener('click', function () {
      if (!confirm('مسح كل المحفوظات والملاحظات؟')) return;
      var from = this.getBoundingClientRect();
      var slips = Q.state.bookmarks.slice(0, 4).map(function (b) {
        return { text: 'سورة ' + Q.surahName(b.s) + ' · ' + Q.ar(b.a), from: from };
      });
      var nn = Q.notesCount();
      if (nn) slips.push({ text: Q.ar(nn) + ' ملاحظة', from: from });
      Q.state.bookmarks = []; Q.state.notes = {};
      Q.J.write('q.bookmarks', []); Q.J.write('q.notes', {});
      Q.binDrop({ slips: slips, done: function () { Q.toast('تم المسح'); A.viewSettings(); } });
    });
  };

  A.openSettingsSheet = async function () {
    var meta = await Q.getMeta();
    var sheet = Q.openSheet(
      '<div class="sheet__head"><h2>الإعدادات</h2><span class="card__fl">' + (A.FLOURISH || '') + '</span><button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + Q.icons.close + '</button></div>' +
      A.settingsControls(meta) + A.offlinePanel(), { label: 'الإعدادات' });
    A.bindSettings(sheet);
    sheet.querySelector('[data-close]').addEventListener('click', Q.closeSheet);
  };

  /* ---------------- search ---------------- */

  A.viewSearch = async function (q) {
    A.bar({ title: 'بحث في القرآن', sub: 'بدون تشكيل', back: '#/' });
    A.tabs('home');
    document.getElementById('hero').hidden = true;
    var main = document.getElementById('main');
    main.innerHTML =
      '<div class="phead"><p class="phead__kick">فهرس الكلمات</p>' +
      '<h2 class="phead__t">بحث في المصحف</h2><div class="phead__r" aria-hidden="true"></div></div>' +
      '<form class="field" id="sform" role="search">' + Q.icons.search +
      '<input type="search" name="q" value="' + esc(q || '') + '" placeholder="ابحث بالكلمة أو بجزء منها" aria-label="بحث" autocomplete="off" enterkeyhint="search">' +
      '<button type="submit">بحث</button></form>' +
      '<p class="hint">البحث في نص القرآن كله، بدون تشكيل. جرّب: «الرحمن»، «الصبر»، «يعقلون».</p>' +
      '<div id="results"></div>' + A.footer();

    var form = document.getElementById('sform');
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var v = form.q.value.trim();
      history.replaceState(null, '', v ? '#/search?q=' + encodeURIComponent(v) : '#/search');
      run(v);
    });
    if (q) run(q);

    async function run(text) {
      var box = document.getElementById('results');
      var words = Q.norm(text).split(' ').filter(Boolean);
      if (!words.length) { box.innerHTML = ''; return; }
      box.innerHTML = A.skeleton(3);
      var idx, meta;
      try { meta = await Q.getMeta(); idx = await Q.getSearch(); }
      catch (e) { box.innerHTML = A.errorBlock('تعذّر تحميل فهرس البحث', e); A.bindRetry(); return; }

      var hits = [], total = 0;
      for (var i = 0; i < idx.length; i++) {
        var row = idx[i], ok = true;
        for (var w = 0; w < words.length; w++) { if (row[2].indexOf(words[w]) === -1) { ok = false; break; } }
        if (ok) { total++; if (hits.length < 40) hits.push(row); }
      }
      var nameHits = meta.surahs.filter(function (s) {
        return words.every(function (w) { return Q.norm(s.name).indexOf(w) !== -1; });
      }).slice(0, 6);

      var html = '';
      if (nameHits.length) {
        html += '<p class="results__count">سور</p>' + nameHits.map(function (s) {
          return '<a class="hit" href="#/s/' + s.number + '"><div class="hit__top"><b>سورة ' + esc(s.name) + '</b>' +
            '<span>' + esc(s.place) + ' · ' + ar(s.verses) + ' آية</span></div></a>';
        }).join('');
      }
      if (!total) {
        html += '<div class="empty"><strong>مفيش آية فيها «' + esc(text) + '»</strong>جرّب كلمة أقل أو جذر الكلمة.</div>';
      } else {
        html += '<p class="results__count">' + ar(total) + ' آية' + (total > hits.length ? ' — أول ' + ar(hits.length) : '') + '</p>';
        html += hits.map(function (row) {
          var s = row[0], a = row[1], txt = row[3];
          var marked = txt.split(' ').map(function (tok) {
            var nt = Q.norm(tok);
            for (var k = 0; k < words.length; k++) if (nt && nt.indexOf(words[k]) !== -1) return '<mark>' + esc(tok) + '</mark>';
            return esc(tok);
          }).join(' ');
          return '<a class="hit" href="#/s/' + s + '/' + a + '"><div class="hit__top"><b>سورة ' + esc(Q.surahName(s)) + '</b>' +
            '<span>الآية ' + ar(a) + '</span></div><p class="hit__text">' + marked + '</p></a>';
        }).join('');
      }
      box.innerHTML = html;
    }
  };

  /* ---------------- shared bindings ---------------- */

  A.bindCommon = function (root) {
    $$('[data-open-settings]', root).forEach(function (b) {
      b.addEventListener('click', function () { A.openSettingsSheet(); });
    });
    A.bindSettings(root);
  };

  A.bindRetry = function () {
    $$('[data-retry]').forEach(function (b) {
      b.addEventListener('click', function () { A.route(); });
    });
  };
})(window.App);
