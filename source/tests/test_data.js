/* Content and logic checks for Mind Gauge. Run: node tests/test_data.js  (from the source folder)
   No dependencies. Exits with code 1 if any check fails. */
"use strict";
var fs = require("fs"), vm = require("vm"), path = require("path");
var ROOT = path.resolve(__dirname, ".."), SRC = path.join(ROOT, "src");
var order = fs.readFileSync(path.join(ROOT, "build.py"), "utf8").match(/JS_ORDER = \[([\s\S]*?)\]/)[1].match(/"([^"]+)"/g).map(function (s) { return s.slice(1, -1); });
var dataFiles = order.filter(function (f) { return /^data_|^lessons_/.test(f); });
var ctx = { console: console, Math: Math, Date: Date };
ctx.lessonById = function (id) { return ctx.LESSONS.filter(function (l) { return l.id === id; })[0]; };
vm.createContext(ctx);
vm.runInContext(dataFiles.map(function (f) { return fs.readFileSync(path.join(SRC, f), "utf8"); }).join("\n") +
  "\n;this.LESSONS = LESSONS; this.D = { RANGE: RANGE, BIN: BIN, THINK: THINK, FERMI: FERMI, STORIES: STORIES, BAYES: BAYES, NOUNS: NOUNS, CATS: CATS, SRC_R: SRC_R, SRC_B: SRC_B, DIFF_R: DIFF_R, DIFF_B: DIFF_B, DIFF_T: DIFF_T, FAMOUS_T: FAMOUS_T };", ctx);
var D = ctx.D, fails = 0, passes = 0;
function check(name, ok, info) { if (ok) passes++; else { fails++; console.log("FAIL  " + name + (info ? "  " + info : "")); } }
function dups(a) { var c = {}; a.forEach(function (x) { c[x] = (c[x] || 0) + 1; }); return Object.keys(c).filter(function (k) { return c[k] > 1; }); }
function longestShare(optsList, ansIdx) {
  var u = 0, c = 0;
  optsList.forEach(function (o, i) { var L = o.map(function (x) { return x.length; }), m = Math.max.apply(null, L); if (L.filter(function (x) { return x === m; }).length === 1) { u++; if (L[ansIdx[i]] === m) c++; } });
  return u ? c / u : 0;
}

/* ---------- banks ---------- */
var cats = Object.keys(D.CATS);
D.RANGE.forEach(function (r, i) {
  check("range " + i + " category", cats.indexOf(r[0]) >= 0);
  check("range " + i + " answer inside its scale", r[2] >= r[4] && r[2] <= r[5], r[1]);
  check("range " + i + " scale type", ["y", "lin", "log"].indexOf(r[6]) >= 0);
  check("range " + i + " log scale above zero", r[6] !== "log" || r[4] > 0);
  check("range " + i + " has an explanation", !!r[7]);
});
D.BIN.forEach(function (b, i) {
  check("statement " + i + " category", cats.indexOf(b[0]) >= 0);
  check("statement " + i + " true or false", typeof b[2] === "boolean");
  check("statement " + i + " has an explanation", !!b[3]);
});
check("no duplicate range questions", dups(D.RANGE.map(function (r) { return r[1]; })).length === 0);
check("no duplicate statements", dups(D.BIN.map(function (b) { return b[1]; })).length === 0);
D.THINK.forEach(function (t, i) {
  check("thinking " + i + " options", t.o.length >= 2 && t.o.length <= 4 && dups(t.o).length === 0);
  check("thinking " + i + " answer index", t.a >= 0 && t.a < t.o.length);
  check("thinking " + i + " hint and explanation", !!t.h && !!t.e);
});
D.FERMI.forEach(function (f, i) { check("fermi " + i + " answer inside its scale", f.a >= f.d[0] && f.a <= f.d[1]); check("fermi " + i + " steps", f.s.length >= 2); });
/* open Fermi questions give no numbers: the solver brings the assumptions */
D.FERMI.filter(function (f) { return f.o; }).forEach(function (f) { check("open fermi question has no numbers: " + f.q.slice(0, 30), !/\d/.test(f.q)); });
var openF = D.FERMI.filter(function (f) { return f.o || !/\d/.test(f.q); });
check("at least 20 open fermi questions", openF.length >= 20, openF.length);
/* every bank item has a difficulty (1-3) and a search term for checking it */
function difR(i) { return D.RANGE[i][8] || +D.DIFF_R.charAt(i) || 0; } function difB(i) { return D.BIN[i][4] || +D.DIFF_B.charAt(i) || 0; }
var noDiff = [], noSrc = [];
D.RANGE.forEach(function (r, i) { if ([1, 2, 3].indexOf(difR(i)) < 0) noDiff.push("R" + i); if (!(r[10] || D.SRC_R[i])) noSrc.push("R" + i); });
D.BIN.forEach(function (b, i) { if ([1, 2, 3].indexOf(difB(i)) < 0) noDiff.push("B" + i); if (!(b[6] || D.SRC_B[i])) noSrc.push("B" + i); });
check("every bank item has a difficulty 1-3", noDiff.length === 0, noDiff.slice(0, 20).join(" "));
check("every bank item has a search term", noSrc.length === 0, noSrc.slice(0, 20).join(" "));
/* older thinking questions take their difficulty from DIFF_T by position, newer ones carry their own "d" */
var noDT = D.THINK.map(function (t, i) { return [1, 2, 3].indexOf(t.d || +D.DIFF_T.charAt(i)) >= 0 ? -1 : i; }).filter(function (i) { return i >= 0; });
check("every thinking question has a difficulty 1-3", !noDT.length && /^[123]+$/.test(D.DIFF_T) && D.DIFF_T.length <= D.THINK.length, noDT.slice(0, 8).join(","));
check("famous riddles list points at real questions", D.FAMOUS_T.every(function (i) { return D.THINK[i]; }));
D.STORIES.forEach(function (s, i) {
  check("story " + i + " has 4 questions", s.q.length === 4);
  s.q.forEach(function (q, k) { check("story " + i + "." + k + " options", q[1].length === 4 && dups(q[1]).length === 0 && q[2] === 0); });
});
check("story titles unique", dups(D.STORIES.map(function (s) { return s.t; })).length === 0);
D.BAYES.forEach(function (b, i) { check("bayes " + i + " fields", b.t && b.x && b.q && b.e && b.base && (b.sens || b.fpFromSens)); });
var LQ = []; ctx.LESSONS.forEach(function (l) { (l.b || []).forEach(function (b) { if (b[0] === "q") LQ.push(b); }); });
LQ.forEach(function (b, i) { check("lesson question " + i + " answer and hint", b[3] >= 0 && b[3] < b[2].length && !!b[4] && !!b[5]); });
["NOUNS"].forEach(function (k) { check(k + " has no duplicates", dups(D[k]).length === 0, dups(D[k]).join(",")); });

/* ---------- answers must not give themselves away ---------- */
var tl = longestShare(D.THINK.map(function (t) { return t.o; }), D.THINK.map(function (t) { return t.a; }));
check("thinking: correct option is rarely the longest (<= 35%)", tl <= .35, Math.round(tl * 100) + "%");
var ll = longestShare(LQ.map(function (b) { return b[2]; }), LQ.map(function (b) { return b[3]; }));
check("lessons: correct option is rarely the longest (<= 40%)", ll <= .40, Math.round(ll * 100) + "%");
var sq = []; D.STORIES.forEach(function (s) { s.q.forEach(function (q) { sq.push(q[1]); }); });
var sl = longestShare(sq, sq.map(function () { return 0; }));
check("stories: correct option is rarely the longest (<= 33%)", sl <= .33, Math.round(sl * 100) + "%");
["תמיד", "לגמרי", "בהכרח"].forEach(function (w) {
  var x = D.BIN.filter(function (b) { return b[1].indexOf(w) >= 0; }), t = x.filter(function (b) { return b[2]; }).length;
  check("statements with ״" + w + "״ are not almost all false (>= 25% true)", !x.length || t / x.length >= .25, t + "/" + x.length);
});
function srcR(i) { return D.RANGE[i][10] || D.SRC_R[i]; } function srcB(i) { return D.BIN[i][6] || D.SRC_B[i]; }
var leak = []; D.RANGE.forEach(function (r, i) { var a = String(r[2]); if (a.length < 3) return; D.BIN.forEach(function (b, j) { if (srcR(i) === srcB(j) && b[1].replace(/,/g, "").indexOf(a) >= 0) leak.push("R" + i + "/B" + j); }); });
check("statements do not state the answer of a range question on the same subject", leak.length === 0, leak.join(" "));

/* ---------- near duplicates: the same question in other words ----------
   Words are compared after dropping one or two Hebrew prefix letters, so ״מהחרמון״ and ״החרמון״ match.
   Range questions are compared only when they share an answer; pairs listed in OK_NEAR were reviewed and differ. */
var STOP = "כמה מה יש של את על עם או גם כל לא הוא היא הם זה זו בערך יותר פחות היה היו אחד אחת שנה באיזו איזה מי לפי כולל בלי רק עוד כמו אם כי".split(" ");
function nw(w) { w = w.replace(/[^\u0590-\u05FFa-zA-Z0-9]/g, ""); for (var k = 0; k < 2 && w.length >= 3 && "המבלוכש".indexOf(w[0]) >= 0; k++) w = w.slice(1); return w; }
function toks(s) { var o = {}; s.split(/\s+/).map(nw).forEach(function (w) { if (w.length >= 2 && STOP.indexOf(w) < 0) o[w] = 1; }); return Object.keys(o); }
function jac(a, b) { var i = a.filter(function (x) { return b.indexOf(x) >= 0; }).length; return i / (a.length + b.length - i || 1); }
var OK_NEAR = ["49/666", "101/333", "156/206", "160/328", "266/657", "340/354", "404/547", "412/522", "420/574", "481/484", "483/609", "485/599", "500/502", "514/648"];
var RT = D.RANGE.map(function (r) { return toks(r[1]); }), BT = D.BIN.map(function (b) { return toks(b[1]); }), near = [];
for (var i1 = 0; i1 < D.RANGE.length; i1++) for (var j1 = i1 + 1; j1 < D.RANGE.length; j1++) if (D.RANGE[i1][2] === D.RANGE[j1][2] && jac(RT[i1], RT[j1]) >= .3 && OK_NEAR.indexOf(i1 + "/" + j1) < 0) near.push("R" + i1 + "/R" + j1);
for (var i2 = 0; i2 < D.BIN.length; i2++) for (var j2 = i2 + 1; j2 < D.BIN.length; j2++) if (jac(BT[i2], BT[j2]) >= .75) near.push("B" + i2 + "/B" + j2);
check("no near-duplicate questions or statements", near.length === 0, near.join(" "));
/* a note or statement must not hand over the answer of another range question on the same subject (same search term,
   or at least 3 shared content words). OK_LEAK lists reviewed pairs where the shared number is a coincidence. */
var OK_LEAK = ["R273>R262", "R274>R437", "R438>R565", "R565>R438", "R622>R369", "R629>R630", "R630>R629", "R378>R509", "R379>B653", "R379>B965", "R509>R378", "R626>R378", "R626>R703", "R626>B97", "R626>B912"];
function numsIn(t) { return t.replace(/(\d),(\d{3})/g, "$1$2").match(/\d+(\.\d+)?/g) || []; }
function toks3(s) { return toks(s).filter(function (w) { return w.length >= 3 && !/^\d/.test(w); }); }
var RT3 = D.RANGE.map(function (r) { return toks3(r[1]); }), sib = [];
D.RANGE.forEach(function (r, i) {
  if (r[6] === "y") return; var a = String(r[2]); if (a.length < 2 && !(r[2] >= 2 && r[2] <= 9)) return;
  function test(txt, lab, src, qt) {
    if (numsIn(txt).indexOf(a) < 0) return;
    var share = qt.filter(function (w) { return RT3[i].indexOf(w) >= 0; }).length;
    if ((src && src === srcR(i)) || share >= 3) { if (OK_LEAK.indexOf("R" + i + ">" + lab) < 0) sib.push(lab + " gives R" + i); }
  }
  D.RANGE.forEach(function (q, j) { if (j !== i) test(q[7] + " " + q[1], "R" + j, srcR(j), RT3[j]); });
  D.BIN.forEach(function (b, j) { test(b[1] + " " + b[3], "B" + j, srcB(j), toks3(b[1])); });
});
check("notes and statements do not give away the answer of a sibling range question", sib.length === 0, sib.join(" "));

/* ---------- logic: shown scale and true/false balance ---------- */
var core = fs.readFileSync(path.join(SRC, "core.js"), "utf8"), steps = fs.readFileSync(path.join(SRC, "steps.js"), "utf8");
function grab(src, name) { var i = src.indexOf("function " + name + "("), d = 0; for (var k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}") { d--; if (!d) return src.slice(i, k + 1); } } }
var lx = { console: console, Math: Math, Date: Date, RANGE: D.RANGE, BIN: D.BIN, FERMI: D.FERMI };
vm.createContext(lx);
vm.runInContext(["clamp", "sig", "niceStep", "sum", "shuffle", "sample", "wIndex", "wChoice", "diffOf", "pickBank"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + grab(steps, "shownScale") +
  "\nvar ST = { set: { diff: 'auto' }, seen: {} }; function bankOK() { return function () { return true; }; } function levelFor() { return 2; } function topicW() { return 1; }" +
  "\nvar DIFF_R = '', DIFF_B = '';", lx);
function pos(a, lo, hi, sc) { return sc === "log" ? (Math.log(a) - Math.log(lo)) / (Math.log(hi) - Math.log(lo)) : (a - lo) / (hi - lo); }
var P = [], outside = 0;
for (var rep = 0; rep < 20; rep++) D.RANGE.forEach(function (r) { var d = lx.shownScale(r[4], r[5], r[2], r[6], r[3]); if (!(r[2] >= d[0] && r[2] <= d[1])) outside++; P.push(pos(r[2], d[0], d[1], r[6])); });
var mid = P.filter(function (p) { return p >= .4 && p <= .7; }).length / P.length;
check("range scale: answer always inside the shown scale", outside === 0, outside + " outside");
check("range scale: a blind 30% interval in the middle hits at most 45%", mid <= .45, Math.round(mid * 100) + "%");
var tot = 0, tr = 0; for (var s2 = 0; s2 < 200; s2++) { var o = lx.pickBank("b", 8); tot += o.length; tr += o.filter(function (i) { return D.BIN[i][2]; }).length; }
check("statements: about half true in what is shown (45%-55%)", tr / tot >= .45 && tr / tot <= .55, Math.round(tr / tot * 100) + "%");

/* ---------- generated thinking questions ---------- */
var gx = { console: console, Math: Math };
vm.createContext(gx);
vm.runInContext(["sum", "wIndex"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + fs.readFileSync(path.join(SRC, "gen.js"), "utf8"), gx);
var gBad = [], gLong = 0, gUniq = 0;
["prob", "trap"].forEach(function (t) {
  Object.keys(gx.GEN[t]).forEach(function (k) {
    [1, 2, 3].forEach(function (L) {
      for (var r = 0; r < 300; r++) {
        var it = gx.GEN[t][k](L), txt = [it.q, it.h, it.e].concat(it.o).join(" "), ka = it.o.filter(function (o) { return o.indexOf("כ-") === 0; }).length;
        if (it.o.length < 3 || it.o.length > 4 || dups(it.o).length || !it.h || !it.e || /NaN|undefined|Infinity|null/.test(txt) || (ka && ka !== it.o.length)) gBad.push(t + "/" + k + "/" + L + ": " + it.o.join(" | "));
        var Ls = it.o.map(function (o) { return o.length; }), m = Math.max.apply(null, Ls);
        if (Ls.filter(function (x) { return x === m; }).length === 1) { gUniq++; if (Ls[0] === m) gLong++; }
      }
    });
  });
});
check("generated questions: 3-4 distinct options, hint, explanation, valid numbers, no ״כ-״ cue", gBad.length === 0, gBad.slice(0, 3).join(" ‖ "));
check("generated questions: correct option is rarely the longest (<= 45%)", gUniq === 0 || gLong / gUniq <= .45, Math.round(gLong / gUniq * 100) + "%");

/* ---------- choosing thinking questions: level, famous riddles, generated share ---------- */
var learnSrc = fs.readFileSync(path.join(SRC, "learn.js"), "utf8"), viewsSrc = fs.readFileSync(path.join(SRC, "views.js"), "utf8");
var tx = { console: console, Math: Math, THINK: D.THINK, DIFF_T: D.DIFF_T, FAMOUS_T: D.FAMOUS_T };
vm.createContext(tx);
vm.runInContext(["clamp", "sum", "shuffle", "sample", "wIndex", "wChoice", "pickWeighted", "thinkDiff"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + grab(learnSrc, "thinkLevel") + "\n" + grab(viewsSrc, "nThink") +
  "\n" + fs.readFileSync(path.join(SRC, "gen.js"), "utf8") + "\nvar ST = { set: { diff: 'auto' }, seen: {}, log: [] };", tx);
function meanDiff(okv) {
  var tot = 0, n = 0;
  tx.ST.log = []; for (var q = 0; q < 12; q++) tx.ST.log.push({ k: "t", s: "bias", ok: okv });
  for (var r = 0; r < 300; r++) { tx.ST.seen = {}; tx.nThink("bias", 4).forEach(function (s) { if (!s.gen) { tot += tx.thinkDiff(s.i); n++; } }); }
  return tot / n;
}
var dLow = meanDiff(0), dHigh = meanDiff(1);
check("thinking: weak recent answers bring easier questions than strong ones", dHigh - dLow >= .3, dLow.toFixed(2) + " vs " + dHigh.toFixed(2));
tx.ST.log = []; tx.ST.seen = {};
/* "לעצור או לא?": real traps (some generated) and questions that only look like traps, where the quick answer is right */
var famIn = 0, bankN = 0, genN = 0, allN = 0, fastN = 0, mixN = 0, fastGen = 0, setFast = [], trapIdx = D.THINK.map(function (t, i) { return t.t === "trap" && !t.fast ? i : -1; }).filter(function (i) { return i >= 0; });
function isFam(i) { return D.FAMOUS_T.indexOf(i) >= 0 || !!D.THINK[i].f; }
var famBase = trapIdx.filter(isFam).length / trapIdx.length;
for (var r3 = 0; r3 < 400; r3++) {
  var nf6 = 0;
  tx.nThink("trap", 6).forEach(function (s) {
    mixN++;
    if (!s.gen && D.THINK[s.i].fast) { fastN++; nf6++; return; }
    if (s.gen && s.gen.fast) fastGen++;
    allN++; if (s.gen) genN++; else { bankN++; if (isFam(s.i)) famIn++; }
  });
  setFast.push(nf6);
}
check("thinking: famous riddles come up less often than their share of the bank", famIn / bankN <= famBase * .8, Math.round(famIn / bankN * 100) + "% vs " + Math.round(famBase * 100) + "%");
check("thinking: about 3 in 10 real trap questions are generated (20%-40%)", genN / allN >= .2 && genN / allN <= .4, Math.round(genN / allN * 100) + "%");
check("stop or not: about half the questions are traps and half only look like traps (40%-60%)", fastN / mixN >= .4 && fastN / mixN <= .6, Math.round(fastN / mixN * 100) + "%");
check("stop or not: a set of 6 is not always split 3 and 3, and almost never all of one kind", setFast.some(function (n) { return n !== 3; }) && setFast.filter(function (n) { return n === 0 || n === 6; }).length <= 4, setFast.slice(0, 12).join(","));
check("stop or not: generated questions are always real traps", fastGen === 0);
var oneF = 0; for (var r4 = 0; r4 < 600; r4++) { var s1 = tx.nThink("trap", 1)[0]; if (!s1.gen && D.THINK[s1.i].fast) oneF++; }
check("stop or not: a single question (the daily session) is a trap about half the time (40%-60%)", oneF / 600 >= .4 && oneF / 600 <= .6, Math.round(oneF / 6) + "%");
var FQ = D.THINK.filter(function (t) { return t.fast; });
check("stop or not: at least 40 questions where the quick answer is right", FQ.length >= 40, FQ.length);
check("stop or not: they are trap-type questions, with confidence, the right answer first, a difficulty 1-3", FQ.every(function (t) { return t.t === "trap" && t.c === 1 && t.a === 0 && t.o.length >= 3 && [1, 2, 3].indexOf(t.d) >= 0; }));
check("stop or not: real traps keep the quick wrong answer second, never as the right answer", trapIdx.every(function (i) { return D.THINK[i].a !== 1 && D.THINK[i].o.length >= 2; }));
var fqLong = longestShare(FQ.map(function (t) { return t.o; }), FQ.map(function (t) { return t.a; }));
check("stop or not: the right answer is rarely the longest (<= 25%)", fqLong <= .25, Math.round(fqLong * 100) + "%");
check("stop or not: every explanation says why the quick answer holds here", FQ.every(function (t) { return /התשובה המהירה/.test(t.e); }));
check("stop or not: no hint says whether there is a trap", FQ.every(function (t) { return !/מלכודת|טריק|נכונה/.test(t.h); }));
check("stop or not: the drill's name does not give the kind away", /trap: "לעצור או לא\?"/.test(fs.readFileSync(path.join(SRC, "data_think.js"), "utf8")));

/* stop or not: what the progress screen counts, and which option is "the quick one" */
var sx = { Math: Math, Date: Date };
vm.createContext(sx);
vm.runInContext(["sum", "mean"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + grab(core, "trapStats") + "\n" + grab(steps, "quickOpt") +
  "\nvar ST = { log: [] };", sx);
check("stop or not: in a trap the quick option is the second, in a look-alike it is the right answer", vm.runInContext("quickOpt({ fast: 1, a: 0 }) === 0 && quickOpt({ a: 0 }) === 1", sx));
vm.runInContext("ST.log = [{ k: 'p', s: 'think', tt: 'trap', p: .9, ok: 0 }, { k: 'p', s: 'think', tt: 'trap', p: .7, ok: 1 }," +
  "{ k: 'p', s: 'think', tt: 'trap', tr: 1, fq: 1, p: .99, ok: 0 }, { k: 'p', s: 'think', tt: 'trap', tr: 1, fq: 0, p: .5, ok: 1 }," +
  "{ k: 'p', s: 'think', tt: 'trap', tr: 0, fq: 1, p: .8, ok: 1 }, { k: 'p', s: 'think', tt: 'trap', tr: 0, fq: 0, p: .6, ok: 0 }, { k: 't', s: 'prob', ok: 1 }]", sx);
var TSx = vm.runInContext("trapStats()", sx);
check("stop or not: older answers without a kind count as traps", TSx.T.n === 4 && TSx.T.k === 2 && TSx.F.n === 2 && TSx.F.k === 1, JSON.stringify([TSx.T, TSx.F]));
check("stop or not: confidence in a quick wrong answer counts only answers that recorded the choice", TSx.fw.length === 1 && Math.abs(TSx.fwP - .99) < 1e-9 && TSx.fr.length === 1 && Math.abs(TSx.frP - .8) < 1e-9 && TSx.over === 1);
check("stop or not: every answer records whether it was a trap and whether the quick option was chosen", /le\.tr = it\.fast \? 0 : 1; le\.fq = choice === quickOpt\(it\) \? 1 : 0;/.test(steps));
check("stop or not: the kind is shown only after answering", /\/\* after the answer, and only then: was this a trap\? \*\//.test(steps) && !/trapkind/.test(grab(steps, "fbHTML")));

/* the daily session: digit span and the location sequence left the rotation, perception and time sense left the session */
var drills = (viewsSrc.match(/var DRILLS = \[([^\]]*)\]/) || [])[1] || "";
check("daily: digit span and the location sequence are no longer daily drills, the others stay", !/digits|grid/.test(drills) && ["words", "read", "pegs", "palace", "chunk"].every(function (d) { return drills.indexOf('"' + d + '"') >= 0; }), drills);
var bd = grab(viewsSrc, "buildDaily");
check("daily: no perception or time-sense question in the daily session", !/"dots"|"lines"|"angle"|"time"/.test(bd));
check("daily: perception and time sense stay in free practice", /per: \{ t: "תפיסה"/.test(viewsSrc) && /time: \{ t: "תחושת זמן"/.test(viewsSrc) && /\["range", "bin", "mcq", "levels", "spies", "past", "per", "time", "selfpred"\]/.test(viewsSrc));
check("daily: the monthly check still has dot counts and line comparisons", /dots/.test(fs.readFileSync(path.join(SRC, "bench.js"), "utf8")) && /lines/.test(fs.readFileSync(path.join(SRC, "bench.js"), "utf8")));
check("today: the plan no longer lists perception", !/\["per", "תפיסה"\]/.test(viewsSrc.slice(viewsSrc.indexOf("VIEWS.today = function"), viewsSrc.indexOf("VIEWS.cal = function"))));

/* the memory tab: a "measurement" group with an honest description, and when it was last measured */
var mx = { Math: Math, Date: Date, TODAY: 21000 };
vm.createContext(mx);
vm.runInContext("var ST = { mem: {} }; function dayNum(d) { return d ? Math.floor(d.getTime() / 86400000) : TODAY; }\n" + grab(viewsSrc, "measureLast") + "\n" + grab(viewsSrc, "measureLine"), mx);
check("measure: with no measurement yet, a gentle suggestion to measure once a month", /פעם בחודש|בחודש מספיקה/.test(vm.runInContext("measureLine()", mx)));
vm.runInContext("ST.mem = { dsf: { best: 7, h: [{ v: 7, t: (TODAY - 40) * 86400000 }] }, grid: { best: 5, h: [{ v: 5, t: (TODAY - 3) * 86400000 }] } }", mx);
check("measure: the newest of the measures counts, a few days ago", vm.runInContext("measureLine()", mx) === "מדדתם לפני 3 ימים. מדידה אחת בחודש מספיקה.", vm.runInContext("measureLine()", mx));
vm.runInContext("ST.mem.grid.h[0].t = (TODAY - 31) * 86400000", mx);
check("measure: after a month, an offer to measure again", /לפני 31 ימים\. אם מתחשק, אפשר למדוד שוב/.test(vm.runInContext("measureLine()", mx)));
var memV = grab(viewsSrc, "VIEWS.mem = function ") || viewsSrc.slice(viewsSrc.indexOf("VIEWS.mem = function"), viewsSrc.indexOf("VIEWS.think = function"));
check("memory tab: digit span and the location sequence sit under ״מדידה״, with an honest description", /מדידה<\/h2>/.test(memV) && /הם לא אימון/.test(memV) && memV.indexOf('row("prac", "digits"') > memV.indexOf("מדידה</h2>") && memV.indexOf('row("prac", "grid"') > memV.indexOf("מדידה</h2>"));
check("memory tab: the records are still shown", /f\.best \|\| b\.best \? "שיא "/.test(memV) && /g\.best \? "שיא "/.test(memV));

/* ---------- "הטיות עליכם": your own decisions, pairs of versions on different days, and the measured effect ---------- */
var bmeSrc = fs.readFileSync(path.join(SRC, "biasme.js"), "utf8");
var bx = { Math: Math, Date: Date, JSON: JSON, TODAY: 21000, RANGE: D.RANGE, THINK: D.THINK };
vm.createContext(bx);
vm.runInContext(fs.readFileSync(path.join(SRC, "data_bias.js"), "utf8") + "\n" + ["clamp", "sig", "sum", "mean", "shuffle", "sample", "pick"].map(function (n) { return grab(core, n); }).join("\n") +
  "\nvar ST = { seen: {}, bme: { open: {}, res: [], seen: {}, nm: {} } }, STEPS = {}; function dayNum() { return TODAY; } function bankOK() { return function () { return true; }; }" +
  "\nvar FPS = RANGE.map(function (r, i) { return 'fp' + i; }); function contentIx() { return { r: FPS }; }\n" + bmeSrc, bx);
var BK = vm.runInContext("BME_KINDS", bx), BMEd = vm.runInContext("BME", bx), BI = vm.runInContext("BME_INFO", bx);
check("biases on you: six kinds, each with a name, a remedy and older questions to name it", BK.length === 6 && ["anchor", "sunk", "frame", "confirm", "plan", "inside"].every(function (k) { return BK.indexOf(k) >= 0 && BI[k] && BI[k].n && BI[k].tip && BI[k].q.length && BI[k].q.every(function (i) { return D.THINK[i] && D.THINK[i].t === "bias"; }); }));
check("biases on you: the naming question of each kind has that kind's name as its answer", ["anchor:עיגון", "sunk:עלות שקועה", "frame:מסגור", "confirm:הטיית אישוש", "plan:כשל התכנון"].every(function (x) { var p = x.split(":"); return BI[p[0]].q.every(function (i) { return D.THINK[i].o[D.THINK[i].a] === p[1]; }); }));
["sunk", "frame", "inside", "confirm", "plan"].forEach(function (k) {
  var L = BMEd[k] || [];
  check("biases on you: at least 8 items of kind " + k + ", with unique ids", L.length >= 8 && dups(L.map(function (x) { return x.id; })).length === 0, L.length);
});
var noB = [];
["sunk", "frame", "inside"].forEach(function (k) { BMEd[k].forEach(function (x) { if (!x.a || !x.b || x.a === x.b || /הטיה|הטיות/.test(x.a + x.b)) noB.push(k + ":" + x.id); }); });
BMEd.confirm.forEach(function (x) { if (/הטיה|הטיות/.test(x.q + x.o.join(" "))) noB.push("confirm:" + x.id); });
BMEd.plan.forEach(function (x) { if (/הטיה|הטיות/.test(x.q)) noB.push("plan:" + x.id); });
check("biases on you: two different versions of each paired decision, and no decision says there is a bias", !noB.length, noB.join(" "));
check("biases on you: every wording pair has both wordings in short", BMEd.frame.every(function (x) { return x.la && x.lb && x.la !== x.lb; }));
var badBase = BMEd.inside.filter(function (x) {
  var s = function (t) { var m = t.match(/נניח ש[^.]*\./); return m ? m[0] : null; };
  return !(x.base >= 0 && x.base <= 100 && x.base % 10 === 0) || !s(x.a) || s(x.a) !== s(x.b) || x.a.length <= x.b.length;
});
check("biases on you: the base rate is the same sentence in both versions, and only one version adds details", !badBase.length, badBase.map(function (x) { return x.id; }).join(" "));
/* the base rate in the text gives the chance in "base": "k מכל 10 ... נסגרות/מפסיקים/לא" means 100 - 10k, "רק אחד מכל 10 ... מתקבל" means 10 */
var baseTxt = { restaurant: [6, 1], startup: [9, 1], habit: [8, 1], kitchen: [7, 1], language: [9, 1], marathon: [3, 1], novel: [1, 0] };
var baseBad = Object.keys(baseTxt).filter(function (id) { var x = BMEd.inside.filter(function (y) { return y.id === id; })[0], b = baseTxt[id]; return !x || x.base !== (b[1] ? 100 - 10 * b[0] : 10 * b[0]); });
check("biases on you: the base rates were computed right from the text", !baseBad.length && BMEd.inside.filter(function (x) { return x.id === "promotion"; })[0].base === 20, baseBad.join(" "));
check("biases on you: which-check questions have four different options and an explanation", BMEd.confirm.every(function (x) { return x.o.length === 4 && dups(x.o).length === 0 && x.e; }));
var cLong = longestShare(BMEd.confirm.map(function (x) { return x.o; }), BMEd.confirm.map(function () { return 0; }));
check("biases on you: the useful check is rarely the longest option (<= 40%)", cLong <= .4, Math.round(cLong * 100) + "%");
check("biases on you: plans give three past times that appear in the text, and a unit", BMEd.plan.every(function (x) { return x.p.length === 3 && x.u && x.p.every(function (v) { return v > 0; }) && x.q.indexOf(x.p[0] + ", " + x.p[1] + " ו-" + x.p[2]) >= 0; }));
/* anchoring numbers sit on the chosen side of the answer, positive, and stay within 1-99 for percentages */
var pool = vm.runInContext("bmeAnchorPool()", bx), aBad = [];
check("biases on you: many range questions suit anchoring", pool.length >= 200, pool.length);
for (var ra = 0; ra < 3; ra++) pool.forEach(function (i) { [1, -1].forEach(function (dir) { var v = vm.runInContext("bmeAnchorVal(RANGE[" + i + "], " + dir + ")", bx); if (v != null && (!(v > 0) || (v - D.RANGE[i][2]) * dir <= 0 || (D.RANGE[i][3] === "%" && (v < 1 || v > 99)))) aBad.push(i); }); });
check("biases on you: every anchor is above or below the answer as chosen, positive, and a valid percentage", !aBad.length, aBad.slice(0, 5).join(","));
var aNull = 0; for (var rb = 0; rb < 200; rb++) if (!vm.runInContext("bmeAnchorStep()", bx)) aNull++;
check("biases on you: an anchoring question can always be made", aNull === 0);
/* pairs: the other version comes after at least two days, never before; plans mix kinds */
vm.runInContext("ST.bme = { open: { 'sunk:concert': { v: 'a', d: TODAY - 1, r: 5 } }, res: [], seen: {}, nm: {} }", bx);
var s1 = vm.runInContext("bmeStep('sunk')", bx);
check("biases on you: a pair is not completed the next day", s1 && s1.id !== "concert", JSON.stringify(s1));
vm.runInContext("ST.bme.open['sunk:concert'].d = TODAY - 3", bx);
var s2 = vm.runInContext("bmeStep('sunk')", bx);
check("biases on you: after two days or more, the other version of the same decision comes first", s2 && s2.id === "concert" && s2.v === "b", JSON.stringify(s2));
var p4 = vm.runInContext("bmePlan(4)", bx);
check("biases on you: a practice set has four decisions of four different kinds, the due pair among them", p4.length === 4 && dups(p4.map(function (x) { return x.k; })).length === 0 && p4.some(function (x) { return x.k === "sunk" && x.id === "concert"; }), p4.map(function (x) { return x.k; }).join(","));
var vA = 0; vm.runInContext("ST.bme = { open: {}, res: [], seen: {}, nm: {} }", bx); for (var rc = 0; rc < 400; rc++) if (vm.runInContext("bmeStep('frame').v", bx) === "a") vA++;
check("biases on you: a new pair starts with either version about half the time", vA / 400 > .4 && vA / 400 < .6, Math.round(vA / 4) + "%");
vm.runInContext("ST.bme.open = {}; BME.inside.forEach(function (x) { ST.bme.open['inside:' + x.id] = { v: 'a', d: TODAY, r: 50 }; })", bx);
check("biases on you: when every item waits for its other half, that kind sits out instead of repeating", vm.runInContext("bmeStep('inside')", bx) === null && vm.runInContext("bmePlan(6)", bx).every(function (x) { return x.k !== "inside"; }));
vm.runInContext("ST.bme = { open: {}, res: [{ k: 'sunk', e: null }, { k: 'sunk', e: 2 }, { k: 'sunk', e: 0 }, { k: 'anchor', e: .5 }, { k: 'anchor', e: .3 }, { k: 'anchor', e: .1 }, { k: 'anchor', e: -.1 }, { k: 'plan', e: -.2 }], seen: {}, nm: {} }", bx);
var SB = vm.runInContext("bmeStats()", bx);
check("biases on you: effects average only measured decisions, with the start and the latest", SB.sunk.all === 3 && SB.sunk.n === 2 && SB.sunk.m === 1 && Math.abs(SB.anchor.m - .2) < 1e-9 && Math.abs(SB.anchor.first - .4) < 1e-9 && Math.abs(SB.anchor.last - 0) < 1e-9 && SB.plan.first === null);
check("biases on you: old states get an empty record", /bme: \{ open: \{\}, res: \[\], seen: \{\}, nm: \{\} \}/.test(core));
check("biases on you: the practice and the daily session use decisions, the older questions only name them", /bias: \{ t: "הטיות עליכם"[^\n]*bmePlan\(4\)/.test(viewsSrc) && /function thinkOne\(t\) \{ return t === "bias" \? \(bmePlan\(1\)\[0\]/.test(viewsSrc) && !/nThink\(pickThinkType/.test(grab(viewsSrc, "buildDaily")));
check("biases on you: the decision is labelled neutrally, without the word bias", /kicker\("bias", "החלטה שלכם"\)/.test(bmeSrc));

/* ---------- what you remember of what you read, and open recall in place of choosing among four ---------- */
var rx = { Math: Math };
vm.createContext(rx);
vm.runInContext(fs.readFileSync(path.join(SRC, "data_read.js"), "utf8") + ";this.R = READS; this.K = READ_KINDS;", rx);
var RD = rx.R, memSrc = fs.readFileSync(path.join(SRC, "mem.js"), "utf8");
check("reading: about 30 short texts with unique ids and titles", RD.length >= 30 && dups(RD.map(function (r) { return r.id; })).length === 0 && dups(RD.map(function (r) { return r.t; })).length === 0, RD.length);
var rdBad = RD.filter(function (r) { var w = r.x.split(/\s+/).length; return !rx.K[r.k] || w < 50 || w > 130 || !r.g || r.g.length > 160 || !(r.w && r.w[0] && r.w[1]) || !(r.d && r.d[0] && r.d[1]) || !/\?״?$/.test(r.w[0]); });
check("reading: every text is short (50-130 words), with the point in one sentence, a why question and a detail question", !rdBad.length, rdBad.map(function (r) { return r.id + ":" + r.x.split(/\s+/).length; }).join(" "));
var kinds = {}; RD.forEach(function (r) { kinds[r.k] = (kinds[r.k] || 0) + 1; });
check("reading: explanations, instructions and research findings, at least 8 of each", ["ex", "how", "res"].every(function (k) { return kinds[k] >= 8; }), JSON.stringify(kinds));
check("reading: the why questions ask why", RD.every(function (r) { return /^למה|למה /.test(r.w[0]); }));
check("reading: research findings name who found them, with a year", RD.filter(function (r) { return r.k === "res"; }).every(function (r) { return /\(\d{4}\)|ב-\d{4}/.test(r.x); }));
check("reading: the old stories stay in the bank, and no longer come up in practice or in the daily session", D.STORIES.length >= 60 && !/STORIES/.test(grab(viewsSrc, "buildDaily")) && !/storyRead|storyQ/.test(viewsSrc));
check("reading: the daily drill rotation has the reading drill in place of the story", /var DRILLS = \["words", "read", "pegs", "palace", "chunk"\]/.test(viewsSrc));
check("open recall: pegs, the memory palace and yesterday's pairs no longer choose among four", ["STEPS.pegs", "STEPS.palace", "STEPS.pairsRecall"].every(function (n) { var i = memSrc.indexOf(n + " = function"), j = memSrc.indexOf("\nSTEPS.", i + 10); var body = memSrc.slice(i, j < 0 ? undefined : j); return i >= 0 && /recallSeq\(/.test(body) && !/mcqSeq\(|optsWith\(/.test(body); }));
check("open recall: answers are shown only after trying, then rated as in the spaced repetition", /data-show>/.test(grab(memSrc, "recallSeq")) && /score \+= g \/ 2/.test(grab(memSrc, "recallSeq")) && /\[0, "לא זכרתי"\], \[1, "בערך"\], \[2, "זכרתי"\]/.test(memSrc));
check("open recall: results are marked as open recall, so they can be told apart from the older multiple choice", (memSrc.match(/r: 1, t: Date\.now\(\)/g) || []).length === 3);

/* ---------- permanent question references (ids.js) and content fixes ---------- */
var ix = { console: console, Math: Math, Date: Date, JSON: JSON };
ix.lessonById = function (id) { return ix.LESSONS.filter(function (l) { return l.id === id; })[0]; };
ix.calPts = function (e) { return e.ok ? 7 : -7; }; ix.dayNum = function () { return 100; };
vm.createContext(ix);
vm.runInContext(dataFiles.map(function (f) { return fs.readFileSync(path.join(SRC, f), "utf8"); }).join("\n") + "\n" + fs.readFileSync(path.join(SRC, "ids.js"), "utf8") +
  "\n;this.LESSONS = LESSONS; this.I = { contentIx: contentIx, ixRemap: ixRemap, ixFixes: ixFixes, ixPrepare: ixPrepare, fpOf: fpOf, ixFixesAllDone: ixFixesAllDone, BIN: BIN, RANGE: RANGE, THINK: THINK, IX_BASE: IX_BASE, CONTENT_FIXES: CONTENT_FIXES, ITEM_ALIAS: ITEM_ALIAS };", ix);
var I = ix.I, CUR = I.contentIx(), BANKS = ["r", "b", "th", "f", "st", "by"];
function clone(o) { return JSON.parse(JSON.stringify(o)); }
BANKS.forEach(function (b) { check("fingerprints are unique in bank " + b, dups(CUR[b]).length === 0, dups(CUR[b]).slice(0, 3).join(",")); });
Object.keys(CUR.l).forEach(function (id) { check("fingerprints are unique in lesson " + id, dups(CUR.l[id]).length === 0); });
BANKS.forEach(function (b) { check("v3.5 base order is complete for bank " + b, typeof I.IX_BASE[b] === "string" && I.IX_BASE[b].split(",").length <= CUR[b].length); });

/* the lock: every question in the last accepted snapshot must still be found (by text, or through ITEM_ALIAS).
   After a deliberate removal or rewording, run: node tests/test_data.js --accept-ids */
var LOCK = path.join(__dirname, "content_ids.json"), aliasOf = {};
Object.keys(I.ITEM_ALIAS).forEach(function (b) { aliasOf[b] = {}; I.ITEM_ALIAS[b].forEach(function (p) { aliasOf[b][I.fpOf(p[0])] = I.fpOf(p[1]); }); });
function resolves(b, fp, list) { for (var k = 0; k < 8 && fp; k++) { if (list.indexOf(fp) >= 0) return true; fp = aliasOf[b] && aliasOf[b][fp]; } return false; }
if (process.argv.indexOf("--accept-ids") >= 0) { fs.writeFileSync(LOCK, JSON.stringify(CUR.packed) + "\n"); console.log("content_ids.json updated"); }
var lock = JSON.parse(fs.readFileSync(LOCK, "utf8"));
BANKS.forEach(function (b) {
  var gone = String(lock[b] || "").split(",").filter(function (fp) { return fp && !resolves(b, fp, CUR[b]); });
  check("no question left bank " + b + " without notice (see content_ids.json)", !gone.length, gone.length + " missing");
});
Object.keys(lock.l || {}).forEach(function (id) {
  var gone = String(lock.l[id] || "").split(",").filter(function (fp) { return fp && !resolves("l", fp, CUR.l[id] || []); });
  check("no block left lesson " + id + " without notice (see content_ids.json)", !gone.length, gone.length + " missing");
});

/* remapping: a state saved against an older order follows its questions */
function st0() { return { v: 1, log: [], seen: {}, srs: {}, flags: { r: [], b: [] }, reports: [] }; }
var S = st0(); S.ix = clone(CUR.packed); S.seen.r = [1, 2]; S.srs["r:5"] = { d: 1 };
var rp = I.ixRemap(S);
check("remap: a state saved with the current order is left as it is", rp.moved === 0 && rp.lost === 0 && S.seen.r.join() === "1,2" && S.srs["r:5"]);
S = st0(); S.seen.b = [3, 4]; S.srs["b:9"] = { d: 1 }; S.log.push({ k: "p", s: "il", i: 12, ok: 1, p: .8 });
rp = I.ixRemap(S);
check("remap: a v3.5 state (no fingerprints) keeps its positions", rp.moved === 0 && rp.lost === 0 && S.seen.b.join() === "3,4" && S.srs["b:9"] && S.log[0].i === 12 && S.ix && S.ix.v === 1);
/* an older order: one question that no longer exists sat at position 5 of RANGE, so later ones were one further */
var oldR = CUR.r.slice(); oldR.splice(5, 0, "gone00");
var oldB = CUR.b.slice(); var hb = oldB.splice(0, 1)[0]; oldB.push(hb);   /* BIN: the first question used to be last */
var oldIx = clone(CUR.packed); oldIx.r = oldR.join(","); oldIx.b = oldB.join(",");
var c1 = CUR.l.c1.slice(); c1.unshift("tip000"); oldIx.l.c1 = c1.join(",");   /* lesson c1 used to start with an extra block */
var t2 = CUR.th.slice(); t2.splice(0, 0, "th0000"); oldIx.th = t2.join(",");
S = st0(); S.ix = oldIx;
S.seen.r = [3, 5, 6, 400]; S.srs["r:6"] = { d: 1 }; S.srs["r:5"] = { d: 2 }; S.flags.r = [400]; S.reports = [{ b: "r", i: 400 }, { b: "r", i: 5 }];
S.seen.b = [oldB.length - 1, 0]; S.srs["b:" + (oldB.length - 1)] = { d: 3 };
S.srs["l:c1:3"] = { d: 4 }; S.srs["l:c1:0"] = { d: 5 };
S.log = [{ k: "r", s: "il", i: 6, ok: 1, w: .2 }, { k: "p", s: "sci", i: oldB.length - 1, ok: 0, p: .9 }, { k: "t", s: "prob", i: 4, ok: 1 }, { k: "t", s: "prob", g: 1, ok: 1 },
  { k: "r", s: "fermi", ok: 1, w: .3 }, { k: "r", s: "il", i: 5, ok: 0, w: .1 }];
rp = I.ixRemap(S);
check("remap: seen lists follow their questions", S.seen.r.join() === "3,5,399" && S.seen.b.join() === "0,1", S.seen.r.join() + " / " + S.seen.b.join());
check("remap: spaced-repetition cards follow their questions", S.srs["r:5"] && S.srs["r:5"].d === 1 && !S.srs["r:6"] && S.srs["b:0"] && S.srs["b:0"].d === 3, Object.keys(S.srs).join(","));
check("remap: a card of a question that no longer exists is dropped", Object.keys(S.srs).filter(function (k) { return k[0] === "r"; }).length === 1);
check("remap: lesson cards follow their block", S.srs["l:c1:2"] && S.srs["l:c1:2"].d === 4 && !S.srs["l:c1:3"] && !S.srs["l:c1:0"], Object.keys(S.srs).join(","));
check("remap: flags and reports follow, a report on a removed question is dropped", S.flags.r.join() === "399" && S.reports.length === 1 && S.reports[0].i === 399);
check("remap: logged answers follow their questions", S.log[0].i === 5 && S.log[1].i === 0 && S.log[2].i === 3 && S.log[3].i == null && S.log[4].i == null);
check("remap: an answer to a removed question stays, without a position", S.log.length === 6 && S.log[5].i == null && S.log[5].ok === 0);
check("remap: the state gets the current fingerprints", S.ix.r === CUR.packed.r && S.ix.b === CUR.packed.b && rp.lost >= 3);
/* a reworded question (ITEM_ALIAS) keeps its history */
var heartNew = "body|רוב הלב נמצא משמאל לקו האמצע של הגוף.", heartOld = "body|הלב נמצא בצד שמאל של בית החזה.";
var hi = CUR.b.indexOf(I.fpOf(heartNew)), ob = CUR.b.slice(); ob[hi] = I.fpOf(heartOld); ob.splice(2, 0, "new000");
S = st0(); S.ix = clone(CUR.packed); S.ix.b = ob.join(","); S.srs["b:" + (hi + 1)] = { d: 7 };
I.ixRemap(S);
check("remap: a reworded question (ITEM_ALIAS) keeps its cards", hi >= 0 && S.srs["b:" + hi] && S.srs["b:" + hi].d === 7, "heart at " + hi);

/* content fixes */
var fr = CUR.b.indexOf(I.fpOf("world|המהפכה הצרפתית פרצה לפני מלחמת העצמאות של ארצות הברית."));
check("fix targets exist in the content", fr >= 0 && hi >= 0 && I.BIN[fr][2] === false && I.BIN[hi][2] === true);
S = st0(); S.ix = clone(CUR.packed);
S.log = [{ k: "p", s: "world", i: fr, p: .9, ok: 0, cp: -9 }, { k: "p", s: "world", i: fr, p: .8, ok: 1, cp: 3 }, { k: "p", s: "body", i: hi, p: .7, ok: 0 }, { k: "p", s: "body", i: hi, p: .6, ok: 1 }, { k: "p", s: "il", i: 1, p: .9, ok: 0 }];
S.srs["b:" + fr] = { d: 1 }; S.srs["b:" + hi] = { d: 1 };
var fx = I.ixFixes(S);
check("fix: answers to the wrong statement are regraded", S.log[0].ok === 1 && S.log[1].ok === 0 && S.log[0].cp === 7 && S.log[1].cp === -7 && fx.flip === 2);
check("fix: answers to the ambiguous statement stop counting", S.log.length === 3 && !S.log.some(function (e) { return e.i === hi && e.s === "body"; }) && fx.void === 2);
check("fix: the review card of a regraded statement follows the new grades", !!S.srs["b:" + fr] && !S.srs["b:" + hi]);
var again = I.ixFixes(S);
check("fix: each fix runs once per state", again.n === 0 && S.log[0].ok === 1 && S.log.length === 3);
S = st0(); S.ix = clone(CUR.packed); S.log = [{ k: "p", s: "world", i: fr, p: .7, ok: 0 }]; S.srs["b:" + fr] = { d: 1 }; I.ixFixes(S);
check("fix: a card made by a wrong grade is removed", S.log[0].ok === 1 && !S.srs["b:" + fr]);
S = st0(); S.ix = clone(CUR.packed); S.fixes = I.ixFixesAllDone(); S.log = [{ k: "p", s: "world", i: fr, p: .9, ok: 1 }];
check("fix: a state made by this version is not changed", I.ixFixes(S).n === 0 && S.log[0].ok === 1);
check("fix ids are unique", dups(I.CONTENT_FIXES.map(function (f) { return f.id; })).length === 0);

/* upgrading a v3.6 state: two statements were reworded in the content audit */
var mbNew = "world|מונט בלאן גבוה יותר מהר אלברוס.", arNew = "sci|ארגון הוא הגז השלישי בשכיחותו באוויר.";
var mbi = CUR.b.indexOf(I.fpOf(mbNew)), ari = CUR.b.indexOf(I.fpOf(arNew)), o36 = CUR.b.slice();
o36[mbi] = I.fpOf("world|מונט בלאן הוא ההר הגבוה באירופה."); o36[ari] = I.fpOf("sci|ארגון הוא הגז השלישי בנפיצותו באוויר.");
S = st0(); S.ix = clone(CUR.packed); S.ix.b = o36.join(","); S.fixes = { "2026-12-08-french-revolution": 1, "2026-12-08-heart": 1 };
S.log = [{ k: "p", s: "world", i: mbi, p: .9, ok: 1 }, { k: "p", s: "sci", i: ari, p: .8, ok: 1 }]; S.srs["b:" + ari] = { d: 1 };
var up = I.ixPrepare(S);
check("upgrade from v3.6: the reworded argon statement keeps its answers and card", mbi >= 0 && ari >= 0 && S.log.length === 1 && S.log[0].i === ari && S.srs["b:" + ari] && up.ix.lost === 0);
check("upgrade from v3.6: old answers to the ambiguous Mont Blanc statement stop counting, once", up.fx.void === 1 && I.ixFixes(S).n === 0);

/* a statement's explanation must not contradict its answer */
var contra = [];
D.BIN.forEach(function (b, i) {
  var n = String(b[3] || "").trim();
  if (b[2] && /^(להפך|לא נכון|זה לא נכון|מיתוס|זה מיתוס|זו אגדה|טעות נפוצה)/.test(n)) contra.push("B" + i);
  if (!b[2] && /^(נכון[.,:! ]|כן[.,:! ]|אכן|זה נכון)/.test(n)) contra.push("B" + i);
});
check("statements: no explanation contradicts its answer", !contra.length, contra.slice(0, 5).join(","));

/* ---------- range answers: honest window, typed values, accepted ranges ---------- */
var stepsSrc = fs.readFileSync(path.join(SRC, "steps.js"), "utf8");
vm.runInContext(["clamp", "sig", "niceStep", "group", "trimz"].map(function (n) { return grab(core, n); }).join("\n") + "\n" +
  ["rwLim", "rwClamp", "honestWindow", "rwFit", "parseNum", "numTxt", "accOf", "rangeHit"].map(function (n) { return grab(stepsSrc, n); }).join("\n") +
  "\nvar RW_OUT = 0.3, ACC_IDX = null; this.RW = { honestWindow: honestWindow, rwFit: rwFit, rwLim: rwLim, parseNum: parseNum, accOf: accOf, rangeHit: rangeHit, RANGE_ACC: RANGE_ACC };", ix);
var RW = ix.RW, outN = 0, totN = 0, limBad = [], spanBad = [], Y = new Date().getFullYear();
for (var rr = 0; rr < 12; rr++) D.RANGE.forEach(function (r, i) {
  var w = RW.honestWindow(r[4], r[5], r[2], r[6], r[3]); totN++;
  if (!(r[2] >= w[0] && r[2] <= w[1])) outN++;
  if ((r[6] === "log" && w[0] <= 0) || (r[6] !== "log" && r[4] >= 0 && w[0] < -1e-9) || (r[3] === "%" && r[5] <= 100 && w[1] > 100 + 1e-9) || (r[6] === "y" && r[5] <= Y && w[1] > Y)) limBad.push(i);
  var sp = r[6] === "log" ? Math.log(w[1] / w[0]) / Math.log(r[5] / r[4]) : (w[1] - w[0]) / (r[5] - r[4]);
  if (Math.abs(sp - 1) > (r[6] === "log" ? .15 : .001)) spanBad.push(i);
});
check("range window: the answer is outside the shown window in a fair share of showings (20%-45%)", outN / totN >= .2 && outN / totN <= .45, Math.round(outN / totN * 100) + "%");
check("range window: natural limits are kept (positive, 0-100%, no future years)", !limBad.length, limBad.slice(0, 5).join(","));
check("range window: the window keeps the item's own span", !spanBad.length, spanBad.slice(0, 5).join(","));
var fw = RW.rwFit([10, 100], [5, 50], RW.rwLim({ min: 1, max: 10, scale: "lin" }, ""));
check("range window: fitting moves the window to show a value outside it", fw[0] <= 5 && fw[1] >= 50 && fw[0] >= 0);
check("typed numbers: commas, spaces and decimals are read; text is refused",
  RW.parseNum("1,234") === 1234 && RW.parseNum(" 2.5 ") === 2.5 && RW.parseNum("−3") === -3 && isNaN(RW.parseNum("abc")) && isNaN(RW.parseNum("1.2.3")) && RW.parseNum(".5") === .5);
var accBad = [], accMiss = [];
RW.RANGE_ACC.forEach(function (a) {
  var k = CUR.r.indexOf(I.fpOf(a[0])); if (k < 0) { accMiss.push(a[0]); return; }
  var r = D.RANGE[k]; if (!(a[1] < a[2] && a[1] <= r[2] && r[2] <= a[2])) accBad.push(k);
});
check("accepted ranges: every entry matches a range question", !accMiss.length, accMiss.slice(0, 3).join(" / "));
check("accepted ranges: low < high, and the answer lies inside", !accBad.length, accBad.join(","));
check("accepted ranges: no question listed twice", dups(RW.RANGE_ACC.map(function (a) { return a[0]; })).length === 0);
var bl = CUR.r.indexOf(I.fpOf("body|כמה פעמים בדקה ממצמץ אדם, בממוצע?")), blr = D.RANGE[bl];
check("accepted ranges: a range that overlaps the accepted range is a hit, one beyond it is not",
  bl >= 0 && RW.rangeHit(blr, bl, [17, 30]) && RW.rangeHit(blr, bl, [5, 11]) && !RW.rangeHit(blr, bl, [21, 40]) && !RW.rangeHit(D.RANGE[0], 0, [1940, 1947]) && RW.rangeHit(D.RANGE[0], 0, [1940, 1950]));

/* a range question's explanation must not give a different number of the same size than its answer */
var MAG = { "אלף": 1e3, "מיליון": 1e6, "מיליארד": 1e9, "טריליון": 1e12 };
var NUM_OK = ["life|כמה מסעים אפשריים שונים יש ללבן במסע הראשון בשחמט?", "body|לפי הנוסחה המקובלת, מה הדופק המרבי של אדם בן 20?", "sci|כמה דקות יכול להימשך ליקוי חמה מלא במקום אחד, לכל היותר?", "sci|כמה זמן לוקח לאור השמש להגיע לכדור הארץ, בדקות?"];
function noteNums(s) {
  s = String(s).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/([א-ת])-(?=\d)/g, "$1 ");
  var out = [], re = /(\d+(?:\.\d+)?)(?:\s*(אלף|מיליון|מיליארד|טריליון))?/g, m;
  while ((m = re.exec(s))) { out.push(+m[1]); if (m[2]) out.push(+m[1] * MAG[m[2]]); }
  return out;
}
var numBad = [];
D.RANGE.forEach(function (r, i) {
  if (NUM_OK.indexOf(r[0] + "|" + r[1]) >= 0) return;
  var a = Math.abs(r[2]), ns = noteNums(r[7]); if (!a) return;
  if (ns.some(function (n) { return Math.abs(n - a) <= a * .03 + 1e-9; })) return;
  var t = String(r[7]).replace(/(\d),(?=\d{3}\b)/g, "$1").replace(/([\u05d0-\u05ea])-(?=\d)/g, "$1 "), rg = /(\d+(?:\.\d+)?)%?\s*(?:עד|ועד|–)\s*(?:כ\s*)?(\d+(?:\.\d+)?)(?:\s*(אלף|מיליון|מיליארד|טריליון))?/g, m2;
  while ((m2 = rg.exec(t))) { var f = m2[3] ? MAG[m2[3]] : 1; if ((+m2[1] <= a && a <= +m2[2]) || (+m2[1] * f <= a && a <= +m2[2] * f)) return; }
  if (ns.some(function (n) { return n / a >= .6 && n / a <= 1.6 && !(r[6] === "y" && Math.abs(n - a) > 3); })) numBad.push("R" + i);
});
check("range questions: no explanation gives a different number than the answer", !numBad.length, numBad.slice(0, 6).join(","));

/* ---------- pastcasting: real questions, as they looked on a date ---------- */
var PST = ctx.PAST, PCAT = ctx.PAST_CATS, pBad = [], pYes = 0, pHind = [];
PST.forEach(function (p, i) {
  var dy = +String(p.d).slice(0, 4);
  if (!PCAT[p.c] || !/^20\d\d-(0[1-9]|1[0-2])$/.test(p.d) || (p.y !== 0 && p.y !== 1) || !/\?$/.test(p.q) || !p.x || !p.e || (p.m != null && typeof p.m !== "string") || dy >= Y) pBad.push(i);
  if (p.y) pYes++;
  /* no hindsight: the background mentions no year more than two years after its date, and the question asks about its own time or later */
  var xy = (p.x.match(/\b(19|20)\d\d\b/g) || []).map(Number), qy = (p.q.match(/\b(19|20)\d\d\b/g) || []).map(Number);
  if (xy.some(function (y) { return y > dy + 2; }) || (qy.length && !qy.some(function (y) { return y >= dy; }))) pHind.push(i);
});
check("pastcasting: every item has a topic, a date, a yes/no outcome, a background and an explanation", !pBad.length, pBad.slice(0, 6).join(","));
check("pastcasting: at least 60 questions", PST.length >= 60, PST.length);
check("pastcasting: questions are unique by date and wording", dups(PST.map(function (p) { return p.d + "|" + p.q; })).length === 0);
check("pastcasting: outcomes are balanced (35%-65% yes)", pYes / PST.length >= .35 && pYes / PST.length <= .65, Math.round(pYes / PST.length * 100) + "%");
check("pastcasting: no background looks past its own date", !pHind.length, pHind.slice(0, 6).join(","));
check("pastcasting: every topic is used", Object.keys(PCAT).every(function (c) { return PST.some(function (p) { return p.c === c; }); }));

/* ---------- multiple choice with confidence, made from range questions ---------- */
var choiceSrc = fs.readFileSync(path.join(SRC, "choice.js"), "utf8");
vm.runInContext(["fmtAns", "shuffle"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + ["sigOf", "roundSig", "mcqOpts"].map(function (n) { return grab(choiceSrc, n); }).join("\n") +
  "\nthis.MC = { mcqOpts: mcqOpts, roundSig: roundSig, sigOf: sigOf };", ix);
var MC = ix.MC, mcOK = 0, mcBad = [], mcPos = [0, 0, 0, 0], mcN = 0, mcExact = 0;
function sigN(v) { return MC.sigOf(v); }
D.RANGE.forEach(function (r, i) {
  var any = false;
  for (var k = 0; k < 6; k++) {
    var o = MC.mcqOpts(r, i); if (!o) continue; any = true; mcN++;
    var acc = RW.accOf(i), pos = o.indexOf(r[2]);
    if (o.length !== 4 || pos < 0 || dups(o.map(String)).length || o.some(function (v, j) { return v < r[4] || v > r[5] || (j && v <= o[j - 1]) || (v !== r[2] && acc && v >= acc[0] && v <= acc[1]); })) mcBad.push(i);
    mcPos[pos]++;
    var sg = o.map(sigN), mx = Math.max.apply(null, sg); if (sg[pos] === mx && sg.filter(function (x) { return x === mx; }).length === 1 && r[6] !== "y") mcExact++;
  }
  if (any) mcOK++;
});
check("multiple choice: most range questions can be asked this way (>= 90%)", mcOK / D.RANGE.length >= .9, Math.round(mcOK / D.RANGE.length * 100) + "%");
check("multiple choice: four distinct options in order, inside the scale, wrong ones outside the accepted range", !mcBad.length, mcBad.slice(0, 6).join(","));
check("multiple choice: the right answer's place is close to even (each 18%-32%)", mcPos.every(function (c) { return c / mcN >= .18 && c / mcN <= .32; }), mcPos.map(function (c) { return Math.round(c / mcN * 100) + "%"; }).join(" "));
check("multiple choice: the right answer is rarely the only 'exact looking' number (<= 30%)", mcExact / mcN <= .3, Math.round(mcExact / mcN * 100) + "%");
var gameSrc = fs.readFileSync(path.join(SRC, "game.js"), "utf8"), gx = { Math: Math };
vm.createContext(gx); vm.runInContext(grab(gameSrc, "calPts") + "\nthis.calPts = calPts;", gx);
check("multiple choice points: a 25% guess scores 0 either way, 99% right scores near 25, 99% wrong is negative",
  gx.calPts({ k: "q", p: .25, ok: 1, n: 4 }) === 0 && gx.calPts({ k: "q", p: .25, ok: 0, n: 4 }) === 0 && gx.calPts({ k: "q", p: .99, ok: 1, n: 4 }) >= 24 && gx.calPts({ k: "q", p: .99, ok: 0, n: 4 }) < -20);
/* expected points are highest when the stated confidence is the true chance of being right (a proper score) */
var properOK = [.25, .5, .7, .9].every(function (q) {
  function ev(p) { return q * gx.calPts({ k: "q", p: p, ok: 1, n: 4 }) + (1 - q) * gx.calPts({ k: "q", p: p, ok: 0, n: 4 }); }
  return [.25, .5, .7, .9, .99].every(function (p) { return ev(q) >= ev(p) - 1; });
});
check("multiple choice points: honest confidence earns the most on average", properOK);
var idsSrc = fs.readFileSync(path.join(SRC, "ids.js"), "utf8"), lb = { CATS: D.CATS };
vm.createContext(lb); vm.runInContext(grab(idsSrc, "logBank") + "\nthis.logBank = logBank;", lb);
check("saved answers point at the right bank: multiple choice at range questions, pastcasting at its own bank",
  lb.logBank({ k: "q", s: "sci", i: 3 }) === "r" && lb.logBank({ k: "p", s: "past", i: 2 }) === "pc" && lb.logBank({ k: "p", s: "sci", i: 2 }) === "b" && lb.logBank({ k: "p", s: "own", i: 2 }) === null);

/* ---------- daily challenge: one result a day, partial runs, streaks, share text ---------- */
var chSrc = fs.readFileSync(path.join(SRC, "challenge.js"), "utf8"), chx = { Math: Math, Date: Date, TODAY: 20000 };
vm.createContext(chx);
vm.runInContext("var ST = { log: [], chal: { res: [], cur: null } }; function dayNum() { return TODAY; } function save() {} function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); } function mean(a) { return a.length ? sum(a) / a.length : 0; } function signed(v) { v = Math.round(v); return (v > 0 ? \"+\" : v < 0 ? \"−\" : \"\") + Math.abs(v); }\n" +
  "var CHAL_PAT = [\"r\", \"b\", \"r\", \"q\", \"r\", \"b\", \"r\"];\n" +
  ["chalState", "chalToday", "chalStreak", "chalBest", "chalAvg", "chalFinalize", "chalShareText"].map(function (n) { return grab(chSrc, n); }).join("\n"), chx);
function chRun(cps, kinds, oks, t0) {
  chx.ST.chal.cur = { d: chx.TODAY, t0: t0, n: 7 };
  cps.forEach(function (cp, i) { chx.ST.log.push({ k: kinds[i], ok: oks[i], cp: cp, t: t0 + 1 + i, dc: 1 }); });
  return vm.runInContext("chalFinalize()", chx);
}
var K7 = ["r", "p", "r", "q", "r", "p", "r"];
chx.ST.log.push({ k: "r", ok: 1, cp: 20, t: 5 });  /* an answer from before the challenge, not part of it */
var ch1 = chRun([18, 22, -30, 10, 5, -40, 16], K7, [1, 1, 0, 1, 1, 0, 1], 100);
check("challenge: the score is the sum of the 7 answers' points, with a mark for each", ch1 && ch1.pts === 1 && ch1.m === "ggryyrg" && ch1.a === 7 && chx.ST.chal.cur === null, ch1 && ch1.pts + " " + ch1.m);
check("challenge: hits are counted by kind (ranges, statements, multiple choice)", ch1.R.join() === "3,4" && ch1.B.join() === "1,2" && ch1.Q.join() === "1,1");
check("challenge: a second result on the same day is not recorded", (chRun([25, 25, 25, 25, 25, 25, 25], K7, [1, 1, 1, 1, 1, 1, 1], 200) === null) && chx.ST.chal.res.length === 1);
chx.TODAY = 20001; chx.ST.log = [];
var ch2 = chRun([12, -5, 20], ["r", "p", "r"], [1, 0, 1], 300);
check("challenge: left halfway, the answers given count and the rest are marked unanswered", ch2 && ch2.a === 3 && ch2.m === "yrg----" && ch2.pts === 27, ch2 && ch2.m);
chx.TODAY = 20002; chx.ST.chal.cur = { d: 20002, t0: 400, n: 7 };
check("challenge: left before the first answer, it is not counted", vm.runInContext("chalFinalize()", chx) === null && chx.ST.chal.res.length === 2 && chx.ST.chal.cur === null);
check("challenge streak: yesterday's challenge keeps the streak alive until today's is done", vm.runInContext("chalStreak()", chx) === 2);
chx.TODAY = 20004;
check("challenge streak: a missed day starts it over", vm.runInContext("chalStreak()", chx) === 0);
check("challenge: best and average skip the result being compared", vm.runInContext("chalBest(ST.chal.res[1])", chx) === 1 && vm.runInContext("chalBest()", chx) === 27 && vm.runInContext("chalAvg(7)", chx) === 14);
chx.TODAY = 20001;
var shTxt = vm.runInContext("chalShareText(ST.chal.res[1])", chx);
check("challenge share text: date, one square per question, points, ranges and streak", /אתגר היום/.test(shTxt) && (shTxt.match(/🟩|🟨|🟥|⬜/gu) || []).length === 7 && /\+27 נקודות כיול/.test(shTxt) && /טווחים 2\/2/.test(shTxt), shTxt.replace(/\n/g, " | "));
check("challenge: every saved state gets an empty challenge record", /chal: \{ res: \[\], cur: null \}/.test(core));

/* ---------- remembering people: cues, saving, fading, numbers, deleting ---------- */
var pplSrc = fs.readFileSync(path.join(SRC, "people.js"), "utf8"), px = { Math: Math, Date: Date, String: String, TODAY: 21000 };
vm.createContext(px);
vm.runInContext("var ST = { srs: {}, people: { list: [] } }; function dayNum() { return TODAY; } function save() {} function award() {} function touchDay() {} function checkAch() {} function setTimeout() {}" +
  " function esc(s) { return String(s); } function rnd(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); } function sum(a) { return a.reduce(function (s, x) { return s + x; }, 0); }" +
  " function srsAdd(id) { if (!ST.srs[id]) ST.srs[id] = { d: dayNum() + 1, s: 1, n: 0, l: 0 }; }\n" +
  pplSrc.slice(pplSrc.indexOf("var PPL_CTX"), pplSrc.indexOf("/* ---------- the numbers ---------- */")) + "\n" +
  ["pplReviews", "pplRec7", "pplMoment", "pplLevel", "pplDraft", "pplSave", "pplDelete", "pplDeleteFact"].map(function (n) { return grab(pplSrc, n); }).join("\n") +
  "\nthis.T = { draft: function (m, o, pid) { pplDraft(m, pid); for (var k in o) PD[k] = o[k]; return pplSave(); } };", px);
var PT = px.T;
check("people: a new person needs a name", PT.draft("new", { n: "  ", ctx: "work" }) === "חסר שם." && px.ST.people.list.length === 0);
check("people: a new person needs a cue (where you met, or one detail), since it stands in for the face", /לפחות/.test(PT.draft("new", { n: "נועה" })) && px.ST.people.list.length === 0);
var e1 = PT.draft("new", { n: "נועה", ctx: "family", cx: "בחתונה של בן הדוד", ft: "משקפיים אדומות", q1: "נועה קירל", s: 1, kk: 1 });
var P1 = px.ST.people.list[0], F1 = P1 && P1.facts[0];
check("people: saving a new person makes one name card, due tomorrow", e1 === null && F1 && F1.k === "name" && F1.v === "נועה" && px.ST.srs["pp:" + P1.id + ":" + F1.id] && px.ST.srs["pp:" + P1.id + ":" + F1.id].d === 21001);
check("people: the link is kept, and the moment check is recorded", /נועה קירל/.test(F1.hk) && P1.rt.s === 1 && P1.rt.k === 1);
check("people: the name card is asked from a cue, without the name", vm.runInContext("pplCue(ST.people.list[0])", px) === "ממשפחה: בחתונה של בן הדוד. פרט בולט: משקפיים אדומות" && !/נועה/.test(vm.runInContext("pplCue(ST.people.list[0]) + pplQuestion(ST.people.list[0], ST.people.list[0].facts[0])", px)));
check("people: a detail needs a kind and a value", /בחרו/.test(PT.draft("known", {}, P1.id)) && /כתבו/.test(PT.draft("known", { k: "job" }, P1.id)));
var e2 = PT.draft("known", { k: "job", v: "מורה למתמטיקה", hk: "כמו המורה שלי בתיכון" }, P1.id);
check("people: a detail about someone on the list becomes its own card, asked from the name", e2 === null && P1.facts.length === 2 && vm.runInContext("pplQuestion(ST.people.list[0], ST.people.list[0].facts[1])", px) === "מה העבודה של נועה?");
check("people: the name cannot be added twice for the same person", /כבר/.test(PT.draft("known", { k: "name", ft: "צחוק רם" }, P1.id)));
var e3 = PT.draft("known", { n: "יוסי", ctx: "neigh", cx: "השכן מהקומה השלישית", k: "other", lab: "שם הכלב", v: "רקס" });
var P2 = px.ST.people.list[1];
check("people: someone new to the list can come with a forgotten detail", e3 === null && P2 && P2.via === "known" && vm.runInContext("pplQuestion(ST.people.list[1], ST.people.list[1].facts[0])", px) === "מה שם הכלב של יוסי?");
check("people: the questions fade: three at first", vm.runInContext("pplLevel()", px) === 0);
for (var pi = 0; pi < 9; pi++) PT.draft("new", { n: "אדם " + pi, ctx: "work", s: pi % 2, kk: 1 });
check("people: two questions after three people met, while recall after a week is not yet good", vm.runInContext("pplLevel()", px) === 1);
px.ST.people.list.forEach(function (p) { (p.facts || []).forEach(function (f) { f.h = [[1, 2, 8], [2, 2, 10], [3, 1, 2]]; }); });
check("people: recall after a week counts only retrievals 7 days or more after the previous one", Math.abs(vm.runInContext("pplRec7()", px) - 1) < 1e-9);
check("people: one question once 10 people were met and 70% come back after a week", vm.runInContext("pplLevel()", px) === 2);
var MM = vm.runInContext("pplMoment()", px);
check("people: the moment measure counts people met where both steps happened in the conversation", MM.n === 10 && MM.k === 5, MM.k + "/" + MM.n);
vm.runInContext("pplDeleteFact(ST.people.list[0].id, ST.people.list[0].facts[1].id)", px);
check("people: deleting a detail removes its card", P1.facts.length === 1 && !Object.keys(px.ST.srs).some(function (k) { return k.indexOf("pp:" + P1.id + ":") === 0 && k !== "pp:" + P1.id + ":" + F1.id; }));
vm.runInContext("pplDelete(ST.people.list[0].id)", px);
check("people: deleting a person removes all their cards", px.ST.people.list.length === 10 && !Object.keys(px.ST.srs).some(function (k) { return k.indexOf("pp:" + P1.id + ":") === 0; }));
check("people: cards are valid only while their person and detail exist", /if \(p\[0\] === "pp"\) return !!pplFact\(p\[1\], p\[2\]\);/.test(core));
check("people: every saved state gets an empty people list", /people: \{ list: \[\] \}/.test(core));

/* ---------- numbers from life, chunked by you (December 2026) ---------- */
var memS = fs.readFileSync(path.join(SRC, "mem.js"), "utf8"), ckx = { Math: Math, Date: Date, String: String };
vm.createContext(ckx);
vm.runInContext(["rnd", "pick", "shuffle", "sum", "mean", "clamp"].map(function (n) { return grab(core, n); }).join("\n") + "\n" +
  memS.slice(memS.indexOf("function ckRand("), memS.indexOf("/* four different formats")) + "\n" +
  ["ckRound", "ckNextLv", "ckStartLv", "ckGroups", "ckSplit", "ckBreaks", "ckTip"].map(function (n) { return grab(memS, n); }).join("\n") + "\nfunction esc(s) { return String(s); }", ckx);
var CKF = vm.runInContext("CK_FMT", ckx), CKL = { 1: [5, 7], 2: [7, 9], 3: [10, 11], 4: [12, 14], 5: [15, 18] };
check("chunk: 20 formats from life across 5 levels, at least 3 at each level, unique", CKF.length === 20 && [1, 2, 3, 4, 5].every(function (L) { return CKF.filter(function (f) { return f.lv === L; }).length >= 3; }) && dups(CKF.map(function (f) { return f.k; })).length === 0 && dups(CKF.map(function (f) { return f.t; })).length === 0);
var ckBad = [];
CKF.forEach(function (f) { for (var r = 0; r < 200; r++) { var P = f.p(), num = P.map(function (x) { return x[0]; }).join(""); if (!/^\d+$/.test(num) || num.length < CKL[f.lv][0] || num.length > CKL[f.lv][1] || P.some(function (x) { return !x[0].length || typeof x[1] !== "string"; })) { ckBad.push(f.k + ":" + num); break; } } });
check("chunk: every format makes digits only, in parts, with a length that fits its level", !ckBad.length, ckBad.join(" "));
var ckReal = [];
for (var cr = 0; cr < 300; cr++) {
  var CP = vm.runInContext("CK_PARTS", ckx), mo = CP.mobile(), la = CP.land(), ap = CP.appt(), pk = CP.park();
  if (!/^05[02348]$/.test(mo[0][0]) || mo.map(function (x) { return x[0]; }).join("").length !== 10) ckReal.push("mobile");
  if (!/^0[23489]$/.test(la[0][0]) || la.map(function (x) { return x[0]; }).join("").length !== 9 || la[1][0].charAt(0) === "0") ckReal.push("land");
  if (!(+ap[0][0] >= 1 && +ap[0][0] <= 28 && +ap[1][0] >= 1 && +ap[1][0] <= 12 && +ap[2][0] >= 8 && +ap[2][0] <= 18 && ["00", "15", "30", "45"].indexOf(ap[3][0]) >= 0)) ckReal.push("appt");
  if (!(+pk[0][0] >= 1 && +pk[0][0] <= 4 && pk[2][0].length === 3)) ckReal.push("park");
  var bus = CKF.filter(function (f) { return f.k === "bus"; })[0].p(); if (!(+bus[1][0] >= 6 && +bus[1][0] <= 22 && +bus[2][0] % 5 === 0 && +bus[2][0] < 60)) ckReal.push("bus");
}
check("chunk: numbers look real: Israeli phone prefixes, valid dates and times, a floor and a spot", !ckReal.length, ckReal.slice(0, 5).join(" "));
var ckRounds = [1, 2, 3, 4, 5].every(function (L) { for (var r = 0; r < 50; r++) { var R = vm.runInContext("ckRound(" + L + ")", ckx); if (R.length !== 4 || dups(R.map(function (x) { return x.k; })).length || R.some(function (x) { return Math.abs(x.lv - L) > 2; }) || R.filter(function (x) { return x.lv === L; }).length < 3) return false; } return true; });
check("chunk: a round has four different numbers, at least three of them from its own level", ckRounds);
check("chunk: the level goes up after 3 or 4 right, down after 0 or 1, and stays within 1-5", vm.runInContext("[ckNextLv(2, 4), ckNextLv(2, 3), ckNextLv(2, 2), ckNextLv(2, 1), ckNextLv(1, 0), ckNextLv(5, 4)].join()", ckx) === "3,3,2,1,1,5");
check("chunk: a round starts at the saved level, or from the longest number of the earlier drill", vm.runInContext("[ckStartLv({ lv: 4 }), ckStartLv({}), ckStartLv({ last: 7 }), ckStartLv({ last: 9 }), ckStartLv({ last: 11 }), ckStartLv({ last: 16 })].join()", ckx) === "4,2,1,2,3,4");
check("chunk: the groups cover the number, and what is left becomes the last group", vm.runInContext("JSON.stringify([ckGroups(10, [3, 3]), ckGroups(5, [4, 4]), ckGroups(6, []), ckSplit('0527398164', [3, 3]), ckBreaks([3, 3, 4])])", ckx) === '[[3,3,4],[4,1],[6],["052","739","8164"],[3,6]]');
check("chunk: the tip notices no split, a group of 5 or more, and a split by the number's structure", /לא חילקתם/.test(vm.runInContext("ckTip('1234567', [7], [['123', ''], ['4567', '']])", ckx)) && /5 ספרות/.test(vm.runInContext("ckTip('1234567', [5, 2], [['123', ''], ['4567', '']])", ckx)) && /בדיוק לפי המבנה/.test(vm.runInContext("ckTip('1234567', [3, 4], [['123', ''], ['4567', '']])", ckx)));
var ckStep = memS.slice(memS.indexOf("STEPS.chunk = function"), memS.indexOf("STEPS.grid = function"));
check("chunk: the earlier drill stays in the code under another name, and the drill splits by your own groups", /STEPS\.chunkFixed = function/.test(memS) && /ckPadHTML\("data-cs"\)/.test(ckStep) && /keyEntry\(/.test(ckStep) && /ckStructHTML\(F\.parts\)/.test(ckStep) && /chunk: \{ t: "מספרים מהחיים, בגושים"/.test(viewsSrc));
check("chunk: results join the chunking records, marked as from life, with the level", /pushCap\(rec\.h, \{ v: longest, n: k, of: res\.length, lv: lv, gs: [^}]*f: 1, t: Date\.now\(\) \}\)/.test(ckStep));
var m6 = ctx.LESSONS.filter(function (l) { return l.id === "m6"; })[0];
check("lesson m6: the practice button and a tip describe the drill with numbers from life", m6.b.some(function (b) { return b[0] === "go" && b[1] === "chunk" && /מהחיים/.test(b[2]); }) && m6.b.some(function (b) { return b[0] === "tip" && /בלי רווחים/.test(b[1]); }));

/* ---------- "הרשימה שלי": a real list on the route or the pegs, checked at the next visit ---------- */
var lsSrc = fs.readFileSync(path.join(SRC, "lists.js"), "utf8"), lsx = { Math: Math, Date: Date, String: String, JSON: JSON, TODAY: 21000 };
vm.createContext(lsx);
vm.runInContext(fs.readFileSync(path.join(SRC, "data_mem.js"), "utf8") + "\n" + ["sum", "clamp", "rnd"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + grab(memS, "loci") +
  "\nvar ST = { set: { loci: null }, seen: {} }, STEPS = {}; function dayNum() { return TODAY; }\n" + lsSrc, lsx);
check("my list: items come one a line, tidied, at most 60 characters, empty lines dropped", JSON.stringify(vm.runInContext("listParse('  חלב \\n\\n ביצים   טריות\\n' + 'א'.repeat(80))", lsx)) === JSON.stringify(["חלב", "ביצים טריות", "א".repeat(60)]));
check("my list: 3 to 10 items", /לפחות 3/.test(vm.runInContext("listCheckItems(['א', 'ב'])", lsx)) && /עד 10/.test(vm.runInContext("listCheckItems('אבגדהוזחטיכ'.split(''))", lsx)) && vm.runInContext("listCheckItems(['א', 'ב', 'ג'])", lsx) === null);
vm.runInContext("ST.set.loci = ['א1', 'א2', 'א3', 'א4', 'א5', 'א6', 'א7', 'א8', 'א9', 'א10']; var C1 = listMake(['חלב', 'לשאול על התקציב', 'לחם'], 'palace', 'shop');", lsx);
var C1 = lsx.C1;
check("my list: a list on the palace keeps the route as it was, starts unplaced, with room for a picture per item", C1.m === "palace" && C1.loci[0] === "א1" && C1.ok === 0 && C1.it.length === 3 && C1.it.every(function (x) { return x.im === ""; }) && lsx.ST.lists.cur === C1);
check("my list: on the pegs there is no route, and the pegs name the places", vm.runInContext("var C2 = listMake(['א', 'ב', 'ג'], 'pegs'); !C2.loci && listWhere(C2, 2) === PEGS[2][0]", lsx));
vm.runInContext("ST.lists.cur = C1;", lsx);
check("my list: an unplaced list is never checked", vm.runInContext("listReady(C1)", lsx) === false);
vm.runInContext("C1.ok = 1; C1.t = Date.now(); C1.bs = BOOT_ID;", lsx);
check("my list: right after placing, in the same visit, the check waits", vm.runInContext("listReady(C1)", lsx) === false);
check("my list: the check is ready at the next opening of the app", vm.runInContext("C1.bs = 'another'; var r = listReady(C1); C1.bs = BOOT_ID; r", lsx) === true);
check("my list: or 3 hours later, or after coming back from 15 minutes away", vm.runInContext("C1.t = Date.now() - 3 * 3600000 - 1; var a = listReady(C1); C1.t = Date.now() - 60000; RETURN_T = Date.now(); var b = listReady(C1); RETURN_T = 0; a && b", lsx) === true);
var LR = vm.runInContext("listFinish([2, 1, 0], 2)", lsx), LRJ = JSON.stringify(lsx.ST.lists);
check("my list: the check keeps only numbers: how many, how many recalled, after how long, used in life", LR.n === 3 && LR.g === 1.5 && LR.u === 2 && LR.m === "palace" && LR.k === "shop" && lsx.ST.lists.cur === null && !/חלב|התקציב|לחם/.test(LRJ));
vm.runInContext("ST.lists.res.push({ n: 5, g: 4.5, u: null }, { n: 4, g: 2, u: 0 })", lsx);
var LSS = vm.runInContext("listStats()", lsx);
check("my list: the numbers: lists checked, share recalled, and used in life among those who answered", LSS.n === 3 && Math.abs(LSS.rate - 8 / 12) < 1e-9 && LSS.un === 2 && LSS.uk === 1, JSON.stringify(LSS));
check("my list: the check is open recall with self-rating, as in the techniques", /recallSeq\(el, qs, head, use\)/.test(lsSrc) && /q\.g = g; score \+= g \/ 2/.test(memS) && /q\.n \?/.test(grab(memS, "recallSeq")));
var ABSx = vm.runInContext("ABS", lsx), WAYS = vm.runInContext("ABS_WAYS", lsx).map(function (w) { return w[0]; });
check("abstract to picture: at least 16 abstract items, each with two examples of a named way", ABSx.length >= 16 && dups(ABSx.map(function (a) { return a.t; })).length === 0 && ABSx.every(function (a) { return a.e.length === 2 && a.e.every(function (x) { return (WAYS.indexOf(x[0]) >= 0 || x[0] === "מילה שנשמעת דומה") && x[1].length > 8; }); }), ABSx.length);
check("abstract to picture: a word inside a word is really inside it", ABSx.every(function (a) { return a.e.every(function (x) { if (x[0] !== "מילה שמסתתרת בתוכו") return true; var fin = function (w) { return w.replace(/ך/g, "כ").replace(/ם/g, "מ").replace(/ן/g, "נ").replace(/ף/g, "פ").replace(/ץ/g, "צ"); };
  var root = { "סבלנות": "סבל", "להאריך את הדרכון": "דרך", "לשלם חשבון חשמל": "חשמל", "פרטיות": "פרט" }[a.t]; return root && fin(a.t).indexOf(fin(root)) >= 0 && fin(x[1]).indexOf(fin(root)) >= 0; }); }));
var m7 = ctx.LESSONS.filter(function (l) { return l.id === "m7"; })[0], m8 = ctx.LESSONS.filter(function (l) { return l.id === "m8"; })[0];
var m7sci = m7.b.filter(function (b) { return b[0] === "sci" && /2007/.test(b[1]); })[0];
check("lesson m7: the long-term finding with its sources (O'Hara 2007: 112 adults, five years; Gross 2014: up to a quarter), and a button to the list", !!m7sci && /112/.test(m7sci[1]) && /חמש שנים/.test(m7sci[1]) && /2014/.test(m7sci[1]) && /רבע/.test(m7sci[1]) && /עקיפין/.test(m7sci[1]) && m7.b.some(function (b) { return b[0] === "go" && b[1] === "lists"; }) && m8.b.some(function (b) { return b[0] === "go" && b[1] === "lists"; }));
check("my list: placing and checking run as their own kind, which the session-length learner does not count as extra practice", (lsSrc.match(/kind: "life"/g) || []).length === 2 && /x\.k !== "srs" && x\.k !== "bench" && x\.k !== "life"/.test(fs.readFileSync(path.join(SRC, "learn.js"), "utf8")));
check("my list: the lesson buttons open the tool", /k === "lists"\) openLists\(\)/.test(viewsSrc) && /b\[1\] === "lists" \? "list"/.test(viewsSrc));

/* ---------- "מספרים בעל פה": real numbers in the spaced repetition ---------- */
var nmSrc = fs.readFileSync(path.join(SRC, "nums.js"), "utf8"), nmx = { Math: Math, Date: Date, String: String, TODAY: 21000 };
vm.createContext(nmx);
vm.runInContext("var ST = { srs: {}, nums: { list: [] } }; function dayNum() { return TODAY; } function save() {} function award() {} function touchDay() {} function esc(s) { return String(s); }" +
  " var PID = 0; function pplId() { return 'n' + (++PID); } function srsAdd(id) { if (!ST.srs[id]) ST.srs[id] = { d: dayNum() + 1, s: 1, n: 0, l: 0 }; }\n" +
  ["sum"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + ["ckGroups", "ckSplit"].map(function (n) { return grab(memS, n); }).join("\n") + "\n" + nmSrc +
  "\nthis.T = function (o) { numDraft(); for (var k in o) NDR[k] = o[k]; return numSave(); };", nmx);
check("numbers: secrets are refused: a label naming a password, a secret code, a PIN or a card", ["סיסמה לוויפיי", "הקוד הסודי של הכספת", "PIN של הכרטיס", "כרטיס אשראי", "מספר חשבון בבנק"].every(function (l) { return vm.runInContext("numSecret(" + JSON.stringify(l) + ", '12345')", nmx) === "label"; }) && ["הטלפון של אמא", "בית הספר היסודי", "קוד לדלת הבניין", "מספר לקוח בחברת החשמל"].every(function (l) { return vm.runInContext("numSecret(" + JSON.stringify(l) + ", '0527398164')", nmx) === null; }));
check("numbers: a number that passes the card checksum is refused, others of that length are not", vm.runInContext("numSecret('משהו', '4111111111111111')", nmx) === "card" && vm.runInContext("numSecret('משהו', '4111111111111112')", nmx) === null && vm.runInContext("luhnOK('79927398713')", nmx) === true);
check("numbers: exactly right counts 2, one digit off (wrong, missing, extra or two swapped) 1, more 0", vm.runInContext("[numGrade('0527398164', '052-739-8164'), numGrade('0527398164', '0527398165'), numGrade('0527398164', '0527398146'), numGrade('0527398164', '052739816'), numGrade('0527398164', '05273981644'), numGrade('0527398164', '0527398199'), numGrade('123', '')].join()", nmx) === "2,1,1,1,1,0,0");
check("numbers: a number needs a label and 3 to 20 digits", /של מה/.test(nmx.T({ v: "12345" })) && /קצר/.test(nmx.T({ lab: "קוד", v: "12" })) && /עד 20/.test(nmx.T({ lab: "ארוך", v: "123456789012345678901" })) && nmx.ST.nums.list.length === 0);
check("numbers: the visible warning about passwords and cards comes with the refusal", /סיסמאות/.test(nmx.T({ lab: "סיסמה", v: "123456" })) && /כרטיס אשראי/.test(nmx.T({ lab: "חשבון", v: "4111 1111 1111 1111" })) && nmx.ST.nums.list.length === 0);
var NE = nmx.T({ lab: " הטלפון  של אמא ", v: "052-739-8164", g: [3, 3], hk: "052 כמו כולם" }), N1 = nmx.ST.nums.list[0];
check("numbers: saved as digits with your groups (the rest as a last group), and one card due tomorrow", NE === null && N1.lab === "הטלפון של אמא" && N1.v === "0527398164" && JSON.stringify(N1.g) === "[3,3,4]" && nmx.ST.srs["nm:" + N1.id] && nmx.ST.srs["nm:" + N1.id].d === 21001);
check("numbers: the same number is not added twice", /כבר/.test(nmx.T({ lab: "שוב", v: "0527398164" })));
vm.runInContext("ST.nums.list[0].h = [[1, 2, 8], [2, 2, 9], [3, 0, 7], [4, 2, 1]]", nmx);
check("numbers: recall after a week counts retrievals 7 days or more after the previous one", Math.abs(vm.runInContext("numRec7()", nmx) - 2 / 3) < 1e-9);
vm.runInContext("numDelete(ST.nums.list[0].id)", nmx);
check("numbers: deleting a number removes its card", nmx.ST.nums.list.length === 0 && !Object.keys(nmx.ST.srs).length);
check("numbers: cards are valid while their number exists, and open as 'מספרים בעל פה' with the keypad", /if \(p\[0\] === "nm"\) return !!numFind\(p\[1\]\);/.test(core) && /kind === "nm"\) \{ numRecall\(/.test(steps) && /kind === "nm" \? "מספרים בעל פה"/.test(steps) && /keyEntry\(el, head/.test(grab(nmSrc, "numRecall")));
check("numbers: the warning is shown on the list and on the form", /NUM_WARN/.test(grab(nmSrc, "numListHTML")) && /NUM_WARN/.test(grab(nmSrc, "numNewHTML")) && /לא לשמור כאן סיסמאות, קודים סודיים, או פרטי כרטיס אשראי וחשבון בנק/.test(nmSrc));
check("from life: every saved state gets an empty list, numbers and prediction record", /lists: \{ cur: null, res: \[\], ab: \{ n: 0, y: 0 \} \}, nums: \{ list: \[\] \}, lifep: \{ last: -99, n: 0, made: 0 \}/.test(core));

/* ---------- one prediction from life, at the end of the daily session, once or twice a week ---------- */
var exSrc = fs.readFileSync(path.join(SRC, "extra.js"), "utf8"), lpx = { Math: Math, Date: Date, String: String, TODAY: 21000 };
vm.createContext(lpx);
vm.runInContext("var ST = { preds: [] }; function dayNum() { return TODAY; } function award() {} function touchDay() {} function save() {} function rnd(a, b) { return a; }\n" +
  exSrc.slice(exSrc.indexOf("var DOMS = "), exSrc.indexOf("function domName(")) + exSrc.slice(exSrc.indexOf("var WEEK_IDEAS"), exSrc.indexOf("function lifeP(")) + ["lifeP", "lifePredDue", "predAdd"].map(function (n) { return grab(exSrc, n); }).join("\n"), lpx);
check("life prediction: offered when it was not offered for 4 days and nothing was written for 3", vm.runInContext("lifePredDue()", lpx) === true);
check("life prediction: not again within 4 days of the last time", vm.runInContext("ST.lifep.last = TODAY - 3; var a = lifePredDue(); ST.lifep.last = TODAY - 4; var b = lifePredDue(); !a && b", lpx) === true);
check("life prediction: not when a prediction was written in the last 3 days", vm.runInContext("ST.preds = [{ t: Date.now() - 2 * 86400000 }]; var a = lifePredDue(); ST.preds = [{ t: Date.now() - 4 * 86400000 }]; var b = lifePredDue(); !a && b", lpx) === true);
var PA = vm.runInContext("ST.preds = []; predAdd(' אסיים עד חמישי ', .7, TODAY + 7, 'work')", lpx);
check("life prediction: it goes into the journal like any prediction, with its domain", PA.txt === "אסיים עד חמישי" && PA.p === .7 && PA.due === 21007 && PA.dm === "work" && PA.res === null && lpx.ST.preds.length === 1);
var DOMK = vm.runInContext("DOMS.map(function (d) { return d[0]; })", lpx);
check("life prediction: ideas for one week, each with a known domain", vm.runInContext("WEEK_IDEAS", lpx).every(function (x) { return DOMK.indexOf(x[0]) >= 0 && x[1].length > 10; }) && vm.runInContext("WEEK_IDEAS.length", lpx) >= 8);
check("life prediction: only in the daily summary, in place of the bridge, short and optional", /var lp = RUN\.kind === "daily" && lifePredDue\(\);/.test(steps) && /lp \? lifePredHTML\(\) : '<div class="insight bridge">/.test(steps) && /data-lpskip>לא הפעם/.test(exSrc));

/* ---------- stage E: questions met before, a backup reminder, the opening check ---------- */
var coreE = fs.readFileSync(path.join(SRC, "core.js"), "utf8"), stepsE = fs.readFileSync(path.join(SRC, "steps.js"), "utf8"), choiceE = fs.readFileSync(path.join(SRC, "choice.js"), "utf8");
var viewsE = fs.readFileSync(path.join(SRC, "views.js"), "utf8"), learnE = fs.readFileSync(path.join(SRC, "learn.js"), "utf8"), gameE = fs.readFileSync(path.join(SRC, "game.js"), "utf8");
var benchE = fs.readFileSync(path.join(SRC, "bench.js"), "utf8"), dgE = fs.readFileSync(path.join(SRC, "dataguard.js"), "utf8"), storeE = fs.readFileSync(path.join(SRC, "store.js"), "utf8");
var rpx = { console: console, Math: Math, Date: Date, JSON: JSON };
rpx.lessonById = function (id) { return rpx.LESSONS.filter(function (l) { return l.id === id; })[0]; };
vm.createContext(rpx);
vm.runInContext(dataFiles.map(function (f) { return fs.readFileSync(path.join(SRC, f), "utf8"); }).join("\n") + "\n" + fs.readFileSync(path.join(SRC, "ids.js"), "utf8") + "\n" +
  "var RP_BANKS = { r: 1, b: 1, pc: 1, f: 1 }, RP_C = { st: null }, CAL_C = { st: null }, ST = { log: [] };\n" +
  ["rpBank", "rpKeys", "rpSeen", "calLog", "rpStats"].map(function (n) { return grab(coreE, n); }).join("\n") + "\nthis.CX = contentIx();", rpx);
var CX = rpx.CX;
check("repeats: Fermi ranges with a question point at the Fermi bank, older ones without it point nowhere",
  lb.logBank({ k: "r", s: "fermi", i: 4, ph: 1 }) === "f" && lb.logBank({ k: "r", s: "fermi", ph: 2 }) === null && lb.logBank({ k: "r", s: "per", i: 2 }) === null);
rpx.ST = { log: [{ k: "q", s: "sci", i: 5, p: .7, ok: 1, t: 1 }, { k: "p", s: "il", i: 9, p: .8, ok: 0, t: 2 }, { k: "p", s: "past", i: 3, p: .6, ok: 1, t: 3 }, { k: "t", s: "prob", i: 7, ok: 1, t: 4 }, { k: "r", s: "fermi", i: 2, ok: 1, ph: 1, t: 5 }], rpf: [] };
check("repeats: a question met as multiple choice counts as met for ranges and probability splits (one range bank)", rpx.rpSeen("r", 5) === true && rpx.rpSeen("r", 6) === false);
check("repeats: statements, pastcasting and Fermi are known by their own banks", rpx.rpSeen("b", 9) && !rpx.rpSeen("b", 5) && rpx.rpSeen("pc", 3) && !rpx.rpSeen("pc", 4) && rpx.rpSeen("f", 2) && !rpx.rpSeen("f", 3));
check("repeats: thinking questions are not knowledge questions, and never repeat in this sense", !rpx.rpSeen("th", 7));
rpx.ST.log.push({ k: "r", s: "il", i: 6, ok: 1, t: 6 });
check("repeats: the answered set follows the log as it grows", rpx.rpSeen("r", 6) === true);
/* by fingerprint: a question that moved in the bank keeps its history (the log's i follows it, ids.js) */
var mvState = { v: 1, log: [{ k: "p", s: "il", i: 1, p: .9, ok: 1, t: 1 }], seen: { b: [1] }, srs: {}, flags: { r: [], b: [] }, reports: [] };
var oldB = CX.b.slice(); var tmpB = oldB[0]; oldB[0] = oldB[1]; oldB[1] = tmpB;
mvState.ix = clone(CX.packed); mvState.ix.b = oldB.join(",");
rpx.ixPrepare(mvState); rpx.ST = mvState;
check("repeats: known by fingerprint, so a question that moved in the bank is still met before", rpx.rpSeen("b", 0) === true && rpx.rpSeen("b", 1) === false && mvState.log[0].i === 0);
/* Fermi answers from before stage E: the current round of the Fermi bank stands in for them, once */
var fb = { v: 1, log: [], seen: { f: [3, 8] }, srs: {}, flags: { r: [], b: [] }, reports: [] }; fb.ix = clone(CX.packed);
var fbr = rpx.ixPrepare(fb); rpx.ST = fb;
check("repeats: an older state gets its Fermi questions met so far, by fingerprint, once", fbr.rp === 2 && fb.rpf.length === 2 && fb.rpf[0] === CX.f[3] && rpx.rpSeen("f", 8) && !rpx.rpSeen("f", 4));
fb.seen.f.push(4);
check("repeats: the Fermi stand-in is made only once", rpx.ixPrepare(fb).rp === 0 && fb.rpf.length === 2 && !rpx.rpSeen("f", 4));
var nf = { v: 1, log: [], seen: {}, srs: {}, flags: { r: [], b: [] }, reports: [] }; nf.ix = clone(CX.packed); rpx.ixPrepare(nf);
check("repeats: a new state starts with no Fermi stand-ins", Array.isArray(nf.rpf) && nf.rpf.length === 0);
rpx.ST = { log: [{ k: "p", s: "il", i: 1, p: .9, ok: 1, t: 1 }, { k: "p", s: "il", i: 1, p: .9, ok: 1, rp: 1, t: 2 }, { k: "r", s: "sci", i: 2, ok: 0, rp: 1, t: 3 },
  { k: "s", s: "sci", i: 4, ps: [.1, .6, .1, .1, .1], j: 1, rp: 1, t: 4 }, { k: "s", s: "sci", i: 5, ps: [.4, .3, .1, .1, .1], j: 1, rp: 1, t: 5 }], rpk: 3 };
var CLx = rpx.calLog(), RSx = rpx.rpStats();
check("repeats: the calibration measures count only answers to questions met for the first time", CLx.length === 1 && !CLx[0].rp);
check("repeats: the progress line counts them, with hits (right, in the range, or the most likely bin) and skips", RSx.n === 4 && RSx.k === 2 && RSx.skip === 3, JSON.stringify(RSx));
rpx.ST.log.push({ k: "p", s: "il", i: 3, p: .7, ok: 1, t: 9 });
check("repeats: the calibration list follows the log", rpx.calLog().length === 2);
check("repeats: every saved state gets the skip count and the backup record; a new or reset state starts with no Fermi stand-ins, and an older one is not given an empty list before ids.js fills it",
  /rpk: 0, bk: \{ q: 0, x: 0 \}, rpf: \[\]/.test(grab(coreE, "fresh")) && /k !== "ix" && k !== "fixes" && k !== "rpf"/.test(grab(coreE, "normState")));
/* every knowledge question kind marks its answer, with its own bank, and the monthly check never does */
var kindsE = [["rng", stepsE, '"r"'], ["bin", stepsE, '"b"'], ["spies", stepsE, '"r"'], ["fermi", stepsE, '"f"'], ["mcq", choiceE, '"r"'], ["past", choiceE, '"pc"']];
var kindBad = kindsE.filter(function (k) {
  var i = k[1].indexOf("STEPS." + k[0] + " = function"), j = k[1].indexOf("\nSTEPS.", i + 10), body = k[1].slice(i, j < 0 ? undefined : j);
  return i < 0 || body.indexOf("rpMark(st, " + k[2] + ")") < 0 || !/rpDecorate\(st, el, done\)/.test(body) || !/\.rp = 1/.test(body) || !/rp: rp \? 1 : 0/.test(body);
}).map(function (k) { return k[0]; });
check("repeats: ranges, statements, probability splits, Fermi, multiple choice and pastcasting mark repeats and offer the skip", !kindBad.length, kindBad.join(","));
check("repeats: the monthly check is never marked (its own reserve), and a first showing never offers the skip", /if \(st\.rp == null\) st\.rp = !st\.bm && st\.i != null && rpSeen\(bank, st\.i\)/.test(stepsE) && /if \(!st\.rp\) return;/.test(grab(stepsE, "rpDecorate")));
check("repeats: the skip brings the same kind of question, never answered when there is one, and scores nothing",
  /var nx = one\(okNew\); if \(nx == null\) nx = one\(okAny\);/.test(grab(stepsE, "rpNext")) && /ST\.rpk = \(ST\.rpk \|\| 0\) \+ 1/.test(grab(stepsE, "rpSkip")) && !/logAns/.test(grab(stepsE, "rpSkip")) && /mcqOK/.test(grab(stepsE, "rpNext")));
check("repeats: pastcasting keeps one button, which names the last answer on a repeat", /rp \? "אני זוכר\/ת מה קרה, או את התשובה מהפעם הקודמת/.test(choiceE) && /if \(st\.type === "past"\) return;/.test(grab(stepsE, "rpDecorate")));
/* the calibration measures read calLog(); counts, XP, the challenge score and the monthly check read every answer */
var calUsers = [[coreE, "insights"], [learnE, "abilityPass"], [learnE, "recentCal"], [learnE, "recentKnow"], [learnE, "topicCal"], [learnE, "topicNoteR"], [learnE, "trendInfo"], [learnE, "speedInfo"],
  [viewsE, "sumCard"], [viewsE, "diffCard"], [viewsE, "spiesCard"], [choiceE, "mcqCard"], [gameE, "gameStats"]];
var calBad = calUsers.filter(function (u) { var b = grab(u[0], u[1]); return !/calLog\(\)/.test(b) || /calc\(ST\.log|diffStats\(ST\.log/.test(b); }).map(function (u) { return u[1]; });
check("repeats: every calibration measure skips them (gauge, chart, hit rate, Brier, insights, difficulty, focus, aids)", !calBad.length, calBad.join(","));
check("repeats: the Today gauge, the calibration tab and the progress screen read the same list", /var o = calc\(calLog\(\)\), vd = verdict/.test(viewsE) && /calc\(calLog\(\)\.filter\(function \(e\) \{ return e\.s !== "think"; \}\)\), cats = catsOn/.test(viewsE) && /var all = calLog\(\)\.filter/.test(viewsE));
check("repeats: the run summary keeps them out of its calibration lines and its trend point, on a line of their own",
  /cres = res\.filter\(function \(r\) \{ return r && !r\.rp; \}\)/.test(grab(stepsE, "finishRun")) && /var calList = cres\.filter/.test(grab(stepsE, "finishRun")) && /תשובות לשאלות שחזרו/.test(grab(stepsE, "finishRun")));
check("repeats: the challenge score, the monthly check and the counts still read every answer",
  /ST\.log\.filter\(function \(e\) \{ return e\.dc/.test(fs.readFileSync(path.join(SRC, "challenge.js"), "utf8")) && /ST\.log\.filter\(function \(e\) \{ return e\.bm/.test(benchE) && /all: ST\.log\.length/.test(gameE) && !/calLog/.test(grab(gameE, "xpOf")));
check("repeats: the weekly card counts every answer, its hit rate and gauge skip repeats", /e\.s !== "think" && !e\.rp/.test(grab(gameE, "weekStats")) && /n: L\.length/.test(grab(gameE, "weekStats")));

/* the backup reminder */
var bkx = { Math: Math, Date: Date, TODAY: 21000, LAST: 0 };
vm.createContext(bkx);
vm.runInContext("var window = { DG: { last: function () { return LAST; } } }, DG = window.DG, ST = { log: [], bk: { q: 0, x: 0 } }; function dayNum() { return TODAY; } function lsGet() { return null; }\n" +
  "var BK_DAYS = 14, BK_QUIET = 7, BK_MIN = 50;\n" + ["bkLast", "bkDue"].map(function (n) { return grab(viewsE, n); }).join("\n"), bkx);
function bkAt(n, lastDaysAgo, q, xDaysAgo) {
  bkx.ST.log = new Array(n); bkx.LAST = lastDaysAgo == null ? 0 : Date.now() - lastDaysAgo * 864e5;
  bkx.ST.bk = { q: q || 0, x: xDaysAgo == null ? 0 : Date.now() - xDaysAgo * 864e5 };
  return vm.runInContext("bkDue()", bkx);
}
check("backup reminder: not before there is something to lose (50 answers)", !bkAt(49) && bkAt(50));
check("backup reminder: after 14 days without a backup file, not before", !bkAt(200, 13.9) && bkAt(200, 14.01));
check("backup reminder: 'not now' keeps it quiet for 7 days", !bkAt(200, null, 21007) && !bkAt(200, null, 21001) && bkAt(200, null, 21000));
check("backup reminder: this app's own export counts as a backup too", !bkAt(200, 30, 0, 2) && bkAt(200, 30, 0, 20));
check("backup reminder: 'back up now' goes through DataGuard's file or share, and 'not now' waits 7 days",
  /DG\.share\(\); else DG\.backup\(\)/.test(grab(viewsE, "bkNow")) && /ST\.bk\.q = dayNum\(\) \+ BK_QUIET/.test(grab(viewsE, "bkLater")) && /if \(bkDue\(\)\) h \+= bkPlate\(\);/.test(viewsE));
check("backup reminder: DataGuard offers backup, share and the last time, and tells the app when a file was made",
  /backup: download, share: shareFile, canShare: canShareFiles, last: function \(\) \{ return \+get\(LBK\) \|\| 0; \}/.test(dgE) && /a\.backedUp\(\)/.test(grab(dgE, "markBackup")) && /backedUp: function/.test(storeE));
check("backup reminder: the settings status is left as it was", /<div class="setsec"><h4 class="fh">שמירת ההתקדמות<\/h4><p data-dgstat><\/p><button class="btn soft wide" type="button" data-dgopen>גיבוי ושחזור<\/button><\/div>/.test(viewsE));

/* the opening check: the first monthly check is the starting point, and the latest is compared with it */
var bcx = { Math: Math };
vm.createContext(bcx);
vm.runInContext("var ST = { bench: { res: [] } }, HEB_MONTHS = " + JSON.stringify(["בינואר", "בפברואר", "במרץ", "באפריל", "במאי", "ביוני", "ביולי", "באוגוסט", "בספטמבר", "באוקטובר", "בנובמבר", "בדצמבר"]) + ";\n" +
  "function signed(v) { return (v > 0 ? '+' : v < 0 ? '−' : '') + Math.abs(Math.round(v)); }\n" + ["benchNone", "benchBase", "benchSE", "benchCmp", "benchCmpTxt", "monthTxt"].map(function (n) { return grab(benchE, n); }).join("\n"), bcx);
function chk(m, oc, Rk, Pk, base) { var o = { m: m, oc: oc, R: { n: 12, k: Rk }, P: { n: 12, k: Pk, mp: .75 } }; if (base) o.base = 1; return o; }
check("opening check: offered until a first check is made", vm.runInContext("benchNone()", bcx) === true && vm.runInContext("ST.bench.res.push({ m: '2026-12', oc: 5 }); var a = benchNone(); ST.bench.res = []; a", bcx) === false);
bcx.ST.bench.res = [chk("2026-10", 20, 8, 9), chk("2026-11", 4, 10, 9)];
check("opening check: in a state from before, the first check is the starting point", vm.runInContext("benchBase() === ST.bench.res[0]", bcx));
bcx.ST.bench.res = [chk("2026-09", 30, 8, 9), chk("2026-10", 20, 8, 9, 1), chk("2026-11", 4, 10, 9)];
check("opening check: a check marked as the starting point is the one used", vm.runInContext("benchBase() === ST.bench.res[1]", bcx));
var se1 = vm.runInContext("benchSE(" + JSON.stringify(chk("x", 0, 6, 6)) + ")", bcx);
check("opening check: the noise of one 24-question check is about 10 points (binomial, with one hit and one miss added)", Math.abs(se1 - 100 * Math.sqrt(12 * .5 * .5 + 12 * .5 * .5) / 24) < 1e-9 && se1 > 9 && se1 < 11, se1);
check("opening check: a perfect check is not taken as certain", vm.runInContext("benchSE(" + JSON.stringify(chk("x", 0, 12, 12)) + ")", bcx) > 4);
function cmpSt(a, b) { return vm.runInContext("(function () { var c = benchCmp(" + JSON.stringify(a) + ", " + JSON.stringify(b) + "); return c ? c.st : null; })()", bcx); }
check("opening check: much closer to calibration than the starting point is 'better', much farther is 'worse'", cmpSt(chk("2026-10", 32, 6, 6), chk("2026-11", 2, 6, 6)) === "better" && cmpSt(chk("2026-10", 2, 6, 6), chk("2026-11", -32, 6, 6)) === "worse");
check("opening check: a change within the noise of two short checks is not called a change", cmpSt(chk("2026-10", 18, 6, 6), chk("2026-11", 4, 6, 6)) === "same" && cmpSt(chk("2026-10", 10, 6, 6), chk("2026-11", -10, 6, 6)) === "same");
check("opening check: no comparison with itself, or before a second check", vm.runInContext("var o = { m: '2026-10', oc: 3, R: { n: 12, k: 9 }, P: { n: 12, k: 9 } }; benchCmp(o, o) === null && benchCmp(null, o) === null", bcx));
var cmpT = vm.runInContext("benchCmpTxt(benchCmp(" + JSON.stringify(chk("2026-10", 18, 6, 6)) + ", " + JSON.stringify(chk("2026-11", 4, 6, 6)) + "))", bcx);
check("opening check: the comparison names the starting month, both gaps, and says when the difference is still noise", /אוקטובר 2026/.test(cmpT) && /\+18/.test(cmpT) && /\+4/.test(cmpT) && /בתוך הרעש/.test(cmpT), cmpT);
check("opening check: the first check is saved as the starting point, opens as 'בדיקת פתיחה' and ends as such",
  /if \(first\) rec\.base = 1;/.test(grab(benchE, "finishBench")) && /title: first \? "בדיקת פתיחה"/.test(grab(benchE, "startBench")) && /בדיקת הפתיחה הושלמה/.test(grab(benchE, "finishBench")));
check("opening check: the Today screen offers it in place of the monthly row, and the progress screen compares with it",
  /if \(benchNone\(\)\) h \+= basePlate\(\);/.test(viewsE) && /!benchNone\(\) && benchDue\(\) && ST\.log\.length >= 20/.test(viewsE) && /benchCmp\(base, last\)/.test(grab(viewsE, "benchLine")) && /benchCmp\(base, R\[R\.length - 1\]\)/.test(grab(benchE, "benchCard")));

/* ---------- stage F: does it carry over to life, the question inventory, results from life steer the session ---------- */
var lifeF = fs.readFileSync(path.join(SRC, "life.js"), "utf8"), extraF = fs.readFileSync(path.join(SRC, "extra.js"), "utf8");
var viewsF = fs.readFileSync(path.join(SRC, "views.js"), "utf8"), learnF = fs.readFileSync(path.join(SRC, "learn.js"), "utf8"), stepsF = fs.readFileSync(path.join(SRC, "steps.js"), "utf8");
var buildF = fs.readFileSync(path.join(__dirname, "..", "build.py"), "utf8");
var lfx = { Math: Math, Date: Date, JSON: JSON };
vm.createContext(lfx);
vm.runInContext(["pct", "sum", "mean", "plural", "wilson"].map(function (n) { return grab(core, n); }).join("\n") + "\n" +
  extraF.split("\n").filter(function (l) { return l.indexOf("var DOMS =") === 0; })[0] + "\n" + grab(extraF, "domName") + "\n" +
  lifeF.split("\n").filter(function (l) { return l.indexOf("var LIFE_J") === 0; })[0] + "\n" +
  ["lifeJ", "lifeCal", "lifeFocus", "lifeFocusText", "workHalf", "invDays", "invHead"].map(function (n) { return grab(lifeF, n); }).join("\n") +
  "\nvar ST = { log: [] }, LSo = { on: { life: 1 }, rs: {} }; function LS() { return LSo; } function calLog() { return ST.log.filter(function (e) { return !e.rp; }); }", lfx);
function jn(n, p, k, dm, t0) { var o = []; for (var q = 0; q < n; q++) o.push({ k: "p", s: "own", p: p, ok: q < k ? 1 : 0, dm: dm || "other", t: (t0 || 1000) + q }); return o; }
function tn(n, k, t0) { var o = []; for (var q = 0; q < n; q++) o.push({ k: "r", s: "plan", c: .8, ok: q < k ? 1 : 0, t: (t0 || 1000) + q }); return o; }
function LJ(P) { lfx.P = P; return vm.runInContext("lifeJ(P)", lfx); }
check("life: the journal needs 8 decided predictions before it is called anything", LJ(jn(7, .9, 0)).st === "few" && LJ(jn(8, .7, 6)).st !== "few");
var ljo = LJ(jn(12, .9, 6)), lju = LJ(jn(12, .6, 12)), ljk = LJ(jn(12, .7, 8));
check("life: overconfidence and underconfidence only outside the plausible range of the hit rate (Wilson, 90%)", ljo.st === "over" && Math.round(ljo.oc) === 40 && lju.st === "under" && Math.round(lju.oc) === -40 && ljk.st === "ok", [ljo.st, lju.st, ljk.st].join(","));
function LF(log, on, rs) { lfx.ST.log = log; lfx.LSo.on.life = on == null ? 1 : on; lfx.LSo.rs = rs || {}; return vm.runInContext("lifeFocus()", lfx); }
var lfW = LF(jn(10, .9, 4, "work").concat(jn(6, .6, 6, "home")));
check("life: clear overconfidence in one area of life adds a 90% range, and says which area", lfW && lfW.f === "jover" && lfW.dm === "work" && lfW.add.type === "rng" && lfW.add.c === .9 && /עבודה/.test(lfW.text) && /90%/.test(lfW.text) && /ביטחון יתר/.test(lfW.note), lfW && lfW.text);
var lfA = LF(jn(6, .9, 3, "work").concat(jn(6, .9, 3, "home")));
check("life: with no clear area, the journal as a whole decides, and the text names no area", lfA && lfA.f === "jover" && lfA.dm === null && !/בתחום/.test(lfA.text));
var lfU = LF(jn(12, .6, 12, "money"));
check("life: clear underconfidence in the journal adds a statement", lfU && lfU.f === "junder" && lfU.add.type === "bin" && /כסף/.test(lfU.text));
var lfT = LF(jn(12, .9, 6).concat(tn(10, 3)));
check("life: time estimates that miss their 80% target add an 80% range, and the larger gap wins", lfT && lfT.f === "tnarrow" && lfT.add.type === "rng" && lfT.add.c === .8 && /30%/.test(lfT.text), lfT && lfT.f);
var lfT2 = LF(tn(12, 12));
check("life: time ranges that are too wide (hit far above 80%) also add an 80% range", lfT2 && lfT2.f === "twide" && lfT2.add.c === .8 && /רחבים מדי/.test(lfT2.text));
check("life: few results, or results within the noise, change nothing", LF(jn(7, .95, 0)) === null && LF(jn(12, .7, 8).concat(tn(10, 8))) === null);
check("life: plan entries and journal entries are told apart, and questions met before do not count", vm.runInContext("ST.log = [{ k: 'p', s: 'il', p: .9, ok: 0, t: 5 }, { k: 'r', s: 'sci', ok: 0, t: 6 }, { k: 'p', s: 'own', p: .9, ok: 0, rp: 1, t: 7 }]; var c = lifeCal(true); c.j.n === 0 && c.t.n === 0", lfx));
check("life: turned off, the session does not change", LF(jn(12, .9, 6), 0) === null);
var rsLog = jn(12, .9, 6);
check("life: 'לחשב מחדש' counts only results after the restart; the progress card still shows them all",
  LF(rsLog, 1, { life: 5000 }) === null && vm.runInContext("lifeCal(true).j.n", lfx) === 12 && vm.runInContext("lifeCal().j.n", lfx) === 0);
check("life: 'בהתחלה' and 'לאחרונה' are the first and last halves, once there are enough results",
  vm.runInContext("JSON.stringify(workHalf([1, 2, 3, 4, 5], 4, function (L) { return L.join(''); }))", lfx) === '["12","45"]' && vm.runInContext("workHalf([1, 2, 3], 4, String)", lfx) === null);
check("life: the daily plan carries the life focus, the setting starts on, and a restart is kept by its own key",
  /life: lifeFocus\(\)/.test(grab(learnF, "dailyPlan")) && /\["focus", "int", "coach", "think", "life"\]/.test(grab(learnF, "LS")) && /if \(p\[1\] === "life" \|\| p\[1\] === "all"\) L\.rs\.life = now;/.test(grab(learnF, "learnAct")));
check("life: the extra question comes second in the session, not one already in it, and carries its reason",
  /K\.splice\(Math\.min\(1, K\.length\), 0,/.test(grab(viewsF, "buildDaily")) && /life: 1, lifeNote: plan\.life\.note/.test(grab(viewsF, "buildDaily")) && /!K\.some\(/.test(grab(viewsF, "buildDaily")));
check("life: the reason is shown on the question, in place of the usual coaching line, and never in the monthly check",
  /var tn = bm \? "" : st\.lifeNote \|\| topicNote\(it\[0\]\);/.test(stepsF) && /var cht = bm \? "" : st\.lifeNote \|\| coachText\(c\)/.test(stepsF));
check("life: the Today screen counts the extra question and says why it is there",
  /pnr = plan\.nr \+ \(LA && LA\.type === "rng" \? 1 : 0\), pnb = plan\.nb \+ \(LA && LA\.type === "bin" \? 1 : 0\)/.test(viewsF) && /data-lifefocus/.test(viewsF));
check("life: 'מה האפליקציה למדה' shows the results from life, the switch and the restart", /data-lifelrn/.test(learnF) && /tgl\("life",/.test(learnF) && /data-v="rs:life"/.test(learnF));
check("work card: on the progress screen after the weekly card; calibration in the app leaves out the journal, time estimates and thinking",
  /h \+= weekCard\(\);[\s\S]{0,80}h \+= workCard\(\);/.test(viewsF) && /e\.s !== "own" && e\.s !== "plan" && e\.s !== "think"/.test(grab(lifeF, "workCard")) && /calLog\(\)/.test(grab(lifeF, "workCard")));
check("work card: one row each for the app, the journal, time estimates, lists, numbers, people and biases, with a bottom line",
  ["app", "journal", "plan", "lists", "nums", "people", "bias"].every(function (k) { return grab(lifeF, "workCard").indexOf('workRow("' + k + '"') >= 0; }) && /data-workv/.test(lifeF) && !/data-w="/.test(lifeF));
check("work card: the journal is compared with the app only within its noise (90%, at least 5 points)", /band = Math\.max\(5, 1\.65 \* J\.se\)/.test(grab(lifeF, "workCard")));
check("inventory: days left read in plain words", ["invDays(null)", "invDays(.5)", "invDays(12)", "invDays(100)", "invDays(800)"].map(function (e) { return vm.runInContext(e, lfx); }).join("|") === "—|פחות מיום|כ-12 ימים|כ-3 חודשים|יותר משנתיים");
check("inventory: the heading names a bank that ran out, or the one that runs out soonest",
  /נגמרו: טענות/.test(vm.runInContext("invHead([{ lab: 'שאלות טווח', left: 5, days: 9 }, { lab: 'טענות', left: 0, days: null }])", lfx)) &&
  /שאלות טווח, בעוד כ-9 ימים/.test(vm.runInContext("invHead([{ lab: 'שאלות טווח', left: 5, days: 9 }, { lab: 'טענות', left: 50, days: 90 }, { lab: 'פרמי', left: 9, days: null }])", lfx)));
/* the inventory counts by fingerprint, through the same 'met before' as stage E */
vm.runInContext(lifeF.split("\n").filter(function (l) { return l.indexOf("var INV") === 0; }).join("\n") + "\n" + ["invFirst", "invStats"].map(function (n) { return grab(lifeF, n); }).join("\n") +
  "\nfunction bankOK(b) { return function (i) { return i >= 10; }; }", rpx);
var nowF = Date.now(), dayF = 864e5;
rpx.ST = { log: [{ k: "r", s: "il", i: 20, ok: 1, t: nowF - 14 * dayF }, { k: "q", s: "sci", i: 21, p: .7, ok: 1, t: nowF - 3 * dayF }, { k: "r", s: "il", i: 22, ok: 0, t: nowF - dayF },
  { k: "r", s: "il", i: 5, ok: 0, t: nowF - 2 * dayF }, { k: "r", s: "il", i: 20, ok: 1, rp: 1, t: nowF }, { k: "t", s: "prob", i: 7, ok: 1, t: nowF - 40 * dayF }], rpf: [] };
var IVS = rpx.invStats(), ivR = IVS[0], ivB = IVS[1], ivT = IVS[4];
check("inventory: questions left are the ones never answered, among those offered (chosen topics, not set aside)",
  ivR.b === "r" && ivR.tot === D.RANGE.length - 10 && ivR.left === ivR.tot - 3 && ivB.left === ivB.tot && ivT.left === ivT.tot - 1, [ivR.tot, ivR.left, ivB.left, ivT.left].join(","));
check("inventory: the pace is new questions per day over the last four weeks (at least a week), and none means no estimate",
  Math.abs(ivR.pace - 4 / 14) < 1e-5 && Math.abs(ivR.days - ivR.left / (4 / 14)) < .01 && ivB.pace === 0 && ivB.days === null && ivT.pace === 0, ivR.pace);
check("inventory: a group of its own on the progress screen, and life.js is built after the opening check",
  /grp\("inv", "מלאי שאלות", invHead\(IS\), invCard\(\)\)/.test(viewsF) && /"bench\.js", "life\.js"/.test(buildF));

/* ---------- stage G: accessibility fixes, display pace, what's new, duplicate names in the build ---------- */
var coreG = fs.readFileSync(path.join(SRC, "core.js"), "utf8"), memG = fs.readFileSync(path.join(SRC, "mem.js"), "utf8"), wnG = fs.readFileSync(path.join(SRC, "whatsnew.js"), "utf8");
var viewsG = fs.readFileSync(path.join(SRC, "views.js"), "utf8"), stepsG = fs.readFileSync(path.join(SRC, "steps.js"), "utf8"), gameG = fs.readFileSync(path.join(SRC, "game.js"), "utf8");
var mainG = fs.readFileSync(path.join(SRC, "main.js"), "utf8"), buildG = fs.readFileSync(path.join(__dirname, "..", "build.py"), "utf8");
var pgx = { Math: Math, Date: Date, JSON: JSON };
vm.createContext(pgx);
vm.runInContext(["paceF", "paceFree", "paced", "paceNote", "fresh", "normState"].map(function (n) { return grab(coreG, n); }).join("\n") + "\nvar ST = { set: {} }; function now() { return 1; } function contentIx() { return { packed: {} }; } function ixFixesAllDone() { return []; }", pgx);
function paceOf(p) { pgx.ST = { set: { pace: p } }; return [vm.runInContext("paceF()", pgx), vm.runInContext("paceFree()", pgx), vm.runInContext("paced(1000)", pgx)]; }
check("pace: normal, 1.5 and 2 multiply every display time; 'no limit' waits for you, and sequences run three times slower",
  JSON.stringify([1, 1.5, 2, 0].map(paceOf)) === JSON.stringify([[1, false, 1000], [1.5, false, 1500], [2, false, 2000], [3, true, 3000]]));
check("pace: an unknown or missing value is the normal pace", paceOf(7)[0] === 1 && paceOf(undefined)[0] === 1 && paceOf("2")[0] === 1);
check("pace: a result at another pace says so; at the normal pace nothing is added", paceOf(1) && vm.runInContext("paceNote()", pgx) === "" && (paceOf(2), /data-pacenote/.test(vm.runInContext("paceNote()", pgx))) && /פי 2/.test(vm.runInContext("paceNote()", pgx)));
var oldG = { v: 1, log: [{ k: "p", s: "il", p: .7, ok: 1, t: 1 }], set: { theme: "light" } };
pgx.OLD = oldG; vm.runInContext("normState(OLD)", pgx);
check("pace: a new install starts at the normal pace, and a saved state gets it without losing its settings", vm.runInContext("fresh().set.pace", pgx) === 1 && oldG.set.pace === 1 && oldG.set.theme === "light");
check("what's new: a new install starts with nothing to tell, and a state saved before this version is left without the key", vm.runInContext("fresh().wn", pgx) === "new" && !("wn" in oldG));
var timed = [["mcq feedback", /later\(function \(\) \{ i\+\+; show\(\); \}, paced\(ok \? 650 : 1500\)\)/], ["span feedback", /paced\(ok \? 1100 : 2200\)/], ["grid feedback", /paced\(ok \? 900 : 1700\)/],
  ["digits", /flashSeq\(el, head, seq\.split\(""\), paced\(850\), paced\(220\), cb\)/], ["grid", /later\(flash, paced\(230\)\); \}, paced\(600\)\)/], ["words", /if \(!paceFree\(\)\) later\(function \(\) \{ i\+\+; step\(\); \}, paced\(2300\)\)/],
  ["pegs", /var t = paceFree\(\) \? null : later\(function \(\) \{ i\+\+; card\(\); \}, paced\(7000\)\)/], ["palace", /var t = paceFree\(\) \? null : later\(function \(\) \{ i\+\+; card\(\); \}, paced\(8000\)\)/]];
var timedBad = timed.filter(function (x) { return !x[1].test(memG); }).map(function (x) { return x[0]; });
check("pace: every timed display in the memory drills follows the setting (words, digits, grid, pegs, palace, feedback)", !timedBad.length, timedBad.join(","));
check("pace: no other fixed display time is left in the memory drills", !/later\([^;]*\b(2300|850|7000|8000|650|1100|900)\)/.test(memG.replace(/paced\([^)]*\)/g, "")));
check("pace: with no limit, the words wait for 'המילה הבאה'; records made at another pace keep it",
  /paceFree\(\)\) \{\s*el\.insertAdjacentHTML\("beforeend", '<div class="btn-row"><button class="btn wide" type="button" data-next>המילה הבאה/.test(memG) && (memG.match(/pc: paceF\(\)/g) || []).length === 3 && (memG.match(/paceNote\(\)/g) || []).length === 2);
check("pace: perception and time sense keep their own times, since the short look is the question",
  (function () { var a = stepsG.indexOf("STEPS.dots = function"), z = stepsG.indexOf("\nSTEPS.", stepsG.indexOf("STEPS.time = function") + 10); return a > 0 && z > a && !/paced|paceF/.test(stepsG.slice(a, z)); })() && /bar\.style\.transition = "width 2s linear"/.test(stepsG) && /bar\.style\.transition = "width 3s linear"/.test(stepsG));
check("pace: the settings offer four paces as one radio group, and save the choice", /data-pace="' \+ x\[0\]/.test(viewsG) && /\[\[1, "רגיל"\], \[1\.5, "איטי פי 1\.5"\], \[2, "איטי פי 2"\], \[0, "בלי הגבלה"\]\]/.test(viewsG) && /ST\.set\.pace = \+pcb\.dataset\.pace; save\(\);/.test(viewsG));
/* what's new */
var wnx = { Math: Math, Date: Date, APP_VERSION: (mainG.match(/APP_VERSION = "([^"]+)"/) || [])[1] };
vm.createContext(wnx);
vm.runInContext(wnG + "\nvar ST = {}, saves = 0; function save() { saves++; } function ic() { return ''; } function openPage() {}", wnx);
var WNx = wnx.WN, vers = WNx.filter(function (e) { return e.v; }).map(function (e) { return e.v; });
check("what's new: every entry has a title and changes, versions run from newest to oldest, and the newest is this version",
  WNx.length >= 5 && WNx.every(function (e) { return e.t && e.d.length && e.d.every(function (x) { return typeof x === "string" && x.length > 20; }); }) && vers.join() === vers.slice().sort().reverse().join() && WNx[0].v === wnx.APP_VERSION, wnx.APP_VERSION);
function due(st) { wnx.ST = st; return vm.runInContext("wnDue()", wnx); }
var nst = { wn: "new", log: [] }, ost = { log: [{ k: "p" }] };
check("what's new: shown once to someone who used an earlier version; never to a new install, even after it answers",
  due(ost) === true && due({ wn: "2026.12.10f", log: [{}] }) === true && due(nst) === false && nst.wn === WNx[0].v && (nst.log.push({}), due(nst)) === false && due({ log: [] }) === false);
wnx.ST = { log: [{}] }; vm.runInContext("wnSeen()", wnx);
check("what's new: 'הבנתי' or opening the page marks it seen and saves", wnx.ST.wn === WNx[0].v && wnx.saves === 1 && due(wnx.ST) === false && /function openWN\(\) \{ wnSeen\(\); openPage\("whatsnew"\); \}/.test(wnG));
check("what's new: the card on Today, the page, the button in the settings, and the build order",
  /if \(wnDue\(\)\) h \+= wnPlate\(\);/.test(viewsG) && /PAGE === "whatsnew"/.test(fs.readFileSync(path.join(SRC, "extra.js"), "utf8")) && /data-wnopen/.test(viewsG) && /wn: function \(\)/.test(mainG) && /wnok: function \(\) \{ wnSeen\(\); render\(\); \}/.test(mainG) && /"life\.js", "whatsnew\.js", "views\.js"/.test(buildG));
/* the accessibility fixes, and the build check */
check("accessibility: difficulty chips are radios with aria-checked only; the level button's name is its own text; every sheet is named by its title",
  !/data-a="diff"[^>]*aria-pressed/.test(viewsG) && !/class="lvl"[^>]*aria-label/.test(gameG) && /lv-n" aria-hidden="true"/.test(gameG) && /sheetName\(s\); openLayer\("scrim"\)/.test(viewsG) && /s\.setAttribute\("aria-labelledby", t\.id\)/.test(viewsG));
check("accessibility: chunk buttons say their number; headings in questions and lessons never skip a level",
  /aria-label="גוש של ' \+ n \+ \(n === 1 \? " ספרה" : " ספרות"\)/.test(memG) && /<div class="conf"><h3>כמה אתם בטוחים בתשובה\?<\/h3>/.test(stepsG) && !/<div class="conf"><h4>/.test(memG + stepsG) && /var hx = "h2";/.test(viewsG) && /hx = "h3"; \}/.test(viewsG) && /<h2 class="sr">האימון של היום<\/h2>/.test(viewsG));
check("build: stops on a duplicate top-level name (function, var, STEPS.x or VIEWS.x)", /def duplicate_names\(\):/.test(buildG) && /dups = duplicate_names\(\)\n    if dups:\n        raise SystemExit/.test(buildG));

if (process.env.MCSTAT) console.log("mcq ok " + Math.round(mcOK / D.RANGE.length * 100) + "% pos " + mcPos.join("/") + " exact " + Math.round(mcExact / mcN * 100) + "%");
console.log((fails ? "FAILED" : "OK") + ": " + passes + " checks passed, " + fails + " failed");
console.log("thinking longest " + Math.round(tl * 100) + "%, lessons " + Math.round(ll * 100) + "%, stories " + Math.round(sl * 100) + "%, scale middle " + Math.round(mid * 100) + "%, true shown " + Math.round(tr / tot * 100) + "%");
console.log("generated longest " + Math.round(gLong / gUniq * 100) + "%, famous shown " + Math.round(famIn / bankN * 100) + "% (bank " + Math.round(famBase * 100) + "%), generated " + Math.round(genN / allN * 100) + "%, level effect " + dLow.toFixed(2) + " → " + dHigh.toFixed(2));
process.exit(fails ? 1 : 0);
