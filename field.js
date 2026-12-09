// The page's background: one field of dots behind everything. The dots near the pointer lean toward it like filings to a
// magnet and spring back, heating from amber (2024, left on the hero chart) to alarm red (today and the projection, right).
// Above the chart the dots spell, in red, how many games are on Steam: the count climbs from January 2024's to today's while
// the chart's line draws, then keeps rising live at the chart's projected rate (flood.js: +3.8% a month from Nov 2026).
(function () {
  var cv = document.querySelector("canvas.field");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 22, REACH = 230;
  // Games on Steam: Steam's store search on 9 Dec 2026 15:09 UTC, 194,313 games minus 16,607 not out yet.
  var BASE = 177706, BASE_T = Date.UTC(2026, 11, 9, 15, 9);
  var G = 1.038, NOV = 5584, NOV_T = Date.UTC(2026, 10, 15), MONTH = 30.4375 * 864e5;  // the projection, as in flood.js
  var SINCE_2024 = 69329;  // released Jan 2024 .. Nov 2026 (SteamDB's monthly counts, as in flood.js)
  function grown(t) { return NOV / Math.log(G) * Math.pow(G, (t - NOV_T) / MONTH); }  // projected releases, summed up to t
  function countAt(t) { return BASE + grown(Math.max(t, BASE_T)) - grown(BASE_T); }
  var START = BASE - SINCE_2024 - (grown(BASE_T) - grown(Date.UTC(2026, 11, 1)));  // the count on 1 Jan 2024
  var RISE = 2300, t0 = 0;  // ms the climb takes, with the chart's line
  var LANG = document.documentElement.lang || "en", nf;
  try { nf = new Intl.NumberFormat(LANG, { maximumFractionDigits: 0 }); } catch (e) { nf = new Intl.NumberFormat("en"); }
  var fig = document.getElementById("flood");
  var LABEL = (fig && fig.getAttribute("data-total")) || "games on Steam, and counting";
  var W = 0, H = 0, dpr = 1, dots = [], grid = [], cols = 0, rows = 0, ox = 0, oy = 0;
  var raf = 0, on = false, power = 0, shown = "", said = "", led = null;  // led: where the number sits, in page pixels
  var px = -1e4, py = -1e4, tx = -1e4, ty = -1e4;  // the magnet (px) glides after the pointer (tx)
  var FONT = {
    "0": ["0110", "1001", "1001", "1001", "1001", "1001", "0110"], "1": ["0010", "0110", "0010", "0010", "0010", "0010", "0111"],
    "2": ["0110", "1001", "0001", "0010", "0100", "1000", "1111"], "3": ["1110", "0001", "0001", "0110", "0001", "0001", "1110"],
    "4": ["0010", "0110", "1010", "1010", "1111", "0010", "0010"], "5": ["1111", "1000", "1110", "0001", "0001", "1001", "0110"],
    "6": ["0110", "1000", "1000", "1110", "1001", "1001", "0110"], "7": ["1111", "0001", "0010", "0010", "0100", "0100", "0100"],
    "8": ["0110", "1001", "1001", "0110", "1001", "1001", "0110"], "9": ["0110", "1001", "1001", "0111", "0001", "0001", "0110"],
    ",": ["00", "00", "00", "00", "00", "01", "10"], ".": ["0", "0", "0", "0", "0", "0", "1"], " ": ["0", "0", "0", "0", "0", "0", "0"]
  };

  function digits(n) { return nf.format(Math.floor(n)).replace(/[\s  ']/g, " "); }
  function count(now) {
    var live = countAt(Date.now());
    if (still) return live;
    if (!t0) return START;
    var k = Math.min(1, (now - t0) / RISE);
    return START + (live - START) * (1 - Math.pow(1 - k, 3));
  }
  function chartBox() {  // the hero chart on screen, or null when it has scrolled away
    var svg = document.querySelector("svg.chart");
    if (!svg) return null;
    var r = svg.getBoundingClientRect();
    return r.height && r.bottom > 0 && r.top < H ? r : null;
  }

  // light the dots that spell `text` in the open space at the top left of the chart, above the curve
  function spell(text, force) {
    var box = chartBox(), key = text + (box ? Math.round(box.top / GAP) + ":" + Math.round(box.left) : "none");
    said = text;
    if (key === shown && !force) return;
    shown = key;
    led = null;
    var g = window.__flood, scale = box && g ? box.width / g.W : 1;
    var left = box ? box.left + ((g ? g.x0 : 28) + 6) * scale : 0;
    var room = box && g ? (g.xNow - g.x0) * scale - 40 : 0;  // stop short of today's pulsing dot
    function cells(t) { return t.split("").reduce(function (w, ch) { return w + (FONT[ch] ? FONT[ch][0].length + 1 : 0); }, -1); }
    if (cells(text) * GAP > room) text = text.replace(/[^0-9]/g, "");  // a narrower screen: the digits alone
    var chars = text.split("").filter(function (ch) { return FONT[ch]; }), width = cells(text);
    var on2 = {};
    if (box && width * GAP <= room) {
      var c = Math.round((left - ox) / GAP), r0 = Math.max(0, Math.round((box.top + 36 - oy) / GAP));
      led = { x: ox + c * GAP - 3, y: oy + (r0 + 7) * GAP + 6 };
      chars.forEach(function (ch) {
        var f = FONT[ch];
        for (var y = 0; y < 7; y++) for (var x = 0; x < f[y].length; x++) {
          var rr = r0 + y, cc = c + x;
          if (f[y][x] === "1" && rr < rows && cc >= 0 && cc < cols) on2[rr * cols + cc] = 1;
        }
        c += f[0].length + 1;
      });
    }
    for (var i = 0; i < grid.length; i++) {
      var d = grid[i], lit = on2[i] ? 1 : 0;
      if (lit && !d.lit) d.pop = 1;  // a digit that just changed flares
      d.lit = lit;
    }
  }

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = []; grid = [];
    ox = (W % GAP) / 2 + GAP / 2; oy = (H % GAP) / 2 + GAP / 2;
    cols = Math.ceil((W - ox) / GAP); rows = Math.ceil((H - oy) / GAP);
    for (var r = 0; r < rows; r++) for (var c = 0; c < cols; c++) {
      var d = { hx: ox + c * GAP, hy: oy + r * GAP, x: ox + c * GAP, y: oy + r * GAP, vx: 0, vy: 0, lit: 0, glow: 0, pop: 0 };
      dots.push(d); grid.push(d);
    }
    spell(digits(count(performance.now())), true);
    dots.forEach(function (d) { d.glow = d.lit; d.pop = 0; });
    draw();
  }

  // how hot the pointer's spot is: the chart's timeline runs from 2024 (cool) to today (hot); past today stays hot
  function hotAt(x) {
    var box = chartBox(), g = window.__flood, f;
    if (box && g) {
      var s = box.width / g.W;
      f = (x - box.left - g.x0 * s) / ((g.xNow - g.x0) * s);
    } else f = x / Math.max(1, W);
    f = Math.max(0, Math.min(1, f));
    return f * f;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var hot = hotAt(px), p = power;
    if (p > 0.01) {  // an ember under the magnet, hotter and redder toward today
      var g = ctx.createRadialGradient(px, py, 0, px, py, REACH * (1.2 + hot * 0.5));
      g.addColorStop(0, "rgba(255, " + (120 - hot * 70 | 0) + ", 40, " + ((0.05 + hot * 0.15) * p).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255, 60, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    var hr = 255, hg = 176 - hot * 117, hb = 32 + hot * 15;  // the hot colour: amber in the past, alarm red today
    var litA = 0.72 + p * 0.2;                                // the count's dots: red, brighter while you're here
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      var dx = d.x - d.hx, dy = d.y - d.hy, moved = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 18);
      var near = 0;
      if (p > 0.01) {
        var mx = px - d.hx, my = py - d.hy, dist = Math.sqrt(mx * mx + my * my);
        near = Math.max(0, 1 - dist / (REACH * (1 + hot * 0.3))) * p;
      }
      var heat = Math.max(moved, near * 0.9);
      var r = 150 + heat * (hr - 150), gC = 150 + heat * (hg - 150), b = 160 + heat * (hb - 160);
      var a = 0.1 + heat * (0.4 + hot * 0.25), s = 1.0 + heat * (0.9 + hot * 0.5);
      if (d.glow > 0.01) {  // part of the count: alarm red
        var k = d.glow;
        r += (255 - r) * k; gC += (59 + d.pop * 90 - gC) * k; b += (47 + d.pop * 40 - b) * k;
        a = Math.max(a, k * Math.min(1, litA + d.pop * 0.4));
        s = s * (1 - k) + k * (3.0 + d.pop * 1.6);
      }
      ctx.fillStyle = "rgba(" + (r | 0) + "," + (gC | 0) + "," + (b | 0) + "," + Math.min(1, a).toFixed(3) + ")";
      ctx.beginPath();
      ctx.arc(d.x, d.y, s, 0, 6.2832);
      ctx.fill();
    }
    if (led) {  // what the number is
      ctx.font = "500 13px Geist, system-ui, sans-serif";
      ctx.fillStyle = "rgba(255, 110, 95, " + (0.55 + p * 0.2).toFixed(2) + ")";
      ctx.fillText(LABEL, led.x, led.y + 8);
    }
  }

  function step(now) {
    raf = 0;
    px += (tx - px) * 0.14; py += (ty - py) * 0.14;
    power += ((on ? 1 : 0) - power) * 0.08;  // the magnet fades in and out instead of switching
    var busy = Math.abs((on ? 1 : 0) - power) > 0.005 || (on && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3));
    if (t0 && now - t0 < RISE) busy = true;   // still climbing
    spell(digits(count(now)));
    var hot = hotAt(px);
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i], gx = d.hx, gy = d.hy;
      if (power > 0.01) {
        // each dot leans toward the magnet from its HOME, never past it: no dot can overshoot and jitter
        var mx = px - d.hx, my = py - d.hy, dist = Math.sqrt(mx * mx + my * my) + 0.01;
        if (dist < REACH) {
          var f = 1 - dist / REACH;
          f = f * f * (3 - 2 * f);
          var pull = Math.min(dist * 0.45, 20 + hot * 14) * f * power;
          gx += mx / dist * pull; gy += my / dist * pull;
        }
      }
      d.vx = (d.vx + (gx - d.x) * 0.16) * 0.72;
      d.vy = (d.vy + (gy - d.y) * 0.16) * 0.72;
      d.x += d.vx; d.y += d.vy;
      d.glow += (d.lit - d.glow) * 0.3;  // the count's dots fade in and out as digits change
      d.pop *= 0.93;
      if (Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02 || Math.abs(d.x - gx) > 0.05 || Math.abs(d.y - gy) > 0.05 ||
          Math.abs(d.lit - d.glow) > 0.01 || d.pop > 0.02) busy = true;
    }
    draw();
    if (busy) raf = requestAnimationFrame(step);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(step); }

  if (!still) {
    window.addEventListener("pointermove", function (e) {
      tx = e.clientX; ty = e.clientY;
      if (!on) { if (power < 0.02) { px = tx; py = ty; } on = true; }
      wake();
    }, { passive: true });
    document.documentElement.addEventListener("pointerleave", function () { on = false; wake(); });
    window.addEventListener("blur", function () { on = false; wake(); });
  }
  window.addEventListener("scroll", wake, { passive: true });  // the number rides along with the chart
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(size, 150); });
  size();
  // the count climbs with the chart's line (flood.js starts drawing on the next frame), then ticks up live
  if (!still) setTimeout(function () { t0 = performance.now(); wake(); }, 150);
  setInterval(function () { if (digits(count(performance.now())) !== said) wake(); }, 1000);  // a new game: the count ticks up
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { spell(digits(count(performance.now())), true); wake(); });
})();
