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
  var lampBtn = document.getElementById('lampBtn');
  function setOn(on) {
    gate.classList.toggle('is-on', on);
    lampBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
  }
  lampBtn.addEventListener('click', function () {
    setOn(!gate.classList.contains('is-on'));
  });
  var calm = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  setTimeout(function () { setOn(true); }, calm ? 0 : 480);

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
