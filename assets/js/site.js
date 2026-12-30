/* Halo Sync site: small, dependency-free. */
(function () {
  'use strict';

  // ---- settings you can change ----------------------------------------------------------
  var CONFIG = {
    price: 1499,
    // Razorpay Payment Page link, e.g. "https://rzp.io/l/halosync". Empty = "orders open soon".
    buyUrl: 'https://rzp.io/rzp/halosync',
    maxQty: 5
  };

  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var reduced = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;

  // ---- nav background after scrolling ---------------------------------------------------
  var nav = $('#nav');
  var onScroll = function () { if (nav) nav.classList.toggle('solid', window.scrollY > 40); };
  window.addEventListener('scroll', onScroll, { passive: true });
  onScroll();

  // ---- reveal on scroll ------------------------------------------------------------------
  if ('IntersectionObserver' in window) {
    var io = new IntersectionObserver(function (es) {
      es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
    }, { threshold: 0.15 });
    $$('.rv').forEach(function (el) { io.observe(el); });

    // videos play only while visible (saves data and battery)
    var vio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        var v = e.target;
        if (e.isIntersecting && !reduced) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); }
        else v.pause();
      });
    }, { threshold: 0.35 });
    $$('video[data-autoplay]').forEach(function (v) { vio.observe(v); });
  } else {
    $$('.rv').forEach(function (el) { el.classList.add('in'); });
  }
  if (reduced) $$('video[autoplay]').forEach(function (v) { v.removeAttribute('autoplay'); v.pause(); v.controls = true; });

  // ---- quantity + buy ---------------------------------------------------------------------
  var qty = 1;
  var qv = $('#qv'), total = $('#total'), buy = $('#buyBtn'), soon = $('#soon');
  var fmt = function (n) { return '₹' + n.toLocaleString('en-IN'); };
  var render = function () {
    if (qv) qv.textContent = qty;
    if (total) total.textContent = 'Total ' + fmt(qty * CONFIG.price);
  };
  if ($('#qm')) $('#qm').addEventListener('click', function () { qty = Math.max(1, qty - 1); render(); });
  if ($('#qp')) $('#qp').addEventListener('click', function () { qty = Math.min(CONFIG.maxQty, qty + 1); render(); });
  if (buy) buy.addEventListener('click', function (e) {
    if (!CONFIG.buyUrl) { e.preventDefault(); if (soon) soon.style.display = 'block'; return; }
    e.preventDefault();
    window.location.href = CONFIG.buyUrl;   // address (and quantity, if offered) on the Razorpay page
  });
  render();

  // back from the Razorpay Payment Page. Razorpay adds razorpay_payment_id (and friends) to the
  // redirect URL; ?paid=1 is what the page setting asks for. Either one shows the thank-you box,
  // then the address bar is cleaned back to halosync.in/#buy (refresh won't show it again).
  var q = location.search;
  if ((/[?&]paid=1\b/.test(q) || /[?&]razorpay_payment_id=/.test(q)) && $('#paid')) {
    $('#paid').hidden = false;
    if (window.history && history.replaceState) history.replaceState(null, '', '/#buy');
    var bs = $('#buy');
    if (bs) setTimeout(function () { bs.scrollIntoView({ behavior: reduced ? 'auto' : 'smooth' }); }, 300);
  }

  // logo on the home page: scroll to the top and keep the address as plain halosync.in/
  var home = $('#homeLink');
  if (home && (location.pathname === '/' || /index\.html$/.test(location.pathname))) {
    home.addEventListener('click', function (e) {
      e.preventDefault();
      window.scrollTo({ top: 0, behavior: reduced ? 'auto' : 'smooth' });
      if (window.history && history.replaceState) history.replaceState(null, '', '/');
    });
  }

  // ---- reviews from reviews.json (section stays hidden while empty) ---------------------------
  if (window.fetch && $('#reviewList')) {
    fetch('reviews.json', { cache: 'no-cache' }).then(function (r) { return r.ok ? r.json() : []; }).then(function (list) {
      if (!Array.isArray(list) || !list.length) return;
      var box = $('#reviewList');
      list.forEach(function (rv) {
        var d = document.createElement('article'); d.className = 'review';
        var s = document.createElement('div'); s.className = 'stars';
        s.textContent = '★★★★★'.slice(0, Math.max(1, Math.min(5, rv.stars || 5)));
        s.setAttribute('aria-label', (rv.stars || 5) + ' out of 5 stars');
        var p = document.createElement('p'); p.textContent = '“' + (rv.text || '') + '”';
        var who = document.createElement('strong'); who.textContent = (rv.name || '') + (rv.city ? ', ' + rv.city : '');
        d.appendChild(s); d.appendChild(p); d.appendChild(who); box.appendChild(d);
      });
      $('#reviews').hidden = false;
    }).catch(function () {});
  }

  // ---- live simulation: a screen + the LED glow around 3 sides ------------------------------
  var scene = $('#scene'), glow = $('#glow'), leds = $('#leds'), label = $('#modeLabel'), sText = $('#screenText');
  if (!scene || !glow || !leds) return;
  var sc = scene.getContext('2d', { willReadFrequently: true });
  var gc = glow.getContext('2d'), lc = leds.getContext('2d');
  var W = scene.width, H = scene.height;
  // 3 sides like the product: left (bottom -> top), top (left -> right), right (top -> bottom)
  var N_SIDE = 10, N_TOP = 20;
  var LEDS = [];
  (function () {
    var i;
    for (i = 0; i < N_SIDE; i++) LEDS.push({ side: 'left', u: 1 - (i + 0.5) / N_SIDE });
    for (i = 0; i < N_TOP; i++) LEDS.push({ side: 'top', u: (i + 0.5) / N_TOP });
    for (i = 0; i < N_SIDE; i++) LEDS.push({ side: 'right', u: (i + 0.5) / N_SIDE });
  })();
  var cur = LEDS.map(function () { return [0, 0, 0]; });
  var mode = 'screen';
  var MODE_NAMES = { screen: 'Screen sync', music: 'Music mode', mood: 'Mood light', night: 'Night schedule' };

  function hsv(h, s, v) {
    h = ((h % 1) + 1) % 1; var i = Math.floor(h * 6), f = h * 6 - i;
    var p = v * (1 - s), q = v * (1 - f * s), t = v * (1 - (1 - f) * s);
    var m = [[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]][i % 6];
    return [m[0] * 255, m[1] * 255, m[2] * 255];
  }

  // the "film": drifting coloured light over a dark city skyline, with slow scene changes
  function drawFilm(t) {
    var base = (t * 0.035) % 1;
    var g = sc.createLinearGradient(0, 0, W, H);
    var a = hsv(base, 0.85, 0.75), b = hsv(base + 0.33, 0.9, 0.55), c = hsv(base + 0.62, 0.9, 0.7);
    g.addColorStop(0, 'rgb(' + a.map(Math.round) + ')');
    g.addColorStop(0.5, 'rgb(' + b.map(Math.round) + ')');
    g.addColorStop(1, 'rgb(' + c.map(Math.round) + ')');
    sc.fillStyle = g; sc.fillRect(0, 0, W, H);
    for (var k = 0; k < 4; k++) {
      var x = W * (0.5 + 0.45 * Math.sin(t * (0.21 + k * 0.07) + k * 1.7));
      var y = H * (0.42 + 0.3 * Math.cos(t * (0.17 + k * 0.05) + k));
      var col = hsv(base + k * 0.21, 0.95, 1);
      var rg = sc.createRadialGradient(x, y, 0, x, y, W * 0.32);
      rg.addColorStop(0, 'rgba(' + col.map(Math.round) + ',0.9)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      sc.fillStyle = rg; sc.fillRect(0, 0, W, H);
    }
    sc.fillStyle = 'rgba(5,5,10,0.92)';                // skyline
    for (var bx = 0; bx < W; bx += 16) {
      var bh = 30 + 40 * Math.abs(Math.sin(bx * 0.37)) + 18 * Math.abs(Math.sin(bx * 0.11));
      sc.fillRect(bx, H - bh, 13, bh);
    }
  }

  function sampleEdges() {
    var d = sc.getImageData(0, 0, W, H).data;
    var depth = 14, out = [];
    LEDS.forEach(function (L) {
      var x0, x1, y0, y1, n = L.side === 'top' ? N_TOP : N_SIDE, span = 1 / n;
      if (L.side === 'top') { x0 = Math.floor((L.u - span / 2) * W); x1 = Math.ceil((L.u + span / 2) * W); y0 = 0; y1 = depth; }
      else { y0 = Math.floor((L.u - span / 2) * H); y1 = Math.ceil((L.u + span / 2) * H);
        if (L.side === 'left') { x0 = 0; x1 = depth; } else { x0 = W - depth; x1 = W; } }
      var r = 0, g = 0, b = 0, c = 0;
      for (var y = Math.max(0, y0); y < Math.min(H, y1); y += 2)
        for (var x = Math.max(0, x0); x < Math.min(W, x1); x += 2) { var i = (y * W + x) * 4; r += d[i]; g += d[i + 1]; b += d[i + 2]; c++; }
      out.push(c ? [r / c, g / c, b / c] : [0, 0, 0]);
    });
    return out;
  }

  function drawMusic(t) {
    sc.fillStyle = '#07070b'; sc.fillRect(0, 0, W, H);
    var bars = 16, bw = W / bars, beat = Math.pow(Math.max(0, Math.sin(t * Math.PI * 2 * 1.9)), 8);
    var lv = [];
    for (var i = 0; i < bars; i++) {
      var v = 0.25 + 0.35 * Math.abs(Math.sin(t * (2.1 + i * 0.33) + i)) + (i < 4 ? 0.4 * beat : 0.1 * beat);
      v = Math.min(1, v); lv.push(v);
      var col = hsv(i / bars * 0.75, 0.9, 1);
      sc.fillStyle = 'rgb(' + col.map(Math.round) + ')';
      sc.fillRect(i * bw + 3, H - v * H * 0.8, bw - 6, v * H * 0.8);
    }
    return { lv: lv, beat: beat };
  }

  function frame(t) {
    var target;
    if (sText && sText.dataset.m !== mode) {
      sText.dataset.m = mode;
      sText.textContent = mode === 'mood' ? 'Breathing · Warm white' : mode === 'night' ? '23:00 · night schedule: dimmed' : '';
    }
    if (mode === 'screen') { drawFilm(t); target = sampleEdges(); }
    else if (mode === 'music') {
      var m = drawMusic(t);
      target = LEDS.map(function (L) {      // spectrum: bass at the bottom, treble at the top
        var h = L.side === 'top' ? 1 : (L.side === 'left' ? 1 - L.u : 1 - L.u);
        var band = Math.min(15, Math.floor(h * 15.99)), v = m.lv[band];
        return hsv(band / 16 * 0.75 + t * 0.02, 0.95, Math.min(1, 0.15 + v));
      });
    } else if (mode === 'mood') {
      sc.fillStyle = '#0b0b10'; sc.fillRect(0, 0, W, H);
      var br = 0.35 + 0.65 * (0.5 - 0.5 * Math.cos(t * Math.PI * 2 / 4));
      target = LEDS.map(function () { return [255 * br, 147 * br, 41 * br]; });
    } else {
      sc.fillStyle = '#050508'; sc.fillRect(0, 0, W, H);
      target = LEDS.map(function () { return [70, 32, 8]; });
    }
    var k = mode === 'music' ? 0.6 : 0.25;
    cur = cur.map(function (c, i) { return [c[0] + (target[i][0] - c[0]) * k, c[1] + (target[i][1] - c[1]) * k, c[2] + (target[i][2] - c[2]) * k]; });
    paintGlow(); paintLeds();
  }

  // positions in 0..1 of the screen box
  function pos(L) {
    if (L.side === 'top') return [L.u, 0];
    if (L.side === 'left') return [0, L.u];
    return [1, L.u];
  }

  function paintGlow() {
    var gw = glow.width, gh = glow.height, s = 1 / 1.36, off = 0.18 / 1.36;   // screen inside the glow canvas
    gc.clearRect(0, 0, gw, gh);
    gc.globalCompositeOperation = 'lighter';
    LEDS.forEach(function (L, i) {
      var p = pos(L), c = cur[i];
      var px = (off + p[0] * s) * gw, py = (off + p[1] * s) * gh;
      var push = 0.09 * gw;                                           // light thrown outward, towards the wall
      if (L.side === 'top') py -= push * 0.6; else if (L.side === 'left') px -= push; else px += push;
      var rad = 0.16 * gw;
      var rg = gc.createRadialGradient(px, py, 0, px, py, rad);
      rg.addColorStop(0, 'rgba(' + c.map(Math.round) + ',0.55)'); rg.addColorStop(1, 'rgba(0,0,0,0)');
      gc.fillStyle = rg; gc.fillRect(px - rad, py - rad, rad * 2, rad * 2);
    });
    gc.globalCompositeOperation = 'source-over';
  }

  function paintLeds() {
    var lw = leds.width, lh = leds.height;
    var mx = 14 / (leds.getBoundingClientRect().width || 1) * lw, my = 14 / (leds.getBoundingClientRect().height || 1) * lh;
    lc.clearRect(0, 0, lw, lh);
    LEDS.forEach(function (L, i) {
      var p = pos(L), c = cur[i];
      var x = mx + p[0] * (lw - 2 * mx), y = my + p[1] * (lh - 2 * my);
      if (L.side === 'top') y -= my * 0.55; else if (L.side === 'left') x -= mx * 0.55; else x += mx * 0.55;
      var m = Math.max(c[0], c[1], c[2], 1), k = m < 60 ? 60 / m : 1;
      lc.fillStyle = 'rgb(' + Math.min(255, c[0] * k | 0) + ',' + Math.min(255, c[1] * k | 0) + ',' + Math.min(255, c[2] * k | 0) + ')';
      lc.beginPath(); lc.arc(x, y, 4.2, 0, Math.PI * 2); lc.fill();
    });
  }

  // steps switch the mode
  var steps = $$('.step');
  if ('IntersectionObserver' in window) {
    var sio = new IntersectionObserver(function (es) {
      es.forEach(function (e) {
        if (!e.isIntersecting) return;
        steps.forEach(function (s) { s.classList.toggle('active', s === e.target); });
        mode = e.target.getAttribute('data-mode') || 'screen';
        if (label) label.textContent = 'Live simulation · ' + MODE_NAMES[mode];
      });
    }, { rootMargin: '-45% 0px -45% 0px' });
    steps.forEach(function (s) { sio.observe(s); });
  }

  // run only while the section is on screen
  var visible = false, t0 = performance.now();
  var stageIo = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    visible = es[0].isIntersecting; if (visible) requestAnimationFrame(loop);
  }) : null;
  function loop(now) {
    if (!visible) return;
    frame(reduced ? 3 : (now - t0) / 1000);
    if (!reduced) requestAnimationFrame(loop);
  }
  if (stageIo) stageIo.observe($('#modes')); else { visible = true; requestAnimationFrame(loop); }
})();

/* ---- before / after slider + app tabs ---- */
(function () {
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ba = document.getElementById('ba');
  if (ba) {
    var on = ba.querySelector('.ba-on'), off = ba.querySelector('.ba-off'), range = ba.querySelector('.ba-range');
    var set = function (v) { ba.style.setProperty('--x', v + '%'); };
    range.addEventListener('input', function () { set(range.value); });
    on.addEventListener('loadedmetadata', function () {
      ba.classList.toggle('portrait', on.videoHeight > on.videoWidth);
    });
    // keep the two clips on the same frame
    on.addEventListener('timeupdate', function () {
      if (Math.abs(off.currentTime - on.currentTime) > 0.12) off.currentTime = on.currentTime;
    });
    on.addEventListener('seeked', function () { off.currentTime = on.currentTime; });
    var hinted = false;
    var play = function () {
      [on, off].forEach(function (v) { v.preload = 'auto'; var p = v.play(); if (p && p.catch) p.catch(function () {}); });
      if (!hinted && !reduced) {            // one gentle sweep so people see it can be dragged
        hinted = true; var t0 = null;
        var step = function (t) {
          if (t0 === null) t0 = t; var k = Math.min(1, (t - t0) / 1800);
          var v = 50 + 22 * Math.sin(k * Math.PI * 2); set(v); range.value = v;
          if (k < 1) requestAnimationFrame(step);
        };
        requestAnimationFrame(step);
      }
    };
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (es) {
        es.forEach(function (e) {
          if (e.isIntersecting) { if (!reduced) play(); } else { on.pause(); off.pause(); }
        });
      }, { threshold: 0.35 }).observe(ba);
    }
    if (reduced) { on.controls = false; }
  }

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.app-tabs [data-tab]'));
  var img = document.getElementById('appImg');
  var names = { screen: 'Screen', music: 'Music', static: 'Static', settings: 'Settings', setup: 'Setup' };
  tabs.forEach(function (b) {
    b.addEventListener('click', function () {
      var k = b.getAttribute('data-tab');
      tabs.forEach(function (o) { o.setAttribute('aria-selected', o === b ? 'true' : 'false'); });
      document.querySelectorAll('.app-panel').forEach(function (p) { p.hidden = p.getAttribute('data-panel') !== k; });
      if (img) { img.src = 'assets/img/app/' + k + '.webp'; img.alt = 'The ' + names[k] + ' tab of the Halo Sync app'; }
    });
  });
  // preload the other screenshots once the section is near
  if (img && 'IntersectionObserver' in window) {
    var pio = new IntersectionObserver(function (es) {
      if (es[0].isIntersecting) { Object.keys(names).forEach(function (k) { new Image().src = 'assets/img/app/' + k + '.webp'; }); pio.disconnect(); }
    }, { rootMargin: '400px' });
    pio.observe(img);
  }
})();

/* ---------- how it works: PC -> USB -> controller -> LEDs -> wall ---------- */
(function () {
  var cv = document.getElementById('howCanvas'); if (!cv) return;
  var cards = document.querySelectorAll('#howSteps [data-step]'), flow = document.getElementById('howSteps');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  var ctx = cv.getContext('2d'), W = 960, H = 430, t0 = 0, running = false, raf = 0;
  function size() {
    var r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio || 1, 2);
    cv.width = Math.round(r.width * d); cv.height = Math.round(r.height * d);
    H = W * r.height / r.width;
    ctx.setTransform(cv.width / W, 0, 0, cv.width / W, 0, 0);
  }
  // monitor geometry (screen-space)
  function geo() {
    var narrow = H > 480, sw = narrow ? 470 : 440, sh = sw * 9 / 16;
    var sx = narrow ? 400 : 420, sy = (H - sh) / 2 - 20;
    return { sx: sx, sy: sy, sw: sw, sh: sh, pc: { x: narrow ? 60 : 90, y: H / 2 - 40, w: 110, h: 190 } };
  }
  function hsl(h, s, l) { return 'hsl(' + (h % 360 + 360) % 360 + ',' + s + '%,' + l + '%)'; }
  // the "picture": slow moving colour fields, sampled for LEDs
  function pic(u, v, t) { return 200 + 140 * Math.sin(u * 3.1 + t * .6) + 80 * Math.cos(v * 2.3 - t * .4) + 60 * u; }
  var N = 32;
  function ledPos(g, i) {  // up the left, across top, down the right
    var L = g.sh, T = g.sw, per = 2 * L + T, d = (i + .5) / N * per, o = 14;
    if (d < L) return { x: g.sx - o, y: g.sy + g.sh - d, u: 0, v: 1 - d / L };
    d -= L; if (d < T) return { x: g.sx + d, y: g.sy - o, u: d / T, v: 0 };
    d -= T; return { x: g.sx + g.sw + o, y: g.sy + d, u: 1, v: d / L };
  }
  function cable(g, p) {  // cubic from PC to controller
    var a = { x: g.pc.x + g.pc.w, y: g.pc.y + g.pc.h - 30 }, c = { x: g.sx + g.sw - 10, y: g.sy + g.sh + 46 };
    var b1 = { x: a.x + 120, y: a.y + 90 }, b2 = { x: c.x - 160, y: c.y + 70 }, q = 1 - p;
    return { x: q*q*q*a.x + 3*q*q*p*b1.x + 3*q*p*p*b2.x + p*p*p*c.x, y: q*q*q*a.y + 3*q*q*p*b1.y + 3*q*p*p*b2.y + p*p*p*c.y };
  }
  function frame(s) {
    var g = geo(), t = s, CYC = 9, again = s >= CYC;
    s = s % CYC;   // loop the story so every step gets its turn
    ctx.clearRect(0, 0, W, H); ctx.fillStyle = '#0b0b0f'; ctx.fillRect(0, 0, W, H);
    var phase = s < 1.5 ? 1 : s < 3.2 ? 2 : 3;
    var ledOn = s >= 3.2 ? Math.min(1, (s - 3.2) / 1.2) : again ? Math.max(0, 1 - s / 0.8) : 0;
    // wall glow
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (var i = 0; i < N; i++) {
      var p = ledPos(g, i), on = ledOn * N > i ? 1 : 0; if (!on) continue;
      var gx = p.x + (p.u - .5) * 90 * (p.v === 0 ? 0 : 1), gy = p.y - (p.v === 0 ? 50 : 0);
      var rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, 120), c = hsl(pic(p.u, p.v, t), 95, 55);
      rg.addColorStop(0, c.replace('hsl', 'hsla').replace(')', ',.22)')); rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg; ctx.fillRect(gx - 120, gy - 120, 240, 240);
    }
    ctx.restore();
    // PC tower
    var pc = g.pc; ctx.fillStyle = '#1c1c22'; ctx.strokeStyle = '#3a3a44'; ctx.lineWidth = 2;
    rr(pc.x, pc.y, pc.w, pc.h, 10); ctx.fill(); ctx.stroke();
    ctx.fillStyle = '#26262c'; for (var k = 0; k < 4; k++) ctx.fillRect(pc.x + 18, pc.y + 22 + k * 14, pc.w - 36, 6);
    ctx.fillStyle = phase === 1 ? '#ff8a00' : '#3ddc84'; ctx.beginPath(); ctx.arc(pc.x + pc.w / 2, pc.y + pc.h - 40, 6, 0, 7); ctx.fill();
    label('PC + Halo Sync app', pc.x + pc.w / 2, pc.y + pc.h + 28, phase === 1);
    // cable
    ctx.strokeStyle = '#55555f'; ctx.lineWidth = 4; ctx.beginPath();
    for (var q = 0; q <= 40; q++) { var c1 = cable(g, q / 40); q ? ctx.lineTo(c1.x, c1.y) : ctx.moveTo(c1.x, c1.y); } ctx.stroke();
    if (s > 1.5) for (var j = 0; j < 7; j++) {  // colour packets
      var pp = ((s - 1.5) * .7 + j / 7) % 1, cp = cable(g, pp);
      ctx.fillStyle = hsl(pic(j / 7, .5, t), 95, 60); ctx.beginPath(); ctx.arc(cp.x, cp.y, 6, 0, 7); ctx.fill();
    }
    // monitor
    ctx.fillStyle = '#050506'; rr(g.sx - 10, g.sy - 10, g.sw + 20, g.sh + 20, 12); ctx.fill();
    var img = ctx.createLinearGradient(g.sx, g.sy, g.sx + g.sw, g.sy + g.sh);
    for (var z = 0; z <= 4; z++) img.addColorStop(z / 4, hsl(pic(z / 4, z / 4, t), 75, 45));
    ctx.fillStyle = img; ctx.fillRect(g.sx, g.sy, g.sw, g.sh);
    ctx.fillStyle = '#26262c'; ctx.fillRect(g.sx + g.sw / 2 - 8, g.sy + g.sh + 10, 16, 34); ctx.fillRect(g.sx + g.sw / 2 - 60, g.sy + g.sh + 42, 120, 8);
    if (phase === 1) {  // sampling boxes at the edges
      ctx.strokeStyle = 'rgba(255,255,255,' + (.5 + .4 * Math.sin(s * 8)) + ')'; ctx.lineWidth = 2; ctx.setLineDash([6, 5]);
      ctx.strokeRect(g.sx + 6, g.sy + 6, 40, g.sh - 12); ctx.strokeRect(g.sx + 52, g.sy + 6, g.sw - 104, 34); ctx.strokeRect(g.sx + g.sw - 46, g.sy + 6, 40, g.sh - 12);
      ctx.setLineDash([]);
    }
    // controller
    var cc = cable(g, 1); ctx.fillStyle = '#fff'; rr(cc.x - 4, cc.y - 14, 34, 24, 5); ctx.fill();
    label('controller', cc.x + 13, cc.y + 34, phase === 2);
    // LEDs
    for (var m = 0; m < N; m++) {
      var lp = ledPos(g, m), lit = ledOn * N > m;
      ctx.fillStyle = lit ? hsl(pic(lp.u, lp.v, t), 95, 60) : '#2a2a30';
      ctx.beginPath(); ctx.arc(lp.x, lp.y, 5, 0, 7); ctx.fill();
    }
    label('LEDs light the wall', g.sx + g.sw / 2, g.sy - 42, phase === 3);
    cards.forEach(function (c) { c.classList.toggle('lit', +c.dataset.step === phase); });
  }
  function rr(x, y, w, h, r) { ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x, y, w, h, r) : ctx.rect(x, y, w, h); }
  function label(txt, x, y, hi) {
    ctx.font = '600 17px "Bai Jamjuree", sans-serif'; ctx.textAlign = 'center';
    ctx.fillStyle = hi ? '#ff8a00' : '#8a8a94'; ctx.fillText(txt, x, y);
  }
  function loop(now) { if (!running) return; frame((now - t0) / 1000); raf = requestAnimationFrame(loop); }
  size(); addEventListener('resize', function () { size(); if (!running) frame(reduced ? 6 : 0); });
  if (reduced || !('IntersectionObserver' in window)) { frame(6); return; }
  frame(0);
  new IntersectionObserver(function (es) {
    es.forEach(function (e) {
      if (e.isIntersecting && !running) { running = true; flow && flow.classList.add('playing'); t0 = performance.now(); raf = requestAnimationFrame(loop); }
      else if (!e.isIntersecting && running) { running = false; cancelAnimationFrame(raf); }
    });
  }, { threshold: .35 }).observe(cv);
})();

/* ---------- install timeline ---------- */
(function () {
  var svg = document.getElementById('installSvg'); if (!svg) return;
  var steps = document.querySelectorAll('#installSteps li'), btn = document.getElementById('installReplay');
  var reduced = matchMedia('(prefers-reduced-motion: reduce)').matches, timers = [], seen = false;
  function show(n) {
    for (var i = 1; i <= 5; i++) svg.classList.toggle('s' + i, i <= n);
    steps.forEach(function (li) { li.classList.toggle('on', +li.dataset.step === n); });
  }
  function play() {
    timers.forEach(clearTimeout); timers = [];
    svg.classList.add('reset'); show(0); svg.getBoundingClientRect(); svg.classList.remove('reset');
    var at = [300, 1500, 2700, 3900, 5600];
    at.forEach(function (ms, i) { timers.push(setTimeout(function () { show(i + 1); }, ms)); });
    timers.push(setTimeout(play, 10500));  // loop
  }
  function stop() { timers.forEach(clearTimeout); timers = []; }
  if (reduced || !('IntersectionObserver' in window)) { show(5); if (btn) btn.hidden = true; return; }
  if (btn) btn.addEventListener('click', play);
  steps.forEach(function (li) { li.addEventListener('click', function () { stop(); show(+li.dataset.step); }); });
  new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { if (!seen || !timers.length) play(); seen = true; } else stop(); });
  }, { threshold: .3 }).observe(svg);
})();

/* ---------- holders + box: play when in view ---------- */
(function () {
  var els = [document.getElementById('holders'), document.getElementById('boxAnim')].filter(Boolean);
  if (!('IntersectionObserver' in window)) { els.forEach(function (e) { e.classList.add('in'); }); return; }
  var io = new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: .35 });
  els.forEach(function (e) { io.observe(e); });
})();
