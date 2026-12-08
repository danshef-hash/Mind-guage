/* ============ SVG figures: gauge, lesson figures, avatars, progress charts ============ */
var C = { grid: "var(--fg-grid)", axis: "var(--fg-axis)", txt: "var(--fg-txt)", dim: "var(--fg-dim)", ink: "var(--fg-ink)", surf: "var(--fg-surf)", surf2: "var(--fg-surf2)",
  brass: "var(--fg-brass)", brassL: "var(--fg-brassL)", teal: "var(--fg-teal)", tealB: "var(--fg-tealB)", coral: "var(--fg-coral)", over: "var(--fg-over)", under: "var(--fg-under)",
  diag: "var(--fg-diag)", tick2: "var(--fg-tick2)", well: "var(--fg-well)", err: "var(--fg-err)" };
function pt(cx, cy, r, a) { var t = a * Math.PI / 180; return [cx + r * Math.sin(t), cy - r * Math.cos(t)]; }
function arc(cx, cy, r, a1, a2) { var p = pt(cx, cy, r, a1), q = pt(cx, cy, r, a2); return "M" + p[0].toFixed(1) + " " + p[1].toFixed(1) + " A" + r + " " + r + " 0 " + (a2 - a1 > 180 ? 1 : 0) + " 1 " + q[0].toFixed(1) + " " + q[1].toFixed(1); }

/* gauge: oc in points, -30..+30 */
function gaugeSVG(oc) {
  var cx = 160, cy = 168, r = 128, s = '<svg class="gauge" viewBox="0 0 320 200" role="img" aria-label="מד הביטחון">';
  s += '<defs><linearGradient id="gN" x1="0" y1="1" x2="0" y2="0"><stop offset="0" stop-color="#b98633"/><stop offset="1" stop-color="#f6d796"/></linearGradient>' +
    '<radialGradient id="gH" cx=".4" cy=".35"><stop offset="0" stop-color="#fbe2a8"/><stop offset=".55" stop-color="#e7b75f"/><stop offset="1" stop-color="#9c6d22"/></radialGradient></defs>';
  s += '<path d="' + arc(cx, cy, r, -90, 90) + '" fill="none" stroke="var(--fg-arc)" stroke-width="18" stroke-linecap="round"/>';
  s += '<path d="' + arc(cx, cy, r, -90, -16) + '" fill="none" stroke="var(--fg-arc2)" stroke-width="18" stroke-linecap="butt" opacity=".55"/>';
  s += '<path d="' + arc(cx, cy, r, 16, 90) + '" fill="none" stroke="var(--fg-arc2)" stroke-width="18" stroke-linecap="butt" opacity=".55"/>';
  s += '<path d="' + arc(cx, cy, r, -15, 15) + '" fill="none" stroke="var(--fg-tealB)" stroke-width="18" opacity=".9"/>';
  for (var v = -30; v <= 30; v += 2.5) {
    var a = v * 3, mj = v % 10 === 0, md = v % 5 === 0, p1 = pt(cx, cy, r - 16, a), p2 = pt(cx, cy, r - (mj ? 30 : md ? 25 : 21), a);
    s += '<line x1="' + p1[0].toFixed(1) + '" y1="' + p1[1].toFixed(1) + '" x2="' + p2[0].toFixed(1) + '" y2="' + p2[1].toFixed(1) + '" stroke="' + (mj ? "var(--fg-diag)" : "var(--fg-tick2)") + '" stroke-width="' + (mj ? 2 : 1.2) + '" stroke-linecap="round"/>';
  }
  var nv = oc == null ? 0 : clamp(oc, -30, 30);
  [[-30, "−30"], [-20, "−20"], [-10, "−10"], [0, "0"], [10, "+10"], [20, "+20"], [30, "+30"]].forEach(function (L) {
    var p = pt(cx, cy, r - 44, L[0] * 3), near = Math.abs(L[0] - nv) < 4.5;
    s += '<text x="' + p[0].toFixed(1) + '" y="' + (p[1] + 4).toFixed(1) + '" text-anchor="middle" font-size="11.5" fill="' + C.dim + '" direction="ltr"' + (near ? ' opacity=".18"' : "") + '>' + L[1] + '</text>';
  });
  s += '<text x="40" y="196" text-anchor="middle" font-size="12.5" fill="' + C.txt + '">ביטחון חסר</text>';
  s += '<text x="280" y="196" text-anchor="middle" font-size="12.5" fill="' + C.txt + '">ביטחון יתר</text>';
  s += '<text x="160" y="24" text-anchor="middle" font-size="12.5" fill="var(--fg-tealB)">מכויל</text>';
  var deg = oc == null ? 0 : clamp(oc, -30, 30) * 3;
  s += '<g class="needle" data-deg="' + deg.toFixed(1) + '" style="transform:rotate(-90deg)' + (oc == null ? ";opacity:.35" : "") + '">' +
    '<path d="M160 168 L156.5 160 L160 56 L163.5 160 Z" fill="url(#gN)"/></g>';
  s += '<circle cx="160" cy="168" r="11" fill="url(#gH)" stroke="var(--fg-hub)" stroke-width="3"/>';
  return s + "</svg>";
}

/* ---------- lesson figures ---------- */
var FIGS = {
  calcurve: function () {
    var x0 = 54, x1 = 300, y0 = 192, y1 = 22, X = function (v) { return x0 + (v - 50) / 50 * (x1 - x0); }, Y = function (v) { return y0 - (v - 40) / 60 * (y0 - y1); };
    var s = '<svg viewBox="0 0 320 238" role="img" aria-label="גרף כיול לדוגמה">';
    [40, 50, 60, 70, 80, 90, 100].forEach(function (g) { s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="' + C.grid + '"/><text x="' + (x0 - 8) + '" y="' + (Y(g) + 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="end" direction="ltr">' + g + '%</text>'; });
    [50, 60, 70, 80, 90, 100].forEach(function (g) { s += '<text x="' + X(g) + '" y="' + (y0 + 17) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle" direction="ltr">' + g + '%</text>'; });
    s += '<line x1="' + X(50) + '" y1="' + Y(50) + '" x2="' + X(100) + '" y2="' + Y(100) + '" stroke="var(--fg-diag)" stroke-width="1.5"/>';
    var pts = [[50, 52], [60, 57], [70, 62], [80, 67], [90, 72], [99, 77]];
    s += '<path d="' + pts.map(function (p, i) { return (i ? "L" : "M") + X(p[0]).toFixed(1) + " " + Y(p[1]).toFixed(1); }).join("") + '" fill="none" stroke="' + C.brass + '" stroke-width="2.4" stroke-linejoin="round"/>';
    pts.forEach(function (p) { s += '<circle cx="' + X(p[0]) + '" cy="' + Y(p[1]) + '" r="5" fill="' + C.brass + '" stroke="' + C.surf2 + '" stroke-width="2"/>'; });
    s += '<text x="' + (X(84)) + '" y="' + (Y(90) - 8) + '" font-size="12" fill="' + C.ink + '" text-anchor="middle">כיול מושלם</text>';
    s += '<text x="' + X(87) + '" y="' + (Y(66) + 22) + '" font-size="12" fill="' + C.ink + '" text-anchor="middle">ביטחון יתר</text>';
    s += '<text x="' + ((x0 + x1) / 2) + '" y="234" font-size="12" fill="' + C.txt + '" text-anchor="middle">הביטחון שנתתם</text>';
    s += '<text transform="translate(12 ' + ((y0 + y1) / 2) + ') rotate(-90)" font-size="12" fill="' + C.txt + '" text-anchor="middle">כמה פעמים צדקתם</text>';
    return s + '</svg><figcaption>כשהקו מתחת לאלכסון: אמרתם 90%, אבל צדקתם רק ב-72%.</figcaption>';
  },
  ruler: function () {
    var s = '<svg viewBox="0 0 320 122" role="img" aria-label="סרגל טווח לדוגמה">', L = 22, R = 298;
    s += '<rect x="' + L + '" y="56" width="' + (R - L) + '" height="6" rx="3" fill="' + C.grid + '"/>';
    for (var i = 0; i <= 20; i++) { var x = L + i * (R - L) / 20; s += '<line x1="' + x + '" x2="' + x + '" y1="66" y2="' + (i % 5 ? 71 : 76) + '" stroke="' + (i % 5 ? C.axis : "var(--fg-tick2)") + '"/>'; }
    s += '<rect x="104" y="56" width="128" height="6" rx="3" fill="' + C.brassL + '"/>';
    s += '<line x1="170" x2="170" y1="28" y2="74" stroke="var(--fg-tealB)" stroke-width="2.5"/><circle cx="170" cy="26" r="6" fill="var(--fg-tealB)" stroke="' + C.surf2 + '" stroke-width="2"/>';
    [104, 232].forEach(function (x) { s += '<circle cx="' + x + '" cy="59" r="12" fill="url(#rfh)" stroke="' + C.surf2 + '" stroke-width="3"/>'; });
    s += '<defs><radialGradient id="rfh" cx=".38" cy=".32"><stop offset="0" stop-color="#fbe2a8"/><stop offset=".5" stop-color="#e7b75f"/><stop offset="1" stop-color="#a87726"/></radialGradient></defs>';
    s += '<text x="104" y="100" font-size="12" fill="' + C.txt + '" text-anchor="middle">גבול תחתון</text><text x="232" y="100" font-size="12" fill="' + C.txt + '" text-anchor="middle">גבול עליון</text>';
    s += '<text x="170" y="14" font-size="12" fill="' + C.ink + '" text-anchor="middle">התשובה</text>';
    return s + '</svg><figcaption>גוררים את שתי הידיות. אם התשובה בפנים, זו פגיעה.</figcaption>';
  },
  forget: function () {
    var x0 = 34, x1 = 304, y0 = 176, y1 = 30, X = function (t) { return x0 + t / 30 * (x1 - x0); }, Y = function (v) { return y0 - v / 100 * (y0 - y1); };
    var s = '<svg viewBox="0 0 320 222" role="img" aria-label="עקומת השכחה עם ובלי חזרות">';
    [0, 50, 100].forEach(function (g) { s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="' + C.grid + '"/><text x="' + (x0 - 6) + '" y="' + (Y(g) + 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="end" direction="ltr">' + g + '%</text>'; });
    [0, 7, 14, 21, 30].forEach(function (d) { s += '<text x="' + X(d) + '" y="' + (y0 + 16) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle" direction="ltr">' + d + '</text>'; });
    var a = "", t; for (t = 0; t <= 30; t += .25) a += (t ? "L" : "M") + X(t).toFixed(1) + " " + Y(18 + 82 * Math.exp(-t / 2.2)).toFixed(1);
    s += '<path d="' + a + '" fill="none" stroke="var(--fg-diag)" stroke-width="2"/>';
    var rev = [1, 4, 11, 27], S = 2.2, last = 0, b = "M" + X(0) + " " + Y(100);
    for (t = .25; t <= 30.01; t += .25) {
      var v = 100 * Math.exp(-(t - last) / S) * .82 + 18;
      if (rev.indexOf(t) >= 0) { b += "L" + X(t).toFixed(1) + " " + Y(v).toFixed(1) + "L" + X(t).toFixed(1) + " " + Y(100); last = t; S *= 2.6; }
      else b += "L" + X(t).toFixed(1) + " " + Y(v).toFixed(1);
    }
    s += '<path d="' + b + '" fill="none" stroke="' + C.brass + '" stroke-width="2.4" stroke-linejoin="round"/>';
    rev.forEach(function (d) { s += '<circle cx="' + X(d) + '" cy="' + Y(100) + '" r="4.5" fill="' + C.brass + '" stroke="' + C.surf2 + '" stroke-width="2"/>'; });
    s += '<text x="300" y="13" font-size="12" fill="' + C.ink + '" text-anchor="end">עם שליפות במרווחים</text><rect x="302" y="7" width="12" height="3" rx="1.5" fill="' + C.brass + '"/>';
    s += '<text x="170" y="13" font-size="12" fill="' + C.ink + '" text-anchor="end">בלי חזרה</text><rect x="172" y="7" width="12" height="3" rx="1.5" fill="var(--fg-diag)"/>';
    s += '<text x="' + ((x0 + x1) / 2) + '" y="214" font-size="12" fill="' + C.txt + '" text-anchor="middle">ימים מאז הלמידה</text>';
    return s + '</svg><figcaption>המחשה סכמטית: בלי חזרה רוב החומר נשכח בימים הראשונים. כל שליפה מחזירה אותו, והשכחה שאחריה איטית יותר.</figcaption>';
  },
  spacing: function () {
    var L = 40, R = 296, X = function (d) { return L + d / 28 * (R - L); }, days = [0, 1, 4, 11, 27];
    var s = '<svg viewBox="0 0 320 122" role="img" aria-label="מרווחי חזרה הולכים וגדלים">';
    s += '<line x1="' + L + '" x2="' + R + '" y1="70" y2="70" stroke="' + C.axis + '" stroke-width="2"/>';
    for (var i = 1; i < days.length; i++) {
      var a = X(days[i - 1]), b = X(days[i]), m = (a + b) / 2, h = Math.min(46, 12 + (b - a) * .35);
      s += '<path d="M' + a + ' 64 Q' + m + ' ' + (64 - h * 1.6) + ' ' + b + ' 64" fill="none" stroke="' + C.brass + '" stroke-width="1.6" opacity=".8"/>';
      s += '<text x="' + m + '" y="' + (60 - h * .8 - 4) + '" font-size="11" fill="' + C.txt + '" text-anchor="middle" direction="ltr">+' + (days[i] - days[i - 1]) + '</text>';
    }
    days.forEach(function (d, i) { s += '<circle cx="' + X(d) + '" cy="70" r="6" fill="' + (i ? C.brass : "var(--fg-tealB)") + '" stroke="' + C.surf2 + '" stroke-width="2"/><text x="' + X(d) + '" y="' + (i === 1 ? 110 : 94) + '" font-size="11" fill="' + C.dim + '" text-anchor="' + (i === 0 ? "end" : i === 1 ? "start" : "middle") + '">' + (i ? "יום " + (d + 1) : "לומדים") + '</text>'; });
    return s + '</svg><figcaption>כל חזרה מוצלחת מרחיקה את הבאה: יום, 3 ימים, שבוע, שבועיים וחצי.</figcaption>';
  }
};

/* ---------- avatars (abstract, generated) ---------- */
var SKIN = ["#f1c9a5", "#e0ac83", "#c98e62", "#a86f48", "#7d5236"], HAIR = ["#2a1d17", "#5b3a24", "#a5672f", "#d9b16b", "#8a8f99", "#1f1f2b"],
  SHIRT = ["#4b8ee0", "#2fa59b", "#c4913a", "#9a6fd6", "#d9803f", "#5f7fa8"], BG = ["var(--av0)", "var(--av1)", "var(--av2)", "var(--av3)"];
function faceSVG(p, cls) {
  var sk = SKIN[p.sk], hr = HAIR[p.hr], sh = SHIRT[p.sh], s = '<svg class="' + (cls || "") + '" viewBox="0 0 150 150" aria-hidden="true">';
  s += '<circle cx="75" cy="75" r="74" fill="' + BG[p.bg] + '"/>';
  s += '<clipPath id="fc' + p.id + '"><circle cx="75" cy="75" r="74"/></clipPath><g clip-path="url(#fc' + p.id + ')">';
  s += '<path d="M22 150c4-30 26-44 53-44s49 14 53 44z" fill="' + sh + '"/>';
  if (p.f && p.st === 1) s += '<path d="M38 70c0-30 16-46 37-46s37 16 37 46v44H38z" fill="' + hr + '"/>';
  s += '<rect x="66" y="92" width="18" height="18" rx="6" fill="' + sk + '"/>';
  s += '<ellipse cx="75" cy="68" rx="30" ry="34" fill="' + sk + '"/>';
  var st = p.st;
  if (st === 0) s += '<path d="M44 62c0-22 14-34 31-34s31 12 31 34c-6-9-14-14-31-14s-25 5-31 14z" fill="' + hr + '"/>';
  else if (st === 1) s += '<path d="M44 66c0-24 13-37 31-37s31 13 31 37c-4-10-14-19-31-19s-27 9-31 19z" fill="' + hr + '"/>';
  else if (st === 2) { for (var i = 0; i < 7; i++) s += '<circle cx="' + (49 + i * 8.7) + '" cy="' + (40 + Math.abs(3 - i) * 3) + '" r="9" fill="' + hr + '"/>'; }
  else if (st === 3) s += '<circle cx="75" cy="27" r="11" fill="' + hr + '"/><path d="M45 60c0-20 13-31 30-31s30 11 30 31c-7-8-15-12-30-12s-23 4-30 12z" fill="' + hr + '"/>';
  else s += '<path d="M47 54c3-15 14-23 28-23s25 8 28 23c-8-5-17-7-28-7s-20 2-28 7z" fill="' + hr + '" opacity=".9"/>';
  if (p.bd) s += '<path d="M47 74c2 20 13 31 28 31s26-11 28-31c-5 7-14 10-28 10s-23-3-28-10z" fill="' + hr + '"/>';
  s += '<circle cx="64" cy="70" r="3.3" fill="#1d1406"/><circle cx="86" cy="70" r="3.3" fill="#1d1406"/>';
  s += '<path d="M66 86c5 4 13 4 18 0" fill="none" stroke="#5a3322" stroke-width="2.6" stroke-linecap="round"/>';
  if (p.gl) s += '<g fill="none" stroke="#1d1406" stroke-width="2.4"><circle cx="64" cy="70" r="9"/><circle cx="86" cy="70" r="9"/><path d="M73 70h4"/></g>';
  return s + "</g></svg>";
}
function makePerson(id, used) {
  var f = Math.random() < .5, names = f ? NAMES_F : NAMES_M, nm;
  do { nm = pick(names); } while (used.names.indexOf(nm) >= 0);
  used.names.push(nm);
  var j; do { j = rnd(0, JOBS.length - 1); } while (used.jobs.indexOf(j) >= 0); used.jobs.push(j);
  var c; do { c = rnd(0, CITIES.length - 1); } while (used.cities.indexOf(c) >= 0); used.cities.push(c);
  var st = f ? pick([1, 1, 2, 3]) : pick([0, 0, 2, 4]);
  return { id: id, f: f, name: nm, job: JOBS[j][f ? 1 : 0], city: CITIES[c], sk: rnd(0, 4), hr: rnd(0, 5), sh: (id * 2 + rnd(0, 1)) % 6, bg: id % 4, st: st, gl: Math.random() < .3, bd: !f && Math.random() < .3 };
}

/* ---------- progress charts ---------- */
function calChartSVG(o) {
  var x0 = 46, x1 = 304, y0 = 200, y1 = 16, X = function (v) { return x0 + (v - 45) / 55 * (x1 - x0); }, Y = function (v) { return y0 - v / 100 * (y0 - y1); };
  var B = o.bins.filter(function (b) { return b.n > 0; });
  var lab = "גרף הכיול שלכם. בכיול מושלם כל נקודה יושבת על הקו האלכסוני. " + B.map(function (b) { return "כשאמרתם " + b.lab + " צדקתם ב-" + pct(b.acc) + " מתוך " + b.n + " תשובות"; }).join(". ");
  var s = '<svg viewBox="0 0 320 246" role="img" aria-label="' + esc(lab) + '">';
  [0, 25, 50, 75, 100].forEach(function (g) { s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="' + C.grid + '"/><text x="' + (x0 - 8) + '" y="' + (Y(g) + 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="end" direction="ltr">' + g + '%</text>'; });
  [50, 60, 70, 80, 90, 100].forEach(function (g) { s += '<text x="' + X(g) + '" y="' + (y0 + 17) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle" direction="ltr">' + g + '%</text>'; });
  s += '<line x1="' + X(50) + '" y1="' + Y(50) + '" x2="' + X(100) + '" y2="' + Y(100) + '" stroke="' + C.diag + '" stroke-width="1.5"/>';
  /* the diagonal is named in the HTML legend under the chart, so no data line can cross its label */
  /* uncertainty whiskers first, so points sit on top */
  B.forEach(function (b) {
    var x = X(b.p * 100).toFixed(1);
    s += '<line x1="' + x + '" x2="' + x + '" y1="' + Y(b.hi * 100).toFixed(1) + '" y2="' + Y(b.lo * 100).toFixed(1) + '" stroke="' + C.err + '" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>';
    [b.hi, b.lo].forEach(function (v) { s += '<line x1="' + (+x - 4) + '" x2="' + (+x + 4) + '" y1="' + Y(v * 100).toFixed(1) + '" y2="' + Y(v * 100).toFixed(1) + '" stroke="' + C.err + '" stroke-width="1.6" stroke-linecap="round" opacity=".75"/>'; });
  });
  if (B.length > 1) s += '<path d="' + B.map(function (b, i) { return (i ? "L" : "M") + X(b.p * 100).toFixed(1) + " " + Y(b.acc * 100).toFixed(1); }).join("") + '" fill="none" stroke="' + C.brass + '" stroke-width="2" stroke-linejoin="round"/>';
  B.forEach(function (b) {
    var r = 4 + Math.min(5, Math.sqrt(b.n) * .9), few = b.n < 10;
    s += '<g data-tip="<b>כשאמרתם ' + b.lab + '</b>צדקתם ב-' + pct(b.acc) + ' (' + b.n + ' תשובות)<br>טווח סביר: ' + pct(b.lo) + '–' + pct(b.hi) + '" tabindex="0"><circle cx="' + X(b.p * 100).toFixed(1) + '" cy="' + Y(b.acc * 100).toFixed(1) + '" r="16" fill="transparent"/><circle cx="' + X(b.p * 100).toFixed(1) + '" cy="' + Y(b.acc * 100).toFixed(1) + '" r="' + r.toFixed(1) + '" fill="' + (few ? C.surf : C.brass) + '" stroke="' + (few ? C.brass : C.surf) + '" stroke-width="2"/></g>';
  });
  s += '<text x="' + ((x0 + x1) / 2) + '" y="240" font-size="12" fill="' + C.txt + '" text-anchor="middle">הביטחון שבחרתם</text>';
  return s + "</svg>";
}
/* dumbbell: confidence vs accuracy per difficulty level */
function dumbbellSVG(rows) { /* rows: {lab, n, conf, acc} on a 50..100 axis */
  var W = 320, x0 = 40, x1 = 304, rh = 46, h = rows.length * rh + 40, X = function (v) { return x0 + (clamp(v, .45, 1) - .45) / .55 * (x1 - x0); };
  var lab = "ביטחון מול דיוק לפי רמת קושי. " + rows.filter(function (r) { return r.n; }).map(function (r) { return "בשאלות " + r.lab + ": ביטחון " + pct(r.conf) + ", דיוק " + pct(r.acc); }).join(". ");
  var s = '<svg viewBox="0 0 ' + W + " " + h + '" role="img" aria-label="' + esc(lab) + '">';
  [.5, .6, .7, .8, .9, 1].forEach(function (g) { s += '<text x="' + X(g) + '" y="' + (h - 10) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle" direction="ltr">' + Math.round(g * 100) + '%</text>'; });
  rows.forEach(function (r, i) {
    var y = i * rh + 34;
    s += '<line x1="' + X(.5) + '" x2="' + X(1) + '" y1="' + y + '" y2="' + y + '" stroke="' + C.grid + '" stroke-width="2"/>';
    [.5, .6, .7, .8, .9, 1].forEach(function (g) { s += '<line x1="' + X(g) + '" x2="' + X(g) + '" y1="' + (y - 4) + '" y2="' + (y + 4) + '" stroke="' + C.axis + '"/>'; });
    s += '<text x="' + (W - 2) + '" y="' + (y - 12) + '" font-size="12.5" fill="' + C.ink + '" text-anchor="start" direction="rtl">' + esc("שאלות " + r.lab) + (r.n ? " (" + r.n + ")" : "") + '</text>';
    if (!r.n) { s += '<text x="' + x0 + '" y="' + (y - 12) + '" font-size="11.5" fill="' + C.dim + '" text-anchor="start" direction="rtl">אין עדיין מספיק תשובות</text>'; return; }
    var over = r.conf > r.acc, col = over ? C.over : C.under;
    s += '<g data-tip="<b>שאלות ' + esc(r.lab) + '</b>ביטחון ממוצע ' + pct(r.conf) + '<br>דיוק בפועל ' + pct(r.acc) + '" tabindex="0"><rect x="0" y="' + (y - 12) + '" width="' + W + '" height="26" fill="transparent"/>';
    s += '<line x1="' + X(r.conf).toFixed(1) + '" x2="' + X(r.acc).toFixed(1) + '" y1="' + y + '" y2="' + y + '" stroke="' + col + '" stroke-width="3" stroke-linecap="round"/>';
    s += '<circle cx="' + X(r.acc).toFixed(1) + '" cy="' + y + '" r="6" fill="' + C.surf + '" stroke="' + C.ink + '" stroke-width="2"/>';
    s += '<circle cx="' + X(r.conf).toFixed(1) + '" cy="' + y + '" r="6" fill="' + C.brass + '" stroke="' + C.surf + '" stroke-width="2"/></g>';
  });
  return s + "</svg>";
}
/* hit rate at each confidence level, with its target and uncertainty */
function levelsSVG(rows) { /* rows: {c, n, rate, lo, hi} */
  var W = 320, x0 = 40, x1 = 304, rh = 44, h = rows.length * rh + 34, X = function (v) { return x0 + v * (x1 - x0); };
  var lab = "פגיעה בטווחים לפי רמת ביטחון. " + rows.filter(function (r) { return r.n; }).map(function (r) { return "בטווחים של " + r.c + "%: פגיעה ב-" + pct(r.rate) + " מתוך " + r.n; }).join(". ");
  var s = '<svg viewBox="0 0 ' + W + " " + h + '" role="img" aria-label="' + esc(lab) + '">';
  [0, .25, .5, .75, 1].forEach(function (g) { s += '<text x="' + X(g) + '" y="' + (h - 8) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle" direction="ltr">' + Math.round(g * 100) + '%</text>'; });
  rows.forEach(function (r, i) {
    var y = i * rh + 30;
    s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + y + '" y2="' + y + '" stroke="' + C.grid + '" stroke-width="6" stroke-linecap="round"/>';
    [.25, .5, .75].forEach(function (g) { s += '<line x1="' + X(g) + '" x2="' + X(g) + '" y1="' + (y - 5) + '" y2="' + (y + 5) + '" stroke="' + C.axis + '"/>'; });
    s += '<text x="' + (W - 2) + '" y="' + (y - 11) + '" font-size="12.5" fill="' + C.ink + '" text-anchor="start" direction="rtl">' + esc("טווחים של " + r.c + "%") + (r.n ? " (" + r.n + ")" : "") + '</text>';
    s += '<line x1="' + X(r.c / 100) + '" x2="' + X(r.c / 100) + '" y1="' + (y - 8) + '" y2="' + (y + 8) + '" stroke="' + C.tealB + '" stroke-width="3" stroke-linecap="round"/>';
    if (!r.n) { s += '<text x="' + x0 + '" y="' + (y - 11) + '" font-size="11.5" fill="' + C.dim + '" text-anchor="start" direction="ltr">—</text>'; return; }
    s += '<line x1="' + X(r.lo).toFixed(1) + '" x2="' + X(r.hi).toFixed(1) + '" y1="' + y + '" y2="' + y + '" stroke="' + C.err + '" stroke-width="1.6" opacity=".75"/>';
    s += '<g data-tip="<b>טווחים של ' + r.c + '%</b>פגעתם ב-' + pct(r.rate) + ' (' + r.n + ')<br>טווח סביר: ' + pct(r.lo) + '–' + pct(r.hi) + '" tabindex="0"><rect x="0" y="' + (y - 12) + '" width="' + W + '" height="24" fill="transparent"/><circle cx="' + X(r.rate).toFixed(1) + '" cy="' + y + '" r="6" fill="' + C.brass + '" stroke="' + C.surf + '" stroke-width="2"/></g>';
  });
  return s + "</svg>";
}
function divBarsSVG(rows) { /* rows: {lab, v (oc), tip} */
  var rh = 46, W = 320, mid = 160, sc = 130 / 30, h = rows.length * rh + 26, lab = "ביטחון יתר וחסר לפי נושא, בנקודות אחוז. חיובי: ביטחון יתר, שלילי: ביטחון חסר. " + rows.map(function (r) { return r.lab + ": " + (r.v == null ? "אין עדיין מספיק תשובות" : signed(r.v)); }).join(". "),
    s = '<svg viewBox="0 0 ' + W + " " + h + '" role="img" aria-label="' + esc(lab) + '">';
  s += '<line x1="' + mid + '" x2="' + mid + '" y1="0" y2="' + (h - 22) + '" stroke="var(--fg-diag)" stroke-width="1"/>';
  rows.forEach(function (r, i) {
    var y = i * rh + 22;
    s += '<text x="' + (W - 2) + '" y="' + (y - 6) + '" font-size="12.5" fill="' + C.ink + '" text-anchor="start" direction="rtl">' + esc(r.lab) + '</text>';
    if (r.v == null) { s += '<text x="' + (mid + 10) + '" y="' + (y + 12) + '" font-size="11.5" fill="' + C.dim + '" text-anchor="end" direction="rtl">אין עדיין מספיק תשובות</text>'; return; }
    var v = clamp(r.v, -30, 30), w = Math.max(2, Math.abs(v) * sc), col = v >= 0 ? C.over : C.under, x = v >= 0 ? mid : mid - w;
    var rr = Math.min(4, w / 2), path = v >= 0 ? "M" + x + " " + y + "h" + (w - rr) + "a" + rr + " " + rr + " 0 0 1 " + rr + " " + rr + "v" + (16 - 2 * rr) + "a" + rr + " " + rr + " 0 0 1 -" + rr + " " + rr + "h-" + (w - rr) + "z"
      : "M" + (x + w) + " " + y + "h-" + (w - rr) + "a" + rr + " " + rr + " 0 0 0 -" + rr + " " + rr + "v" + (16 - 2 * rr) + "a" + rr + " " + rr + " 0 0 0 " + rr + " " + rr + "h" + (w - rr) + "z";
    s += '<g data-tip="' + esc(r.tip) + '" tabindex="0"><rect x="0" y="' + (y - 4) + '" width="' + W + '" height="26" fill="transparent"/><path d="' + path + '" fill="' + col + '"/></g>';
    var lx = v >= 0 ? x + w + 6 : x - 6;
    s += '<text x="' + lx + '" y="' + (y + 12.5) + '" font-size="12" fill="' + C.ink + '" text-anchor="' + (v >= 0 ? "start" : "end") + '" direction="ltr">' + (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(r.v)) + '</text>';
  });
  s += '<text x="' + (mid + 70) + '" y="' + (h - 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle">ביטחון יתר</text><text x="' + (mid - 70) + '" y="' + (h - 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="middle">ביטחון חסר</text>';
  return s + "</svg>";
}
function trendSVG(vals) { /* vals: [{v, d}] oldest first */
  var x0 = 36, x1 = 300, y0 = 150, y1 = 14, n = vals.length, X = function (i) { return n < 2 ? (x0 + x1) / 2 : x0 + i / (n - 1) * (x1 - x0); }, Y = function (v) { return y0 - (clamp(v, -30, 30) + 30) / 60 * (y0 - y1); };
  var lab = "מגמת הכיול לאורך " + n + " האימונים האחרונים, מהישן לחדש, בנקודות. אזור הכיול: בין מינוס 5 לפלוס 5. " + vals.map(function (p) { return p.d + ": " + signed(p.v); }).join(", ");
  var s = '<svg viewBox="0 0 320 172" role="img" aria-label="' + esc(lab) + '">';
  s += '<rect x="' + x0 + '" y="' + Y(5) + '" width="' + (x1 - x0) + '" height="' + (Y(-5) - Y(5)) + '" fill="var(--fg-tealB)" opacity=".1"/>';
  [-30, -15, 0, 15, 30].forEach(function (g) { s += '<line x1="' + x0 + '" x2="' + x1 + '" y1="' + Y(g) + '" y2="' + Y(g) + '" stroke="' + (g === 0 ? "var(--fg-diag)" : C.grid) + '"/><text x="' + (x0 - 7) + '" y="' + (Y(g) + 4) + '" font-size="11" fill="' + C.dim + '" text-anchor="end" direction="ltr">' + (g > 0 ? "+" + g : g < 0 ? "−" + (-g) : "0") + '</text>'; });
  s += '<path d="' + vals.map(function (p, i) { return (i ? "L" : "M") + X(i).toFixed(1) + " " + Y(p.v).toFixed(1); }).join("") + '" fill="none" stroke="' + C.brass + '" stroke-width="2" stroke-linejoin="round" stroke-linecap="round"/>';
  vals.forEach(function (p, i) {
    var last = i === n - 1;
    s += '<g data-tip="<b>' + esc(p.d) + '</b>' + (p.v > 0 ? "+" : "") + Math.round(p.v) + ' נקודות" tabindex="0"><circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="14" fill="transparent"/><circle cx="' + X(i).toFixed(1) + '" cy="' + Y(p.v).toFixed(1) + '" r="' + (last ? 5 : 4) + '" fill="' + C.brass + '" stroke="' + C.surf + '" stroke-width="2"/></g>';
  });
  var lp = vals[n - 1]; s += '<text x="' + Math.min(X(n - 1), 296) + '" y="' + (Y(lp.v) - 11) + '" font-size="12" fill="' + C.ink + '" text-anchor="end" direction="ltr">' + (lp.v > 0 ? "+" : lp.v < 0 ? "−" : "") + Math.abs(Math.round(lp.v)) + '</text>';
  s += '<text x="' + ((x0 + x1) / 2) + '" y="168" font-size="11.5" fill="' + C.txt + '" text-anchor="middle">אימונים, מהישן לחדש</text>';
  return s + "</svg>";
}
function hbarsSVG(rows) { /* rows: {lab, v (0..1), n, tip} single hue */
  var rh = 44, W = 320, Rr = 262, h = rows.length * rh + 4, lab = "דיוק לפי סוג שאלה. " + rows.map(function (r) { return r.lab + ": " + (r.v == null ? "אין עדיין תשובות" : pct(r.v) + (r.n ? " נכונות מתוך " + r.n + " שאלות" : "")); }).join(". "),
    s = '<svg viewBox="0 0 ' + W + " " + h + '" role="img" aria-label="' + esc(lab) + '">';
  rows.forEach(function (r, i) {
    var y = i * rh + 22;
    s += '<text x="' + (W - 2) + '" y="' + (y - 6) + '" font-size="12.5" fill="' + C.ink + '" text-anchor="start" direction="rtl">' + esc(r.lab) + '</text>';
    s += '<rect x="' + (W - Rr) + '" y="' + y + '" width="' + Rr + '" height="14" rx="4" fill="var(--fg-well)"/>';
    if (r.v == null) { s += '<text x="' + (W - Rr - 6) + '" y="' + (y + 11) + '" font-size="11.5" fill="' + C.dim + '" text-anchor="end">—</text>'; return; }
    var w = Math.max(6, r.v * Rr), x = W - w;
    s += '<g data-tip="' + esc(r.tip) + '" tabindex="0"><rect x="0" y="' + (y - 4) + '" width="' + W + '" height="24" fill="transparent"/><path d="M' + W + " " + y + "v14h-" + (w - 4) + "a4 4 0 0 1 -4 -4v-6a4 4 0 0 1 4 -4z" + '" fill="' + C.brass + '"/></g>';
    s += '<text x="' + (x - 6) + '" y="' + (y + 11) + '" font-size="12" fill="' + C.ink + '" text-anchor="end" direction="ltr">' + pct(r.v) + '</text>';
  });
  return s + "</svg>";
}
