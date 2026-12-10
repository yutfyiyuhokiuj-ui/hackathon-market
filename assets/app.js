(function () {
  'use strict';

  var KEY = 'aswan_market_v2';
  var MARKET = window.MARKET;
  var PRODUCTS = MARKET.products;
  var CATS = MARKET.cats;
  var SHOPS = MARKET.shops;
  var AREAS = MARKET.areas;
  var screenEl = document.getElementById('screen');
  var toastEl = document.getElementById('toast');
  var dateEl = document.getElementById('dateLabel');

  var state = { filter: 'all', q: '', geoAsked: false,
    origin: { id: 'downtown', lat: 24.0935, lng: 32.8995, label: 'وسط البلد', src: 'area' } };
  var map = null, mapMarkers = {};
  var store = load();

  /* ---------------- storage ---------------- */
  function load() {
    try {
      var raw = localStorage.getItem(KEY);
      var s = raw ? JSON.parse(raw) : {};
      if (!s || typeof s !== 'object') s = {};
      s.prices = s.prices || {};
      s.meta = s.meta || {};
      s.alerts = s.alerts || {};
      s.log = Array.isArray(s.log) ? s.log : [];
      return s;
    } catch (e) {
      return { prices: {}, meta: {}, alerts: {}, log: [] };
    }
  }
  function persist() {
    try { localStorage.setItem(KEY, JSON.stringify(store)); } catch (e) { /* الوضع الخاص */ }
  }

  /* ---------------- helpers ---------------- */
  function byId(id) {
    for (var i = 0; i < PRODUCTS.length; i++) if (PRODUCTS[i].id === id) return PRODUCTS[i];
    return null;
  }
  function catName(id) {
    for (var i = 0; i < CATS.length; i++) if (CATS[i].id === id) return CATS[i].name;
    return '';
  }
  function todayPrice(p) {
    var v = store.prices[p.id];
    return (typeof v === 'number' && isFinite(v)) ? v : p.price;
  }
  function series(p) {
    var s = p.hist.slice(0, MARKET.days - 1);
    s.push(todayPrice(p));
    return s;
  }
  function fmt(n) {
    var v = Math.round(n * 100) / 100;
    return v.toFixed(2).replace(/\.00$/, '');
  }
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  function norm(s) {
    return String(s || '').toLowerCase()
      .replace(/[\u064B-\u0652\u0640]/g, '')
      .replace(/[أإآٱ]/g, 'ا')
      .replace(/ى/g, 'ي').replace(/ة/g, 'ه').replace(/ؤ/g, 'و').replace(/ئ/g, 'ي')
      .trim();
  }
  var DF_DATE = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { weekday: 'long', day: 'numeric', month: 'long' });
  var DF_TIME = new Intl.DateTimeFormat('ar-EG-u-nu-latn', { hour: 'numeric', minute: '2-digit' });
  function sameDay(a, b) {
    return a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();
  }
  function whenLabel(ts) {
    var d = new Date(ts), now = new Date();
    var yest = new Date(now.getTime() - 86400000);
    if (sameDay(d, now)) return 'النهاردة ' + DF_TIME.format(d);
    if (sameDay(d, yest)) return 'أمس ' + DF_TIME.format(d);
    return DF_DATE.format(d) + ' ' + DF_TIME.format(d);
  }

  /* change since yesterday */
  function change(p) {
    var s = series(p);
    var today = s[s.length - 1], yest = s[s.length - 2];
    var diff = Math.round((today - yest) * 100) / 100;
    var pct = yest ? (diff / yest) * 100 : 0;
    return { today: today, yest: yest, diff: diff, pct: pct };
  }
  function chgChip(diff) {
    if (!diff) return '<span class="chg chg--flat">زي أمس</span>';
    var up = diff > 0;
    return '<span class="chg ' + (up ? 'chg--up' : 'chg--down') + '">' +
      (up ? '▲' : '▼') + ' ' + fmt(Math.abs(diff)) + '</span>';
  }
  function pctTag(pct) {
    return '<span dir="ltr">' + Math.abs(pct).toFixed(Math.abs(pct) % 1 === 0 ? 0 : 1) + '%</span>';
  }

  /* ---------------- sellers ---------------- */
  /* أرخص سعر في السوق هو السعر المعروض. البائع اللي حدّث السعر هو اللي بيديه،
     والباقي بائعين بنفس المنطقة بأسعار أعلى شوية. */
  function sellersOf(p) {
    var base = todayPrice(p);
    var meta = store.meta[p.id];
    var cheapest = (meta && meta.by) ? meta.by : p.sellers[0].name;
    var list = [{ name: cheapest, price: base, best: true }];
    p.sellers.slice(1).forEach(function (s) {
      if (norm(s.name) === norm(cheapest)) return;
      list.push({ name: s.name, price: Math.round(base * (1 + s.delta) * 4) / 4 });
    });
    return list;
  }

  /* ---------------- alerts ---------------- */
  function alertFor(id) { return store.alerts[id] || null; }
  function triggeredAlerts() {
    var out = [];
    PRODUCTS.forEach(function (p) {
      var a = alertFor(p.id);
      if (a && todayPrice(p) < a.target) out.push({ p: p, a: a });
    });
    return out;
  }

  /* ---------------- icons ---------------- */
  var ICON_INFO = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/></svg>';
  var ICON_SEARCH = '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.6-3.6"/></svg>';
  var ICON_BACK = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 6l6 6-6 6"/></svg>';
  var ICON_CHECK = '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M20 6L9 17l-5-5"/></svg>';
  var ICON_BELL = '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M18 8a6 6 0 1 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/></svg>';
  var ICON_WA = '<svg width="17" height="17" viewBox="0 0 24 24" fill="currentColor"><path d="M12.04 2C6.6 2 2.2 6.4 2.2 11.84c0 1.9.53 3.68 1.46 5.2L2 22l5.1-1.6a9.9 9.9 0 0 0 4.94 1.3c5.44 0 9.84-4.4 9.84-9.84S17.48 2 12.04 2m0 1.8a8 8 0 0 1 8.03 8.04 8 8 0 0 1-8.03 8.03c-1.6 0-3.1-.46-4.35-1.27l-.4-.24-3.02.95.95-2.95-.26-.42a7.9 7.9 0 0 1-1.24-4.1A8 8 0 0 1 12.04 3.8m-3.1 4c-.2 0-.5.06-.76.33-.26.27-1 .96-1 2.35 0 1.38 1 2.7 1.16 2.9.15.18 2 3.1 4.9 4.2 2.4.9 2.9.75 3.42.7.5-.05 1.65-.68 1.88-1.34.23-.66.23-1.22.16-1.34-.07-.12-.26-.19-.55-.33-.28-.14-1.65-.81-1.9-.9-.26-.1-.45-.14-.64.14-.19.28-.73.9-.9 1.08-.16.19-.33.21-.61.07-.28-.14-1.2-.44-2.28-1.4-.84-.75-1.4-1.67-1.57-1.95-.16-.28-.02-.43.12-.57.13-.13.28-.33.42-.5.14-.16.19-.28.28-.47.09-.19.05-.35-.02-.49-.07-.14-.63-1.52-.86-2.08-.23-.54-.46-.47-.63-.48z"/></svg>';
  var SHOP_ICONS = {
    greens: '<svg viewBox="0 0 24 24"><path d="M20 4c0 9-5 14-13 14H4v-3C4 7 9 4 20 4z"/><path d="M4.5 19.5 14 10"/></svg>',
    grocery: '<svg viewBox="0 0 24 24"><path d="M5 8h14l-1.3 12H6.3z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/></svg>',
    meat: '<svg viewBox="0 0 24 24"><path d="M3.5 17.5 16 5l3 3L6.5 20.5z"/><path d="M14 7l3 3"/></svg>',
    fish: '<svg viewBox="0 0 24 24"><path d="M3 12c3-3.6 6.5-5.5 9.5-5.5S19 8.4 21 12c-2 3.6-5.5 5.5-8.5 5.5S6 15.6 3 12z"/><path d="M21 12l2.4-3v6z"/><circle cx="7.6" cy="11" r=".8"/></svg>',
    pharmacy: '<svg viewBox="0 0 24 24"><path d="M9.5 3.5h5v6h6v5h-6v6h-5v-6h-6v-5h6z"/></svg>',
    bakery: '<svg viewBox="0 0 24 24"><path d="M4 15c0-4 3.5-7 8-7s8 3 8 7c0 2.6-2 4.5-4.6 4.5H8.6C6 19.5 4 17.6 4 15z"/><path d="M9.2 11.6v4.4M13.4 10.8v5.2"/></svg>',
    cafe: '<svg viewBox="0 0 24 24"><path d="M5.5 8h9v5.5a4.5 4.5 0 0 1-9 0z"/><path d="M14.5 9h2.2a2.6 2.6 0 0 1 0 5.2h-2.2"/><path d="M4.5 20h12"/></svg>'
  };
  var ICON_PIN = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 21s7-6.2 7-11a7 7 0 1 0-14 0c0 4.8 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/></svg>';
  var ICON_PHONE = '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6.5 3h3l1.5 4-2 1.5a12 12 0 0 0 6 6L16.5 12l4 1.5v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 6.2 2 2 0 0 1 6 4z"/></svg>';

  /* ---------------- row ---------------- */
  function rowHTML(p, showCat) {
    var c = change(p);
    return '<li><a class="row" href="#/p/' + p.id + '">' +
      '<img class="thumb" src="' + pimg(p) + '" alt="" width="480" height="480" loading="lazy" decoding="async">' +
      '<span class="row__main">' +
        '<span class="row__name">' + esc(p.name) + '</span>' +
        '<span class="row__unit">' + p.unit + (showCat ? ' · ' + catName(p.cat) : '') + '</span>' +
      '</span>' +
      '<span class="row__side">' +
        '<span class="row__price">' + fmt(c.today) + '<span class="row__cur">ج.م</span></span>' +
        chgChip(c.diff) +
      '</span>' +
    '</a></li>';
  }

  function pimg(p) { return 'assets/img/products/' + p.id + '.webp'; }

  /* خط صغير لحركة السعر جوه الكارت */
  function sparkline(p) {
    var s = series(p), c = change(p);
    var min = Math.min.apply(null, s), max = Math.max.apply(null, s);
    if (max === min) max = min + 1;
    var W = 100, H = 26, n = s.length;
    var pts = s.map(function (v, i) {
      var x = i * (W / (n - 1));
      var y = H - 2 - ((v - min) / (max - min)) * (H - 5);
      return x.toFixed(1) + ',' + y.toFixed(1);
    }).join(' ');
    var color = c.diff > 0 ? '#B83224' : (c.diff < 0 ? '#0C7A4E' : '#9AA79F');
    return '<svg class="spark" viewBox="0 0 ' + W + ' ' + H + '" preserveAspectRatio="none" aria-hidden="true">' +
      '<polyline points="' + pts + '" fill="none" stroke="' + color + '" stroke-width="1.7" ' +
      'stroke-linecap="round" stroke-linejoin="round" vector-effect="non-scaling-stroke"/></svg>';
  }

  /* ---------------- card ---------------- */
  function cardHTML(p) {
    var c = change(p);
    return '<li><a class="pcard" href="#/p/' + p.id + '">' +
      '<span class="pcard__ph"><img src="' + pimg(p) + '" alt="' + esc(p.name) + '" ' +
        'width="480" height="480" loading="lazy" decoding="async"></span>' +
      '<span class="pcard__body">' +
        '<span class="pcard__name">' + esc(p.name) + '</span>' +
        '<span class="pcard__row">' +
          '<span class="pcard__price">' + fmt(c.today) + '<span class="pcard__cur">ج.م</span></span>' +
          chgChip(c.diff) +
        '</span>' +
        sparkline(p) +
      '</span></a></li>';
  }

  /* ---------------- home ---------------- */
  function renderHome() {
    var list = PRODUCTS.filter(function (p) { return state.filter === 'all' || p.cat === state.filter; });

    var CAT_IMG = { veg: 'tomato', fruit: 'mango', meat: 'beef', fish: 'bolti' };
    var chips = '<div class="chips" role="group" aria-label="تصفية بالتصنيف">' +
      '<button class="chip" data-cat="all" aria-pressed="' + (state.filter === 'all') + '">الكل</button>' +
      CATS.map(function (c) {
        var im = CAT_IMG[c.id];
        return '<button class="chip" data-cat="' + c.id + '" aria-pressed="' + (state.filter === c.id) + '">' +
          (im ? '<span class="chip__dot"><img src="' + pimg({ id: im }) + '" alt="" width="60" height="60" loading="lazy" decoding="async"></span>' : '') +
          c.name + '</button>';
      }).join('') + '</div>';

    var groups = '';
    CATS.forEach(function (c) {
      var items = list.filter(function (p) { return p.cat === c.id; });
      if (!items.length) return;
      groups += '<section class="group">' +
        '<div class="group__head"><h2 class="group__title">' + c.name + '</h2>' +
        '<span class="group__count">' + items.length + ' أصناف</span></div>' +
        '<ul class="pgrid">' + items.map(cardHTML).join('') + '</ul>' +
        '</section>';
    });

    var lastTs = 0;
    for (var k in store.meta) if (store.meta[k] && store.meta[k].ts > lastTs) lastTs = store.meta[k].ts;
    var updated = lastTs ? whenLabel(lastTs) : 'النهاردة 6:30 ص';

    var fired = triggeredAlerts();
    var banner = fired.length ? '<a class="banner" href="#/p/' + fired[0].p.id + '">' + ICON_BELL +
      '<span><b>' + esc(fired[0].p.name) + '</b> بقى ' + fmt(todayPrice(fired[0].p)) +
      ' ج.م — أقل من ' + fmt(fired[0].a.target) + ' اللي طلبته</span></a>' : '';

    var cheap = PRODUCTS.slice().sort(function (a, b) { return todayPrice(a) - todayPrice(b); })[0];
    var riser = PRODUCTS.map(function (p) { return { p: p, d: change(p).diff }; })
      .filter(function (x) { return x.d > 0; })
      .sort(function (a, b) { return b.d - a.d; })[0];

    var hero = '<section class="hero">' +
      '<img class="hero__bg" src="assets/img/shops/n1.webp" alt="" aria-hidden="true" width="720" height="480" decoding="async">' +
      '<span class="hero__veil" aria-hidden="true"></span>' +
      '<p class="hero__kicker"><span class="hero__dot"></span>أسعار السوق · ' + DF_DATE.format(new Date()) + '</p>' +
      '<h1 class="hero__title">أسعار <span>سوق أسوان</span> النهاردة</h1>' +
      '<div class="hero__stats">' +
        '<div class="hstat"><span class="hstat__k">أرخص حاجة</span>' +
          '<span class="hstat__v">' + esc(cheap.name) + ' <b>' + fmt(todayPrice(cheap)) + '</b> <i>ج.م</i></span></div>' +
        '<div class="hstat"><span class="hstat__k">أكتر حاجة زادت</span>' +
          (riser
            ? '<span class="hstat__v">' + esc(riser.p.name) + ' <b>+' + fmt(riser.d) + '</b> <i>ج.م</i></span>'
            : '<span class="hstat__v">كل الأسعار زي أمس</span>') + '</div>' +
      '</div>' +
      '<p class="hero__time">آخر تحديث ' + updated + '</p>' +
    '</section>';

    screenEl.innerHTML = banner + hero +
      '<button class="searchbtn" data-go="search">' + ICON_SEARCH + '<span>دوّر على صنف… طماطم، فراخ، سمك</span></button>' +
      chips +
      '<div class="how"><span class="how__ico">' + ICON_INFO + '</span>' +
        '<p>الأسعار دي من باعة سوق أسوان، وبتتحدّث كل يوم الصبح. شفت سعر مختلف؟ اضغط على الصنف وحدّثه في ثانية.</p>' +
      '</div>' +
      '<div class="meta"><span>' + list.length + ' صنف</span>' +
        '<span><span class="dot"></span>آخر تحديث: ' + updated + '</span></div>' +
      groups +
      '<a class="cta" href="#/sell" style="margin-top:20px">أنا بائع — أحدّث سعر</a>' +
      '<button class="cta cta--ghost" id="share" style="margin-top:10px;margin-bottom:10px">' + ICON_WA + 'شارك أسعار النهاردة</button>';

    Array.prototype.forEach.call(screenEl.querySelectorAll('.chip'), function (b) {
      b.addEventListener('click', function () {
        state.filter = b.getAttribute('data-cat');
        renderHome();
      });
    });
    screenEl.querySelector('[data-go="search"]').addEventListener('click', function () {
      location.hash = '#/search';
    });
    document.getElementById('share').addEventListener('click', doShare);
  }

  /* ---------------- share ---------------- */
  function shareText() {
    var lines = ['*أسعار سوق أسوان — ' + DF_DATE.format(new Date()) + '*'];
    PRODUCTS.slice(0, 10).forEach(function (p) {
      lines.push('• ' + p.name + ': ' + fmt(todayPrice(p)) + ' ج.م');
    });
    if (PRODUCTS.length > 10) lines.push('و' + (PRODUCTS.length - 10) + ' أصناف تانية');
    lines.push('كل الأسعار بالكيلو — سوق أسوان');
    return lines.join('\n');
  }
  function doShare() {
    var text = shareText();
    if (navigator.share) {
      navigator.share({ title: 'أسعار سوق أسوان', text: text }).catch(function () {});
      return;
    }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank', 'noopener');
  }

  /* ---------------- search ---------------- */
  function renderSearch() {
    screenEl.innerHTML =
      '<div class="searchwrap"><div class="searchfield">' + ICON_SEARCH +
        '<input class="input" id="q" type="search" inputmode="search" autocomplete="off" ' +
        'placeholder="اكتب اسم الصنف…" aria-label="ابحث عن صنف" value="' + esc(state.q) + '">' +
      '</div></div>' +
      '<div id="results"></div>';

    var input = document.getElementById('q');
    input.addEventListener('input', function () {
      state.q = input.value;
      renderResults(state.q);
    });
    renderResults(state.q);
    input.focus();
  }

  function renderResults(q) {
    var box = document.getElementById('results');
    if (!box) return;
    var nq = norm(q);
    var hits = PRODUCTS.filter(function (p) {
      if (!nq) return true;
      return norm(p.name).indexOf(nq) > -1 || norm(catName(p.cat)).indexOf(nq) > -1;
    });

    if (!hits.length) {
      box.innerHTML = '<div class="empty"><strong>مفيش صنف بالاسم ده</strong>' +
        'جرّب: طماطم، فراخ، مانجو، سمك بلطي</div>';
      return;
    }
    box.innerHTML = '<div class="meta"><span>' + hits.length + ' نتيجة</span><span>' +
      (nq ? 'بحث: ' + esc(q.trim()) : 'كل الأصناف') + '</span></div>' +
      '<section class="group"><ul class="list">' +
      hits.map(function (p) { return rowHTML(p, true); }).join('') + '</ul></section>';

    if (hits.length < 4) {
      var others = PRODUCTS.filter(function (p) { return hits.indexOf(p) === -1; }).slice(0, 5);
      if (others.length) {
        box.innerHTML += '<div class="suggest"><p class="suggest__t">أصناف تانية</p>' +
          '<div class="chips">' + others.map(function (p) {
            return '<button class="chip" data-name="' + esc(p.name) + '">' + esc(p.name) + '</button>';
          }).join('') + '</div></div>';
        Array.prototype.forEach.call(box.querySelectorAll('[data-name]'), function (b) {
          b.addEventListener('click', function () {
            var name = b.getAttribute('data-name');
            var input = document.getElementById('q');
            input.value = name;
            state.q = name;
            renderResults(name);
          });
        });
      }
    }
  }

  /* ---------------- product ---------------- */
  function chartSVG(values) {
    var W = 320, H = 128, padX = 10, padT = 12, padB = 12;
    var min = Math.min.apply(null, values), max = Math.max.apply(null, values);
    if (max === min) { max = min + 1; }
    var span = max - min;
    var n = values.length;
    function x(i) { return padX + i * (W - 2 * padX) / (n - 1); }
    function y(v) { return H - padB - ((v - min) / span) * (H - padT - padB); }
    var pts = values.map(function (v, i) { return x(i).toFixed(1) + ',' + y(v).toFixed(1); });
    var line = pts.join(' ');
    var area = padX + ',' + (H - padB) + ' ' + line + ' ' + (W - padX) + ',' + (H - padB);
    var lastX = x(n - 1), lastY = y(values[n - 1]);

    var grid = '';
    [0.5, 1].forEach(function (f) {
      var gy = (H - padB - f * (H - padT - padB)).toFixed(1);
      grid += '<line x1="' + padX + '" y1="' + gy + '" x2="' + (W - padX) + '" y2="' + gy +
        '" stroke="#E9E0D1" stroke-width="1" stroke-dasharray="3 6"/>';
    });

    return '<svg class="chart" viewBox="0 0 ' + W + ' ' + H + '" role="img" ' +
      'aria-label="سعر آخر ١٤ يوم">' +
      '<defs><linearGradient id="chartGrad" x1="0" y1="0" x2="0" y2="1">' +
        '<stop offset="0%" stop-color="#0F7A5D" stop-opacity=".22"/>' +
        '<stop offset="100%" stop-color="#0F7A5D" stop-opacity="0"/>' +
      '</linearGradient></defs>' +
      grid +
      '<line x1="' + padX + '" y1="' + (H - padB) + '" x2="' + (W - padX) + '" y2="' + (H - padB) + '" stroke="#E9E0D1" stroke-width="1"/>' +
      '<polygon points="' + area + '" fill="url(#chartGrad)"/>' +
      '<polyline points="' + line + '" fill="none" stroke="#0F7A5D" stroke-width="2.6" ' +
        'stroke-linecap="round" stroke-linejoin="round"/>' +
      '<circle cx="' + lastX.toFixed(1) + '" cy="' + lastY.toFixed(1) + '" r="9" fill="#0F7A5D" opacity=".14"/>' +
      '<circle cx="' + lastX.toFixed(1) + '" cy="' + lastY.toFixed(1) + '" r="4" fill="#fff" stroke="#0F7A5D" stroke-width="2.6"/>' +
      '</svg>';
  }

  function renderProduct(id) {
    var p = byId(id);
    if (!p) { location.hash = '#/'; return; }
    var s = series(p);
    var c = change(p);
    var min = Math.min.apply(null, s), max = Math.max.apply(null, s);
    var avg = s.reduce(function (a, b) { return a + b; }, 0) / s.length;
    var diffText = !c.diff
      ? 'السعر زي أمس بالظبط'
      : (c.diff > 0 ? 'زاد ' : 'نزل ') + 'عن أمس بنسبة ' + pctTag(c.pct);

    var mine = store.log.filter(function (e) { return e.id === p.id; }).slice(0, 4);
    var history = mine.map(function (e) {
      return { who: e.by || 'تحديث من بائع', when: whenLabel(e.ts), val: e.price };
    });
    if (!mine.length) history.push({ who: 'سوق أسوان', when: 'النهاردة 6:30 ص', val: p.price });
    history.push({ who: 'سوق أسوان', when: 'أمس 7:10 ص', val: p.hist[MARKET.days - 2] });

    var sellers = sellersOf(p);
    var sellerRows = sellers.map(function (sl, i) {
      return '<li><span class="seller' + (i === 0 ? ' seller--best' : '') + '">' +
        '<span class="seller__rank">' + (i + 1) + '</span>' + esc(sl.name) +
        (i === 0 ? '<span class="tag">أرخص</span>' : '') + '</span>' +
        '<span class="val">' + fmt(sl.price) + ' ج.م</span></li>';
    }).join('');

    var a = alertFor(p.id);
    var alertHTML;
    if (a) {
      var hit = todayPrice(p) < a.target;
      alertHTML = '<div class="card' + (hit ? ' card--hit' : '') + '">' +
        '<div class="card__head"><span class="card__title">تنبيه السعر</span>' +
        (hit ? '<span class="card__hint card__hint--on">السعر نزل تحت اللي طلبته</span>' : '') + '</div>' +
        '<p class="alertline">' + ICON_BELL + ' هقولك أول ما سعر <b>' + esc(p.name) +
        '</b> ينزل تحت <b>' + fmt(a.target) + ' ج.م</b></p>' +
        '<button class="btn-mini btn-mini--ghost" data-clear-alert>إلغاء التنبيه</button></div>';
    } else {
      alertHTML = '<div class="card">' +
        '<div class="card__head"><span class="card__title">نبّهني لو السعر نزل</span></div>' +
        '<p class="hint" style="margin-top:0">اكتب السعر اللي مستني توصل له، وهيظهرلك تنبيه هنا أول ما ينزل تحته.</p>' +
        '<div class="alertform"><input class="input" id="alertPrice" type="number" inputmode="decimal" min="0" step="0.25" placeholder="مثال: 11">' +
        '<button class="btn-mini" id="alertSave">نبّهني</button></div></div>';
    }

    screenEl.innerHTML =
      '<a class="back" href="#/">' + ICON_BACK + 'رجوع للأسعار</a>' +
      '<div class="pdp">' +
        '<div class="pdp__media">' +
          '<div class="phero">' +
            '<img src="' + pimg(p) + '" alt="' + esc(p.name) + '" width="480" height="480" decoding="async">' +
            '<span class="phero__grad" aria-hidden="true"></span>' +
            '<span class="pill">' + catName(p.cat) + '</span>' +
            '<span class="phero__price"><span class="phero__num">' + fmt(c.today) + '</span>' +
              '<span class="phero__unit">ج.م / ' + p.unit + '</span></span>' +
          '</div>' +
          '<div class="phead">' +
            '<h1>' + esc(p.name) + '</h1>' +
            '<div class="chgline">' + chgChip(c.diff) + '<span>' + diffText + '</span></div>' +
          '</div>' +
        '</div>' +
        '<div class="pdp__info">' +
          '<div class="card" style="margin-top:0">' +
            '<div class="card__head"><span class="card__title">السعر آخر ١٤ يوم</span>' +
            '<span class="card__hint">بالجنيه للكيلو</span></div>' +
            chartSVG(s) +
            '<div class="chart__axis"><span>من ١٣ يوم</span><span>النهاردة</span></div>' +
          '</div>' +
          '<div class="stats">' +
            '<div class="stat"><span class="stat__k">أقل سعر</span><span class="stat__v">' + fmt(min) + '</span></div>' +
            '<div class="stat"><span class="stat__k">أعلى سعر</span><span class="stat__v">' + fmt(max) + '</span></div>' +
            '<div class="stat"><span class="stat__k">المتوسط</span><span class="stat__v">' + fmt(avg) + '</span></div>' +
          '</div>' +
          '<div class="card">' +
            '<div class="card__head"><span class="card__title">أسعار الباعة النهاردة</span>' +
            '<span class="card__hint">' + sellers.length + ' بائع</span></div>' +
            '<ul class="updates sellers">' + sellerRows + '</ul>' +
          '</div>' +
          alertHTML +
          '<div class="card">' +
            '<div class="card__head"><span class="card__title">آخر التحديثات</span></div>' +
            '<ul class="updates">' + history.map(function (h) {
              return '<li><span><span class="who">' + esc(h.who) + '</span>' +
                '<span class="when">' + esc(h.when) + '</span></span>' +
                '<span class="val">' + fmt(h.val) + ' ج.م</span></li>';
            }).join('') + '</ul>' +
          '</div>' +
          '<a class="cta" href="#/sell/' + p.id + '">حدّث السعر</a>' +
        '</div>' +
      '</div>';

    var saveAlert = document.getElementById('alertSave');
    if (saveAlert) {
      saveAlert.addEventListener('click', function () {
        var v = parseFloat(document.getElementById('alertPrice').value);
        if (!v || v <= 0) { toast('اكتب سعر للتنبيه'); return; }
        store.alerts[p.id] = { target: Math.round(v * 100) / 100, ts: Date.now() };
        persist();
        toast('هنبّهك لو ' + p.name + ' نزل تحت ' + fmt(v) + ' ج.م');
        renderProduct(p.id);
      });
    }
    var clearBtn = screenEl.querySelector('[data-clear-alert]');
    if (clearBtn) {
      clearBtn.addEventListener('click', function () {
        delete store.alerts[p.id];
        persist();
        toast('اتلغى التنبيه');
        renderProduct(p.id);
      });
    }
  }

  /* ---------------- sell ---------------- */
  function renderSell(preselect) {
    var opts = CATS.map(function (c) {
      return '<optgroup label="' + c.name + '">' +
        PRODUCTS.filter(function (p) { return p.cat === c.id; }).map(function (p) {
          return '<option value="' + p.id + '"' + (p.id === preselect ? ' selected' : '') + '>' +
            p.name + ' — ' + fmt(todayPrice(p)) + ' ج.م</option>';
        }).join('') + '</optgroup>';
    }).join('');

    screenEl.innerHTML =
      '<div class="sellwrap">' +
      '<h1 class="form-title">حدّث سعر</h1>' +
      '<p class="form-sub">اكتب سعر النهاردة وهيوصل لكل الناس اللي بتشوف السوق.</p>' +
      '<div class="card" style="margin-top:16px">' +
        '<div class="field" style="margin-top:0"><label for="sel">الصنف</label>' +
          '<select class="input" id="sel">' + opts + '</select></div>' +
        '<div class="field"><label for="price">السعر النهاردة (ج.م / كيلو)</label>' +
          '<div class="money"><input class="input" id="price" type="number" inputmode="decimal" step="0.25" min="0" placeholder="0.00">' +
          '<span class="money__suffix">ج.م / كيلو</span></div>' +
          '<div class="quick" id="quick"></div>' +
          '<p class="err" id="err"></p></div>' +
        '<div class="field"><label for="shop">اسم المحل (اختياري)</label>' +
          '<input class="input" id="shop" type="text" autocomplete="off" placeholder="مثال: محل الأمانة — سوق الخضار"></div>' +
      '</div>' +
      '<button class="cta" id="save">' + ICON_CHECK + 'حفظ السعر</button>' +
      '<p class="hint">التحديث بيظهر فورًا على السوق. نسخة الهاكاثون دي بتحفظ على الجهاز نفسه من غير سيرفر.</p>' +
      '</div>';

    var sel = document.getElementById('sel');
    var price = document.getElementById('price');
    var shop = document.getElementById('shop');
    var err = document.getElementById('err');
    var quick = document.getElementById('quick');

    if (!preselect) sel.value = PRODUCTS[0].id;

    function fillQuick() {
      var p = byId(sel.value);
      var cur = todayPrice(p);
      var options = [cur, Math.round((cur + 1) * 4) / 4, Math.round(Math.max(0.25, cur - 1) * 4) / 4];
      quick.innerHTML = options.map(function (v, i) {
        return '<button type="button" data-v="' + v + '">' +
          (i === 0 ? 'السعر الحالي ' : '') + fmt(v) + '</button>';
      }).join('');
      Array.prototype.forEach.call(quick.querySelectorAll('button'), function (b) {
        b.addEventListener('click', function () {
          price.value = b.getAttribute('data-v');
          err.classList.remove('is-on');
        });
      });
    }
    fillQuick();
    sel.addEventListener('change', function () {
      fillQuick();
      price.value = '';
      err.classList.remove('is-on');
    });

    function save() {
      var p = byId(sel.value);
      var v = parseFloat(price.value);
      if (!price.value || isNaN(v)) { err.textContent = 'اكتب السعر الأول.'; err.classList.add('is-on'); price.focus(); return; }
      if (v <= 0) { err.textContent = 'السعر لازم يكون أكبر من صفر.'; err.classList.add('is-on'); price.focus(); return; }
      if (v > 5000) { err.textContent = 'الرقم عالي أوي للكيلو — راجع السعر.'; err.classList.add('is-on'); price.focus(); return; }

      v = Math.round(v * 100) / 100;
      var by = shop.value.trim().slice(0, 40);
      store.prices[p.id] = v;
      store.meta[p.id] = { ts: Date.now(), by: by };
      store.log.unshift({ id: p.id, price: v, ts: Date.now(), by: by });
      store.log = store.log.slice(0, 60);
      persist();

      toast('تم تحديث سعر ' + p.name + ' لـ ' + fmt(v) + ' ج.م');
      location.hash = '#/';
    }
    document.getElementById('save').addEventListener('click', save);
    price.addEventListener('keydown', function (e) { if (e.key === 'Enter') save(); });
  }

  /* ---------------- nearby shops ---------------- */
  function km(a, b) {
    var R = 6371;
    var dLat = (b.lat - a.lat) * Math.PI / 180;
    var dLng = (b.lng - a.lng) * Math.PI / 180;
    var la1 = a.lat * Math.PI / 180, la2 = b.lat * Math.PI / 180;
    var h = Math.sin(dLat / 2) * Math.sin(dLat / 2) +
      Math.cos(la1) * Math.cos(la2) * Math.sin(dLng / 2) * Math.sin(dLng / 2);
    return 2 * R * Math.asin(Math.sqrt(h));
  }
  function distLabel(d) {
    if (d < 1) return (Math.round(d * 100) * 10) + ' م';
    return d.toFixed(1) + ' كم';
  }
  function toMin(t) { var a = t.split(':'); return (+a[0]) * 60 + (+a[1]); }
  function hourLabel(t) {
    var a = t.split(':'), h = +a[0], m = a[1];
    if (h === 0 && m === '00') return '12 م';
    var suffix = h < 12 ? 'ص' : 'م';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + (m === '00' ? '' : ':' + m) + ' ' + suffix;
  }
  function is24(s) { return !!s.open && s.open === s.close; }
  function hoursFor(s, now) {
    if (now.getDay() === 5 && s.fri) {
      return s.fri.closed ? { closed: true } : { open: s.fri.open, close: s.fri.close };
    }
    return (s.open && s.close) ? { open: s.open, close: s.close } : null;
  }
  function openState(s, now) {
    if (is24(s)) return { open: true, text: 'مفتوح 24 ساعة' };
    var h = hoursFor(s, now);
    if (!h) return { open: null, text: 'المواعيد مش متسجلة على جوجل' };
    if (h.closed) return { open: false, text: 'مقفول الجمعة' };
    var m = now.getHours() * 60 + now.getMinutes();
    var o = toMin(h.open), c = toMin(h.close);
    var open = c > o ? (m >= o && m < c) : (m >= o || m < c);
    return {
      open: open,
      text: open ? 'شغال لحد ' + hourLabel(h.close) : 'هيفتح ' + hourLabel(h.open)
    };
  }

  function renderNearby() {
    var origin = state.origin;
    var now = new Date();
    var list = SHOPS.map(function (s) {
      return { s: s, st: openState(s, now), d: km(origin, s) };
    }).sort(function (a, b) { return a.d - b.d; });

    var areaChips = '<div class="chips" role="group" aria-label="اختار منطقتك">' +
      '<button class="chip" data-gps="1" aria-pressed="' + (origin.src === 'gps') + '">' +
        '<span class="chip__ico">' + ICON_PIN + '</span>موقعي</button>' +
      AREAS.map(function (a) {
        return '<button class="chip" data-area="' + a.id + '" aria-pressed="' + (origin.id === a.id) + '">' + a.name + '</button>';
      }).join('') + '</div>';

    var cards = list.map(function (it) {
      var s = it.s, st = it.st;
      var addr = [s.address, s.area].filter(Boolean).join('، ');
      var hoursText = is24(s) ? 'شغال 24 ساعة' :
        ((s.open && s.close) ? 'من ' + hourLabel(s.open) + ' لـ ' + hourLabel(s.close) : 'المواعيد مش متسجلة على جوجل');
      return '<article class="shop">' +
        '<div class="shop__cover">' +
          '<img src="assets/img/shops/' + (s.img || s.id) + '.webp" alt="" ' +
            'width="720" height="480" loading="lazy" decoding="async">' +
          (st.open === null ? '' :
            '<span class="state ' + (st.open ? 'state--open' : 'state--closed') + '">' +
              (st.open ? 'مفتوح دلوقتي' : 'مقفول') + '</span>') +
          '<span class="shop__dist">' + ICON_PIN + distLabel(it.d) + '</span>' +
        '</div>' +
        '<div class="shop__body">' +
          '<h2 class="shop__name">' + esc(s.name) + '</h2>' +
          '<p class="shop__kind">' + esc(s.kind) + '</p>' +
          (addr ? '<p class="shop__addr">' + ICON_PIN + '<span>' + esc(addr) + '</span></p>' : '') +
          '<p class="shop__hours">' + hoursText + '</p>' +
          '<div class="shop__actions">' +
            (s.phone ? '<a class="btn-mini" href="tel:' + s.phone.replace(/\s/g, '') + '">' + ICON_PHONE + 'اتصال</a>' : '') +
            '<button class="btn-mini btn-mini--ghost" data-map="' + s.id + '">' + ICON_PIN + 'على الخريطة</button>' +
          '</div>' +
        '</div>' +
      '</article>';
    }).join('');

    screenEl.innerHTML =
      '<h1 class="form-title">أقرب محلات ليك</h1>' +
      '<p class="form-sub">المسافات من ' + esc(origin.label) +
        ' · المواعيد حسب الساعة دلوقتي (' + DF_TIME.format(now) + ')</p>' +
      areaChips +
      '<div class="card mapcard"><div id="map"><div class="mapfallback">بنحمّل الخريطة…</div></div></div>' +
      '<div class="meta"><span>' + list.length + ' محلات</span><span>الأقرب الأول</span></div>' +
      '<div id="shopList" class="shops" style="margin-top:12px">' + cards + '</div>' +
      '<p class="hint" style="text-align:center;margin-top:16px">المحلات والأرقام والمواعيد من جوجل مابس · المواعيد ممكن تتغير · الصور للتوضيح</p>';

    Array.prototype.forEach.call(screenEl.querySelectorAll('[data-area]'), function (b) {
      b.addEventListener('click', function () {
        var a = AREAS.filter(function (x) { return x.id === b.getAttribute('data-area'); })[0];
        if (!a) return;
        state.origin = { id: a.id, lat: a.lat, lng: a.lng, label: a.name, src: 'area' };
        renderNearby();
      });
    });
    screenEl.querySelector('[data-gps]').addEventListener('click', askLocation);

    Array.prototype.forEach.call(screenEl.querySelectorAll('[data-map]'), function (b) {
      b.addEventListener('click', function () {
        var id = b.getAttribute('data-map');
        var it = list.filter(function (x) { return x.s.id === id; })[0];
        if (!it || !map) return;
        map.setView([it.s.lat, it.s.lng], 15, { animate: true });
        if (mapMarkers[id]) mapMarkers[id].openPopup();
        document.getElementById('map').scrollIntoView({ behavior: 'smooth', block: 'center' });
      });
    });

    initMap(origin, list);

    if (origin.src !== 'gps' && !state.geoAsked) {
      state.geoAsked = true;
      askLocation();
    }
  }

  function askLocation() {
    if (!navigator.geolocation) { toast('المتصفح مش بيدعم تحديد الموقع'); return; }
    navigator.geolocation.getCurrentPosition(function (pos) {
      state.origin = { lat: pos.coords.latitude, lng: pos.coords.longitude, label: 'موقعك', src: 'gps' };
      if (location.hash.indexOf('shops') > -1) renderNearby();
    }, function () {
      toast('مفيش إذن للموقع — اختار منطقتك من فوق');
    }, { enableHighAccuracy: false, timeout: 8000, maximumAge: 60000 });
  }

  function initMap(origin, list) {
    var el = document.getElementById('map');
    if (!el) return;
    if (map) { try { map.remove(); } catch (e) {} map = null; }
    mapMarkers = {};

    loadLeaflet(function () {
      if (!window.L || !document.getElementById('map')) return;
      try {
        map = window.L.map('map', { scrollWheelZoom: false }).setView(MARKET.center, 13);
        map.attributionControl.setPrefix('');
        window.L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19,
          attribution: '© مساهمو OpenStreetMap'
        }).addTo(map);

        var pts = [[origin.lat, origin.lng]];
        window.L.circleMarker([origin.lat, origin.lng], {
          radius: 7, color: '#FFFFFF', weight: 3, fillColor: '#2F6F8F', fillOpacity: 1
        }).addTo(map).bindPopup('انت هنا تقريبًا');

        var placed = [];
        list.forEach(function (it) {
          var s = it.s;
          var lat = s.lat, lng = s.lng;
          // دفع بسيط للمحلات القريبة جدًا عشان الدبابيس متتراكبش
          var crowded = placed.some(function (p) { return km({ lat: lat, lng: lng }, p) < 0.45; });
          if (crowded) { lat += 0.0011; lng += 0.0011; }
          placed.push({ lat: s.lat, lng: s.lng });
          var m = window.L.circleMarker([lat, lng], {
            radius: 6, color: '#FFFFFF', weight: 2,
            fillColor: it.st.open ? '#0E7C6B' : '#9AA6A0', fillOpacity: 1
          }).addTo(map);
          m.bindPopup('<b>' + esc(s.name) + '</b><br>' +
            esc(it.st.text) + ' · ' + distLabel(it.d) +
            '<br>' + esc(s.address));
          mapMarkers[s.id] = m;
          pts.push([lat, lng]);
        });
        map.fitBounds(pts, { padding: [26, 26], maxZoom: 15 });
      } catch (e) {
        mapFallback('الخريطة مش محمّلة — العناوين موجودة تحت.');
      }
    }, function () {
      mapFallback('الخريطة مش محمّلة (مفيش نت) — العناوين موجودة تحت.');
    });
  }

  function mapFallback(msg) {
    var el = document.getElementById('map');
    if (el) el.innerHTML = '<div class="mapfallback">' + esc(msg) + '</div>';
  }

  function loadLeaflet(ok, fail) {
    if (window.L) { ok(); return; }
    var css = document.createElement('link');
    css.rel = 'stylesheet';
    css.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
    document.head.appendChild(css);
    var sc = document.createElement('script');
    sc.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
    sc.async = true;
    sc.onload = ok;
    sc.onerror = fail;
    document.head.appendChild(sc);
  }

  /* ---------------- toast ---------------- */
  var toastTimer = null;
  function toast(msg) {
    toastEl.innerHTML = ICON_CHECK + '<span>' + esc(msg) + '</span>';
    toastEl.classList.add('is-on');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.classList.remove('is-on'); }, 2600);
  }

  /* ---------------- router ---------------- */
  function setNav(name) {
    Array.prototype.forEach.call(document.querySelectorAll('[data-nav]'), function (a) {
      if (a.getAttribute('data-nav') === name) a.setAttribute('aria-current', 'page');
      else a.removeAttribute('aria-current');
    });
  }

  function route() {
    var h = location.hash.replace(/^#\/?/, '');
    var parts = h.split('/').filter(Boolean);
    window.scrollTo(0, 0);

    if (parts[0] === 'p' && parts[1]) { setNav('home'); renderProduct(parts[1]); return; }
    if (parts[0] === 'search') { setNav('search'); renderSearch(); return; }
    if (parts[0] === 'sell') { setNav('sell'); renderSell(parts[1]); return; }
    if (parts[0] === 'shops') { setNav('shops'); renderNearby(); return; }
    setNav('home'); renderHome();
  }

  dateEl.textContent = DF_DATE.format(new Date());
  window.addEventListener('hashchange', route);
  route();
})();
