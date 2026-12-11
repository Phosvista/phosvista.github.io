/* PhosVista: one scroll story, drawn here with no libraries.
   Globe, flat map, the map taken apart, then ONE continuous camera zoom: the map, a city, one building,
   the server rack behind its window, one server, and inside it the running services, where an implant hides. */
(function () {
  'use strict';
  var reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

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
    var steps = [].slice.call(sec.querySelectorAll('.step')), ticks = [].slice.call(sec.querySelectorAll('.rail i'));
    var hero = sec.querySelector('.story-hero');
    var W = 0, H = 0, CX = 0, CY = 0, M = 0;
    var D2R = Math.PI / 180;
    /* stages: globe, flat, apart, the zoom, inside the server */
    var E = [0, 0.1, 0.2, 0.28, 1];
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
    var KEYS = [], LS = 7, LI = 9;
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

    function drawWorld(p, time, L) {
      var e0 = ease(local(p, 0)), e1 = ease(local(p, 1)), e2 = ease(local(p, 2));
      var fade = 1 - sm((L - 1.9) / 0.9);
      if (fade <= 0) return;
      var R = M * 0.34, Mw = Math.min(W * 0.92, H * 1.5), Mh = Mw / 2;
      var lam = LC - (1 - e0) * (140 + time * 6), phi0 = (1 - e0) * 18 * D2R;
      var cp = Math.cos(phi0), sp = Math.sin(phi0);
      var gap = Mw * 0.06;
      /* the pin, where it sits once the map is apart */
      var pinx = CX + (-0.5 * 30 / 180) * gap * 2.2 * e2, piny = CY - LT / 90 * Mh / 2;
      var Z = Math.exp(L), fling = ease(L / 1.4), pan = ease(L / 1.2);
      var heroDim = p < 0.03 ? 0.55 + 0.45 * (p / 0.03) : 1;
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
        if (a < 0.02 || x < -40 || x > W + 40 || y < -40 || y > H + 40) continue;
        var warm = Math.abs(q.lon - LC) < 4 && Math.abs(q.lat - LT) < 4;
        ctx.globalAlpha = a * fade * heroDim;
        ctx.fillStyle = warm && p > E[2] ? '#ffc53d' : (q.h > 0.94 ? '#c9a8f5' : '#9db8f5');
        ctx.fillRect(x - dot / 2, y - dot / 2, dot, dot);
      }
      ctx.globalAlpha = 1;
      var ring = (1 - e1) * fade * heroDim;
      if (ring > 0.01) {
        ctx.globalAlpha = ring;
        var g = ctx.createRadialGradient(CX - R * 0.6, CY - R * 0.7, 0, CX - R * 0.6, CY - R * 0.7, R * 1.2);
        g.addColorStop(0, 'rgba(255,197,61,0.22)'); g.addColorStop(1, 'rgba(255,197,61,0)');
        ctx.fillStyle = g; ctx.beginPath(); ctx.arc(CX, CY, R * 1.6, 0, 6.283); ctx.fill();
        ctx.strokeStyle = 'rgba(157,184,245,0.35)'; ctx.lineWidth = 1.2;
        ctx.beginPath(); ctx.arc(CX, CY, R, 0, 6.283); ctx.stroke();
        ctx.globalAlpha = 1;
      }
      if (e2 > 0.6) {
        var px = pinx + (CX - pinx) * pan, py = piny + (CY - piny) * pan;
        var pa = sm((e2 - 0.6) / 0.4) * (1 - sm((L - 1.2) / 0.6)), pulse = (time % 1.6) / 1.6;
        ctx.globalAlpha = pa;
        ctx.strokeStyle = 'rgba(255,197,61,' + (1 - pulse) + ')'; ctx.lineWidth = 2;
        ctx.beginPath(); ctx.arc(px, py, 8 + pulse * 30, 0, 6.283); ctx.stroke();
        ctx.fillStyle = '#ffc53d'; ctx.beginPath(); ctx.arc(px, py, 5, 0, 6.283); ctx.fill();
        ctx.globalAlpha = 1;
      }
    }

    /* ---- the city: isometric, and the camera keeps zooming into one window of one building */
    var CITY = [];
    for (var gx = 0; gx < 7; gx++) for (var gy = 0; gy < 7; gy++) {
      var main = gx === 3 && gy === 3, r = rnd(gx * 7 + gy + 99);
      CITY.push({ x: gx * 2.2, y: gy * 2.2, w: main ? 1.7 : 1.3 + r * 0.3, d: main ? 1.7 : 1.3 + rnd(gx + gy * 11) * 0.3,
        h: main ? 9 : 0.6 + r * r * 3.2, main: main, delay: main ? 0.25 : r * 0.4 });
    }
    var MAIN = CITY[24];
    /* the window the camera flies through: one ordinary pane of the tower's curtain wall (column 2, floor 9),
       computed with the same numbers curtain() uses, so it is exactly one of the real windows */
    var WIN = (function () {
      var cw = MAIN.w / Math.round(MAIN.w / 0.28), z = 0.98 + 9 * 0.42;
      return { x0: MAIN.x + 2 * cw + cw * 0.12, x1: MAIN.x + 3 * cw - cw * 0.12, z0: z + 0.42 * 0.18, z1: z + 0.42 * 0.86 };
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
    function drawCity(p, time, L) {
      /* no fade out: the camera simply flies through the window */
      var a = sm((L - 0.9) / 0.5);
      if (a <= 0 || L > LS + 0.3) return;
      setCityView(L);
      var grow = (L - 0.9) / 1.6;
      ctx.globalAlpha = a;
      poly([iso(-1, -1, 0), iso(15.5, -1, 0), iso(15.5, 15.5, 0), iso(-1, 15.5, 0)], 'rgba(91,141,239,0.05)', 'rgba(157,184,245,0.25)');
      ctx.strokeStyle = 'rgba(157,184,245,0.12)'; ctx.lineWidth = 1;
      for (var s = 0; s <= 7; s++) {
        var u = s * 2.2 - 0.45, p1 = iso(u, -1, 0), p2 = iso(u, 15.5, 0), p3 = iso(-1, u, 0), p4 = iso(15.5, u, 0);
        ctx.beginPath(); ctx.moveTo(p1[0], p1[1]); ctx.lineTo(p2[0], p2[1]); ctx.moveTo(p3[0], p3[1]); ctx.lineTo(p4[0], p4[1]); ctx.stroke();
      }
      /* a pane of glass on the front face (y fixed) or the side face (x fixed) */
      var paneF = function (fy, x0, x1, z0, z1, fill, edge) { poly([iso(x0, fy, z0), iso(x1, fy, z0), iso(x1, fy, z1), iso(x0, fy, z1)], fill, edge); };
      var paneS = function (fx, y0, y1, z0, z1, fill, edge) { poly([iso(fx, y0, z0), iso(fx, y1, z0), iso(fx, y1, z1), iso(fx, y0, z1)], fill, edge); };
      /* a curtain wall: a regular grid of glass on both visible faces, some offices lit */
      var curtain = function (x, y, w, d, z0, z1, colW, rowH, seed, skip) {
        var cols = Math.max(1, Math.round(w / colW)), cw = w / cols, sc = Math.max(1, Math.round(d / colW)), sw = d / sc;
        for (var f = 0, z = z0; z + rowH * 0.6 <= z1; f++, z += rowH) {
          if (skip && z + rowH > skip[0] && z < skip[1]) continue;
          for (var c = 0; c < cols; c++) {
            var lit = rnd(seed + f * 17 + c * 5) > 0.7;
            paneF(y + d, x + c * cw + cw * 0.12, x + (c + 1) * cw - cw * 0.12, z + rowH * 0.18, z + rowH * 0.86, lit ? 'rgba(255,197,61,0.75)' : 'rgba(120,150,255,0.16)');
          }
          for (var s2 = 0; s2 < sc; s2++) {
            var lit2 = rnd(seed + 900 + f * 13 + s2 * 7) > 0.74;
            paneS(x + w, y + s2 * sw + sw * 0.12, y + (s2 + 1) * sw - sw * 0.12, z + rowH * 0.18, z + rowH * 0.86, lit2 ? 'rgba(255,197,61,0.5)' : 'rgba(120,150,255,0.1)');
          }
        }
      };
      for (var i = 0; i < CITY.length; i++) {
        var b = CITY[i], g = ease((grow - b.delay) / 0.6);
        if (!b.main) {
          var h = Math.max(0.05, b.h * g);
          box(b.x, b.y, 0, b.w, b.d, h, '#171a24', 'rgba(157,184,245,0.2)');
          if (g > 0.9 && h > 0.9) curtain(b.x, b.y, b.w, b.d, 0.25, h - 0.1, 0.34, 0.42, i * 101, null);
          if (g > 0.95 && rnd(i + 7) > 0.45) box(b.x + b.w * 0.3, b.y + b.d * 0.3, h, b.w * 0.3, b.d * 0.3, 0.22, '#20232e', 'rgba(157,184,245,0.18)');
          continue;
        }
        /* the tower: a glass lobby, a curtain-wall shaft with the server floor in it, two set-backs and a mast */
        var top = 9 * g, X = b.x, Y = b.y, Wd = b.w, Dp = b.d, fy = Y + Dp;
        var lob = Math.min(top, 0.9);
        box(X - 0.2, Y - 0.2, 0, Wd + 0.4, Dp + 0.4, lob, '#1a1f30', 'rgba(157,184,245,0.4)');
        if (g > 0.3) {
          paneF(Y + Dp + 0.2, X + 0.1, X + Wd - 0.1, 0.05, lob - 0.12, 'rgba(255,214,140,0.55)', 'rgba(255,197,61,0.6)');
          paneF(Y + Dp + 0.2, X + Wd * 0.4, X + Wd * 0.6, 0.05, lob * 0.7, 'rgba(10,12,18,0.9)');
        }
        var sTop = Math.min(top, 7);
        if (sTop > lob) {
          box(X, Y, lob, Wd, Dp, sTop - lob, '#1c2236', 'rgba(157,184,245,0.35)');
          curtain(X, Y, Wd, Dp, lob + 0.08, sTop - 0.05, 0.28, 0.42, 4242, null);
          /* the server-room window: same size as every other pane, just lit by screens */
          if (g > 0.95) paneF(fy, WIN.x0, WIN.x1, WIN.z0, WIN.z1, 'rgba(170,200,255,0.85)');
        }
        var t2 = Math.min(top, 8.2);
        if (t2 > 7) {
          box(X + 0.22, Y + 0.22, 7, Wd - 0.44, Dp - 0.44, t2 - 7, '#20273d', 'rgba(157,184,245,0.35)');
          curtain(X + 0.22, Y + 0.22, Wd - 0.44, Dp - 0.44, 7.08, t2 - 0.05, 0.3, 0.42, 777, null);
        }
        var t3 = Math.min(top, 8.75);
        if (t3 > 8.2) box(X + 0.45, Y + 0.45, 8.2, Wd - 0.9, Dp - 0.9, t3 - 8.2, '#2a3350', 'rgba(255,197,61,0.55)');
        if (g > 0.97) {
          var m0 = iso(X + Wd / 2, Y + Dp / 2, 8.75), m1 = iso(X + Wd / 2, Y + Dp / 2, 10.2);
          ctx.strokeStyle = 'rgba(237,237,239,0.7)'; ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.moveTo(m0[0], m0[1]); ctx.lineTo(m1[0], m1[1]); ctx.stroke(); ctx.lineWidth = 1;
          ctx.fillStyle = Math.sin(time * 3) > 0 ? '#ff5a5f' : '#5a1f22'; ctx.beginPath(); ctx.arc(m1[0], m1[1], Math.max(2, view.s * 0.05), 0, 6.283); ctx.fill();
        }
      }
      ctx.globalAlpha = 1;
    }

    /* ---- inside the server: its services, seen through the window as the camera flies in */
    var SVC = ['sshd', 'nginx', 'postgres', 'dns', 'cron', 'mail', 'backup', 'auth', 'api', 'cache', 'logs', 'metrics', 'vpn'];
    var LINKS = [['nginx', 'api'], ['api', 'postgres'], ['api', 'cache'], ['api', 'auth'], ['auth', 'postgres'], ['sshd', 'auth'], ['cron', 'backup'], ['backup', 'postgres'], ['logs', 'metrics'], ['mail', 'dns'], ['vpn', 'sshd'], ['nginx', 'logs']];
    var HIT = [['api', 0.35], ['auth', 0.5], ['postgres', 0.65]];
    var G = null; /* the services layout, in "inside" coordinates (1 unit = 1 screen px once we are inside) */
    function layout() {
      var phone = W < 700, cols = phone ? 3 : 5, rows = phone ? 5 : 3;
      var gw = Math.min(W * (phone ? 0.9 : 0.6), 1000), tw = gw / cols, th = Math.min(tw * 0.56, H * 0.5 / rows);
      var gx0 = CX - gw / 2 + (phone ? 0 : W * 0.14), gy0 = CY - th * rows / 2 - H * (phone ? 0.08 : 0.02);
      var pos = {}, n = 0, slot = phone ? 10 : 8;
      for (var s = 0; s < cols * rows && n <= SVC.length; s++) {
        var key = s === slot ? 'implant' : SVC[n++];
        if (key) pos[key] = { x: gx0 + (s % cols) * tw + tw * 0.06, y: gy0 + Math.floor(s / cols) * th + th * 0.08, w: tw * 0.88, h: th * 0.84 };
      }
      var ext = { x: gx0 + gw - tw * (phone ? 0.8 : 0.94), y: gy0 - th * (phone ? 0.95 : 1.1), w: tw * (phone ? 0.8 : 0.88), h: th * 0.6 };
      G = { phone: phone, cols: cols, rows: rows, gw: gw, tw: tw, th: th, gx0: gx0, gy0: gy0, pos: pos, ext: ext };
    }
    function inside(L) {
      /* camera inside the server: scale S, looking at focus F (moves onto the implant at the end) */
      var S = Math.exp(L - LS), b = G.pos.implant, u = ease((L - LS - 0.05) / (LI - LS - 0.05));
      return { S: S, fx: lerp(CX, b.x + b.w / 2, u), fy: lerp(CY, b.y + b.h / 2, u), u: u };
    }

    function drawServices(t, time, L) {
      if (L < 3.6) return;
      var cam = inside(L), ev = clamp((t - 0.45) / 0.27, 0, 1), pos = G.pos, ext = G.ext;
      function center(k) { var b = pos[k]; return [b.x + b.w / 2, b.y + b.h / 2]; }
      function hitAt(k) { for (var i = 0; i < HIT.length; i++) if (HIT[i][0] === k) return HIT[i][1]; return 2; }
      var D = 1 - 0.88 * sm((cam.u - 0.5) / 0.4); /* the rest dims once we are going into the implant */
      var implantA = sm((ev - 0.12) / 0.08) * D, beacon = ev > 0.25;
      ctx.save();
      ctx.globalAlpha = D;
      /* while we are still outside, we only see in through the window */
      if (L < LS + 0.3) {
        setCityView(L);
        poly(windowQuad(), null, null); ctx.clip();
        ctx.fillStyle = '#07080b'; ctx.fillRect(0, 0, W, H);
      }
      ctx.translate(CX, CY); ctx.scale(cam.S, cam.S); ctx.translate(-cam.fx, -cam.fy);
      /* the host's name over its services */
      ctx.fillStyle = '#6b6b74'; ctx.font = '500 12px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'bottom';
      ctx.fillText('SRV-07  /  RUNNING SERVICES', G.gx0 + G.tw * 0.06, G.gy0 - 8);
      ctx.lineWidth = 1.2;
      function link(A, B, red, speed, seed) {
        ctx.strokeStyle = red ? 'rgba(255,90,95,0.7)' : 'rgba(124,156,255,0.28)';
        ctx.setLineDash(red ? [5, 5] : []);
        ctx.beginPath(); ctx.moveTo(A[0], A[1]); ctx.lineTo(B[0], B[1]); ctx.stroke(); ctx.setLineDash([]);
        var q = ((time * speed + seed) % 1 + 1) % 1, sz = red ? 5 : 4;
        ctx.fillStyle = red ? '#ff5a5f' : '#9db8f5';
        ctx.fillRect(lerp(A[0], B[0], q) - sz / 2, lerp(A[1], B[1], q) - sz / 2, sz, sz);
      }
      LINKS.forEach(function (l, i) {
        var red = ev > Math.max(hitAt(l[0]), hitAt(l[1])) + 0.02 && (l[0] === 'api' || l[1] === 'api' || l[0] === 'auth');
        link(center(l[0]), center(l[1]), red, 0.35 + rnd(i) * 0.4, rnd(i + 9));
      });
      if (implantA > 0) {
        ctx.globalAlpha = implantA;
        HIT.forEach(function (h, i) { if (ev > h[1] - 0.05) link(center('implant'), center(h[0]), true, 0.6, i * 0.3); });
        if (beacon) link(center('implant'), [ext.x + ext.w / 2, ext.y + ext.h / 2], true, 0.9, 0);
        ctx.globalAlpha = D;
      }
      if (beacon) {
        ctx.globalAlpha = sm((ev - 0.25) / 0.06) * D;
        rrect(ext.x, ext.y, ext.w, ext.h, 8); ctx.fillStyle = '#1a0c0e'; ctx.fill(); ctx.strokeStyle = 'rgba(255,90,95,0.8)'; ctx.setLineDash([4, 4]); ctx.stroke(); ctx.setLineDash([]);
        ctx.fillStyle = '#ff8a8e'; ctx.font = '500 ' + Math.max(9, ext.h * 0.2) + 'px ' + MONO; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
        ctx.fillText('UNKNOWN HOST', ext.x + ext.w / 2, ext.y + ext.h / 2);
        ctx.globalAlpha = D;
      }
      Object.keys(pos).forEach(function (k, i) {
        var b = pos[k], imp = k === 'implant', bad = !imp && ev > hitAt(k);
        if (imp && (implantA <= 0 || cam.u > 0.55)) return;
        var glitch = imp && Math.sin(time * 23) > 0.85 && cam.u < 0.5 ? (rnd(Math.floor(time * 20)) - 0.5) * 6 : 0;
        ctx.globalAlpha = imp ? implantA : D;
        rrect(b.x + glitch, b.y, b.w, b.h, 10);
        ctx.fillStyle = imp ? '#1d0d10' : bad ? '#1a0f12' : '#0f1117'; ctx.fill();
        ctx.lineWidth = imp || bad ? 1.6 : 1; ctx.strokeStyle = imp ? '#ff5a5f' : bad ? 'rgba(255,90,95,0.75)' : 'rgba(255,255,255,0.12)';
        if (imp) ctx.setLineDash([5, 4]);
        ctx.stroke(); ctx.setLineDash([]);
        if (imp && cam.u > 0.6) return; /* the implant's own inside is drawn in screen space */
        var fs = Math.max(9, Math.min(15, b.h * 0.2));
        ctx.font = '600 ' + fs + 'px ' + MONO; ctx.textAlign = 'left'; ctx.textBaseline = 'top';
        ctx.fillStyle = imp ? '#ff8a8e' : '#ededef';
        ctx.fillText(imp ? 'sys-update' : k, b.x + b.w * 0.08 + glitch, b.y + b.h * 0.14);
        ctx.font = '500 ' + Math.max(8, fs * 0.75) + 'px ' + MONO;
        ctx.fillStyle = imp || bad ? '#ff5a5f' : '#6b6b74';
        ctx.fillText(imp ? 'not expected' : bad ? 'compromised' : 'running', b.x + b.w * 0.08, b.y + b.h * 0.14 + fs * 1.35);
        var bars = 12, bw = b.w * 0.84 / bars, base = b.y + b.h * 0.86, maxh = b.h * 0.3;
        for (var j = 0; j < bars; j++) {
          var v = 0.25 + 0.75 * Math.abs(Math.sin(time * (1.4 + rnd(i * 13 + j) * 2.2) + j * 0.7 + i));
          if (bad || imp) v = Math.min(1, v * 1.4);
          ctx.fillStyle = imp || bad ? 'rgba(255,90,95,0.75)' : 'rgba(91,141,239,0.6)';
          ctx.fillRect(b.x + b.w * 0.08 + j * bw, base - maxh * v, bw * 0.6, maxh * v);
        }
      });
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    /* ---- inside the implant: where it hides, how it stays, what it does, its code. Then light finds it. */
    var CODE = [
      ['h', 'sys-update', 'PID 4412  /  NOT EXPECTED'],
      ['s', 'WHERE IT HIDES'],
      ['l', 'path', '/tmp/.cache/.sys-update'],
      ['l', 'name', 'made to look like a system update'],
      ['s', 'HOW IT STAYS'],
      ['l', 'cron', '@reboot /tmp/.cache/.sys-update', 1],
      ['l', 'systemd', 'sys-update.service  (enabled)', 1],
      ['s', 'WHAT IT DOES'],
      ['l', 'beacon', 'every 60 s  ->  unknown host :443', 1],
      ['l', 'inject', '->  api, auth', 1],
      ['l', 'read', '->  postgres credentials', 1],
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
      var k = sm((cam.u - 0.55) / 0.45), phone = G.phone;
      var R = phone ? [W * 0.04, H * 0.09, W * 0.92, H * 0.62] : [W * 0.36, H * 0.1, W * 0.58, H * 0.8];
      var x = lerp(tx, R[0], k), y = lerp(ty, R[1], k), w = lerp(tw, R[2], k), h = lerp(th, R[3], k);
      var ev = clamp((t - 0.86) / 0.14, 0, 1);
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
    function size() {
      var r = cv.getBoundingClientRect(), dpr = Math.min(window.devicePixelRatio || 1, 2);
      W = r.width; H = r.height; CX = W / 2; CY = H / 2; M = Math.min(W, H * 1.3);
      cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      layout();
      /* LS: the window is wide enough to fill the screen. LI: the implant tile fills the screen. */
      LS = 3 + Math.log((W < 700 ? 3.2 : 1.5) * W /((WIN.x1 - WIN.x0) * C30) * 30 / M);
      var b = G.pos.implant;
      LI = LS + Math.log(Math.min(0.9 * W / b.w, 0.8 * H / b.h));
      KEYS = [[0, 0], [0.2, 3], [0.26, 3.1], [0.45, LS], [0.72, LS + 0.05], [0.86, LI], [1, LI]];
    }
    function progress() {
      var r = sec.getBoundingClientRect(), span = r.height - window.innerHeight;
      return clamp(-r.top / (span || 1), 0, 1);
    }
    function stepAt(p, L) {
      if (p < 0.04) return -1;
      if (p < E[1]) return 0;
      if (p < E[2]) return 1;
      if (p < E[3]) return 2;
      var t = local(p, 3);
      if (t < 0.45) return L < 2.2 ? 3 : 4;
      if (t < 0.55) return 5;
      if (t < 0.78) return 6;
      return 7;
    }
    var cur = -2, running = false, inView = true, t0 = performance.now();
    function render(now) {
      var p = progress(), time = reduce ? 0 : (now - t0) / 1000, t = local(p, 3), L = zoomL(t);
      ctx.clearRect(0, 0, W, H);
      drawWorld(p, time, L); drawCity(p, time, L); drawServices(t, time, L); drawImplant(t, time, L);
      if (hero) { var ha = 1 - clamp(p / 0.035, 0, 1); hero.style.opacity = ha; hero.style.visibility = ha <= 0 ? 'hidden' : 'visible'; }
      var st = stepAt(p, L);
      if (st !== cur) {
        cur = st;
        steps.forEach(function (s, k) { s.classList.toggle('on', k === st); });
        ticks.forEach(function (t, k) { t.classList.toggle('on', k === st); });
      }
    }
    function frame(now) { if (!running) return; render(now); requestAnimationFrame(frame); }
    function start() { if (running || !inView) return; running = true; requestAnimationFrame(frame); }
    size();
    render(performance.now());
    window.addEventListener('resize', function () { size(); render(performance.now()); });
    if (reduce) {
      window.addEventListener('scroll', function () { requestAnimationFrame(render); }, { passive: true });
    } else {
      if ('IntersectionObserver' in window) {
        new IntersectionObserver(function (en) { inView = en[0].isIntersecting; if (inView) start(); else running = false; }).observe(sec);
      }
      document.addEventListener('visibilitychange', function () { if (document.hidden) running = false; else start(); });
      start();
    }
  }
})();
