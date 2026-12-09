/* ============ monthly calibration check ============
   The same short test once a calendar month, so progress is measured on equal terms: 8 knowledge ranges (90%),
   8 true/false statements with confidence, 4 dot counts and 4 line comparisons, always in the same order, with no
   help and no feedback until the end.
   The knowledge questions come from a personal reserve: questions this user has never met, set aside when the first
   check is made and kept out of practice from then on (bankOK in core.js). The reserve is balanced across topics and
   difficulty levels, and every check takes 8 + 8 of its unused questions with the same mix of difficulty (and half
   true, half false statements), so one month can be compared with another. The reserve is kept by fingerprint
   (ids.js), so it survives content changes. */
var BENCH_N = 8, BENCH_FILL = 48, BENCH_PAT = ["r", "b", "r", "b", "dots", "lines"], BENCH_DIFF = [1, 2, 2, 3, 1, 2, 2, 3];
function benchState() {
  if (!ST.bench) ST.bench = { pool: { r: [], b: [] }, used: { r: [], b: [] }, res: [] };
  return ST.bench;
}
function monthKey(d) { d = d || new Date(); return d.getFullYear() + "-" + (d.getMonth() < 9 ? "0" : "") + (d.getMonth() + 1); }
function benchDue() { return !(ST.bench && ST.bench.res.some(function (r) { return r.m === monthKey(); })); }
function nextMonthTxt() { var d = new Date(); d = new Date(d.getFullYear(), d.getMonth() + 1, 1); return "ב-1 " + HEB_MONTHS[d.getMonth()]; }

/* reserved positions per bank, recomputed when the reserve or the state changes */
var BRES = { st: null, n: -1, r: {}, b: {} };
function benchReserved(bank) {
  var B = ST && ST.bench; if (!B) return {};
  var n = B.pool.r.length * 100000 + B.pool.b.length;
  if (BRES.st !== ST || BRES.n !== n) {
    var cur = contentIx(); BRES = { st: ST, n: n, r: {}, b: {} };
    ["r", "b"].forEach(function (k) { B.pool[k].forEach(function (fp) { var i = cur[k].indexOf(fp); if (i >= 0) BRES[k][i] = 1; }); });
  }
  return BRES[bank];
}
/* positions this user has already met in a bank: shown, answered, carded or flagged */
function benchMet(bank) {
  var m = {};
  (ST.seen[bank] || []).forEach(function (i) { m[i] = 1; });
  ST.log.forEach(function (e) { if (logBank(e) === bank) m[e.i] = 1; });
  Object.keys(ST.srs).forEach(function (k) { var p = k.split(":"); if (p[0] === bank) m[+p[1]] = 1; });
  ((ST.flags || {})[bank] || []).forEach(function (i) { m[i] = 1; });
  return m;
}
/* add n unmet questions to the reserve: an even share per topic, a quarter easy, half medium, a quarter hard.
   Facts marked as changing over time stay out, so a check never depends on a year's figure. */
function benchFill(bank, n) {
  var B = benchState(), cur = contentIx(), arr = bank === "r" ? RANGE : BIN, met = benchMet(bank), res = benchReserved(bank), cand = [];
  for (var i = 0; i < arr.length; i++) if (!met[i] && !res[i] && !yearOf(bank, i)) cand.push(i);
  var cats = Object.keys(CATS), per = Math.ceil(n / cats.length), out = [];
  cats.forEach(function (c) {
    var inC = shuffle(cand.filter(function (x) { return arr[x][0] === c; })), e = Math.round(per / 4), q = [e, per - 2 * e, e];
    [1, 2, 3].forEach(function (d, k) { inC.filter(function (x) { return diffOf(bank, x) === d; }).slice(0, q[k]).forEach(function (x) { out.push(x); }); });
  });
  if (out.length < n) shuffle(cand.filter(function (x) { return out.indexOf(x) < 0; })).slice(0, n - out.length).forEach(function (x) { out.push(x); });
  shuffle(out).slice(0, n).forEach(function (x) { B.pool[bank].push(cur[bank][x]); });
}
/* 8 unused reserve questions: difficulty in a fixed mix, topics spread, statements half true */
function benchPick(bank) {
  var B = benchState(), cur = contentIx(), arr = bank === "r" ? RANGE : BIN;
  function unused() { return B.pool[bank].filter(function (fp) { return B.used[bank].indexOf(fp) < 0; }).map(function (fp) { return cur[bank].indexOf(fp); }).filter(function (i) { return i >= 0; }); }
  if (unused().length < BENCH_N) benchFill(bank, BENCH_FILL);
  var U = shuffle(unused()), out = [], cats = {};
  for (var j = 0; j < BENCH_N && U.length; j++) {
    var d = BENCH_DIFF[j], tv = j % 2 === 0;
    var tests = [function (x) { return diffOf(bank, x) === d && (bank !== "b" || !!arr[x][2] === tv) && !cats[arr[x][0]]; },
      function (x) { return diffOf(bank, x) === d && (bank !== "b" || !!arr[x][2] === tv); },
      function (x) { return bank !== "b" || !!arr[x][2] === tv; }, function () { return true; }];
    for (var t = 0; t < tests.length; t++) {
      var c = U.filter(function (x) { return out.indexOf(x) < 0 && tests[t](x); });
      if (c.length) { out.push(c[0]); cats[arr[c[0]][0]] = 1; break; }
    }
  }
  return out;
}
function startBench() {
  var r = benchPick("r"), b = benchPick("b"), B = benchState(), cur = contentIx();
  r.forEach(function (i) { B.used.r.push(cur.r[i]); }); b.forEach(function (i) { B.used.b.push(cur.b[i]); });
  save();
  var steps = [{ type: "benchIntro" }], ri = 0, bi = 0;
  for (var k = 0; k < 4; k++) BENCH_PAT.forEach(function (t) {
    if (t === "r") { if (ri < r.length) steps.push({ type: "rng", i: r[ri++], c: .9, bm: 1 }); }
    else if (t === "b") { if (bi < b.length) steps.push({ type: "bin", i: b[bi++], bm: 1 }); }
    else steps.push({ type: t, bm: 1 });
  });
  startRun({ title: "בדיקת הכיול החודשית", steps: steps, kind: "bench", ctx: { bench: { t0: Date.now() } } });
}
STEPS.benchIntro = function (st, el, done) {
  var n = (ST.bench.res || []).length;
  el.innerHTML = kicker("target", "בדיקה חודשית" + (n ? ", פעם " + (n + 1) : "")) + '<p class="qtext sm">אותה בדיקה בכל חודש, כדי לראות אם הכיול באמת משתפר.</p>' +
    '<p class="inst">24 שאלות: 8 טווחים של 90%, 8 טענות עם אחוז ביטחון, ו-8 שאלות תפיסה. שאלות הידע לקוחות ממאגר שנשמר רק לבדיקה הזו, ולא מופיע בתרגול. ' +
    "אין רמזים ואין משוב עד הסוף, ורק אז תראו את התוצאות ואת כל התשובות. ענו כמו שאתם באמת חושבים: המטרה היא מדידה, לא ניקוד.</p>" + contBtn("מתחילים");
  bindNext(el, function () { done(); });
};
/* the numbers of one check, from its logged answers */
function benchCalc(E) {
  var rk = E.filter(function (e) { return e.k === "r" && e.s !== "per"; }), rp = E.filter(function (e) { return e.k === "r" && e.s === "per"; }),
    bk = E.filter(function (e) { return e.k === "p" && e.s !== "per"; }), bp = E.filter(function (e) { return e.k === "p" && e.s === "per"; });
  var R = rk.concat(rp), P = bk.concat(bp), k = function (a) { return a.filter(function (e) { return e.ok; }).length; };
  var o = { R: { n: R.length, k: k(R) }, P: { n: P.length, k: k(P), mp: P.length ? mean(P.map(function (e) { return e.p; })) : 0, bs: P.length ? mean(P.map(function (e) { var d = e.p - (e.ok ? 1 : 0); return d * d; })) : 0 },
    rk: { n: rk.length, k: k(rk) }, rp: { n: rp.length, k: k(rp) }, bk: { n: bk.length, k: k(bk) }, bp: { n: bp.length, k: k(bp) }, pts: sum(E.map(function (e) { return e.cp || 0; })) };
  var nR = o.R.n, nP = o.P.n;
  o.oc = nR + nP ? (nR * (90 - 100 * o.R.k / Math.max(1, nR)) + nP * 100 * (o.P.mp - o.P.k / Math.max(1, nP))) / (nR + nP) : null;
  return o;
}
function benchItemRows(E) {
  return E.filter(function (e) { return e.i != null && e.s !== "per"; }).map(function (e) {
    if (e.k === "r") {
      var it = RANGE[e.i]; if (!it) return "";
      return '<li class="' + (e.ok ? "hit" : "miss") + '">' + ic(e.ok ? "check" : "x") + "<div><b>" + esc(it[1]) + "</b><span>הטווח שלכם: <bdi>" + fmtAns(e.lo, it[6]) + "–" + fmtAns(e.hi, it[6]) + "</bdi>. התשובה: " + ansTxt(it, e.i) + "</span></div></li>";
    }
    var b = BIN[e.i]; if (!b) return "";
    return '<li class="' + (e.ok ? "hit" : "miss") + '">' + ic(e.ok ? "check" : "x") + "<div><b>" + esc(b[1]) + "</b><span>" + (b[2] ? "נכון" : "לא נכון") + ". בחרתם ״" + ((e.ok ? b[2] : !b[2]) ? "נכון" : "לא נכון") + "״ בביטחון <bdi>" + Math.round(e.p * 100) + "%</bdi>.</span></div></li>";
  }).join("");
}
function finishBench(el) {
  var t0 = RUN.ctx.bench.t0, E = ST.log.filter(function (e) { return e.bm && (e.t || 0) >= t0; }), o = benchCalc(E), B = benchState();
  var prev = B.res.slice(-1)[0];
  B.res.push({ m: monthKey(), t: Date.now(), R: o.R, P: o.P, rk: o.rk, rp: o.rp, bk: o.bk, bp: o.bp, oc: o.oc != null ? +o.oc.toFixed(1) : null, pts: o.pts });
  award(40); touchDay(); learnRunEnd(); save();
  var lines = [
    ["טווחים של 90% שפגעו", o.R.k + " מתוך " + o.R.n + " (מי שמכויל פוגע בכ-" + Math.round(o.R.n * .9) + ")"],
    ["טענות ותפיסה: ביטחון מול דיוק", "<bdi>" + pct(o.P.mp) + "</bdi> מול <bdi>" + pct(o.P.n ? o.P.k / o.P.n : 0) + "</bdi>"],
    ["ציון Brier", "<bdi>" + o.P.bs.toFixed(3) + "</bdi> (נמוך = טוב)"]
  ];
  if (o.oc != null) lines.unshift(["פער הכיול בבדיקה", "<bdi dir='ltr'>" + signed(o.oc) + "</bdi> (" + verdict(o.oc).t + ")"]);
  if (prev && prev.oc != null && o.oc != null) lines.push(["בבדיקה הקודמת (" + monthTxt(prev.m) + ")", "<bdi dir='ltr'>" + signed(prev.oc) + "</bdi>"]);
  el.innerHTML = '<div class="sum-hero">' + ic("target") + "<h2>הבדיקה החודשית הושלמה</h2><p>הבדיקה הבאה " + nextMonthTxt() + ".</p></div>" +
    '<div class="lines">' + lines.map(function (l) { return "<div><span>" + l[0] + "</span><b>" + l[1] + "</b></div>"; }).join("") + "</div>" +
    '<div class="insight">' + benchInsight(o) + " בבדיקה אחת יש רק 24 שאלות, ולכן התוצאה רועשת. המגמה לאורך כמה חודשים אומרת הרבה יותר.</div>" +
    '<details class="bench-items"><summary>כל שאלות הידע והתשובות</summary><ul>' + benchItemRows(E) + "</ul></details>" +
    '<div class="btn-row"><button class="btn" type="button" data-end>סיום</button></div>';
  el.querySelector("[data-end]").addEventListener("click", function () { closeLayer("play", true); });
  setTimeout(checkAch, 400);
}
function monthTxt(m) { var p = String(m).split("-"); return HEB_MONTHS[(+p[1] || 1) - 1].replace(/^ב/, "") + " " + p[0]; }
function benchInsight(o) {
  if (o.R.n && o.R.k / o.R.n < .7) return "רוב הבעיה בטווחים: הם צרים מדי. בפעם הבאה שתתלבטו, הרחיבו את שני הגבולות.";
  if (o.oc != null && o.oc > 8) return "הביטחון שלכם היה גבוה מהדיוק. שמרו את 90% ו-99% למקרים שבהם טעות באמת תפתיע אתכם.";
  if (o.oc != null && o.oc < -8) return "צדקתם יותר ממה שחשבתם. אפשר לבחור באחוזי ביטחון גבוהים יותר, ובטווחים צרים יותר.";
  return "התוצאה קרובה לכיול.";
}
/* the progress card: one row per check, and the trend */
function benchCard() {
  var R = (ST.bench && ST.bench.res) || [], due = benchDue();
  var h = '<div class="card"><h3>בדיקת הכיול החודשית</h3><p class="cap">אותה בדיקה בכל חודש, משאלות ששמורות רק לה ולא מופיעות בתרגול, בלי עזרה ובלי משוב עד הסוף. ' +
    "כך אפשר לראות אם הכיול משתפר באמת, ולא רק בגלל שהשאלות בתרגול התאימו את עצמן אליכם.</p>";
  if (R.length) {
    h += '<table class="tbl"><thead><tr><th>חודש</th><th>פער הכיול</th><th>טווחים שפגעו</th><th>ביטחון מול דיוק</th></tr></thead><tbody>' +
      R.slice(-12).reverse().map(function (r) { return "<tr><td>" + monthTxt(r.m) + '</td><td class="ltr">' + (r.oc != null ? signed(r.oc) : "—") + "</td><td>" + r.R.k + "/" + r.R.n + "</td><td><bdi>" + pct(r.P.mp) + "</bdi> / <bdi>" + pct(r.P.n ? r.P.k / r.P.n : 0) + "</bdi></td></tr>"; }).join("") + "</tbody></table>";
    if (R.length >= 2) {
      var a = R.slice(0, Math.ceil(R.length / 2)), b = R.slice(Math.ceil(R.length / 2)), pool = function (L) { var n = 0, s = 0; L.forEach(function (r) { if (r.oc != null) { var w = r.R.n + r.P.n; n += w; s += w * r.oc; } }); return n ? s / n : null; };
      var pa = pool(a), pb = pool(b);
      if (pa != null && pb != null) h += '<p class="cap" style="margin-top:10px">החצי הראשון של הבדיקות: <bdi dir="ltr">' + signed(pa) + "</bdi>. החצי השני: <bdi dir='ltr'>" + signed(pb) + "</bdi>. " + (Math.abs(pb) < Math.abs(pa) - 3 ? "הכיול משתפר." : Math.abs(pb) > Math.abs(pa) + 3 ? "הפער גדל, שווה לשים לב." : "בערך אותו דבר.") + "</p>";
    }
  } else h += '<div class="empty">עוד לא נעשתה בדיקה.</div>';
  h += due ? '<button class="btn wide" type="button" data-a="bench" style="margin-top:12px">' + ic("target") + (R.length ? "לבדיקה של החודש" : "לבדיקה הראשונה") + "</button>"
    : '<p class="cap" style="margin-top:10px">הבדיקה של החודש נעשתה. הבאה ' + nextMonthTxt() + ".</p>";
  return h + "</div>";
}
