// The hero chart: games released on Steam per month (SteamDB), drawn as SVG, following the mouse.
(function () {
  var D = [["2024-01",1236],["2024-02",1465],["2024-03",1416],["2024-04",1377],["2024-05",1577],["2024-06",1441],
    ["2024-07",1570],["2024-08",1677],["2024-09",1442],["2024-10",1798],["2024-11",1792],["2024-12",1615],
    ["2025-01",1487],["2025-02",1410],["2025-03",1861],["2025-04",1791],["2025-05",1710],["2025-06",1678],
    ["2025-07",1856],["2025-08",1784],["2025-09",1626],["2025-10",2032],["2025-11",2150],["2025-12",1772],
    ["2026-01",1608],["2026-02",1750],["2026-03",2409],["2026-04",2219],["2026-05",1914],["2026-06",2094],
    ["2026-07",2616],["2026-08",2788],["2026-09",2917],["2026-10",3867],["2026-11",5584]];
  var LAUNCH = "2026-10";  // our first game came out October 1
  var MONTHS = ["Jan","Feb","Mar","Apr","May","Jun","Jul","Aug","Sep","Oct","Nov","Dec"];
  var NS = "http://www.w3.org/2000/svg";
  var fig = document.getElementById("flood");
  if (!fig) return;
  var svg = fig.querySelector("svg"), tip = fig.querySelector(".flood-tip");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var W, H, pad, pts = [], cross, dot, drawn = false, last = D.length - 1, launchI = 0;
  D.forEach(function (d, i) { if (d[0] === LAUNCH) launchI = i; });

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }
  function month(ym, long) {
    var m = MONTHS[+ym.slice(5) - 1];
    return long ? m + " " + ym.slice(0, 4) : m + " ’" + ym.slice(2, 4);
  }
  function smooth(p) {  // monotone cubic through the points, so the curve never overshoots a month
    var n = p.length, dx = [], m = [], t = [], i;
    for (i = 0; i < n - 1; i++) { dx[i] = p[i + 1][0] - p[i][0]; m[i] = (p[i + 1][1] - p[i][1]) / dx[i]; }
    t[0] = m[0]; t[n - 1] = m[n - 2];
    for (i = 1; i < n - 1; i++) t[i] = m[i - 1] * m[i] <= 0 ? 0 : (m[i - 1] + m[i]) / 2;
    for (i = 0; i < n - 1; i++) {
      if (m[i] === 0) { t[i] = t[i + 1] = 0; continue; }
      var a = t[i] / m[i], b = t[i + 1] / m[i], s = a * a + b * b;
      if (s > 9) { var k = 3 / Math.sqrt(s); t[i] = k * a * m[i]; t[i + 1] = k * b * m[i]; }
    }
    var d = "M" + p[0][0].toFixed(1) + "," + p[0][1].toFixed(1);
    for (i = 0; i < n - 1; i++) {
      var h = dx[i] / 3;
      d += " C" + (p[i][0] + h).toFixed(1) + "," + (p[i][1] + h * t[i]).toFixed(1) + " " + (p[i + 1][0] - h).toFixed(1) + "," +
        (p[i + 1][1] - h * t[i + 1]).toFixed(1) + " " + p[i + 1][0].toFixed(1) + "," + p[i + 1][1].toFixed(1);
    }
    return d;
  }

  function draw() {
    W = fig.clientWidth;
    var narrow = W < 600;
    H = Math.round(Math.max(240, Math.min(400, W * 0.36)));
    pad = { l: narrow ? 34 : 46, r: narrow ? 16 : 28, t: 30, b: 34 };
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var x = function (i) { return pad.l + i * (W - pad.l - pad.r) / (D.length - 1); };
    var y = function (v) { return pad.t + (1 - v / 6000) * (H - pad.t - pad.b); };
    pts = D.map(function (d, i) { return [x(i), y(d[1])]; });

    var defs = el("defs", {});
    var lg = el("linearGradient", { id: "fl-line", x1: "0", y1: "0", x2: "1", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#6d8cff" }, lg);
    el("stop", { offset: "0.7", "stop-color": "#a78bfa" }, lg);
    el("stop", { offset: "1", "stop-color": "#ff6b4a" }, lg);
    var ag = el("linearGradient", { id: "fl-area", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#8b7dff", "stop-opacity": "0.30" }, ag);
    el("stop", { offset: "1", "stop-color": "#8b7dff", "stop-opacity": "0" }, ag);
    var glow = el("filter", { id: "fl-glow", x: "-20%", y: "-20%", width: "140%", height: "140%" }, defs);
    el("feGaussianBlur", { stdDeviation: "6", result: "b" }, glow);
    var mg = el("feMerge", {}, glow);
    el("feMergeNode", { in: "b" }, mg);
    el("feMergeNode", { in: "SourceGraphic" }, mg);

    for (var v = 1000; v <= 6000; v += 1000) {
      el("line", { x1: pad.l, x2: W - pad.r, y1: y(v), y2: y(v), class: "fl-grid" });
      el("text", { x: pad.l - 10, y: y(v) + 4, class: "fl-axis", "text-anchor": "end" }).textContent = (v / 1000) + "k";
    }
    D.forEach(function (d, i) {
      var mm = +d[0].slice(5);
      if (mm === 1 || (!narrow && mm === 7)) {
        el("text", { x: x(i), y: H - 10, class: "fl-axis", "text-anchor": "middle" }).textContent = month(d[0]);
      }
    });

    // our launch
    var lx = x(launchI);
    el("line", { x1: lx, x2: lx, y1: pad.t - 6, y2: H - pad.b, class: "fl-launch" });
    var lt = el("text", { x: lx - 8, y: H - pad.b - 10, class: "fl-launch-label", "text-anchor": "end" });
    lt.textContent = narrow ? "Our launch" : "Our first game launches";

    var area = smooth(pts) + " L" + pts[last][0] + "," + (H - pad.b) + " L" + pts[0][0] + "," + (H - pad.b) + " Z";
    var areaEl = el("path", { d: area, fill: "url(#fl-area)", class: "fl-areafill" });
    var line = el("path", { d: smooth(pts), fill: "none", stroke: "url(#fl-line)", "stroke-width": "3", "stroke-linecap": "round", filter: "url(#fl-glow)" });

    // the latest month, always marked
    el("circle", { cx: pts[last][0], cy: pts[last][1], r: 11, class: "fl-pulse" });
    el("circle", { cx: pts[last][0], cy: pts[last][1], r: 4.5, class: "fl-end" });

    cross = el("line", { x1: 0, x2: 0, y1: pad.t - 6, y2: H - pad.b, class: "fl-cross" });
    dot = el("circle", { r: 5.5, class: "fl-dot" });

    if (!drawn && !still) {
      var len = line.getTotalLength();
      line.style.strokeDasharray = len;
      line.style.strokeDashoffset = len;
      areaEl.style.opacity = 0;
      requestAnimationFrame(function () {
        line.style.transition = "stroke-dashoffset 1.8s cubic-bezier(.6,.1,.2,1)";
        areaEl.style.transition = "opacity 1.2s ease 0.9s";
        line.style.strokeDashoffset = 0;
        areaEl.style.opacity = 1;
      });
    }
    drawn = true;
    focus(last, false);
  }

  function focus(i, hovering) {
    var p = pts[i], d = D[i];
    cross.setAttribute("x1", p[0]); cross.setAttribute("x2", p[0]);
    cross.style.opacity = hovering ? 1 : 0;
    dot.setAttribute("cx", p[0]); dot.setAttribute("cy", p[1]);
    var note = i === launchI ? "<em>Our first game launches</em>" : (i === last ? "<em>About 3x a normal month</em>" : "");
    tip.innerHTML = "<b>" + d[1].toLocaleString("en-US") + "</b> games released<span>" + month(d[0], true) + "</span>" + note;
    var left = p[0] / W * 100, top = p[1] / H * 100;
    tip.style.left = left + "%";
    tip.style.top = top + "%";
    tip.classList.toggle("flip", p[0] > W - 190);
  }

  fig.addEventListener("pointermove", function (e) {
    var r = svg.getBoundingClientRect();
    var px = (e.clientX - r.left) * W / r.width;
    var i = Math.round((px - pad.l) / ((W - pad.l - pad.r) / (D.length - 1)));
    focus(Math.max(0, Math.min(last, i)), true);
    var fr = fig.getBoundingClientRect();
    var mx = (e.clientX - fr.left) / fr.width, my = (e.clientY - fr.top) / fr.height;
    fig.style.setProperty("--mx", (mx * 100).toFixed(1) + "%");
    fig.style.setProperty("--my", (my * 100).toFixed(1) + "%");
    if (!still) {
      fig.style.setProperty("--ry", ((mx - 0.5) * 4).toFixed(2) + "deg");
      fig.style.setProperty("--rx", ((0.5 - my) * 3).toFixed(2) + "deg");
    }
  });
  fig.addEventListener("pointerleave", function () {
    focus(last, false);
    fig.style.setProperty("--rx", "0deg");
    fig.style.setProperty("--ry", "0deg");
  });
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 120); });
  draw();
})();
