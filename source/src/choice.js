/* ============ calibration: multiple choice with confidence ============
   Four numbers made from a range question: the true answer and three wrong ones. The wrong ones stay inside the item's
   own scale and outside its accepted range (data_acc.js). They are spaced with random gaps on the item's scale (log or
   linear), the right answer sits at a random place among the four, and every option is rounded to the answer's own
   precision, so neither the gaps nor an "exact looking" number point at the right one. */
function sigOf(v) { var s = String(Math.abs(v)).replace(/e.*$/, "").replace(".", "").replace(/^0+/, "").replace(/0+$/, ""); return Math.max(1, s.length); }
function roundSig(x, n) {
  if (!x) return 0;
  var p = Math.pow(10, Math.floor(Math.log(Math.abs(x)) / Math.LN10) - n + 1);
  return +(Math.round(x / p) * p).toPrecision(12);
}
function mcqOpts(it, i) {
  var a = it[2], lo = it[4], hi = it[5], sc = it[6], acc = accOf(i), isLog = sc === "log" && lo > 0 && a > 0;
  var ints = Math.round(a) === a, sig = Math.min(4, sigOf(a));
  var T = isLog ? Math.log : function (x) { return x; }, U = isLog ? Math.exp : function (x) { return x; };
  var span = T(hi) - T(lo), base = sc === "y" ? Math.max(1, span / 12) : span / 10;
  if (!(span > 0)) return null;
  var minGap = isLog ? Math.log(1.25) : sc === "y" ? 1 : base * .45;
  function fix(x) { if (sc === "y" || (ints && Math.abs(x) < 20)) return Math.round(x); x = roundSig(x, sig); return ints ? Math.round(x) : x; }
  function txt(x) { return fmtAns(x, sc); }
  /* the right answer's place: tried in random order, so every place that fits the scale is equally likely */
  function at(pos, g) {
    for (var tries = 0; tries < 15; tries++) {
      var t = T(a), out = [], x, k;
      for (x = t, k = 0; k < pos; k++) { x -= g * (.8 + Math.random() * 1.3); out.push(fix(U(x))); }
      for (x = t, k = 0; k < 3 - pos; k++) { x += g * (.8 + Math.random() * 1.3); out.push(fix(U(x))); }
      var all = out.concat([a]).sort(function (p, q) { return p - q; }), good = true;
      for (k = 0; k < all.length && good; k++) {
        var v = all[k];
        if (v < lo || v > hi || (isLog && v <= 0)) good = false;
        else if (v !== a && acc && v >= acc[0] && v <= acc[1]) good = false;
        else if (k && (T(v) - T(all[k - 1]) < minGap || txt(v) === txt(all[k - 1]))) good = false;
      }
      if (good) return all;
    }
    return null;
  }
  for (var g = base, round = 0; round < 3; round++, g *= .75) {
    var order = shuffle([0, 1, 2, 3]);
    for (var j = 0; j < 4; j++) { var res = at(order[j], g); if (res) return res; }
  }
  return null;
}
var MCQ_OK = {};
function mcqOK(i) { if (!(i in MCQ_OK)) MCQ_OK[i] = !!(RANGE[i] && mcqOpts(RANGE[i], i)); return MCQ_OK[i]; }

STEPS.mcq = function (st, el, done) {
  var it = RANGE[st.i], opts = mcqOpts(it, st.i), choice = null, tShow = Date.now(), rp = rpMark(st, "r");
  if (!opts) { done({ k: "x" }); return; }
  /* % and degrees stick to the number, inside the same direction-isolated run; other units follow after a space */
  var tight = /^(%|°)/.test(it[3] || ""), u = it[3] && !tight ? " " + esc(it[3]) : "", tn = topicNoteR(it[0]);
  function optTxt(v) { return "<bdi>" + fmtAns(v, it[6]) + (tight ? esc(it[3]) : "") + "</bdi>" + u; }
  el.innerHTML = kicker("mcq", "בחירה מרובה, " + esc(CATS[it[0]])) + '<p class="qtext">' + esc(it[1]) + '</p><p class="inst">בחרו תשובה, ואחר כך כמה אתם בטוחים בה. 25% זה ניחוש בין ארבע.</p>' +
    (tn ? '<p class="coach">' + ic("target") + "<span>" + tn + "</span></p>" : "") +
    '<div class="opts" data-o>' + opts.map(function (v, k) { return '<button class="opt" type="button" data-oi="' + k + '"><span class="k">' + "אבגד"[k] + '</span><span>' + optTxt(v) + "</span></button>"; }).join("") +
    '</div><div data-c></div><div data-f></div>';
  rpDecorate(st, el, done);
  var cbox = el.querySelector("[data-c]"), set = confSet(4);
  el.querySelectorAll("[data-oi]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (el.dataset.done) return; choice = +b.dataset.oi; haptic("tap");
      el.querySelectorAll("[data-oi]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (!cbox.innerHTML) { cbox.innerHTML = confHTML(4); cbox.querySelectorAll("[data-ci]").forEach(function (c) { c.addEventListener("click", function () { answer(set[+c.dataset.ci][0]); }); }); cbox.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    });
  });
  function answer(p) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var right = opts.indexOf(it[2]), ok = choice === right;
    var le = { k: "q", s: it[0], p: p, ok: ok ? 1 : 0, i: st.i, n: 4, ms: Date.now() - tShow }; if (rp) le.rp = 1;
    logAns(le); rpDone(el);
    var pts = LAST_CP, added = !ok && p >= .7, t0 = Date.now();
    if (added) { srsAdd("r:" + st.i); save(); }
    haptic(ok ? "good" : "bad"); cbox.innerHTML = "";
    var box = el.querySelector("[data-o]"); box.classList.add("locked");
    box.querySelectorAll("[data-oi]").forEach(function (x) { var k = +x.dataset.oi; if (k === right) x.classList.add("right"); else if (k === choice) x.classList.add("wrong"); });
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "צדקתם" : "טעיתם",
      "בחרתם בביטחון <bdi>" + Math.round(p * 100) + "%</bdi>." + (ok ? "" : " התשובה: " + ansTxt(it, st.i) + "."), esc(it[7]),
      '<div class="s" style="margin-top:6px">ניקוד כיול לשאלה: <b><bdi dir="ltr">' + signed(pts || 0) + "</bdi></b>. ניחוש של 25% נותן 0, ו-99% עם תשובה נכונה נותן 25.</div>" +
      (added ? '<div class="s">השאלה נוספה לחזרה המרווחת, כי היא הפתיעה אתכם.</div>' : "") + yearNote("r", st.i)) + repLink("r", st.i) + contBtn();
    bindNext(el, function () { learnDwell(it[0], t0); done({ k: "q", ok: ok, p: p, s: it[0], rp: rp ? 1 : 0 }); });
  }
};

/* ============ calibration: forecasting events that already happened (pastcasting) ============
   A real question as it looked on a given date, with what was known then. The answer is graded like a true/false
   statement (Brier), and goes into the calibration chart. Remembering the outcome spoils the question, so it can be
   skipped without counting, once per step. The other question is one never answered before when there is one (rpNext).
   A question answered before is marked as such, and its button also names remembering the last answer. */
STEPS.past = function (st, el, done) {
  var it = PAST[st.i], choice = null, tShow = Date.now(), rp = rpMark(st, "pc");
  el.innerHTML = kicker("past", "תחזית לאחור, " + esc(PAST_CATS[it.c] || "")) + '<p class="asof">' + ic("time") + "<span>נכון ל<b>" + esc(monthTxt(it.d)) + "</b></span></p>" +
    '<p class="pastx">' + esc(it.x) + '</p><p class="qtext sm">' + esc(it.q) + '</p><p class="inst">דמיינו שהיום הוא התאריך שלמעלה. כן או לא, ואחר כך כמה אתם בטוחים.</p>' +
    '<div class="tf"><button type="button" data-tf="1">' + ic("check") + 'כן</button><button type="button" data-tf="0">' + ic("x") + 'לא</button></div><div data-c></div><div data-f></div>' +
    '<button class="link" type="button" data-known style="margin-top:14px">' + (rp ? "אני זוכר/ת מה קרה, או את התשובה מהפעם הקודמת. לשאלה אחרת, בלי ניקוד" : "אני זוכר/ת מה קרה. לשאלה אחרת, בלי ניקוד") + "</button>";
  rpDecorate(st, el, done);
  var cbox = el.querySelector("[data-c]");
  el.querySelector("[data-known]").addEventListener("click", function () {
    if (el.dataset.done) return; el.dataset.done = 1;
    ST.pastKnown = (ST.pastKnown || 0) + 1; save();
    var nx = st.alt ? null : rpNext({ type: "past", i: st.i });
    if (nx) { el.dataset.done = ""; if (RUN && RUN.steps[RUN.i] === st) RUN.steps[RUN.i] = nx; STEPS.past(nx, el, done); }
    else done({ k: "x" });
  });
  el.querySelectorAll("[data-tf]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (el.dataset.done) return;
      choice = b.dataset.tf === "1"; haptic("tap");
      el.querySelectorAll("[data-tf]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (!cbox.innerHTML) { cbox.innerHTML = confHTML(2); cbox.querySelectorAll("[data-ci]").forEach(function (c) { c.addEventListener("click", function () { answer(CONF2[+c.dataset.ci][0]); }); }); cbox.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    });
  });
  function answer(p) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var ok = choice === !!it.y;
    var le = { k: "p", s: "past", p: p, ok: ok ? 1 : 0, i: st.i, ch: choice ? 1 : 0, ms: Date.now() - tShow }; if (rp) le.rp = 1;
    logAns(le);
    haptic(ok ? "good" : "bad"); cbox.innerHTML = "";
    var kn = el.querySelector("[data-known]"); if (kn) kn.remove();
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "צדקתם" : "טעיתם",
      "עניתם ״" + (choice ? "כן" : "לא") + "״ בביטחון <bdi>" + Math.round(p * 100) + "%</bdi>. מה שקרה: <b>" + (it.y ? "כן" : "לא") + "</b>.", esc(it.e),
      (it.m ? '<div class="s" style="margin-top:6px"><b>מה העריכו אז:</b> ' + esc(it.m) + "</div>" : "") + '<div class="s" style="margin-top:6px">' + brierTxt(p, ok) + "</div>") + contBtn();
    bindNext(el, function () { done({ k: "p", ok: ok, p: p, s: "past", rp: rp ? 1 : 0 }); });
  }
};

/* ---------- progress: multiple choice by confidence level ---------- */
function mcqCard() {
  var Q = calLog().filter(function (e) { return e.k === "q"; });
  if (Q.length < 3) return "";
  var lv = confSet(4), m = mean(Q.map(function (e) { return e.p; })), a = mean(Q.map(function (e) { return e.ok ? 1 : 0; }));
  var rows = lv.map(function (c) {
    var x = Q.filter(function (e) { return Math.abs(e.p - c[0]) < .02; }), k = x.filter(function (e) { return e.ok; }).length, w = wilson(k, x.length);
    return "<tr><td>" + c[1] + "</td><td>" + x.length + "</td><td>" + (x.length ? pct(k / x.length) : "—") + "</td><td>" + (x.length ? "<bdi>" + pct(w[0]) + "–" + pct(w[1]) + "</bdi>" : "—") + "</td></tr>";
  }).join("");
  return '<div class="card"><h3>בחירה מרובה עם ביטחון</h3><p class="cap">ארבע תשובות, ואחוז ביטחון מ-25%. מכויל זה כשבכל רמה אחוז הצדקתם קרוב לאחוז שבחרתם.</p>' +
    '<div class="kv"><div><b class="ltr">' + pct(m) + "</b><span>ביטחון ממוצע</span></div><div><b class='ltr'>" + pct(a) + "</b><span>צדקתם (" + Q.length + ")</span></div><div><b class='ltr'>" + signed((m - a) * 100) + "</b><span>ביטחון יתר</span></div></div>" +
    '<table class="tbl" style="margin-top:10px"><thead><tr><th>ביטחון</th><th>תשובות</th><th>צדקתם</th><th>טווח סביר</th></tr></thead><tbody>' + rows + "</tbody></table></div>";
}
