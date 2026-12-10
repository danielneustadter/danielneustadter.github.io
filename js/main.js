/* Daniel Neustadter: "Signal / network" interactions. Vanilla JS, no dependencies. */
(function () {
  'use strict';

  window.__dnReady = true;

  var doc = document;
  var root = doc.documentElement;
  var mqReduce = window.matchMedia ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  var reduce = !!(mqReduce && mqReduce.matches);
  var finePointer = !!(window.matchMedia && matchMedia('(hover: hover) and (pointer: fine)').matches);
  var hasIO = 'IntersectionObserver' in window;
  var state = { heroVisible: true };
  var reduceListeners = [];

  function $(s, c) { return (c || doc).querySelector(s); }
  function $$(s, c) { return Array.prototype.slice.call((c || doc).querySelectorAll(s)); }
  function clamp(v, a, b) { return Math.min(b, Math.max(a, v)); }

  function onReduceChange(fn) { reduceListeners.push(fn); }
  if (mqReduce) {
    var handleReduce = function (e) {
      reduce = e.matches;
      reduceListeners.forEach(function (fn) { fn(reduce); });
    };
    if (mqReduce.addEventListener) mqReduce.addEventListener('change', handleReduce);
    else if (mqReduce.addListener) mqReduce.addListener(handleReduce);
  }

  /* Run each feature in isolation so one failure never hides content. */
  function safe(name, fn) {
    try { fn(); } catch (err) {
      if (window.console) console.warn('[site] ' + name + ' failed:', err);
      revealAll();
    }
  }

  function revealAll() {
    $$('.reveal').forEach(function (el) { el.classList.add('is-in'); });
    $$('.hero-line').forEach(function (el) { el.classList.add('is-live'); });
  }

  /* ------------------------------------------------------------------
     Decode / scramble text
     ------------------------------------------------------------------ */
  var GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789#%&*+=<>/\\|{}[]$';
  function glyph() { return GLYPHS.charAt((Math.random() * GLYPHS.length) | 0); }

  function decode(el, duration) {
    var text = el.getAttribute('data-text');
    if (text === null) { text = el.textContent; el.setAttribute('data-text', text); }
    if (el._decodeRaf) { cancelAnimationFrame(el._decodeRaf); el._decodeRaf = 0; }
    if (reduce) { el.textContent = text; return; }

    el.textContent = '';
    var frag = doc.createDocumentFragment();
    var chars = [];
    for (var k = 0; k < text.length; k++) {
      var c = text.charAt(k);
      if (c === ' ') { frag.appendChild(doc.createTextNode(' ')); continue; }
      var s = doc.createElement('span');
      s.className = 'ch is-scrambling';
      s.textContent = c;
      s.setAttribute('data-g', glyph());
      frag.appendChild(s);
      chars.push(s);
    }
    el.appendChild(frag);

    var n = chars.length;
    var times = chars.map(function (_, i) {
      return duration * 0.3 + (i / Math.max(1, n - 1)) * duration * 0.55 + Math.random() * duration * 0.15;
    });
    var done = chars.map(function () { return false; });
    var start = performance.now();
    var lastSwap = 0;

    function tick(now) {
      var t = now - start;
      var remaining = 0;
      var swap = now - lastSwap > 55;
      if (swap) lastSwap = now;
      for (var i = 0; i < n; i++) {
        if (done[i]) continue;
        if (t >= times[i]) {
          done[i] = true;
          chars[i].classList.remove('is-scrambling');
        } else {
          remaining++;
          if (swap) chars[i].setAttribute('data-g', glyph());
        }
      }
      if (remaining) {
        el._decodeRaf = requestAnimationFrame(tick);
      } else {
        el._decodeRaf = 0;
        el.textContent = text;
        if (el._onDecoded) { var cb = el._onDecoded; el._onDecoded = null; cb(); }
      }
    }
    el._decodeRaf = requestAnimationFrame(tick);
  }

  function heroIntro() {
    var lines = $$('[data-decode-hero]');
    lines.forEach(function (line, i) {
      if (reduce) { line.classList.add('is-live'); return; }
      setTimeout(function () {
        line.classList.add('is-live');
        decode(line, 1000 + i * 260);
      }, 120 + i * 240);
    });
  }

  function rotator() {
    var el = $('.rotator');
    if (!el) return;
    var items;
    try { items = JSON.parse(el.getAttribute('data-rotate')); } catch (e) { return; }
    if (!items || items.length < 2) return;
    var i = 0;
    var timer = 0;

    function schedule(ms) { clearTimeout(timer); timer = setTimeout(next, ms); }
    function next() {
      if (reduce) return;
      if (doc.hidden || !state.heroVisible) { schedule(1200); return; }
      i = (i + 1) % items.length;
      el.setAttribute('data-text', items[i]);
      el.textContent = items[i];
      el._onDecoded = function () { schedule(2900); };
      decode(el, 760);
    }
    if (!reduce) schedule(3800);
    onReduceChange(function (r) {
      if (r) {
        clearTimeout(timer); el._onDecoded = null;
        if (el._decodeRaf) { cancelAnimationFrame(el._decodeRaf); el._decodeRaf = 0; }
        el.textContent = items[i];
      }
      else schedule(2500);
    });
  }

  /* ------------------------------------------------------------------
     Count-up
     ------------------------------------------------------------------ */
  function countUp(el) {
    if (el._counted) return;
    el._counted = true;
    var end = parseInt(el.getAttribute('data-count'), 10);
    if (isNaN(end)) return;
    if (reduce || end === 0) { el.textContent = String(end); return; }
    var dur = 1300 + Math.min(end, 120) * 6;
    var start = performance.now();
    el.textContent = '0';
    function f(now) {
      var t = clamp((now - start) / dur, 0, 1);
      var e = t === 1 ? 1 : 1 - Math.pow(2, -10 * t); // easeOutExpo
      el.textContent = String(Math.round(end * e));
      if (t < 1) requestAnimationFrame(f);
    }
    requestAnimationFrame(f);
  }

  /* ------------------------------------------------------------------
     Scroll reveals (+ decode labels, count-ups inside revealed blocks)
     ------------------------------------------------------------------ */
  function onRevealed(el) {
    el.classList.add('is-in');
    $$('[data-decode]', el).forEach(function (d) { decode(d, 820); });
    $$('[data-count]', el).forEach(countUp);
  }

  function reveals() {
    var els = $$('.reveal');
    if (!hasIO) { els.forEach(onRevealed); return; }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { io.unobserve(e.target); onRevealed(e.target); }
      });
    }, { rootMargin: '0px 0px -10% 0px', threshold: 0 });
    els.forEach(function (el) { io.observe(el); });
  }

  /* ------------------------------------------------------------------
     Scroll-linked: header state, progress bar, timeline draw
     ------------------------------------------------------------------ */
  function scrollFx() {
    var header = $('#site-header');
    var bar = $('.scroll-progress span');
    var timeline = $('#timeline');
    var items = $$('.tl-item');
    var dots = items.map(function (it) { return $('.tl-dot', it); });
    var ticking = false;

    function update() {
      ticking = false;
      var y = window.pageYOffset || root.scrollTop;
      var vh = window.innerHeight;
      if (header) header.classList.toggle('is-scrolled', y > 8);
      if (bar) {
        var max = root.scrollHeight - vh;
        bar.style.transform = 'scaleX(' + (max > 0 ? clamp(y / max, 0, 1) : 0).toFixed(4) + ')';
      }
      if (timeline) {
        var r = timeline.getBoundingClientRect();
        var anchor = vh * 0.62;
        // track runs from ~14px below top to 32px above bottom
        var p = reduce ? 1 : clamp((anchor - r.top - 14) / Math.max(1, r.height - 46), 0, 1);
        timeline.style.setProperty('--p', p.toFixed(4));
        for (var i = 0; i < items.length; i++) {
          var d = dots[i];
          if (!d) continue;
          var dr = d.getBoundingClientRect();
          items[i].classList.toggle('is-active', reduce || dr.top + dr.height / 2 <= anchor);
        }
      }
    }
    function onScroll() { if (!ticking) { ticking = true; requestAnimationFrame(update); } }
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('resize', onScroll, { passive: true });
    onReduceChange(onScroll);
    update();
  }

  /* ------------------------------------------------------------------
     Active nav link
     ------------------------------------------------------------------ */
  function navSpy() {
    if (!hasIO) return;
    var links = $$('.site-nav a[href^="#"]');
    var map = new Map();
    links.forEach(function (a) {
      var sec = doc.getElementById(a.getAttribute('href').slice(1));
      if (sec) map.set(sec, a);
    });
    var creds = $('.site-nav a[href="#certifications"]');
    ['education', 'service'].forEach(function (id) {
      var s = doc.getElementById(id);
      if (s && creds) map.set(s, creds);
    });
    var hero = $('#hero');
    function setActive(a) {
      links.forEach(function (l) {
        if (l === a) l.setAttribute('aria-current', 'true');
        else l.removeAttribute('aria-current');
      });
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (!e.isIntersecting) return;
        setActive(e.target === hero ? null : map.get(e.target) || null);
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    map.forEach(function (_, sec) { io.observe(sec); });
    if (hero) io.observe(hero);
  }

  /* ------------------------------------------------------------------
     Mobile navigation
     ------------------------------------------------------------------ */
  function mobileNav() {
    var toggle = $('.nav-toggle');
    var nav = $('#site-nav');
    if (!toggle || !nav) return;
    var label = $('.sr-only', toggle);

    function isOpen() { return toggle.getAttribute('aria-expanded') === 'true'; }
    function setNav(open, returnFocus) {
      toggle.setAttribute('aria-expanded', open ? 'true' : 'false');
      nav.classList.toggle('is-open', open);
      doc.body.classList.toggle('nav-open', open);
      if (label) label.textContent = open ? 'Close menu' : 'Open menu';
      if (open) {
        var first = $('a', nav);
        if (first) setTimeout(function () { first.focus({ preventScroll: true }); }, 60);
      } else if (returnFocus) {
        toggle.focus();
      }
    }
    toggle.addEventListener('click', function () { setNav(!isOpen()); });
    nav.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('a') && isOpen()) setNav(false);
    });
    doc.addEventListener('keydown', function (e) {
      if (!isOpen()) return;
      if (e.key === 'Escape') { setNav(false, true); return; }
      if (e.key === 'Tab') {
        var f = [toggle].concat($$('a', nav));
        var first = f[0], last = f[f.length - 1];
        if (e.shiftKey && doc.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && doc.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });
    if (window.matchMedia) {
      var wide = matchMedia('(min-width: 901px)');
      var onWide = function (e) { if (e.matches && isOpen()) setNav(false); };
      if (wide.addEventListener) wide.addEventListener('change', onWide);
      else if (wide.addListener) wide.addListener(onWide);
    }
  }

  /* ------------------------------------------------------------------
     Magnetic buttons, glow cards, portrait tilt (fine pointers only)
     ------------------------------------------------------------------ */
  function magnetic() {
    if (!finePointer) return;
    $$('.magnetic').forEach(function (el) {
      var rect = null;
      var strength = el.classList.contains('icon-btn') ? 0.38 : 0.22;
      el.addEventListener('pointerenter', function () {
        el.style.transform = '';
        rect = el.getBoundingClientRect();
      });
      el.addEventListener('pointermove', function (e) {
        if (reduce || e.pointerType !== 'mouse') return;
        if (!rect) rect = el.getBoundingClientRect();
        var x = e.clientX - (rect.left + rect.width / 2);
        var y = e.clientY - (rect.top + rect.height / 2);
        el.classList.add('is-magnet');
        el.style.transform = 'translate3d(' + (x * strength).toFixed(2) + 'px,' + (y * strength * 1.25).toFixed(2) + 'px,0)';
      });
      el.addEventListener('pointerleave', function () {
        rect = null;
        el.classList.remove('is-magnet');
        el.style.transform = '';
      });
    });
  }

  function glowCards() {
    if (!finePointer) return;
    $$('.glow-group').forEach(function (group) {
      var cards = $$('.glow', group);
      var raf = 0, cx = 0, cy = 0;
      function paint() {
        raf = 0;
        for (var i = 0; i < cards.length; i++) {
          var r = cards[i].getBoundingClientRect();
          cards[i].style.setProperty('--mx', (cx - r.left).toFixed(1) + 'px');
          cards[i].style.setProperty('--my', (cy - r.top).toFixed(1) + 'px');
        }
      }
      group.addEventListener('pointermove', function (e) {
        if (e.pointerType !== 'mouse') return;
        cx = e.clientX; cy = e.clientY;
        if (!raf) raf = requestAnimationFrame(paint);
        group.classList.add('is-hot');
      });
      group.addEventListener('pointerleave', function () { group.classList.remove('is-hot'); });
    });
  }

  function tilt() {
    var frame = $('[data-tilt]');
    if (!frame || !finePointer) return;
    frame.addEventListener('pointermove', function (e) {
      if (reduce) return;
      var r = frame.getBoundingClientRect();
      var px = (e.clientX - r.left) / r.width - 0.5;
      var py = (e.clientY - r.top) / r.height - 0.5;
      frame.classList.add('is-tilting');
      frame.style.setProperty('--ry', (px * 9).toFixed(2) + 'deg');
      frame.style.setProperty('--rx', (-py * 9).toFixed(2) + 'deg');
    });
    frame.addEventListener('pointerleave', function () {
      frame.classList.remove('is-tilting');
      frame.style.setProperty('--rx', '0deg');
      frame.style.setProperty('--ry', '0deg');
    });
  }

  /* ------------------------------------------------------------------
     Email (assembled on interaction) + copy
     ------------------------------------------------------------------ */
  function email() {
    var link = $('#email-link');
    if (!link) return;
    var copyBtn = $('#email-copy');
    var status = $('#copy-status');
    function addr() { return link.getAttribute('data-u') + '@' + link.getAttribute('data-d'); }
    function arm() { link.setAttribute('href', 'mailto:' + addr()); }
    link.addEventListener('pointerenter', arm);
    link.addEventListener('focus', arm);
    link.addEventListener('touchstart', arm, { passive: true });
    link.addEventListener('click', arm); // runs before the default navigation

    if (copyBtn && navigator.clipboard && window.isSecureContext) {
      copyBtn.hidden = false;
      var t = 0;
      copyBtn.addEventListener('click', function () {
        navigator.clipboard.writeText(addr()).then(function () {
          if (status) status.textContent = 'Copied to clipboard';
        }, function () {
          if (status) status.textContent = addr();
        });
        clearTimeout(t);
        t = setTimeout(function () { if (status) status.textContent = ''; }, 3000);
      });
    }
  }

  /* ------------------------------------------------------------------
     Hero network graph (canvas 2D)
     ------------------------------------------------------------------ */
  function network() {
    var canvas = $('#net');
    var hero = $('#hero');
    if (!canvas || !hero || !canvas.getContext) return;
    var ctx = canvas.getContext('2d');
    if (!ctx) return;

    var hudNodes = $('#hud-nodes');
    var hudLinks = $('#hud-links');

    var CYAN = '255,59,79';
    var WARM = '255,181,71';
    var EDGE_ALPHA = [0.06, 0.1, 0.16, 0.24, 0.34, 0.5];
    var NB = EDGE_ALPHA.length;
    var MAXP = 26;
    var R = 190, R2 = R * R;

    var W = 1, H = 1, DPR = 1, LINK = 150, LINK2 = LINK * LINK;
    var nodes = [], edges = [], pulses = [], pings = [];
    var buckets = [];
    for (var b = 0; b < NB; b++) buckets.push([]);
    var raf = 0, running = false, inView = true, lastT = 0;
    var spawnAcc = 0, hudAcc = 0, ptrSpawnAcc = 0, scanAngle = 0;
    var ptr = { x: 0, y: 0, tx: 0, ty: 0, on: false, power: 0, seen: false };

    function makeNode() {
      var sp = 0.1 + Math.random() * 0.22;
      var a = Math.random() * Math.PI * 2;
      var vx = Math.cos(a) * sp, vy = Math.sin(a) * sp;
      return {
        x: Math.random() * W, y: Math.random() * H,
        vx: vx, vy: vy, bvx: vx, bvy: vy,
        r: 0.9 + Math.random() * 1.5,
        warm: Math.random() < 0.07,
        glow: 0, lit: 0
      };
    }

    function resize() {
      var rect = hero.getBoundingClientRect();
      W = Math.max(1, rect.width);
      H = Math.max(1, rect.height);
      DPR = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(W * DPR);
      canvas.height = Math.round(H * DPR);
      ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
      LINK = W < 640 ? 112 : W < 1200 ? 138 : 158;
      LINK2 = LINK * LINK;
      var target = Math.round(clamp((W * H) / 11500, 34, 150));
      while (nodes.length < target) nodes.push(makeNode());
      if (nodes.length > target) { nodes.length = target; pulses.length = 0; }
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (n.x > W + 20) n.x = Math.random() * W;
        if (n.y > H + 20) n.y = Math.random() * H;
      }
      if (!running) { computeEdges(); draw(); }
    }

    function computeEdges() {
      edges.length = 0;
      var len = nodes.length;
      for (var i = 0; i < len; i++) {
        var a = nodes[i];
        for (var j = i + 1; j < len; j++) {
          var c = nodes[j];
          var dx = a.x - c.x;
          if (dx > LINK || dx < -LINK) continue;
          var dy = a.y - c.y;
          if (dy > LINK || dy < -LINK) continue;
          var d2 = dx * dx + dy * dy;
          if (d2 < LINK2) edges.push(i, j, d2);
        }
      }
    }

    function neighbor(of, exclude) {
      var cands = [];
      for (var k = 0; k < edges.length; k += 3) {
        if (edges[k] === of && edges[k + 1] !== exclude) cands.push(edges[k + 1]);
        else if (edges[k + 1] === of && edges[k] !== exclude) cands.push(edges[k]);
      }
      return cands.length ? cands[(Math.random() * cands.length) | 0] : -1;
    }

    function addPulse(a, c, warm, hops, speed) {
      if (pulses.length >= MAXP) return;
      pulses.push({ a: a, b: c, t: 0, s: speed || 0.011 + Math.random() * 0.012, warm: warm, hops: hops || 0 });
    }

    function step(dt) {
      var damp = 0.015 * dt;
      var decayGlow = Math.pow(0.955, dt);
      var decayLit = Math.pow(0.9, dt);
      for (var i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        if (ptr.power > 0.05) {
          var dx = ptr.x - n.x, dy = ptr.y - n.y;
          var d2 = dx * dx + dy * dy;
          if (d2 < R2) {
            var d = Math.sqrt(d2) || 1;
            var f = 1 - d / R;
            // gravity well: gentle pull, soft repulsion at the core
            var pull = d > 42 ? 0.0065 * f : -0.03 * (1 - d / 42);
            n.vx += (dx / d) * pull * dt * ptr.power;
            n.vy += (dy / d) * pull * dt * ptr.power;
            if (f * ptr.power > n.lit) n.lit = f * ptr.power;
          }
        }
        n.vx += (n.bvx - n.vx) * damp;
        n.vy += (n.bvy - n.vy) * damp;
        n.x += n.vx * dt;
        n.y += n.vy * dt;
        if (n.x < -24) n.x = W + 24; else if (n.x > W + 24) n.x = -24;
        if (n.y < -24) n.y = H + 24; else if (n.y > H + 24) n.y = -24;
        n.glow *= decayGlow;
        n.lit *= decayLit;
      }

      // pings (click / tap ripples)
      for (var p = pings.length - 1; p >= 0; p--) {
        var pg = pings[p];
        pg.r += 7 * dt;
        for (var q = 0; q < nodes.length; q++) {
          var m = nodes[q];
          var ddx = m.x - pg.x, ddy = m.y - pg.y;
          var dist = Math.sqrt(ddx * ddx + ddy * ddy);
          if (Math.abs(dist - pg.r) < 9) m.glow = Math.max(m.glow, 1 - pg.r / pg.max);
        }
        if (pg.r > pg.max) pings.splice(p, 1);
      }
    }

    function updatePulses(dt) {
      var edgeCount = edges.length / 3;
      spawnAcc += dt;
      if (spawnAcc > 13 && edgeCount) {
        spawnAcc = 0;
        var k = ((Math.random() * edgeCount) | 0) * 3;
        var fwd = Math.random() < 0.5;
        var a = fwd ? edges[k] : edges[k + 1], c = fwd ? edges[k + 1] : edges[k];
        addPulse(a, c, nodes[a].warm || Math.random() < 0.14, 0);
      }
      // scanner fires pulses from lit nodes
      if (ptr.power > 0.5) {
        ptrSpawnAcc += dt;
        if (ptrSpawnAcc > 16) {
          ptrSpawnAcc = 0;
          var best = -1, bestLit = 0.45;
          for (var i = 0; i < nodes.length; i++) if (nodes[i].lit > bestLit) { bestLit = nodes[i].lit; best = i; }
          if (best >= 0) { var nb = neighbor(best, -1); if (nb >= 0) addPulse(best, nb, false, 1, 0.02); }
        }
      }
      for (var j = pulses.length - 1; j >= 0; j--) {
        var pl = pulses[j];
        var A = nodes[pl.a], B = nodes[pl.b];
        if (!A || !B) { pulses.splice(j, 1); continue; }
        var dx = A.x - B.x, dy = A.y - B.y;
        if (dx * dx + dy * dy > LINK2 * 1.6) { pulses.splice(j, 1); continue; }
        pl.t += pl.s * dt;
        if (pl.t >= 1) {
          B.glow = 1;
          pulses.splice(j, 1);
          if (pl.hops < 5 && Math.random() < 0.62) {
            var nx = neighbor(pl.b, pl.a);
            if (nx >= 0) addPulse(pl.b, nx, pl.warm, pl.hops + 1, pl.s);
          }
        }
      }
    }

    function draw() {
      ctx.clearRect(0, 0, W, H);
      var i, k;
      for (i = 0; i < NB; i++) buckets[i].length = 0;

      // edges, bucketed by intensity to batch strokes
      var pw = ptr.power;
      for (k = 0; k < edges.length; k += 3) {
        var A = nodes[edges[k]], B = nodes[edges[k + 1]];
        var a = 1 - Math.sqrt(edges[k + 2]) / LINK;
        if (pw > 0.02) {
          var mx = (A.x + B.x) / 2 - ptr.x, my = (A.y + B.y) / 2 - ptr.y;
          var md2 = mx * mx + my * my;
          if (md2 < R2) a += (1 - Math.sqrt(md2) / R) * 1.3 * pw;
        }
        a += (A.glow + B.glow) * 0.45;
        var bi = Math.min(NB - 1, Math.floor(a * 2.2));
        buckets[bi].push(A.x, A.y, B.x, B.y);
      }
      ctx.lineWidth = 1;
      for (i = 0; i < NB; i++) {
        var arr = buckets[i];
        if (!arr.length) continue;
        ctx.beginPath();
        for (k = 0; k < arr.length; k += 4) { ctx.moveTo(arr[k], arr[k + 1]); ctx.lineTo(arr[k + 2], arr[k + 3]); }
        ctx.strokeStyle = 'rgba(' + CYAN + ',' + EDGE_ALPHA[i] + ')';
        ctx.stroke();
      }

      // scanner: beams to nearby nodes + reticle
      if (pw > 0.02) {
        ctx.beginPath();
        for (i = 0; i < nodes.length; i++) {
          var n0 = nodes[i];
          var ex = n0.x - ptr.x, ey = n0.y - ptr.y;
          if (ex * ex + ey * ey < R2 * 0.55) { ctx.moveTo(ptr.x, ptr.y); ctx.lineTo(n0.x, n0.y); }
        }
        ctx.strokeStyle = 'rgba(' + CYAN + ',' + (0.16 * pw).toFixed(3) + ')';
        ctx.stroke();

        var g = ctx.createRadialGradient(ptr.x, ptr.y, 0, ptr.x, ptr.y, R);
        g.addColorStop(0, 'rgba(' + CYAN + ',' + (0.09 * pw).toFixed(3) + ')');
        g.addColorStop(1, 'rgba(' + CYAN + ',0)');
        ctx.fillStyle = g;
        ctx.fillRect(ptr.x - R, ptr.y - R, R * 2, R * 2);

        var rr = 34;
        ctx.strokeStyle = 'rgba(' + CYAN + ',' + (0.5 * pw).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, rr, scanAngle, scanAngle + 1.1);
        ctx.moveTo(ptr.x + Math.cos(scanAngle + Math.PI) * rr, ptr.y + Math.sin(scanAngle + Math.PI) * rr);
        ctx.arc(ptr.x, ptr.y, rr, scanAngle + Math.PI, scanAngle + Math.PI + 1.1);
        ctx.stroke();
        ctx.strokeStyle = 'rgba(' + WARM + ',' + (0.35 * pw).toFixed(3) + ')';
        ctx.beginPath();
        ctx.arc(ptr.x, ptr.y, R * 0.62, -scanAngle * 0.6, -scanAngle * 0.6 + 0.5);
        ctx.stroke();
      }

      // pings
      for (i = 0; i < pings.length; i++) {
        var pg = pings[i];
        ctx.beginPath();
        ctx.arc(pg.x, pg.y, pg.r, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(' + WARM + ',' + (0.45 * (1 - pg.r / pg.max)).toFixed(3) + ')';
        ctx.stroke();
      }

      // nodes
      for (i = 0; i < nodes.length; i++) {
        var n = nodes[i];
        var e = n.glow + n.lit;
        var col = n.warm ? WARM : CYAN;
        if (e > 0.12) {
          ctx.beginPath();
          ctx.arc(n.x, n.y, n.r * 3 + e * 5, 0, Math.PI * 2);
          ctx.fillStyle = 'rgba(' + col + ',' + Math.min(0.22, e * 0.14).toFixed(3) + ')';
          ctx.fill();
        }
        ctx.beginPath();
        ctx.arc(n.x, n.y, n.r + e * 1.4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + col + ',' + Math.min(1, 0.5 + e * 0.6).toFixed(3) + ')';
        ctx.fill();
      }

      // pulses
      for (i = 0; i < pulses.length; i++) {
        var pl = pulses[i];
        var P = nodes[pl.a], Q = nodes[pl.b];
        if (!P || !Q) continue;
        var t = pl.t, t0 = Math.max(0, t - 0.22);
        var x = P.x + (Q.x - P.x) * t, y = P.y + (Q.y - P.y) * t;
        var x0 = P.x + (Q.x - P.x) * t0, y0 = P.y + (Q.y - P.y) * t0;
        var pc = pl.warm ? WARM : CYAN;
        var tail = ctx.createLinearGradient(x0, y0, x, y);
        tail.addColorStop(0, 'rgba(' + pc + ',0)');
        tail.addColorStop(1, 'rgba(' + pc + ',0.9)');
        ctx.strokeStyle = tail;
        ctx.lineWidth = 1.6;
        ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x, y); ctx.stroke();
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(x, y, 5, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(' + pc + ',0.16)'; ctx.fill();
        ctx.beginPath(); ctx.arc(x, y, 1.8, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(255,255,255,0.95)'; ctx.fill();
      }
    }

    function hud() {
      if (hudNodes) hudNodes.textContent = String(nodes.length);
      if (hudLinks) hudLinks.textContent = String(edges.length / 3);
    }

    function frame(now) {
      raf = 0;
      if (!running) return;
      var dt = lastT ? Math.min(3, (now - lastT) / 16.667) : 1;
      lastT = now;
      ptr.x += (ptr.tx - ptr.x) * Math.min(1, 0.2 * dt);
      ptr.y += (ptr.ty - ptr.y) * Math.min(1, 0.2 * dt);
      ptr.power += ((ptr.on ? 1 : 0) - ptr.power) * Math.min(1, 0.07 * dt);
      scanAngle += 0.035 * dt;
      step(dt);
      computeEdges();
      updatePulses(dt);
      draw();
      hudAcc += dt;
      if (hudAcc > 30) { hudAcc = 0; hud(); }
      raf = requestAnimationFrame(frame);
    }

    function sync() {
      var should = !reduce && inView && !doc.hidden;
      if (should && !running) {
        running = true; lastT = 0;
        raf = requestAnimationFrame(frame);
      } else if (!should && running) {
        running = false;
        if (raf) cancelAnimationFrame(raf);
        raf = 0;
        if (reduce) { ptr.power = 0; pulses.length = 0; pings.length = 0; computeEdges(); draw(); }
      }
    }

    // Pointer: scanner / gravity well
    window.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' || !running) return;
      var r = hero.getBoundingClientRect();
      var x = e.clientX - r.left, y = e.clientY - r.top;
      var inside = x >= 0 && y >= 0 && x <= r.width && y <= r.height;
      ptr.on = inside;
      if (inside) {
        ptr.tx = x; ptr.ty = y;
        if (!ptr.seen || ptr.power < 0.05) { ptr.x = x; ptr.y = y; ptr.seen = true; }
      }
    }, { passive: true });
    root.addEventListener('mouseleave', function () { ptr.on = false; });
    hero.addEventListener('pointerdown', function (e) {
      if (!running) return;
      var r = hero.getBoundingClientRect();
      if (pings.length > 4) pings.shift();
      pings.push({ x: e.clientX - r.left, y: e.clientY - r.top, r: 0, max: Math.max(W, H) * 0.55 });
    });

    // Visibility management
    if (hasIO) {
      new IntersectionObserver(function (entries) {
        inView = entries[entries.length - 1].isIntersecting;
        state.heroVisible = inView;
        sync();
      }, { threshold: 0 }).observe(hero);
    }
    doc.addEventListener('visibilitychange', sync);
    onReduceChange(function () { sync(); if (reduce) { computeEdges(); draw(); } });

    var resizeRaf = 0;
    function queueResize() {
      if (resizeRaf) return;
      resizeRaf = requestAnimationFrame(function () { resizeRaf = 0; resize(); });
    }
    if ('ResizeObserver' in window) new ResizeObserver(queueResize).observe(hero);
    else window.addEventListener('resize', queueResize, { passive: true });

    resize();
    hud();
    sync();
  }

  /* ------------------------------------------------------------------ */
  function init() {
    safe('reveals', reveals);
    safe('heroIntro', heroIntro);
    safe('rotator', rotator);
    safe('scrollFx', scrollFx);
    safe('navSpy', navSpy);
    safe('mobileNav', mobileNav);
    safe('magnetic', magnetic);
    safe('glowCards', glowCards);
    safe('tilt', tilt);
    safe('email', email);
    safe('network', network);
  }

  if (doc.readyState === 'loading') doc.addEventListener('DOMContentLoaded', init);
  else init();
})();
