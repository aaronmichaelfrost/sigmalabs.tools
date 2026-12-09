// The hero chart: new games on Steam each month (SteamDB), full width under the headline, labelled on the curve,
// with a crosshair that follows the mouse. After the latest month a dotted line carries on at the last year's pace
// (Nov 2025 2,150 -> Nov 2026 5,584 = 2.6x a year = +8.3% a month) and runs off the top of the chart: the chart is scaled to
// the real months, so the latest one stands tall, and the label says where the line is headed (Dec 2027).
(function () {
  var D = [["2024-01",1236],["2024-02",1465],["2024-03",1416],["2024-04",1377],["2024-05",1577],["2024-06",1441],
    ["2024-07",1570],["2024-08",1677],["2024-09",1442],["2024-10",1798],["2024-11",1792],["2024-12",1615],
    ["2025-01",1487],["2025-02",1410],["2025-03",1861],["2025-04",1791],["2025-05",1710],["2025-06",1678],
    ["2025-07",1856],["2025-08",1784],["2025-09",1626],["2025-10",2032],["2025-11",2150],["2025-12",1772],
    ["2026-01",1608],["2026-02",1750],["2026-03",2409],["2026-04",2219],["2026-05",1914],["2026-06",2094],
    ["2026-07",2616],["2026-08",2788],["2026-09",2917],["2026-10",3867],["2026-11",5584]];
  var G = Math.pow(5584 / 2150, 1 / 12), PROJ = 7;   // projected months drawn: Dec 2026 .. Jun 2027 (it leaves the top on the way)
  var MARKS = [[3, "uncle"], [6, "cousin"]];         // the family's launches: Feb and May 2027, months after the latest
  var P = [], lastV = D[D.length - 1][1];
  for (var k = 1; k <= PROJ; k++) {
    var mm = 10 + k;  // Nov 2026 is month 10 of 2026, counting from 0
    P.push([(2026 + Math.floor(mm / 12)) + "-" + ("0" + (mm % 12 + 1)).slice(-2), Math.round(lastV * Math.pow(G, k))]);
  }
  var ALL = D.concat(P), YMAX = Math.round(lastV * 1.35);           // the latest month at three quarters of the height
  var DEC27 = Math.round(lastV * Math.pow(G, 13));                      // where the line is headed: Dec 2027
  var NS = "http://www.w3.org/2000/svg";
  var fig = document.getElementById("flood");
  if (!fig) return;
  var LANG = fig.getAttribute("data-lang") || "en";
  var T = {
    perMonth: fig.getAttribute("data-per-month") || "new games a month",
    released: fig.getAttribute("data-released") || "new games",
    projected: fig.getAttribute("data-projected") || "projected",
    uncle: fig.getAttribute("data-uncle") || "Your uncle's launch",
    cousin: fig.getAttribute("data-cousin") || "Your 2nd cousin's launch"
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
    H = Math.round(Math.max(260, Math.min(440, W * 0.27)));
    // the curve runs inside the page's column, with room on the right for the end label
    var col = Math.min(W, 1120);
    x0 = (W - col) / 2 + (narrow ? 16 : 28);   // the curve sits centred in the page's column, labels inside it
    x1 = (W + col) / 2 - (narrow ? 16 : 28);
    var top = narrow ? 70 : 64, base = H - 40;
    svg.setAttribute("viewBox", "0 0 " + W + " " + H);
    svg.setAttribute("width", W);
    svg.setAttribute("height", H);
    while (svg.firstChild) svg.removeChild(svg.firstChild);
    var x = function (i) { return x0 + i * (x1 - x0) / end; };
    var y = function (v) { return top + (1 - v / YMAX) * (base - top); };
    pts = ALL.map(function (d, i) { return [x(i), y(d[1])]; });
    window.__flood = { W: W, x0: x0, xNow: x(last), x1: x1 };  // field.js reads where the chart's timeline runs

    var defs = el("defs", {});
    var lg = el("linearGradient", { id: "fl-line", x1: "0", y1: "0", x2: "1", y2: "0" }, defs);
    el("stop", { offset: "0", "stop-color": "#9aa0a8" }, lg);
    el("stop", { offset: "0.72", "stop-color": "#ffb020" }, lg);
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
    var curve = smooth(pts.slice(0, last + 1)), ahead = smooth(pts.slice(last));
    // the calm water comes in from the left edge (fading in), the area stops under the latest month
    // the fill fades in from the screen's edge and heats up toward the latest month: calm on the left, burning on the right
    var fade = el("linearGradient", { id: "fl-fade", x1: "0", y1: "0", x2: String(W), y2: "0", gradientUnits: "userSpaceOnUse" }, defs);
    el("stop", { offset: "0", "stop-color": "#fff", "stop-opacity": "0" }, fade);
    el("stop", { offset: String(Math.max(0.05, x0 / W)), "stop-color": "#fff", "stop-opacity": "0.22" }, fade);
    el("stop", { offset: String((x0 + (x1 - x0) * 0.75) / W), "stop-color": "#fff", "stop-opacity": "0.5" }, fade);
    el("stop", { offset: String(x(last) / W), "stop-color": "#fff", "stop-opacity": "1" }, fade);
    var mask = el("mask", { id: "fl-mask" }, defs);
    el("rect", { x: 0, y: 0, width: W, height: H, fill: "url(#fl-fade)" }, mask);
    var area = "M0," + pts[0][1] + " L" + curve.slice(1) + " L" + pts[last][0] + "," + base + " L0," + base + " Z";
    var areaEl = el("path", { d: area, fill: "url(#fl-area)", mask: "url(#fl-mask)" });
    el("line", { x1: 0, x2: pts[0][0], y1: pts[0][1], y2: pts[0][1], class: "fl-calm", mask: "url(#fl-mask)" });
    var line = el("path", { d: curve, fill: "none", stroke: "url(#fl-line)", "stroke-width": "3", "stroke-linecap": "round", filter: "url(#fl-glow)" });
    // the projection: a fainter flood under a dotted line, carrying on from the latest month
    var later = el("g", { class: "fl-ahead" });
    el("path", { d: "M" + pts[last][0] + "," + base + " L" + ahead.slice(1) + " L" + pts[end][0] + "," + base + " Z", class: "fl-ahead-area", fill: "url(#fl-area)" }, later);
    el("path", { d: ahead, class: "fl-ahead-line" }, later);
    // the family's launches, dashed, in the months ahead
    MARKS.forEach(function (m, k) {
      var mx = x(last + m[0]);
      el("line", { x1: mx, x2: mx, y1: Math.max(14, pts[last + m[0]][1] + 8), y2: base, class: "fl-mark" }, later);
      // its label stands along the line, reading upward from the bottom
      if (!narrow) text({ x: mx - 7, y: base - 6, class: "fl-mark-label", transform: "rotate(-90 " + (mx - 7) + " " + (base - 6) + ")" }, T[m[1]], later);
    });
    // an arrow where it leaves the chart (or at its end), and where it is headed, beside it
    var ex2 = last + 1;
    while (ex2 < end && pts[ex2][1] > 16) ex2++;
    var e0 = pts[ex2 - 1], e1 = pts[ex2], ang = Math.atan2(e1[1] - e0[1], e1[0] - e0[0]);
    var ah = function (da) { return (e1[0] - 11 * Math.cos(ang + da)).toFixed(1) + "," + (e1[1] - 11 * Math.sin(ang + da)).toFixed(1); };
    el("path", { d: "M" + ah(-0.5) + " L" + e1[0].toFixed(1) + "," + e1[1].toFixed(1) + " L" + ah(0.5), class: "fl-ahead-arrow" }, later);
    var px2 = e1[0] - 16;
    text({ x: px2, y: e1[1] + 14, class: "fl-num ahead", "text-anchor": "end" }, "~" + num(DEC27), later);
    text({ x: px2, y: e1[1] + 34, class: "fl-cap", "text-anchor": "end" }, T.projected + ", " + fmtMonth.format(date("2027-12")), later);

    // years under the curve, instead of an axis
    ALL.forEach(function (d, i) {
      if (+d[0].slice(5) === 1) {
        el("line", { x1: x(i), x2: x(i), y1: base + 6, y2: base + 12, class: "fl-tick" });
        text({ x: x(i) + 6, y: base + 26, class: "fl-year" }, fmtYear.format(date(d[0])));
      }
    });

    // the curve, labelled where it starts and where it ends
    // the numbers alone: the caption says what they count, the years say when; the tooltip has the rest
    text({ x: pts[0][0], y: pts[0][1] - 16, class: "fl-num-s" }, num(D[0][1]));
    var ex = pts[last][0] + 22;  // right of the spike, under the projection's dotted line (the count's dots sit to its left)
    text({ x: ex, y: pts[last][1] + 40, class: "fl-num" }, num(D[last][1]));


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
      later.style.opacity = 0;
      requestAnimationFrame(function () {
        line.style.transition = "stroke-dashoffset 2s cubic-bezier(.6,.1,.2,1)";
        areaEl.style.transition = "opacity 1.4s ease 1s";
        later.style.transition = "opacity 1.2s ease 1.9s";
        line.style.strokeDashoffset = 0;
        areaEl.style.opacity = 1;
        later.style.opacity = 1;
      });
    }
    drawn = true;
  }

  function focus(i) {
    var p = pts[i], d = ALL[i], ahead = i > last;
    cross.setAttribute("x1", p[0]); cross.setAttribute("x2", p[0]);
    dot.setAttribute("cx", p[0]); dot.setAttribute("cy", p[1]);
    cross.style.opacity = 1; dot.style.opacity = 1;
    tip.textContent = "";
    var b = document.createElement("b"); b.textContent = (ahead ? "~" : "") + num(d[1]); tip.appendChild(b);
    tip.appendChild(document.createTextNode(T.released));
    var s = document.createElement("span"); s.textContent = fmtMonth.format(date(d[0])); tip.appendChild(s);
    if (ahead) { var e = document.createElement("em"); e.textContent = T.projected; tip.appendChild(e); }
    tip.classList.toggle("ahead", ahead);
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
    focus(Math.max(0, Math.min(end, i)));
    fig.style.setProperty("--mx", ((e.clientX - r.left) / r.width * 100).toFixed(1) + "%");
  });
  fig.addEventListener("pointerleave", blur);
  var t;
  window.addEventListener("resize", function () { clearTimeout(t); t = setTimeout(draw, 120); });
  draw();
})();
