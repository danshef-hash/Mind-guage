/* ============ the daily challenge ============
   Seven calibration questions, once a day, in the same order every day: 4 ranges at 90%, 2 true/false statements with
   confidence and 1 multiple choice with confidence. One score a day, the sum of the calibration points (proper scores,
   so honesty pays), and the same shape every day so days can be compared: personal best, the last 7 challenges, and a
   streak of challenge days. Everything stays on the device; the result can be shared as text. */
var CHAL_PAT = ["r", "b", "r", "q", "r", "b", "r"];
function chalState() {
  if (!ST.chal || typeof ST.chal !== "object") ST.chal = { res: [], cur: null };
  if (!Array.isArray(ST.chal.res)) ST.chal.res = [];
  return ST.chal;
}
function chalToday() { var t = dayNum(); return chalState().res.filter(function (r) { return r.d === t; })[0] || null; }
function chalStreak() {
  var days = {}, t = dayNum(); chalState().res.forEach(function (r) { days[r.d] = 1; });
  var d = days[t] ? t : t - 1, n = 0; while (days[d]) { n++; d--; } return n;
}
function chalBest(excl) { var a = chalState().res.filter(function (r) { return r !== excl; }); return a.length ? Math.max.apply(null, a.map(function (r) { return r.pts; })) : null; }
function chalAvg(n, excl) { var a = chalState().res.filter(function (r) { return r !== excl; }).slice(-n); return a.length ? Math.round(mean(a.map(function (r) { return r.pts; }))) : null; }

function startChal() {
  if (chalToday()) { render(); return; }
  var r = pickBank("r", 4), b = pickBank("b", 2), q = pickBank("r", 1, mcqOK), steps = [], ri = 0, bi = 0;
  CHAL_PAT.forEach(function (k) {
    if (k === "r" && ri < r.length) steps.push({ type: "rng", i: r[ri++], c: .9 });
    else if (k === "b" && bi < b.length) steps.push({ type: "bin", i: b[bi++] });
    else if (k === "q" && q.length) steps.push({ type: "mcq", i: q[0] });
  });
  chalState().cur = { d: dayNum(), t0: Date.now(), n: steps.length }; save();
  startRun({ title: "אתגר היום", steps: steps, kind: "chal" });
}
/* closes the challenge that is open: at its end, when it is left halfway (the answers given so far count, the rest score
   nothing), or at the next start of the app. A challenge left before the first answer is not counted. */
function chalFinalize() {
  var C = chalState(), cur = C.cur; if (!cur) return null;
  C.cur = null;
  if (C.res.some(function (r) { return r.d === cur.d; })) { save(); return null; }
  var n = cur.n || CHAL_PAT.length, E = ST.log.filter(function (e) { return e.dc && (e.t || 0) >= cur.t0; }).slice(0, n);
  if (!E.length) { save(); return null; }
  function kk(a) { return [a.filter(function (e) { return e.ok; }).length, a.length]; }
  var res = {
    d: cur.d, t: Date.now(), n: n, a: E.length, pts: sum(E.map(function (e) { return e.cp || 0; })),
    m: E.map(function (e) { var p = e.cp || 0; return p >= 15 ? "g" : p >= 0 ? "y" : "r"; }).join("") + new Array(n - E.length + 1).join("-"),
    R: kk(E.filter(function (e) { return e.k === "r"; })), B: kk(E.filter(function (e) { return e.k === "p"; })), Q: kk(E.filter(function (e) { return e.k === "q"; }))
  };
  C.res.push(res); if (C.res.length > 500) C.res = C.res.slice(-500);
  save(); return res;
}

/* ---------- showing a result ---------- */
var CHAL_MK = { g: ["g", "חזק"], y: ["y", "בינוני"], r: ["r", "הפסד נקודות"], "-": ["n", "לא נענתה"] };
function chalMarks(m) {
  var parts = m.split("");
  return '<div class="chal-marks" role="img" aria-label="' + parts.map(function (c, i) { return "שאלה " + (i + 1) + ": " + CHAL_MK[c][1]; }).join(", ") + '">' +
    parts.map(function (c) { return '<i class="' + CHAL_MK[c][0] + '"></i>'; }).join("") + "</div>";
}
/* the last 14 days, one bar a day; a day without a challenge stays empty */
function chalBars() {
  var t = dayNum(), by = {}, R = chalState().res; R.forEach(function (r) { by[r.d] = r; });
  var mx = Math.max(1, Math.max.apply(null, R.slice(-60).map(function (r) { return Math.abs(r.pts); }).concat([1]))), cells = "", alt = [];
  for (var d = t - 13; d <= t; d++) {
    var r = by[d], dd = new Date(d * 86400000), lab = HEB_DAYS[dd.getUTCDay()];
    if (r) alt.push(dd.getUTCDate() + "." + (dd.getUTCMonth() + 1) + ": " + r.pts);
    cells += '<span class="' + (r ? (r.pts < 0 ? "neg" : "on") : "") + (d === t ? " now" : "") + '"><b style="height:' + (r ? Math.max(6, Math.round(44 * Math.abs(r.pts) / mx)) : 3) + 'px"></b><small>' + lab + "</small></span>";
  }
  return '<div class="chal-bars" role="img" aria-label="' + (alt.length ? "נקודות האתגר בשבועיים האחרונים: " + alt.join(", ") : "עוד אין אתגרים בשבועיים האחרונים") + '" style="direction:ltr">' + cells + "</div>";
}
function chalInsight(res) {
  if (res.a < res.n) return "האתגר הופסק באמצע, ולכן השאלות שלא נענו קיבלו 0 נקודות.";
  if (res.R[1] && res.R[0] <= res.R[1] - 2) return "רוב הנקודות הלכו בטווחים שפספסו. טווח קצת רחב יותר עולה מעט נקודות, ופספוס עולה הרבה.";
  if (res.R[1] && res.R[0] === res.R[1] && res.m.split("").filter(function (c, i) { return CHAL_PAT[i] === "r" && c === "y"; }).length >= 2) return "כל הטווחים פגעו, אבל חלקם רחבים. כשאתם בטוחים יותר, אפשר לצמצם.";
  if (res.B[1] && res.m.indexOf("r") >= 0 && res.B[0] < res.B[1]) return "טעות בביטחון גבוה עולה הרבה נקודות. 90% ו-99% שווים את זה רק כשטעות באמת תפתיע אתכם.";
  return "אותו מבנה בכל יום, כך שהמספר הזה בר השוואה למחר. המגמה לאורך שבועות אומרת יותר מיום אחד.";
}
function chalLines(res) {
  var best = chalBest(res), avg = chalAvg(7, res), sk = chalStreak(), L = [];
  L.push(["טווחים של 90% שפגעו", res.R[0] + " מתוך " + res.R[1]]);
  if (res.B[1]) L.push(["טענות נכונות", res.B[0] + " מתוך " + res.B[1]]);
  if (res.Q[1]) L.push(["בחירה מרובה", res.Q[0] ? "צדקתם" : "טעיתם"]);
  L.push(["השיא שלכם", best == null ? "זה האתגר הראשון" : res.pts > best ? "שיא חדש! הקודם: <bdi dir='ltr'>" + signed(best) + "</bdi>" : "<bdi dir='ltr'>" + signed(best) + "</bdi>"]);
  if (avg != null) L.push(["ממוצע 7 האתגרים הקודמים", "<bdi dir='ltr'>" + signed(avg) + "</bdi>"]);
  L.push(["רצף אתגרים", sk === 1 ? "יום אחד" : sk + " ימים"]);
  return L;
}
function chalShareText(res) {
  var dd = new Date(res.d * 86400000), E = { g: "🟩", y: "🟨", r: "🟥", "-": "⬜" };
  return "Mind Gauge · אתגר היום · " + dd.getUTCDate() + "." + (dd.getUTCMonth() + 1) + "\n" + res.m.split("").map(function (c) { return E[c]; }).join("") + "\n" +
    signed(res.pts) + " נקודות כיול · טווחים " + res.R[0] + "/" + res.R[1] + " · רצף " + chalStreak();
}
function chalShare(res) {
  res = res || chalToday(); if (!res) return;
  var txt = chalShareText(res);
  if (navigator.share) { navigator.share({ text: txt }).catch(function () { }); return; }
  try { navigator.clipboard.writeText(txt).then(function () { toastSheet("הועתק", "התוצאה הועתקה. אפשר להדביק אותה בכל הודעה."); }, function () { toastSheet("התוצאה שלכם", "<bdi style='white-space:pre-line'>" + esc(txt) + "</bdi>"); }); }
  catch (e) { toastSheet("התוצאה שלכם", "<bdi style='white-space:pre-line'>" + esc(txt) + "</bdi>"); }
}

function finishChal(el) {
  var res = chalFinalize() || chalToday();
  award(15); touchDay(); learnRunEnd(); save();
  if (!res) { closeLayer("play", true); return; }
  var best = chalBest(res), rec = best != null && res.pts > best;
  el.innerHTML = '<div class="sum-hero">' + ic("chal") + "<h2>" + (rec ? "שיא חדש!" : "האתגר של היום הושלם") + '</h2><div class="chal-big ltr">' + signed(res.pts) + "</div><p>נקודות כיול. האתגר הבא מחר.</p></div>" +
    chalMarks(res.m) +
    '<div class="lines">' + chalLines(res).map(function (l) { return "<div><span>" + l[0] + "</span><b>" + l[1] + "</b></div>"; }).join("") + "</div>" +
    chalBars() + '<div class="insight">' + chalInsight(res) + "</div>" +
    '<div class="btn-row"><button class="btn soft" type="button" data-share>' + ic("share") + "לשתף את התוצאה</button><button class=\"btn\" type=\"button\" data-end>סיום</button></div>";
  el.querySelector("[data-share]").addEventListener("click", function () { chalShare(res); });
  el.querySelector("[data-end]").addEventListener("click", function () { closeLayer("play", true); });
  setTimeout(checkAch, 400);
}

/* ---------- the Today screen ---------- */
function chalPlate() {
  var res = chalToday(), sk = chalStreak(), best = chalBest(res);
  var h = '<section class="plate chal-plate"><h3>' + ic("chal") + "אתגר היום</h3>";
  if (res) {
    h += '<div class="chal-done"><div class="chal-big ltr">' + signed(res.pts) + "</div><div><b>נקודות כיול היום</b><small>" +
      (best == null ? "האתגר הראשון שלכם" : res.pts > best ? "שיא חדש" : "השיא: <bdi dir='ltr'>" + signed(best) + "</bdi>") + " · רצף: " + (sk === 1 ? "יום אחד" : sk + " ימים") + "</small></div></div>" +
      chalMarks(res.m) + (res.a < res.n ? '<p class="note">הופסק אחרי ' + res.a + " מתוך " + res.n + " שאלות.</p>" : "") +
      '<p class="note">האתגר הבא מחר.</p><button class="btn soft wide" type="button" data-a="chalshare">' + ic("share") + "לשתף את התוצאה</button>";
  } else {
    h += "<p>7 שאלות כיול, כ-3 דקות: 4 טווחים, 2 טענות ובחירה מרובה. ציון אחד ליום, ואותו מבנה בכל יום, כדי שתוכלו להשוות לעצמכם.</p>" +
      (sk || best != null ? '<p class="note">' + (sk ? "רצף אתגרים: " + (sk === 1 ? "יום אחד" : sk + " ימים") + ". " : "") + (best != null ? "השיא שלכם: <bdi dir='ltr'>" + signed(best) + "</bdi>." : "") + "</p>" : "") +
      '<button class="btn wide" type="button" data-a="chal">' + ic("chal") + "לאתגר של היום</button>";
  }
  return h + "</section>";
}

/* ---------- the progress screen ---------- */
function chalCard() {
  var R = chalState().res;
  if (!R.length) return '<div class="card"><h3>אתגר היום</h3><div class="empty">עוד לא עשיתם אתגר. הוא מחכה במסך ״היום״.</div></div>';
  var last = R.slice(-10).reverse();
  return '<div class="card"><h3>אתגר היום</h3><p class="cap">7 שאלות בכל יום, באותו מבנה. המספר הוא סכום נקודות הכיול: טווח צר שפוגע וביטחון שמתאים למציאות מרוויחים, פספוס וביטחון יתר מפסידים.</p>' +
    '<div class="kv"><div><b class="ltr">' + signed(chalBest()) + "</b><span>שיא</span></div><div><b class='ltr'>" + signed(chalAvg(7)) + "</b><span>ממוצע 7 אחרונים</span></div><div><b>" + chalStreak() + "</b><span>ימים ברצף</span></div><div><b>" + R.length + "</b><span>אתגרים</span></div></div>" +
    chalBars() +
    '<table class="tbl" style="margin-top:10px"><thead><tr><th>יום</th><th>נקודות</th><th>טווחים</th><th>סימון</th></tr></thead><tbody>' +
    last.map(function (r) { var dd = new Date(r.d * 86400000); return "<tr><td>" + dd.getUTCDate() + "." + (dd.getUTCMonth() + 1) + "</td><td><bdi dir='ltr'>" + signed(r.pts) + "</bdi></td><td>" + r.R[0] + "/" + r.R[1] + "</td><td>" + chalMarks(r.m).replace('class="chal-marks"', 'class="chal-marks sm"') + "</td></tr>"; }).join("") +
    "</tbody></table></div>";
}
