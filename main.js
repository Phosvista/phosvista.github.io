/* PhosVista: one scroll story, drawn here with no libraries.
   Globe, flat map, the map taken apart, then ONE continuous camera zoom: one dot of the map, a city, the datacenter,
   in through one window, down the aisle, through a door to the office, onto one PC's task list, into the implant.
   Then the camera pulls back out to the globe, where beacons light up across the map.
   The scroll story runs only on screens without reduced motion (the same test as style.css); otherwise the page is a
   calm chapter list and the canvas draws one still frame behind the hero. */
(function () {
  'use strict';
  var reduce = !window.matchMedia('screen and (prefers-reduced-motion: no-preference)').matches;

  var reveals = document.querySelectorAll('.reveal');
  if ('IntersectionObserver' in window && !reduce) {
    var rio = new IntersectionObserver(function (en) {
      en.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); rio.unobserve(e.target); } });
    }, { threshold: 0.12 });
    reveals.forEach(function (el) { rio.observe(el); });
  } else reveals.forEach(function (el) { el.classList.add('in'); });

  story();

  function story() {
    var sec = document.getElementById('story'), cv = document.getElementById('story-canvas');
    if (!sec || !cv || !cv.getContext) return;
    var ctx = cv.getContext('2d');
    var steps = [].slice.call(sec.querySelectorAll('.step')), ticks = [].slice.call(sec.querySelectorAll('.rail a'));
    var nexts = steps.map(function (s) { return s.querySelector('.next'); });
    var hero = sec.querySelector('.story-hero'), stage = cv.parentNode, calm = reduce;
    var W = 0, H = 0, CX = 0, CY = 0, M = 0, LITE = false;
    var D2R = Math.PI / 180;
    /* stages: globe, flat, apart, the zoom (all the way into the implant), the pull back out to the globe.
       Q: the share of the scroll before the pull back (style.css makes the section longer by the same share, so the
       first eight chapters scroll exactly as far as before). HERO: where the hero has faded out. */
    var Q = 0.92, HERO = 0.035 * Q;
    var E = [0, 0.1 * Q, 0.2 * Q, 0.28 * Q, Q, 1];
    var LC = 32.6, LT = 0.3; /* the place the camera zooms into: East Africa */
    var MONO = '"Geist Mono", ui-monospace, monospace';

    function clamp(v, a, b) { return v < a ? a : v > b ? b : v; }
    function ease(x) { x = clamp(x, 0, 1); return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; }
    function sm(x) { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); }
    function lerp(a, b, t) { return a + (b - a) * t; }
    function local(p, i) { return clamp((p - E[i]) / (E[i + 1] - E[i]), 0, 1); }
    function wrap(d) { return ((d + 540) % 360) - 180; }
    function rnd(i) { var x = Math.sin(i * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
    function rrect(x, y, w, h, r) {
      ctx.beginPath(); ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.quadraticCurveTo(x + w, y, x + w, y + r);
      ctx.lineTo(x + w, y + h - r); ctx.quadraticCurveTo(x + w, y + h, x + w - r, y + h); ctx.lineTo(x + r, y + h);
      ctx.quadraticCurveTo(x, y + h, x, y + h - r); ctx.lineTo(x, y + r); ctx.quadraticCurveTo(x, y, x + r, y); ctx.closePath();
    }

    /* the camera: log zoom level L over the zoom stage. 0 = whole map, 3 = city, 6 = rack, 8.5 = inside one server */
    /* LS: the window fills the screen and we are inside the server. LI: the implant fills the screen. Set in size(). */
    var KEYS = [], LW = 6, LAS = 7, LA = 8, LS = 9, LI = 11;
    function zoomL(t) {
      for (var i = 1; i < KEYS.length; i++) if (t <= KEYS[i][0]) {
        var a = KEYS[i - 1], b = KEYS[i];
        return a[1] + (b[1] - a[1]) * ease((t - a[0]) / (b[0] - a[0]));
      }
      return KEYS.length ? KEYS[KEYS.length - 1][1] : 0;
    }

    /* ---- the world, as dots */
    var LAND = [
      [[-168, 66], [-162, 70], [-140, 70], [-125, 70], [-95, 72], [-80, 73], [-62, 66], [-55, 52], [-66, 45], [-76, 35], [-81, 25], [-82, 30], [-90, 29], [-97, 26], [-97, 20], [-90, 16], [-83, 9], [-78, 8], [-87, 13], [-105, 20], [-112, 30], [-118, 34], [-124, 40], [-124, 48], [-135, 58], [-152, 60], [-165, 62]],
      [[-52, 60], [-44, 60], [-20, 70], [-18, 80], [-40, 83], [-62, 81], [-72, 77], [-55, 68]],
      [[-78, 8], [-60, 10], [-50, 0], [-35, -6], [-40, -22], [-48, -28], [-58, -38], [-65, -42], [-68, -55], [-74, -50], [-72, -30], [-71, -18], [-77, -10], [-81, -4], [-78, 2]],
      [[-10, 36], [-9, 43], [-2, 44], [-5, 48], [0, 50], [5, 53], [8, 57], [5, 62], [15, 69], [28, 71], [40, 68], [60, 70], [80, 73], [105, 78], [140, 73], [160, 70], [180, 68], [178, 64], [163, 60], [156, 51], [142, 47], [135, 43], [129, 35], [122, 40], [121, 31], [118, 24], [110, 20], [106, 10], [100, 13], [103, 2], [98, 8], [97, 17], [92, 22], [88, 22], [80, 15], [77, 8], [73, 20], [66, 25], [57, 25], [50, 30], [56, 26], [59, 22], [52, 16], [44, 12], [38, 20], [33, 30], [35, 36], [27, 37], [26, 41], [20, 40], [15, 38], [18, 45], [12, 44], [8, 44], [3, 42], [0, 39], [-6, 36]],
      [[-17, 21], [-16, 14], [-12, 7], [-5, 5], [6, 4], [9, 4], [9, -1], [12, -6], [14, -17], [17, -29], [20, -35], [26, -34], [33, -27], [35, -20], [40, -15], [40, -5], [44, 2], [51, 12], [43, 11], [39, 17], [33, 28], [32, 31], [20, 32], [10, 37], [0, 36], [-6, 36], [-10, 30]],
      [[114, -22], [122, -17], [131, -11], [137, -12], [142, -11], [146, -19], [153, -26], [150, -37], [141, -38], [131, -31], [115, -34]],
      [[44, -25], [47, -25], [50, -15], [49, -12], [44, -17]],
      [[-6, 50], [2, 51], [0, 54], [-3, 58], [-6, 57]],
      [[130, 31], [135, 34], [141, 36], [142, 41], [140, 40], [132, 34]],
      [[95, 5], [106, -6], [115, -8], [118, -4], [110, -1], [103, 1]],
      [[109, 1], [117, 7], [119, 1], [116, -4], [111, -3]],
      [[167, -46], [174, -41], [178, -38], [173, -35], [170, -44]]
    ];
    function inPoly(x, y, poly) {
      var c = false;
      for (var i = 0, j = poly.length - 1; i < poly.length; j = i++) {
        var xi = poly[i][0], yi = poly[i][1], xj = poly[j][0], yj = poly[j][1];
        if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c;
      }
      return c;
    }
    var DOTS = [];
    for (var la = -60; la <= 82; la += 2.5) for (var lo = -180; lo < 180; lo += 2.5) {
      var isLand = false;
      for (var k = 0; !isLand && k < LAND.length; k++) if (inPoly(lo, la, LAND[k])) isLand = true;
      if (!isLand) continue;
      var dl = wrap(lo - LC);
      DOTS.push({ lon: lo, lat: la, dl: dl, tx: Math.floor((dl + 195) / 30), ty: Math.floor((90 - la + 15) / 30), h: rnd(DOTS.length) });
    }

    /* the one dot the story zooms into: the land dot nearest the pin */
    var TI = 0;
    (function () { var bd = 1e9; DOTS.forEach(function (q, i) { var d = (q.lon - LC) * (q.lon - LC) + (q.lat - LT) * (q.lat - LT); if (d < bd) { bd = d; TI = i; } }); })();
    /* back: only for the last chapter, the pull back out (0..1). Then p is the globe facing the zoom place, L the
       camera pulling back, and beacons light up across the map one by one. */
    function drawWorld(p, time, L, back) {
      var out = back !== undefined;
      var e0 = ease(local(p, 0)), e1 = ease(local(p, 1)), e2 = ease(local(p, 2));
      var fade = out ? 1 : 1 - sm((L - 1.9) / 0.9);
      if (fade <= 0) return;
      var pingK = out ? sm((back - 0.35) / 0.5) : 0, pings = [];
      var R = M * 0.34, Mw = Math.min(W * 0.92, H * 1.5), Mh = Mw / 2;
      var lam = LC - (1 - e0) * (140 + time * 6), phi0 = (1 - e0) * 18 * D2R;
      var cp = Math.cos(phi0), sp = Math.sin(phi0);
      var gap = Mw * 0.06;
      /* the pin, where it sits once the map is apart */
      var pinx = CX + (-0.5 * 30 / 180) * gap * 2.2 * e2, piny = CY - LT / 90 * Mh / 2;
      var Z = Math.exp(L), fling = ease(L / 1.4), pan = ease(L / 1.2);
      var heroDim = out ? sm((back - 0.1) / 0.35) : p < 0.03 * Q ? 0.55 + 0.45 * (p / (0.03 * Q)) : 1;
      var dot = Math.max(1.4, M / 420) * (1 + Math.min(L, 2.4) * 1.1);
      for (var i = 0; i < DOTS.length; i++) {
        var q = DOTS[i], la = q.lat * D2R;
        var dg = wrap(q.lon - lam) * D2R, cl = Math.cos(la), sl = Math.sin(la);
        var vis = sp * sl + cp * cl * Math.cos(dg);
        var x = lerp(CX + R * cl * Math.sin(dg), CX + q.dl / 180 * Mw / 2, e1);
        var y = lerp(CY - R * (cp * sl - sp * cl * Math.cos(dg)), CY - q.lat / 90 * Mh / 2, e1);
        var a = lerp(vis > 0 ? 0.35 + 0.65 * vis : 0, 0.9, e1);
        if (e2 > 0) {
          var tcx = (q.tx - 6.5) * 30 / 180, tcy = (q.ty - 3) / 3;
          x += tcx * gap * 2.2 * e2; y += tcy * gap * 1.4 * e2 - Math.sin((q.ty * 13 + q.tx) * 1.7) * gap * 0.4 * e2;
          if (!(q.tx === 6 && q.ty === 3) && fling > 0) { x += tcx * W * 1.2 * fling; y += tcy * H * fling; a *= 1 - fling; }
        }
        /* the camera: zoom about the pin, and bring the pin to the centre */
        x = pinx + (x - pinx) * Z + (CX - pinx) * pan;
        y = piny + (y - piny) * Z + (CY - piny) * pan;
        /* one dot blinks; the rest of the map goes, the dot stays blinking alone, and the camera zooms into it */
        var tgt = !out && i === TI && p > E[2], ds = dot;
        if (tgt) { var k2 = sm(L / 0.5); x = lerp(x, pinx + (CX - pinx) * pan, k2); y = lerp(y, piny + (CY - piny) * pan, k2); a = 1;
          a *= 1 - sm((L - 1.0) / 0.6); }
        else if (!out) a *= 1 - sm(L / 0.3); /* the rest of the map goes first, leaving the one dot */
        if (a < 0.02 || x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
        var ping = out && vis > 0.15 && rnd(i * 7 + 3) < 0.07 * pingK;
        ctx.globalAlpha = a * (tgt ? 1 : fade) * heroDim;
        ctx.fillStyle = tgt || ping ? '#ffc53d' : (q.h > 0.94 ? '#c9a8f5' : '#9db8f5');
        ctx.fillRect(x - ds / 2, y - ds / 2, ds, ds);
        if (ping) pings.push(x, y, rnd(i * 13 + 1));
        if (tgt) { /* the dot beacons: rings go out from it and fade, like a signal */
          var ba = (1 - sm((L - 0.8) / 0.4)) * heroDim; ctx.lineWidth = 1.5;
          for (var bk = 0; bk < 2; bk++) { var ph2 = ((time / 1.4) + bk * 0.5) % 1;
            ctx.globalAlpha = ba * (1 - ph2) * 0.9; ctx.strokeStyle = "#ffc53d";
            ctx.beginPath(); ctx.arc(x, y, ds * (0.8 + ph2 * 5), 0, 6.283); ctx.stroke(); } }
      }
      /* the beacons of the last chapter: rings go out from each lit dot, each on its own beat */
      if (pings.length) {
        ctx.strokeStyle = '#ffc53d'; ctx.lineWidth = 1.2;
        for (var pi = 0; pi < pings.length; pi += 3) {
          var ph3 = (time / 2.2 + pings[pi + 2] * 7) % 1;
          ctx.globalAlpha = heroDim * (1 - ph3) * 0.8;
          ctx.beginPath(); ctx.arc(pings[pi], pings[pi + 1], dot * (0.8 + ph3 * 6), 0, 6.283); ctx.stroke();
        }
      }
      ctx.globalAlpha = 1;
      var ring = (1 - e1) * fade * heroDim;
      if (ring > 0.01) {
        /* pulling back, the globe's ring scales with the camera like its dots */
        var rx = out ? pinx + (CX - pinx) * (Z + pan) : CX, ry = out ? piny + (CY - piny) * (Z + pan) : CY, rR = out ? R * Z : R;
        ctx.globalAlpha = ring;
        var g = ctx.createRadialGradient(rx - rR * 0.6, ry - rR * 0.7, 0, rx - rR * 0.6, ry - rR * 0.7, rR * 1.2);
        g.addColorStop(0, 'rgba(255,197,61,0.22)'); g.addColorStop(1, 'rgba(255,197,61,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(rx, ry, rR * 1.6, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(157,184,245,0.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(rx, ry, rR, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = 1;
      }
    }

    /* ---- the city: a dense isometric city at night that grows out of the map's dot. Roads with traffic,
       car parks, parks, office towers, and in the middle a datacenter. The camera flies into one of its windows. */
    var NB = 11, P = 4, MID = 5;
    var MAIN = { x: MID * P + 0.3, y: MID * P + 0.3, w: 2.4, d: 2.4, h: 9 };
    var CC = { x: MAIN.x + MAIN.w / 2, y: MAIN.y + MAIN.d / 2 };
    /* the datacenter facade is a grid of 0.36 x 0.4 glass modules; the window is module 3, row 15 */
    var DCM = { mw: 0.36, mh: 0.4, inset: 0.0225 };
    var WIN = { x0: MAIN.x + 3 * 0.36 + 0.0225, x1: MAIN.x + 4 * 0.36 - 0.0225, z0: 15 * 0.4 + 0.4 * 0.28, z1: 16 * 0.4 - 0.0225 }; /* the same glass as every other window */
    var LOTS = [], ITEMS = [], CARS = [];
    (function () {
      var palette = ['#8a9bb5', '#b8bcc6', '#3d5a8a', '#7a2f35', '#2f3a48', '#c9c2b0', '#4a5f50', '#a0702e'];
      function pcar(x, y, ax, i) { ITEMS.push({ t: 'car', x: x, y: y, ax: ax, dir: 1, col: palette[i % palette.length], parked: 1, key: x + y }); }
      for (var bx = 0; bx < NB; bx++) for (var by = 0; by < NB; by++) {
        var x0 = bx * P, y0 = by * P, r = rnd(bx * 31 + by * 7 + 5), seed = bx * 97 + by * 13;
        var fixed = { '5,5': 'dc', '5,6': 'lot', '6,5': 'park', '4,6': 'food', '6,6': 'food', '3,4': 'hosp', '8,7': 'hosp', '6,3': 'fuel', '2,8': 'fuel' };
        var kind = fixed[bx + ',' + by] || (r < 0.08 ? 'park' : r < 0.17 ? 'lot' : r < 0.27 ? 'food' : 'b');
        LOTS.push({ k: kind, x: x0, y: y0 });
        if (kind === 'lot') {
          for (var row = 0; row < 3; row++) for (var col = 0; col < 7; col++)
            if (rnd(seed + row * 9 + col) > 0.3) pcar(x0 + 0.35 + col * 0.38, y0 + 0.45 + row * 1.05, 1, seed + row * 9 + col);
        } else if (kind === 'park') {
          for (var t = 0; t < 14; t++) {
            var tx = x0 + 0.3 + rnd(seed + t) * 2.4, ty = y0 + 0.3 + rnd(seed + t + 50) * 2.4;
            ITEMS.push({ t: 'tree', x: tx, y: ty, r: 0.18 + rnd(seed + t + 9) * 0.14, key: tx + ty });
          }
        } else if (kind === 'b') {
          /* the earlier look: separate buildings on their own lots, two by two, taller toward the middle */
          var dist = Math.hypot(x0 + 1.5 - CC.x, y0 + 1.5 - CC.y), tall = 1 + 1.4 * Math.exp(-dist * dist / 140);
          for (var j = 0; j < 4; j++) {
            var rr = rnd(seed * 3 + j), w = 1.1 + rnd(seed + j * 7) * 0.2, d = 1.1 + rnd(seed + j * 11) * 0.2;
            var x = x0 + (j % 2) * 1.55 + (1.45 - w) / 2, y = y0 + Math.floor(j / 2) * 1.55 + (1.45 - d) / 2;
            ITEMS.push({ t: 'b', x: x, y: y, w: w, d: d, h: (0.6 + rr * rr * 3.2) * tall, tex: rnd(seed + j * 5) > 0.6 ? 1 : 0, off: rnd(seed + j) * 120,
              roof: rnd(seed + j + 77) > 0.45, key: x + w / 2 + y + d / 2 });
          }
        } else if (kind === 'food') {
          /* a row of places to eat: low, lit shop fronts, awnings, glowing signs, tables outside */
          var cols = ['#d9473f', '#2fa39a', '#e08a2c', '#7a5ad8'];
          for (var f = 0; f < 3; f++) {
            var fx = x0 + 0.15 + f * 0.95;
            ITEMS.push({ t: 'food', x: fx, y: y0 + 0.4, w: 0.85, d: 1.2, h: 0.45 + rnd(seed + f) * 0.15, col: cols[(seed + f) % 4], key: fx + 0.42 + y0 + 1 });
          }
          for (var tb = 0; tb < 6; tb++) ITEMS.push({ t: 'table', x: x0 + 0.35 + tb * 0.45, y: y0 + 1.95 + (tb % 2) * 0.25, key: x0 + 0.35 + tb * 0.45 + y0 + 2 });
          for (var pc = 0; pc < 5; pc++) if (rnd(seed + pc) > 0.3) pcar(x0 + 0.35 + pc * 0.55, y0 + 2.6, 1, seed + pc);
        } else if (kind === 'hosp') {
          ITEMS.push({ t: 'hosp', x: x0 + 0.2, y: y0 + 0.2, w: 2.6, d: 1.7, h: 2.0, key: x0 + 1.5 + y0 + 1.05 });
          ITEMS.push({ t: 'car', x: x0 + 0.6, y: y0 + 2.45, ax: 0, dir: 1, col: '#f2f2f2', amb: 1, key: x0 + 0.6 + y0 + 2.45 });
          ITEMS.push({ t: 'car', x: x0 + 1.4, y: y0 + 2.45, ax: 0, dir: 1, col: '#f2f2f2', amb: 1, key: x0 + 1.4 + y0 + 2.45 });
          for (var hp2 = 0; hp2 < 4; hp2++) pcar(x0 + 2.0 + hp2 * 0.25, y0 + 2.5, 1, seed + hp2);
        } else if (kind === 'fuel') {
          ITEMS.push({ t: 'fuel', x: x0 + 0.4, y: y0 + 0.5, key: x0 + 1.5 + y0 + 1.3 });
          ITEMS.push({ t: 'b', x: x0 + 1.9, y: y0 + 1.9, w: 0.9, d: 0.8, h: 0.4, tex: 0, off: seed, roof: false, key: x0 + 2.35 + y0 + 2.3 });
        } else if (kind === 'dc') {
          ITEMS.push({ t: 'dc', key: CC.x + CC.y });
        }
      }
      for (var ax = 0; ax < 2; ax++) for (var k = 0; k < NB - 1; k++) for (var lane = -1; lane <= 1; lane += 2)
        for (var c = 0; c < 3; c++) {
          var id = ax * 1000 + k * 10 + (lane + 1) * 2 + c;
          CARS.push({ ax: ax, line: k * P + 3.5 + lane * 0.2, dir: lane, base: rnd(id) * NB * P, v: 0.9 + rnd(id + 7) * 0.8, col: palette[id % palette.length] });
        }
      ITEMS.forEach(function (it) {
        var cx = it.w ? it.x + it.w / 2 : it.t === 'dc' ? CC.x : it.x, cy = it.d ? it.y + it.d / 2 : it.t === 'dc' ? CC.y : it.y;
        it.dist = Math.hypot(cx - CC.x, cy - CC.y);
      });
    })();
    var C30 = Math.cos(Math.PI / 6), view = { s: 10, ox: 0, oy: 0 };
    function iso(x, y, z) { return [view.ox + (x - y) * C30 * view.s, view.oy + (x + y) * 0.5 * view.s - z * view.s]; }
    function poly(pts, fill, stroke) {
      ctx.beginPath(); ctx.moveTo(pts[0][0], pts[0][1]);
      for (var i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
      ctx.closePath();
      if (fill) { ctx.fillStyle = fill; ctx.fill(); }
      if (stroke) { ctx.strokeStyle = stroke; ctx.stroke(); }
    }
    function shade(hex, f) {
      var n = parseInt(hex.slice(1), 16);
      return 'rgb(' + Math.round(clamp(((n >> 16) & 255) * f, 0, 255)) + ',' + Math.round(clamp(((n >> 8) & 255) * f, 0, 255)) + ',' + Math.round(clamp((n & 255) * f, 0, 255)) + ')';
    }
    function box(x, y, z, w, d, h, col, edge) {
      ctx.lineWidth = 1;
      poly([iso(x, y + d, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x, y + d, z + h)], shade(col, 0.8), edge);
      poly([iso(x + w, y, z), iso(x + w, y + d, z), iso(x + w, y + d, z + h), iso(x + w, y, z + h)], shade(col, 0.6), edge);
      poly([iso(x, y, z + h), iso(x + w, y, z + h), iso(x + w, y + d, z + h), iso(x, y + d, z + h)], shade(col, 1.25), edge);
    }
    function cityScale(L) { return M / 30 * Math.exp(L - 3); }
    function setCityView(L) {
      view.s = cityScale(L); view.ox = 0; view.oy = 0;
      var anchor = iso((WIN.x0 + WIN.x1) / 2, MAIN.y + MAIN.d, (WIN.z0 + WIN.z1) / 2);
      view.ox = CX - anchor[0]; view.oy = CY - anchor[1];
    }
    function windowQuad() {
      var fy = MAIN.y + MAIN.d;
      return [iso(WIN.x0, fy, WIN.z0), iso(WIN.x1, fy, WIN.z0), iso(WIN.x1, fy, WIN.z1), iso(WIN.x0, fy, WIN.z1)];
    }

    /* facade textures, made once: offices (warm, cool), flats, and the datacenter's glass with racks behind it */
    var TEX = null;
    function makeTex() {
      function canvasOf(n, draw) { var c = document.createElement('canvas'); c.width = n; c.height = n; draw(c.getContext('2d'), n); return ctx.createPattern(c, 'repeat'); }
      /* the earlier curtain wall: transparent, so the building's own shaded face shows between the panes */
      function office(kind) {
        return canvasOf(128, function (x, n) {
          for (var j = 0; j < n / 8; j++) for (var i = 0; i < n / 8; i++) {
            var v = rnd(i * 131 + j * 17 + kind * 999);
            x.fillStyle = v > 0.7 ? (kind === 1 ? 'rgba(214,228,255,0.8)' : 'rgba(255,197,61,0.75)') : 'rgba(120,150,255,0.16)';
            x.fillRect(i * 8 + 1, j * 8 + 1.4, 6, 5.5);
          }
        });
      }
      TEX = [office(0), office(1), office(2), canvasOf(64, function (x, n) {
        /* 4 x 4 window modules of 16 texels: a concrete band between floors, a frame, tinted glass with a soft
           sky reflection, and here and there an office with its lights on. No status lights: real windows. */
        x.fillStyle = '#2a303c'; x.fillRect(0, 0, n, n);
        for (var j = 0; j < 4; j++) for (var i = 0; i < 4; i++) {
          var px = i * 16 + 1.5, py = j * 16 + 1, lit = rnd(i * 37 + j * 11 + 5) > 0.55;
          var gr = x.createLinearGradient(px, py, px + 13, py + 11);
          if (lit) { gr.addColorStop(0, '#3b4a63'); gr.addColorStop(1, '#26324a'); }
          else { gr.addColorStop(0, '#1c2b44'); gr.addColorStop(1, '#0e1626'); }
          x.fillStyle = gr; x.fillRect(px, py, 13, 11);
          if (lit) { x.fillStyle = 'rgba(255,226,170,0.35)'; x.fillRect(px, py, 13, 1.2); }
          x.fillStyle = 'rgba(200,220,255,0.10)'; x.beginPath(); x.moveTo(px + 3, py); x.lineTo(px + 7, py); x.lineTo(px + 2, py + 11); x.lineTo(px, py + 11); x.lineTo(px, py + 4); x.fill();
          x.fillStyle = '#39414f'; x.fillRect(px + 6.2, py, 0.8, 11);
        }
      })];
    }
    /* fill one face with a texture. face F runs along +x at y = y0, face S along +y at x = x0 */
    function faceTex(face, x0, y0, z0, len, h, pat, off, kx, kz) {
      var s = view.s, o = iso(x0, y0, z0);
      ctx.save();
      ctx.transform(face === 'F' ? C30 * s * kx : -C30 * s * kx, 0.5 * s * kx, 0, -s * kz, o[0], o[1]);
      ctx.translate(-off, 0);
      ctx.fillStyle = pat; ctx.fillRect(off, 0, len / kx, h / kz);
      ctx.restore();
    }
    function onScreen(p, r) { return p[0] > -r && p[0] < W + r && p[1] > -r && p[1] < H + r; }
    function drawBldg(b, g) {
      var h = b.h * g, x = b.x, y = b.y, w = b.w, d = b.d, s = view.s;
      if (h < 0.02 || !onScreen(iso(x + w / 2, y + d / 2, h / 2), (w + d + h) * s)) return;
      box(x, y, 0, w, d, h, '#171a24', 'rgba(157,184,245,0.2)');
      /* phones: window textures only on the buildings near the datacenter (or once they are large); a textured face is
         a transformed pattern fill, the costliest thing in the city */
      if (h > 0.5 && (!LITE || b.dist < 9 || s > 14)) {
        faceTex('F', x, y + d, 0.2, w, h - 0.28, TEX[b.tex], b.off, 0.34 / 8, 0.42 / 8);
        faceTex('S', x + w, y, 0.2, d, h - 0.28, TEX[b.tex], b.off + 37, 0.34 / 8, 0.42 / 8);
        poly([iso(x + w, y, 0), iso(x + w, y + d, 0), iso(x + w, y + d, h), iso(x + w, y, h)], 'rgba(0,0,0,0.25)');
      }
      if (b.roof && g > 0.98 && (!LITE || s > 10)) box(x + w * 0.3, y + d * 0.3, h, w * 0.3, d * 0.3, 0.22, '#20232e', 'rgba(157,184,245,0.18)');
    }
    /* a place to eat: lit shop front, a coloured awning, a glowing sign on the roof */
    function drawFood(b, time) {
      var x = b.x, y = b.y, w = b.w, d = b.d, h = b.h, s = view.s, fy = y + d;
      if (!onScreen(iso(x + w / 2, y + d / 2, h), 3 * s)) return;
      box(x, y, 0, w, d, h, '#262019', 'rgba(255,214,140,0.2)');
      poly([iso(x + 0.06, fy, 0.03), iso(x + w - 0.06, fy, 0.03), iso(x + w - 0.06, fy, h * 0.6), iso(x + 0.06, fy, h * 0.6)], 'rgba(255,214,150,0.75)');
      poly([iso(x, fy, h * 0.62), iso(x + w, fy, h * 0.62), iso(x + w, fy + 0.18, h * 0.48), iso(x, fy + 0.18, h * 0.48)], b.col);
      var sg = 0.75 + 0.25 * Math.sin(time * 2 + x);
      box(x + w * 0.25, y + d * 0.6, h, w * 0.5, 0.06, 0.16, b.col, null);
      var sp = iso(x + w / 2, y + d * 0.63, h + 0.08);
      ctx.fillStyle = 'rgba(255,240,200,' + (0.5 * sg) + ')'; ctx.fillRect(sp[0] - w * s * 0.18, sp[1] - s * 0.03, w * s * 0.36, s * 0.06);
    }
    function drawTable(t, s) {
      var p = iso(t.x, t.y, 0.12);
      if (!onScreen(p, 2 * s) || s < 5) return;
      ctx.fillStyle = '#d9d3c4'; ctx.beginPath(); ctx.ellipse(p[0], p[1], 0.12 * s, 0.06 * s, 0, 0, 6.283); ctx.fill();
      var um = iso(t.x, t.y, 0.42); ctx.fillStyle = '#e0a84a'; ctx.beginPath(); ctx.ellipse(um[0], um[1], 0.2 * s, 0.1 * s, 0, 0, 6.283); ctx.fill();
    }
    /* a hospital: pale block, blue lit wards, a red cross and a helipad on the roof, an emergency sign */
    function drawHosp(b, g, time) {
      var x = b.x, y = b.y, w = b.w, d = b.d, h = b.h * g, s = view.s, fy = y + d;
      if (h < 0.02 || !onScreen(iso(x + w / 2, y + d / 2, h / 2), (w + d + h) * s)) return;
      box(x, y, 0, w, d, h, '#8e96a6', 'rgba(220,230,255,0.35)');
      if (h > 0.5) {
        faceTex('F', x, fy, 0.2, w, h - 0.3, TEX[1], 11, 0.34 / 8, 0.42 / 8);
        faceTex('S', x + w, y, 0.2, d, h - 0.3, TEX[1], 53, 0.34 / 8, 0.42 / 8);
      }
      if (g < 0.98) return;
      poly([iso(x + 0.9, fy, 0.02), iso(x + 1.7, fy, 0.02), iso(x + 1.7, fy, 0.35), iso(x + 0.9, fy, 0.35)], 'rgba(230,240,255,0.85)');
      poly([iso(x + 0.85, fy, 0.4), iso(x + 1.75, fy, 0.4), iso(x + 1.75, fy, 0.52), iso(x + 0.85, fy, 0.52)], '#e5484d');
      var hc = iso(x + 1.9, y + d / 2, h);
      ctx.strokeStyle = '#e8e8e8'; ctx.lineWidth = Math.max(1, s * 0.03);
      ctx.beginPath(); ctx.ellipse(hc[0], hc[1], 0.5 * s * C30 * 1.2, 0.5 * s * 0.6, 0, 0, 6.283); ctx.stroke(); ctx.lineWidth = 1;
      if (s > 8) { ctx.fillStyle = '#e8e8e8'; ctx.font = '700 ' + s * 0.45 + 'px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText('H', hc[0], hc[1]); }
      var cx = x + 0.7, cy = y + d / 2;
      poly([iso(cx - 0.35, cy - 0.1, h + 0.01), iso(cx + 0.35, cy - 0.1, h + 0.01), iso(cx + 0.35, cy + 0.1, h + 0.01), iso(cx - 0.35, cy + 0.1, h + 0.01)], '#e5484d');
      poly([iso(cx - 0.1, cy - 0.35, h + 0.01), iso(cx + 0.1, cy - 0.35, h + 0.01), iso(cx + 0.1, cy + 0.35, h + 0.01), iso(cx - 0.1, cy + 0.35, h + 0.01)], '#e5484d');
    }
    /* a fuel station: a bright canopy on posts over the pumps */
    function drawFuel(b, s, time) {
      var x = b.x, y = b.y;
      if (!onScreen(iso(x + 0.8, y + 0.6, 0.4), 3 * s)) return;
      for (var i = 0; i < 3; i++) box(x + 0.25 + i * 0.5, y + 0.55, 0, 0.1, 0.2, 0.22, '#c33b3b', null);
      [[0.1, 0.2], [1.4, 0.2], [0.1, 1.0], [1.4, 1.0]].forEach(function (q) { box(x + q[0], y + q[1], 0, 0.05, 0.05, 0.5, '#9aa0aa', null); });
      poly([iso(x, y, 0.5), iso(x + 1.6, y, 0.5), iso(x + 1.6, y + 1.3, 0.5), iso(x, y + 1.3, 0.5)], '#e9edf3', 'rgba(255,255,255,0.6)');
      poly([iso(x, y + 1.3, 0.5), iso(x + 1.6, y + 1.3, 0.5), iso(x + 1.6, y + 1.3, 0.6), iso(x, y + 1.3, 0.6)], '#2f6fd6');
      poly([iso(x + 1.6, y, 0.5), iso(x + 1.6, y + 1.3, 0.5), iso(x + 1.6, y + 1.3, 0.6), iso(x + 1.6, y, 0.6)], '#24569f');
    }
    function drawCar(x, y, ax, dir, col, s) {
      var l = 0.42, wd = 0.2, bw = ax ? wd : l, bd = ax ? l : wd;
      if ((LITE && s < 7) || !onScreen(iso(x, y, 0), 2 * s)) return; /* phones: cars are 2-3 px then, 6 fills each */
      box(x - bw / 2, y - bd / 2, 0.03, bw, bd, 0.08, col, null);
      box(x - bw * 0.36, y - bd * 0.36, 0.11, bw * 0.72, bd * 0.72, 0.06, shade(col, 0.55), null);
      if (s < 6) return;
      var fx = ax ? x : x + dir * l / 2, fy = ax ? y + dir * l / 2 : y, bx2 = ax ? x : x - dir * l / 2, by2 = ax ? y - dir * l / 2 : y;
      var hp = iso(fx, fy, 0.08), tp = iso(bx2, by2, 0.08), r = Math.max(1, s * 0.035);
      ctx.fillStyle = '#fff2c4'; ctx.fillRect(hp[0] - r, hp[1] - r, 2 * r, 2 * r);
      ctx.fillStyle = '#ff3b3b'; ctx.fillRect(tp[0] - r * 0.8, tp[1] - r * 0.8, 1.6 * r, 1.6 * r);
    }
    function drawTree(t, s) {
      var b = iso(t.x, t.y, 0), top = iso(t.x, t.y, t.r * 2.2);
      if ((LITE && s < 5) || !onScreen(b, 3 * s)) return;
      ctx.strokeStyle = '#2a2018'; ctx.lineWidth = Math.max(1, s * 0.04);
      ctx.beginPath(); ctx.moveTo(b[0], b[1]); ctx.lineTo(top[0], top[1]); ctx.stroke(); ctx.lineWidth = 1;
      ctx.fillStyle = '#16301f'; ctx.beginPath(); ctx.ellipse(top[0], top[1], t.r * s * 1.1, t.r * s, 0, 0, 6.283); ctx.fill();
      ctx.fillStyle = '#1f4029'; ctx.beginPath(); ctx.ellipse(top[0] - t.r * s * 0.25, top[1] - t.r * s * 0.3, t.r * s * 0.6, t.r * s * 0.5, 0, 0, 6.283); ctx.fill();
    }
    function drawDC(g, time) {
      var X = MAIN.x, Y = MAIN.y, Wd = MAIN.w, Dp = MAIN.d, h = MAIN.h * g, s = view.s, fy = Y + Dp;
      if (h < 0.02) return;
      faceTex('F', X, fy, 0, Wd, h, TEX[3], 0, DCM.mw / 16, DCM.mh / 16);
      faceTex('S', X + Wd, Y, 0, Dp, h, TEX[3], 0, DCM.mw / 16, DCM.mh / 16);
      poly([iso(X + Wd, Y, 0), iso(X + Wd, fy, 0), iso(X + Wd, fy, h), iso(X + Wd, Y, h)], 'rgba(0,0,0,0.3)');
      /* close up, every window on both faces is drawn sharp (a magnified texture blurs): frame, two panes,
         a sky reflection, lit offices. The side face is shaded after. */
      if (s > (LITE ? 110 : 40) && g > 0.99) { /* phones: the texture until very close (fewer windows on screen then) */
        var FP = function (f, u, z) { return f ? iso(X + Wd, Y + u, z) : iso(X + u, fy, z); };
        for (var f = 0; f < 2; f++) for (var c = 0; c < 7; c++) for (var r = 0; r < 22; r++) {
          var x0 = c * DCM.mw, z0 = r * DCM.mh;
          if (x0 + DCM.mw > (f ? Dp : Wd) + 1e-6) continue;
          var pts = [FP(f, x0, z0), FP(f, x0 + DCM.mw, z0), FP(f, x0 + DCM.mw, z0 + DCM.mh), FP(f, x0, z0 + DCM.mh)];
          if (!onScreen(pts[0], DCM.mw * s * 2)) continue;
          poly(pts, '#2a303c');
          var a0 = x0 + DCM.inset, a1 = x0 + DCM.mw - DCM.inset, b0 = z0 + DCM.mh * 0.28, b1 = z0 + DCM.mh - DCM.inset;
          /* flat glass colours (a new gradient for each of ~300 windows, every frame, was the heaviest part on phones) */
          var lit = rnd(c * 37 + r * 11 + 5 + f * 501) > 0.55;
          poly([FP(f, a0, b0), FP(f, a1, b0), FP(f, a1, b1), FP(f, a0, b1)], lit ? '#303e57' : '#152036');
          if (lit) poly([FP(f, a0, b1 - 0.025), FP(f, a1, b1 - 0.025), FP(f, a1, b1), FP(f, a0, b1)], 'rgba(255,226,170,0.35)');
          var w = a1 - a0, hh = b1 - b0;
          if (!LITE) poly([FP(f, a0 + w * 0.22, b1), FP(f, a0 + w * 0.5, b1), FP(f, a0 + w * 0.12, b0), FP(f, a0, b0), FP(f, a0, b0 + hh * 0.6)], 'rgba(200,220,255,0.08)');
          var m = a0 + w * 0.48;
          poly([FP(f, m, b0), FP(f, m + 0.012, b0), FP(f, m + 0.012, b1), FP(f, m, b1)], '#39414f');
        }
        poly([iso(X + Wd, Y, 0), iso(X + Wd, fy, 0), iso(X + Wd, fy, h), iso(X + Wd, Y, h)], 'rgba(0,0,0,0.3)');
      }
      /* the one window we fly through: brighter, the aisle lights behind it */
      if (g > 0.99) poly(windowQuad(), 'rgba(170,200,255,0.22)');
      /* roof: cooling units, the datacenter's tell */
      poly([iso(X, Y, h), iso(X + Wd, Y, h), iso(X + Wd, fy, h), iso(X, fy, h)], '#252b39', 'rgba(157,184,245,0.3)');
      if (g > 0.98) for (var i = 0; i < 2; i++) for (var j = 0; j < 2; j++) {
        var ux = X + 0.25 + i * 1.1, uy = Y + 0.25 + j * 1.1;
        box(ux, uy, h, 0.85, 0.85, 0.3, '#3a4152', 'rgba(157,184,245,0.2)');
        var fc = iso(ux + 0.42, uy + 0.42, h + 0.3), spin = time * 6 + i + j;
        ctx.fillStyle = '#1a1e27'; ctx.beginPath(); ctx.ellipse(fc[0], fc[1], 0.3 * s * C30 * 1.2, 0.3 * s * 0.6, 0, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(157,184,245,0.4)'; ctx.beginPath();
        for (var bl = 0; bl < 3; bl++) { var an = spin + bl * 2.094; ctx.moveTo(fc[0], fc[1]); ctx.lineTo(fc[0] + Math.cos(an) * 0.28 * s * C30 * 1.2, fc[1] + Math.sin(an) * 0.28 * s * 0.6); }
        ctx.stroke();
      }
      if (g > 0.99) { var m1 = iso(X + 0.1, Y + 0.1, h + 0.9), m0 = iso(X + 0.1, Y + 0.1, h);
        ctx.strokeStyle = 'rgba(237,237,239,0.6)'; ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke();
        ctx.fillStyle = Math.sin(time * 3) > 0 ? '#ff5a5f' : '#5a1f22'; ctx.beginPath(); ctx.arc(m1[0], m1[1], Math.max(1.5, s * 0.05), 0, 6.283); ctx.fill(); }
    }
    function drawCity(p, time, L) {
      var a = sm((L - 0.85) / 0.3);
      if (a <= 0 || L > LW + 0.3) return;
      if (!TEX) makeTex();
      setCityView(L);
      var s = view.s, rr = ease((L - 0.9) / 1.5) * 34 + 0.5, ext = NB * P, c0 = iso(CC.x, CC.y, 0);
      ctx.save(); ctx.globalAlpha = a;
      /* the ground grows out of the dot */
      ctx.save();
      ctx.beginPath(); ctx.ellipse(c0[0], c0[1], 1.414 * rr * C30 * s, 0.707 * rr * s, 0, 0, 6.283); ctx.clip();
      poly([iso(-0.6, -0.6, 0), iso(ext, -0.6, 0), iso(ext, ext, 0), iso(-0.6, ext, 0)], '#0b0e14');
      LOTS.forEach(function (lt) {
        var x0 = lt.x, y0 = lt.y;
        if (!onScreen(iso(x0 + 1.5, y0 + 1.5, 0), 4 * s)) return;
        poly([iso(x0, y0, 0), iso(x0 + 3, y0, 0), iso(x0 + 3, y0 + 3, 0), iso(x0, y0 + 3, 0)], '#1a1e27', 'rgba(157,184,245,0.12)');
        if (lt.k === 'lot' || lt.k === 'dc') {
          poly([iso(x0 + 0.12, y0 + 0.12, 0), iso(x0 + 2.88, y0 + 0.12, 0), iso(x0 + 2.88, y0 + 2.88, 0), iso(x0 + 0.12, y0 + 2.88, 0)], lt.k === 'dc' ? '#20242d' : '#12151c');
          if (lt.k === 'lot' && s > 4) {
            ctx.strokeStyle = 'rgba(230,230,240,0.3)'; ctx.beginPath();
            for (var row = 0; row < 3; row++) for (var col = 0; col <= 7; col++) {
              var q1 = iso(x0 + 0.16 + col * 0.38, y0 + 0.2 + row * 1.05, 0), q2 = iso(x0 + 0.16 + col * 0.38, y0 + 0.7 + row * 1.05, 0);
              ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]);
            }
            ctx.stroke();
          }
          if (lt.k === 'dc') { ctx.setLineDash([Math.max(2, s * 0.08), Math.max(2, s * 0.05)]); poly([iso(x0 + 0.08, y0 + 0.08, 0), iso(x0 + 2.92, y0 + 0.08, 0), iso(x0 + 2.92, y0 + 2.92, 0), iso(x0 + 0.08, y0 + 2.92, 0)], null, 'rgba(200,210,230,0.45)'); ctx.setLineDash([]); }
        } else if (lt.k === 'park') {
          poly([iso(x0 + 0.1, y0 + 0.1, 0), iso(x0 + 2.9, y0 + 0.1, 0), iso(x0 + 2.9, y0 + 2.9, 0), iso(x0 + 0.1, y0 + 2.9, 0)], '#0f1c15');
        }
      });
      /* lane markings and street lights */
      if (s > 3) {
        ctx.strokeStyle = 'rgba(255,214,140,0.35)'; ctx.lineWidth = Math.max(1, s * 0.02); ctx.setLineDash([s * 0.25, s * 0.3]); ctx.beginPath();
        for (var k = 0; k < NB - 1; k++) {
          var u = k * P + 3.5, a1 = iso(u, -0.6, 0), a2 = iso(u, ext, 0), b1 = iso(-0.6, u, 0), b2 = iso(ext, u, 0);
          ctx.moveTo(a1[0], a1[1]); ctx.lineTo(a2[0], a2[1]); ctx.moveTo(b1[0], b1[1]); ctx.lineTo(b2[0], b2[1]);
        }
        ctx.stroke(); ctx.setLineDash([]); ctx.lineWidth = 1;
        for (var ix = 0; ix < NB - 1; ix++) for (var iy = 0; iy < NB - 1; iy++) {
          var lp = iso(ix * P + 3.05, iy * P + 3.05, 0);
          if (!onScreen(lp, 2 * s)) continue;
          ctx.fillStyle = 'rgba(255,200,120,0.045)'; ctx.beginPath(); ctx.ellipse(lp[0], lp[1], 0.55 * s * C30 * 1.4, 0.7 * s * 0.7, 0, 0, 6.283); ctx.fill();
        }
      }
      ctx.restore();
      /* everything that stands, back to front: buildings, the datacenter, trees, cars (parked and moving) */
      var list = ITEMS.slice();
      if (!LITE || s > 6) CARS.forEach(function (c) { /* phones: moving cars only once they are big enough to see */
        var pos = ((c.base + c.dir * c.v * time) % ext + ext) % ext;
        var x = c.ax ? c.line : pos, y = c.ax ? pos : c.line;
        list.push({ t: 'car', x: x, y: y, ax: c.ax, dir: c.dir, col: c.col, key: x + y, dist: Math.hypot(x - CC.x, y - CC.y) });
      });
      list.sort(function (A, B) { return A.key - B.key; });
      for (var i = 0; i < list.length; i++) {
        var it = list[i], g = ease((rr - it.dist) / 3);
        if (g <= 0) continue;
        if (it.t === 'b') drawBldg(it, g);
        else if (it.t === 'dc') drawDC(ease(rr / 2.5), time);
        else if (it.t === 'hosp') drawHosp(it, g, time);
        else if (g > 0.9 && it.t === 'food') drawFood(it, time);
        else if (g > 0.9 && it.t === 'fuel') drawFuel(it, s, time);
        else if (g > 0.9 && it.t === 'table') drawTable(it, s);
        else if (g > 0.9 && it.t === 'tree') drawTree(it, s);
        else if (g > 0.9 && it.t === 'car') drawCar(it.x, it.y, it.ax, it.dir, it.col, s);
      }
      /* the seed: the map's dot, still glowing while the city grows out of it */
      var seedA = 1 - sm((L - 1.0) / 0.6);
      if (seedA > 0) { ctx.globalAlpha = seedA; ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.arc(c0[0], c0[1], 5, 0, 6.283); ctx.fill(); }
      ctx.restore();
    }

    /* ---- inside the server: its services, seen through the window as the camera flies in */
    var TASKS = [['System', 4], ['svchost.exe', 812], ['lsass.exe', 688], ['services.exe', 672], ['w3wp.exe', 3120], ['sqlservr.exe', 2244],
      ['dns.exe', 1908], ['sysupdate.exe', 4412, 1], ['spoolsv.exe', 1532], ['taskhostw.exe', 3876], ['explorer.exe', 5012]];
    var BAD = 7;
    var G = null; /* the task manager layout, in "inside" coordinates (1 unit = 1 screen px once we are inside) */
    /* phones: the office PC is a normal landscape monitor, so its screen is not the phone's tall shape.
       The screen is W wide and 0.66 W tall, its centre at viewCY(). Desktops: the screen is the viewport. */
    function viewCY() { return W < 700 ? H - W * 0.33 : CY; }
    function layout() {
      var small = W < 700, VW = small ? 1000 : W, VH = small ? 660 : H, vcx = small ? 500 : CX, vcy = small ? 330 : CY;
      var gw = small ? VW * 0.94 : Math.min(W * 0.56, 900), rh = small ? VH / 22.6 : clamp(H * 0.026, 18, 26);
      var ph = rh * 6.5, hdr = rh * 3.4, gh = hdr + TASKS.length * rh + ph + rh * 0.6;
      var gx0 = vcx - gw / 2, gy0 = vcy - gh / 2 + (small ? rh * 0.5 : -H * 0.05), top = gy0 + hdr;
      var pv = { x: gx0 + rh * 0.5, y: top + (BAD + 1) * rh + rh * 0.15, w: gw - rh, h: ph - rh * 0.3 };
      var k = small ? W * 0.98 / VW : 1, oy = viewCY();
      var real = small ? { x: CX + (pv.x - vcx) * k, y: oy + (pv.y - vcy) * k, w: pv.w * k, h: pv.h * k } : pv;
      G = { phone: false, small: small, k: k, vcx: vcx, vcy: vcy, gw: gw, gh: gh, rh: rh, ph: ph, gx0: gx0, gy0: gy0, top: top, pv: pv, pos: { implant: real } };
    }
    function inside(L) {
      /* camera inside the server: scale S, looking at focus F (moves onto the implant at the end) */
      var S = Math.exp(L - LS), b = G.pos.implant, u = ease((L - LS - 0.05) / (LI - LS - 0.05));
      return { S: S, fx: lerp(CX, b.x + b.w / 2, u), fy: lerp(viewCY(), b.y + b.h / 2, u), u: u };
    }

    /* ---- behind the window: a datacenter aisle in true perspective. Rows of racks either side, raised floor,
       cable trays and light strips overhead, technicians at work, and at the end of the aisle the operations
       screen (the dashboard). The wall screen is the viewport rect at depth 0 in "inside" coordinates; the
       camera sits 1/S depth units in front of it and dollies forward, so near things pass by. 1 m = pxm units. */
    function roomDims() {
      var pxm = Math.min(W / 2.4, H / 1.35), floor = H + 0.925 * pxm;
      return { pxm: pxm, floor: floor, rackTop: floor - 2.1 * pxm, tray: floor - 2.75 * pxm, ceil: Math.min(-0.35 * pxm, floor - 3.3 * pxm),
        xl: W / 2 - 1.25 * pxm, xr: W / 2 + 1.25 * pxm, zu: 1 / 1.57 };
    }
    function proj(cam, X, Y, z) {
      var dz = Math.max(1 / cam.S - z, 0.05), sc = 1 / dz;
      return [CX + (X - cam.fx) * sc, CY + (Y - cam.fy) * sc, sc];
    }
    function quadZ(cam, x0, y0, x1, y1, za, zb, fill, stroke) { /* a quad in a plane x = const (x0 = x1) or y = const, from depth za to zb */
      var pts = [proj(cam, x0, y0, za), proj(cam, x1, y1, za), proj(cam, x1, y1, zb), proj(cam, x0, y0, zb)];
      poly(pts, fill, stroke);
    }
    var RACK = 0.6, RZ0 = 0.4;
    function drawRoomBack(cam, time, alert) {
      var R = roomDims(), u = R.pxm, zr = R.zu * RACK, zn = Math.min(1 / cam.S - 0.05, 90), c = 1 / cam.S;
      ctx.fillStyle = '#07090d'; ctx.fillRect(0, 0, W, H);
      /* end wall */
      var w0 = proj(cam, R.xl - 2 * u, R.ceil, 0), w1 = proj(cam, R.xr + 2 * u, R.floor, 0);
      ctx.fillStyle = '#10141c'; ctx.fillRect(w0[0], w0[1], w1[0] - w0[0], w1[1] - w0[1]);
      /* raised floor: grey tiles, brighter toward us, a sheen under the light strip */
      var fA = proj(cam, 0, R.floor, 0), fB = proj(cam, 0, R.floor, zn);
      var fg = ctx.createLinearGradient(0, fA[1], 0, Math.min(fB[1], H * 4));
      fg.addColorStop(0, '#1c212b'); fg.addColorStop(1, '#3a4250');
      quadZ(cam, R.xl - 1.5 * u, R.floor, R.xr + 1.5 * u, R.floor, 0, zn, fg);
      quadZ(cam, W / 2 - 0.25 * u, R.floor, W / 2 + 0.25 * u, R.floor, 0, zn, 'rgba(220,230,255,0.06)');
      ctx.strokeStyle = 'rgba(10,12,18,0.55)'; ctx.lineWidth = 1; ctx.beginPath();
      for (var k = -3; k <= 3; k++) { var tx = W / 2 + (k + 0.5) * 0.6 * u, p1 = proj(cam, tx, R.floor, 0), p2 = proj(cam, tx, R.floor, zn); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); }
      for (var z = 0; z < zn; z += zr) { var q1 = proj(cam, R.xl, R.floor, z), q2 = proj(cam, R.xr, R.floor, z); ctx.moveTo(q1[0], q1[1]); ctx.lineTo(q2[0], q2[1]); }
      ctx.stroke();
      /* ceiling light strips over the aisle, with their glow */
      for (var lz = 0.3; lz < zn; lz += 1.3 * R.zu * 1.6) {
        var lz1 = Math.min(lz + 1.2 * R.zu, zn), yl = R.ceil + 0.05 * u;
        quadZ(cam, W / 2 - 0.12 * u, yl, W / 2 + 0.12 * u, yl, lz, lz1, '#e8efff');
      }
      /* the door at the end of the aisle, left slightly open: warm office light through the gap */
      var D0 = DOOR(R), fr0 = proj(cam, D0.f0, D0.top - 0.05 * u, 0), fr1 = proj(cam, D0.f1, R.floor, 0);
      ctx.fillStyle = '#2a2f3a'; ctx.fillRect(fr0[0], fr0[1], fr1[0] - fr0[0], fr1[1] - fr0[1]);
      var lf0 = proj(cam, D0.f0 + 0.04 * u, D0.top, 0), lf1 = proj(cam, D0.g0, R.floor, 0);
      var dg = ctx.createLinearGradient(lf0[0], 0, lf1[0], 0); dg.addColorStop(0, '#3b414e'); dg.addColorStop(1, '#262b35');
      ctx.fillStyle = dg; ctx.fillRect(lf0[0], lf0[1], lf1[0] - lf0[0], lf1[1] - lf0[1]);
      var hd = proj(cam, D0.g0 - 0.1 * u, R.floor - 1.02 * u, 0), hsz = Math.max(1, (lf1[0] - lf0[0]) * 0.06);
      ctx.fillStyle = '#9aa3b2'; ctx.fillRect(hd[0] - hsz * 2, hd[1] - hsz / 2, hsz * 2, hsz);
      var g0p = proj(cam, D0.g0, D0.top, 0), g1p = proj(cam, D0.g1, R.floor, 0);
      ctx.fillStyle = '#ffe2b0'; ctx.fillRect(g0p[0], g0p[1], g1p[0] - g0p[0], g1p[1] - g0p[1]);
      quadZ(cam, D0.g0, R.floor, D0.g1 + 0.5 * u, R.floor, 0, Math.min(zn, 1.6 * R.zu), 'rgba(255,214,150,0.1)');
      /* the rows: end panels facing us, then rack after rack down both sides */
      [[R.xl, -1], [R.xr, 1]].forEach(function (row) {
        var x = row[0], side = row[1], xo = x + side * 1.2 * u, tag = null;
        quadZ(cam, xo, R.rackTop, x, R.rackTop, RZ0, RZ0, null);
        var e0 = proj(cam, Math.min(x, xo), R.rackTop, RZ0), e1 = proj(cam, Math.max(x, xo), R.floor, RZ0);
        ctx.fillStyle = '#161b26'; ctx.fillRect(e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]);
        ctx.strokeStyle = '#2c3546'; ctx.strokeRect(e0[0], e0[1], e1[0] - e0[0], e1[1] - e0[1]);
        for (var i = 0; ; i++) {
          var za = RZ0 + i * zr, zb = za + zr;
          if (za >= zn) break;
          zb = Math.min(zb, zn);
          var srv07 = side < 0 && i === 2, red = alert && srv07;
          quadZ(cam, x, R.rackTop, x, R.floor, za, zb, '#0a0d13', '#283041');
          /* servers: 1U bezels, and their status lights */
          var sc = proj(cam, x, R.floor, (za + zb) / 2)[2];
          ctx.strokeStyle = '#171d29'; ctx.beginPath();
          for (var su = 1; su < 14; su++) { var yy = R.rackTop + su * 0.14 * u, s1 = proj(cam, x, yy, za + zr * 0.06), s2 = proj(cam, x, yy, zb - zr * 0.06); ctx.moveTo(s1[0], s1[1]); ctx.lineTo(s2[0], s2[1]); }
          ctx.stroke();
          if (sc * u * 0.02 < 0.6) continue;
          /* phones: one status light per server instead of three (the aisle's lights were ~4,000 fills a frame) */
          for (su = 0; su < 14; su++) for (var l = 0; l < (LITE ? 1 : 3); l++) {
            var seed = i * 131 + su * 7 + l + (side > 0 ? 5000 : 0);
            if (rnd(seed) < 0.35) continue;
            var on = Math.sin(time * (1.5 + rnd(seed + 1) * 6) + seed) > -0.3;
            if (!on) continue;
            var lp = proj(cam, x, R.rackTop + (su + 0.55) * 0.14 * u, za + zr * (0.12 + l * 0.08)), sz = Math.max(1, sc * u * 0.012);
            ctx.fillStyle = red ? '#ff5a5f' : rnd(seed + 2) > 0.85 ? '#ffc53d' : rnd(seed + 3) > 0.5 ? '#8fd6ff' : '#e8f0ff';
            ctx.fillRect(lp[0] - sz / 2, lp[1] - sz / 2, sz, sz);
          }
          if (srv07) tag = [proj(cam, x, R.rackTop - 0.08 * u, za + zr * (W < 700 ? 0.6 : 0.1)), red, sc]; /* phones: further along the rack, so the label is on screen and above the caption */
        }
        /* the row's top: on a narrow screen the camera starts above the racks and looks down on them, so the tops show */
        if (cam.fy < R.rackTop) quadZ(cam, x, R.rackTop, xo, R.rackTop, RZ0, zn, '#151a24', '#283041');
        /* cable tray above the row */
        quadZ(cam, x - side * 0.1 * u, R.tray, x + side * 0.25 * u, R.tray, 0, zn, '#16171a', 'rgba(255,214,140,0.12)');
        /* the SRV-07 label last, so the row's top and the cable tray never cover it */
        if (tag) {
          ctx.fillStyle = tag[1] ? '#ff8a8e' : '#a1a1aa'; ctx.font = '600 ' + Math.max(W < 700 ? 11 : 8, tag[2] * u * 0.07) + 'px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
          ctx.fillText('SRV-07', Math.min(Math.max(tag[0][0], 8), W - ctx.measureText('SRV-07').width - 8), tag[0][1]);
        }
      });
      /* clip what follows (the office) to the gap of the door */
      ctx.beginPath(); ctx.rect(g0p[0], g0p[1], g1p[0] - g0p[0], g1p[1] - g0p[1]);
      ctx.save(); ctx.clip(); /* restored by drawServices before the aisle's front layer */
    }
    /* the door: frame f0..f1, leaf f0..g0, the gap g0..g1 (18 cm) centred on the aisle */
    function DOOR(R) { var u = R.pxm; return { f0: W / 2 - 0.85 * u, f1: W / 2 + 0.13 * u, g0: W / 2 - 0.09 * u, g1: W / 2 + 0.09 * u, top: R.floor - 2.1 * u }; }
    function aisleCam(L) {
      var R = roomDims(), k = ease((L - LW) / (LA - LW));
      return { S: Math.exp(L - LAS), fx: CX, fy: lerp(CY, R.floor - 1.05 * R.pxm, k) };
    }

    /* ---- the office behind the door: rows of desks with PCs and chairs. The PC we fly into is the
       viewport rect at depth 0 in office coordinates, so its screen becomes the dashboard. Sizes in metres. */
    function officeDims() { var pxm = Math.min(W / 0.55, H / 0.31); return { pxm: pxm, du: 0.65 * W / pxm, floor: H + 0.87 * pxm, mh: (W < 700 ? W * 0.66 : H) / pxm, hw: W / pxm / 2 }; } /* the PC screen: the viewport on desktops, landscape on phones */
    var DESKS = [[-2.6, [-2.55, -0.85, 0.85, 2.55]], [0, [-3.4, -1.7, 0, 1.7, 3.4]], [2.4, [-2.2, 2.2]]];
    function drawOfficeBack(cam, time, alert) {
      var O = officeDims(), c = 1 / cam.S;
      function P(x, y, z) { return proj(cam, CX + x * O.pxm, O.floor - y * O.pxm, z / O.du); }
      function Q(pts, f, s) { poly(pts.map(function (q) { return P(q[0], q[1], q[2]); }), f, s); }
      function B(x0, x1, y0, y1, z0, z1, top, front, side) { /* a box: sides toward the eye, top, front */
        if (x0 > 0) Q([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], side);
        if (x1 < 0) Q([[x1, y0, z0], [x1, y0, z1], [x1, y1, z1], [x1, y1, z0]], side);
        if (y1 < 1.02) Q([[x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]], top);
        Q([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], front);
      }
      var near = (c - 0.08) * O.du;
      ctx.fillStyle = '#1a1d24'; ctx.fillRect(0, 0, W, H);
      Q([[-7, 3, -4.5], [7, 3, -4.5], [7, 0, -4.5], [-7, 0, -4.5]], '#1d212a');
      Q([[-2.4, 2.1, -4.49], [-0.7, 2.1, -4.49], [-0.7, 1.15, -4.49], [-2.4, 1.15, -4.49]], '#cfd4dc');
      Q([[0.6, 2.4, -4.49], [3.4, 2.4, -4.49], [3.4, 0.95, -4.49], [0.6, 0.95, -4.49]], '#0b1322', 'rgba(157,184,245,0.3)');
      for (var cl = 0; cl < 14; cl++) { var cp = P(0.75 + rnd(cl) * 2.5, 1.0 + rnd(cl + 30) * 0.7, -4.48); ctx.fillStyle = rnd(cl + 60) > 0.5 ? '#ffc53d' : '#9db8f5'; ctx.fillRect(cp[0], cp[1], 2, 2); }
      Q([[-7, 0, -4.5], [7, 0, -4.5], [7, 0, near], [-7, 0, near]], '#23272f');
      Q([[-7, 2.8, -4.5], [7, 2.8, -4.5], [7, 2.8, near], [-7, 2.8, near]], '#111419');
      /* the ceiling lights stop at 12 m: from the aisle "near" is far away, and this loop drew ~4,000 panels a frame */
      for (var lz = -3.5; lz < Math.min(near, 12); lz += 1.6) for (var lx = -2.4; lx <= 2.4; lx += 2.4)
        if (lz + 0.6 < near) Q([[lx - 0.6, 2.79, lz], [lx + 0.6, 2.79, lz], [lx + 0.6, 2.79, lz + 0.6], [lx - 0.6, 2.79, lz + 0.6]], '#e9eefb');
      var mh = O.mh, my = 0.87;
      DESKS.forEach(function (row) {
        var z = row[0];
        if (z + 0.5 > near) return;
        row[1].slice().sort(function (a, b) { return Math.abs(b) - Math.abs(a); }).forEach(function (x) {
          var target = z === 0 && x === 0;
          /* chair behind the desk, back toward us */
          B(x - 0.04, x + 0.04, 0.08, 0.45, z - 0.8, z - 0.72, '#30343d', '#2a2e36', '#22252c');
          B(x - 0.26, x + 0.26, 0.45, 0.52, z - 1.0, z - 0.5, '#353a45', '#2c3039', '#23262d');
          B(x - 0.24, x + 0.24, 0.55, 1.12, z - 0.56, z - 0.5, '#3a3f4b', '#2b2f38', '#23262d');
          /* desk: panel legs and a top */
          B(x - 0.75, x - 0.72, 0, 0.72, z - 0.35, z + 0.45, '#2e3139', '#2a2d34', '#24272d');
          B(x + 0.72, x + 0.75, 0, 0.72, z - 0.35, z + 0.45, '#2e3139', '#2a2d34', '#24272d');
          B(x - 0.75, x + 0.75, 0.72, 0.75, z - 0.35, z + 0.45, '#6a6152', '#4d463b', '#3e382f');
          /* the PC: tower under the desk, monitor on a stand, keyboard and mouse */
          B(x + 0.42, x + 0.62, 0, 0.42, z - 0.3, z + 0.15, '#22252c', '#1b1e24', '#17191e');
          var ledp = P(x + 0.58, 0.36, z + 0.15); ctx.fillStyle = '#5fd0ff'; ctx.fillRect(ledp[0], ledp[1], 2, 2);
          B(x - 0.14, x + 0.14, 0.75, 0.765, z - 0.2, z + 0.02, '#2a2d34', '#202329', '#1b1d22');
          B(x - 0.03, x + 0.03, 0.765, my, z - 0.1, z - 0.05, '#2a2d34', '#202329', '#1b1d22');
          B(x - O.hw - 0.012, x + O.hw + 0.012, my - 0.012, my + mh + 0.012, z - 0.04, z, '#14161b', '#0d0f13', '#101216');
          B(x - 0.22, x + 0.22, 0.75, 0.765, z + 0.15, z + 0.3, '#2b2e36', '#1d2026', '#181a1f');
          B(x + 0.3, x + 0.36, 0.75, 0.77, z + 0.18, z + 0.27, '#2b2e36', '#1d2026', '#181a1f');
          if (target) {
            var gc = P(x, my + mh / 2, 0.02), gr = ctx.createRadialGradient(gc[0], gc[1], 0, gc[0], gc[1], mh * O.pxm * cam.S * 2.2);
            gr.addColorStop(0, alert ? 'rgba(255,90,95,' + (0.25 + 0.12 * Math.sin(time * 5)) + ')' : 'rgba(120,160,255,0.16)'); gr.addColorStop(1, 'rgba(0,0,0,0)');
            ctx.fillStyle = gr; ctx.fillRect(0, 0, W, H);
            return;
          }
          /* other screens: someone's work, code and charts */
          Q([[x - O.hw, my, z + 0.001], [x + O.hw, my, z + 0.001], [x + O.hw, my + mh, z + 0.001], [x - O.hw, my + mh, z + 0.001]], '#0c1526');
          for (var ln = 0; ln < 7; ln++) {
            var ly = my + mh * (0.85 - ln * 0.11), lw = 0.1 + rnd(x * 7 + z * 3 + ln) * 0.32;
            Q([[x - 0.24, ly, z + 0.002], [x - 0.24 + lw, ly, z + 0.002], [x - 0.24 + lw, ly + mh * 0.04, z + 0.002], [x - 0.24, ly + mh * 0.04, z + 0.002]], rnd(ln + x) > 0.7 ? 'rgba(255,197,61,0.7)' : 'rgba(120,170,255,0.6)');
          }
        });
      });
      /* clip what follows (the dashboard) to the screen of the one PC */
      var s0 = P(-O.hw, my + mh, 0), s1 = P(O.hw, my, 0);
      ctx.beginPath(); ctx.rect(s0[0], s0[1], s1[0] - s0[0], s1[1] - s0[1]);
      ctx.save(); ctx.clip();
    }

    /* technicians: proportioned people (1.75 m), drawn front, back or side on, with a walk cycle */
    var STAFF = [
      { kind: 'away', x: -0.55, z0: 7.6, z1: 2.2, v: 0.17, off: 0.4, shirt: '#24324d', legs: '#2b2f37', skin: '#c19a7b', hair: '#2a1d14' },
      { kind: 'side', x: 0.72, z: 5.6, shirt: '#3b4250', legs: '#4a4436', skin: '#7c5439', hair: '#141011' },
      { kind: 'toward', x: 0.5, z0: 1.4, z1: 7.8, v: 0.19, off: 3.1, shirt: '#e3e6ec', legs: '#22262e', skin: '#e0bfa0', hair: '#5a4632' },
      { kind: 'away', x: -0.45, z0: 4.2, z1: 1.0, v: 0.13, off: 1.7, shirt: '#5a3b3b', legs: '#26292f', skin: '#8a5e44', hair: '#18120e' },
      { kind: 'side', x: -0.72, z: 3.0, flip: 1, shirt: '#2f4a3f', legs: '#2b2f37', skin: '#d4ad8c', hair: '#6b4a2b' },
    ];
    function drawPerson(st, time, alpha, u, phase) {
      var sw = Math.sin(phase), lift = 0.04 * u;
      ctx.globalAlpha = alpha;
      function quad(a, b, c2, d, col) { ctx.beginPath(); ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]); ctx.lineTo(c2[0], c2[1]); ctx.lineTo(d[0], d[1]); ctx.closePath(); ctx.fillStyle = col; ctx.fill(); }
      if (st.kind === 'side') {
        /* side on, facing the rack, working on a laptop on a cart */
        ctx.fillStyle = '#1a1e26'; ctx.fillRect(0.18 * u, -0.95 * u, 0.5 * u, 0.04 * u); ctx.fillRect(0.4 * u, -0.95 * u, 0.03 * u, 0.95 * u);
        ctx.fillStyle = '#8fb4ff'; quad([0.25 * u, -0.95 * u], [0.5 * u, -0.95 * u], [0.46 * u, -1.15 * u], [0.22 * u, -1.13 * u], '#9fc0ff');
        quad([-0.07 * u, -0.95 * u], [0.05 * u, -0.95 * u], [0.06 * u, -0.02 * u], [-0.06 * u, -0.02 * u], st.legs);
        ctx.fillStyle = '#111'; ctx.fillRect(-0.07 * u, -0.05 * u, 0.2 * u, 0.05 * u);
        quad([-0.12 * u, -1.47 * u], [0.1 * u, -1.47 * u], [0.08 * u, -0.92 * u], [-0.09 * u, -0.92 * u], st.shirt);
        var reach = 0.02 * Math.sin(time * 3) * u;
        ctx.strokeStyle = st.shirt; ctx.lineWidth = 0.08 * u; ctx.lineCap = 'round';
        ctx.beginPath(); ctx.moveTo(0, -1.4 * u); ctx.lineTo(0.12 * u, -1.15 * u); ctx.lineTo(0.3 * u + reach, -1.0 * u); ctx.stroke();
        ctx.fillStyle = st.skin; ctx.fillRect(-0.025 * u, -1.56 * u, 0.06 * u, 0.1 * u);
        ctx.beginPath(); ctx.ellipse(0.01 * u, -1.65 * u, 0.095 * u, 0.115 * u, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = st.hair; ctx.beginPath(); ctx.ellipse(-0.02 * u, -1.7 * u, 0.09 * u, 0.08 * u, 0, 0, 6.283); ctx.fill();
      } else {
        /* front or back on, walking: legs alternate, the lifted leg is shorter, arms swing opposite */
        [-1, 1].forEach(function (s) {
          var up = Math.max(0, s * sw) * lift;
          quad([s * 0.02 * u, -0.95 * u], [s * 0.16 * u, -0.95 * u], [s * 0.13 * u, -0.07 * u - up], [s * 0.05 * u, -0.07 * u - up], st.legs);
          ctx.fillStyle = '#121418'; ctx.beginPath(); ctx.ellipse(s * 0.09 * u, -0.04 * u - up, 0.06 * u, 0.035 * u, 0, 0, 6.283); ctx.fill();
        });
        ctx.fillStyle = st.shirt; ctx.beginPath();
        ctx.moveTo(-0.21 * u, -1.4 * u); ctx.quadraticCurveTo(-0.22 * u, -1.47 * u, -0.14 * u, -1.48 * u); ctx.lineTo(0.14 * u, -1.48 * u);
        ctx.quadraticCurveTo(0.22 * u, -1.47 * u, 0.21 * u, -1.4 * u); ctx.lineTo(0.18 * u, -0.92 * u); ctx.lineTo(-0.18 * u, -0.92 * u); ctx.closePath(); ctx.fill();
        ctx.strokeStyle = st.shirt; ctx.lineWidth = 0.08 * u; ctx.lineCap = 'round';
        [-1, 1].forEach(function (s) { ctx.beginPath(); ctx.moveTo(s * 0.21 * u, -1.4 * u); ctx.lineTo(s * 0.25 * u, -0.95 * u - s * sw * 0.03 * u); ctx.stroke();
          ctx.fillStyle = st.skin; ctx.beginPath(); ctx.arc(s * 0.25 * u, -0.9 * u - s * sw * 0.03 * u, 0.04 * u, 0, 6.283); ctx.fill(); });
        ctx.fillStyle = st.skin; ctx.fillRect(-0.035 * u, -1.56 * u, 0.07 * u, 0.1 * u);
        ctx.beginPath(); ctx.ellipse(0, -1.65 * u, 0.09 * u, 0.115 * u, 0, 0, 6.283); ctx.fill();
        ctx.fillStyle = st.hair; ctx.beginPath();
        if (st.kind === 'away') ctx.ellipse(0, -1.67 * u, 0.095 * u, 0.11 * u, 0, 0, 6.283);
        else ctx.ellipse(0, -1.72 * u, 0.092 * u, 0.06 * u, 0, 0, 6.283);
        ctx.fill();
        /* a little shade down one side, from the aisle light */
        ctx.fillStyle = 'rgba(0,0,0,0.22)'; ctx.fillRect(0.02 * u, -1.48 * u, 0.2 * u, 0.56 * u);
      }
      ctx.globalAlpha = 1;
    }
    function drawRoomFront(cam, time, alert) {
      var R = roomDims(), u = R.pxm, c = 1 / cam.S;
      var list = STAFF.map(function (st, i) {
        var z = st.z, ph = 0;
        if (st.kind !== 'side') { var len = Math.abs(st.z1 - st.z0), q = ((time * st.v + (st.off || 0)) % len + len) % len; z = st.z0 + Math.sign(st.z1 - st.z0) * q; ph = time * 6 + i; }
        return { st: st, z: z, ph: ph };
      }).sort(function (A, B) { return A.z - B.z; });
      list.forEach(function (o) {
        var dz = c - o.z;
        if (dz < 0.15) return;
        var sc = 1 / dz, hpx = 1.75 * u * sc;
        var a = 1; /* no fade: the camera walks past them, off to the sides */
        if (o.st.kind !== 'side') { var len = Math.abs(o.st.z1 - o.st.z0), q = Math.abs(o.z - o.st.z0) / len; a *= sm(q / 0.08) * sm((1 - q) / 0.08); }
        if (a <= 0.01) return;
        var X = W / 2 + o.st.x * u, f = proj(cam, X, R.floor, o.z);
        ctx.save(); ctx.translate(f[0], f[1]); ctx.scale(o.st.flip ? -sc : sc, sc);
        /* soft contact shadow on the floor */
        ctx.fillStyle = 'rgba(0,0,0,0.35)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.3 * u, 0.06 * u, 0, 0, 6.283); ctx.fill();
        drawPerson(o.st, time, a, u, o.ph);
        ctx.restore();
      });
    }

    function drawServices(t, time, L) {
      if (L < 3.6) return;
      /* from outside, the whole aisle, office and task manager were drawn every frame and clipped to one small
         window: skip them until that window is big enough on screen to show them (the city draws its glow) */
      if (L < LW + 0.3) { setCityView(L); var wq = windowQuad(); if (Math.abs(wq[1][0] - wq[0][0]) < (LITE ? 70 : 40)) return; }
      var cam = inside(L), ev = clamp((t - 0.5) / 0.28, 0, 1);
      var D = 1 - 0.88 * sm((cam.u - 0.5) / 0.4); /* the rest dims once we are going into the implant */
      var implantA = sm((ev - 0.12) / 0.08) * D, beacon = ev > 0.25, alert = implantA > 0.5;
      var room = L < LS + 0.4;
      if (room) {
        ctx.save();
        /* while we are still outside, we only see in through the window */
        if (L < LW + 0.3) { setCityView(L); poly(windowQuad(), null, null); ctx.clip(); }
        var aisle = L < LA + 0.3, camA = aisleCam(L);
        if (aisle) drawRoomBack(camA, time, alert);
        drawOfficeBack(cam, time, alert);
      }
      ctx.save();
      ctx.globalAlpha = D;
      ctx.fillStyle = '#07080b'; ctx.fillRect(0, 0, W, H);
      ctx.translate(CX, CY); ctx.scale(cam.S, cam.S); ctx.translate(-cam.fx, -cam.fy);
      if (G.small) { ctx.translate(CX, viewCY()); ctx.scale(G.k, G.k); ctx.translate(-G.vcx, -G.vcy); }
      /* a task manager: every task on the server, live. One should not be there: it turns red, its row opens,
         a scan runs over its code and calls it malicious. Then we go into it. */
      var g = G, rh = g.rh, fs = rh * 0.5, x0 = g.gx0, y0 = g.gy0, gw = g.gw, ph = g.ph, phone = g.phone;
      var flag = sm((ev - 0.15) / 0.08), ex = sm((ev - 0.42) / 0.14), sc = clamp((ev - 0.6) / 0.28, 0, 1);
      function txt(t, x, y, col, wt, size, al) { ctx.font = (wt || 500) + ' ' + (size || fs) + 'px ' + MONO; ctx.fillStyle = col; ctx.textAlign = al || 'left'; ctx.fillText(t, x, y); }
      ctx.textBaseline = 'middle';
      if (flag > 0 && !phone) {
        ctx.globalAlpha = D * flag * (0.65 + 0.35 * Math.sin(time * 6));
        txt('ALERT  /  UNEXPECTED TASK  /  sysupdate.exe', x0 + 2, y0 - rh * 0.6, '#ff5a5f', 700, fs * 0.95);
        ctx.globalAlpha = D;
      }
      rrect(x0, y0, gw, g.gh, 10); ctx.fillStyle = '#101217'; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(255,255,255,0.12)'; ctx.stroke();
      ctx.save(); rrect(x0, y0, gw, g.gh, 10); ctx.clip();
      /* title bar */
      ctx.fillStyle = '#171a21'; ctx.fillRect(x0, y0, gw, rh * 1.3);
      txt('Tasks  /  WS-14', x0 + rh * 0.6, y0 + rh * 0.65, '#c9cbd2', 600);
      ctx.strokeStyle = '#8b8e98'; ctx.lineWidth = 1.2; var bx = x0 + gw - rh * 0.8, by = y0 + rh * 0.65, q = rh * 0.18;
      ctx.beginPath(); ctx.moveTo(bx - q, by - q); ctx.lineTo(bx + q, by + q); ctx.moveTo(bx + q, by - q); ctx.lineTo(bx - q, by + q); ctx.stroke();
      ctx.strokeRect(bx - rh * 1.1 - q, by - q, q * 2, q * 2);
      ctx.beginPath(); ctx.moveTo(bx - rh * 2.2 - q, by); ctx.lineTo(bx - rh * 2.2 + q, by); ctx.stroke();
      /* tabs */
      var tabs = phone ? ['Processes', 'Performance', 'Services'] : ['Processes', 'Performance', 'Services', 'Startup', 'Users'], tx = x0 + rh * 0.6, ty = y0 + rh * 1.85;
      tabs.forEach(function (t, i) {
        ctx.font = '500 ' + fs + 'px ' + MONO; var tw = ctx.measureText(t).width;
        txt(t, tx, ty, i ? '#6b6e78' : '#ededef');
        if (!i) { ctx.fillStyle = '#5b8def'; ctx.fillRect(tx, ty + rh * 0.42, tw, 2); }
        tx += tw + rh * 1.2;
      });
      /* columns */
      var cols = phone ? [['Name', 0.05], ['CPU', 0.62], ['Memory', 0.8]] : [['Name', 0.04], ['PID', 0.4], ['CPU', 0.53], ['Memory', 0.66], ['Network', 0.82]];
      ctx.fillStyle = '#14161c'; ctx.fillRect(x0, y0 + rh * 2.4, gw, rh); ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(x0, y0 + rh * 3.4 - 1, gw, 1);
      cols.forEach(function (c) { txt(c[0], x0 + gw * c[1], y0 + rh * 2.9, '#8b8e98', 600, fs * 0.9); });
      /* the tasks */
      TASKS.forEach(function (tk, i) {
        var bad = !!tk[2], yy = g.top + i * rh + (i > BAD ? ph * ex : 0), my = yy + rh / 2;
        var cpu = bad ? lerp(1.2, 24, flag) + 4 * Math.sin(time * 5) : 0.3 + 6 * Math.abs(Math.sin(time * (0.5 + rnd(i * 7) * 1.3) + i)) * rnd(i * 3 + 1);
        var mem = (20 + rnd(i * 11) * 420 + (bad ? 30 * flag : 0)).toFixed(1) + ' MB', net = bad ? (flag > 0.5 ? '1.2 Mbps' : '0 Mbps') : (rnd(i * 5) > 0.6 ? (rnd(i + 2) * 0.9).toFixed(1) + ' Mbps' : '0 Mbps');
        if (bad && flag > 0) { ctx.fillStyle = 'rgba(255,90,95,' + (0.13 * flag) + ')'; ctx.fillRect(x0, yy, gw, rh); }
        if (bad && ex > 0) { ctx.fillStyle = '#ff5a5f'; ctx.fillRect(x0, yy, 3, rh + ph * ex); }
        if (i % 2) { ctx.fillStyle = 'rgba(255,255,255,0.018)'; ctx.fillRect(x0, yy, gw, rh); }
        var red = bad && flag > 0.5, col = red ? '#ff8a8e' : '#d4d6dc', nx = x0 + gw * cols[0][1];
        if (bad) txt(ex > 0.5 ? 'v' : '>', nx - fs * 0.9, my, red ? '#ff5a5f' : '#6b6e78', 600, fs * 0.8);
        txt(tk[0], nx, my, col, bad && red ? 700 : 500);
        if (red && !phone) { ctx.font = '700 ' + fs + 'px ' + MONO; var nw = ctx.measureText(tk[0]).width; txt('NOT EXPECTED', nx + nw + fs, my, '#ff5a5f', 700, fs * 0.75); }
        var vals = phone ? [cpu.toFixed(1) + '%', mem] : [String(tk[1]), cpu.toFixed(1) + '%', mem, net];
        vals.forEach(function (v, j) { txt(v, x0 + gw * cols[j + 1][1], my, red ? '#ff8a8e' : '#9a9da6'); });
      });
      /* the opened task: details on one side, the scan of its code on the other */
      var P = g.pv;
      if (ex > 0 && cam.u < 0.6) {
        ctx.save(); ctx.beginPath(); ctx.rect(P.x - 2, P.y - 2, P.w + 4, P.h * ex + 4); ctx.clip();
        rrect(P.x, P.y, P.w, P.h, 8); ctx.fillStyle = '#150a0d'; ctx.fill(); ctx.strokeStyle = 'rgba(255,90,95,0.7)'; ctx.setLineDash([5, 4]); ctx.stroke(); ctx.setLineDash([]);
        var pad = rh * 0.5, half = phone ? P.w : P.w * 0.46, dx = P.x + pad, dy = P.y + pad + fs * 0.6, lh = rh * 0.92, kw = fs * 5.4;
        var det = [['Path', 'C:\\ProgramData\\Update\\sysupdate.exe'], ['Signed', 'no'], ['Parent', 'services.exe, at logon'], ['Network', 'unknown host :443, every 60 s']];
        det.forEach(function (d, i) {
          txt(d[0], dx, dy + i * lh, '#8b8e98', 500, fs * 0.85);
          var v = d[1], room = (half - pad * 2 - kw) / (fs * 0.85 * 0.6); if (v.length > room) v = v.slice(0, Math.max(4, room - 1)) + '~';
          txt(v, dx + kw, dy + i * lh, i === 3 || i === 1 ? '#ff8a8e' : '#ededef', 500, fs * 0.85);
        });
        /* the scan */
        var sx = phone ? P.x + pad : P.x + half + pad, sy = phone ? dy + det.length * lh + pad * 0.6 : dy, sw = phone ? P.w - pad * 2 : P.w - half - pad * 2;
        txt(sc < 1 ? 'SCANNING  ' + Math.floor(sc * 100) + '%' : 'SCAN COMPLETE', sx, sy, sc < 1 ? '#ffc53d' : '#8b8e98', 700, fs * 0.85);
        ctx.fillStyle = 'rgba(255,255,255,0.08)'; ctx.fillRect(sx, sy + lh * 0.55, sw, 2); ctx.fillStyle = '#ffc53d'; ctx.fillRect(sx, sy + lh * 0.55, sw * sc, 2);
        var hits = { 1: 'beacon', 3: 'inject', 4: 'creds' }, nrow = phone ? 4 : 5, hy0 = sy + lh * 1.1, sweep = hy0 + sc * nrow * lh * 0.85;
        for (var r = 0; r < nrow; r++) {
          var ly = hy0 + r * lh * 0.85, passed = sc > 0 && sweep > ly + lh * 0.4, hit = passed && hits[r];
          if (hit) { ctx.fillStyle = 'rgba(255,90,95,0.16)'; ctx.fillRect(sx - 4, ly - lh * 0.4, sw + 8, lh * 0.8); }
          var hx = hexRow(r + 40, time); if (phone) hx = hx.slice(0, 30);
          ctx.save(); ctx.beginPath(); ctx.rect(sx, ly - lh, sw - (hit ? fs * 4.2 : 0), lh * 2); ctx.clip();
          txt(hx, sx, ly, hit ? '#ff8a8e' : passed ? '#7d808a' : '#4b4e58', 500, fs * 0.8); ctx.restore();
          if (hit) txt(hits[r], sx + sw, ly, '#ff5a5f', 700, fs * 0.75, 'right');
        }
        if (sc > 0 && sc < 1) { ctx.fillStyle = 'rgba(255,197,61,0.7)'; ctx.fillRect(sx - 4, sweep, sw + 8, 1.5); }
        if (sc >= 1) {
          var va = sm((ev - 0.88) / 0.05), vy = hy0 + nrow * lh * 0.85 + lh * 0.2;
          ctx.globalAlpha = D * va; ctx.font = '700 ' + fs * 0.9 + 'px ' + MONO; var vt = 'MALICIOUS', vw = ctx.measureText(vt).width + fs * 1.4;
          ctx.fillStyle = '#ff5a5f'; rrect(sx, vy - lh * 0.45, vw, lh * 0.9, 4); ctx.fill();
          txt(vt, sx + fs * 0.7, vy, '#140608', 700, fs * 0.9);
          if (!phone) txt('beacon, injection, credential read', sx + vw + fs, vy, '#ff8a8e', 500, fs * 0.8);
          ctx.globalAlpha = D;
        }
        ctx.restore();
      }
      ctx.restore();
      if (flag > 0 && ev < 0.6) { /* the red alert pulses around the task */
        var ry = g.top + BAD * rh; ctx.globalAlpha = flag * (0.3 + 0.3 * Math.sin(time * 6)) * (1 - ex);
        ctx.strokeStyle = '#ff5a5f'; ctx.lineWidth = 2; ctx.strokeRect(x0 - 3, ry - 3, gw + 6, rh + 6);
      }
      ctx.restore();
      if (room) {
        ctx.restore(); /* drops the PC screen clip */
        if (aisle) { ctx.restore(); /* drops the door gap, keeps the window */ drawRoomFront(camA, time, alert); }
        ctx.restore();
      }
      if (room && L < LW + 0.3) { /* the window frame stays crisp over the room; the glass tint and its reflection fade as we pass through */
        setCityView(L); var gq = windowQuad(), ga = clamp((LW - L) / 1.2, 0, 1);
        if (ga > 0) { ctx.save(); poly(gq, null, null); ctx.clip(); ctx.globalAlpha = ga;
          /* from afar it is a window like its neighbours: tinted glass and a mullion; close up the glass clears */
          var gt = clamp((LW - 1.2 - L) / 1.5, 0, 1), gg = ctx.createLinearGradient(gq[3][0], gq[3][1], gq[1][0], gq[1][1]);
          gg.addColorStop(0, 'rgba(28,43,68,' + (0.35 + 0.6 * gt) + ')'); gg.addColorStop(1, 'rgba(14,22,38,' + (0.35 + 0.6 * gt) + ')'); poly(gq, gg);
          var mt = 0.48; poly([[lerp(gq[0][0], gq[1][0], mt), lerp(gq[0][1], gq[1][1], mt)], [lerp(gq[0][0], gq[1][0], mt + 0.04), lerp(gq[0][1], gq[1][1], mt + 0.04)], [lerp(gq[3][0], gq[2][0], mt + 0.04), lerp(gq[3][1], gq[2][1], mt + 0.04)], [lerp(gq[3][0], gq[2][0], mt), lerp(gq[3][1], gq[2][1], mt)]], 'rgba(57,65,79,' + gt + ')');
          poly([gq[0], [lerp(gq[0][0], gq[1][0], 0.35), lerp(gq[0][1], gq[1][1], 0.35)], [lerp(gq[3][0], gq[2][0], 0.1), lerp(gq[3][1], gq[2][1], 0.1)], gq[3]], 'rgba(200,220,255,0.10)'); ctx.restore(); }
        
      }
      ctx.globalAlpha = 1;
    }

    /* ---- inside the implant: where it hides, how it stays, what it does, its code. Then light finds it. */
    /* rows: kind, key, value, marked by the light, MITRE ATT&CK Enterprise technique (only where the row shows it;
       the credential read is not mapped: the panel does not show how the credentials are read) */
    var CODE = [
      ['h', 'sysupdate.exe', 'PID 4412  /  MALICIOUS'],
      ['s', 'WHERE IT HIDES'],
      ['l', 'path', 'C:\\ProgramData\\Update\\sysupdate.exe'],
      ['l', 'name', 'made to look like a system update', 0, 'T1036'],
      ['s', 'HOW IT STAYS'],
      ['l', 'run key', 'HKLM\\...\\Run\\SysUpdate', 1, 'T1547.001'],
      ['l', 'task', 'scheduled task SysUpdate, at logon', 1, 'T1053.005'],
      ['s', 'WHAT IT DOES'],
      ['l', 'beacon', 'every 60 s  ->  unknown host :443', 1, 'T1071.001'],
      ['l', 'inject', '->  w3wp.exe, lsass.exe', 1, 'T1055'],
      ['l', 'read', '->  SQL Server credentials', 1],
      ['s', 'ITS CODE, DECODED'],
      ['x'], ['x'], ['x'], ['x']
    ];
    function hexRow(n, time) {
      var s = (n * 16).toString(16); while (s.length < 4) s = '0' + s;
      var out = s + '  ';
      for (var i = 0; i < 12; i++) { var v = Math.floor(rnd(n * 97 + i + Math.floor(time * 3)) * 256).toString(16); out += (v.length < 2 ? '0' + v : v) + ' '; }
      return out;
    }
    function drawImplant(t, time, L) {
      var cam = inside(L);
      if (cam.u < 0.55) return;
      var b = G.pos.implant, S = cam.S;
      var tx = (b.x - cam.fx) * S + CX, ty = (b.y - cam.fy) * S + CY, tw = b.w * S, th = b.h * S;
      /* the tile keeps growing into a full panel: still the same object, just closer */
      var k = sm((cam.u - 0.55) / 0.45), phone = G.small;
      var R = phone ? [W * 0.04, H * 0.09, W * 0.92, H * 0.62] : [W * 0.36, H * 0.1, W * 0.58, H * 0.8];
      var x = lerp(tx, R[0], k), y = lerp(ty, R[1], k), w = lerp(tw, R[2], k), h = lerp(th, R[3], k);
      var ev = clamp((t - 0.88) / 0.12, 0, 1);
      ctx.save();
      rrect(x, y, w, h, 14); ctx.fillStyle = '#12090b'; ctx.fill();
      ctx.lineWidth = 1.6; ctx.strokeStyle = '#ff5a5f'; ctx.setLineDash([6, 5]); ctx.stroke(); ctx.setLineDash([]);
      ctx.clip();
      var fs = clamp(Math.min(h / (CODE.length * 1.75 + 2), w / 44), 7, 14), lh = fs * 1.75, px = x + Math.max(14, w * 0.04), py = y + Math.max(12, h * 0.05);
      var keyW = fs * 6.5, sweepY = lerp(y, y + h, clamp((ev - 0.5) / 0.4, 0, 1));
      ctx.textBaseline = 'top'; ctx.textAlign = 'left';
      for (var i = 0; i < CODE.length; i++) {
        var c = CODE[i], ly = py + i * lh, show = clamp((k - 0.5) * 2 + ev * 3 - i * 0.12, 0, 1);
        if (show <= 0 || ly > y + h - lh * 0.5) continue;
        ctx.globalAlpha = show;
        var lit = ev > 0.5 && sweepY > ly + lh * 0.5;
        if (c[0] === 'h') {
          ctx.font = '700 ' + fs * 1.3 + 'px ' + MONO; ctx.fillStyle = '#ff8a8e'; ctx.fillText(c[1], px, ly);
          ctx.font = '500 ' + fs * 0.85 + 'px ' + MONO; ctx.fillStyle = '#ff5a5f'; ctx.textAlign = 'right';
          ctx.fillText(c[2], x + w - Math.max(14, w * 0.04), ly + fs * 0.3); ctx.textAlign = 'left';
        } else if (c[0] === 's') {
          ctx.font = '600 ' + fs * 0.8 + 'px ' + MONO; ctx.fillStyle = '#6b6b74'; ctx.fillText(c[1], px, ly + lh * 0.25);
        } else if (c[0] === 'l') {
          var chars = Math.floor(c[2].length * clamp(show * 1.4, 0, 1));
          if (lit && c[3]) { ctx.fillStyle = 'rgba(255,197,61,0.14)'; ctx.fillRect(px - 6, ly - 3, w - (px - x) * 2 + 12, lh - 2); ctx.fillStyle = '#ffc53d'; ctx.fillRect(px - 6, ly - 3, 3, lh - 2); }
          ctx.font = '500 ' + fs + 'px ' + MONO;
          ctx.fillStyle = lit && c[3] ? '#ffc53d' : '#a1a1aa'; ctx.fillText(c[1], px, ly);
          ctx.fillStyle = lit && c[3] ? '#ffe6a3' : '#ededef'; ctx.fillText(c[2].slice(0, chars), px + keyW, ly);
          if (c[4] && show > 0.9) { /* the ATT&CK technique, at the right; left out if the row is too narrow for it */
            var vw2 = ctx.measureText(c[2]).width, idx2 = x + w - Math.max(14, w * 0.04);
            ctx.font = '600 ' + fs * 0.78 + 'px ' + MONO;
            if (px + keyW + vw2 + fs < idx2 - ctx.measureText(c[4]).width) {
              ctx.fillStyle = lit && c[3] ? '#ffc53d' : 'rgba(255,197,61,0.6)'; ctx.textAlign = 'right';
              ctx.fillText(c[4], idx2, ly + fs * 0.12); ctx.textAlign = 'left';
            }
          }
        } else {
          ctx.font = '500 ' + fs * 0.9 + 'px ' + MONO; ctx.fillStyle = 'rgba(255,138,142,0.75)';
          ctx.fillText(hexRow(i, time), px, ly);
        }
      }
      ctx.globalAlpha = 1;
      /* the light: a band of light passes down the implant and marks what matters */
      if (ev > 0.5 && ev < 0.98) {
        var gr = ctx.createLinearGradient(0, sweepY - h * 0.25, 0, sweepY + 4);
        gr.addColorStop(0, 'rgba(255,197,61,0)'); gr.addColorStop(0.85, 'rgba(255,197,61,0.16)'); gr.addColorStop(1, 'rgba(255,230,160,0.75)');
        ctx.fillStyle = gr; ctx.fillRect(x, sweepY - h * 0.25, w, h * 0.25 + 4);
      }
      ctx.restore();
      if (ev > 0.92) {
        ctx.globalAlpha = sm((ev - 0.92) / 0.08);
        ctx.lineWidth = 2; ctx.strokeStyle = '#ffc53d'; rrect(x - 6, y - 6, w + 12, h + 12, 18); ctx.stroke();
        ctx.font = '600 12px ' + MONO; var tg = 'IMPLANT FOUND', tgw = ctx.measureText(tg).width + 14;
        ctx.fillStyle = '#ffc53d'; ctx.fillRect(x - 6, y - 6 - 22, tgw, 22);
        ctx.fillStyle = '#050506'; ctx.textBaseline = 'middle'; ctx.textAlign = 'left'; ctx.fillText(tg, x + 1, y - 6 - 11);
        ctx.globalAlpha = 1;
      }
    }

    /* ---- loop */
    function size(force) {
      var r = cv.getBoundingClientRect();
      /* phones fire resize whenever the address bar slides in or out; the stage is 100svh, so the canvas size does not
         change then: skip the rebuild (it cleared the canvas and made the screen jump while scrolling) */
      if (!force && r.width === W && r.height === H) return;
      /* phones: a lighter canvas (1.25x, about 2.5 times fewer pixels than 2x) and lighter details (LITE) */
      LITE = r.width < 700;
      var dpr = Math.min(window.devicePixelRatio || 1, LITE ? 1.25 : 2);
      W = r.width; H = r.height; CX = W / 2; CY = H / 2; M = Math.min(W, H * 1.3);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout();
      /* LS: the window is wide enough to fill the screen. LI: the implant tile fills the screen. */
      LW = 3 + Math.log((W < 700 ? 3.2 : 1.5) * W /((WIN.x1 - WIN.x0) * C30) * 30 / M);
      var b = G.pos.implant;
      /* LAS: the aisle camera starts ~12 m from the door. LA: the door's gap fills the screen.
         LS: the PC screen in the office fills the screen (the office camera starts ~4 m away). */
      LAS = LW + Math.log(8);
      LA = LAS + Math.log(1.1 * W / (0.18 * roomDims().pxm));
      LS = LA + Math.log(12);
      /* at least a short zoom: on phones the panel is already nearly screen-wide, and a negative span made the implant show at the top */
      LI = LS + Math.max(0.25, Math.log(Math.min(0.9 * W / b.w, 0.8 * H / b.h)));
      KEYS = [[0, 0], [0.2, 3], [0.24, 3.1], [0.33, LW], [0.46, LA], [0.6, LS], [0.78, LS + 0.05], [0.9, LI], [1, LI]];
    }
    function progress() {
      /* measured against the sticky stage (100svh), not window.innerHeight, which changes with the phone's address bar */
      var r = sec.getBoundingClientRect(), span = r.height - H;
      return clamp(-r.top / (span || 1), 0, 1);
    }
    /* the drawn position eases toward the scroll position, so wheel notches and touch flicks glide instead of jumping */
    var sp = -1;
    function smoothP() {
      var p = progress();
      if (sp < 0 || Math.abs(p - sp) > 0.25) { sp = p; return p; }
      sp += (p - sp) * 0.16;
      if (Math.abs(p - sp) < 0.00005) sp = p;
      return sp;
    }
    /* which chapter shows at p: -1 the hero, 0..8 the chapters */
    function stepAt(p, L) {
      if (p < 0.04 * Q) return -1;
      if (p < E[1]) return 0;
      if (p < E[2]) return 1;
      if (p < E[3]) return 2;
      if (p >= E[4] && local(p, 4) >= 0.25) return 8;
      var t = local(p, 3);
      if (t < 0.31) return L < 2.2 ? 3 : 4;
      if (t < 0.53) return 5;
      if (t < 0.8) return 6;
      return 7;
    }
    /* the inverse: the p a chapter link scrolls to. The middle of the chapter's range; the implant at its end (the
       light has found it there), the pull back near its end (the map is out, the beacons lit) */
    function pAt(i) {
      var a = -1, b = -1;
      for (var n = 0; n <= 2000; n++) { var p = n / 2000; if (stepAt(p, zoomL(local(p, 3))) === i) { if (a < 0) a = p; b = p; } }
      if (a < 0) return 0;
      return i === 7 ? E[4] : lerp(a, b, i === 8 ? 0.85 : 0.5);
    }
    /* Pause motion: the clock stops (as with reduced motion, which draws at time 0); scrolling still moves the story.
       Remembered for this tab only. */
    var t0 = performance.now(), frozen = -1, paused = false, btn = document.querySelector('.motion');
    function clock(now) { return calm ? 0 : frozen >= 0 ? frozen : (now - t0) / 1000; }
    function setPaused(v, save) {
      var now = performance.now();
      if (v && frozen < 0) frozen = (now - t0) / 1000;
      if (!v && frozen >= 0) { t0 = now - frozen * 1000; frozen = -1; }
      paused = v;
      document.documentElement.classList.toggle('paused', v);
      if (btn) btn.setAttribute('aria-pressed', v ? 'true' : 'false');
      if (save) { try { sessionStorage.setItem('pv-motion', v ? 'paused' : 'on'); } catch (e) { /* storage off: not remembered */ } }
      if (v) unlight();
    }
    /* the hero torch: a soft light that follows the pointer while the story is at the top (mouse and trackpad only) */
    var lit = false, torch = !calm && window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    function unlight() { if (lit) { lit = false; stage.classList.remove('lit'); } }
    if (torch) {
      stage.addEventListener('pointermove', function (e) {
        if (paused || sp > HERO) return;
        var r = stage.getBoundingClientRect();
        stage.style.setProperty('--tx', Math.round(e.clientX - r.left) + 'px');
        stage.style.setProperty('--ty', Math.round(e.clientY - r.top) + 'px');
        if (!lit) { lit = true; stage.classList.add('lit'); }
      });
      stage.addEventListener('pointerleave', unlight);
    }
    var cur = -2, running = false, inView = true, lastP = -1;
    function render(now) {
      var p = calm ? 0 : smoothP(), time = clock(now), t = local(p, 3), L = zoomL(t), z = local(p, 4);
      ctx.clearRect(0, 0, W, H);
      if (z < 0.3) {
        drawWorld(p, time, L); drawCity(p, time, L); drawServices(t, time, L); drawImplant(t, time, L);
        /* the last chapter: the implant scene fades out (erased, so the grid shows through again) */
        if (z > 0) { ctx.save(); ctx.globalCompositeOperation = 'destination-out'; ctx.globalAlpha = sm(z / 0.3); ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); ctx.restore(); }
      }
      /* ...and the camera pulls back out to the globe facing the place it zoomed into */
      if (z > 0.1) drawWorld(E[1], time, 2.6 * (1 - ease(z / 0.75)), z);
      if (hero) { var ha = 1 - clamp(p / HERO, 0, 1); hero.style.opacity = ha; hero.style.visibility = ha <= 0 ? 'hidden' : 'visible'; }
      if (lit && p > HERO) unlight();
      if (Math.abs(p - lastP) > 0.0005) { lastP = p; stage.style.setProperty('--p', p.toFixed(4)); }
      var st = stepAt(p, L);
      if (st !== cur) {
        cur = st;
        steps.forEach(function (s, k) { s.classList.toggle('on', k === st); });
        ticks.forEach(function (a, k) { a.classList.toggle('on', k === st); if (k === st) a.setAttribute('aria-current', 'step'); else a.removeAttribute('aria-current'); });
        nexts.forEach(function (a, k) { if (a) a.tabIndex = k === st ? 0 : -1; }); /* only the shown caption's Next chip takes focus */
      }
    }
    /* full frame rate while the page moves; when it rests, the small animations (cars, lights) draw at about 20 fps,
       so a phone is not kept at full load while someone reads a caption. Paused, a resting page draws nothing. */
    var lastY = -1, still = 0, tick = 0;
    function frame(now) {
      if (!running) return;
      var y = window.scrollY, settled = Math.abs(sp - progress()) < 0.00005;
      if (y !== lastY || !settled) { still = 0; lastY = y; } else still++;
      if (still < 20 || (!paused && (tick++ % 3) === 0)) render(now);
      requestAnimationFrame(frame);
    }
    function start() { if (running || !inView) return; running = true; requestAnimationFrame(frame); }

    /* chapter links (#s1..#s9: the rail, the Next chips, a shared link): scroll to that chapter's place in the story.
       Smooth, unless motion is paused or the page is just opening. In the calm list the links are plain anchors. */
    function chapter(h) { var m = /^#s([1-9])$/.exec(h || ''); return m ? +m[1] - 1 : -1; }
    function go(i, smooth) {
      var r = sec.getBoundingClientRect(), y = Math.round(window.pageYOffset + r.top + pAt(i) * (r.height - H));
      if (smooth && !paused) { window.scrollTo({ top: y, behavior: 'smooth' }); return; }
      var de = document.documentElement; de.style.scrollBehavior = 'auto'; window.scrollTo(0, y); de.style.scrollBehavior = '';
    }
    size(true);
    try { if (sessionStorage.getItem('pv-motion') === 'paused') setPaused(true, false); } catch (e) { /* storage off */ }
    if (btn) btn.addEventListener('click', function () { setPaused(!paused, true); render(performance.now()); });
    render(performance.now());
    window.addEventListener('resize', function () { size(); render(performance.now()); });
    if (calm) return;
    /* the chapters keep their ids for the calm list; in the scroll story they come off, so the browser's own jump to
       a fragment (a pinned caption, somewhere in the sticky stage) does not fight the story's scroll */
    steps.forEach(function (s) { s.removeAttribute('id'); });
    document.addEventListener('click', function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest('a[href^="#s"]') : null, i = a ? chapter(a.getAttribute('href')) : -1;
      if (i < 0) return;
      e.preventDefault();
      if (location.hash !== a.getAttribute('href')) history.pushState(null, '', a.getAttribute('href'));
      go(i, true);
      steps[i].focus({ preventScroll: true }); /* screen readers land on the chapter's caption */
    });
    window.addEventListener('hashchange', function () { var i = chapter(location.hash); if (i >= 0) go(i, true); });
    if (chapter(location.hash) >= 0) {
      go(chapter(location.hash), false);
      window.addEventListener('load', function () { var i = chapter(location.hash); if (i >= 0) go(i, false); });
    }
    if ('IntersectionObserver' in window) {
      new IntersectionObserver(function (en) { inView = en[0].isIntersecting; if (inView) start(); else running = false; }).observe(sec);
    }
    document.addEventListener('visibilitychange', function () { if (document.hidden) running = false; else start(); });
    start();
  }
})();
