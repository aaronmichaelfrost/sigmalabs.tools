// The page's background: one field of dots behind everything. The dots near the pointer lean toward it like filings to a
// magnet and spring back; the field heats from amber (the past, left) to alarm red (today, right). Above the hero chart's
// curve the dots spell the month under the pointer, like a departure board (a 5x7 dot font), counting up to today.
(function () {
  var cv = document.querySelector("canvas.field");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 22, REACH = 230, MONTHS = 36;  // Jan 2024 .. Dec 2026 (today)
  var LANG = document.documentElement.lang || "en", fmt;
  try { fmt = new Intl.DateTimeFormat(LANG, { month: "numeric", year: "2-digit", timeZone: "UTC" }); }
  catch (e) { fmt = new Intl.DateTimeFormat("en", { month: "numeric", year: "2-digit", timeZone: "UTC" }); }
  var W = 0, H = 0, dpr = 1, dots = [], grid = [], cols = 0, rows = 0, ox = 0, oy = 0;
  var raf = 0, on = false, power = 0, month = MONTHS - 1, shown = "";
  var px = -1e4, py = -1e4, tx = -1e4, ty = -1e4;  // the magnet (px) glides after the pointer (tx)
  var FONT = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    "/": ["00001", "00010", "00010", "00100", "01000", "01000", "10000"], ".": ["00", "00", "00", "00", "00", "11", "11"],
    "-": ["000", "000", "000", "111", "000", "000", "000"], " ": ["00", "00", "00", "00", "00", "00", "00"]
  };

  function label(m) { return fmt.format(new Date(Date.UTC(2024, m, 1))); }
  function chartBox() {  // the hero chart on screen, or null when it has scrolled away
    var svg = document.querySelector("svg.chart");
    if (!svg) return null;
    var r = svg.getBoundingClientRect();
    return r.height && r.bottom > 0 && r.top < H ? r : null;
  }

  // light the dots that spell `text` in the open space above the chart's curve, a little left of centre
  function spell(text, force) {
    var box = chartBox(), key = text + (box ? Math.round(box.top / GAP) : "none");
    if (key === shown && !force) return;
    shown = key;
    for (var i = 0; i < dots.length; i++) dots[i].lit = 0;
    if (!box) return;
    var chars = text.split("").filter(function (ch) { return FONT[ch]; });
    var width = chars.reduce(function (w, ch) { return w + FONT[ch][0].length + 1; }, -1);
    var cy = box.top + box.height * 0.36;
    var c = Math.round((box.left + box.width * 0.46 - ox) / GAP - width / 2), r0 = Math.round((cy - oy) / GAP - 3);
    chars.forEach(function (ch) {
      var g = FONT[ch];
      for (var y = 0; y < 7; y++) for (var x = 0; x < g[y].length; x++) {
        var rr = r0 + y, cc = c + x;
        if (g[y][x] === "1" && rr >= 0 && rr < rows && cc >= 0 && cc < cols) grid[rr * cols + cc].lit = 1;
      }
      c += g[0].length + 1;
    });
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
      var d = { hx: ox + c * GAP, hy: oy + r * GAP, x: ox + c * GAP, y: oy + r * GAP, vx: 0, vy: 0, lit: 0, glow: 0 };
      dots.push(d); grid.push(d);
    }
    spell(label(month), true);
    dots.forEach(function (d) { d.glow = d.lit; });
    draw();
  }

  // the chart's timeline runs across the page's column (flood.js): 2024 on the left, today on the right
  function timeAt(x) {
    var col = Math.min(W, 1120), x0 = (W - col) / 2 + 28, x1 = (W + col) / 2 - 28, step = (x1 - x0) / 34;
    return Math.max(0, Math.min(MONTHS - 1, Math.round((x - x0) / step)));
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var hot = Math.pow(month / (MONTHS - 1), 2), p = power;
    if (p > 0.01) {  // an ember under the magnet, hotter and redder toward today
      var g = ctx.createRadialGradient(px, py, 0, px, py, REACH * (1.2 + hot * 0.5));
      g.addColorStop(0, "rgba(255, " + (120 - hot * 70 | 0) + ", 40, " + ((0.05 + hot * 0.15) * p).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255, 60, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    var hr = 255, hg = 176 - hot * 117, hb = 32 + hot * 15;  // the hot colour: amber in the past, alarm red today
    var litA = 0.3 + p * (0.3 + hot * 0.35);                  // the date's dots: dim at rest, bright while you look
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      var dx = d.x - d.hx, dy = d.y - d.hy, moved = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 18);
      var near = 0;
      if (p > 0.01) {
        var mx = px - d.hx, my = py - d.hy, dist = Math.sqrt(mx * mx + my * my);
        near = Math.max(0, 1 - dist / (REACH * (1 + hot * 0.3))) * p;
      }
      var heat = Math.max(moved, near * 0.9, d.glow * (0.7 + p * (0.05 + hot * 0.25)));
      var r = 150 + heat * (hr - 150), gC = 150 + heat * (hg - 150), b = 160 + heat * (hb - 160);
      var a = Math.max(0.1 + heat * (0.4 + hot * 0.25) * (1 - d.glow), d.glow * litA);
      ctx.fillStyle = "rgba(" + (r | 0) + "," + (gC | 0) + "," + (b | 0) + "," + Math.min(1, a).toFixed(3) + ")";
      var s = 1.0 + heat * (0.9 + hot * 0.5) * (1 - d.glow * 0.5) + d.glow * 2.2;
      ctx.beginPath();
      ctx.arc(d.x, d.y, s, 0, 6.2832);
      ctx.fill();
    }
  }

  function step() {
    raf = 0;
    px += (tx - px) * 0.14; py += (ty - py) * 0.14;
    power += ((on ? 1 : 0) - power) * 0.08;  // the magnet fades in and out instead of switching
    var busy = Math.abs((on ? 1 : 0) - power) > 0.005 || (on && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3));
    var m = on ? timeAt(px) : MONTHS - 1;
    if (m !== month) month = m;
    spell(label(month));
    var hot = Math.pow(month / (MONTHS - 1), 2);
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
      d.glow += (d.lit - d.glow) * 0.3;  // the date's dots fade in and out as the month changes
      if (Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02 || Math.abs(d.x - gx) > 0.05 || Math.abs(d.y - gy) > 0.05 ||
          Math.abs(d.lit - d.glow) > 0.01) busy = true;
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
  window.addEventListener("scroll", wake, { passive: true });  // the date rides along with the chart
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(size, 150); });
  size();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { spell(label(month), true); wake(); });
})();
