/* شاشة الدخول — لمبة المكتب. مفيش سيرفر: الدخول محلي على الجهاز. */
(function () {
  'use strict';

  var KEY = 'aswan_gate_v1';
  var gate = document.getElementById('gate');
  if (!gate) return;

  var body = document.body;
  var done = false;
  try { done = sessionStorage.getItem(KEY) === '1'; } catch (e) { /* الوضع الخاص */ }

  function reveal() {
    body.classList.add('gate-passed');
    gate.setAttribute('aria-hidden', 'true');
    Array.prototype.forEach.call(gate.querySelectorAll('button,input'), function (el) {
      el.setAttribute('tabindex', '-1');
    });
    var screen = document.getElementById('screen');
    if (screen) screen.focus({ preventScroll: true });
  }

  if (done) { reveal(); return; }

  /* ---------- غبار طاير ---------- */
  var dust = document.getElementById('dust');
  var seed = 20261210;
  function rnd() { seed = (seed * 1103515245 + 12345) % 2147483648; return seed / 2147483648; }
  var frag = document.createDocumentFragment();
  for (var i = 0; i < 28; i++) {
    var s = document.createElement('i');
    var size = (1.4 + rnd() * 3.4).toFixed(1);
    s.style.width = size + 'px';
    s.style.height = size + 'px';
    s.style.left = (5 + rnd() * 90).toFixed(1) + '%';
    s.style.top = (24 + rnd() * 62).toFixed(1) + '%';
    s.style.setProperty('--dx', ((rnd() * 2 - 1) * 55).toFixed(0) + 'px');
    s.style.setProperty('--dy', (-(90 + rnd() * 160)).toFixed(0) + 'px');
    s.style.animationDuration = (9 + rnd() * 12).toFixed(1) + 's';
    s.style.animationDelay = (-rnd() * 20).toFixed(1) + 's';
    frag.appendChild(s);
  }
  dust.appendChild(frag);

  /* ---------- اللمبة ---------- */
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var lampBtn = document.getElementById('lampBtn');
  function setOn(on) {
    gate.classList.toggle('is-on', on);
    lampBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  function toggle() { setOn(!gate.classList.contains('is-on')); }
  lampBtn.addEventListener('click', function (e) {
    if (e.target && e.target.closest && e.target.closest('.cord__hit')) return;
    toggle();
  });
  setTimeout(function () { setOn(true); }, calm ? 0 : 480);

  /* ---------- حبل اللمبة: شد وسيب ---------- */
  var lampSvg = lampBtn.querySelector('.lamp__svg');
  var cordLine = document.getElementById('cordLine');
  var cordBead = document.getElementById('cordBead');
  var cordHit = document.getElementById('cordHit');

  var AX = 106, AY = 206;        /* نقطة تعليق الحبل (وحدات الـ SVG) */
  var TH0 = 0.15;                /* ميله وهو ساكن */
  var L0 = 50;                   /* طوله وهو ساكن */
  var MAXPULL = 36;              /* أقصى شد */
  var PULL_T = 16;               /* الشد اللي بيقلب اللمبة */
  var BOW = 1.6;                 /* انحناء خفيف يبان إنه حبل */
  var GRAV = 1400, DAMP = 1.9, SPR = 250, SPRD = 8;

  var th = TH0, om = 0, len = L0, lv = 0;
  var dragging = false, latched = false, maxPull = 0;
  var grabY = 0, grabX = 0, grabTh = TH0, grabLen = L0, lastMove = 0;
  var raf = 0, sway = 0, lastFrame = 0, stillAt = 0;

  function paint() {
    var s = Math.sin(th), c = Math.cos(th);
    var x = AX + len * s, y = AY + len * c;
    var bend = BOW * (1 - Math.min(1, (len - L0) / MAXPULL)) + Math.max(-3.4, Math.min(3.4, -om * 6));
    var mx = (AX + x) / 2 + c * bend, my = (AY + y) / 2 - s * bend;
    cordLine.setAttribute('d', 'M' + AX + ' ' + AY + ' Q' + mx.toFixed(2) + ' ' + my.toFixed(2) +
      ' ' + x.toFixed(2) + ' ' + y.toFixed(2));
    cordBead.setAttribute('transform', 'translate(' + x.toFixed(2) + ' ' + y.toFixed(2) + ')');
    var t = Math.max(0, Math.min(1, (len - L0) / MAXPULL));
    cordLine.setAttribute('stroke-width', (2.6 - 0.85 * t).toFixed(2));
  }

  function frame(now) {
    raf = 0;
    if (body.classList.contains('gate-passed')) return;   /* الشاشة اتعدّت — بلاش شغل */
    var dt = lastFrame ? Math.min(0.034, (now - lastFrame) / 1000) : 0.016;
    lastFrame = now;
    if (!dragging) {
      lv += (-SPR * (len - L0) - SPRD * lv) * dt;
      len += lv * dt;
      if (len < L0 - 1.6) { len = L0 - 1.6; if (lv < 0) lv = -lv * 0.45; }
      om += (-(GRAV / Math.max(26, len)) * Math.sin(th - TH0) - DAMP * om) * dt;
      th += om * dt;
      /* الحبل مايعديش العمود — بيخبط فيه ويرجع */
      if (th < 0) { th = 0; if (om < 0) om = -om * 0.34; }
      var still = Math.abs(th - TH0) < 0.014 && Math.abs(om) < 0.07 &&
                  Math.abs(len - L0) < 0.1 && Math.abs(lv) < 0.1;
      if (still) {
        len = L0; lv = 0;
        if (calm) { th = TH0; om = 0; paint(); lastFrame = 0; return; }
        sway += dt;
        th = TH0 + Math.sin(sway * 1.05) * 0.04;
        om = 0;
        if (now - stillAt < 32) { raf = requestAnimationFrame(frame); return; }
        stillAt = now;
      }
    }
    paint();
    raf = requestAnimationFrame(frame);
  }

  function toSvg(cx, cy) {
    var m = lampSvg.getScreenCTM();
    if (!m) return null;
    var p = lampSvg.createSVGPoint();
    p.x = cx; p.y = cy;
    return p.matrixTransform(m.inverse());
  }

  function begin(x, y) {
    var p = toSvg(x, y);
    if (!p) return;
    dragging = true; latched = false; maxPull = 0;
    grabX = p.x; grabY = p.y; grabTh = th; grabLen = len;
    lastMove = 0;
    cordHit.classList.add('is-grab');
    if (!raf) { lastFrame = 0; raf = requestAnimationFrame(frame); }
  }

  function drag(x, y) {
    if (!dragging) return;
    var p = toSvg(x, y);
    if (!p) return;
    var pull = grabLen + (p.y - grabY) - L0;
    if (pull < 0) pull = 0;
    if (pull > MAXPULL) pull = MAXPULL;
    var ang = grabTh + (p.x - grabX) * 0.011;
    if (ang < TH0 - 0.34) ang = TH0 - 0.34;
    if (ang > TH0 + 0.55) ang = TH0 + 0.55;
    var bias = TH0 + 0.26 * (pull / MAXPULL);   /* كل ما تشد أكتر، الحبل يميل برّه */
    if (ang < bias) ang = bias;
    var nl = L0 + pull;
    var now = performance.now();
    if (lastMove) {
      var dt = Math.min(0.06, Math.max(0.008, (now - lastMove) / 1000));
      om = om * 0.45 + ((ang - th) / dt) * 0.55;
      lv = lv * 0.45 + ((nl - len) / dt) * 0.55;
    }
    lastMove = now;
    th = ang; len = nl;
    if (pull > maxPull) maxPull = pull;
    if (!latched && pull >= PULL_T) {
      latched = true;
      toggle();
      if (navigator.vibrate) { try { navigator.vibrate(9); } catch (err) {} }
    }
    paint();
  }

  function release() {
    if (!dragging) return;
    dragging = false;
    cordHit.classList.remove('is-grab');
    if (!latched && maxPull < 2.6) toggle();   /* خبطة خفيفة على الحبل */
    if (om > 6) om = 6; else if (om < -6) om = -6;
    if (calm) { th = TH0; om = 0; len = L0; lv = 0; paint(); return; }
    if (!raf) { lastFrame = 0; raf = requestAnimationFrame(frame); }
  }

  /* ماوس */
  cordHit.addEventListener('pointerdown', function (e) {
    if (e.button || e.pointerType === 'touch') return;
    try { cordHit.setPointerCapture(e.pointerId); } catch (err) {}
    e.preventDefault();
    e.stopPropagation();
    begin(e.clientX, e.clientY);
  });
  cordHit.addEventListener('pointermove', function (e) {
    if (e.pointerType === 'touch' || !dragging) return;
    drag(e.clientX, e.clientY);
  });
  cordHit.addEventListener('pointerup', function (e) {
    if (e.pointerType === 'touch') return;
    release();
  });
  cordHit.addEventListener('pointercancel', function (e) {
    if (e.pointerType === 'touch') return;
    release();
  });

  /* لمس — من غير ما الصفحة تسحب */
  cordHit.addEventListener('touchstart', function (e) {
    var t = e.changedTouches[0] || e.touches[0];
    if (!t) return;
    e.preventDefault();
    e.stopPropagation();
    begin(t.clientX, t.clientY);
  }, { passive: false });
  cordHit.addEventListener('touchmove', function (e) {
    var t = e.changedTouches[0] || e.touches[0];
    if (!t || !dragging) return;
    e.preventDefault();
    drag(t.clientX, t.clientY);
  }, { passive: false });
  cordHit.addEventListener('touchend', function (e) {
    e.preventDefault();
    release();
  }, { passive: false });
  cordHit.addEventListener('touchcancel', function () { release(); }, { passive: false });
  cordHit.addEventListener('click', function (e) { e.preventDefault(); e.stopPropagation(); });

  /* ---------- الدخول ---------- */
  var form = document.getElementById('loginForm');
  var phone = document.getElementById('loginPhone');
  var pass = document.getElementById('loginPass');
  var err = document.getElementById('loginErr');
  var goBtn = form.querySelector('.btn-go');

  function fail(msg) {
    err.textContent = msg;
    err.classList.add('is-on');
  }
  function clearErr() { err.classList.remove('is-on'); }
  phone.addEventListener('input', clearErr);
  pass.addEventListener('input', clearErr);

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var digits = phone.value.replace(/\D/g, '');
    if (digits.length < 8) { fail('اكتب رقم موبايل صح (8 أرقام على الأقل).'); phone.focus(); return; }
    if (pass.value.length < 4) { fail('كلمة السر 4 حروف على الأقل.'); pass.focus(); return; }
    clearErr();
    goBtn.classList.add('is-busy');
    goBtn.querySelector('span').textContent = 'بيدخل…';
    setTimeout(function () { try { sessionStorage.setItem(KEY, '1'); } catch (e2) {} reveal(); }, 620);
  });

  document.getElementById('guestBtn').addEventListener('click', function () {
    try { sessionStorage.setItem(KEY, '1'); } catch (e2) {}
    reveal();
  });

})();
