/* ============ personalization: the app learns the user from answers, not from assumptions ============
   Everything here is derived from the user's own history on this device, is shown on the
   "what the app learned about you" page, and can be corrected or reset there. Nothing is deleted. */

function LS() {
  if (!ST.learn) ST.learn = {};
  var L = ST.learn;
  if (!L.src) L.src = {}; if (!L.dw) L.dw = {}; if (!L.runs) L.runs = []; if (!L.adj) L.adj = {};
  if (!L.on) L.on = {}; if (!L.len) L.len = "auto"; if (!L.rs) L.rs = {};
  ["focus", "int", "coach", "think", "life"].forEach(function (k) { if (L.on[k] == null) L.on[k] = 1; });
  if (!L.mir) L.mir = "auto";                 /* auto: help fades as each level becomes calibrated; always; off */
  if (!L.mem) L.mem = { n: 0, pred: 0, obs: 0, k: 1, ret: .9 };
  if (L.probe == null) L.probe = 0;
  return L;
}
function sigm(x) { return 1 / (1 + Math.exp(-x)); }
var LOGIT70 = Math.log(.7 / .3);              /* ability minus difficulty that gives a 70% chance */

/* ---------- ability per topic: Bayesian logistic estimate with uncertainty ---------- */
/* knowledge outcome of one logged answer, 0..1 (null = not a knowledge item) */
function knowY(e) {
  if (e.i == null || !CATS[e.s]) return null;
  if (e.k === "p") return e.ok ? 1 : 0;
  if (e.k === "r") {
    if ((e.c || .9) < .8) return null;        /* 50% ranges miss by design: not evidence about knowledge */
    var w = e.w == null ? .3 : e.w, d = e.d || 0;
    return e.ok ? 1 - .5 * Math.min(1, w / .5) : .5 * Math.max(0, 1 - d / .1);
  }
  return null;
}
/* one online step of Bayesian logistic regression (Laplace approximation), with slow drift so ability can change */
function abUpd(T, y, bd) {
  T.v = Math.min(T.v + .004, 2.5);
  var p = sigm(T.m - bd), info = Math.max(p * (1 - p), .03);
  T.v = 1 / (1 / T.v + info); T.m += T.v * (y - p);
}
function abilityPass(scale, since) {
  var out = { r: {}, b: {}, g: { r: { m: LOGIT70, v: 1, n: 0 }, b: { m: LOGIT70, v: 1, n: 0 } }, n: 0, ll: 0, scale: scale };
  calLog().forEach(function (e) {
    if ((e.t || 0) <= since) return;
    var y = knowY(e); if (y == null) return;
    var bank = e.k === "p" ? "b" : "r", bd = scale * (diffOf(bank, e.i) - 2), G = out.g[bank];
    var T = out[bank][e.s] || (out[bank][e.s] = { m: G.m, v: Math.min(G.v + .6, 2.5), n: 0 });
    var p = sigm(T.m - bd);
    out.ll += y * Math.log(Math.max(p, 1e-6)) + (1 - y) * Math.log(Math.max(1 - p, 1e-6));
    abUpd(T, y, bd); abUpd(G, y, bd); T.n++; G.n++; out.n++;
  });
  return out;
}
/* the gap between "easy", "medium" and "hard" is learned from the user's own answers once there are enough */
var ABIL_C = null, ABIL_KEY = "";
function learnAbility() {
  var L = LS(), since = L.rs.abil || 0, key = ST.log.length + ":" + since + ":" + (ST.log.length ? ST.log[ST.log.length - 1].t : 0);
  if (ABIL_C && ABIL_KEY === key) return ABIL_C;
  var best = abilityPass(1, since);
  if (best.n >= 60) [.5, .75, 1.25, 1.5].forEach(function (s) { var o = abilityPass(s, since); if (o.ll > best.ll) best = o; });
  ABIL_C = best; ABIL_KEY = key;
  return best;
}
function abOf(bank, cat) { var A = learnAbility(), T = A[bank][cat]; return T || { m: A.g[bank].m, v: Math.min(A.g[bank].v + .6, 2.5), n: 0 }; }
/* target difficulty level (1..3): where the user is right about 70% of the time */
function levelFor(bank, cat) {
  var A = learnAbility(), adj = LS().adj[cat] || 0;
  return clamp(2 + (abOf(bank, cat).m - LOGIT70) / A.scale + .8 * adj, 1, 3);
}
function pAt(bank, cat, d, z) { var A = learnAbility(), T = abOf(bank, cat); return sigm(T.m + (z || 0) * Math.sqrt(T.v) - A.scale * (d - 2)); }
function topicN(cat) { var A = learnAbility(); return (A.b[cat] ? A.b[cat].n : 0) + (A.r[cat] ? A.r[cat].n : 0); }
function precName(v) { var s = Math.sqrt(v); return s < .4 ? "הערכה מדויקת" : s < .65 ? "הערכה סבירה" : "הערכה ראשונית"; }

/* ---------- topic weights: interest (never below 1) and exploration of what is still uncertain ---------- */
function learnSrc(cat) { if (!CATS[cat]) return; var L = LS(); L.src[cat] = (L.src[cat] || 0) + 1; save(); }
function learnDwell(cat, t0) {
  if (!CATS[cat] || !t0) return;
  var s = (Date.now() - t0) / 1000;
  if (s >= 7 && s <= 120) { var L = LS(); L.dw[cat] = (L.dw[cat] || 0) + 1; }
}
function interestScores() {
  var L = LS(), s = {}, tot = 0, mx = 0;
  Object.keys(CATS).forEach(function (c) { var v = 2 * (L.src[c] || 0) + (L.dw[c] || 0); s[c] = v; tot += v; if (v > mx) mx = v; });
  return { s: s, tot: tot, mx: mx, active: tot >= 6 && mx > 0 };
}
function exploreW(cat) { var v = Math.max(abOf("b", cat).v, abOf("r", cat).v); return 1 + .4 * clamp((Math.sqrt(v) - .35) / .6, 0, 1); }
function topicW(cat) {
  var w = exploreW(cat);
  if (!LS().on.int) return w;
  var I = interestScores(); if (!I.active) return w;
  return w * (1 + .6 * (I.s[cat] || 0) / I.mx);
}

/* ---------- calibration bias per confidence level (drives the daily focus) ---------- */
function recentCal() {
  var since = LS().rs.focus || 0;
  return calLog().filter(function (e) { return (e.t || 0) > since && (e.k === "r" || (e.k === "p" && e.s !== "think")); }).slice(-400);
}
function learnBias() {
  var L = LS(), rec = recentCal(), lv = {};
  [.5, .8, .9].forEach(function (c) {
    var R = rec.filter(function (e) { return e.k === "r" && Math.abs((e.c || .9) - c) < .01; }), k = R.filter(function (e) { return e.ok; }).length, n = R.length;
    var wi = wilson(k, n), st = n < 8 ? "few" : c < wi[0] ? "wide" : c > wi[1] ? "narrow" : "ok";
    lv[c] = { n: n, k: k, rate: n ? k / n : null, st: st, gap: n ? Math.abs(k / n - c) : 0 };
  });
  function grp(f) {
    var P = rec.filter(function (e) { return e.k === "p" && f(e.p); }), n = P.length, k = P.filter(function (e) { return e.ok; }).length, mp = n ? mean(P.map(function (e) { return e.p; })) : null;
    var wi = wilson(k, n), st = n < 8 ? "few" : mp > wi[1] ? "over" : mp < wi[0] ? "under" : "ok";
    return { n: n, k: k, acc: n ? k / n : null, mp: mp, st: st, gap: n ? Math.abs(k / n - mp) : 0 };
  }
  var hi = grp(function (p) { return p >= .85; }), lo = grp(function (p) { return p <= .65; }), cands = [];
  [.9, .8, .5].forEach(function (c) { if (lv[c].st === "narrow" || lv[c].st === "wide") cands.push({ f: "r" + Math.round(c * 100), gap: lv[c].gap, c: c }); });
  if (hi.st === "over" || hi.st === "under") cands.push({ f: "bhi", gap: hi.gap });
  if (lo.st === "under" || lo.st === "over") cands.push({ f: "blo", gap: lo.gap });
  cands.sort(function (a, b) { return b.gap - a.gap; });
  return { lv: lv, hi: hi, lo: lo, focus: L.on.focus && cands.length ? cands[0] : null, cands: cands };
}
function focusText(B) {
  var f = B.focus; if (!f) return "";
  if (f.c) {
    var x = B.lv[f.c], cp = Math.round(f.c * 100);
    return "טווחים של <bdi>" + cp + "%</bdi>: פגעתם ב-<bdi>" + pct(x.rate) + "</bdi> מתוך " + x.n + ", והיעד <bdi>" + cp + "%</bdi>. " + (x.st === "narrow" ? "הטווחים צרים מדי." : "הטווחים רחבים מדי.");
  }
  var g = f.f === "bhi" ? B.hi : B.lo, which = f.f === "bhi" ? "בביטחון של 90% ומעלה" : "בביטחון של 50% עד 60%";
  return "טענות " + which + ": צדקתם ב-<bdi>" + pct(g.acc) + "</bdi> מתוך " + g.n + ", בביטחון ממוצע של <bdi>" + pct(g.mp) + "</bdi>. " + (g.st === "over" ? "יש כאן ביטחון יתר." : "יש כאן ביטחון חסר.");
}

/* ---------- daily session length from how sessions actually end ---------- */
function learnRunStart() {
  if (!RUN) return; var L = LS();
  RUN.lr = { t: Date.now(), k: RUN.kind, n: RUN.steps.length, i: 0, f: 0 };
  L.runs.push(RUN.lr); if (L.runs.length > 40) L.runs.splice(0, L.runs.length - 40);
}
function learnRunStep() { if (RUN && RUN.lr) RUN.lr.i = Math.min(RUN.i, RUN.lr.n); }
function learnRunEnd() { if (RUN && RUN.lr) { RUN.lr.f = 1; RUN.lr.i = RUN.lr.n; RUN.lr.e = Date.now(); } }
function learnLenInfo() {
  var L = LS(), since = L.rs.len || 0, runs = L.runs.filter(function (r) { return r.t > since; });
  var daily = runs.filter(function (r) { return r.k === "daily"; }).slice(-5);
  var info = { auto: "normal", why: "", n: daily.length };
  if (daily.length < 3) info.why = "עוד מעט נתונים: צריך לפחות 3 אימונים יומיים.";
  else {
    var quit = daily.filter(function (r) { return !r.f && r.i / r.n < .7; }).length, fin = daily.filter(function (r) { return r.f; });
    var more = fin.filter(function (r) { return runs.some(function (x) { return x.t > (r.e || r.t) && x.t - (r.e || r.t) < 30 * 60000 && x.k !== "srs" && x.k !== "bench" && x.k !== "life"; }); }).length;
    if (quit >= 2) { info.auto = "short"; info.why = "ב-" + quit + " מתוך " + daily.length + " האימונים היומיים האחרונים עצרתם לפני הסוף."; }
    else if (fin.length >= 3 && more >= 2) { info.auto = "long"; info.why = "אחרי " + more + " מהאימונים היומיים האחרונים המשכתם מיד לתרגול נוסף."; }
    else info.why = "את רוב האימונים היומיים האחרונים סיימתם עד הסוף.";
  }
  info.eff = L.len === "auto" ? info.auto : L.len;
  return info;
}
var LEN_TXT = { short: "קצר", normal: "רגיל", long: "ארוך" }, LEN_MIN = { short: 6, normal: 10, long: 14 };
function dailyPlan() {
  var B = learnBias(), len = learnLenInfo().eff, nK = len === "short" ? 3 : len === "long" ? 6 : 4, f = B.focus, nr, nb, lv = [];
  if (f && f.c) { nr = nK - 1; nb = 1; } else if (f) { nb = nK - 1; nr = 1; } else { nr = Math.ceil(nK / 2); nb = nK - nr; }
  for (var i = 0; i < nr; i++) lv.push(f && f.c ? (i === nr - 1 && nr > 1 && f.c !== .9 ? .9 : f.c) : (i === 0 ? .9 : null));
  /* life: one more range or statement when the journal or the time estimates show a clear gap (life.js) */
  return { B: B, len: len, nr: nr, nb: nb, lv: lv, think: len === "short" ? 1 : len === "long" ? 3 : 2, srs: len === "short" ? 2 : len === "long" ? 6 : 4, min: LEN_MIN[len], life: lifeFocus() };
}

/* ---------- help at the moment of decision, and how it fades ---------- */
function recentKnow(kind) { var since = LS().rs.focus || 0; return calLog().filter(function (e) { return (e.t || 0) > since && e.k === kind && CATS[e.s]; }).slice(-400); }
function mirrorStats() {
  var P = recentKnow("p"), m = {};
  CONF2.forEach(function (c) {
    var E = P.filter(function (e) { return Math.abs(e.p - c[0]) < .001; }), n = E.length, k = E.filter(function (e) { return e.ok; }).length, wi = wilson(k, n);
    m[c[0]] = { n: n, acc: n ? k / n : 0, st: n < 5 ? "few" : c[0] > wi[1] ? "over" : c[0] < wi[0] ? "under" : n >= 20 ? "done" : "ok" };
  });
  return m;
}
/* for one true/false question: which levels show their hit rate, and whether this question is an unaided check.
   In auto mode a level stops showing once it is calibrated with 20+ answers, and every 4th question has no help at all,
   so the app can see whether calibration holds without it. */
function binAid() {
  var L = LS(); if (L.mir === "off") return { m: null, a: null };
  var S = mirrorStats(), m = {}, any = false;
  CONF2.forEach(function (c) { var x = S[c[0]]; if (x.n >= 5 && (L.mir === "always" || x.st !== "done")) { m[c[0]] = x; any = true; } });
  if (!any) return { m: null, a: null };
  L.probe = (L.probe || 0) + 1;
  if (L.probe % 4 === 0) return { m: null, a: 0 };
  return { m: m, a: 1 };
}
/* range coach: how much wider the user's ranges would have had to be to hit the target */
function rangeCoach(c) {
  var R = recentKnow("r").filter(function (e) { return Math.abs((e.c || .9) - c) < .01 && e.w > .005; });
  var n = R.length; if (n < 10) return null;
  var hits = R.filter(function (e) { return e.ok; }).length, rate = hits / n, wi = wilson(hits, n);
  var o = { n: n, rate: rate, st: c > wi[1] ? "narrow" : c < wi[0] ? "wide" : "ok", f: null };
  if (o.st === "narrow") {
    var need = Math.ceil(c * n) - hits, fs = R.filter(function (e) { return !e.ok; }).map(function (e) { return 1 + 2 * (e.d || 0) / e.w; }).sort(function (a, b) { return a - b; });
    o.f = need <= 0 ? 1 : need <= fs.length ? fs[need - 1] : Infinity;
  }
  return o;
}
function coachText(c) {
  if (!LS().on.coach) return "";
  var o = rangeCoach(c); if (!o || o.st === "ok") return "";
  var cp = Math.round(c * 100), base = "הטווחים שלכם של <bdi>" + cp + "%</bdi> פגעו ב-<bdi>" + pct(o.rate) + "</bdi> מתוך " + o.n + ". ";
  if (o.st === "wide") return base + "הם רחבים יותר מהנדרש, ואפשר לצמצם מעט.";
  var f = o.f === Infinity || o.f > 3 ? "יותר מפי 3" : "בערך פי <bdi>" + (Math.round(o.f * 10) / 10).toFixed(1) + "</bdi>";
  return base + "לפי התשובות שלכם, טווח רחב " + f + " היה מביא אתכם ל-<bdi>" + cp + "%</bdi>.";
}
function topicCal(cat) {
  var since = LS().rs.focus || 0, P = calLog().filter(function (e) { return (e.t || 0) > since && e.k === "p" && e.s === cat; }).slice(-200);
  var n = P.length, k = P.filter(function (e) { return e.ok; }).length, mp = n ? mean(P.map(function (e) { return e.p; })) : 0, wi = wilson(k, n);
  return { n: n, acc: n ? k / n : 0, mp: mp, st: n < 10 ? "few" : mp > wi[1] ? "over" : mp < wi[0] ? "under" : "ok", gap: n ? Math.round((mp - k / n) * 100) : 0 };
}
function topicNote(cat) {
  if (!LS().on.coach) return "";
  var t = topicCal(cat); if (t.st !== "over" && t.st !== "under") return "";
  return t.st === "over" ? "בנושא הזה הביטחון שלכם גבוה בכ-" + Math.abs(t.gap) + " נקודות מהדיוק." : "בנושא הזה אתם צודקים יותר ממה שאתם חושבים, בכ-" + Math.abs(t.gap) + " נקודות.";
}
function topicNoteR(cat) {
  if (!LS().on.coach) return "";
  var since = LS().rs.focus || 0, R = calLog().filter(function (e) { return (e.t || 0) > since && e.k === "r" && e.s === cat && (e.c || .9) === .9; }).slice(-100);
  if (R.length < 8) return "";
  var k = R.filter(function (e) { return e.ok; }).length, wi = wilson(k, R.length);
  return .9 > wi[1] ? "בנושא הזה הטווחים של <bdi>90%</bdi> שלכם פגעו רק ב-<bdi>" + pct(k / R.length) + "</bdi> מתוך " + R.length + "." : "";
}
/* overconfidence (points) on a set of true/false answers */
function ocOf(P) { var n = P.length; if (!n) return null; var acc = P.filter(function (e) { return e.ok; }).length / n, mp = mean(P.map(function (e) { return e.p; })); return { n: n, oc: (mp - acc) * 100, acc: acc, mp: mp }; }

/* ---------- is it working: calibration early versus recent ---------- */
function twoProp(k1, n1, k2, n2) { var p = (k1 + k2) / (n1 + n2), se = Math.sqrt(p * (1 - p) * (1 / n1 + 1 / n2)); return se ? (k2 / n2 - k1 / n1) / se : 0; }
function trendInfo() {
  var P = calLog().filter(function (e) { return e.k === "p" && CATS[e.s]; }), out = {};
  if (P.length >= 100) {
    var a = ocOf(P.slice(0, 50)), b = ocOf(P.slice(-50)), se = 100 * Math.sqrt((a.acc * (1 - a.acc) + b.acc * (1 - b.acc)) / 50);
    out.b = { a: a, b: b, better: Math.abs(b.oc) < Math.abs(a.oc) - 1.65 * se, worse: Math.abs(b.oc) > Math.abs(a.oc) + 1.65 * se };
  } else out.b = { need: 100 - P.length };
  var R = calLog().filter(function (e) { return e.k === "r" && CATS[e.s] && (e.c || .9) === .9; });
  if (R.length >= 60) {
    var h1 = R.slice(0, 30).filter(function (e) { return e.ok; }).length, h2 = R.slice(-30).filter(function (e) { return e.ok; }).length, z = twoProp(h1, 30, h2, 30);
    var d1 = Math.abs(h1 / 30 - .9), d2 = Math.abs(h2 / 30 - .9);
    out.r = { r1: h1 / 30, r2: h2 / 30, better: d2 < d1 && Math.abs(z) > 1.65, worse: d2 > d1 && Math.abs(z) > 1.65 };
  } else out.r = { need: 60 - R.length };
  var A1 = P.filter(function (e) { return e.a === 1; }).slice(-100), A0 = P.filter(function (e) { return e.a === 0; }).slice(-100);
  out.aid = A1.length >= 15 && A0.length >= 15 ? { w: ocOf(A1), wo: ocOf(A0) } : { n1: A1.length, n0: A0.length };
  return out;
}
/* answer speed: are fast answers less accurate? */
function speedInfo() {
  var P = calLog().filter(function (e) { return e.k === "p" && CATS[e.s] && e.ms > 0; }).slice(-300);
  if (P.length < 45) return { need: 45 - P.length };
  var s = P.slice().sort(function (a, b) { return a.ms - b.ms; }), t = Math.floor(s.length / 3), F = s.slice(0, t), S = s.slice(-t);
  var kf = F.filter(function (e) { return e.ok; }).length, ks = S.filter(function (e) { return e.ok; }).length;
  return { n: P.length, fast: kf / t, slow: ks / t, cut: F[F.length - 1].ms / 1000, z: twoProp(kf, t, ks, t) };
}

/* ---------- thinking types: weaker types appear more often ---------- */
var TT_NAMES = { prob: "הסתברות", bias: "הטיות", cause: "סיבה ומקרה", trap: "לעצור או לא?" };
function thinkStats() {
  var o = {};
  Object.keys(TT_NAMES).forEach(function (t) { o[t] = { n: 0, k: 0 }; });
  ST.log.forEach(function (e) { var t = e.k === "t" ? e.s : e.k === "p" && e.s === "think" ? e.tt : null; if (t && o[t]) { o[t].n++; if (e.ok) o[t].k++; } });
  return o;
}
function pickThinkType(types) {
  if (!LS().on.think) return pick(types);
  var S = thinkStats();
  if (types.some(function (t) { return S[t].n < 5; })) return pick(types);
  var w = types.map(function (t) { return 1.2 - S[t].k / S[t].n; }), tot = sum(w), r = Math.random() * tot, acc = 0;
  for (var i = 0; i < types.length; i++) { acc += w[i]; if (r <= acc) return types[i]; }
  return types[types.length - 1];
}

/* the level to aim at for one thinking type. A fixed difficulty setting wins; otherwise the last 12 answers of that type
   decide: 45% right or less means level 1, 70% means 2, 95% or more means 3. Fewer than 4 answers: level 2. */
function thinkLevel(t) {
  var mode = ST.set.diff || "auto";
  if (mode === "easy") return 1; if (mode === "hard") return 3; if (mode === "mix") return 1 + Math.floor(Math.random() * 3);
  var n = 0, k = 0;
  for (var i = ST.log.length - 1; i >= 0 && n < 12; i--) {
    var e = ST.log[i], tt = e.k === "t" ? e.s : e.k === "p" && e.s === "think" ? e.tt : null;
    if (tt === t) { n++; if (e.ok) k++; }
  }
  return n < 4 ? 2 : clamp(1 + (k / n - .45) / .25, 1, 3);
}

/* ---------- spaced repetition: FSRS-5 memory model, calibrated to the user ----------
   Default FSRS-5 parameters (open-spaced-repetition). Each card keeps stability S (days), difficulty D (1-10)
   and the day of the last review. A personal factor k scales stability so that predicted recall matches actual recall. */
var FW = [0.40255, 1.18385, 3.173, 15.69105, 7.1949, 0.5345, 1.4604, 0.0046, 1.54575, 0.1192, 1.01925, 1.9395, 0.11, 0.29605, 2.2698, 0.2315, 2.9898, 0.51655, 0.6621];
var FDECAY = -0.5, FFACT = Math.pow(.9, 1 / FDECAY) - 1;
function fR(t, S) { return Math.pow(1 + FFACT * t / S, FDECAY); }
function fI(S, r) { return S / FFACT * (Math.pow(r, 1 / FDECAY) - 1); }
function fD0(G) { return clamp(FW[4] - Math.exp(FW[5] * (G - 1)) + 1, 1, 10); }
function fNextD(D, G) { var ld = (10 - D) * (-FW[6] * (G - 3)) / 9; return clamp(FW[7] * fD0(4) + (1 - FW[7]) * (D + ld), 1, 10); }
function fSRecall(D, S, R, G) { return S * (1 + Math.exp(FW[8]) * (11 - D) * Math.pow(S, -FW[9]) * (Math.exp((1 - R) * FW[10]) - 1) * (G === 2 ? FW[15] : 1) * (G === 4 ? FW[16] : 1)); }
function fSForget(D, S, R) { return Math.min(FW[11] * Math.pow(D, -FW[12]) * (Math.pow(S + 1, FW[13]) - 1) * Math.exp((1 - R) * FW[14]), S / Math.exp(FW[17] * FW[18])); }
/* review one card. g: 0 forgot, 1 partly, 2 remembered (mapped to FSRS Again / Hard / Good) */
function fsrsReview(c, g) {
  var M = LS().mem, k = M.k || 1, r = M.ret || .9, today = dayNum(), G = g === 2 ? 3 : g === 1 ? 2 : 1, pred = null;
  if (c.S == null && c.n > 1) {                 /* card from the older ladder scheduler: take its current interval as stability */
    var iv = IVL[Math.max(0, (c.s || 1) - 1)]; c.S = iv; c.D = clamp(5 + (c.l || 0), 1, 10); c.lr = (c.d || today) - iv;
  }
  var ok = G > 1 ? 1 : 0;
  if (c.S == null) { c.S = FW[G - 1]; c.D = fD0(G); }
  else {
    var t = Math.max(0, today - (c.lr == null ? today : c.lr)), R = fR(t, c.S * k); pred = R;
    if (!M.h) M.h = [];
    M.h.push([t, +c.S.toFixed(3), ok]); if (M.h.length > 300) M.h.splice(0, M.h.length - 300);
    c.S = G === 1 ? fSForget(c.D, c.S, R) : fSRecall(c.D, c.S, R, G);
    c.D = fNextD(c.D, G);
  }
  if (pred != null) { M.n++; M.pred += pred; M.obs += ok; M.k = k = fitK(M.h); }
  c.S = clamp(c.S, .1, 36500); c.lr = today;
  c.d = today + Math.max(1, Math.min(3650, Math.round(fI(c.S * k, r))));
}
/* personal stability factor: maximum likelihood over past reviews, with a prior that keeps it near 1 until evidence builds up */
function fitK(H) {
  if (!H || H.length < 10) return 1;
  var best = 1, bl = -Infinity;
  for (var i = -20; i <= 20; i++) {
    var k = Math.exp(i * Math.LN2 / 20), ll = -Math.pow(Math.log(k), 2) / (2 * .25 * .25);
    for (var j = 0; j < H.length; j++) { var R = clamp(fR(H[j][0], H[j][1] * k), 1e-4, 1 - 1e-4); ll += H[j][2] ? Math.log(R) : Math.log(1 - R); }
    if (ll > bl) { bl = ll; best = k; }
  }
  return best;
}

/* ---------- the page ---------- */
function lvName(L) { return L < 1.67 ? "קלות" : L < 2.34 ? "בינוניות" : "קשות"; }
function tgl(key, label, on) { return '<button class="toggle" type="button" role="switch" aria-checked="' + (!!on) + '" data-a="lrn" data-v="tg:' + key + '"><span><b style="display:block;font-weight:600">' + label + '</b></span><span class="sw"></span></button>'; }
function segL(name, opts, cur, cls) { return '<div class="seg' + (cls ? " " + cls : "") + '" role="radiogroup" aria-label="' + name + '">' + opts.map(function (x) { return '<button type="button" role="radio" data-a="lrn" data-v="' + x[0] + '" aria-checked="' + (cur === x[0].split(":").pop()) + '"><span>' + x[1] + "</span></button>"; }).join("") + "</div>"; }
function learnHTML() {
  var L = LS(), A = learnAbility(), auto = (ST.set.diff || "auto") === "auto", h = "";
  h += '<p class="page-p" style="margin-top:0">האפליקציה לומדת מהתשובות שלכם, ולא מהנחות מראש. כאן רואים כל מה שהיא הסיקה, ואפשר לתקן או לאפס כל חלק. איפוס לא מוחק את ההיסטוריה, את הניקוד או את ההישגים.</p>';
  if (A.n < 20) h += '<div class="insight">עוד מעט מאוד נתונים: ' + (A.n === 1 ? "תשובה אחת" : A.n + " תשובות") + ' בשאלות ידע. אחרי כ-20 התשובות הראשונות ההתאמה מתחילה להיות מדויקת, ועד אז השאלות מגיעות בעיקר ברמה בינונית.</div>';

  /* is it working */
  var TI = trendInfo();
  h += '<div class="card lrn"><h3>האם זה עובד?</h3><p class="cap">השוואה בין התשובות הראשונות שלכם לאחרונות. ״השתפר״ מופיע רק כשההבדל גדול מספיק כדי לא להיות מקרי.</p><div class="kv lkv">';
  h += "<div><span>ביטחון יתר בטענות</span><b>" + (TI.b.need ? (TI.b.need === 1 ? "עוד תשובה אחת" : "עוד " + TI.b.need + " תשובות") : "<bdi dir='ltr'>" + signed(TI.b.a.oc) + "</bdi> ← <bdi dir='ltr'>" + signed(TI.b.b.oc) + "</bdi> נק׳, " + (TI.b.better ? "השתפר" : TI.b.worse ? "החמיר" : "בלי שינוי ברור")) + "</b></div>";
  h += "<div><span>פגיעה בטווחים של <bdi>90%</bdi></span><b>" + (TI.r.need ? (TI.r.need === 1 ? "עוד טווח אחד" : "עוד " + TI.r.need + " טווחים") : "<bdi>" + pct(TI.r.r1) + "</bdi> ← <bdi>" + pct(TI.r.r2) + "</bdi>, " + (TI.r.better ? "השתפר" : TI.r.worse ? "החמיר" : "בלי שינוי ברור")) + "</b></div>";
  h += "<div><span>עם עזרה מול בלי עזרה</span><b>" + (TI.aid.w ? "<bdi dir='ltr'>" + signed(TI.aid.w.oc) + "</bdi> מול <bdi dir='ltr'>" + signed(TI.aid.wo.oc) + "</bdi> נק׳" : "צריך 15 תשובות מכל סוג (" + (TI.aid.n1 || 0) + " ו-" + (TI.aid.n0 || 0) + ")") + "</b></div></div>";
  if (TI.aid.w) h += '<div class="insight">' + (Math.abs(TI.aid.wo.oc) <= Math.abs(TI.aid.w.oc) + 5 ? "הכיול שלכם מחזיק גם בלי העזרה. זה הסימן שהמיומנות נלמדה, ולא רק נשענת על המספרים." : "בלי העזרה הכיול שלכם חלש יותר. כדאי להמשיך לתרגל, והעזרה תיחלש מעצמה כשכל רמה תהיה מכוילת.") + "</div>";
  h += "</div>";

  /* topics */
  h += '<div class="card lrn"><h3>רמת השאלות בכל נושא</h3><p class="cap">בכל נושא, האפליקציה מעריכה את הרמה שלכם ובוחרת שאלות שתצדקו בהן בערך ב-70% מהמקרים. ליד כל הערכה מופיע טווח, כי גם לאפליקציה יש אי־ודאות: הטווח מצטמצם ככל שעונים יותר. נושא עם הערכה ראשונית מקבל בינתיים קצת יותר שאלות, כדי ללמוד אותו מהר.</p>';
  if (!auto) h += '<div class="insight">בלשונית ״כיול״ בחרתם רמת קושי קבועה (' + ({ mix: "מעורב", easy: "קל", hard: "קשה" }[ST.set.diff] || "") + '), ולכן ההתאמה לפי נושא כבויה עכשיו. כדי להפעיל אותה, בחרו שם ״מותאם אישית״.</div>';
  h += '<div class="lrows">' + Object.keys(CATS).map(function (c) {
    var Tb = A.b[c], Tr = A.r[c], n = (Tb ? Tb.n : 0) + (Tr ? Tr.n : 0), adj = L.adj[c] || 0, B = abOf("b", c);
    var lb = levelFor("b", c), lr = levelFor("r", c), lvAvg = n ? ((Tb ? Tb.n : 0) * lb + (Tr ? Tr.n : 0) * lr) / n : (lb + lr) / 2;
    var tc = topicCal(c), calTxt = tc.st === "over" ? " ביטחון יתר של כ-" + Math.abs(tc.gap) + " נקודות." : tc.st === "under" ? " ביטחון חסר של כ-" + Math.abs(tc.gap) + " נקודות." : tc.st === "ok" ? " הכיול בנושא הזה טוב." : "";
    var sub = n ? (n === 1 ? "תשובה אחת" : n + " תשובות") + ". שאלות " + lvName(lvAvg) + "." + (Tb && Tb.n >= 3 ? " סיכוי משוער לצדוק בטענה בינונית: <bdi>" + pct(pAt("b", c, 2)) + "</bdi> (בין <bdi>" + pct(pAt("b", c, 2, -1.645)) + "</bdi> ל-<bdi>" + pct(pAt("b", c, 2, 1.645)) + "</bdi>), " + precName(B.v) + "." : "") + calTxt
      : "עוד אין תשובות בנושא הזה. השאלות יגיעו ברמה בינונית, ובהתחלה מעט יותר מהן.";
    return '<div class="lrow"><div class="lt"><b>' + esc(CATS[c]) + '</b><span>' + sub + '</span></div><div class="seg sm" role="radiogroup" aria-label="תיקון לנושא ' + esc(CATS[c]) + '">' +
      [[-1, "קל יותר"], [0, "לפי התשובות"], [1, "קשה יותר"]].map(function (x) { return '<button type="button" role="radio" data-a="lrn" data-v="adj:' + c + ":" + x[0] + '" aria-checked="' + (adj === x[0]) + '"><span>' + x[1] + "</span></button>"; }).join("") + "</div></div>";
  }).join("") + "</div>";
  /* the user's own difficulty scale */
  var sc = A.scale, ref = A.g.b, pe = sigm(ref.m + sc), pm = sigm(ref.m), ph = sigm(ref.m - sc);
  h += '<div class="insight"><b>איך הקושי עובד אצלכם:</b> ' + (A.n < 60 ? "אחרי 60 תשובות האפליקציה תלמד גם כמה ״קל״ ו״קשה״ שונים זה מזה אצלכם. בינתיים היא משתמשת בהפרש הרגיל." :
    "בטענות, הסיכוי המשוער שלכם הוא <bdi>" + pct(pe) + "</bdi> בשאלה קלה, <bdi>" + pct(pm) + "</bdi> בבינונית ו-<bdi>" + pct(ph) + "</bdi> בקשה. " + (sc < .9 ? "אצלכם ההבדל בין הרמות קטן מהרגיל, כלומר הקושי של שאלה פחות צפוי מראש." : sc > 1.1 ? "אצלכם ההבדל בין הרמות גדול מהרגיל." : "זה קרוב להפרש הרגיל.")) + "</div>";
  h += '<button class="btn ghost wide" type="button" data-a="lrn" data-v="rs:abil">להתחיל ללמוד את הרמות מחדש</button></div>';

  /* daily focus */
  var B = learnBias(), stT = { few: "עוד מעט נתונים", ok: "מכויל", narrow: "צר מדי", wide: "רחב מדי", over: "ביטחון יתר", under: "ביטחון חסר" };
  h += '<div class="card lrn"><h3>הדגש באימון היומי</h3><p class="cap">האימון היומי נותן יותר תרגול במקום שבו הפער בין הביטחון לתוצאות הכי גדול, ורק כשיש מספיק תשובות כדי לדעת שהפער אמיתי.</p><div class="kv lkv">';
  [.9, .8, .5].forEach(function (c) { var x = B.lv[c], cp = Math.round(c * 100); h += "<div><span>טווחים של <bdi>" + cp + "%</bdi></span><b>" + (x.n ? "<bdi>" + pct(x.rate) + "</bdi> מתוך " + x.n + ", " : "") + stT[x.st] + "</b></div>"; });
  h += "<div><span>טענות בביטחון 90% ומעלה</span><b>" + (B.hi.n ? "צדקתם ב-<bdi>" + pct(B.hi.acc) + "</bdi> מתוך " + B.hi.n + ", " : "") + stT[B.hi.st] + "</b></div>";
  h += "<div><span>טענות בביטחון 50% עד 60%</span><b>" + (B.lo.n ? "צדקתם ב-<bdi>" + pct(B.lo.acc) + "</bdi> מתוך " + B.lo.n + ", " : "") + stT[B.lo.st] + "</b></div></div>";
  h += '<div class="insight">' + (!L.on.focus ? "הדגש כבוי: האימון היומי מחלק שווה בשווה בין טווחים לטענות." : B.focus ? "<b>הדגש עכשיו:</b> " + focusText(B) : "עכשיו אין פער ברור, ולכן האימון היומי מחלק שווה בשווה בין טווחים לטענות.") + "</div>";
  h += tgl("focus", "להתאים את האימון היומי לכיול שלי", L.on.focus) + '<button class="btn ghost wide" type="button" data-a="lrn" data-v="rs:focus">לחשב את הדגש מחדש מעכשיו</button></div>';

  /* results from life (life.js) */
  var LC = lifeCal(), LF = lifeFocus(), stL = { few: "עוד מעט נתונים", ok: "מכויל", over: "ביטחון יתר", under: "ביטחון חסר", narrow: "צרים מדי", wide: "רחבים מדי" };
  var jrow = function (lab, s) { return "<div><span>" + lab + "</span><b>" + (s.n ? "ביטחון <bdi>" + pct(s.mp) + "</bdi>, התממש <bdi>" + pct(s.acc) + "</bdi> (" + s.n + "), " + stL[s.st] : "עוד אין תחזיות שהוכרעו") + "</b></div>"; };
  h += '<div class="card lrn" data-lifelrn><h3>מהחיים: יומן התחזיות והערכות הזמן</h3><p class="cap">תוצאות מהחיים משנות את האימון היומי. כשיש פער ברור ביומן התחזיות, בכלל או בתחום אחד, או בהערכות הזמן למשימות, האימון מוסיף שאלה שמתרגלת בדיוק את זה: טווח של 90% כשיש ביטחון יתר, טענה כשיש ביטחון חסר, וטווח של 80% כשהערכות הזמן מפספסות. ״ברור״ פירושו שהפער גדול מאי־הוודאות, ורק אחרי ' + LIFE_J + " תחזיות או " + LIFE_T + ' משימות לפחות.</p><div class="kv lkv">';
  h += jrow("יומן התחזיות, בכל התחומים", LC.j) + DOMS.filter(function (d) { return LC.dom[d[0]].n; }).map(function (d) { return jrow("בתחום ״" + d[1] + "״", LC.dom[d[0]]); }).join("");
  h += "<div><span>הערכות זמן למשימות</span><b>" + (LC.t.n ? "<bdi>" + pct(LC.t.rate) + "</bdi> בתוך הטווח (" + LC.t.n + "), היעד <bdi>80%</bdi>, " + stL[LC.t.st] : "עוד אין משימות שהסתיימו") + "</b></div></div>";
  h += '<div class="insight">' + (!L.on.life ? "כבוי: תוצאות מהחיים לא משנות את האימון היומי." : LF ? "<b>עכשיו:</b> " + LF.text : "עכשיו אין פער ברור מהחיים, ולכן האימון היומי לא משתנה בגללם.") + "</div>";
  h += tgl("life", "להתאים את האימון היומי לתוצאות מהחיים", L.on.life) + '<button class="btn ghost wide" type="button" data-a="lrn" data-v="rs:life">לחשב מחדש מעכשיו</button></div>';

  /* help at decision time */
  var MS = mirrorStats(), c90 = rangeCoach(.9);
  h += '<div class="card lrn"><h3>עזרה בזמן הבחירה</h3><p class="cap">בטענות, מתחת לכל רמת ביטחון מופיע כמה צדקתם בה עד עכשיו. במצב אוטומטי העזרה נחלשת בהדרגה, כמו פיגום שמפרקים: רמה שכבר מכוילת, אחרי 20 תשובות לפחות, מפסיקה להציג את המספר. בנוסף, כל שאלה רביעית מגיעה בלי שום עזרה, כדי לבדוק שהכיול מחזיק גם לבד. בטווחים מופיע חישוב מהתשובות שלכם: פי כמה רחב היה צריך להיות הטווח כדי לפגוע ביעד.</p><div class="kv lkv">';
  h += CONF2.map(function (c) { var x = MS[c[0]], t = x.st === "few" ? (x.n ? "עוד מעט נתונים (" + x.n + ")" : "עוד אין תשובות") : "<bdi>" + pct(x.acc) + "</bdi> מתוך " + x.n + ", " + ({ over: "ביטחון יתר", under: "ביטחון חסר", ok: "בדרך", done: "מכויל, בלי עזרה" }[x.st]); return "<div><span>ביטחון <bdi>" + c[1] + "</bdi></span><b>" + t + "</b></div>"; }).join("") + "</div>";
  h += '<div class="insight">' + (c90 ? (coachText(.9) || "בטווחים של <bdi>90%</bdi>: פגעתם ב-<bdi>" + pct(c90.rate) + "</bdi> מתוך " + c90.n + ", וזה מכויל.") : "בטווחים: העצה מופיעה אחרי 10 טווחים לפחות באותה רמה.") + "</div>";
  h += segL("עזרה בטענות", [["mir:auto", "אוטומטי"], ["mir:always", "תמיד"], ["mir:off", "בלי"]], L.mir) + tgl("coach", "להראות עצה לטווחים והערות לפי נושא", L.on.coach) + "</div>";

  /* speed */
  var SP = speedInfo();
  h += '<div class="card lrn"><h3>מהירות התשובה</h3><p class="cap">האם תשובות מהירות מדויקות אצלכם כמו תשובות איטיות? משווים את השליש המהיר של התשובות לשליש האיטי.</p><div class="insight">' +
    (SP.need ? (SP.need === 1 ? "עוד תשובה אחת" : "עוד " + SP.need + " תשובות") + " בטענות כדי להשוות." : "בתשובות המהירות (עד <bdi>" + SP.cut.toFixed(0) + "</bdi> שניות) צדקתם ב-<bdi>" + pct(SP.fast) + "</bdi>, ובאיטיות ב-<bdi>" + pct(SP.slow) + "</bdi>. " +
      (SP.z > 1.96 ? "ההבדל ברור: כשאתם עונים מהר, אתם טועים יותר. כדאי לקחת עוד רגע לפני שבוחרים ביטחון גבוה." : SP.z < -1.96 ? "דווקא התשובות המהירות מדויקות יותר: כנראה שכשאתם יודעים, אתם יודעים מיד." : "אין הבדל ברור בין מהיר לאיטי.")) + "</div></div>";

  /* thinking */
  var TS = thinkStats();
  h += '<div class="card lrn"><h3>שאלות חשיבה</h3><p class="cap">באימון היומי, סוג החשיבה שבו אתם צודקים פחות מופיע יותר. כל סוג ממשיך להופיע. זה מתחיל אחרי 5 תשובות לפחות בכל סוג. רמת השאלות בכל סוג נקבעת לפי 12 התשובות האחרונות בו, וחידות מוכרות מאוד מופיעות פחות.</p><div class="kv lkv">' +
    Object.keys(TT_NAMES).map(function (t) { var lvT = auto ? lvName(thinkLevel(t)) : ({ mix: "מעורבות", easy: "קלות", hard: "קשות" }[ST.set.diff] || "בינוניות"); return "<div><span>" + TT_NAMES[t] + "</span><b>" + (TS[t].n ? "<bdi>" + pct(TS[t].k / TS[t].n) + "</bdi> מתוך " + TS[t].n + ", שאלות " + lvT : "עוד אין תשובות") + "</b></div>"; }).join("") + "</div>" + tgl("think", "לתת יותר תרגול בסוג שחלש אצלי", L.on.think) + "</div>";

  /* spaced repetition */
  var M = L.mem;
  h += '<div class="card lrn"><h3>חזרה מרווחת</h3><p class="cap">מודל הזיכרון הוא FSRS (גרסה 5), המודל שמשמש היום גם ב-Anki. לכל כרטיס יש ״יציבות״, כלומר כמה ימים הזיכרון מחזיק, ו״קושי״. הכרטיס חוזר כשהסיכוי לזכור אותו יורד ליעד שבחרתם. בנוסף, האפליקציה בודקת אם המודל צודק לגביכם, ומתקנת אותו: אם אתם זוכרים יותר ממה שהוא צפה, היציבות שלכם גדלה.</p>';
  h += '<div class="insight">' + (M.n < 10 ? "עוד מעט נתונים: " + (M.n === 1 ? "חזרה אחת" : M.n + " חזרות") + " על כרטיסים שכבר נלמדו. אחרי 10 חזרות תופיע כאן השוואה בין מה שהמודל צפה למה שקרה." :
    "המודל צפה שתזכרו בממוצע <bdi>" + pct(M.pred / M.n) + "</bdi>, וזכרתם <bdi>" + pct(M.obs / M.n) + "</bdi> (מתוך " + M.n + " חזרות). " + (Math.abs((M.k || 1) - 1) < .05 ? "התחזית מתאימה לכם, בלי תיקון." : "לכן היציבות שלכם מוכפלת פי <bdi>" + (M.k || 1).toFixed(2) + "</bdi>, והמרווחים " + (M.k > 1 ? "ארוכים" : "קצרים") + " יותר.")) + "</div>";
  h += '<p class="cap" style="margin-top:4px">יעד הזכירה: יעד גבוה יותר אומר יותר חזרות וזיכרון חזק יותר.</p>' + segL("יעד הזכירה", [["ret:0.85", "85%"], ["ret:0.9", "90%"], ["ret:0.95", "95%"]], String(M.ret || .9)) + "</div>";

  /* interests */
  var I = interestScores(), top = Object.keys(CATS).filter(function (c) { return I.s[c] > 0; }).sort(function (a, b) { return I.s[b] - I.s[a]; }).slice(0, 3);
  h += '<div class="card lrn"><h3>נושאים שמעניינים אתכם</h3><p class="cap">לפי מה שאתם עושים: פתיחת קישורים לוויקיפדיה, וקריאה של ההסברים אחרי התשובה. נושא שמעניין אתכם מקבל עד פי 1.6 יותר שאלות, וכל נושא אחר נשאר בתרגול, כדי שהגיוון יישמר.</p>';
  h += '<div class="insight">' + (!I.active ? "עוד מעט סימנים (" + I.tot + " מתוך 6 לפחות), ולכן כל הנושאים מקבלים משקל שווה." : "בולטים כרגע: " + top.map(function (c) { return "<b>" + esc(CATS[c]) + "</b>"; }).join(", ") + ".") + "</div>";
  h += tgl("int", "לתת משקל לנושאים שמעניינים אותי", L.on.int) + '<button class="btn ghost wide" type="button" data-a="lrn" data-v="rs:int">לאפס את סימני העניין</button></div>';

  /* length */
  var li = learnLenInfo();
  h += '<div class="card lrn"><h3>אורך האימון היומי</h3><p class="cap">לפי האופן שבו האימונים שלכם נגמרים בפועל: אם עוצרים באמצע, האימון מתקצר. אם ממשיכים אחריו לתרגול נוסף, הוא מתארך.</p>';
  h += '<div class="insight"><b>לפי הנתונים: ' + LEN_TXT[li.auto] + " (כ-" + LEN_MIN[li.auto] + " דקות).</b> " + li.why + "</div>";
  h += segL("אורך האימון היומי", [["len:auto", "אוטומטי"], ["len:short", "קצר"], ["len:normal", "רגיל"], ["len:long", "ארוך"]], L.len, "s4") + "</div>";

  h += '<div class="card lrn"><h3>איפוס הכול</h3><p class="cap">מאפס את כל מה שהאפליקציה למדה עליכם, ומחזיר את ההגדרות שבמסך הזה לברירת המחדל. התשובות, הגרפים, ה-XP, ההישגים וכרטיסי החזרה נשארים.</p><button class="btn soft wide" type="button" data-a="lrn" data-v="rs:all">איפוס מה שהאפליקציה למדה</button></div>';
  return h;
}
var LRN_ARM = null;
function learnAct(v, el) {
  var L = LS(), p = String(v).split(":"), now = Date.now();
  if (p[0] === "adj") L.adj[p[1]] = +p[2];
  else if (p[0] === "tg") L.on[p[1]] = L.on[p[1]] ? 0 : 1;
  else if (p[0] === "len") L.len = p[1];
  else if (p[0] === "mir") L.mir = p[1];
  else if (p[0] === "ret") L.mem.ret = +p[1];
  else if (p[0] === "rs") {
    if (p[1] === "all" && LRN_ARM !== "all") { LRN_ARM = "all"; if (el) el.textContent = "לחצו שוב כדי לאשר את האיפוס"; setTimeout(function () { LRN_ARM = null; }, 5000); return; }
    LRN_ARM = null;
    if (p[1] === "abil" || p[1] === "all") { L.rs.abil = now; L.adj = {}; }
    if (p[1] === "focus" || p[1] === "all") L.rs.focus = now;
    if (p[1] === "int" || p[1] === "all") { L.src = {}; L.dw = {}; }
    if (p[1] === "life" || p[1] === "all") L.rs.life = now;
    if (p[1] === "all") { L.rs.len = now; L.len = "auto"; L.on = {}; L.mir = "auto"; L.mem = { n: 0, pred: 0, obs: 0, k: 1, ret: .9 }; }
    ABIL_C = null;
  }
  haptic("tap"); save(); renderPage();
}
