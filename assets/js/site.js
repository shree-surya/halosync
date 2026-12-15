/* Halo Sync site: small, dependency-free. */
(function () {
  'use strict';

  // ---- settings you can change ----------------------------------------------------------
  var CONFIG = {
    price: 1499,
    // Razorpay Payment Page link, e.g. "https://rzp.io/l/halosync". Empty = "orders open soon".
    buyUrl: '',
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
    window.location.href = CONFIG.buyUrl;   // quantity is chosen again on the Razorpay page
  });
  render();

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
      if (on.videoHeight > on.videoWidth) ba.classList.add('portrait');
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

  var tabs = Array.prototype.slice.call(document.querySelectorAll('.app-tabs [role=tab]'));
  var img = document.getElementById('appImg');
  var names = { screen: 'Screen', music: 'Music', static: 'Colour', settings: 'Settings', setup: 'Setup' };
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
