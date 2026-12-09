// The page's background: one field of dots behind everything, laid on the page itself so it scrolls with the content. The dots
// near the pointer lean toward it like filings to a magnet and spring back, heating from amber (2024, left on the hero chart)
// to alarm red (today and the projection, right). Above the chart the dots spell, in red, how many games came out on Steam in
// the past 7 days. It starts at a week's worth in January 2025, runs most of the way in a second and a half, then the last 30
// games come in one at a time like a counter that never stops: about one a second at first, slower and slower. Beside it, how
// many times January 2025's week that is. The Worker (aaronfrost.net/_api, GET /steamweek) counts the week from Steam's store
// search, Games only; the number below is the last one known when the page was built.
(function () {
  var cv = document.querySelector("canvas.field");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 22, REACH = 230;
  var JAN25 = Math.round(1487 / 31 * 7);  // a week in Jan 2025: SteamDB's 1,487 games that month (as in flood.js) = 336
  var from = JAN25, to = 1125;           // 2-8 Dec 2026, until the Worker answers
  var API = "https://aaronfrost-signup.aaronmichaelfrost.workers.dev/steamweek";
  var RUN = 1500, TAIL = 30, TAU = TAIL * 1000, t0 = 0;  // the run (ms), the games left for the slow part, its time constant
  var LANG = document.documentElement.lang || "en", nf, nf1;
  try { nf = new Intl.NumberFormat(LANG, { maximumFractionDigits: 0 }); nf1 = new Intl.NumberFormat(LANG, { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  catch (e) { nf = new Intl.NumberFormat("en"); nf1 = new Intl.NumberFormat("en", { minimumFractionDigits: 1, maximumFractionDigits: 1 }); }
  var fig = document.getElementById("flood");
  var tag = document.querySelector(".live-tag");  // LIVE, at the number's top corner
  var cap = document.querySelector(".led-cap"), vsEl = cap && cap.querySelector(".vs");  // under it: what it is, and vs Jan 2025
  var VS = (fig && fig.getAttribute("data-vs")) || "{x}× Jan 2025";
  var W = 0, H = 0, dpr = 1, ox = 0, cols = 0, nrows = 0;
  var rows = [];      // rows of dots covering the window plus two; rows[r] sits on page row top + r
  var top = 0;        // the page row (counted in GAPs from the top of the page) of rows[0]
  var lit = {};       // page cells (row * 4096 + col) the number lights
  var raf = 0, on = false, power = 0, said = "", led = null;  // led: where the number sits, in page pixels
  var px = -1e4, py = -1e4, tx = -1e4, ty = -1e4;  // the magnet (px) glides after the pointer (tx)
  var FONT = {
    "0": ["01110", "10001", "10011", "10101", "11001", "10001", "01110"], "1": ["00100", "01100", "00100", "00100", "00100", "00100", "01110"],
    "2": ["01110", "10001", "00001", "00010", "00100", "01000", "11111"], "3": ["11110", "00001", "00001", "01110", "00001", "00001", "11110"],
    "4": ["00010", "00110", "01010", "10010", "11111", "00010", "00010"], "5": ["11111", "10000", "11110", "00001", "00001", "10001", "01110"],
    "6": ["00110", "01000", "10000", "11110", "10001", "10001", "01110"], "7": ["11111", "00001", "00010", "00100", "01000", "01000", "01000"],
    "8": ["01110", "10001", "10001", "01110", "10001", "10001", "01110"], "9": ["01110", "10001", "10001", "01111", "00001", "00010", "01100"],
    ",": ["00", "00", "00", "00", "00", "01", "10"], ".": ["0", "0", "0", "0", "0", "0", "1"], " ": ["0", "0", "0", "0", "0", "0", "0"]
  };

  function digits(n) { return nf.format(Math.floor(n)).replace(/[\s  ']/g, " "); }
  function count(now) {
    if (still) return to;
    if (!t0) return from;
    var dt = now - t0, near = Math.max(from, to - TAIL);
    if (dt < RUN) { var k = dt / RUN; return from + (near - from) * (1 - Math.pow(1 - k, 3)); }
    var v = to - (to - near) * Math.exp(-(dt - RUN) / TAU);  // the gap starts at TAIL: one game a second at first
    return to - v < 0.5 ? to : v;
  }
  function scrollY() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  function frac() { return scrollY() - top * GAP; }  // how far rows[0] has slid above the window's top

  // light the page cells that spell `text` in the open space at the top left of the hero chart, above the curve
  function spell(text) {
    said = text;
    var svg = document.querySelector("svg.chart"), g = window.__flood;
    var next = {};
    led = null;
    if (svg && g) {
      var box = svg.getBoundingClientRect(), s = box.width / g.W, y0 = scrollY();
      var left = box.left + (g.x0 + 6) * s, room = (g.xNow - g.x0) * s - 40;  // stop short of today's pulsing dot
      var cells = function (t) { return t.split("").reduce(function (w, ch) { return w + (FONT[ch] ? FONT[ch][0].length + 1 : 0); }, -1); };
      if (cells(text) * GAP > room) text = text.replace(/[^0-9]/g, "");  // a narrower screen: the digits alone
      if (box.width && cells(text) * GAP <= room) {
        var c = Math.round((left - ox) / GAP), r0 = Math.round((box.top + y0 + 36 - GAP / 2) / GAP);
        led = { x: ox + c * GAP - 3, top: r0 * GAP + GAP / 2, right: ox + (c + cells(text)) * GAP, mid: (r0 + 3) * GAP + GAP / 2,
                room: box.left + g.xNow * s + 60 };  // the comparison sits high, above the spike: it may run just past today
        text.split("").forEach(function (ch) {
          var f = FONT[ch];
          if (!f) return;
          for (var y = 0; y < 7; y++) for (var x = 0; x < f[y].length; x++) if (f[y][x] === "1") next[(r0 + y) * 4096 + c + x] = 1;
          c += f[0].length + 1;
        });
      }
    }
    if (tag) {
      tag.hidden = !led;
      if (led) { tag.style.left = (led.right + 2) + "px"; tag.style.top = (led.top - 20) + "px"; }
    }
    if (cap) {
      cap.hidden = !led;
      if (led) {
        cap.style.left = (led.x + 3) + "px"; cap.style.top = (led.top + 7 * GAP - 2) + "px";
        vsEl.textContent = VS.replace("{x}", nf1.format((parseFloat(said.replace(/[^0-9]/g, "")) || to) / JAN25));
      }
      var off = !led, was = document.documentElement.classList.contains("led-off");
      if (off !== was) {  // the chart's own caption comes back (or goes), which moves the chart: place the number again
        document.documentElement.classList.toggle("led-off", off);
        requestAnimationFrame(function () { spell(said); settle(); wake(); });
      }
    }
    for (var r = 0; r < nrows; r++) for (var i = 0; i < cols; i++) {  // a digit that just changed flares
      var key = (top + r) * 4096 + i;
      if (next[key] && !lit[key]) rows[r][i].pop = 1;
    }
    lit = next;
  }

  function dot() { return { x: 0, y: 0, vx: 0, vy: 0, glow: 0, pop: 0 }; }  // x, y: its lean from home
  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = window.innerWidth; H = window.innerHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ox = (W % GAP) / 2 + GAP / 2;
    cols = Math.ceil((W - ox) / GAP); nrows = Math.ceil(H / GAP) + 2;
    top = Math.floor(scrollY() / GAP);
    rows = [];
    for (var r = 0; r < nrows; r++) { var row = []; for (var c = 0; c < cols; c++) row.push(dot()); rows.push(row); }
    spell(digits(count(performance.now())));
    settle();
    draw();
  }
  function settle() {  // the number's dots take their place at once (no flare)
    for (var r = 0; r < nrows; r++) for (var c = 0; c < cols; c++) { var d = rows[r][c]; d.glow = lit[(top + r) * 4096 + c] ? 1 : 0; d.pop = 0; }
  }
  // scrolling: the rows that left the window come back on its other side, as the page's next rows
  function follow() {
    var want = Math.floor(scrollY() / GAP), k = want - top;
    if (!k) return;
    if (Math.abs(k) >= nrows) {
      top = want;
      rows.forEach(function (row) { row.forEach(function (d) { d.x = d.y = d.vx = d.vy = d.pop = 0; }); });
      settle();
      return;
    }
    var moved = k > 0 ? rows.splice(0, k) : rows.splice(nrows + k, -k);
    moved.forEach(function (row) { row.forEach(function (d) { d.x = d.y = d.vx = d.vy = d.pop = 0; }); });
    rows = k > 0 ? rows.concat(moved) : moved.concat(rows);
    top = want;
    var a = k > 0 ? nrows - k : 0, b = k > 0 ? nrows : -k;
    for (var r = a; r < b; r++) for (var c = 0; c < cols; c++) rows[r][c].glow = lit[(top + r) * 4096 + c] ? 1 : 0;
  }

  // how hot the pointer's spot is: the chart's timeline runs from 2024 (cool) to today (hot); past today stays hot
  function hotAt(x) {
    var svg = document.querySelector("svg.chart"), g = window.__flood, f;
    var box = svg && svg.getBoundingClientRect();
    if (box && g && box.bottom > 0 && box.top < H) { var s = box.width / g.W; f = (x - box.left - g.x0 * s) / ((g.xNow - g.x0) * s); }
    else f = x / Math.max(1, W);
    f = Math.max(0, Math.min(1, f));
    return f * f;
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    var hot = hotAt(px), p = power, fy = frac();
    if (p > 0.01) {  // an ember under the magnet, hotter and redder toward today
      var g = ctx.createRadialGradient(px, py, 0, px, py, REACH * (1.2 + hot * 0.5));
      g.addColorStop(0, "rgba(255, " + (120 - hot * 70 | 0) + ", 40, " + ((0.05 + hot * 0.15) * p).toFixed(3) + ")");
      g.addColorStop(1, "rgba(255, 60, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    var hr = 255, hg = 176 - hot * 117, hb = 32 + hot * 15;  // the hot colour: amber in the past, alarm red today
    var litA = 0.72 + p * 0.2;                                // the number's dots: red, brighter while you're here
    for (var r = 0; r < nrows; r++) {
      var hy = r * GAP + GAP / 2 - fy;
      for (var c = 0; c < cols; c++) {
        var d = rows[r][c], hx = ox + c * GAP;
        var moved = Math.min(1, Math.sqrt(d.x * d.x + d.y * d.y) / 18), near = 0;
        if (p > 0.01) {
          var mx = px - hx, my = py - hy, dist = Math.sqrt(mx * mx + my * my);
          near = Math.max(0, 1 - dist / (REACH * (1 + hot * 0.3))) * p;
        }
        var heat = Math.max(moved, near * 0.9);
        var R = 150 + heat * (hr - 150), G = 150 + heat * (hg - 150), B = 160 + heat * (hb - 160);
        var a = 0.1 + heat * (0.4 + hot * 0.25), s = 1.0 + heat * (0.9 + hot * 0.5);
        if (d.glow > 0.01) {  // part of the number: alarm red
          var k = d.glow;
          R += (255 - R) * k; G += (59 + d.pop * 90 - G) * k; B += (47 + d.pop * 40 - B) * k;
          a = Math.max(a, k * Math.min(1, litA + d.pop * 0.4));
          s = s * (1 - k) + k * (3.0 + d.pop * 1.6);
        }
        ctx.fillStyle = "rgba(" + (R | 0) + "," + (G | 0) + "," + (B | 0) + "," + Math.min(1, a).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(hx + d.x, hy + d.y, s, 0, 6.2832);
        ctx.fill();
      }
    }
  }

  function step(now) {
    raf = 0;
    follow();
    px += (tx - px) * 0.14; py += (ty - py) * 0.14;
    power += ((on ? 1 : 0) - power) * 0.08;  // the magnet fades in and out instead of switching
    var busy = Math.abs((on ? 1 : 0) - power) > 0.005 || (on && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3));
    if (t0 && (to - count(now)) * 1000 / TAU > 4) busy = true;  // climbing fast: every frame; slower ticks wake it below
    var text = digits(count(now));
    if (text !== said) spell(text);
    var hot = hotAt(px), fy = frac();
    for (var r = 0; r < nrows; r++) {
      var hy = r * GAP + GAP / 2 - fy;
      for (var c = 0; c < cols; c++) {
        var d = rows[r][c], hx = ox + c * GAP, gx = 0, gy = 0;
        if (power > 0.01) {
          // each dot leans toward the magnet from its HOME, never past it: no dot can overshoot and jitter
          var mx = px - hx, my = py - hy, dist = Math.sqrt(mx * mx + my * my) + 0.01;
          if (dist < REACH) {
            var f = 1 - dist / REACH;
            f = f * f * (3 - 2 * f);
            var pull = Math.min(dist * 0.45, 20 + hot * 14) * f * power;
            gx = mx / dist * pull; gy = my / dist * pull;
          }
        }
        d.vx = (d.vx + (gx - d.x) * 0.16) * 0.72;
        d.vy = (d.vy + (gy - d.y) * 0.16) * 0.72;
        d.x += d.vx; d.y += d.vy;
        var want = lit[(top + r) * 4096 + c] ? 1 : 0;
        d.glow += (want - d.glow) * 0.3;  // the number's dots fade in and out as digits change
        d.pop *= 0.93;
        if (Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02 || Math.abs(d.x - gx) > 0.05 || Math.abs(d.y - gy) > 0.05 ||
            Math.abs(want - d.glow) > 0.01 || d.pop > 0.02) busy = true;
      }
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
  window.addEventListener("scroll", wake, { passive: true });  // the dots ride along with the page
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(size, 150); });
  size();
  if (!still) setTimeout(function () { t0 = performance.now(); wake(); }, 150);  // the count starts with the chart's line
  setInterval(function () { if (t0 && digits(count(performance.now())) !== said) wake(); }, 150);  // the next game ticks in
  try {  // the latest 7 days; if it differs from the built-in number, the count carries on to it
    fetch(API).then(function (r) { return r.json(); }).then(function (j) {
      if (!j || !(j.n > 0) || j.n === to) return;
      var now = performance.now();
      from = count(now); to = j.n; t0 = t0 ? now : 0;
      wake();
    }).catch(function () {});
  } catch (e) {}
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(function () { spell(digits(count(performance.now()))); settle(); wake(); });
})();
