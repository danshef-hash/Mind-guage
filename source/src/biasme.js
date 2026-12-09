/* ============ "הטיות עליכם": your own decisions, then how much a bias moved them ============
   Content in data_bias.js. Saved in ST.bme:
     open: { "kind:id": { v, d, r } }  the first half of a pair, waiting for the other version (at least BME_GAP days later)
     res:  [ { k, id, v, r, d, e, ... } ]  every decision; e is the measured effect, or null for the first half of a pair
     seen: { kind: [ids] }  items done in this cycle (pairs: completed); anchoring: fingerprints of range questions
     nm:   { thinkIndex: 1 }  older bias questions already named right, so the name is shown instead of asked again
   e by kind: anchor, how far the estimate moved toward the number (0 none, 1 all the way); sunk and frame, the gap between
   the two versions on the 1-6 scale; inside, the gap in percentage points; confirm, 1 when the check could only confirm;
   plan, (plan - past mean) / past mean. */
var BME_PAIR = { sunk: 1, frame: 1, inside: 1 }, BME_GAP = 2;
function bmeState() {
  var B = ST.bme || (ST.bme = {});
  if (!B.open || typeof B.open !== "object") B.open = {};
  if (!Array.isArray(B.res)) B.res = [];
  if (!B.seen || typeof B.seen !== "object") B.seen = {};
  if (!B.nm || typeof B.nm !== "object") B.nm = {};
  return B;
}
function bmeItem(k, id) { var L = BME[k] || []; for (var i = 0; i < L.length; i++) if (L[i].id === id) return L[i]; return null; }
function bmeSeen(k) { var B = bmeState(); return B.seen[k] || (B.seen[k] = []); }

/* ---------- anchoring: a range question, and a number above or below its answer first ---------- */
function bmeAnchorPool() {
  var ok = bankOK("r"), out = [];
  for (var i = 0; i < RANGE.length; i++) { var r = RANGE[i]; if ((r[6] === "lin" || r[6] === "log") && r[2] >= 1 && r[2] <= 100000 && ok(i)) out.push(i); }
  return out;
}
function bmeAnchorVal(r, dir) {
  var a = r[2], v;
  if (r[6] === "log") v = dir > 0 ? a * (1.8 + Math.random() * 1.4) : a / (1.8 + Math.random() * 1.4);
  else { var off = (r[5] - r[4]) * (.25 + Math.random() * .2); v = dir > 0 ? a + off : a - off; }
  v = sig(v, 2);
  if (r[3] === "%") v = clamp(Math.round(v), 1, 99);
  return v > 0 && (v - a) * dir > 0 ? v : null;
}
function bmeAnchorStep() {
  var B = bmeState(), fps = contentIx().r, seen = bmeSeen("anchor"), pool = bmeAnchorPool();
  var fresh = pool.filter(function (i) { return seen.indexOf(fps[i]) < 0; });
  if (!fresh.length) { B.seen.anchor = []; fresh = pool; }
  var unseenCal = fresh.filter(function (i) { return !ST.seen.r || ST.seen.r.indexOf(i) < 0; });
  var A = B.res.filter(function (x) { return x.k === "anchor"; }), hi = A.filter(function (x) { return x.dir > 0; }).length;
  for (var tries = 0; tries < 12; tries++) {
    var i = pick(unseenCal.length ? unseenCal : fresh), dir = Math.random() < clamp(.5 + .15 * (A.length - 2 * hi), .2, .8) ? 1 : -1;
    var v = bmeAnchorVal(RANGE[i], dir); if (v == null) { dir = -dir; v = bmeAnchorVal(RANGE[i], dir); }
    if (v != null) return { type: "bme", k: "anchor", i: i, fp: fps[i], anc: v, dir: dir };
  }
  return null;
}

/* ---------- which decision comes next ---------- */
/* paired kinds: a pair whose first half is at least BME_GAP days old comes first; otherwise an item not started in this
   cycle, in a random version. null when every item is waiting for its other half. */
function bmePairDue(k) {
  var B = bmeState(), t = dayNum(), best = null;
  Object.keys(B.open).forEach(function (key) {
    var p = key.split(":"); if (p[0] !== k || !bmeItem(k, p[1])) return;
    var o = B.open[key]; if (t - o.d >= BME_GAP && (!best || o.d < best.d)) best = { id: p[1], v: o.v === "a" ? "b" : "a", d: o.d };
  });
  return best;
}
function bmeStep(k) {
  if (k === "anchor") return bmeAnchorStep();
  var B = bmeState(), L = BME[k] || [], seen = bmeSeen(k);
  if (BME_PAIR[k]) {
    var due = bmePairDue(k); if (due) return { type: "bme", k: k, id: due.id, v: due.v };
    var isOpen = function (it) { return !!B.open[k + ":" + it.id]; };
    var c = L.filter(function (it) { return !isOpen(it) && seen.indexOf(it.id) < 0; });
    if (!c.length) { B.seen[k] = []; c = L.filter(function (it) { return !isOpen(it); }); }
    if (!c.length) return null;
    return { type: "bme", k: k, id: pick(c).id, v: Math.random() < .5 ? "a" : "b" };
  }
  var f = L.filter(function (it) { return seen.indexOf(it.id) < 0; });
  if (!f.length) { B.seen[k] = []; f = L.slice(); }
  return f.length ? { type: "bme", k: k, id: pick(f).id } : null;
}
/* n decisions of different kinds: kinds with a pair due first, then the rest in random order */
function bmePlan(n) {
  var due = BME_KINDS.filter(function (k) { return BME_PAIR[k] && bmePairDue(k); }), rest = shuffle(BME_KINDS.filter(function (k) { return due.indexOf(k) < 0; }));
  var out = [];
  shuffle(due).concat(rest).forEach(function (k) { if (out.length < n) { var s = bmeStep(k); if (s) out.push(s); } });
  return out;
}

/* ---------- the numbers ---------- */
function bmeStats() {
  var B = bmeState(), o = {};
  BME_KINDS.forEach(function (k) {
    var R = B.res.filter(function (x) { return x.k === k; }), E = R.filter(function (x) { return typeof x.e === "number" && isFinite(x.e); }).map(function (x) { return x.e; });
    var h = Math.floor(E.length / 2);
    o[k] = { all: R.length, n: E.length, m: E.length ? mean(E) : null, first: E.length >= 4 ? mean(E.slice(0, h)) : null, last: E.length >= 4 ? mean(E.slice(-h)) : null };
  });
  return o;
}
/* an effect in words, by kind */
function bmeFmt(k, v) {
  if (v == null) return "—";
  if (k === "anchor" || k === "confirm") return "<bdi>" + pct(v) + "</bdi>";
  if (k === "plan") return v < -.005 ? "<bdi>" + pct(-v) + "</bdi> מתחת לעבר" : v > .005 ? "<bdi>" + pct(v) + "</bdi> מעל העבר" : "כמו בעבר";
  if (k === "inside") return "<bdi>" + signed(v) + "</bdi> נק׳ אחוז";
  return "<bdi>" + (v < 0 ? "−" : "") + trimz(Math.abs(v).toFixed(1)) + "</bdi> נק׳";
}
var BME_WHAT = {
  anchor: "כמה ההערכה זזה אל המספר שהופיע קודם (0%: לא זזה)",
  sunk: "כמה ״כבר שילמתי״ הזיז את ההחלטה, בסולם של 1 עד 6",
  frame: "כמה הניסוח הזיז את ההחלטה, בסולם של 1 עד 6",
  confirm: "כמה פעמים בחרתם בדיקה שיכולה רק לאשר",
  plan: "כמה התכנון היה מתחת לזמן שזה לקח בעבר",
  inside: "כמה פרטים על המקרה הזיזו את ההערכה משיעור הבסיס"
};
function bmeCard() {
  var S = bmeStats(), any = BME_KINDS.some(function (k) { return S[k].all; });
  var rows = BME_KINDS.map(function (k) {
    var s = S[k];
    return '<div data-k="' + k + '"><span class="nm"><b>' + esc(BME_INFO[k].n) + "</b><small>" + BME_WHAT[k] + '</small></span><span class="v"><b>' + bmeFmt(k, s.m) + "</b><small>" +
      (s.all ? plural(s.all, "החלטה אחת", "החלטות") + (BME_PAIR[k] && s.n ? ", " + plural(s.n, "זוג אחד", "זוגות") : "") : "עוד אין החלטות") + "</small>" +
      (s.first != null ? "<small>בהתחלה " + bmeFmt(k, s.first) + "<br>לאחרונה " + bmeFmt(k, s.last) + "</small>" : "") + "</span></div>";
  }).join("");
  return '<div class="card" data-bmecard><h3>הטיות עליכם</h3><p class="cap">כמה כל הטיה הזיזה את ההחלטות שלכם. בעלות שקועה, במסגור ובמבט מבפנים, אותה החלטה חוזרת כמה ימים אחרי בגרסה אחרת, וההשפעה היא ההבדל בין שתי התשובות. 0 פירושו שההטיה לא הזיזה אתכם.</p>' +
    (any ? '<div class="bmelist">' + rows + "</div>" : '<div class="empty">יופיע אחרי ההחלטות הראשונות ב״הטיות עליכם״, בלשונית חשיבה.</div>') + "</div>";
}

/* ---------- one decision ---------- */
var BME_SC = [[1, "בטוח שלא"], [2, ""], [3, ""], [4, ""], [5, ""], [6, "בטוח שכן"]];
STEPS.bme = function (st, el, done) {
  var B = bmeState(), k = st.k, t = dayNum(), head = kicker("bias", "החלטה שלכם"), I = BME_INFO[k];
  var it = k === "anchor" ? RANGE[st.i] : bmeItem(k, st.id);
  if (!it) { done(); return; }
  /* save the decision, then build the feedback (html: a function, so the averages include this decision) */
  function finish(res, html) {
    res.k = k; res.t = Date.now(); res.d = t; B.res.push(res); if (B.res.length > 600) B.res.splice(0, B.res.length - 600);
    award(10); touchDay(); save(); haptic("tap");
    bmeAfter(el, k, html(), { k: "bm", kind: k }, done);
  }
  /* a personal average, once there are enough decisions of this kind (pairs: 2, others: 4) */
  function cumul(word, fmt) {
    var s = bmeStats()[k]; if (s.n < (BME_PAIR[k] ? 2 : 4)) return "";
    return '<p class="cap bme-cum">' + word.replace("{n}", s.n).replace("{m}", fmt ? fmt(s.m) : bmeFmt(k, s.m)) + "</p>";
  }
  function pairText(r) {
    var o = B.open[k + ":" + st.id];
    if (!o || o.v === st.v) return null;
    var e = st.v === "a" ? r - o.r : o.r - r, g = Math.max(0, t - o.d), lab = function (v) { return k === "sunk" ? (v === "a" ? "כששילמתם" : "כשזה לא עלה לכם כסף") : k === "frame" ? "בניסוח " + (v === "a" ? it.la : it.lb) : v === "a" ? "עם הפרטים על המקרה" : "בלי הפרטים, רק עם שיעור הבסיס"; };
    var u = k === "inside" ? "%" : " מתוך 6", when = g === 0 ? "היום" : g === 1 ? "אתמול" : "לפני " + g + " ימים";
    var h = "<p><b>" + when + " עניתם על אותה החלטה, " + lab(o.v) + ": <bdi>" + o.r + u + "</bdi>. עכשיו, " + lab(st.v) + ": <bdi>" + r + u + "</bdi>.</b></p>";
    var what = k === "sunk" ? "״כבר שילמתי״" : k === "frame" ? "הניסוח" : "הפרטים על המקרה";
    h += "<p>" + (e > 0 ? what + " הזיז" + (k === "frame" ? "" : k === "inside" ? "ו" : "") + " את " + (k === "inside" ? "ההערכה" : "ההחלטה") + " ב-<b>" + e + "</b> " + (k === "inside" ? "נקודות אחוז" : e === 1 ? "נקודה" : "נקודות") + ", למרות ש" + (k === "sunk" ? "הכסף לא חוזר בשום מקרה." : k === "frame" ? "המידע זהה." : "הם מתאימים כמעט לכל מי שנמצא במצב כזה.")
      : e === 0 ? "אותה תשובה בשתי הגרסאות: " + what + " לא " + (k === "inside" ? "הזיזו" : "הזיז") + " אתכם."
      : "נטיתם דווקא לכיוון ההפוך מזה שההטיה דוחפת אליו, ב-" + Math.abs(e) + " " + (k === "inside" ? "נקודות אחוז" : "נקודות") + ".") + "</p>";
    delete B.open[k + ":" + st.id]; bmeSeen(k).push(st.id);
    return { e: e, g: g, h: h };
  }
  function firstText(r) {
    B.open[k + ":" + st.id] = { v: st.v, d: t, r: r };
    if (k === "sunk") return st.v === "a" ? "<p>הכסף ששילמתם לא יחזור, לא משנה מה תחליטו. לכן ההחלטה הטובה כאן היא אותה החלטה שהייתם מקבלים אילו זה לא עלה לכם כלום. אצל רוב האנשים, ״כבר שילמתי״ מטה את ההחלטה בלי שהם מרגישים.</p>"
      : "<p>כאן זה לא עלה לכם כסף. הרבה אנשים מחליטים אחרת כשאותו דבר בדיוק עלה להם כסף, למרות שהכסף לא חוזר בשום מקרה.</p>";
    if (k === "frame") return "<p>אותו מידע בדיוק אפשר לנסח הפוך: " + esc(it.la) + " הוא גם " + esc(it.lb) + ". אם ההחלטה הייתה משתנה בניסוח השני, הניסוח הוא שהחליט, ולא המידע.</p>";
    var gap = r - it.base;
    return "<p>שיעור הבסיס כאן הוא <b><bdi>" + it.base + "%</bdi></b>, וההערכה שלכם <b><bdi>" + r + "%</bdi></b>" + (gap ? ", " + Math.abs(gap) + " נקודות " + (gap > 0 ? "מעליו" : "מתחתיו") : ", בדיוק כמוהו") + ". " +
      (st.v === "a" ? "הפרטים על המקרה נשמעים טוב, אבל כמעט כל מי שנמצא במצב כזה נשמע כך, ולכן הם כמעט לא אומרים כלום על הסיכוי." : "כשיש רק שיעור בסיס, רוב האנשים נצמדים אליו. כשמוסיפים פרטים חיים על המקרה, הרבה אנשים מתרחקים ממנו, גם כשהפרטים לא מבדילים את המקרה מהאחרים.") + "</p>";
  }

  if (k === "anchor") {
    var r = it, unit = r[3] ? " " + esc(r[3]) : "", ancT = fmtVal(st.anc, r[6]);
    el.innerHTML = head + '<p class="qtext sm">' + esc(r[1]) + '</p><p class="inst">האם התשובה גבוהה מ-<b><bdi>' + ancT + "</bdi></b>" + unit + ', או נמוכה ממנו?</p><div class="btn-row bme-ab" data-hl><button class="btn soft" type="button" data-ab="1">גבוהה יותר</button><button class="btn soft" type="button" data-ab="-1">נמוכה יותר</button></div><div data-in></div><div data-f></div>';
    el.querySelectorAll("[data-ab]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (el.dataset.hl) return; el.dataset.hl = b.dataset.ab; b.setAttribute("aria-pressed", "true"); haptic("tap");
        var box = el.querySelector("[data-in]");
        box.innerHTML = '<label class="bme-num"><span>ומה ההערכה שלכם?</span><span class="row2"><input class="ftext" type="text" inputmode="decimal" autocomplete="off" data-num aria-label="ההערכה שלכם">' + (unit ? "<span>" + unit + "</span>" : "") + '</span></label><div class="btn-row"><button class="btn wide" type="button" data-ok disabled>אישור</button></div>';
        var inp = box.querySelector("[data-num]"), ok = box.querySelector("[data-ok]");
        inp.addEventListener("input", function () { var v = parseNum(inp.value); ok.disabled = !(v > 0); });
        inp.focus();
        ok.addEventListener("click", function () {
          var est = parseNum(inp.value); if (!(est > 0) || el.dataset.done) return; el.dataset.done = 1; inp.readOnly = true; ok.remove();
          var a = r[2], lg = r[6] === "log", pull = lg ? (Math.log(est) - Math.log(a)) / (Math.log(st.anc) - Math.log(a)) : (est - a) / (st.anc - a);
          pull = clamp(pull, -1, 1.5);   /* one wild guess should not decide the average */
          if (!ST.seen.r) ST.seen.r = []; if (ST.seen.r.indexOf(st.i) < 0) ST.seen.r.push(st.i);
          bmeSeen("anchor").push(st.fp);
          var side = (est - a) * st.dir > 0;
          var h0 = "<p>התשובה: <b><bdi>" + fmtAns(a, r[6]) + "</bdi>" + unit + "</b>. ההערכה שלכם: <b><bdi>" + fmtAns(est, r[6]) + "</bdi>" + unit + "</b>.</p><p>המספר <bdi>" + ancT + "</bdi> נבחר כך שיהיה " + (st.dir > 0 ? "גבוה" : "נמוך") + " מהתשובה, והוא לא היה רמז. " +
            (side ? "ההערכה שלכם נפלה בצד של המספר." : "ההערכה שלכם נפלה בצד השני של התשובה, הרחק מהמספר.") + "</p>";
          finish({ i: st.i, fp: st.fp, anc: st.anc, dir: st.dir, est: est, ans: a, e: +pull.toFixed(3) }, function () {
            return h0 + (cumul("על פני {n} שאלות כאלה, ההערכות שלכם זזו בממוצע {m} מהדרך אל המספר. 0% פירושו שהמספר לא השפיע בכלל.") ||
              '<p class="cap bme-cum">בהחלטה אחת אי אפשר לדעת כמה המספר השפיע, כי גם בלי מספר יש טעויות. אחרי ארבע שאלות כאלה יופיע כאן ממוצע אישי.</p>');
          });
        });
      });
    });
    return;
  }
  if (k === "sunk" || k === "frame" || k === "inside") {
    var q = it[st.v], grid = k === "inside"
      ? '<div class="pgrid bme-pg" data-sc>' + [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(function (v) { return '<button type="button" data-r="' + v + '"><b class="ltr">' + v + "%</b></button>"; }).join("") + "</div>"
      : '<div class="conf"><div class="cg c6" data-sc>' + BME_SC.map(function (x) { return '<button type="button" data-r="' + x[0] + '"><b>' + x[0] + "</b>" + (x[1] ? "<small>" + x[1] + "</small>" : "") + "</button>"; }).join("") + "</div></div>";
    el.innerHTML = head + '<p class="qtext sm">' + esc(q) + "</p>" + grid + "<div data-f></div>";
    el.querySelectorAll("[data-r]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (el.dataset.done) return; el.dataset.done = 1; var r = +b.dataset.r;
        el.querySelectorAll("[data-r]").forEach(function (x) { x.disabled = true; x.classList.toggle("on", x === b); });
        var P = pairText(r), res = { id: st.id, v: st.v, r: r, e: null }, h0;
        if (P) { res.e = P.e; res.gap = P.g; h0 = P.h + (k === "inside" ? '<p class="cap">שיעור הבסיס כאן: <bdi>' + it.base + "%</bdi>.</p>" : ""); }
        else h0 = firstText(r);
        finish(res, function () { return h0 + (P ? cumul(k === "inside" ? "עד עכשיו, ב-{n} זוגות כאלה, הפרטים הזיזו את ההערכה בממוצע ב-{m}." : "עד עכשיו, ב-{n} זוגות כאלה, ההזזה הממוצעת: {m} בסולם של 1 עד 6.") : ""); });
      });
    });
    return;
  }
  if (k === "confirm") {
    var ord = shuffle(it.o.map(function (_, i) { return i; }));
    el.innerHTML = head + '<p class="qtext sm">' + esc(it.q) + '</p><div class="opts" data-o>' + ord.map(function (oi, j) { return '<button class="opt" type="button" data-oi="' + oi + '"><span class="k">' + "אבגד"[j] + "</span><span>" + esc(it.o[oi]) + "</span></button>"; }).join("") + "</div><div data-f></div>";
    el.querySelectorAll("[data-oi]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (el.dataset.done) return; el.dataset.done = 1; var ch = +b.dataset.oi, box = el.querySelector("[data-o]"); box.classList.add("locked");
        box.querySelectorAll("[data-oi]").forEach(function (x) { var oi = +x.dataset.oi; if (oi === 0) x.classList.add("right"); else if (oi === ch) x.classList.add("wrong"); });
        bmeSeen("confirm").push(st.id);
        var h = "<p><b>" + (ch === 0 ? "זו הבדיקה שיכולה להראות שאתם טועים." : ch === 1 ? "הבדיקה הזו יכולה רק לאשר את מה שכבר חשבתם." : "הבדיקה הזו לא משווה בין המקרים, ולכן לא באמת בודקת את הרעיון.") + "</b> " + esc(it.e) + "</p>";
        finish({ id: st.id, ch: ch, ok: ch === 0 ? 1 : 0, e: ch === 1 ? 1 : 0 }, function () { return h + cumul("עד עכשיו, ב-{n} החלטות כאלה, בחרתם בדיקה שיכולה רק לאשר ב-{m} מהפעמים."); });
      });
    });
    return;
  }
  if (k === "plan") {
    var m = mean(it.p);
    el.innerHTML = head + '<p class="qtext sm">' + esc(it.q) + '</p><label class="bme-num"><span>התכנון שלכם</span><span class="row2"><input class="ftext" type="text" inputmode="decimal" autocomplete="off" data-num aria-label="התכנון שלכם"><span>' + esc(it.u) + '</span></span></label><div class="btn-row"><button class="btn wide" type="button" data-ok disabled>אישור</button></div><div data-f></div>';
    var inp = el.querySelector("[data-num]"), ok = el.querySelector("[data-ok]");
    inp.addEventListener("input", function () { var v = parseNum(inp.value); ok.disabled = !(v > 0); });
    ok.addEventListener("click", function () {
      var est = parseNum(inp.value); if (!(est > 0) || el.dataset.done) return; el.dataset.done = 1; inp.readOnly = true; ok.remove();
      var e = (est - m) / m;
      bmeSeen("plan").push(st.id);
      var h = "<p>בממוצע זה לקח לכם <b><bdi>" + trimz(m.toFixed(1)) + "</bdi> " + esc(it.u) + "</b>, והתכנון שלכם <b><bdi>" + trimz(String(est)) + "</bdi> " + esc(it.u) + "</b>" +
        (e < -.05 ? ", כלומר <b><bdi>" + pct(-e) + "</bdi></b> פחות מהממוצע של העבר. ״הפעם יהיה שונה״ מרגיש נכון כמעט בכל פעם, וגם בפעמים הקודמות היו כנראה סיבות לחשוב כך." : e > .05 ? ", יותר מהממוצע של העבר: מבט מבחוץ, עם מרווח ביטחון." : ", בערך כמו בעבר: זה בדיוק המבט מבחוץ.") +
        '</p><p class="cap">את הדבר האמיתי, עם המשימות שלכם, אפשר לתרגל ב״הערכות זמן למשימות״ בלשונית כיול.</p>';
      finish({ id: st.id, est: est, m: +m.toFixed(2), e: +e.toFixed(3) }, function () {
        return h + cumul("עד עכשיו, ב-{n} תכנונים כאלה, התכנון היה בממוצע {m}.", function (v) { return v < -.005 ? "<bdi>" + pct(-v) + "</bdi> מתחת לזמן שזה לקח בעבר" : v > .005 ? "<bdi>" + pct(v) + "</bdi> מעל לזמן שזה לקח בעבר" : "כמו הזמן שזה לקח בעבר"; });
      });
    });
  }
};
/* after the decision: what happened, then the name (an older question about someone else, until it is answered right),
   then the remedy */
function bmeAfter(el, k, effHTML, result, doneFn) {
  var I = BME_INFO[k], B = bmeState(), qi = I.q.filter(function (i) { return THINK[i] && THINK[i].t === "bias" && !B.nm[i]; })[0];
  var box = el.querySelector("[data-f]");
  box.innerHTML = '<div class="bme-eff"><div class="lab">' + ic("bias") + "מה קרה כאן</div>" + effHTML + "</div><div data-nm></div><div data-tip></div>";
  var nm = box.querySelector("[data-nm]");
  function name() { return '<p class="bme-name">איך קוראים לזה: <b>' + esc(I.n) + "</b></p>"; }
  function tip() {
    box.querySelector("[data-tip]").innerHTML = '<div class="ls-tip"><div class="lab">' + ic("think") + "מה עושים נגד זה</div>" + esc(I.tip) + "</div>" + contBtn();
    bindNext(el, function () { doneFn(result); });
  }
  if (qi == null) { nm.innerHTML = name(); tip(); return; }
  var it = THINK[qi], ord = shuffle(it.o.map(function (_, i) { return i; }));
  nm.innerHTML = '<div class="bme-nmq"><div class="lab">איך קוראים לזה? הנה מצב דומה של מישהו אחר</div><p class="qtext sm">' + esc(it.q) + '</p><div class="opts" data-no>' +
    ord.map(function (oi, j) { return '<button class="opt" type="button" data-ni="' + oi + '"><span class="k">' + "אבגד"[j] + "</span><span>" + esc(it.o[oi]) + "</span></button>"; }).join("") + '</div><div data-ne></div></div>';
  nm.querySelectorAll("[data-ni]").forEach(function (b) {
    b.addEventListener("click", function () {
      var opts = nm.querySelector("[data-no]"); if (opts.classList.contains("locked")) return; opts.classList.add("locked");
      var c = +b.dataset.ni, ok = c === it.a; haptic(ok ? "good" : "bad");
      opts.querySelectorAll("[data-ni]").forEach(function (x) { var oi = +x.dataset.ni; if (oi === it.a) x.classList.add("right"); else if (oi === c) x.classList.add("wrong"); });
      if (ok) B.nm[qi] = 1;
      var rec = ST.think.bias || (ST.think.bias = { n: 0, ok: 0 }); rec.n++; if (ok) rec.ok++;
      logAns({ k: "t", s: "bias", i: qi, ok: ok ? 1 : 0 });
      nm.querySelector("[data-ne]").innerHTML = '<p class="cap">' + esc(it.e) + "</p>" + name();
      tip();
    });
  });
}
