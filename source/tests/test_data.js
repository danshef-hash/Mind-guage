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
  "\n;this.LESSONS = LESSONS; this.D = { RANGE: RANGE, BIN: BIN, THINK: THINK, FERMI: FERMI, STORIES: STORIES, BAYES: BAYES, NOUNS: NOUNS, NAMES_M: NAMES_M, NAMES_F: NAMES_F, JOBS: JOBS, CITIES: CITIES, CATS: CATS, SRC_R: SRC_R, SRC_B: SRC_B };", ctx);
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
D.STORIES.forEach(function (s, i) {
  check("story " + i + " has 4 questions", s.q.length === 4);
  s.q.forEach(function (q, k) { check("story " + i + "." + k + " options", q[1].length === 4 && dups(q[1]).length === 0 && q[2] === 0); });
});
check("story titles unique", dups(D.STORIES.map(function (s) { return s.t; })).length === 0);
D.BAYES.forEach(function (b, i) { check("bayes " + i + " fields", b.t && b.x && b.q && b.e && b.base && (b.sens || b.fpFromSens)); });
var LQ = []; ctx.LESSONS.forEach(function (l) { (l.b || []).forEach(function (b) { if (b[0] === "q") LQ.push(b); }); });
LQ.forEach(function (b, i) { check("lesson question " + i + " answer and hint", b[3] >= 0 && b[3] < b[2].length && !!b[4] && !!b[5]); });
["NOUNS", "NAMES_M", "NAMES_F", "CITIES"].forEach(function (k) { check(k + " has no duplicates", dups(D[k]).length === 0, dups(D[k]).join(",")); });
check("male and female names do not overlap", D.NAMES_M.filter(function (n) { return D.NAMES_F.indexOf(n) >= 0; }).length === 0);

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

/* ---------- logic: shown scale and true/false balance ---------- */
var core = fs.readFileSync(path.join(SRC, "core.js"), "utf8"), steps = fs.readFileSync(path.join(SRC, "steps.js"), "utf8");
function grab(src, name) { var i = src.indexOf("function " + name + "("), d = 0; for (var k = src.indexOf("{", i); k < src.length; k++) { if (src[k] === "{") d++; else if (src[k] === "}") { d--; if (!d) return src.slice(i, k + 1); } } }
var lx = { console: console, Math: Math, Date: Date, RANGE: D.RANGE, BIN: D.BIN, FERMI: D.FERMI };
vm.createContext(lx);
vm.runInContext(["clamp", "sig", "niceStep", "sum", "shuffle", "sample", "diffOf", "pickBank"].map(function (n) { return grab(core, n); }).join("\n") + "\n" + grab(steps, "shownScale") +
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

console.log((fails ? "FAILED" : "OK") + ": " + passes + " checks passed, " + fails + " failed");
console.log("thinking longest " + Math.round(tl * 100) + "%, lessons " + Math.round(ll * 100) + "%, stories " + Math.round(sl * 100) + "%, scale middle " + Math.round(mid * 100) + "%, true shown " + Math.round(tr / tot * 100) + "%");
process.exit(fails ? 1 : 0);
