/* ============ utilities ============ */
var $ = function (s, r) { return (r || document).querySelector(s); };
var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
function esc(s) { return String(s).replace(/[&<>"']/g, function (c) { return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]; }); }
function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function pick(a) { return a[Math.floor(Math.random() * a.length)]; }
function shuffle(a) { var b = a.slice(); for (var i = b.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = b[i]; b[i] = b[j]; b[j] = t; } return b; }
function sample(a, n) { return shuffle(a).slice(0, n); }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function pct(x) { return Math.round(x * 100) + "%"; }
function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }
function mean(a) { return a.length ? sum(a) / a.length : 0; }
function sleep(ms) { return new Promise(function (r) { setTimeout(r, ms); }); }
function plural(n, one, many) { return n === 1 ? one : n + " " + many; }
function dayNum(d) { var x = d || new Date(); return Math.floor((x.getTime() - x.getTimezoneOffset() * 60000) / 86400000); }
function dayKey(n) { var d = new Date(n * 86400000); return d.toISOString().slice(0, 10); }
var HEB_DAYS = ["א׳", "ב׳", "ג׳", "ד׳", "ה׳", "ו׳", "ש׳"];
var HEB_DAYS_L = ["יום ראשון", "יום שני", "יום שלישי", "יום רביעי", "יום חמישי", "יום שישי", "שבת"];
var HEB_MONTHS = ["בינואר", "בפברואר", "במרץ", "באפריל", "במאי", "ביוני", "ביולי", "באוגוסט", "בספטמבר", "באוקטובר", "בנובמבר", "בדצמבר"];

/* number formatting: plain digits, grouped thousands, Hebrew words for big magnitudes */
function group(n, dec) {
  var s = Math.abs(n).toFixed(dec || 0), p = s.split(".");
  p[0] = p[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (n < 0 ? "−" : "") + p.join(".");
}
function sig(v, d) { if (v === 0) return 0; var m = Math.pow(10, d - Math.ceil(Math.log10(Math.abs(v)))); return Math.round(v * m) / m; }
function trimz(s) { return s.indexOf(".") >= 0 ? s.replace(/0+$/, "").replace(/\.$/, "") : s; }
function fmtBig(v) {
  var a = Math.abs(v);
  if (a >= 1e12) return trimz((v / 1e12).toFixed(a >= 1e13 ? 0 : 1)) + " טריליון";
  if (a >= 1e9) return trimz((v / 1e9).toFixed(a >= 1e10 ? 0 : 1)) + " מיליארד";
  if (a >= 1e6) return trimz((v / 1e6).toFixed(a >= 1e7 ? 0 : 1)) + " מיליון";
  return null;
}
function fmtVal(v, scale, step) {
  if (scale === "y") return String(Math.round(v));
  var b = fmtBig(v); if (b) return b;
  if (scale === "log") {
    var s = sig(v, 2);
    if (Math.abs(s) >= 100) return group(s, 0);
    return trimz(String(s));
  }
  var dec = step ? Math.max(0, -Math.floor(Math.log10(step) + 1e-9)) : 0;
  return trimz(group(v, dec));
}
function fmtAns(v, scale) {
  if (scale === "y") return String(Math.round(v));
  var a = Math.abs(v), unit = a >= 1e12 ? [1e12, " טריליון"] : a >= 1e9 ? [1e9, " מיליארד"] : a >= 1e6 ? [1e6, " מיליון"] : null;
  if (unit) return trimz((v / unit[0]).toFixed(2)) + unit[1];
  var dec = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : 3;
  return trimz(group(v, dec));
}
function niceStep(raw) { var e = Math.pow(10, Math.floor(Math.log10(raw))), f = raw / e; return (f < 1.5 ? 1 : f < 3.5 ? 2 : f < 7.5 ? 5 : 10) * e; }

/* inverse standard normal (Acklam) for the interval-widening insight */
function invNorm(p) {
  var a = [-39.69683028665376, 220.9460984245205, -275.9285104469687, 138.357751867269, -30.66479806614716, 2.506628277459239],
    b = [-54.47609879822406, 161.5858368580409, -155.6989798598866, 66.80131188771972, -13.28068155288572],
    c = [-0.007784894002430293, -0.3223964580411365, -2.400758277161838, -2.549732539343734, 4.374664141464968, 2.938163982698783],
    d = [0.007784695709041462, 0.3224671290700398, 2.445134137142996, 3.754408661907416], q, r;
  if (p < 0.02425) { q = Math.sqrt(-2 * Math.log(p)); return (((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  if (p > 1 - 0.02425) { q = Math.sqrt(-2 * Math.log(1 - p)); return -(((((c[0] * q + c[1]) * q + c[2]) * q + c[3]) * q + c[4]) * q + c[5]) / ((((d[0] * q + d[1]) * q + d[2]) * q + d[3]) * q + 1); }
  q = p - 0.5; r = q * q; return (((((a[0] * r + a[1]) * r + a[2]) * r + a[3]) * r + a[4]) * r + a[5]) * q / (((((b[0] * r + b[1]) * r + b[2]) * r + b[3]) * r + b[4]) * r + 1);
}

/* ============ state ============ */
/* KEY in localStorage holds the working copy, with the last LS_CAP answers. The full history and a second copy are in
   IndexedDB (store.js). Every save gets a new save id (sid), so the two copies can be compared at boot. */
var KEY = "mg1", ST, LS_CAP = 5000;
/* LS_VALID: localStorage held a valid state at boot. BOOT_SID: the save id it held. LS_GOOD: the last save id written
   there. LS_FAILED: the latest write there failed. BOOT_REP: what ids.js changed at load. */
var LS_VALID = false, BOOT_SID = null, LS_GOOD = null, LS_FAILED = false, BOOT_REP = null, BOOT_LOGN = 0;
function fresh() {
  return { v: 1, created: Date.now(), log: [], seen: {}, mem: {}, think: {}, fermi: [], meta: [], srs: {}, pending: null, days: {}, lessons: {}, sessions: [], daily: {}, chal: { res: [], cur: null }, people: { list: [] }, bme: { open: {}, res: [], seen: {}, nm: {} },
    lists: { cur: null, res: [], ab: { n: 0, y: 0 } }, nums: { list: [] }, lifep: { last: -99, n: 0, made: 0 }, rpk: 0, bk: { q: 0, x: 0 }, rpf: [], wn: "new",
    reports: [], flags: { r: [], b: [] }, adapt: { b: 2 }, plans: [], learn: { src: {}, dw: {}, runs: [], adj: {}, on: { focus: 1, int: 1 }, len: "auto", rs: {} },
    ix: contentIx().packed, fixes: ixFixesAllDone(),
    set: { haptic: 1, cats: null, loci: null, pegsSeen: 0, theme: "dark", diff: "auto", pace: 1 } };
}
/* fill fields that older versions did not have. ix and fixes are left out on purpose: a state without them predates
   them, and ids.js reads that as "saved by v3.5 or earlier". rpf too: a state without it predates stage E, and ids.js
   fills it once from the Fermi questions met so far (rpBoot) */
/* display pace (WCAG 2.2.1, stage G): 1 normal, 1.5 and 2 slower, 0 no time limit. Every timed display in the memory
   drills is multiplied by paceF(). With no time limit, what you study (words, pegs, the memory palace) waits for "הבא",
   and the drills that measure a span run three times slower, since there the pace is part of what is measured.
   Perception and time sense keep their times: the short look is the question itself. */
function paceF() { var p = ST && ST.set ? ST.set.pace : 1; return p === 0 ? 3 : p === 1.5 || p === 2 ? p : 1; }
function paceFree() { return !!(ST && ST.set && ST.set.pace === 0); }
function paced(ms) { return Math.round(ms * paceF()); }
function paceNote() { return paceF() === 1 ? "" : '<p class="note" data-pacenote>בקצב תצוגה ' + (paceFree() ? "בלי הגבלת זמן (רצפים בקצב איטי פי 3)" : "איטי פי " + paceF()) + ". התוצאה נשמרת עם הקצב, וההשוואה לטווח הנפוץ פחות מדויקת.</p>"; }
function normState(S) {
  var f = fresh();
  for (var k in f) if (!(k in S) && k !== "ix" && k !== "fixes" && k !== "rpf" && k !== "wn") S[k] = f[k];
  if (!S.set || typeof S.set !== "object") S.set = {};
  for (var s in f.set) if (!(s in S.set)) S.set[s] = f.set[s];
  if (!Array.isArray(S.log)) S.log = [];
  return S;
}
function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
function lsKeys() { var o = []; try { for (var i = 0; i < localStorage.length; i++) o.push(localStorage.key(i)); } catch (e) { } return o; }
/* keep a damaged copy for inspection, at most the two newest */
function keepBad(raw) {
  try { localStorage.setItem(KEY + "-bad-" + Date.now(), raw); } catch (e) { }
  lsKeys().filter(function (k) { return k && k.indexOf(KEY + "-bad-") === 0; }).sort().slice(0, -2).forEach(function (k) { try { localStorage.removeItem(k); } catch (e) { } });
}
/* make room after a failed write: drop the copies this app keeps only for safety */
function lsFree() {
  var gone = 0;
  lsKeys().forEach(function (k) { if (k && (k.indexOf(KEY + "-bad-") === 0 || k === KEY + "-pre-remap")) { try { localStorage.removeItem(k); gone++; } catch (e) { } } });
  return gone > 0;
}
function lsWrite(k, v) {
  try { localStorage.setItem(k, v); return true; } catch (e) { }
  if (lsFree()) { try { localStorage.setItem(k, v); return true; } catch (e2) { } }
  return false;
}
function adoptState(S) {
  normState(S);
  var rep = ixPrepare(S);
  ST = S;
  return rep;
}
function load() {
  var raw = lsGet(KEY), S = null;
  try { S = JSON.parse(raw || "null"); } catch (e) { S = null; }
  LS_VALID = !!(S && typeof S === "object" && S.v === 1);
  if (!LS_VALID && raw) keepBad(raw);
  if (!LS_VALID) S = fresh();
  BOOT_SID = LS_GOOD = LS_VALID ? (S.sid || null) : null;
  BOOT_REP = adoptState(S);
  /* answers that had to move to other positions: keep the state as it was, once, in case something went wrong */
  if (raw && LS_VALID && (BOOT_REP.ix.moved || BOOT_REP.ix.lost)) lsWrite(KEY + "-pre-remap", raw);
  BOOT_LOGN = ST.log.length;
}
/* the localStorage copy: everything, with only the last LS_CAP answers */
function lsJSON(S) {
  if (S.log.length <= LS_CAP) return JSON.stringify(S);
  var o = {}; for (var k in S) o[k] = S[k];
  o.log = S.log.slice(-LS_CAP);
  return JSON.stringify(o);
}
function save() {
  ST.sid = Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  var ok = false;
  try { ok = lsWrite(KEY, lsJSON(ST)); } catch (e) { ok = false; }
  if (ok) { LS_GOOD = ST.sid; if (LS_FAILED) { LS_FAILED = false; saveWarn(); } }
  else if (!LS_FAILED) { LS_FAILED = true; saveWarn(); }
  mirrorSoon(!ok);
}
function touchDay() { var k = dayNum(); ST.days[k] = (ST.days[k] || 0) + 1; }
var LAST_CP = null;
function logAns(e) {
  e.t = Date.now();
  if (RUN && RUN.kind === "chal") e.dc = 1;
  var cp = null;
  if (e.k === "p" || e.k === "r" || e.k === "s" || e.k === "q") { cp = calPts(e); e.cp = cp; if (RUN) RUN.cp = (RUN.cp || 0) + cp; }
  LAST_CP = cp;
  ST.log.push(e);
  award(xpOf(e));
  touchDay(); save();
  return cp;
}
function haptic(kind) {
  if (!ST.set.haptic || !navigator.vibrate) return;
  try { navigator.vibrate(kind === "bad" ? [16, 50, 16] : kind === "tap" ? 6 : 14); } catch (e) { }
}

/* ============ knowledge questions met before ============
   A bank starts over once its questions run out (pickBank, pickFrom), so after a few months questions come back. An answer
   to a question that was already answered is marked rp: 1. The question is known by its fingerprint (ids.js), not by its
   place in the bank, so a moved or reworded question keeps its history. Ranges, multiple choice and probability splits are
   made from the same range questions, so a question met in one of them counts as met in the others. Answers marked rp stay
   out of every calibration measure (calLog), since remembering an answer is not calibration; the progress screen shows them
   on a line of their own. */
var RP_BANKS = { r: 1, b: 1, pc: 1, f: 1 }, RP_C = { st: null, n: -1, t: 0, f: null, k: null };
function rpBank(e) { var b = logBank(e); return b && RP_BANKS[b] ? b : null; }
/* "bank:fingerprint" of every knowledge question answered so far, recomputed when the log changes */
function rpKeys() {
  var L = ST.log, t = L.length ? L[L.length - 1].t || 0 : 0;
  if (RP_C.st === ST && RP_C.L === L && RP_C.n === L.length && RP_C.t === t && RP_C.f === ST.rpf) return RP_C.k;
  var cur = contentIx(), k = {}, al = ixAlias().f || {}, inF = {};
  L.forEach(function (e) { var b = rpBank(e), fp = b && cur[b][e.i]; if (fp) k[b + ":" + fp] = 1; });
  cur.f.forEach(function (fp) { inF[fp] = 1; });
  (ST.rpf || []).forEach(function (fp) { for (var n = 0; n < 8 && fp && !inF[fp]; n++) fp = al[fp]; if (fp) k["f:" + fp] = 1; });
  RP_C = { st: ST, L: L, n: L.length, t: t, f: ST.rpf, k: k };
  return k;
}
function rpSeen(bank, i) { var fp = (contentIx()[bank] || [])[i]; return !!fp && !!rpKeys()[bank + ":" + fp]; }
/* the answers every calibration measure counts: all but answers to a question met before */
var CAL_C = { st: null, L: null, n: -1, t: 0, out: null };
function calLog() {
  var L = ST.log, t = L.length ? L[L.length - 1].t || 0 : 0;
  if (CAL_C.st === ST && CAL_C.L === L && CAL_C.n === L.length && CAL_C.t === t) return CAL_C.out;
  var out = L.filter(function (e) { return !e.rp; });
  CAL_C = { st: ST, L: L, n: L.length, t: t, out: out };
  return out;
}
/* the separate line on the progress screen: answers to questions met before, how many hit (inside the range, right, or
   the most likely bin was right), and how many were skipped because the answer was remembered */
function rpStats() {
  var R = ST.log.filter(function (e) { return e.rp; }), k = 0;
  R.forEach(function (e) { if (e.k === "s" ? !!(e.ps && e.ps[e.j] === Math.max.apply(null, e.ps)) : !!e.ok) k++; });
  return { n: R.length, k: k, skip: ST.rpk || 0 };
}

/* pick unseen items from a bank, cycling when exhausted */
function pickFrom(bankKey, len, n, ok) {
  var seen = ST.seen[bankKey] || (ST.seen[bankKey] = []);
  var pool = [], i;
  for (i = 0; i < len; i++) if ((!ok || ok(i)) && seen.indexOf(i) < 0) pool.push(i);
  if (pool.length < n) {
    var all = []; for (i = 0; i < len; i++) if (!ok || ok(i)) all.push(i);
    ST.seen[bankKey] = seen = seen.filter(function (x) { return all.indexOf(x) < 0; });
    pool = all;
  }
  var out = sample(pool, Math.min(n, pool.length));
  out.forEach(function (x) { seen.push(x); });
  return out;
}
/* a weighted random index (weights need not sum to 1), and a weighted choice among candidates */
function wIndex(w) { var tot = sum(w), r = Math.random() * tot, acc = 0; for (var k = 0; k < w.length; k++) { acc += w[k]; if (r <= acc) return k; } return w.length - 1; }
function wChoice(cs, wf) { return cs[wIndex(cs.map(wf))]; }
/* like pickFrom, but each pick among the unseen items is weighted (wf: index to weight). keepP (optional): the chance that an
   item stays out of the next cycle when the bank restarts, so it comes up in fewer cycles overall */
function pickWeighted(bankKey, len, n, ok, wf, keepP) {
  var seen = ST.seen[bankKey] || (ST.seen[bankKey] = []), pool = [], all = [], i;
  for (i = 0; i < len; i++) if (!ok || ok(i)) { all.push(i); if (seen.indexOf(i) < 0) pool.push(i); }
  if (pool.length < n) {
    ST.seen[bankKey] = seen = seen.filter(function (x) { return all.indexOf(x) < 0 || (keepP && pool.indexOf(x) < 0 && Math.random() < keepP(x)); });
    pool = all.filter(function (x) { return seen.indexOf(x) < 0; });
    if (pool.length < n) { ST.seen[bankKey] = seen = seen.filter(function (x) { return all.indexOf(x) < 0; }); pool = all; }
  }
  var out = [];
  while (out.length < Math.min(n, pool.length)) out.push(wChoice(pool.filter(function (x) { return out.indexOf(x) < 0; }), wf || function () { return 1; }));
  out.forEach(function (x) { seen.push(x); });
  return out;
}
function flagged(bank, i) { return !!(ST.flags && ST.flags[bank] && ST.flags[bank].indexOf(i) >= 0); }
function bankOK(bank) { var arr = bank === "r" ? RANGE : BIN, c = catsOn(), res = benchReserved(bank); return function (i) { return c.indexOf(arr[i][0]) >= 0 && !flagged(bank, i) && !res[i]; }; }
/* unseen first, then by difficulty: a target level (adaptive, easy, hard) or an even mix of all three */
function pickBank(bank, n, filt) {
  var arr = bank === "r" ? RANGE : BIN, ok0 = bankOK(bank), ok = filt ? function (x) { return ok0(x) && filt(x); } : ok0, mode = ST.set.diff || "auto", i;
  var seen = ST.seen[bank] || (ST.seen[bank] = []), pool = [];
  for (i = 0; i < arr.length; i++) if (ok(i) && seen.indexOf(i) < 0) pool.push(i);
  if (pool.length < n) {
    var all = []; for (i = 0; i < arr.length; i++) if (ok(i)) all.push(i);
    ST.seen[bank] = seen = seen.filter(function (x) { return all.indexOf(x) < 0; });
    pool = all;
  }
  /* statements: true and false items cycle separately, so a set never runs out of one kind */
  if (bank === "b") {
    var need = Math.ceil(n / 2);
    [true, false].forEach(function (tv) {
      if (pool.filter(function (x) { return !!arr[x][2] === tv; }).length >= need) return;
      ST.seen[bank] = seen = seen.filter(function (x) { return !!arr[x][2] !== tv; });
      for (var j = 0; j < arr.length; j++) if (ok(j) && !!arr[j][2] === tv && pool.indexOf(j) < 0) pool.push(j);
    });
  }
  /* auto: each topic at its own level (learn.js). Every mode weights topics by interest, never below 1 */
  var auto = mode === "auto", L = mode === "easy" ? 1 : mode === "hard" ? 3 : null, out = [], lvC = {}, twC = {};
  function lvOf(x) { var c = arr[x][0]; if (!(c in lvC)) lvC[c] = levelFor(bank, c); return lvC[c]; }
  function twOf(x) { var c = arr[x][0]; if (!(c in twC)) twC[c] = topicW(c); return twC[c]; }
  var wpick = wChoice;
  var mix = shuffle([1, 2, 3]);
  /* statements: true and false come at even odds, nudged toward the kind that is behind so far in the set.
     The nudge is never a certainty, so counting answers does not reveal the next one. */
  function tfClass(cand) {
    if (bank !== "b") return cand;
    var t = 0; out.forEach(function (y) { if (arr[y][2]) t++; });
    var f = out.length - t, want = Math.random() < clamp(.5 + .2 * (f - t), .2, .8);
    var c = cand.filter(function (x) { return !!arr[x][2] === want; });
    return c.length ? c : cand;
  }
  while (out.length < Math.min(n, pool.length)) {
    var cand = tfClass(pool.filter(function (x) { return out.indexOf(x) < 0; })), pickd;
    if (!auto && L == null) {
      var want = mix[out.length % 3], same = cand.filter(function (x) { return diffOf(bank, x) === want; });
      pickd = wpick(same.length ? same : cand, twOf);
    } else {
      pickd = wpick(cand, function (x) { var d = diffOf(bank, x) - (auto ? lvOf(x) : L); return Math.exp(-d * d / 1.1) * twOf(x); });
    }
    out.push(pickd);
  }
  out.forEach(function (x) { seen.push(x); });
  return out;
}
function adaptAfter(ok) { if (!ST.adapt) ST.adapt = { b: 2 }; ST.adapt.b = clamp((ST.adapt.b || 2) + 0.15 * ((ok ? 1 : 0) - 0.7), 1, 3); }
function catsOn() { return ST.set.cats && ST.set.cats.length ? ST.set.cats : Object.keys(CATS); }

/* ============ theme ============ */
function effTheme() { var t = (ST && ST.set && ST.set.theme) || "dark"; if (t === "auto") t = window.matchMedia && window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark"; return t; }
function applyTheme() {
  var t = effTheme(), m = document.querySelector('meta[name="theme-color"]');
  document.documentElement.setAttribute("data-theme", t);
  if (m) m.setAttribute("content", t === "light" ? "#edf1f7" : "#0a1830");
  try { localStorage.setItem("mg-theme", ST.set.theme || "dark"); } catch (e) { }
}

/* ============ calibration statistics ============ */
var BINS = [[0, .55, "50%"], [.55, .65, "60%"], [.65, .75, "70%"], [.75, .85, "80%"], [.85, .95, "90%"], [.95, 1.01, "99%"]];
/* Wilson score interval: where the true hit rate of a bin plausibly is, given only n answers (z = 1.645, a 90% band) */
function wilson(k, n, z) {
  if (!n) return [0, 1]; z = z || 1.645;
  var p = k / n, d = 1 + z * z / n, c = (p + z * z / (2 * n)) / d, h = z * Math.sqrt(p * (1 - p) / n + z * z / (4 * n * n)) / d;
  return [Math.max(0, c - h), Math.min(1, c + h)];
}
function rngLevel(e) { return e.c || .9; }
function calc(list) {
  var P = list.filter(function (e) { return e.k === "p"; }), R = list.filter(function (e) { return e.k === "r"; }), Q = list.filter(function (e) { return e.k === "q"; });
  var o = { np: P.length, nr: R.length, nq: Q.length, bins: [] };
  /* multiple choice with confidence: confidence can be below 50% (25% is a guess among 4), so these answers stay out of the
     true/false bins and Brier score, and count in overconfidence as mean confidence minus the share answered right */
  if (Q.length) { o.qMeanP = mean(Q.map(function (e) { return e.p; })); o.qAcc = mean(Q.map(function (e) { return e.ok ? 1 : 0; })); }
  if (P.length) {
    o.meanP = mean(P.map(function (e) { return e.p; }));
    o.acc = mean(P.map(function (e) { return e.ok ? 1 : 0; }));
    o.brier = mean(P.map(function (e) { var d = e.p - (e.ok ? 1 : 0); return d * d; }));
    o.skill = 1 - o.brier / 0.25;
    var N = P.length, rel = 0, res = 0;
    o.bins = BINS.map(function (b) {
      var x = P.filter(function (e) { return e.p >= b[0] && e.p < b[1]; }), k = x.filter(function (e) { return e.ok; }).length;
      var bp = x.length ? mean(x.map(function (e) { return e.p; })) : (b[0] + b[1]) / 2, ba = x.length ? k / x.length : null;
      if (x.length) { rel += x.length * (bp - ba) * (bp - ba); res += x.length * (ba - o.acc) * (ba - o.acc); }
      var w = wilson(k, x.length);
      return { lab: b[2], n: x.length, k: k, p: bp, acc: ba, lo: w[0], hi: w[1] };
    });
    /* Murphy decomposition of the Brier score: reliability (calibration error, lower is better) and resolution (discrimination, higher is better) */
    o.rel = rel / N; o.res = res / N; o.unc = o.acc * (1 - o.acc);
    /* Yates' slope: mean confidence when right minus mean confidence when wrong */
    var Pr = P.filter(function (e) { return e.ok; }), Pw = P.filter(function (e) { return !e.ok; });
    o.pRight = Pr.length ? mean(Pr.map(function (e) { return e.p; })) : null; o.pWrong = Pw.length ? mean(Pw.map(function (e) { return e.p; })) : null;
    o.slope = Pr.length && Pw.length ? o.pRight - o.pWrong : null;
    o.nRight = Pr.length; o.nWrong = Pw.length;
    var hi = P.filter(function (e) { return e.p >= .85; });
    o.hiN = hi.length; o.hiAcc = hi.length ? mean(hi.map(function (e) { return e.ok ? 1 : 0; })) : null; o.hiP = hi.length ? mean(hi.map(function (e) { return e.p; })) : null;
  }
  if (R.length) {
    var R9 = R.filter(function (e) { return rngLevel(e) >= .85; });
    o.n90 = R9.length;
    o.rate = R9.length ? mean(R9.map(function (e) { return e.ok ? 1 : 0; })) : null;
    o.rateAll = mean(R.map(function (e) { return e.ok ? 1 : 0; }));
    o.target = mean(R.map(rngLevel));
    o.lv = {};
    [.5, .8, .9].forEach(function (c) {
      var x = R.filter(function (e) { return Math.abs(rngLevel(e) - c) < .05; }), k = x.filter(function (e) { return e.ok; }).length;
      o.lv[Math.round(c * 100)] = { n: x.length, rate: x.length ? k / x.length : null, ci: wilson(k, x.length) };
    });
    var W = R9.filter(function (e) { return e.w != null; });
    o.width = W.length ? mean(W.map(function (e) { return e.w; })) : null;
  } else o.n90 = 0;
  var parts = [], wts = [];
  if (o.np >= 5) { parts.push((o.meanP - o.acc) * 100); wts.push(o.np); }
  if (o.nr >= 5) { parts.push((o.target - o.rateAll) * 100); wts.push(o.nr * 1.5); }
  if (o.nq >= 5) { parts.push((o.qMeanP - o.qAcc) * 100); wts.push(o.nq); }
  o.oc = parts.length ? sum(parts.map(function (v, i) { return v * wts[i]; })) / sum(wts) : null;
  o.n = o.np + o.nr + o.nq;
  return o;
}
/* difficulty of a bank item: 1 easy, 2 medium, 3 hard */
function diffOf(bank, i) {
  var it = bank === "r" ? RANGE[i] : BIN[i]; if (!it) return 2;
  var d = bank === "r" ? it[8] : it[4];
  if (d) return d;
  var str = bank === "r" ? DIFF_R : DIFF_B, c = str.charAt(i);
  return c ? +c : 2;
}
/* difficulty of a thinking question from the bank (generated questions carry their own) */
/* difficulty 1-3 of a bank thinking question: its own "d" (newer items), or DIFF_T by position (older items) */
function thinkDiff(i) { var it = THINK[i]; return (it && it.d) || +DIFF_T.charAt(i) || 2; }
/* a search term for checking an item on Wikipedia; "en:" prefix means English Wikipedia */
function srcOf(bank, i) { var it = bank === "r" ? RANGE[i] : BIN[i]; if (!it) return null; return (bank === "r" ? it[10] : it[6]) || (bank === "r" ? SRC_R : SRC_B)[i] || null; }
function srcURL(term) { var en = term.indexOf("en:") === 0, q = en ? term.slice(3) : term; return "https://" + (en ? "en" : "he") + ".wikipedia.org/w/index.php?search=" + encodeURIComponent(q); }
function srcName(term) { return term.indexOf("en:") === 0 ? term.slice(3) : term; }
function yearOf(bank, i) { var it = bank === "r" ? RANGE[i] : BIN[i]; if (!it) return null; return (bank === "r" ? it[9] : it[5]) || (bank === "r" ? VOL_R : VOL_B)[i] || null; }
var DIFF_LAB = { 1: "קלות", 2: "בינוניות", 3: "קשות" };
function bankEntry(e) { return e.i != null && CATS[e.s] && (e.k === "p" || e.k === "r" || e.k === "s"); }
function diffStats(list) {
  var o = { b: {}, r: {} };
  [1, 2, 3].forEach(function (d) {
    var P = list.filter(function (e) { return e.k === "p" && bankEntry(e) && diffOf("b", e.i) === d; });
    var R = list.filter(function (e) { return e.k === "r" && bankEntry(e) && diffOf("r", e.i) === d; });
    o.b[d] = { n: P.length, meanP: P.length ? mean(P.map(function (e) { return e.p; })) : null, acc: P.length ? mean(P.map(function (e) { return e.ok ? 1 : 0; })) : null };
    o.r[d] = { n: R.length, rate: R.length ? mean(R.map(function (e) { return e.ok ? 1 : 0; })) : null, target: R.length ? mean(R.map(rngLevel)) : null };
  });
  return o;
}

function verdict(oc) {
  if (oc == null) return { t: "עוד אין מספיק נתונים", c: "" };
  if (Math.abs(oc) <= 5) return { t: "מכויל", c: "ok" };
  if (oc > 5) return { t: oc > 15 ? "ביטחון יתר משמעותי" : "ביטחון יתר קל", c: "" };
  return { t: oc < -15 ? "ביטחון חסר משמעותי" : "ביטחון חסר קל", c: "" };
}

/* ============ spaced repetition ============ */
var IVL = [1, 3, 7, 16, 35, 75];
function srsAdd(id) { if (!ST.srs[id]) ST.srs[id] = { d: dayNum() + 1, s: 1, n: 0, l: 0 }; }
function srsDue() {
  var t = dayNum();
  return Object.keys(ST.srs).filter(function (id) { return ST.srs[id].d <= t && srsValid(id); })
    .sort(function (a, b) { return ST.srs[a].d - ST.srs[b].d; });
}
function srsValid(id) {
  var p = id.split(":");
  if (p[0] === "r") return !!RANGE[+p[1]];
  if (p[0] === "b") return !!BIN[+p[1]];
  if (p[0] === "pp") return !!pplFact(p[1], p[2]);
  if (p[0] === "nm") return !!numFind(p[1]);
  if (p[0] === "l") { var L = lessonById(p[1]); return !!(L && L.b[+p[2]] && L.b[+p[2]][0] === "q"); }
  return false;
}
function srsGrade(id, g) {
  var c = ST.srs[id]; if (!c) return; c.n++;
  /* scheduling by the FSRS memory model (learn.js); s and l are kept for the older views */
  fsrsReview(c, g);
  if (g === 2) c.s = Math.min((c.s || 1) + 1, IVL.length); else if (g === 0) { c.s = 1; c.l = (c.l || 0) + 1; }
  award(4); save();
}
function lessonById(id) { for (var i = 0; i < LESSONS.length; i++) if (LESSONS[i].id === id) return LESSONS[i]; return null; }

/* ============ streak ============ */
function streak() {
  var t = dayNum(), n = 0, d = ST.days[t] ? t : t - 1;
  while (ST.days[d]) { n++; d--; }
  return n;
}

/* ============ "לעצור או לא?": traps and questions that only look like traps ============
   Answers logged before December 2026 have no tr: all of them were traps. fq (the quick option was chosen) exists only
   from then on, so the confidence figures count only newer answers. */
function trapStats() {
  var o = { T: { n: 0, k: 0 }, F: { n: 0, k: 0 }, fw: [], fr: [], over: 0 };
  ST.log.forEach(function (e) {
    if (e.k !== "p" || e.s !== "think" || e.tt !== "trap") return;
    var g = e.tr === 0 ? o.F : o.T; g.n++; if (e.ok) g.k++;
    if (e.fq === 1 && e.tr === 1) o.fw.push(e.p);
    if (e.fq === 1 && e.tr === 0) o.fr.push(e.p);
    if (e.tr === 0 && !e.ok) o.over++;
  });
  o.fwP = o.fw.length ? mean(o.fw) : null; o.frP = o.fr.length ? mean(o.fr) : null;
  return o;
}

/* ============ insights ============ */
function insights(max) {
  var out = [], CL = calLog(), all = calc(CL);
  if (all.n90 >= 8) {
    if (all.rate < 0.8) {
      var z = invNorm((1 + Math.max(all.rate, 0.05)) / 2), f = 1.645 / z;
      out.push("בטווחים של 90% התשובה נפלה בפנים רק ב-<b>" + pct(all.rate) + "</b> מהמקרים. כדי להגיע ל-90%, נסו להרחיב כל טווח בערך <b>פי " + trimz(f.toFixed(1)) + "</b> סביב ההערכה שלכם.");
    } else if (all.rate > 0.97 && all.n90 >= 15) out.push("בטווחים אתם כמעט תמיד בפנים (" + pct(all.rate) + "). זה סימן שהטווחים רחבים מדי: אפשר לצמצם אותם, ולהתאמן להחטיא פעם אחת בערך מכל עשר.");
    else out.push("בטווחים של 90% אתם פוגעים ב-<b>" + pct(all.rate) + "</b>. זה קרוב ליעד. המשיכו לשאול ״כמה אופתע אם התשובה תהיה מחוץ לטווח?״.");
  }
  if (all.hiN >= 6 && all.hiAcc < all.hiP - 0.08)
    out.push("כשאתם בוחרים 90% ומעלה, אתם צודקים ב-<b>" + pct(all.hiAcc) + "</b>. שמרו את 90% ו-99% למקרים שבהם טעות באמת תדהים אתכם.");
  if (all.bins.length) {
    var lo = all.bins[0];
    if (lo.n >= 6 && lo.acc > 0.66) out.push("כשאתם אומרים ״50%״ אתם צודקים ב-<b>" + pct(lo.acc) + "</b>. אתם יודעים יותר ממה שנדמה לכם: נסו להעז ל-60% או 70%.");
  }
  var cs = Object.keys(CATS).map(function (k) { var c = calc(CL.filter(function (e) { return e.s === k; })); c.k = k; return c; }).filter(function (c) { return c.n >= 6 && c.oc != null; });
  if (cs.length >= 2) {
    cs.sort(function (a, b) { return b.oc - a.oc; });
    if (cs[0].oc > 8) out.push("הביטחון היתר הגדול ביותר שלכם הוא בנושא <b>" + CATS[cs[0].k] + "</b>. שם כדאי להאט ולשאול ״למה אני עלול לטעות?״.");
    var best = cs.slice().sort(function (a, b) { return Math.abs(a.oc) - Math.abs(b.oc); })[0];
    if (Math.abs(best.oc) <= 6) out.push("בנושא <b>" + CATS[best.k] + "</b> אתם מכוילים היטב: הביטחון שלכם תואם את המציאות.");
  }
  var tr = ST.log.filter(function (e) { return e.k === "p" && e.s === "think"; });
  var cw = tr.filter(function (e) { return !e.ok && e.p >= .85; }).length;
  if (tr.length >= 6 && cw >= 2) out.push("בשאלות ״לעצור או לא?״ היו <b>" + cw + "</b> תשובות שבהן הייתם בטוחים מאוד וטעיתם. זה ״האזור המסוכן״: כשתשובה קופצת מהר בשאלה עם מספרים, עצרו ובדקו.");
  var TS = trapStats();
  if (TS.F.n >= 6 && TS.F.k / TS.F.n < .75) out.push("בשאלות שבהן התשובה המהירה נכונה, צדקתם רק ב-<b>" + pct(TS.F.k / TS.F.n) + "</b>. חשד בכל שאלה גורם להחליף תשובות נכונות. במקום לחפש טריק, בדקו את התשובה הראשונה: הציבו אותה בחזרה בשאלה.");
  var hd = diffStats(CL);
  if (hd.b[1].n >= 8 && hd.b[3].n >= 8) {
    var gE = (hd.b[1].meanP - hd.b[1].acc) * 100, gH = (hd.b[3].meanP - hd.b[3].acc) * 100;
    if (gH - gE >= 10) out.push("אפקט ״קשה–קל״ מופיע אצלכם: בטענות הקשות הביטחון גבוה מהדיוק ב-<b><bdi>" + Math.round(gH) + "</bdi></b> נקודות, ובקלות " + (gE < -3 ? "הוא דווקא <b>נמוך</b> מהדיוק" : "הפער קטן") + ". כששאלה מרגישה קשה, הורידו את הביטחון צעד אחד.");
  }
  if (all.lv) [50, 80].forEach(function (c) {
    var L = all.lv[c]; if (!L || L.n < 6) return;
    var d = L.rate - c / 100;
    if (Math.abs(d) >= .15) out.push("בטווחים של " + c + "% פגעתם ב-<b>" + pct(L.rate) + "</b>. " + (d < 0 ? "הטווחים צרים מדי גם ברמה הזו." : "כאן הטווחים רחבים מדי: מותר להם להחטיא ב-" + (100 - c) + "% מהמקרים."));
  });
  if (all.np >= 30 && all.slope != null && all.slope < .03) out.push("הביטחון שלכם כמעט זהה כשאתם צודקים וכשאתם טועים: הפרש של <b><bdi>" + Math.round(all.slope * 100) + "</bdi></b> נקודות בלבד. כדאי לחפש מה מבדיל אצלכם בין ״אני יודע״ לבין ״זה נשמע מוכר״.");
  var mw = ST.meta.filter(function (m) { return m.k === "words"; });
  if (mw.length >= 3) {
    var dp = mean(mw.map(function (m) { return m.p - m.g; }));
    if (Math.abs(dp) >= 1) out.push("בתרגול המילים ניבאתם בממוצע " + (dp > 0 ? "<b>" + trimz(dp.toFixed(1)) + " מילים יותר</b>" : "<b>" + trimz((-dp).toFixed(1)) + " מילים פחות</b>") + " ממה שזכרתם בפועל. גם זיכרון צריך כיול.");
    else out.push("בתרגול המילים הניבוי שלכם קרוב מאוד למה שאתם זוכרים בפועל: זיכרון מכויל.");
  }
  if (!out.length) out.push("ענו על עוד כמה שאלות, והתובנות האישיות יופיעו כאן. אחרי כ-20 תשובות כבר אפשר לראות דפוסים.");
  return out.slice(0, max || 6);
}

/* ============ icons ============ */
var IC = {
  today: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M4.6 4.6l1.4 1.4M18 18l1.4 1.4M2.5 12h2M19.5 12h2M4.6 19.4L6 18M18 6l1.4-1.4"/>',
  cal: '<path d="M3.5 17a8.5 8.5 0 1 1 17 0"/><path d="M12 17l4.2-5.4"/><circle cx="12" cy="17" r="1.3"/><path d="M6.2 11.2l1 .8M12 8.5v1.3M17.8 11.2l-1 .8"/>',
  mem: '<rect x="4" y="7.5" width="12.5" height="13" rx="2.5"/><path d="M8 4.5h9.5A2.5 2.5 0 0 1 20 7v10"/>',
  think: '<path d="M9.2 18h5.6M10.2 21h3.6"/><path d="M12 3a6 6 0 0 0-3.6 10.8c.7.5 1 1.3 1 2.2h5.2c0-.9.3-1.7 1-2.2A6 6 0 0 0 12 3z"/>',
  prog: '<path d="M3 20.5h18"/><path d="M6.5 16.5v-5M11.5 16.5v-10M16.5 16.5v-7"/>',
  gear: '<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>',
  close: '<path d="M6 6l12 12M18 6L6 18"/>',
  back: '<path d="M9 5.5l6.5 6.5L9 18.5"/>',
  chev: '<path d="M14.5 6l-6 6 6 6"/>',
  check: '<path d="M5 12.5l4.5 4.5L19 7.5"/>',
  x: '<path d="M7 7l10 10M17 7L7 17"/>',
  range: '<rect x="2.5" y="8" width="19" height="8" rx="2"/><path d="M6.5 8v3M10.5 8v4.5M14.5 8v3M18.5 8v4.5"/>',
  bin: '<path d="M3.5 8.5l2.8 2.8L11 6.5"/><path d="M14 13.5l6 6M20 13.5l-6 6"/>',
  chal: '<rect x="3.5" y="5" width="17" height="15" rx="2.5"/><path d="M3.5 10h17M8 3v4M16 3v4"/><path d="M9 15l2 2 4-4"/>',
  share: '<circle cx="6" cy="12" r="2.5"/><circle cx="17.5" cy="6" r="2.5"/><circle cx="17.5" cy="18" r="2.5"/><path d="M8.3 10.8l7-3.6M8.3 13.2l7 3.6"/>',
  mcq: '<circle cx="5.5" cy="6.5" r="2"/><circle cx="5.5" cy="12" r="2"/><circle cx="5.5" cy="17.5" r="2"/><path d="M10.5 6.5h9M10.5 12h9M10.5 17.5h6"/>',
  past: '<path d="M3.6 12.6A8.5 8.5 0 1 0 6.2 5.8"/><path d="M3.2 4.2v4.6h4.6"/><path d="M12 7.8V12l3 2"/>',
  per: '<circle cx="6" cy="7" r="1.7"/><circle cx="13.5" cy="5" r="1.7"/><circle cx="18.5" cy="10.5" r="1.7"/><circle cx="9.5" cy="13" r="1.7"/><circle cx="15.5" cy="17.5" r="1.7"/><circle cx="6" cy="19" r="1.7"/>',
  time: '<circle cx="12" cy="13.5" r="7.5"/><path d="M12 9.5v4l2.6 2.4M10 2.5h4M12 2.5v3.5"/>',
  target: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.2"/>',
  digits: '<path d="M4.5 9l2-1.5V16.5M10 9.6a2.1 2.1 0 1 1 3.3 1.8L10 16.5h4.2M17 8h3.6l-2.2 3.2a2.5 2.5 0 1 1-1.6 4.6"/>',
  grid: '<rect x="3.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.6"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.6"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.6"/>',
  words: '<path d="M4 6.5h16M4 10.5h11M4 14.5h16M4 18.5h8"/>',
  names: '<circle cx="12" cy="8" r="4"/><path d="M4.5 21a7.5 7.5 0 0 1 15 0"/>',
  story: '<path d="M5 4.5A1.5 1.5 0 0 1 6.5 3H19v14H6.5A1.5 1.5 0 0 0 5 18.5z"/><path d="M5 18.5A1.5 1.5 0 0 0 6.5 20H19"/><path d="M9 7.5h6M9 11h4"/>',
  pegs: '<path d="M9 3h6l-1 6 3 3H7l3-3z"/><path d="M12 12v9"/>',
  palace: '<path d="M3 11l9-7 9 7"/><path d="M5.5 9.5V20h13V9.5"/><path d="M10 20v-5.5h4V20"/>',
  list: '<path d="M10 6.5h10M10 12h10M10 17.5h10"/><path d="M3.5 6.5l1.4 1.4 2.3-2.7M3.5 12l1.4 1.4 2.3-2.7M3.5 17.5l1.4 1.4 2.3-2.7"/>',
  undo: '<path d="M9 14.5L4.5 10 9 5.5"/><path d="M4.5 10H15a4.5 4.5 0 0 1 0 9h-3"/>',
  hash: '<path d="M10 3.5L8 20.5M16.5 3.5l-2 17M4.5 8.5h16M3.5 15.5h16"/>',
  chunk: '<rect x="2.5" y="8" width="5.6" height="8" rx="1.6"/><rect x="9.2" y="8" width="5.6" height="8" rx="1.6"/><rect x="15.9" y="8" width="5.6" height="8" rx="1.6"/>',
  srs: '<path d="M20 11a8 8 0 0 0-14.3-4.9L4 8"/><path d="M4 3.5V8h4.5"/><path d="M4 13a8 8 0 0 0 14.3 4.9L20 16"/><path d="M20 20.5V16h-4.5"/>',
  prob: '<rect x="3.5" y="3.5" width="17" height="17" rx="4"/><circle cx="8.5" cy="8.5" r="1.3"/><circle cx="12" cy="12" r="1.3"/><circle cx="15.5" cy="15.5" r="1.3"/>',
  trap: '<path d="M12 3.5l9.5 16.5h-19z"/><path d="M12 10v4.5M12 17.2v.3"/>',
  bias: '<path d="M12 3.5v17M7.5 20.5h9M4.5 7h15"/><path d="M6.5 7l-3 6.3a3.2 3.2 0 0 0 6 0zM17.5 7l-3 6.3a3.2 3.2 0 0 0 6 0z"/>',
  cause: '<circle cx="6" cy="12" r="2.8"/><circle cx="18" cy="6" r="2.8"/><circle cx="18" cy="18" r="2.8"/><path d="M8.6 10.7l6.8-3.4M8.6 13.3l6.8 3.4"/>',
  fermi: '<rect x="5" y="2.5" width="14" height="19" rx="3"/><path d="M8.5 7h7M8.5 11.5h.01M12 11.5h.01M15.5 11.5h.01M8.5 15h.01M12 15h.01M15.5 15h.01M8.5 18.5h.01M12 18.5h.01M15.5 18.5h.01"/>',
  lesson: '<path d="M2.5 5.5c3-1.5 6.3-1.4 9.5 1 3.2-2.4 6.5-2.5 9.5-1V19c-3-1.5-6.3-1.4-9.5 1-3.2-2.4-6.5-2.5-9.5-1z"/><path d="M12 6.5V20"/>',
  flask: '<path d="M9 3h6M10 3v6L4.6 18.8A1.5 1.5 0 0 0 5.9 21h12.2a1.5 1.5 0 0 0 1.3-2.2L14 9V3"/><path d="M7.2 15h9.6"/>',
  trophy: '<path d="M8 3.5h8V9a4 4 0 0 1-8 0z"/><path d="M8 5.5H5a3 3 0 0 0 3 4M16 5.5h3a3 3 0 0 1-3 4M12 13v3.5M8.5 20.5h7M9.5 16.5h5v4h-5z"/>',
  play: '<path d="M8 5.5v13l10-6.5z"/>',
  down: '<path d="M12 4v11M7 10.5l5 4.5 5-4.5M5 20h14"/>',
  up: '<path d="M12 20V9M7 13.5L12 9l5 4.5M5 4h14"/>',
  trash: '<path d="M4 7h16M10 11v6M14 11v6M6 7l1 13h10l1-13M9 7V4h6v3"/>',
  info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v6M12 7.7v.3"/>',
  eye: '<path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z"/><circle cx="12" cy="12" r="3"/>',
  edit: '<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
  lock: '<rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/>',
  duel: '<circle cx="8" cy="8" r="3"/><circle cx="16" cy="8" r="3"/><path d="M2.5 20a5.5 5.5 0 0 1 11 0M10.5 20a5.5 5.5 0 0 1 11 0"/>',
  bayes: '<path d="M4 5h16l-6.2 7.2v5.6L10.2 20v-7.8z"/>',
  quick: '<path d="M13 2.5L5 13.5h6l-1 8 8-11h-6z"/>',
  journal: '<path d="M6 3.5h11a2 2 0 0 1 2 2v15H8a2 2 0 0 1-2-2z"/><path d="M6 18.5a2 2 0 0 1 2-2h11M10 8h5M10 11.5h5"/>',
  star: '<path d="M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.8L12 16.9l-5.2 2.7 1-5.8-4.3-4.1 5.9-.8z"/>',
  spies: '<path d="M3 20.5h18"/><rect x="4" y="13" width="3.4" height="7.5" rx="1"/><rect x="8.9" y="6.5" width="3.4" height="14" rx="1"/><rect x="13.8" y="9.5" width="3.4" height="11" rx="1"/><rect x="18.7" y="16" width="1.8" height="4.5" rx=".9"/>',
  levels: '<path d="M2.5 18h19"/><path d="M9 18v-3.5h6V18M6 18v-7h12v7M3.5 18V7.5h17V18"/>',
  flag: '<path d="M5 21V4"/><path d="M5 4.5h11.5l-2.2 4 2.2 4H5"/>',
  sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2.5v2.2M12 19.3v2.2M4.6 4.6l1.6 1.6M17.8 17.8l1.6 1.6M2.5 12h2.2M19.3 12h2.2M4.6 19.4l1.6-1.6M17.8 6.2l1.6-1.6"/>',
  moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
  auto: '<circle cx="12" cy="12" r="8.5"/><path d="M12 3.5v17a8.5 8.5 0 0 0 0-17z" fill="currentColor" stroke="none"/>',
  bridge: '<path d="M2.5 16.5h19"/><path d="M4 16.5c2.5-6 13.5-6 16 0"/><path d="M8 13v3.5M12 11.7v4.8M16 13v3.5"/>',
  diff: '<path d="M4 19.5l5-9 3.5 5 3-4.5 4.5 8.5z"/>',
  ext: '<path d="M14 4.5h5.5V10"/><path d="M19.5 4.5L11 13"/><path d="M18 14v4.5a1.5 1.5 0 0 1-1.5 1.5h-11A1.5 1.5 0 0 1 4 18.5v-11A1.5 1.5 0 0 1 5.5 6H10"/>'
};
function ic(name, cls) { return '<svg class="' + (cls || "") + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (IC[name] || "") + "</svg>"; }
var MARK = '<svg class="mark" viewBox="0 0 64 64" aria-hidden="true"><defs><linearGradient id="mkb" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#f6d796"/><stop offset="1" stop-color="#c4913a"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="#14305a"/><path d="M12 42a20 20 0 0 1 40 0" fill="none" stroke="#2b4c7c" stroke-width="5" stroke-linecap="round"/><path d="M27 23.3a20 20 0 0 1 10 0" fill="none" stroke="#4fd1c5" stroke-width="5" stroke-linecap="round"/><path d="M32 42L39.5 25" stroke="url(#mkb)" stroke-width="4.2" stroke-linecap="round"/><circle cx="32" cy="42" r="5" fill="url(#mkb)"/></svg>';
