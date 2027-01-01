/* ============================================================
   reader.js — surah reader, ayah actions, notes, share image
   ============================================================ */
window.App = window.App || {};
(function (A) {
  'use strict';
  var Q = window.Q, $ = Q.$, $$ = Q.$$, ar = Q.ar, esc = Q.esc;

  var readerState = { s: null, a: null, surah: null, meta: null, observer: null };

  // the close of a surah: a tailpiece of two tendrils and one leaf, drawn once
  var ENDORN = '<svg width="104" height="24" viewBox="0 0 104 24" fill="none" stroke="currentColor" stroke-width="1.05" stroke-linecap="round" aria-hidden="true">' +
    '<path d="M6 12h30M68 12h30" stroke-opacity=".34"/>' +
    '<path d="M40 12c5.4 0 7.2-2.4 8.4-6.2"/>' +
    '<path d="M64 12c-5.4 0-7.2 2.4-8.4 6.2"/>' +
    '<path d="M52 2.4c4.4 4.7 4.4 11.4 0 16.1-4.4-4.7-4.4-11.4 0-16.1z"/>' +
    '<path d="M52 5.6v9.6" stroke-opacity=".5"/>' +
    '<path d="M44.2 8.2c1.9-.7 3.4-.2 4.4 1.3" stroke-opacity=".55"/>' +
    '<path d="M59.8 15.8c-1.9.7-3.4.2-4.4-1.3" stroke-opacity=".55"/></svg>';

  A.openTajweedLegend = function () { openTajweedLegend(); };

  // a surah opens on a title page once per session, then it lifts away into the text
  var frontisSeen = {};
  function showFrontis(meta, n) {
    if (!Q.motionOK() || frontisSeen[n]) return;
    frontisSeen[n] = 1;
    var el = document.createElement('div');
    el.className = 'frontis';
    el.setAttribute('aria-hidden', 'true');
    el.innerHTML =
      '<div class="frontis__in">' +
      '<span class="frontis__medal"><span class="cont__emb">' + Q.rosette() + '</span>' +
      '<span class="cont__ink">' + Q.rosette() + '</span><b class="cont__num">' + ar(n) + '</b></span>' +
      '<p class="frontis__kick">سورة</p>' +
      '<h2 class="frontis__name">' + esc(meta.name) + '</h2>' +
      '<p class="frontis__meta">' + esc(meta.place) + ' <i>·</i> ' + ar(meta.verses) + ' آية <i>·</i> ترتيب النزول ' + ar(meta.order) + '</p>' +
      '</div>';
    document.body.appendChild(el);
    var gone = false;
    function lift() {
      if (gone) return;
      gone = true;
      el.classList.add('is-lift');
      setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 560);
    }
    setTimeout(lift, 1500);
    el.addEventListener('click', lift);
    window.addEventListener('wheel', lift, { once: true, passive: true });
    window.addEventListener('touchmove', lift, { once: true, passive: true });
  }

  A.viewReader = async function (n, ayah) {
    if (readerState.pageTurn) { readerState.pageTurn(); readerState.pageTurn = null; }
    var main = document.getElementById('main');
    document.getElementById('hero').hidden = true;
    A.tabs('index');
    A.bar({ title: 'سورة ' + Q.surahName(n), sub: '…', back: '#/index' });
    main.classList.remove('no-top');
    main.innerHTML = A.skeleton(4);

    var surah, meta, juzNo = 1;
    try {
      await Q.getMeta();
      meta = Q.surahMeta(n);
      surah = await Q.getSurah(n);
      var juzList = await Q.getJuz();
      juzList.forEach(function (j) { if (j.s < n || (j.s === n && j.a <= (ayah || 1))) juzNo = j.juz; });
    } catch (e) {
      A.bar({ title: 'سورة ' + ar(n), sub: '', back: '#/index' });
      main.innerHTML = A.errorBlock('تعذّر تحميل نص السورة من المصدر', e);
      A.bindRetry();
      return;
    }
    readerState.s = n; readerState.surah = surah; readerState.meta = meta;
    Q.markDay();

    A.bar({
      title: 'سورة ' + meta.name,
      sub: meta.place + ' · ' + ar(meta.verses) + ' آية · الجزء ' + ar(juzNo),
      back: '#/index',
      actions: [
        { icon: Q.icons.play, label: 'تشغيل التلاوة', act: 'play-surah' },
        { icon: Q.icons.gear, label: 'الإعدادات', act: 'settings' }
      ]
    });

    var src = Q.state.settings.tafsir;
    var styleId = Q.state.settings.style;
    var tajweedOn = !!Q.state.settings.tajweed;
    var hifzOn = !!Q.state.settings.hifz;
    var edTexts = null, tjTexts = null, textWarn = '';
    try {
      if (tajweedOn) { var td = await Q.getTajweed(n); tjTexts = td.v; }
      else if (styleId !== 'uthmani') { var ed = await Q.getEdition(n, styleId); edTexts = ed.v; }
    } catch (e) {
      textWarn = 'تعذّر تحميل نص «' + Q.styleInfo(styleId).label + '» فظهر الرسم العثماني.';
      tajweedOn = false; styleId = 'uthmani';
    }
    var juzStarts = {};
    juzList.forEach(function (j) { if (j.s === n && j.a > 1) juzStarts[j.a] = j.juz; });

    // ---- today's ward ----
    // while a khatma plan runs, the reader knows where today's portion starts
    // and where it ends: the ward is a ceiling, and the page says so in the
    // app's own voice instead of simply stopping.
    var gate = Q.khatmaGate(n, 1);
    var ward = (gate.ward && !gate.free) ? gate.ward : null;
    var wardBase = Q.verseIndex(n, 1);
    var wardCut = ward ? Math.max(0, Math.min(meta.verses, ward.toIdx - wardBase + 1)) : meta.verses;
    var wardStartAt = ward ? (ward.fromIdx - wardBase + 1) : 0;   // 1-based, 0 when the ward starts elsewhere
    if (wardStartAt < 1 || wardStartAt > meta.verses) wardStartAt = 0;
    var wardLocked = !!ward && wardCut < meta.verses;

    function wardBand(kind, atEnd) {
      var w = ward;
      if (kind === 'start') {
        return '<div class="wardband wardband--start">' +
          '<i class="wardband__rule" aria-hidden="true"></i>' +
          '<p class="wardband__k">بداية ورد النهارده</p>' +
          '<p class="wardband__t">اليوم ' + ar(w.day) + ' من ' + ar(w.days) + ' · ' + ar(w.ayat) + ' آية' +
          (w.pages ? ' · ' + ar(w.pages) + ' صفحات' : '') + '</p>' +
          '<div class="wardband__acts"><button class="btn btn--sm btn--ghost" type="button" data-ward-share>' +
          Q.icons.share + ' شارك ورد النهارده</button></div></div>';
      }
      var here = atEnd !== false;
      var kick = w.done ? 'ورد النهارده خلص' : (here ? 'آخر ورد النهارده' : 'بعد ورد النهارده');
      var say = w.done
        ? 'الورد الجاي بكرة الصبح إن شاء الله. لو محتاج تقرا بره الورد النهارده، افتح القراءة الحرة.'
        : (here
          ? 'وصلت لآخر الورد بتاع النهارده. علّمه لما تخلصه، والباقي بكرة إن شاء الله.'
          : 'السورة دي بعد آخر ورد النهارده. وردك النهارده من سورة ' + esc(Q.surahName(w.from.s)) + ' · الآية ' + ar(w.from.a) +
            ' إلى سورة ' + esc(Q.surahName(w.to.s)) + ' · الآية ' + ar(w.to.a) + '.');
      return '<div class="wardband wardband--end' + (here ? '' : ' wardband--far') + '" id="wardEnd">' +
        '<i class="wardband__rule" aria-hidden="true"></i>' +
        '<p class="wardband__k">' + kick + '</p>' +
        '<p class="wardband__t">' + say + '</p>' +
        '<div class="wardband__acts">' +
        (w.done ? '' : '<button class="btn btn--sm btn--primary" type="button" data-ward-done>خلصت الورد</button>') +
        '<button class="btn btn--sm" type="button" data-ward-free>القراءة الحرة النهارده</button>' +
        '<a class="btn btn--sm btn--ghost" href="#/khatma">الختمة</a>' +
        '</div></div>';
    }

    function verseSpan(v) {
      // margin marks so the reader can see where a juz turns and where a sajdah falls
      var marg = '';
      if (juzStarts[v.n]) marg += '<span class="marg marg--juz" aria-hidden="true"></span>';
      if (v.sj) marg += '<span class="marg marg--sajda" aria-hidden="true"></span>';
      if (tjTexts) {
        return '<span class="ayah" id="a' + v.n + '" data-n="' + v.n + '">' + marg +
          '<span class="ayah__text">' + Q.tajweedHtml(tjTexts[v.n - 1] || '') +
          '<span class="amark" role="button" tabindex="0" aria-label="خيارات الآية ' + v.n + '">' +
            '<span class="amark__ring">' + Q.rosette() + '</span><b class="amark__n">' + ar(v.n) + '</b></span>' +
          '<span class="ayend" aria-hidden="true"></span>' +
          '</span></span>';
      }
      var plain = edTexts ? (edTexts[v.n - 1] || v.text) : v.text;
      var words = plain.split(' ');
      var lastWord = words.pop() || '';
      var head = words.join(' ');
      return '<span class="ayah" id="a' + v.n + '" data-n="' + v.n + '">' + marg +
        '<span class="ayah__text">' + (head ? esc(head) + ' ' : '') +
        '<span class="nw">' + esc(lastWord) +
        '<span class="amark" role="button" tabindex="0" aria-label="خيارات الآية ' + v.n + '">' +
        '<span class="amark__ring">' + Q.rosette() + '</span><b class="amark__n">' + ar(v.n) + '</b></span>' +
        '<span class="ayend" aria-hidden="true"></span>' +
        '</span></span></span>';
    }

    function juzDiv(j) {
      return '<div class="juzdiv" role="separator" aria-label="الجزء ' + ar(j) + '">' +
        '<span>الجزء ' + ar(j) + '</span></div>';
    }

    function mushafBody() {
      var out = '';
      var list = surah.verses.slice(0, wardCut);
      list.forEach(function (v) {
        if (wardStartAt && v.n === wardStartAt) out += wardBand('start');
        out += (juzStarts[v.n] ? juzDiv(juzStarts[v.n]) : '') + verseSpan(v);
      });
      if (wardLocked) out += wardBand('end', wardCut > 0);
      return out;
    }

    // tafsir mode: one continuous page, ayat flowing as in a printed mushaf,
    // the tafsir as a quieter indented note under its ayah group
    function tafsirBody() {
      var groups = surah.tafsirs[src] || surah.tafsirs.muyassar;
      var srcLabel = src === 'saadi' ? 'السعدي' : 'الميسر';
      var html = groups.map(function (g) {
        var gTo = Math.min(g.to, wardCut);
        if (g.from > gTo) return '';              // wholly beyond today's ward
        var segs = [], from = g.from;
        for (var a = g.from + 1; a <= gTo; a++) {
          if (juzStarts[a]) { segs.push([from, a - 1]); from = a; }
        }
        segs.push([from, gTo]);
        var range = gTo > g.from ? 'الآيات ' + ar(g.from) + '–' + ar(gTo) : 'الآية ' + ar(g.from);
        var body = segs.map(function (sg) {
          var txt = '';
          for (var k = sg[0]; k <= sg[1]; k++) txt += verseSpan(surah.verses[k - 1]);
          return (juzStarts[sg[0]] ? juzDiv(juzStarts[sg[0]]) : '') +
            '<p class="tgroup__ayat">' + txt + '</p>';
        }).join('');
        return '<div class="tgroup">' + body +
          '<aside class="tnote">' +
          '<p class="tnote__head"><span class="tnote__src">' + srcLabel + '</span>' +
          '<i class="tnote__band" aria-hidden="true"></i>' +
          '<span class="tnote__range">' + range + '</span></p>' +
          '<p class="tnote__body">' + g.text + '</p></aside></div>';
      }).join('');
      if (wardStartAt) html = wardBand('start') + html;
      if (wardLocked) html += wardBand('end', wardCut > 0);
      return html;
    }

    function bodyHtml() {
      return Q.state.settings.mode === 'tafsir' ? tafsirBody() : mushafBody();
    }

    var prev = n > 1 ? '<a href="#/s/' + (n - 1) + '"><span>السورة السابقة</span><strong>سورة ' + esc(Q.surahName(n - 1)) + '</strong></a>' : '<span></span>';
    var next = n < 114 ? '<a href="#/s/' + (n + 1) + '"><span>السورة التالية</span><strong>سورة ' + esc(Q.surahName(n + 1)) + '</strong></a>' : '<span></span>';

    main.innerHTML =
      '<header class="shead">' +
      '<div class="shead__badge"><span class="amark__ring">' + Q.rosette() + '</span><b class="shead__n">' + ar(n) + '</b></div>' +
      '<h1>سورة ' + esc(meta.name) + '</h1>' +
      '<p class="shead__meta">' + esc(meta.place) + '<i>·</i>' + ar(meta.verses) + ' آية<i>·</i>ترتيب النزول ' + ar(meta.order) + '</p>' +
      A.ORN + '</header>' +
      '<div class="tools">' +
      '<div class="seg" role="group" aria-label="طريقة العرض">' +
      '<button type="button" data-mode="mushaf" aria-pressed="' + (Q.state.settings.mode === 'mushaf') + '">المصحف</button>' +
      '<button type="button" data-mode="tafsir" aria-pressed="' + (Q.state.settings.mode === 'tafsir') + '">مع التفسير</button>' +
      '</div>' +
      '<label class="tools__style"><span>الرسم</span><select id="styleSel" aria-label="رسم النص">' +
      Q.STYLES.map(function (st) {
        return '<option value="' + st.id + '"' + (st.id === styleId ? ' selected' : '') + '>' + esc(st.label) + '</option>';
      }).join('') + '</select></label>' +
      '<a class="tools__page" href="#/p/' + (Q.pageOf(n, ayah || 1) || 1) + '">وضع الصفحة</a>' +
      '<button class="tools__tj" type="button" data-hifz aria-pressed="' + (hifzOn ? 'true' : 'false') + '">الحفظ</button>' +
      '<button class="tools__tj" type="button" data-tajweed aria-pressed="' + (tajweedOn ? 'true' : 'false') + '">التجويد</button>' +
      (tajweedOn ? '<button class="tools__tj tools__tj--ghost" type="button" data-tjlegend>دليل الألوان</button>' : '') +
      '<div class="tools__size">' +
      '<button class="iconbtn iconbtn--dark" type="button" data-size="-1" aria-label="تصغير الخط"><span dir="ltr">A−</span></button>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-size="1" aria-label="تكبير الخط"><span dir="ltr">A+</span></button>' +
      '</div>' +
      '<form class="tools__jump" id="jump"><label for="jumpn">انتقل إلى آية</label>' +
      '<input id="jumpn" name="a" type="number" inputmode="numeric" min="1" max="' + meta.verses + '" placeholder="رقم">' +
      '<button type="submit">اذهب</button></form>' +
      '</div>' +
      (textWarn ? '<p class="warn">' + esc(textWarn) + '</p>' : '') +
      '<div class="page mode-' + Q.state.settings.mode + ' style-' + styleId + (tajweedOn ? ' is-tajweed' : '') + (hifzOn ? ' hifz' : '') +
        ' surah-' + (meta.verses > 100 ? 'long' : meta.verses > 20 ? 'mid' : 'short') + '" id="page">' +
      '<span class="ribbon" aria-hidden="true"><i></i><b></b></span>' +
      '<span class="lamp" aria-hidden="true"></span>' +
      (meta.bismillahPre && wardCut > 0 ? '<div class="bism-wrap"><span class="bism__rule" aria-hidden="true"></span>' +
        '<p class="bismillah">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>' + A.ORN + '</div>' : '') +
      '<div class="ayat" id="ayat">' + bodyHtml() + '</div>' +
      (wardCut >= meta.verses ? '<div class="surah-end"><span class="surah-end__orn" aria-hidden="true">' + ENDORN + '</span>' +
        '<p>انتهت سورة ' + esc(meta.name) + '</p></div>' : '') + '</div>' +
      '<nav class="pager">' + prev + next + '</nav>' +
      A.footer();

    var pageEl = document.getElementById('page');
    var ayatEl = document.getElementById('ayat');
    A.bindSettings(main);

    var styleSel = document.getElementById('styleSel');
    if (styleSel) styleSel.addEventListener('change', function () {
      Q.setSetting('style', styleSel.value);
      A.viewReader(n, readerState.a || 0);
    });
    main.querySelectorAll('[data-tajweed]').forEach(function (b) {
      b.addEventListener('click', function () {
        Q.setSetting('tajweed', !Q.state.settings.tajweed);
        A.viewReader(n, readerState.a || 0);
      });
    });
    main.querySelectorAll('[data-hifz]').forEach(function (b) {
      b.addEventListener('click', function () {
        Q.setSetting('hifz', !Q.state.settings.hifz);
        hifzOn = !!Q.state.settings.hifz;
        pageEl.classList.toggle('hifz', hifzOn);
        b.setAttribute('aria-pressed', String(hifzOn));
        $$('.ayah.is-open', pageEl).forEach(function (a) { a.classList.remove('is-open'); });
        Q.toast(hifzOn ? 'وضع الحفظ: النص مغطى، دوس على الآية تكشفها' : 'رجعت القراءة العادية');
      });
    });
    main.querySelectorAll('[data-tjlegend]').forEach(function (b) {
      b.addEventListener('click', function () { openTajweedLegend(); });
    });

    main.querySelector('.seg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-mode]');
      if (!b) return;
      if (b.dataset.mode === Q.state.settings.mode) return;
      Q.setSetting('mode', b.dataset.mode);
      $$('.seg button', main).forEach(function (x) { x.setAttribute('aria-pressed', String(x === b)); });
      pageEl.className = 'page mode-' + Q.state.settings.mode + ' style-' + Q.state.settings.style +
        (Q.state.settings.tajweed ? ' is-tajweed' : '') + ' surah-' + (meta.verses > 100 ? 'long' : meta.verses > 20 ? 'mid' : 'short');
      ayatEl.innerHTML = bodyHtml();
      bindMarks();
      observe(n, meta.verses);
      if (readerState.a) scrollToAyah(readerState.a, false);
    });

    // memorisation: a tap uncovers one ayah, and only that one, so the rest
    // of the page keeps testing the memory
    pageEl.addEventListener('click', function (e) {
      if (!Q.state.settings.hifz) return;
      if (e.target.closest('.amark')) return;
      var ay = e.target.closest('.ayah');
      if (!ay || !pageEl.contains(ay)) return;
      ay.classList.toggle('is-open');
      // the tafsir is the answer key: it uncovers with its ayah, not before it
      var grp = ay.closest('.tgroup');
      if (grp) grp.classList.toggle('is-open', !!grp.querySelector('.ayah.is-open'));
    });
    pageEl.addEventListener('click', function (e) {
      if (!e.target.closest('[data-ward-share]') || !ward) return;
      var f = wardStartAt || 1, t = Math.max(f, wardCut);
      openShareSheet(n, f, t);
    });

    var jump = document.getElementById('jump');
    jump.addEventListener('submit', function (e) {
      e.preventDefault();
      var val = parseInt(jump.a.value, 10);
      if (!val || val < 1 || val > meta.verses) { jump.a.focus(); return; }
      if (wardLocked && val > wardCut) { val = wardCut; Q.toast('ده آخر ورد النهارده'); }
      history.replaceState(null, '', '#/s/' + n + '/' + val);
      scrollToAyah(val, true);
    });

    main.addEventListener('click', function (e) {
      var t = e.target.closest('.tafsir__toggle');
      if (t) { t.closest('.tafsir').classList.remove('is-collapsed'); t.remove(); return; }
      var mark = e.target.closest('.amark');
      if (mark) { openAyahSheet(n, Number(mark.closest('.ayah').dataset.n)); return; }
      var act = e.target.closest('.ayah__acts [data-act]');
      if (act) {
        var a = Number(act.closest('.ayah').dataset.n);
        if (act.dataset.act === 'save') toggleSave(n, a, act);
        if (act.dataset.act === 'note') openNoteSheet(n, a);
        if (act.dataset.act === 'share') openShareSheet(n, a);
        if (act.dataset.act === 'copy') Q.copyAyah(n, a);
      }
    });

    // the ward's own two ways out, and the automatic mark at its last ayah
    function markWardDone() {
      if (!ward || ward.done) return;
      Q.khatmaMark(ward.day);
      Q.setLast(ward.to.s, ward.to.a);
      var band = document.getElementById('wardEnd');
      if (band) {
        band.classList.add('is-done');
        var k = band.querySelector('.wardband__k'), t = band.querySelector('.wardband__t');
        if (k) k.textContent = 'ورد النهارده خلص';
        if (t) t.textContent = 'الورد الجاي بكرة الصبح إن شاء الله. لو محتاج تقرا بره الورد النهارده، افتح القراءة الحرة.';
        var b = band.querySelector('[data-ward-done]');
        if (b) b.remove();
      }
      Q.toast('تمّ ورد النهارده · اليوم ' + ar(ward.day));
      // the notice he asked for: it says the day is closed, in the app's own hand
      var old = document.querySelector('.wardnote');
      if (old) old.remove();
      var note = document.createElement('div');
      note.className = 'wardnote';
      note.setAttribute('role', 'status');
      note.innerHTML = '<p class="wardnote__k">تمّ ورد النهارده</p>' +
        '<p class="wardnote__t">اليوم ' + ar(ward.day) + ' من ' + ar(ward.days) + ' · ' + ar(ward.ayat) + ' آية' +
        (ward.pages ? ' · ' + ar(ward.pages) + ' صفحات' : '') + '</p>' +
        '<div class="wardnote__row"><a class="btn btn--sm btn--primary" href="#/khatma">شوف الختمة</a>' +
        '<button class="btn btn--sm btn--ghost" type="button" data-wardnote-x>تمام</button></div>';
      document.body.appendChild(note);
      var kill = setTimeout(function () { if (note.parentNode) note.remove(); }, 9000);
      note.addEventListener('click', function (e) {
        if (e.target.closest('[data-wardnote-x]') || e.target === note) { clearTimeout(kill); note.remove(); }
      });
    }
    main.addEventListener('click', function (e) {
      if (e.target.closest('[data-ward-done]')) { markWardDone(); return; }
      if (e.target.closest('[data-ward-free]')) {
        Q.khatmaFree(true);
        Q.toast('القراءة الحرة مفتوحة النهارده');
        A.viewReader(n, readerState.a || 0);
        return;
      }
    });
    if (ward && !ward.done && ward.toIdx >= wardBase && ward.toIdx < wardBase + meta.verses) {
      var endEl = document.getElementById('a' + ward.to.a);
      if (endEl && 'IntersectionObserver' in window) {
        var dwell = null;
        var wardIO = new IntersectionObserver(function (ents) {
          ents.forEach(function (en) {
            if (en.isIntersecting && !dwell) {
              dwell = setTimeout(function () { wardIO.disconnect(); markWardDone(); }, 1200);
            } else if (!en.isIntersecting && dwell) { clearTimeout(dwell); dwell = null; }
          });
        }, { threshold: 0.5 });
        wardIO.observe(endEl);
      }
    }

    function bindMarks() {
      main.querySelectorAll('.amark').forEach(function (m) {
        if (m.dataset.bound) return;
        m.dataset.bound = '1';
        m.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            openAyahSheet(n, Number(m.closest('.ayah').dataset.n));
          }
        });
      });
    }
    bindMarks();

    document.getElementById('bar').onclick = function (e) {
      var b = e.target.closest('[data-bar-act]');
      if (!b) return;
      if (b.dataset.barAct === 'play-surah') { Q.audio.play(n, readerState.a || 1); }
      if (b.dataset.barAct === 'settings') A.openSettingsSheet();
    };

    // when the recitation crosses into the next surah, the page turns with it
    A.audioFollow = function (s) {
      if (s !== n) location.hash = '#/s/' + s + '/1';
    };

    Q.audio.onChange = function (cur, playing) {
      $$('.ayah.is-playing').forEach(function (el) { el.classList.remove('is-playing'); });
      if (!cur || cur.s !== n) return;
      var el = document.getElementById('a' + cur.a);
      if (!el) return;
      el.classList.add('is-playing');
      var r = el.getBoundingClientRect();
      if (r.top < 80 || r.bottom > window.innerHeight - 90) {
        window.scrollTo({ top: r.top + window.pageYOffset - 100, behavior: 'smooth' });
      }
      if (playing) { readerState.a = cur.a; Q.setLast(n, cur.a); }
    };

    observe(n, meta.verses);
    Q.observeReveal(main);

    // first visit only: the controls explain themselves where they stand
    setTimeout(function () {
      if (A.tour) A.tour('reader', [
        { sel: '.tools .seg', text: 'دي أوضاع الصفحة: «المصحف» للقراءة وحدها، و«مع التفسير» يجيب تفسير الآية جنبها.' },
        { sel: '.ayat .amark', text: 'رقم الآية اللي جوه الوردة: دوس عليه تفتح التلاوة والحفظ والملاحظة والتفسير والمشاركة.' },
        { sel: '[data-bar-act="play-surah"]', text: 'وده زر التلاوة: يقرأ من الآية اللي أنت عندها، ويعلّم الآية، ويكمّل لوحده.' },
        { sel: null, text: 'فاضل حاجات كتير مشروحة بالحركة: التجويد، وحجم الخط، والحفظ، والبحث، والمظهر. تلاقيها في «دليل الاستخدام» جوه الإعدادات، وتقدر ترجع لها في أي وقت.' }
      ]);
    }, 900);
    // the sheet lifts and the gutter shadow slides with the finger, not after it
    readerState.pageTurn = bindPageTurn(pageEl);
    placeMargins(pageEl);
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { placeMargins(pageEl); });
    window.addEventListener('resize', function () { placeMargins(pageEl); }, { passive: true });
    var turning = main.querySelectorAll('.amark');
    for (var mi = 0; mi < turning.length && mi < 80; mi++) turning[mi].classList.add('amark--turn');
    if (ayah) scrollToAyah(ayah, false);

    showFrontis(meta, n);
  };

  // the marginal marks sit on the page frame, level with the ayah they belong to
  function placeMargins(pageEl) {
    if (!pageEl) return;
    var pr = pageEl.getBoundingClientRect();
    $$('.marg', pageEl).forEach(function (m) {
      if (!m._host) m._host = m.closest('.ayah') || m.parentElement;
      var host = m._host;
      if (!host) return;
      var rects = host.getClientRects();
      var r0 = rects && rects.length ? rects[0] : host.getBoundingClientRect();
      var top = Math.round(r0.top - pr.top + (r0.height - 17) / 2);
      if (m.parentElement !== pageEl) pageEl.appendChild(m);
      m.style.top = top + 'px';
    });
  }

  function bindPageTurn(pageEl) {
    if (!Q.motionOK() || !pageEl) return function () {};
    // the ribbon and the night lamp belong to the viewport, not to the page:
    // the page carries a transform, so anything fixed inside it scrolls away.
    var rib = pageEl.querySelector('.ribbon'), lamp = pageEl.querySelector('.lamp');
    $$('body > .ribbon, body > .lamp').forEach(function (n) { n.remove(); });
    if (rib) document.body.appendChild(rib);
    if (lamp) document.body.appendChild(lamp);
    // the ribbon rides just outside the page edge, so it never fights the frame rules
    function placeRib() {
      if (!rib) return;
      var pr = pageEl.getBoundingClientRect();
      rib.style.left = Math.max(1, Math.round(pr.left - 12)) + 'px';
    }
    placeRib();
    window.addEventListener('resize', placeRib, { passive: true });
    var lift = 0, turn = 0, raf = null, idle = null, lastY = window.pageYOffset;
    function apply() {
      raf = null;
      pageEl.style.setProperty('--turn', turn.toFixed(3));
      document.documentElement.style.setProperty('--turn', turn.toFixed(3));
      pageEl.style.setProperty('--lift', lift.toFixed(3));
    }
    function queue() { if (!raf) raf = requestAnimationFrame(apply); }
    function onScroll() {
      var y = window.pageYOffset;
      var dy = y - lastY;
      lastY = y;
      var r = pageEl.getBoundingClientRect();
      var span = Math.max(1, r.height - window.innerHeight * 0.35);
      turn = Math.max(0, Math.min(1, (window.innerHeight * 0.5 - r.top) / span));
      lift = Math.max(lift, Math.min(1, Math.abs(dy) / 36));
      queue();
      clearTimeout(idle);
      idle = setTimeout(function () { lift = 0; queue(); }, 150);
    }
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return function () {
      window.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', placeRib);
      clearTimeout(idle);
      if (raf) cancelAnimationFrame(raf);
      if (rib && rib.parentNode) rib.parentNode.removeChild(rib);
      if (lamp && lamp.parentNode) lamp.parentNode.removeChild(lamp);
    };
  }

  function scrollToAyah(n, smooth) {
    var el = document.getElementById('a' + n);
    if (!el) {
      var band = document.getElementById('wardEnd');
      if (band) {
        var y = band.getBoundingClientRect().top + window.pageYOffset - 84;
        window.scrollTo({ top: Math.max(0, y), behavior: smooth === false ? 'instant' : 'smooth' });
      }
      return;
    }
    $$('.ayah.is-target').forEach(function (a) { a.classList.remove('is-target'); });
    el.classList.add('is-target');
    var go = function () {
      var y = el.getBoundingClientRect().top + window.pageYOffset - 84;
      window.scrollTo({ top: Math.max(0, y), behavior: smooth === false ? 'instant' : 'smooth' });
    };
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(go).catch(go);
    else go();
  }

  function observe(n, count) {
    if (readerState.observer) readerState.observer.disconnect();
    var timer = null;
    readerState.observer = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (!en.isIntersecting) return;
        var a = Number(en.target.dataset.n);
        if (readerState.a === a) return;
        readerState.a = a;
        clearTimeout(timer);
        timer = setTimeout(function () { Q.setLast(n, a); }, 450);
      });
    }, { rootMargin: '-35% 0px -55% 0px', threshold: 0 });
    $$('.ayah').forEach(function (el) { readerState.observer.observe(el); });
  }

  function toggleSave(n, a, btn) {
    var now = Q.toggleSave(n, a);
    if (btn) {
      btn.setAttribute('aria-pressed', String(now));
      btn.innerHTML = (now ? Q.icons.bookmarkOn : Q.icons.bookmark) + (now ? 'محفوظة' : 'حفظ');
    }
    // saving is confirmed by a drawn rosette that blooms once and dissolves
    if (now) Q.ornamentPing();
    else Q.toast('تم إزالة الحفظ');
  }
  A.toggleSave = toggleSave;

  /* ---------------- tajweed legend ---------------- */

  function openTajweedLegend() {
    var rows = Q.TAJWEED_ORDER.map(function (code) {
      var r = Q.TAJWEED[code];
      return '<li class="tjrow"><span class="tjsw" style="background:' + r.color + (r.ghost ? ';opacity:.5' : '') + '"></span>' +
        '<span class="tjrow__t">' + esc(r.label) + '</span></li>';
    }).join('');
    Q.openSheet(
      '<div class="sheet__head"><h2>دليل ألوان التجويد</h2><span class="card__fl">' + (A.FLOURISH || '') + '</span>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + Q.icons.close + '</button></div>' +
      '<p class="sheet__sub">الأحكام مأخوذة من مصدر نصّي جاهز (alquran.cloud — quran-tajweed)، ولم نصنّفها بأنفسنا.</p>' +
      '<ul class="tjlegend">' + rows + '</ul>' +
      '<p class="tjlegend__foot">التلوين يبيّن موضع الحكم، وللحكم الدقيق راجع مصحفًا مجوّدًا أو معلّمًا.</p>',
      { label: 'دليل ألوان التجويد' });
  }

  /* ---------------- ayah sheet ---------------- */

  // three beads: the drawn mark for tajweed rules, so it is not a stock magnifier
  var TJ_ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.3" aria-hidden="true">' +
    '<circle cx="5.6" cy="12" r="2.1"/><circle cx="12" cy="12" r="2.1"/><circle cx="18.4" cy="12" r="2.1"/>' +
    '<path d="M5.6 6.2c2 1.4 4.2 1.4 6.4 0s4.4-1.4 6.4 0" stroke-opacity=".45"/></svg>';

  function openAyahSheet(s, a) {
    var saved = Q.isSaved(s, a);
    var note = Q.noteOf(s, a);
    var total = (Q.surahMeta(s) || {}).verses || 0;
    var txt = Q.ayahText(s, a) || '';
    var reciter = Q.reciterLabel();

    function row(act, icon, title, note2, mark) {
      return '<button class="acts__r" type="button" data-do="' + act + '">' + icon +
        '<span><b>' + title + '</b>' + (note2 ? '<small>' + note2 + '</small>' : '') + '</span>' +
        '<i class="acts__go">' + (mark || '') + '</i></button>';
    }

    var html =
      '<div class="sheet__head"><h2>الآية <b>' + ar(a) + '</b></h2>' +
      '<span class="card__fl">' + (A.FLOURISH || '') + '</span>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + Q.icons.close + '</button></div>' +
      (txt ? '<p class="acts__ayah">' + esc(txt) + '</p>' : '') +
      '<div class="acts__meta"><span>سورة ' + esc(Q.surahName(s)) + '</span><i></i>' +
      '<span id="actsJuz">الجزء …</span><i></i><span>من ' + ar(total) + ' آية</span></div>' +
      '<div class="acts">' +
      '<div class="acts__k">تلاوة</div>' +
      row('play', Q.icons.play, 'استمع من هنا', esc(reciter || 'القارئ المختار') + ' · يكمل للآية اللي بعدها') +
      row('reciter', Q.icons.gear, 'غيّر القارئ', 'الشريم، الدوسري، السديس، وغيرهم') +
      '<div class="acts__k">حفظ وتدبّر</div>' +
      row('save', saved ? Q.icons.bookmarkOn : Q.icons.bookmark, saved ? 'إزالة من المحفوظات' : 'احفظ الآية', saved ? 'محفوظة عندك دلوقتي' : 'ترجع لها من المحفوظات') +
      row('note', Q.icons.note, note ? 'عدّل ملاحظة التدبّر' : 'دوّن ملاحظة تدبّر', note ? esc(note.text.slice(0, 46)) + '…' : 'محفوظة على جهازك فقط') +
      row('mark', Q.icons.book, 'علّم موضع القراءة', 'الرئيسية تفتح لك هنا المرة الجاية') +
      '<div class="acts__k">فهم الآية</div>' +
      row('tafsir', Q.icons.note, 'افتح التفسير عندها', 'وضع التفسير جنب الآية') +
      row('tajweed', TJ_ICON, 'أظهر أحكام التجويد', 'تلوين الأحكام من مصدر مجوّد') +
      '<div class="acts__k">مشاركة</div>' +
      row('share', Q.icons.share, 'شاركها كصورة', 'مربع أو ستوري بجودة عالية') +
      row('copy', Q.icons.copy || Q.icons.note, 'انسخ نص الآية', 'مع اسم السورة ورقم الآية') +
      '<div class="acts__k">انتقال</div>' +
      row('prev', Q.icons.prev, 'الآية السابقة', a > 1 ? 'الآية ' + ar(a - 1) : 'أنت في أول السورة') +
      row('next', Q.icons.next, 'الآية التالية', a < total ? 'الآية ' + ar(a + 1) : 'أنت في آخر السورة') +
      row('surah', Q.icons.fihrist, 'من أول السورة', 'سورة ' + esc(Q.surahName(s))) +
      row('index', Q.icons.book, 'فهرس المصحف', 'كل السور والأجزاء') +
      '</div>';

    var sheet = Q.openSheet(html, { label: 'خيارات الآية' });

    // the juz number comes from the juz table, filled in when it arrives
    Q.getJuz().then(function (list) {
      var j = 1;
      (list || []).forEach(function (x) { if (x.s < s || (x.s === s && x.a <= a)) j = x.juz; });
      var el = document.getElementById('actsJuz');
      if (el) el.textContent = 'الجزء ' + ar(j);
    }).catch(function () {});

    function go(hash) { Q.closeSheet(); location.hash = hash; }

    sheet.addEventListener('click', function (e) {
      var b = e.target.closest('[data-do]');
      if (!b) return;
      var d = b.dataset.do;
      if (d === 'play') { Q.audio.play(s, a); Q.closeSheet(); return; }
      if (d === 'reciter') { Q.closeSheet(); if (A.openSettingsSheet) A.openSettingsSheet(); return; }
      if (d === 'save') {
        var now = Q.toggleSave(s, a);
        var btn = document.querySelector('.ayah[data-n="' + a + '"] .ayah__acts [data-act="save"]');
        if (btn) { btn.setAttribute('aria-pressed', String(now)); btn.innerHTML = (now ? Q.icons.bookmarkOn : Q.icons.bookmark) + (now ? 'محفوظة' : 'حفظ'); }
        if (now) { Q.ornamentPing(); Q.closeSheet(); Q.toast('تم حفظ الآية'); }
        else {
          var fromSave = b.getBoundingClientRect();
          Q.closeSheet();
          Q.binDrop({
            slips: [{ text: 'سورة ' + Q.surahName(s) + ' · ' + ar(a), from: fromSave }],
            done: function () { Q.toast('تم إزالة الحفظ'); }
          });
        }
        return;
      }
      if (d === 'note') { Q.closeSheet(); openNoteSheet(s, a); return; }
      if (d === 'mark') { Q.setLast(s, a); Q.closeSheet(); Q.toast('تم تعليم الموضع: ' + Q.surahName(s) + ' · ' + ar(a)); return; }
      if (d === 'tafsir') { go('#/s/' + s + '/' + a + '?mode=tafsir'); return; }
      if (d === 'tajweed') { Q.setSetting('tajweed', true); Q.closeSheet(); if (A.refreshReader) A.refreshReader(); Q.toast('تم تشغيل تلوين التجويد'); return; }
      if (d === 'share') { Q.closeSheet(); openShareSheet(s, a); return; }
      if (d === 'copy') { Q.copyAyah(s, a); Q.closeSheet(); return; }
      if (d === 'prev' && a > 1) { go('#/s/' + s + '/' + (a - 1)); return; }
      if (d === 'next' && a < total) { go('#/s/' + s + '/' + (a + 1)); return; }
      if (d === 'surah') { go('#/s/' + s + '/1'); return; }
      if (d === 'index') { go('#/index'); return; }
    });
  }
  A.openAyahSheet = openAyahSheet;

  /* ---------------- note sheet ---------------- */

  function openNoteSheet(s, a) {
    var note = Q.noteOf(s, a);
    var sheet = Q.openSheet(
      '<div class="sheet__head"><h2>ملاحظة على سورة ' + esc(Q.surahName(s)) + ' · ' + ar(a) + '</h2><span class="card__fl">' + (A.FLOURISH || '') + '</span>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + Q.icons.close + '</button></div>' +
      '<p class="hint" style="margin:0 0 var(--sp-3)">خاطرة أو تدبر أو سؤال. تفضل على جهازك، مفيش حساب ولا رفع لأي مكان.</p>' +
      '<textarea class="note-box" id="noteBox" placeholder="اكتب اللي فهمته من الآية…">' + esc(note ? note.text : '') + '</textarea>' +
      '<div class="sheet__foot"><button class="btn btn--primary" type="button" data-save style="flex:1">حفظ الملاحظة</button>' +
      (note ? '<button class="btn" type="button" data-del aria-label="حذف">' + Q.icons.trash + ' حذف</button>' : '') +
      '</div>', { label: 'ملاحظة' });

    sheet.querySelector('[data-close]').addEventListener('click', Q.closeSheet);

    // the card is shown large enough to read before it is sent
    var big = sheet.querySelector('[data-share-big]');
    if (big) big.addEventListener('click', function () {
      var src = canvas.toDataURL('image/png');
      var ov = document.createElement('div');
      ov.className = 'sharebig';
      ov.setAttribute('role', 'dialog');
      ov.setAttribute('aria-label', 'الكارت');
      ov.innerHTML = '<img alt="كارت الآية" src="' + src + '"><button class="sharebig__x" type="button" aria-label="إغلاق">' + Q.icons.close + '</button>';
      document.body.appendChild(ov);
      Q.modalPush(function () { ov.remove(); });
      ov.addEventListener('click', function () { ov.remove(); if (Q.modalRelease) Q.modalRelease(); });
    });
    sheet.querySelector('[data-save]').addEventListener('click', function () {
      Q.saveNote(s, a, sheet.querySelector('#noteBox').value);
      Q.toast('تم حفظ الملاحظة');
      Q.closeSheet();
    });
    var del = sheet.querySelector('[data-del]');
    if (del) del.addEventListener('click', function () {
      var box = sheet.querySelector('#noteBox');
      var from = box ? box.getBoundingClientRect() : del.getBoundingClientRect();
      var txt = box && box.value.trim() ? box.value.trim().slice(0, 24) : 'ملاحظة على ' + ar(a);
      Q.saveNote(s, a, '');
      Q.closeSheet();
      Q.binDrop({ slips: [{ text: txt, from: from }], done: function () { Q.toast('تم حذف الملاحظة'); } });
    });
  }
  A.openNoteSheet = openNoteSheet;

  /* ---------------- share sheet ---------------- */

  function openShareSheet(s, a, to) {
    var opt = Q.J.read('q.share', { ratio: '1:1', theme: 'ivory', tafsir: false });
    var isRange = to && to > a;
    var sheet = Q.openSheet(
      '<div class="sheet__head"><h2>مشاركة سورة ' + esc(Q.surahName(s)) + ' · ' +
      (isRange ? 'الآيات ' + ar(a) + '–' + ar(to) : ar(a)) + '</h2><span class="card__fl">' + (A.FLOURISH || '') + '</span>' +
      '<button class="iconbtn iconbtn--dark" type="button" data-close aria-label="إغلاق">' + Q.icons.close + '</button></div>' +
      '<div class="share-preview" data-share-big role="button" tabindex="0" aria-label="كبّر الكارت">' +
      '<canvas id="shareCanvas" width="1440" height="1440"></canvas>' +
      '<span class="share-preview__hint">دوس على الكارت تكبّره</span></div>' +
      '<div class="share-opts">' +
      '<div class="seg" id="ratioSeg"><button type="button" data-ratio="1:1">مربع</button><button type="button" data-ratio="9:16">ستوري</button></div>' +
      '<div class="seg" id="themeSeg"><button type="button" data-theme-card="ivory">عاجي</button><button type="button" data-theme-card="emerald">زمردي</button></div>' +
      '<button class="btn btn--sm" type="button" data-taf-toggle>' + (opt.tafsir ? 'بدون سطر تفسير' : 'مع سطر تفسير') + '</button>' +
      '</div>' +
      '<div class="sheet__foot">' +
      '<button class="btn btn--primary" type="button" data-share style="flex:1">' + Q.icons.share + ' مشاركة الصورة</button>' +
      '<button class="btn" type="button" data-dl>' + Q.icons.download + ' حفظ</button>' +
      '<button class="btn" type="button" data-copy>' + Q.icons.copy + ' نسخ النص</button></div>' +
      '<p class="hint">الصورة بتترسم على جهازك، مفيش رفع لأي سيرفر. ولو حبيت النص، «نسخ النص» جنبها.</p>',
      { label: 'مشاركة' });

    var canvas = sheet.querySelector('#shareCanvas');
    function paint() {
      Q.J.write('q.share', opt);
      $$('#ratioSeg button', sheet).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.ratio === opt.ratio)); });
      $$('#themeSeg button', sheet).forEach(function (b) { b.setAttribute('aria-pressed', String(b.dataset.themeCard === opt.theme)); });
      Q.renderShare(canvas, { s: s, a: a, from: a, to: to || a, ratio: opt.ratio, theme: opt.theme, tafsir: opt.tafsir });
    }
    paint();

    sheet.querySelector('[data-close]').addEventListener('click', Q.closeSheet);
    sheet.querySelector('#ratioSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-ratio]'); if (!b) return;
      opt.ratio = b.dataset.ratio; paint();
    });
    sheet.querySelector('#themeSeg').addEventListener('click', function (e) {
      var b = e.target.closest('[data-theme-card]'); if (!b) return;
      opt.theme = b.dataset.themeCard; paint();
    });
    sheet.querySelector('[data-taf-toggle]').addEventListener('click', function (e) {
      opt.tafsir = !opt.tafsir;
      e.currentTarget.textContent = opt.tafsir ? 'بدون سطر تفسير' : 'مع سطر تفسير';
      paint();
    });
    sheet.querySelector('[data-dl]').addEventListener('click', function () {
      canvas.toBlob(function (blob) {
        if (!blob) { Q.toast('تعذّر إنشاء الصورة'); return; }
        saveBlob(blob);
        Q.toast('تم حفظ الصورة');
      }, 'image/png');
    });
    function fileName() { return 'ayah-' + s + '-' + a + (to && to > a ? '-' + to : '') + '-' + opt.ratio.replace(':', 'x') + '.png'; }
    function saveBlob(blob) {
      var url = URL.createObjectURL(blob);
      var link = document.createElement('a');
      link.href = url; link.download = fileName();
      document.body.appendChild(link); link.click(); link.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 8000);
    }
    sheet.querySelector('[data-share]').addEventListener('click', function () {
      var btn = this;
      btn.disabled = true;
      canvas.toBlob(async function (blob) {
        btn.disabled = false;
        if (!blob) { Q.toast('تعذّر إنشاء الصورة'); return; }
        var file = new File([blob], fileName(), { type: 'image/png' });
        try {
          if (navigator.canShare && navigator.canShare({ files: [file] })) {
            await navigator.share({ files: [file], text: 'سورة ' + Q.surahName(s) + ' · الآية ' + ar(a) });
            return;
          }
        } catch (e) {
          if (e && e.name === 'AbortError') return;
        }
        saveBlob(blob);
        Q.toast('المشاركة مش متاحة هنا، اتحفظت الصورة');
      }, 'image/png');
    });
    sheet.querySelector('[data-copy]').addEventListener('click', function () { Q.copyAyah(s, a); });
  }
  A.openShareSheet = openShareSheet;
  /* ---------------- page mode: the printed mushaf ----------------
     One page of the 604, laid out as the printed copy lays it out: the ayat
     of the page flowing justified, a surah's name where a surah begins, the
     juz at the head, the page number at the foot. Turning goes page by page,
     by the arrows, by a swipe, or by the arrow keys. */
  A.viewPage = async function (pno, focus) {
    var main = document.getElementById('main');
    document.getElementById('hero').hidden = true;
    A.tabs('index');
    main.classList.remove('no-top');
    main.innerHTML = '<div class="cont"><div class="skel" style="width:70%"></div><div class="skel" style="width:90%"></div><div class="skel" style="width:85%"></div></div>';

    var meta, pages;
    try {
      meta = await Q.getMeta();
      pages = await Q.getPages();
    } catch (e) {
      A.bar({ title: 'المصحف', sub: '', back: '#/index' });
      main.innerHTML = A.errorBlock('تعذّر تحميل بيانات المصحف', e);
      A.bindRetry();
      return;
    }
    var total = pages.length;
    var n = Math.max(1, Math.min(total, parseInt(pno, 10) || 1));
    var start = pages[n - 1];
    var nextStart = n < total ? pages[n] : null;
    var fromIdx = Q.verseIndex(start.s, start.a);
    var toIdx = nextStart ? Q.verseIndex(nextStart.s, nextStart.a) - 1 : Q.totalAyat() - 1;

    // today's ward, if a plan runs: the page stops where the ward stops
    var gate = Q.khatmaGate(start.s, start.a);
    var ward = (gate.ward && !gate.free) ? gate.ward : null;
    var cutIdx = ward ? Math.min(toIdx, ward.toIdx) : toIdx;
    var lockedHere = !!ward && ward.toIdx < toIdx;

    // gather the page's ayat, surah by surah, from the source files
    var segs = [], cur = null;
    try {
      for (var idx = fromIdx; idx <= cutIdx; idx++) {
        var pos = Q.versePos(idx);
        if (!cur || cur.s !== pos.s) {
          var sr = await Q.getSurah(pos.s);
          cur = { s: pos.s, verses: [], meta: Q.surahMeta(pos.s), surah: sr };
          segs.push(cur);
        }
        cur.verses.push({ a: pos.a, v: cur.surah.verses[pos.a - 1] });
      }
    } catch (e) {
      A.bar({ title: 'المصحف', sub: '', back: '#/index' });
      main.innerHTML = A.errorBlock('تعذّر تحميل نص الصفحة من المصدر', e);
      A.bindRetry();
      return;
    }

    var juzNo = 1;
    try {
      var jl = await Q.getJuz();
      jl.forEach(function (j) {
        if (j.s < start.s || (j.s === start.s && j.a <= start.a)) juzNo = j.juz;
      });
    } catch (e) {}

    var hizb = Math.floor((juzNo - 1) / 2) + 1;
    var pageAyahs = segs.reduce(function (n, g) { return n + g.verses.length; }, 0);

    function ayahSpan(s, a, v) {
      var words = (v.text || '').split(' ');
      var lastWord = words.pop() || '';
      var head = words.join(' ');
      return '<span class="ayah" id="a' + a + '" data-n="' + a + '">' +
        '<span class="ayah__text">' + (head ? esc(head) + ' ' : '') + '<span class="nw">' + esc(lastWord) +
        '<span class="amark" role="button" tabindex="0" aria-label="خيارات الآية ' + a + '">' +
        '<span class="amark__ring">' + Q.rosette() + '</span><b class="amark__n">' + ar(a) + '</b></span>' +
        '<span class="ayend" aria-hidden="true"></span></span></span></span>';
    }

    var body = segs.map(function (sg) {
      var opens = sg.verses[0].a === 1;
      var head = opens
        ? '<div class="mpage__surah"><span class="mpage__orn" aria-hidden="true">' + A.ORN.replace(/^<[^>]+>|<\/[^>]+>$/g, '') + '</span>' +
          '<h2>سورة ' + esc(sg.meta.name) + '</h2>' +
          '<p>' + esc(sg.meta.place) + ' · ' + ar(sg.meta.verses) + ' آية في السورة</p></div>' +
          (sg.meta.bismillahPre ? '<p class="mpage__bism">بِسْمِ ٱللَّهِ ٱلرَّحْمَٰنِ ٱلرَّحِيمِ</p>' : '')
        : '<p class="mpage__cont">سورة ' + esc(sg.meta.name) + ' — تكمّل</p>';
      var txt = sg.verses.map(function (x) { return ayahSpan(sg.s, x.a, x.v); }).join(' ');
      return head + '<p class="mpage__ayat">' + txt + '</p>';
    }).join('');

    if (lockedHere) {
      body += '<div class="wardband wardband--end" id="wardEnd">' +
        '<i class="wardband__rule" aria-hidden="true"></i>' +
        '<p class="wardband__k">' + (ward.done ? 'ورد النهارده خلص' : 'آخر ورد النهارده') + '</p>' +
        '<p class="wardband__t">' + (ward.done
          ? 'الورد الجاي بكرة الصبح إن شاء الله. لو محتاج تقرا بره الورد النهارده، افتح القراءة الحرة.'
          : 'وصلت لآخر الورد بتاع النهارده. علّمه لما تخلصه، والباقي بكرة إن شاء الله.') + '</p>' +
        '<div class="wardband__acts">' +
        (ward.done ? '' : '<button class="btn btn--sm btn--primary" type="button" data-ward-done>خلصت الورد</button>') +
        '<button class="btn btn--sm" type="button" data-ward-free>القراءة الحرة النهارده</button>' +
        '<a class="btn btn--sm btn--ghost" href="#/khatma">الختمة</a></div></div>';
    }
    if (ward && cutIdx < fromIdx) {
      body = '<div class="wardband wardband--end"><i class="wardband__rule" aria-hidden="true"></i>' +
        '<p class="wardband__k">بعد ورد النهارده</p>' +
        '<p class="wardband__t">الصفحة دي بعد آخر ورد النهارده. وردك من سورة ' + esc(Q.surahName(ward.from.s)) +
        ' · الآية ' + ar(ward.from.a) + ' إلى سورة ' + esc(Q.surahName(ward.to.s)) + ' · الآية ' + ar(ward.to.a) + '.</p>' +
        '<div class="wardband__acts"><a class="btn btn--sm btn--primary" href="#/s/' + ward.from.s + '/' + ward.from.a + '">افتح ورد النهارده</a>' +
        '<a class="btn btn--sm btn--ghost" href="#/khatma">الختمة</a></div></div>';
    }

    A.bar({
      title: 'المصحف',
      sub: 'صفحة ' + ar(n) + ' من ' + ar(total) + ' · الجزء ' + ar(juzNo),
      back: '#/index',
      actions: [{ icon: Q.icons.gear, label: 'الإعدادات', act: 'settings' }]
    });

    main.innerHTML =
      '<div class="mpage-wrap">' +
      '<div class="mpage" id="mpage">' +
      '<header class="mpage__head"><span class="mpage__juz">الجزء ' + ar(juzNo) + '</span>' +
      '<i class="mpage__rule"></i><span class="mpage__hizb">' + ar(pageAyahs) + ' آية في الصفحة</span></header>' +
      body +
      '<footer class="mpage__foot"><span class="mpage__no">' + ar(n) + '</span></footer>' +
      '</div>' +
      '<nav class="mpage__nav" aria-label="تقليب الصفحات">' +
      (n > 1 ? '<a class="mpage__go" href="#/p/' + (n - 1) + '" rel="prev">' + Q.icons.chevron + ' الصفحة السابقة</a>' : '<span></span>') +
      '<span class="mpage__pos">' + ar(n) + ' / ' + ar(total) + '</span>' +
      (n < total ? '<a class="mpage__go" href="#/p/' + (n + 1) + '" rel="next">' + Q.icons.chevronL + ' الصفحة التالية</a>' : '<span></span>') +
      '</nav></div>' +
      A.footer();

    A.bindCommon(main);
    var mpage = document.getElementById('mpage');

    function fillLeaf() {
      // a leaf can carry more than one surah, so it can carry more than one
      // text block: every block is sized together, or the page grows past the
      // screen while the first block shrinks for nothing
      var bodies = Array.prototype.slice.call(mpage.querySelectorAll('.mpage__ayat'));
      if (!bodies.length) return;
      var barEl = document.getElementById('bar'), navEl = document.querySelector('.mpage__nav');
      var tabsEl = document.getElementById('tabs');
      // the bar above, the pager below, and the tab bar that floats over the
      // foot: all three are measured, so the page number never hides behind it
      var chromeH = (barEl ? barEl.offsetHeight : 0) + (navEl ? navEl.offsetHeight : 0) +
        (tabsEl ? tabsEl.offsetHeight : 0) + 10;
      var target = Math.max(360, window.innerHeight - chromeH);
      mpage.style.minHeight = '';
      mpage.classList.remove('is-tight');
      bodies.forEach(function (b) { b.style.fontSize = ''; b.style.lineHeight = ''; });
      var base = parseFloat(getComputedStyle(bodies[0]).fontSize) || 20;
      var fs = base, guard = 0;
      function setFS(v) { bodies.forEach(function (b) { b.style.fontSize = v.toFixed(2) + 'px'; b.style.lineHeight = ''; }); }
      function setLH(v) { bodies.forEach(function (b) { b.style.lineHeight = v.toFixed(2) + 'px'; }); }
      // the type gives way before the page is allowed to spill past the screen
      while (mpage.getBoundingClientRect().height > target + 6 && fs > base * 0.7 && guard++ < 16) {
        fs *= 0.96;
        setFS(fs);
      }
      var lh0 = parseFloat(getComputedStyle(bodies[0]).lineHeight) || (fs * 2);
      var lh = lh0;
      for (var i = 0; i < 4; i++) {
        var h = mpage.getBoundingClientRect().height;
        if (Math.abs(h - target) < 8) break;
        lh = Math.max(lh0, Math.min(lh0 * 2.0, lh * (target / h)));
        setLH(lh);
      }
      var over = mpage.getBoundingClientRect().height - target;
      if (over > 8) {
        // the short surahs at the end stack several heads on one leaf: those
        // heads tighten before the type is pushed any smaller
        mpage.classList.add('is-tight');
        for (var j = 0; j < 6 && mpage.getBoundingClientRect().height > target + 8; j++) {
          lh = Math.max(lh0 * 0.9, lh * 0.95);
          setLH(lh);
          fs *= 0.97;
          setFS(fs);
        }
      }
      mpage.style.minHeight = target + 'px';
    }
    fillLeaf();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(fillLeaf).catch(function () {});
    window.addEventListener('resize', fillLeaf);

    main.addEventListener('click', function (e) {
      var mark = e.target.closest('.amark');
      if (mark) {
        var ay = mark.closest('.ayah');
        var seg = segs.filter(function (g) { return g.verses.some(function (x) { return x.a === Number(ay.dataset.n); }); })[0];
        if (seg) openAyahSheet(seg.s, Number(ay.dataset.n));
        return;
      }
      if (e.target.closest('[data-ward-done]')) {
        Q.khatmaMark();
        Q.toast('تمّ ورد النهارده');
        A.viewPage(n);
        return;
      }
      if (e.target.closest('[data-ward-free]')) {
        Q.khatmaFree(true);
        Q.toast('القراءة الحرة مفتوحة النهارده');
        A.viewPage(n);
      }
    });

    // turning: a swipe on the page, or the arrow keys on a desk
    var x0 = null, y0 = null;
    mpage.addEventListener('touchstart', function (e) {
      var t = e.touches[0]; x0 = t.clientX; y0 = t.clientY;
    }, { passive: true });
    mpage.addEventListener('touchend', function (e) {
      if (x0 === null) return;
      var t = e.changedTouches[0];
      var dx = t.clientX - x0, dy = t.clientY - y0;
      x0 = null;
      if (Math.abs(dx) < 60 || Math.abs(dy) > 70) return;
      // right-to-left is the way forward in an Arabic book
      if (dx < 0 && n < total) location.hash = '#/p/' + (n + 1);
      if (dx > 0 && n > 1) location.hash = '#/p/' + (n - 1);
    }, { passive: true });
    if (readerState.pageKeys) document.removeEventListener('keydown', readerState.pageKeys);
    readerState.pageKeys = function (e) {
      if (e.key === 'ArrowLeft' && n < total) location.hash = '#/p/' + (n + 1);
      if (e.key === 'ArrowRight' && n > 1) location.hash = '#/p/' + (n - 1);
    };
    document.addEventListener('keydown', readerState.pageKeys);
    if (focus && focus.a) {
      var el = document.getElementById('a' + focus.a);
      if (el) el.classList.add('is-target');
    }
  };

  A.getReaderAyah = function () { return readerState.a || 0; };
})(window.App);
