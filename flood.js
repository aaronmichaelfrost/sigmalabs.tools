// The hero chart: new games on Steam each month (SteamDB), full width under the headline, labelled on the curve,
// with a crosshair that follows the mouse. The chart is scaled so the latest month stands tall at the right edge.
(function () {
  var D = [["2024-01",1236],["2024-02",1465],["2024-03",1416],["2024-04",1377],["2024-05",1577],["2024-06",1441],
    ["2024-07",1570],["2024-08",1677],["2024-09",1442],["2024-10",1798],["2024-11",1792],["2024-12",1615],
    ["2025-01",1487],["2025-02",1410],["2025-03",1861],["2025-04",1791],["2025-05",1710],["2025-06",1678],
    ["2025-07",1856],["2025-08",1784],["2025-09",1626],["2025-10",2032],["2025-11",2150],["2025-12",1772],
    ["2026-01",1608],["2026-02",1750],["2026-03",2409],["2026-04",2219],["2026-05",1914],["2026-06",2094],
    ["2026-07",2616],["2026-08",2788],["2026-09",2917],["2026-10",3867],["2026-11",5584]];
  var lastV = D[D.length - 1][1], ALL = D, YMAX = Math.round(lastV * 1.1);  // the latest month nearly at the top
  var NS = "http://www.w3.org/2000/svg";
  var fig = document.getElementById("flood");
  if (!fig) return;
  var LANG = fig.getAttribute("data-lang") || "en";
  var T = {
    perMonth: fig.getAttribute("data-per-month") || "new games a month",
    released: fig.getAttribute("data-released") || "new games",
    mo: fig.getAttribute("data-mo") || "/mo"
  };
  var svg = fig.querySelector("svg.chart"), tip = fig.querySelector(".flood-tip");
  var still = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var fmtMonth, fmtYear;
  try {
    fmtMonth = new Intl.DateTimeFormat(LANG, { month: "short", year: "numeric", timeZone: "UTC" });
    fmtYear = new Intl.DateTimeFormat(LANG, { year: "numeric", timeZone: "UTC" });
  } catch (e) {
    fmtMonth = new Intl.DateTimeFormat("en", { month: "short", year: "numeric", timeZone: "UTC" });
    fmtYear = new Intl.DateTimeFormat("en", { year: "numeric", timeZone: "UTC" });
  }
  var num = function (n) { return n.toLocaleString(LANG); };
  var date = function (ym) { return new Date(Date.UTC(+ym.slice(0, 4), +ym.slice(5) - 1, 1)); };
  var W, H, pts = [], cross, dot, drawn = false, last = D.length - 1, end = ALL.length - 1, x0, x1;

  function el(name, attrs, parent) {
    var e = document.createElementNS(NS, name);
    for (var k in attrs) e.setAttribute(k, attrs[k]);
    (parent || svg).appendChild(e);
    return e;
  }
  function text(attrs, str, parent) { var t = el("text", attrs, parent); t.textContent = str; return t; }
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
    var narrow = W < 640;
    H = narrow ? 236 : Math.round(Math.max(200, Math.min(250, W * 0.165)));  // a phone gives the spike room to climb  // low and wide: the headline and the button share the first screen
    // the curve runs inside the page's column, with room on the right for the end label
    var col = Math.min(W, 1120);
    x0 = (W - col) / 2 + (narrow ? 16 : 28);   // the curve sits centred in the page's column, labels inside it
    x1 = (W + col) / 2 - (narrow ? 16 : 28);
    var top = narrow ? 48 : 44, base = H - 40;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var x = function (i) { return x0 + i * (x1 - x0) / end; };
    var y = function (v) { return top + (1 - v / YMAX) * (base - top); };
    pts = ALL.map(function (d, i) { return [x(i), y(d[1])]; });
    window.__flood = { W: W, x0: x0, xNow: x(last), x1: x1 };  // field.js reads where the chart's timeline runs
    // the big faint Steam mark behind the chart's left third
    var span = x1 - x0, mark = Math.max(170, Math.min(390, span * 0.34));
    fig.style.setProperty("--mark", mark + "px");
    fig.style.setProperty("--mark-x", Math.max(x0 + span * 0.2, mark / 2 - 6) + "px");

    var defs = el("defs", {});
    var lg = el("linearGradient", { id: "fl-line", x1: "0", y1: "0", x2: "1", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#a6aab2" }, lg);     // grey all the way...
    el("stop", { offset: "0.86", "stop-color": "#a6aab2" }, lg);
    el("stop", { offset: "0.955", "stop-color": "#ff3b2f" }, lg);  // ...red only where it spikes at the end
    el("stop", { offset: "1", "stop-color": "#ff3b2f" }, lg);
    // the flood: the fill heats from grey to alarm red toward the latest months
    var ag = el("linearGradient", { id: "fl-area", x1: "0", y1: "0", x2: "0", y2: "1" }, defs);
    el("stop", { offset: "0", "stop-color": "#ff3b2f", "stop-opacity": "0.30" }, ag);
    el("stop", { offset: "1", "stop-color": "#ff3b2f", "stop-opacity": "0" }, ag);

    var glow = el("filter", { id: "fl-glow", x: "-20%", y: "-40%", width: "140%", height: "180%" }, defs);
    el("feGaussianBlur", { stdDeviation: "7", result: "b" }, glow);
    var mg = el("feMerge", {}, glow);
    el("feMergeNode", { in: "b" }, mg);
    el("feMergeNode", { in: "SourceGraphic" }, mg);

    // the area runs to both edges of the screen, so the rise reads as a tide coming in
    var curve = smooth(pts.slice(0, last + 1));
    // the calm water comes in from the left edge (fading in), the area stops under the latest month
    // the fill fades in from the screen's edge and heats up toward the latest month: calm on the left, burning on the right
    var fade = el("linearGradient", { id: "fl-fade", x1: "0", y1: "0", x2: String(W), y2: "0", gradientUnits: "userSpaceOnUse" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0" }, fade);
    el("stop", { offset: String((x0 + (x1 - x0) * 0.84) / W), "stop-color": "#fff", "stop-opacity": "0" }, fade);
    el("stop", { offset: String(x(last) / W), "stop-color": "#fff", "stop-opacity": "1" }, fade);
    var mask = el("mask", { id: "fl-mask" }, defs);
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#fl-fade)" }, mask);
    var area = "M0," + pts[0][1] + " L" + curve.slice(1) + " L" + pts[last][0] + "," + base + " L0," + base + " Z";
    var areaEl = el("path", { d: area, fill: "url(#fl-area)", mask: "url(#fl-mask)" });
    el("line", { x1: 0, x2: pts[0][0], y1: pts[0][1], y2: pts[0][1], class: "fl-calm", mask: "url(#fl-mask)" });
    var line = el("path", { d: curve, fill: "none", stroke: "url(#fl-line)", "stroke-width": "3", "stroke-linecap": "round", filter: "url(#fl-glow)" });
    // years under the curve, instead of an axis
    ALL.forEach(function (d, i) {
      if (+d[0].slice(5) === 1) {
        el("line", { x1: x(i), x2: x(i), y1: base + 6, y2: base + 12, class: "fl-tick" });
        text({ x: x(i) + 6, y: base + 26, class: "fl-year" }, fmtYear.format(date(d[0])));
      }
    });

    // the curve, labelled where it starts and where it ends
    // the axis ends on the latest month, named under the spike
    el("line", { x1: pts[last][0], x2: pts[last][0], y1: base + 6, y2: base + 12, class: "fl-tick" });
    var nowLabel = fmtMonth.format(date(D[last][0]));
    if (narrow) { try { nowLabel = new Intl.DateTimeFormat(LANG, { month: "short", timeZone: "UTC" }).format(date(D[last][0])); } catch (e) {} }  // "2026" is right beside it
    text({ x: pts[last][0], y: base + 26, class: "fl-year now", "text-anchor": "end" }, nowLabel);
    // the numbers alone: the caption says what they count, the years say when; the tooltip has the rest
    var unit = function (t) { var u = el("tspan", { class: "fl-unit", dx: 2 }, t); u.textContent = T.mo; };  // per month
    unit(text({ x: pts[0][0], y: pts[0][1] - 16, class: "fl-num-s" }, num(D[0][1])));
    var ex = pts[last][0] - 22;  // left of the spike, where the curve is still low
    unit(text({ x: ex, y: pts[last][1] + 10, class: "fl-num", "text-anchor": "end" }, num(D[last][1])));


    el("circle", { cx: pts[last][0], cy: pts[last][1], r: 12, class: "fl-pulse" });
    el("circle", { cx: pts[last][0], cy: pts[last][1], r: 5, class: "fl-end" });
    cross = el("line", { x1: 0, x2: 0, y1: top - 10, y2: base, class: "fl-cross" });
    dot = el("circle", { r: 5.5, class: "fl-dot" });
    cross.style.opacity = 0; dot.style.opacity = 0;

    if (!drawn && !still) {
      var len = line.getTotalLength();
      line.style.strokeDasharray = len;
      line.style.strokeDashoffset = len;
      areaEl.style.opacity = 0;
      requestAnimationFrame(function () {
        line.style.transition = "stroke-dashoffset 2s cubic-bezier(.6,.1,.2,1)";
        areaEl.style.transition = "opacity 1.4s ease 1s";
        line.style.strokeDashoffset = 0;
        areaEl.style.opacity = 1;
      });
    }
    drawn = true;
  }

  function focus(i) {
    var p = pts[i], d = ALL[i];
    cross.setAttribute("x1", p[0]); cross.setAttribute("x2", p[0]);
    dot.setAttribute("cx", p[0]); dot.setAttribute("cy", p[1]);
    cross.style.opacity = 1; dot.style.opacity = 1;
    tip.textContent = "";
    var b = document.createElement("b"); b.textContent = num(d[1]); tip.appendChild(b);
    tip.appendChild(document.createTextNode(T.released));
    var s = document.createElement("span"); s.textContent = fmtMonth.format(date(d[0])); tip.appendChild(s);
    tip.style.left = (p[0] / W * 100) + "%";
    tip.style.top = (p[1] / H * 100) + "%";
    tip.classList.toggle("flip", p[0] > W - 220);
    tip.classList.add("on");
  }
  function blur() {
    cross.style.opacity = 0; dot.style.opacity = 0; tip.classList.remove("on");
  }

  fig.addEventListener("pointermove", function (e) {
    var r = svg.getBoundingClientRect();
    var px = (e.clientX - r.left) * W / r.width;
    if (px < x0 - 20 || px > x1 + 20) { blur(); return; }
    var i = Math.round((px - x0) / ((x1 - x0) / end));
    focus(Math.max(0, Math.min(last, i)));
    fig.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
  });
  fig.addEventListener("pointerleave", blur);
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 120); });
  draw();
})();
