// The page's background: one quiet field of dots behind everything, laid on the page itself so it scrolls with the content.
// The dots near the pointer lean toward it like filings to a magnet and spring back, in white; they turn alarm red only
// at the hero chart's right end, where the spike is.
(function () {
  var cv = document.querySelector("canvas.field");
  if (!cv || !cv.getContext) return;
  var ctx = cv.getContext("2d");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 22, REACH = 230;
  var W = 0, H = 0, dpr = 1, ox = 0, cols = 0, nrows = 0;
  var rows = [];      // rows of dots covering the window plus two; rows[r] sits on page row top + r
  var top = 0;        // the page row (counted in GAPs from the top of the page) of rows[0]
  var raf = 0, on = false, power = 0;
  var px = -1e4, py = -1e4, tx = -1e4, ty = -1e4;  // the magnet (px) glides after the pointer (tx)

  function scrollY() { return window.pageYOffset || document.documentElement.scrollTop || 0; }
  function frac() { return scrollY() - top * GAP; }  // how far rows[0] has slid above the window's top
  function dot() { return { x: 0, y: 0, vx: 0, vy: 0 }; }  // x, y: its lean from home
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
    draw();
  }
  // scrolling: the rows that left the window come back on its other side, as the page's next rows
  function follow() {
    var want = Math.floor(scrollY() / GAP), k = want - top;
    if (!k) return;
    var rest = function (row) { row.forEach(function (d) { d.x = d.y = d.vx = d.vy = 0; }); };
    if (Math.abs(k) >= nrows) { top = want; rows.forEach(rest); return; }
    var moved = k > 0 ? rows.splice(0, k) : rows.splice(nrows + k, -k);
    moved.forEach(rest);
    rows = k > 0 ? rows.concat(moved) : moved.concat(rows);
    top = want;
  }

  // how hot the pointer's spot is: the chart's timeline runs from 2024 (cool) to today (hot)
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
    var hc = Math.pow(hot, 2.5), hr = 235 + hc * 20, hg = 235 - hc * 176, hb = 240 - hc * 193;  // white; alarm red only at today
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
        var a = 0.06 + heat * (0.16 + hot * 0.12), s = 1.0 + heat * (0.4 + hot * 0.25);  // kept quiet: a background
        ctx.fillStyle = "rgba(" + (R | 0) + "," + (G | 0) + "," + (B | 0) + "," + Math.min(1, a).toFixed(3) + ")";
        ctx.beginPath();
        ctx.arc(hx + d.x, hy + d.y, s, 0, 6.2832);
        ctx.fill();
      }
    }
  }

  function step() {
    raf = 0;
    follow();
    px += (tx - px) * 0.14; py += (ty - py) * 0.14;
    power += ((on ? 1 : 0) - power) * 0.08;  // the magnet fades in and out instead of switching
    var busy = Math.abs((on ? 1 : 0) - power) > 0.005 || (on && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3));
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
            var pull = Math.min(dist * 0.25, 7 + hot * 4) * f * power;
            gx = mx / dist * pull; gy = my / dist * pull;
          }
        }
        d.vx = (d.vx + (gx - d.x) * 0.16) * 0.72;
        d.vy = (d.vy + (gy - d.y) * 0.16) * 0.72;
        d.x += d.vx; d.y += d.vy;
        if (Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02 || Math.abs(d.x - gx) > 0.05 || Math.abs(d.y - gy) > 0.05) busy = true;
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
})();
