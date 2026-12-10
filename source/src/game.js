/* ============ points, XP, levels, achievements ============ */
/* calibration points: a linear transform of the Brier score (true/false) and of the 90% interval score (ranges).
   Both are proper scoring rules, so honest confidence earns the most on average. */
function calPts(e) {
  if (e.k === "p" && e.p != null) { var d = e.p - (e.ok ? 1 : 0); return Math.round(25 * (1 - 4 * d * d)); }
  if (e.k === "r" && e.w != null) {
    /* interval score w + (2/alpha)*miss distance, rescaled so a calibrated forecaster expects the same points at every confidence level */
    var c = e.c || .9, a = 1 - c, f = c >= .85 ? 1 : c >= .75 ? 1.1754 : 1.6228;
    var dist = e.ok ? 0 : (e.d != null ? e.d : 0.03), S = (e.w + (2 / a) * dist) * f;
    return Math.max(-75, Math.round(25 * (1 - S / 0.4)));
  }
  if (e.k === "s" && e.ps) {
    /* multi-category Brier score, rescaled: 25 for all-in on the right bin, 0 for spreading evenly */
    var k = e.ps.length, bs = 0; e.ps.forEach(function (p, i) { var o = i === e.j ? 1 : 0; bs += (p - o) * (p - o); });
    return Math.round(25 * (1 - bs / (1 - 1 / k)));
  }
  if (e.k === "q" && e.p != null) {
    /* multiple choice: the confidence goes to the chosen option and the rest is spread evenly over the others.
       The multi-category Brier score of that forecast, rescaled like the probability split: 25 for all-in and right, 0 for a guess */
    var n = e.n || 4, r = (1 - e.p) / (n - 1), q = e.ok ? (1 - e.p) * (1 - e.p) + (n - 1) * r * r : e.p * e.p + (1 - r) * (1 - r) + (n - 2) * r * r;
    return Math.round(25 * (1 - q / (1 - 1 / n)));
  }
  return 0;
}
function xpOf(e) {
  if (e.k === "p" || e.k === "r" || e.k === "s" || e.k === "q") return 5 + Math.max(0, Math.round(calPts(e) / 5));
  if (e.k === "t") return e.ok ? 7 : 4;
  if (e.k === "b") return 5 + Math.max(0, Math.round((25 - Math.min(25, e.err)) / 5));
  return 0;
}
var LVL_T = [[1, "מתלמד"], [3, "מעריך"], [5, "חזאי"], [7, "אנליסט"], [9, "שופט מכויל"], [12, "תחזיתן"], [15, "תחזיתן־על"]];
function lvlXP(L) { return 50 * L * (L - 1); }
function levelOf(xp) { var L = 1; while (lvlXP(L + 1) <= xp) L++; return L; }
function titleOf(L) { var t = LVL_T[0][1]; LVL_T.forEach(function (x) { if (L >= x[0]) t = x[1]; }); return t; }
function award(n) {
  if (!n) return;
  ST.xp = (ST.xp || 0) + n; if (RUN) RUN.xp = (RUN.xp || 0) + n;
  var L = levelOf(ST.xp);
  if (L > (ST.lvl || 1)) { ST.lvl = L; if (RUN) RUN.lvlUp = L; queueToast("trophy", "עליתם לרמה " + L, "התואר החדש שלכם: " + titleOf(L)); }
}
function ptsChip(cp) { if (cp == null) return ""; return '<span class="pts ' + (cp > 0 ? "pos" : cp < 0 ? "neg" : "") + '"><bdi>' + (cp > 0 ? "+" : cp < 0 ? "−" : "") + Math.abs(cp) + "</bdi>\u00a0נק׳</span>"; }

/* ---------- stats used by achievements ---------- */
function longestStreak() {
  var ds = Object.keys(ST.days).map(Number).sort(function (a, b) { return a - b; }), best = 0, cur = 0, prev = null;
  ds.forEach(function (d) { cur = prev != null && d === prev + 1 ? cur + 1 : 1; prev = d; if (cur > best) best = cur; });
  return best;
}
function gameStats() {
  var P = 0, R = 0, S = 0, lvs = {}, bestR = -999, run = 0, bestRun = 0;
  ST.log.forEach(function (e) {
    if (e.k === "s") S++;
    if (e.k === "r") lvs[Math.round(rngLevel(e) * 100)] = 1;
    /* counts include every answer; the quality marks (a run of sure answers, a narrow range that hit) skip answers to a
       question met before, as the calibration measures do */
    if (e.k === "p") { P++; if (e.p >= .9 && !e.rp) { if (e.ok) { run++; if (run > bestRun) bestRun = run; } else run = 0; } }
    if (e.k === "r") { R++; var c = e.cp != null ? e.cp : calPts(e); if (e.ok && !e.rp && c > bestR) bestR = c; }
  });
  var o = calc(calLog().filter(function (e) { return e.s !== "think"; }));
  function perfect(k, min) { return memList(k).some(function (x) { return x.n && x.n >= min && x.g === x.n; }); }
  var srsOk = sum(Object.keys(ST.srs).map(function (k) { return Math.max(0, (ST.srs[k].n || 0) - (ST.srs[k].l || 0)); }));
  return {
    all: ST.log.length, P: P, R: R, oc: o.oc, n: o.n, np: o.np, skill: o.skill, bestR: bestR, bestRun: bestRun, streak: Math.max(longestStreak(), streak()),
    daily: Object.keys(ST.daily).length, srsOk: srsOk, dsf: memRec("dsf").best || 0, dsb: memRec("dsb").best || 0, chunk: memRec("chunk").best || 0, grid: memRec("grid").best || 0,
    palace: perfect("palace", 6), pegs: perfect("pegs", 6), story: perfect("story", 4), pairs: perfect("pairs", 6),
    wordsExact: ST.meta.filter(function (m) { return m.k === "words" && m.p === m.g; }).length,
    trap: Math.max(0, ((ST.think.trap || {}).ok || 0) - ((ST.think.str || {}).ok || 0)), prob: (ST.think.prob || {}).ok || 0, fermi: ST.fermi.filter(function (f) { return f.h2 && !f.rp; }).length, bayes: (ST.think.bayes || {}).ok || 0,
    lcal: LESSONS.filter(function (l) { return l.sec === "cal"; }).every(function (l) { return ST.lessons[l.id]; }), lall: LESSONS.every(function (l) { return ST.lessons[l.id]; }),
    preds: (ST.preds || []).filter(function (p) { return p.res != null; }).length, duels: ST.duels || 0, lvl: levelOf(ST.xp || 0),
    S: S, lv3: !!(lvs[50] && lvs[80] && lvs[90]), plans: (ST.plans || []).filter(function (p) { return p.act != null; }).length, doms: Object.keys((ST.preds || []).reduce(function (m, p) { if (p.res != null && p.dm) m[p.dm] = 1; return m; }, {})).length
  };
}
var ACH = [
  { id: "first", ic: "check", t: "צעד ראשון", d: "עניתם על השאלה הראשונה", ok: function (g) { return g.all >= 1; } },
  { id: "daily1", ic: "today", t: "אימון ראשון", d: "השלמתם אימון יומי", ok: function (g) { return g.daily >= 1; } },
  { id: "daily10", ic: "today", t: "שגרה", d: "10 אימונים יומיים", ok: function (g) { return g.daily >= 10; } },
  { id: "st3", ic: "time", t: "שלושה ברצף", d: "תרגול 3 ימים ברצף", ok: function (g) { return g.streak >= 3; } },
  { id: "st7", ic: "time", t: "שבוע שלם", d: "תרגול 7 ימים ברצף", ok: function (g) { return g.streak >= 7; } },
  { id: "ch1", ic: "chal", t: "האתגר הראשון", d: "סיום אתגר יומי אחד", ok: function () { return chalState().res.length >= 1; } },
  { id: "ch7", ic: "chal", t: "שבוע של אתגרים", d: "אתגר יומי 7 ימים ברצף", ok: function () { return chalStreak() >= 7; } },
  { id: "ppl1", ic: "names", t: "לזכור אנשים", d: "הוספתם אדם ראשון לרשימה", ok: function () { return pplState().list.length >= 1; } },
  { id: "ppl5", ic: "names", t: "השגרה עוברת אליכם", d: "השגרה קרתה בזמן השיחה 5 פעמים", ok: function () { return pplMoment().k >= 5; } },
  { id: "st30", ic: "time", t: "חודש של כיול", d: "תרגול 30 ימים ברצף", ok: function (g) { return g.streak >= 30; } },
  { id: "r50", ic: "range", t: "מודד טווחים", d: "50 שאלות טווח", ok: function (g) { return g.R >= 50; } },
  { id: "r250", ic: "range", t: "מומחה טווחים", d: "250 שאלות טווח", ok: function (g) { return g.R >= 250; } },
  { id: "p100", ic: "bin", t: "100 הימורים", d: "100 תשובות עם אחוז ביטחון", ok: function (g) { return g.P >= 100; } },
  { id: "p500", ic: "bin", t: "500 הימורים", d: "500 תשובות עם אחוז ביטחון", ok: function (g) { return g.P >= 500; } },
  { id: "center", ic: "cal", t: "במרכז המד", d: "ביטחון יתר כולל בין −5 ל-+5, אחרי 60 תשובות לפחות", ok: function (g) { return g.n >= 60 && g.oc != null && Math.abs(g.oc) <= 5; } },
  { id: "skill", ic: "flask", t: "חזאי מוסמך", d: "מדד מיומנות של 30% ומעלה, אחרי 50 תשובות עם ביטחון", ok: function (g) { return g.np >= 50 && g.skill >= .3; } },
  { id: "sniper", ic: "target", t: "צלף", d: "טווח צר שפגע וקיבל 20 נקודות ומעלה", ok: function (g) { return g.bestR >= 20; } },
  { id: "sure", ic: "check", t: "ודאות מוצדקת", d: "15 תשובות נכונות ברצף בביטחון 90% ומעלה", ok: function (g) { return g.bestRun >= 15; } },
  { id: "srs10", ic: "srs", t: "שולף מקצועי", d: "10 כרטיסי חזרה שזכרתם", ok: function (g) { return g.srsOk >= 10; } },
  { id: "ds7", ic: "digits", t: "שבע ספרות", d: "טווח ספרות קדימה של 7", ok: function (g) { return g.dsf >= 7; } },
  { id: "ds9", ic: "digits", t: "מספר טלפון בראש", d: "טווח ספרות קדימה של 9", ok: function (g) { return g.dsf >= 9; } },
  { id: "dsb6", ic: "srs", t: "בכיוון ההפוך", d: "6 ספרות בסדר הפוך", ok: function (g) { return g.dsb >= 6; } },
  { id: "chunk12", ic: "chunk", t: "אמן הגושים", d: "12 ספרות במספר ארוך", ok: function (g) { return g.chunk >= 12; } },
  { id: "grid7", ic: "grid", t: "עין מרחבית", d: "רצף של 7 משבצות", ok: function (g) { return g.grid >= 7; } },
  { id: "palace", ic: "palace", t: "ארמון מלא", d: "כל התשובות נכונות בארמון הזיכרון", ok: function (g) { return g.palace; } },
  { id: "pegs", ic: "pegs", t: "על היתדות", d: "כל התשובות נכונות ביתדות", ok: function (g) { return g.pegs; } },
  { id: "story", ic: "story", t: "קורא קשוב", d: "כל הפרטים נכונים בסיפור", ok: function (g) { return g.story; } },
  { id: "pairs", ic: "srs", t: "זיכרון של אתמול", d: "כל הזוגות נכונים בשליפה מהאימון הקודם", ok: function (g) { return g.pairs; } },
  { id: "meta3", ic: "words", t: "מכיר את הזיכרון שלו", d: "ניבוי מדויק של מספר המילים, 3 פעמים", ok: function (g) { return g.wordsExact >= 3; } },
  { id: "trap10", ic: "trap", t: "לא נופל בפח", d: "10 תשובות נכונות בשאלות מלכודת", ok: function (g) { return g.trap >= 10; } },
  { id: "prob20", ic: "prob", t: "הסתברן", d: "20 שאלות הסתברות נכונות", ok: function (g) { return g.prob >= 20; } },
  { id: "fermi5", ic: "fermi", t: "פרמי היה גאה", d: "5 טווחים שפגעו אחרי פירוק לשלבים", ok: function (g) { return g.fermi >= 5; } },
  { id: "bayes10", ic: "bias", t: "בייסיאני", d: "10 עדכוני אמונה בטווח של 5 נקודות מהתשובה", ok: function (g) { return g.bayes >= 10; } },
  { id: "lcal", ic: "lesson", t: "תאוריה של כיול", d: "קראתם את כל שיעורי הכיול", ok: function (g) { return g.lcal; } },
  { id: "lall", ic: "lesson", t: "בוגר", d: "קראתם את כל השיעורים", ok: function (g) { return g.lall; } },
  { id: "pred5", ic: "target", t: "נביא בעירו", d: "5 תחזיות אישיות שהוכרעו", ok: function (g) { return g.preds >= 5; } },
  { id: "duel", ic: "names", t: "דו־קרב", d: "שיחקתם דו־קרב כיול", ok: function (g) { return g.duels >= 1; } },
  { id: "lv5", ic: "trophy", t: "רמה 5", d: "הגעתם לרמה 5", ok: function (g) { return g.lvl >= 5; } },
  { id: "lv10", ic: "trophy", t: "רמה 10", d: "הגעתם לרמה 10", ok: function (g) { return g.lvl >= 10; } },
  { id: "spies10", ic: "spies", t: "מפזר הסתברויות", d: "10 שאלות של חלוקת הסתברות למקטעים", ok: function (g) { return g.S >= 10; } },
  { id: "lv3", ic: "range", t: "שלוש רמות", d: "טווחים של 50%, 80% ו-90%", ok: function (g) { return g.lv3; } },
  { id: "plan5", ic: "time", t: "מתכנן מכויל", d: "5 הערכות זמן למשימות אמיתיות", ok: function (g) { return g.plans >= 5; } },
  { id: "dom3", ic: "journal", t: "כיול בכל מקום", d: "תחזיות שהוכרעו בשלושה תחומי חיים", ok: function (g) { return g.doms >= 3; } }
];

/* first run of this version: credit everything already done, silently */
function gameInit() {
  var changed = false;
  if (!ST.cnt) { ST.cnt = {}; changed = true; }
  if (!ST.preds) { ST.preds = []; changed = true; }
  if (ST.xp == null) {
    var x = 0;
    ST.log.forEach(function (e) { x += xpOf(e); });
    ["words", "names", "story", "pegs", "palace", "pairs"].forEach(function (k) { x += 25 * ((ST.mem[k] || []).length); });
    ["dsf", "dsb", "grid", "chunk"].forEach(function (k) { x += 25 * (((ST.mem[k] || {}).h || []).length); });
    x += 40 * Object.keys(ST.lessons).length + 50 * Object.keys(ST.daily).length;
    Object.keys(ST.srs).forEach(function (k) { x += 4 * (ST.srs[k].n || 0); });
    ST.xp = x; ST.lvl = levelOf(x); changed = true;
  }
  if (!ST.ach) { ST.ach = {}; var g = gameStats(); ACH.forEach(function (a) { if (a.ok(g)) ST.ach[a.id] = Date.now(); }); changed = true; }
  if (changed) save();
}
function checkAch() {
  var g = gameStats(), nw = [];
  ACH.forEach(function (a) { if (!ST.ach[a.id] && a.ok(g)) { ST.ach[a.id] = Date.now(); nw.push(a); } });
  if (nw.length) { save(); nw.forEach(function (a) { queueToast(a.ic, "הישג חדש: " + a.t, a.d); }); }
  return nw;
}

/* ---------- toasts ---------- */
var TQ = [], tBusy = false;
function queueToast(icon, title, sub) { TQ.push([icon, title, sub]); if (!tBusy) nextToast(); }
function nextToast() {
  var t = TQ.shift(), el = $("#toast");
  if (!t || !el) { tBusy = false; return; }
  tBusy = true;
  el.innerHTML = '<span class="ti">' + ic(t[0]) + "</span><span><b>" + t[1] + "</b><small>" + t[2] + "</small></span>";
  el.classList.add("show"); haptic("good");
  setTimeout(function () { el.classList.remove("show"); setTimeout(nextToast, 380); }, 2900);
}

/* ---------- level UI ---------- */
function levelInfo() {
  var xp = ST.xp || 0, L = levelOf(xp), a = lvlXP(L), b = lvlXP(L + 1);
  return { xp: xp, L: L, t: titleOf(L), into: xp - a, need: b - a, pct: Math.round((xp - a) / (b - a) * 100), next: titleOf(L + 1) !== titleOf(L) ? titleOf(L + 1) : null };
}
function levelStrip() {
  var li = levelInfo();
  return '<button class="lvl" type="button" data-a="tab" data-v="prog" aria-label="רמה ' + li.L + '"><span class="lv-n">' + li.L + '</span><span class="lv-t"><b>רמה ' + li.L + ": " + li.t + '</b><span class="bar"><i style="width:' + li.pct + '%"></i></span></span><span class="lv-x"><bdi>' + li.into + " / " + li.need + "</bdi> XP</span></button>";
}
function achCard() {
  var li = levelInfo(), got = ACH.filter(function (a) { return ST.ach[a.id]; }).length;
  return '<div class="card lvcard"><div class="lvhead"><div class="lvbig"><b>' + li.L + '</b><span>רמה</span></div><div class="lvinfo"><h3>' + li.t + '</h3><div class="bar"><i style="width:' + li.pct + '%"></i></div><p class="cap" style="margin:6px 0 0"><bdi>' + li.into + " / " + li.need + "</bdi> XP לרמה הבאה" + (li.next ? ". שם מחכה התואר ״" + li.next + "״." : ".") + "</p></div></div>" +
    '<h3 style="margin-top:16px">הישגים <span class="cap" style="font-weight:400">(' + got + " מתוך " + ACH.length + ')</span></h3><div class="achs">' +
    ACH.map(function (a) { var on = !!ST.ach[a.id]; return '<button type="button" class="ach' + (on ? " on" : "") + '" data-a="ach" data-v="' + a.id + '" aria-label="' + esc(a.t) + (on ? "" : ", עוד לא") + '"><span class="ai">' + ic(on ? a.ic : "lock") + "</span><span class=\"an\">" + a.t + "</span></button>"; }).join("") +
    '</div><p class="note">XP מצטבר מכל תשובה, תרגיל ושיעור. ניקוד הכיול על כל תשובה מתגמל כנות: ביטחון שתואם את המציאות מרוויח הכי הרבה לאורך זמן.</p></div>';
}
function openAch(id) {
  var a = ACH.filter(function (x) { return x.id === id; })[0]; if (!a) return;
  var t = ST.ach[id], d = t ? new Date(t) : null;
  openSheet('<div class="achsheet' + (t ? " on" : "") + '"><span class="ai">' + ic(t ? a.ic : "lock") + "</span><h3>" + a.t + "</h3><p>" + a.d + "</p><p class=\"cap\">" + (t ? "הושג ב-" + d.getDate() + "." + (d.getMonth() + 1) + "." + d.getFullYear() : "עוד לא הושג") + '</p></div><button class="btn wide soft" type="button" data-sx>סגירה</button>');
}

/* ---------- weekly report ---------- */
function weekStats(fromDay, toDay) {
  var a = fromDay * 86400000, b = (toDay + 1) * 86400000;
  var L = ST.log.filter(function (e) { var d = dayNum(new Date(e.t)); return d >= fromDay && d <= toDay; });
  /* the counts and points include every answer; the hit rate and the gauge skip answers to a question met before */
  var o = calc(L.filter(function (e) { return e.s !== "think" && !e.rp; })), days = 0;
  for (var d = fromDay; d <= toDay; d++) if (ST.days[d]) days++;
  var pts = sum(L.map(function (e) { return e.cp != null ? e.cp : calPts(e); }));
  return { n: L.length, rate: o.n90 ? o.rate : null, nr: o.nr, oc: o.n >= 5 ? o.oc : null, days: days, pts: pts };
}
function weekCard() {
  var t = dayNum(), c = weekStats(t - 6, t), p = weekStats(t - 13, t - 7);
  function delta(v, pv, better, fmt) {
    if (v == null || pv == null) return "";
    var d = v - pv; if (Math.abs(d) < (fmt === "pct" ? .005 : .5)) return '<span class="dl">ללא שינוי</span>';
    var good = better === "up" ? d > 0 : better === "toward90" ? Math.abs(v - .9) < Math.abs(pv - .9) : Math.abs(v) < Math.abs(pv);
    var txt = fmt === "pct" ? Math.round(Math.abs(d) * 100) + "%" : Math.abs(Math.round(d));
    return '<span class="dl ' + (good ? "g" : "b") + '">' + (d > 0 ? "▲" : "▼") + " <bdi>" + txt + "</bdi></span>";
  }
  return '<div class="card"><h3>השבוע שלכם</h3><p class="cap">7 הימים האחרונים, מול 7 הימים שלפניהם.</p><div class="kv">' +
    "<div><b>" + c.n + "</b><span>תשובות " + delta(c.n, p.n, "up") + "</span></div>" +
    "<div><b>" + c.days + "/7</b><span>ימים עם תרגול " + delta(c.days, p.days, "up") + "</span></div>" +
    "<div><b>" + (c.rate != null ? pct(c.rate) : "—") + "</b><span>פגיעה בטווחים " + delta(c.rate, p.rate, "toward90", "pct") + "</span></div>" +
    "<div><b class='ltr'>" + (c.oc != null ? signed(c.oc) : "—") + "</b><span>ביטחון יתר " + delta(c.oc, p.oc, "abs") + "</span></div>" +
    "<div><b class='ltr'>" + signed(c.pts) + "</b><span>ניקוד כיול " + delta(c.pts, p.pts, "up") + "</span></div>" +
    "<div><b>" + longestStreak() + "</b><span>הרצף הארוך ביותר שלכם</span></div></div></div>";
}
