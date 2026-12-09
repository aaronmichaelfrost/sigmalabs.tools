// The hero's background: a field of dots pulled toward the pointer like filings to a magnet. Each dot springs back to its
// place; the pull trails the pointer a little, and the dots near it heat from grey through amber to red.
(function () {
  var cv = document.querySelector(".hero .field");
  if (!cv || !cv.getContext) return;
  var hero = cv.parentElement, ctx = cv.getContext("2d");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var GAP = 28, REACH = 230;
  var W = 0, H = 0, dpr = 1, dots = [], raf = 0, on = false;
  var px = -1e4, py = -1e4, tx = -1e4, ty = -1e4;  // the field's magnet (px) glides after the pointer (tx)

  function size() {
    dpr = Math.min(2, window.devicePixelRatio || 1);
    W = hero.clientWidth; H = hero.clientHeight;
    cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
    cv.style.width = W + "px"; cv.style.height = H + "px";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    dots = [];
    var ox = (W % GAP) / 2 + GAP / 2, oy = (H % GAP) / 2 + GAP / 2;
    for (var y = oy; y < H; y += GAP) for (var x = ox; x < W; x += GAP) dots.push({ hx: x, hy: y, x: x, y: y, vx: 0, vy: 0 });
    draw();
  }

  function draw() {
    ctx.clearRect(0, 0, W, H);
    if (on) {  // a faint ember under the magnet
      var g = ctx.createRadialGradient(px, py, 0, px, py, REACH * 1.3);
      g.addColorStop(0, "rgba(255, 70, 40, 0.10)");
      g.addColorStop(1, "rgba(255, 70, 40, 0)");
      ctx.fillStyle = g;
      ctx.fillRect(0, 0, W, H);
    }
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i];
      var dx = d.x - d.hx, dy = d.y - d.hy, moved = Math.min(1, Math.sqrt(dx * dx + dy * dy) / 18);
      var near = 0;
      if (on) {
        var mx = px - d.hx, my = py - d.hy, dist = Math.sqrt(mx * mx + my * my);
        near = Math.max(0, 1 - dist / REACH);
      }
      var heat = Math.max(moved, near * 0.9);
      // grey -> amber -> red as the dot heats up
      var r = heat < 0.5 ? 150 + heat * 2 * 105 : 255;
      var gC = heat < 0.5 ? 150 + heat * 2 * 26 : 176 - (heat - 0.5) * 2 * 117;
      var b = heat < 0.5 ? 160 - heat * 2 * 128 : 32 + (heat - 0.5) * 2 * 15;
      ctx.fillStyle = "rgba(" + (r | 0) + "," + (gC | 0) + "," + (b | 0) + "," + (0.16 + heat * 0.7).toFixed(3) + ")";
      var s = 1.2 + heat * 1.6;
      ctx.beginPath();
      ctx.arc(d.x, d.y, s, 0, 6.2832);
      ctx.fill();
    }
  }

  function step() {
    raf = 0;
    px += (tx - px) * 0.14; py += (ty - py) * 0.14;
    var busy = on && (Math.abs(tx - px) > 0.3 || Math.abs(ty - py) > 0.3);
    for (var i = 0; i < dots.length; i++) {
      var d = dots[i], gx = d.hx, gy = d.hy;
      if (on) {
        // each dot's goal leans toward the magnet from its HOME, never past it: no dot can overshoot and jitter
        var mx = px - d.hx, my = py - d.hy, dist = Math.sqrt(mx * mx + my * my) + 0.01;
        if (dist < REACH) {
          var f = 1 - dist / REACH;
          f = f * f * (3 - 2 * f);                      // smooth falloff
          var pull = Math.min(dist * 0.45, 26) * f;    // at most 45% of the way, 26 px
          gx += mx / dist * pull; gy += my / dist * pull;
        }
      }
      d.vx = (d.vx + (gx - d.x) * 0.16) * 0.72;      // a critically damped ease to the goal
      d.vy = (d.vy + (gy - d.y) * 0.16) * 0.72;
      d.x += d.vx; d.y += d.vy;
      if (Math.abs(d.vx) > 0.02 || Math.abs(d.vy) > 0.02 || Math.abs(d.x - gx) > 0.05 || Math.abs(d.y - gy) > 0.05) busy = true;
    }
    draw();
    if (busy) raf = requestAnimationFrame(step);
  }
  function wake() { if (!raf) raf = requestAnimationFrame(step); }

  if (!still) {
    hero.addEventListener("pointermove", function (e) {
      var r = hero.getBoundingClientRect();
      tx = e.clientX - r.left; ty = e.clientY - r.top;
      if (!on) { px = tx; py = ty; on = true; }
      wake();
    });
    hero.addEventListener("pointerleave", function () { on = false; wake(); });
  }
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(size, 150); });
  size();
})();
