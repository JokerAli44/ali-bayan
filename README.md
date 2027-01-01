# القرآن الكريم — مصحف وتفسير وتلاوة

تطبيق قراءة عربي (RTL، mobile-first ثم desktop): نص المصحف بالرسم العثماني، تفسير الميسر والسعدي لكل آية، تلاوة آية بآية، محفوظات وملاحظات تدبر، ومشاركة الآية كصورة. ثابت بالكامل: لا سيرفر ولا قاعدة بيانات ولا حساب ولا مفتاح API.

## الشاشات

| المسار | الشاشة |
| --- | --- |
| `#/` | الرئيسية: «واصل القراءة»، فهرس السور مع بحث، الأجزاء، المحفوظات وآخر ما قرأت، اختصارات سريعة |
| `#/index` (`?tab=juz`) | فهرس السور أو الأجزاء الثلاثين، مع تصفية فورية |
| `#/s/N` و `#/s/N/A` | السورة: وضع «المصحف» أو «مع التفسير»، انتقال إلى آية، تشغيل التلاوة مع تظليل الآية |
| `#/search?q=` | البحث في نص المصحف |
| `#/saved` (`?tab=notes`) | المحفوظات والملاحظات (تبويبان) |
| `#/settings` | الإعدادات: الوضع الليلي، حجم خط المصحف، مصدر التفسير، القارئ، ومعاينة حية |

كل شيء محفوظ محليًا في `localStorage` على جهاز القارئ: المحفوظات، الملاحظات، آخر موضع قراءة، والإعدادات. لا يوجد تسجيل دخول ولا رفع لأي بيانات.

## المصادر

| المحتوى | المصدر | كيف وصل |
| --- | --- | --- |
| النص القرآني (6236 آية، 114 سورة) | Quran.com API v4 — `GET /api/v4/quran/verses/uthmani?chapter_number=N` | نُزّل مرة واحدة عند البناء، محفوظ في `data/surah/NNN.json` |
| تفسير **الميسر** | مجمع الملك فهد لطباعة المصحف الشريف — `GET /api/v4/tafsirs/16/by_chapter/N` | نفس الطريقة، في نفس الملفات |
| تفسير **السعدي** | عبد الرحمن بن ناصر السعدي — `GET /api/v4/tafsirs/91/by_chapter/N` | نفس الطريقة، في نفس الملفات |
| أسماء السور وعدد الآيات وترتيب النزول | Tanzil.net (`quran-data.js`، CC BY 3.0) | `data/surahs.json` |
| التلاوة | `cdn.islamic.network` (alquran.cloud) — `/quran/audio/128/<القارئ>/<رقم الآية العام>.mp3` | تُجلب وقت التشغيل من CDN عام، بلا مفتاح |
| الخطوط | Aref Ruqaa، Amiri Quran، Noto Naskh Arabic، IBM Plex Sans Arabic (Google Fonts، SIL OFL) | ملفات woff2 داخل `fonts/` |

القراء المتاحون: مشاري العفاسي، محمود خليل الحصري، محمد صديق المنشاوي، ماهر المعيقلي.

لا يوجد أي مفتاح API في كود المتصفح، ولا أي نداء شبكة وقت العرض إلا التلاوة. لا يُولَّد نص قرآني ولا تفسير داخل الكود بأي حال؛ ولو فشل تحميل ملف سورة يظهر خطأ صريح (فيه اسم الملف ورمز HTTP) وزر إعادة محاولة، ولا يُعرض أي نص بديل.

## التحقق من النص

قُورن النص حرفًا بحرف (بعد تجاهل التشكيل واختلاف رسم الهمزة) بمصدرين مستقلين:

1. **Tanzil.net — النص العثماني**: 6236 آية، **0 اختلاف**.
2. **alquran.cloud — `quran-uthmani`**: 6236 آية، 5 اختلافات كلها شكلية: 3 في فصل الكلمات (`بعد ما` / `بعدما`) و2 في رسم حرف صغير.
3. أعداد الآيات في كل سورة متطابقة بين المصادر الثلاثة، وأسماء السور من Tanzil.

التفسير: كل مجموعة تفسير تغطي مدى آيات (`from`–`to`)، ويُفحص عند البناء باختبار تغطية لكل مصدر على حدة: كل آية من 6236 آية مغطاة مرة واحدة بالضبط، بلا فراغ ولا تكرار — 5278 مجموعة للميسر و6177 للسعدي.

## البناء

```bash
cd build
python3 fetch.py         # تنزيل النص والتفسير والأسماء من المصادر إلى raw/
python3 clean_tafsir.py  # تنظيف HTML من ملفات التفسير الخام
python3 build_data2.py   # بناء data/surah/*.json و data/surahs.json و data/juz.json و data/search.json
```

`build_data2.py` يمرّر كل نص تفسير على `sanitize_html`: يفكّ الترميز المزدوج (`&lt;span&gt;`) ثم يحذف الوسوم، فلا يصل HTML إلى الصفحة ولا إلى صورة المشاركة. ونفس الحماية موجودة وقت العرض في `core.js` (`stripTags`) كخط دفاع ثانٍ.

## التشغيل

الموقع ثابت، لكنه يحتاج سيرفر HTTP (لأن `fetch` وservice worker لا يعملان من `file://`):

```bash
cd site
python3 -m http.server 8000
# http://localhost:8000
```

## العمل دون اتصال

`sw.js` يخزّن هيكل التطبيق (الصفحة، CSS، JS، الخطوط، فهرس السور والأجزاء) عند أول زيارة، ثم يخزّن كل ملف سورة يُزار cache-first. بعد زيارة سورة مرة واحدة تصبح متاحة بلا إنترنت، وإعادة تحميلها مع إغلاق السيرفر تعمل كاملة. ملفات السور التي لم تُزر من قبل تعرض رسالة الخطأ المعتادة عند انقطاع الشبكة، والتلاوة تحتاج إنترنت دائمًا.

## البنية

```
site/
  index.html            صفحة واحدة + راوتر hash
  css/style.css         نظام التصميم (أخضر زمردي + نحاسي + عاجي، وضع ليلي)
  js/core.js            الحالة والتخزين، الإعدادات، الصوت، المشاركة، مساعدات DOM
  js/views.js           الرئيسية، فهرس السور والأجزاء، المحفوظات، الإعدادات، عن الموقع
  js/reader.js          شاشة السورة: المصحف/التفسير، التظليل، بطاقة المشاركة
  js/router.js          التوجيه وربط الأحداث
  sw.js                 service worker (offline)
  data/surahs.json      فهرس السور + المصادر + القراء + مصادر التفسير
  data/juz.json         فهرس الأجزاء الثلاثين
  data/surah/NNN.json   {number, verses:[{n,text,tm,ts,p,sj}], tafsirs:{muyassar:[{from,to,text}], saadi:[...]}}
  data/search.json      [سورة، آية، نص بدون تشكيل، النص الأصلي]
  fonts/                الخطوط محليًا
  _dev/                 أدوات تطوير فقط (لقطات شاشة واختبارات) — تُستبعد من أي نشر
```

### صورة المشاركة

تُرسم على `<canvas>` داخل المتصفح، بلا سيرفر: بطاقة عاجية أو زمردية داكنة، إطار نحاسي مزخرف، اسم السورة ورقم الآية، وسطر تفسير قصير اختياري، وعلامة الموقع. مقاسان: مربع 1:1 (1080×1080) وقصة 9:16 (1080×1920)، بمعاينة قبل الحفظ. النص يُرسم من نفس بيانات الآية بعد تنظيفه، ولا يخرج أي HTML إلى الكانفس.

## ما هو ناقص

- الموقع غير منشور على الإنترنت. النشر على GitHub Pages (أو أي استضافة) تعديل في حساب المستخدم ويحتاج موافقته.
- البحث يعمل على نص الآية كاملًا بدون تجذير عربي (لا يطابق «صابر» عند البحث عن «صبر» إلا لو الحروف موجودة).
- لا توجد علامات ورد (أحزاب) ولا وضع «صفحة مصحف» بمقاس ثابت.
- قسم التفسير العلمي/التجويد وقسم مقارنة الأديان غير مبنيين (مكانهما محجوز في الصفحة الرئيسية).

## Phase 3 — editions, tajweed, offline, ornament

### Text editions (all fetched, never re-spelled by us)
| Style | Source | Endpoint |
| --- | --- | --- |
| عثماني (default) | Quran.com API v4 (`uthmani`) + Tanzil Uthmani as cross-check | `/quran/verses/uthmani?chapter_number=N` |
| إندوباك | alquran.cloud edition `quran-indopak` | `api.alquran.cloud/v1/quran/quran-indopak` |
| إملائي (simple) | alquran.cloud edition `quran-simple` | `api.alquran.cloud/v1/quran/quran-simple` |

Built into `data/edition/{indopak,simple}/NNN.json` by `../build/build_editions.py`. The builder strips
the basmala that those two editions repeat at the head of ayah 1 (kept for surah 1, where it is ayah 1).
Each edition holds 6236 ayat; the tajweed edition stripped of its markup matches the Uthmani text
6236/6236 with 5 cosmetic differences (invisible ZWNJ / tatweel only).

### Tajweed
`data/tajweed/NNN.json` comes from alquran.cloud edition `quran-tajweed`, whose markup looks like
`[h:1468[ٱ]`, `[n[ـٰ]`, `[q[د]`. The runtime only parses the source's brackets into coloured spans —
no rule is classified by us. Legend: `js/core.js` → `TAJWEED` (16 codes) and `TAJWEED_ORDER`,
rendered by `A.openTajweedLegend()`. One code in the source (`b`, 13 occurrences in the whole Qur'an)
has no known rule name, so it renders unstyled.

### Fonts and licences
All bundled fonts are SIL Open Font Licence 1.1:
- Amiri Quran (`fonts/amiri-quran-0.woff2`) — Uthmani text
- Scheherazade New (`fonts/scheherazade-400.woff2`) — IndoPak text
- Aref Ruqaa (`fonts/aref-400.woff2`, `aref-700.woff2`) — display / surah heads
- Noto Naskh Arabic (`fonts/naskh-400.woff2`, `naskh-600.woff2`) — body text
- IBM Plex Sans Arabic (`fonts/plex-*.woff2`) — UI

### Offline pack
Settings → «القراءة دون إنترنت» downloads the app shell, the chosen edition, all tafsir files
(الميسر + السعدي) and, when tajweed is on, the tajweed files: 247 files / ~13.5 MB for IndoPak.
Files go into the Cache Storage bucket `quran-offline-v1`; the service worker (`sw.js`) serves any
cached request first and falls back to the network. The panel shows progress and the running size,
records the finished pack in `localStorage['q.offline']`, and «مسح الحزمة» clears it.
Verified with the network emulated offline: surah 36 renders in IndoPak with no connection.

### Design system (phase 3)
Colour: emerald (`--em-*`), brass (`--brass-*`), ivory paper (`--surface`), deep ink (`--text`).
Ornament lives in margins and frames only: the page frame (`--frame`, a 9-slice SVG border that
scales with the viewport), the surah-head cartouche, the juz divider, the section band, the
end-of-surah ornament and the share-card corners. The Quran text stays the loudest element:
no ornament sits behind or inside the ayat.

## Appearance options (phase 4)

Everything is stored in `localStorage` and reapplied before first paint (`index.html` sets
`data-theme`, `data-mode`, `data-orn`, `data-frame` on `<html>`).

| Setting | Values | Stored key |
| --- | --- | --- |
| المظهر | `day` (نهاري) · `warm` (ورقي دافئ) · `night` (ليلي) · `contrast` (تباين عالٍ) | `q.theme` |
| زخرفة الصفحة | `rich` (غني) · `simple` (بسيط) | `q.ornament` |
| إطار الصفحة | on / off | `q.frame` |

Old values `light`/`dark` are migrated to `day`/`night`. `data-mode` is derived from the theme
(`night` → dark) and carries the dark-palette rules, so a future dark theme needs no new CSS.

### Ornament
All ornament is drawn as SVG, not assembled from primitives:
- `--orn-scroll` — arabesque scroll: a central palmette with two curling tendrils, used in the
  masthead band and under the surah head.
- `--orn-braid` — kufic-style interlace band under section titles.
- `--orn-rosette` — beaded ring for ayah markers and the surah-number medallion.
- `--orn-leaf` — leaf mark for the juz divider and the end-of-ayah mark.
- `--ctr-tl/tr/bl/br` — corner brackets with a small curl on each card's inner frame.
- `--frame` — three concentric rules as the page frame; `--arabesque` — a curling vine tile.

The `simple` density removes the scroll, the card brackets, the ayah rosette and the juz leaf,
leaving hairlines. The frame toggle removes the page frame from the reader, the surah head and
the tafsir groups.

## The card set (phase 5)

Cards are one system, not one shape reused:
- `.card__head` — a header strip: the card's title in Aref Ruqaa, a brass hairline underneath and a
  drawn flourish (`A.FLOURISH`, a small palmette with two curled tendrils) at the far end.
- Double border: a heavier outer hairline (`rgba(190,166,112,.85)`) and a lighter inner rule at 4px
  with corner brackets that curl inward.
- Surface: a very slight vertical gradient plus paper noise, warmer than the page behind it.
- Inside: label (600), value, meta (small, soft) with brass rules between rows instead of gaps.
- `.card--featured` — one per screen (the continue-reading card): larger, a decorated band behind
  the head, and the scroll ornament as a faint watermark at 7% in the corner.
- Tiles: icon in a brass ring, a hairline across the top, label and meta stacked.
- Bookmark rows: beaded rosette number, surah name, ayah line, brass rules between rows.
- Interaction: a 1px lift and a darker border on hover, flat on press, no shadows anywhere.

Markup helpers: `.card--group` (padding 0, with `.card__rows` or `.card__body` inside),
`.card__head` + `.card__title` + `.card__fl`.

## Motion (phase 6)

Motion is drawn, not switched on. Everything uses `--ease-decel` (`cubic-bezier(.16,.86,.30,1)`),
decelerates into place, never bounces, spins or loops, and runs once.

- **First paint only.** The router calls `Q.fresh(key)`; only the first visit to a route in a session
  sets `[data-anim="1"]` on `main`, which is what arms every entrance. Returning to a screen renders
  it still. Route keys: `home`, `s/<n>`, `index`, `saved`, `settings`, `search`.
- **Ornament draws itself.** `pathLength="100"` on every drawn path makes the dash-draw exact:
  `.card__head::after` and `.sheet__head::after` trace the hairline in 560ms, the flourish
  (`flourishDraw`) follows and settles with a slight overshoot (`flourishSettle`).
- **Ayah markers turn.** `.amark--turn`, `.shead__badge`, `.surah-end__orn` rotate 90° and settle
  (`quarterTurn`) when a surah opens — the first 80 markers only, so a 286-ayah surah stays quick.
- **Page turn follows the finger.** `bindPageTurn` in `js/reader.js` writes `--turn` (scroll position
  through the page) and `--lift` (scroll velocity) onto `.page`; `.page::after` moves a soft shadow
  across the gutter from those two numbers. `--lift` decays 150ms after scrolling stops. No playback.
- **Numbers count.** `data-count` elements tick up with `countUp` (ease-out cubic, 620ms) when they
  enter view, and the brass rule under a stat card (`.tile__rule`) draws across in step.
- **Theme cross-fade.** `setTheme` uses `document.startViewTransition` when present (420ms cross-fade
  of the whole palette), and falls back to a `.theming` transition class on browsers without it.
- **Bookmark seal.** Saving blooms a drawn rosette (`.orn-ping`, `pingBloom`, 900ms) on the
  المحفوظات tab, where the ayah now lives, then dissolves. It is never drawn over the ayat. Removing
  a bookmark keeps the plain toast.
- **Lists arrive in order.** `Q.stagger` sets `--i` 40ms apart, capped at 8, so long lists never drag.
- **Reduced motion.** `@media (prefers-reduced-motion: reduce)` switches off every item above: the
  draw-ins, the quarter turn, the count-up, the page lift, the seal, the view transition.

## The ayah marker (phase 6b)

The ayah number is a drawn rosette (`Q.rosette()`), the same one at 22px in the text and at 68px in
the surah header:
- two petal layers at different weights, eight outer leaves (stroke .9, filled .22) and eight inner
  ones (stroke .55, filled .12), offset 22.5° so the layers interleave;
- a fine gold ring outside and a second inner rule, both `vector-effect: non-scaling-stroke`, so the
  hairlines stay hairlines at any size;
- a filled warm disc behind the numeral (the page surface at .97 plus the brass at .1) so the number
  reads against the ayat on every palette;
- a hairline tie from the ring toward the text, shown in the text marker and dropped in the header;
- the numeral stays in the UI face, Arabic-Indic, at 600 weight.
The `simple` ornament density drops the petals and keeps the rings and disc.

## More motion (phase 6b)

- **The page re-inks** when the script, mode, size or tajweed setting changes: `inkPulse` sets
  `[data-ink="1"]` on `main` for 900ms and the ayat come back with a 440ms rise.
- **Tafsir notes unfold** in order, 55ms apart, with a clip-path reveal from the top.
- **Sheets rise** 26px with the backdrop fading under them (360ms).
- **The tab indicator draws in** from the centre on each screen change.
- **Switches** settle their knob over 320ms and fill their track; the knob presses to .9.
- **The offline progress bar** fills over 340ms instead of jumping.
- **The reader's bar tucks away** as you read down and returns the moment you scroll up.
- **Jumping to a verse** blooms one warm halo out of the highlight, then leaves it resting.
- **Hits and legend rows** arrive in order with their swatch drawing across.
All of it is inside the same reduced-motion block.

## The continue-reading card (phase 7)

The home screen's first card is the showpiece: an illuminated panel rather than a card with a header.
- `contShow()` in `views.js` builds it; `.cont--show` is the panel.
- Frame: two rules drawn as SVG paths with `pathLength="100"` and non-scaling strokes, four corner
  curls masked from one drawn SVG, and a header cartouche (a pill with two diamonds) breaking the
  top rule.
- Medallion: the full `Q.rosette()` at 112px, drawn twice, the lower copy offset 1.2px in a lighter
  brass so the rosette carries a slight emboss. The numeral sits in the warm disc.
- Name in Aref Ruqaa between two hairlines; a fine meta line with ayah, juz and verse count; a
  bordered reading action; then the progress rule with a diamond head and "أنت في الآية ٧ من ٨٣".
- Entrance, first paint only: the frame draws (880ms, second rule 140ms behind), corners settle,
  the cartouche fades, the medallion turns a quarter and settles, then the name, meta, action and
  progress rise in order.

## A drawn touch on every surface (phase 7b)

One set of masks (`--o-leaf`, `--o-medal`, `--o-bracket`, `--o-divider`), all in brass, so the
surfaces share a hand:
- index, juz and bookmark rows: the number sits in a drawn medallion instead of a plain chip;
- section heads: the title runs out into a rule that finishes in a leaf;
- settings: every block opens with a diamond divider, every row title carries a diamond tick;
- empty states: a composed panel with a medallion, a bold line and guidance, ticked at four corners;
- tafsir: the source sits in a cartouche, a rule runs out to the ayah range;
- the offline download bar ends in a diamond, matching the reading progress;
- the bottom nav's active tab is a drawn bracket, still drawing in on each screen change;
- search: the field draws a leaf rule under focus and the result counts carry the diamond rule.
