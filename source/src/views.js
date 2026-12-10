/* ============ practice catalog & daily plan ============ */
function catOK(arr) { var c = catsOn(); return function (i) { return c.indexOf(arr[i][0]) >= 0; }; }
/* thinking questions of one type: bank items near the level for this type, famous riddles less often, and for probability
   and traps about 3 in 10 generated with fresh numbers (gen.js).
   "לעצור או לא?" (t = "trap") mixes two kinds about half and half: real traps, and questions that look the same but where the
   quick answer is right (THINK[i].fast). Which kind comes next leans toward the kind that is behind so far, never with
   certainty, so counting does not give the next one away. kind: "fast" or "trap" asks for one kind only. */
function nThink(t, n, kind) {
  if (t === "trap" && kind == null) {
    var ks = [], nf = 0, nt = 0, j;
    for (j = 0; j < n; j++) { var f = Math.random() < clamp(.5 + .2 * (nt - nf), .2, .8); ks.push(f); if (f) nf++; else nt++; }
    var FS = nf ? nThink(t, nf, "fast") : [], TS = nt ? nThink(t, nt, "trap") : [];
    return ks.map(function (f) { return (f ? FS : TS).shift(); }).filter(function (s) { return s; });
  }
  var lv = thinkLevel(t), m = 0, k, out;
  function fam(i) { return FAMOUS_T.indexOf(i) >= 0 || !!THINK[i].f; }
  function okT(i) { return THINK[i].t === t && (kind == null || !!THINK[i].fast === (kind === "fast")); }
  function bank(c) {
    return pickWeighted("th", THINK.length, c, okT,
      function (i) { var d = thinkDiff(i) - lv; return Math.exp(-d * d / 1.1) * (fam(i) ? .45 : 1); },
      function (i) { return fam(i) ? .55 : 0; }).map(function (i) { return { type: "think", i: i }; });
  }
  if (GEN[t] && kind !== "fast") for (k = 0; k < n; k++) if (Math.random() < .3) m++;
  out = bank(n - m);
  for (k = 0; k < m; k++) {
    var g = null; try { g = genThink(t, lv); } catch (e) { g = null; }
    if (g) out.splice(Math.floor(Math.random() * (out.length + 1)), 0, { type: "think", gen: g }); else out = out.concat(bank(1));
  }
  return out;
}
var PR = {
  range: { t: "טווחים של 90%", d: "גבול תחתון ועליון, כך שתהיו בטוחים ב-90%", ic: "range", sec: "cal", b: function () { return pickBank("r", 8).map(function (i) { return { type: "rng", i: i }; }); } },
  levels: { t: "טווחים ברמות שונות", d: "טווחים של 50%, 80% ו-90%: כל רמה דורשת רוחב אחר", ic: "levels", sec: "cal", b: function () { var lv = shuffle([.5, .5, .5, .8, .8, .8, .9, .9, .9]); return pickBank("r", 9).map(function (i, k) { return { type: "rng", i: i, c: lv[k] }; }); } },
  spies: { t: "חלוקת הסתברות", d: "מחלקים 100% בין חמישה מקטעים של תשובות אפשריות", ic: "spies", sec: "cal", b: function () { return pickBank("r", 6).map(function (i) { return { type: "spies", i: i }; }); } },
  bin: { t: "נכון או לא, עם ביטחון", d: "טענה, תשובה, ואחוז ביטחון מ-50 עד 99", ic: "bin", sec: "cal", b: function () { return pickBank("b", 10).map(function (i) { return { type: "bin", i: i }; }); } },
  mcq: { t: "בחירה מרובה, עם ביטחון", d: "ארבע תשובות מספריות, ואחוז ביטחון מ-25 עד 99", ic: "mcq", sec: "cal", b: function () { return pickBank("r", 8, mcqOK).map(function (i) { return { type: "mcq", i: i }; }); } },
  past: { t: "תחזיות לאחור", d: "אירועים אמיתיים שכבר הוכרעו: מה הייתם צופים אז, ובאיזה ביטחון?", ic: "past", sec: "cal", b: function () { return pickFrom("pc", PAST.length, 5).map(function (i) { return { type: "past", i: i }; }); } },
  per: { t: "תפיסה", d: "נקודות, קווים וזוויות: כיול בלי שום ידע", ic: "per", sec: "cal", b: function () { return shuffle(["dots", "lines", "angle", "lines", "dots", "angle"]).map(function (t) { return { type: t }; }); } },
  time: { t: "תחושת זמן", d: "כמה זמן עבר? טווח של 90%", ic: "time", sec: "cal", b: function () { return [1, 2, 3, 4].map(function () { return { type: "time" }; }); } },
  selfpred: { t: "ניבוי עצמי", d: "נבאו בכמה מתוך 5 טענות תצדקו", ic: "target", sec: "cal", b: function () { var s = [{ type: "selfpred" }]; pickBank("b", 5).forEach(function (i) { s.push({ type: "bin", i: i, sp: 1 }); }); s.push({ type: "selfres" }); return s; } },
  srs: { t: "חזרה מרווחת", d: "עובדות שהפתיעו אתכם ומושגים מהשיעורים", ic: "srs", sec: "ltm", b: function () { return srsDue().slice(0, 20).map(function (id) { return { type: "srs", id: id }; }); } },
  /* "מה זוכרים ממה שקוראים" took the place of "סיפור ופרטים" (December 2026). The stories stay in the bank (STORIES) and no
     longer come up; their history stays in the progress screen. */
  read: { t: "מה זוכרים ממה שקוראים", d: "טקסט קצר ושימושי, ואחר כך שליפה פתוחה: העיקר, הלמה והפרט שחשוב", ic: "story", sec: "ltm", b: function () { var r = pickFrom("rd", READS.length, 1)[0]; return [{ type: "readText", r: r }, { type: "readQ", r: r }]; } },
  words: { t: "רשימת מילים", d: "9 עד 21 מילים לפי ההצלחה שלכם, עם ניבוי של כמה תזכרו", ic: "words", sec: "ltm", b: function () { return [{ type: "words" }]; } },
  digits: { t: "טווח ספרות", d: "מדידה: כמה ספרות אתם זוכרים, קדימה ובסדר הפוך", ic: "digits", sec: "stm", b: function () { return [{ type: "digits" }]; } },
  /* chunking: numbers from life with no spaces, split by you (December 2026), in place of a number split in advance */
  chunk: { t: "מספרים מהחיים, בגושים", d: "טלפון, קוד, חניה או תור: המספר מגיע בלי רווחים, ואתם מחלקים אותו", ic: "chunk", sec: "stm", b: function () { return [{ type: "chunk" }]; } },
  grid: { t: "רצף מיקומים", d: "מדידה: כמה משבצות ברצף אתם זוכרים", ic: "grid", sec: "stm", b: function () { return [{ type: "grid" }]; } },
  palace: { t: "ארמון זיכרון", d: "10 פריטים לאורך מסלול בבית", ic: "palace", sec: "tech", b: function () { return [{ type: "palace" }]; } },
  pegs: { t: "שיטת היתדות", d: "תמונה קבועה לכל מספר מ-1 עד 10", ic: "pegs", sec: "tech", b: function () { return [{ type: "pegs" }]; } },
  prob: { t: "הסתברות", d: "שיעור בסיס, צירוף, תוחלת ו״לפחות פעם אחת״", ic: "prob", sec: "think", b: function () { return nThink("prob", 6); } },
  trap: { t: "לעצור או לא?", d: "חלק מהשאלות מטעות וחלק לא. מתי כדאי לבדוק שוב?", ic: "trap", sec: "think", b: function () { return nThink("trap", 6); } },
  /* "הטיות עליכם" (December 2026): your own decisions first, then how much a bias moved them (biasme.js). The older bias
     questions ("איזו הטיה פועלת כאן?") stay in the bank and come up only for naming, after a decision. */
  bias: { t: "הטיות עליכם", d: "החלטות קטנות שלכם. אחר כך: כמה ההטיה הזיזה אתכם, ומה עושים נגדה", ic: "bias", sec: "think", b: function () { return bmePlan(4); } },
  cause: { t: "סיבה ומקרה", d: "מתאם, גורם שלישי, רגרסיה וניסויים", ic: "cause", sec: "think", b: function () { return nThink("cause", 6); } },
  bayes: { t: "עדכון אמונה", d: "שיעור בסיס ועוד ראיה חדשה: מה הסיכוי עכשיו?", ic: "bayes", sec: "think", b: function () { return [1, 2, 3, 4, 5].map(function () { return { type: "bayes" }; }); } },
  fermi: { t: "הערכות פרמי", d: "טווח מהבטן, פירוק לחלקים, וטווח שני", ic: "fermi", sec: "think", b: function () { return pickFrom("f", FERMI.length, 3).map(function (i) { return { type: "fermi", i: i }; }); } }
};
function startPractice(key) {
  var P = PR[key]; if (!P) return;
  var steps = P.b();
  if (!steps.length) { toastSheet("אין כרטיסים לחזרה היום", "כרטיסים נוספים כשעובדה מפתיעה אתכם בתרגול הכיול, וכשעונים על שאלות בשיעורים. הם חוזרים במרווחים הולכים וגדלים."); return; }
  function again() { return { title: P.t, steps: P.b(), kind: "practice", again: again }; }
  startRun({ title: P.t, steps: steps, kind: "practice", again: key === "srs" ? null : again });
}
/* the memory drill of the day. Digit span and the location sequence left the rotation (December 2026): they measure short-term
   memory, but practising them does not improve memory in life (Melby-Lervåg, Redick & Hulme, 2016). They stay as measures. */
var DRILLS = ["words", "read", "pegs", "palace", "chunk"];
var DRILL_NAMES = { read: "טקסט ושליפה", words: "רשימת מילים", digits: "טווח ספרות", story: "סיפור ופרטים", grid: "רצף מיקומים", names: "אנשים ופרטים", pegs: "יתדות", palace: "ארמון זיכרון", chunk: "מספרים בגושים" };
function todayDrill() { return DRILLS[dayNum() % DRILLS.length]; }
/* one thinking step for the daily session: "bias" is a decision of your own now, not a naming question */
function thinkOne(t) { return t === "bias" ? (bmePlan(1)[0] || nThink("bias", 1)[0]) : nThink(t, 1)[0]; }
function pairsReady() { return ST.pending && Date.now() - ST.pending.t >= 6 * 3600000; }
function buildDaily() {
  var steps = [], d = dayNum(), drill = todayDrill(), story = null;
  if (pairsReady()) steps.push({ type: "pairsRecall" });
  if (drill === "read") { story = pickFrom("rd", READS.length, 1)[0]; steps.push({ type: "readText", r: story, later: true }); }
  /* the recipe follows what the app learned (learn.js): focus on the biggest calibration gap, and the session length */
  var plan = dailyPlan(), r = pickBank("r", plan.nr), b = pickBank("b", plan.nb);
  var RS = r.map(function (ri, k) {
    var c = plan.lv[k];
    if (c != null) return c === .9 ? { type: "rng", i: ri } : { type: "rng", i: ri, c: c };
    return d % 3 === 2 ? { type: "spies", i: ri } : d % 3 === 1 ? { type: "rng", i: ri, c: pick([.5, .8]) } : { type: "rng", i: ri };
  }), BS = b.map(function (bi) { return { type: "bin", i: bi }; }), K = [];
  while (RS.length || BS.length) { if (RS.length) K.push(RS.shift()); if (BS.length) K.push(BS.shift()); }
  /* every third day one 90% range comes as multiple choice, and every other day one pastcasting question joins */
  if (d % 3 === 0) for (var q = 0; q < K.length; q++) if (K[q].type === "rng" && !K[q].c && mcqOK(K[q].i)) { K[q] = { type: "mcq", i: K[q].i }; break; }
  /* results from life (life.js): one more range or statement, second in line, where the journal or the time estimates show
     a clear gap. Its note says why it is there. */
  if (plan.life) {
    var LA = plan.life.add, lb = LA.type === "bin" ? "b" : "r", li = pickBank(lb, 1, function (x) { return !K.some(function (k) { return k.i === x && (k.type === "bin") === (lb === "b"); }); })[0];
    if (li != null) K.splice(Math.min(1, K.length), 0, LA.type === "bin" ? { type: "bin", i: li, life: 1, lifeNote: plan.life.note } : { type: "rng", i: li, c: LA.c, life: 1, lifeNote: plan.life.note });
  }
  if (d % 2 === 1 && PAST.length) K.push({ type: "past", i: pickFrom("pc", PAST.length, 1)[0] });
  /* the perception and time-sense questions left the daily session (December 2026). They stay in free practice and in the
     monthly check. */
  K.forEach(function (s) { steps.push(s); });
  if (drill !== "read") steps.push({ type: drill });
  var th = [];
  if (d % 3 === 0) th.push({ type: "fermi", i: pickFrom("f", FERMI.length, 1)[0] });
  else if (d % 3 === 1) th.push({ type: "bayes" });
  else th.push(thinkOne(pickThinkType(["prob", "bias", "cause"])));
  th.push(nThink("trap", 1)[0]);
  if (plan.think > 2) th.push(thinkOne(pickThinkType(["prob", "bias", "cause"])));
  th.slice(0, plan.think).forEach(function (s) { steps.push(s); });
  if (story != null) steps.push({ type: "readQ", r: story });
  srsDue().slice(0, plan.srs).forEach(function (id) { steps.push({ type: "srs", id: id }); });
  if (!ST.pending || steps[0].type === "pairsRecall") steps.push({ type: "pairsLearn" });
  return { title: "אימון יומי", steps: steps, kind: "daily" };
}

/* ============ tabs ============ */
var TAB = "today", VIEWS = {};
function setTab(t) { TAB = t; render(); window.scrollTo(0, 0); }
function render() {
  $("#view").innerHTML = VIEWS[TAB]();
  $$(".nav button").forEach(function (b) { if (b.dataset.tab === TAB) b.setAttribute("aria-current", "page"); else b.removeAttribute("aria-current"); });
  var n = $(".needle"); if (n) requestAnimationFrame(function () { requestAnimationFrame(function () { n.style.transform = "rotate(" + n.dataset.deg + "deg)"; }); });
}
function dateLine() { var d = new Date(); return HEB_DAYS_L[d.getDay()] + ", " + d.getDate() + " " + HEB_MONTHS[d.getMonth()]; }
function topBar() { return '<header class="top">' + MARK + '<div><h1>Mind Gauge</h1><div class="sub">' + dateLine() + '</div></div><span class="sp"></span><button class="icon-btn" type="button" data-a="settings" aria-label="הגדרות">' + ic("gear") + "</button></header>"; }
function signed(v) { return (v > 0 ? "+" : v < 0 ? "−" : "") + Math.abs(Math.round(v)); }
function figsRow(o) {
  return '<div class="figs"><div><b>' + (o.n90 ? pct(o.rate) : "—") + '</b><span>פגיעה בטווחי 90%</span></div><div><b>' + (o.np ? "<bdi>" + pct(o.meanP) + "</bdi>" : "—") + '</b><span>ביטחון ממוצע</span></div><div><b>' + (o.np ? pct(o.acc) : "—") + "</b><span>דיוק בפועל</span></div></div>";
}
function row(a, v, icon, title, desc, meta, extra) {
  return '<button class="row" type="button" data-a="' + a + '" data-v="' + (v || "") + '"><span class="ic">' + ic(icon) + '</span><span class="tx"><b>' + title + "</b>" + (desc ? "<span>" + desc + "</span>" : "") + "</span>" + (meta ? '<span class="meta">' + meta + "</span>" : "") + (extra || ic("chev", "chev")) + "</button>";
}
function lessonRows(sec) {
  return '<div class="rows">' + LESSONS.filter(function (l) { return l.sec === sec; }).map(function (l) {
    var done = ST.lessons[l.id];
    return row("lesson", l.id, "lesson", esc(l.t), esc(l.s) + " (" + l.m + " דק׳)", "", done ? ic("check", "tick") : '<span class="ring" aria-label="עוד לא נקרא"></span>');
  }).join("") + "</div>";
}
function nextLesson() { for (var i = 0; i < LESSONS.length; i++) if (!ST.lessons[LESSONS[i].id]) return LESSONS[i]; return null; }

VIEWS.today = function () {
  var o = calc(calLog()), vd = verdict(o.oc), enough = o.n >= 10, oc = enough ? o.oc : null;
  var h = topBar() + levelStrip();
  h += '<section class="hero" aria-label="מד הביטחון">' + gaugeSVG(oc) + '<div class="read">' +
    (oc != null ? '<div class="big ltr">' + signed(oc) + '</div><div class="lbl">' + (Math.abs(oc) <= 5 ? "נקודות מהכיול המושלם" : oc > 0 ? "נקודות ביטחון יתר" : "נקודות ביטחון חסר") + '</div><span class="verdict ' + vd.c + '">' + vd.t + "</span>"
      : '<div class="big" style="font-size:26px">המד מתכייל</div><div class="lbl">' + (o.n ? "עוד " + (10 - o.n) + " תשובות והמחוג יראה איפה אתם" : "אחרי 10 תשובות המחוג יראה אם יש לכם ביטחון יתר או חסר") + "</div>") +
    "</div>" + figsRow(o) + "</section>";
  h += '<h2 class="sr">האימון של היום</h2>';
  var doneToday = ST.daily[dayNum()], due = srsDue().length, drill = todayDrill(), lc = listState().cur;
  var plan = dailyPlan();
  /* "הרשימה שלי": a list placed earlier waits for its check at the next visit, with no notifications */
  if (listReady(lc)) h += '<section class="plate listplate" data-listcard><h3>' + ic(lc.m === "pegs" ? "pegs" : "palace") + "הרשימה שלכם מחכה</h3><p>לפני " + listAgo(lc.t) + " הנחתם " + lc.it.length + " פריטים " + listOnto(lc) + ". בלי להציץ: מה נשאר? דקה או שתיים.</p>" +
    '<button class="btn wide" type="button" data-a="listcheck">' + ic("eye") + "לבדוק מה נשאר</button></section>";
  /* a backup reminder, with no notifications, and until a first monthly check is made, the opening check */
  if (bkDue()) h += bkPlate();
  if (benchNone()) h += basePlate();
  /* after an update with changes you can see, once (whatsnew.js) */
  if (wnDue()) h += wnPlate();
  var LA = plan.life ? plan.life.add : null, pnr = plan.nr + (LA && LA.type === "rng" ? 1 : 0), pnb = plan.nb + (LA && LA.type === "bin" ? 1 : 0);
  var parts = [["range", pnr === 1 ? "טווח אחד" : pnr + " טווחים"], ["bin", pnb === 1 ? "טענה אחת" : pnb + " נכון או לא"], [PR[drill] ? PR[drill].ic : "mem", DRILL_NAMES[drill]], ["think", plan.think === 1 ? "שאלת חשיבה" : plan.think + " שאלות חשיבה"]];
  if (pairsReady()) parts.unshift(["srs", "שליפה מהאימון הקודם"]);
  if (due) parts.push(["srs", Math.min(due, plan.srs) + " כרטיסי חזרה"]);
  h += '<section class="plate"><h3>האימון היומי</h3><p>כ-' + plan.min + ' דקות. כיול, זיכרון וחשיבה, מעורבבים, כי שזירה עובדת טוב יותר מתרגול חסום.</p>' +
    (plan.B.focus ? '<p class="focus-line">' + ic("target") + "<span><b>בדגש היום:</b> " + focusText(plan.B) + "</span></p>" : "") +
    (plan.life ? '<p class="focus-line" data-lifefocus>' + ic("journal") + "<span><b>מהחיים:</b> " + plan.life.text + "</span></p>" : "") +
    (doneToday ? '<div class="done-note">' + ic("check") + "האימון של היום הושלם</div>" : "") +
    '<div class="parts">' + parts.map(function (p) { return "<span>" + ic(p[0]) + p[1] + "</span>"; }).join("") + "</div>" +
    '<button class="btn wide" type="button" data-a="daily">' + ic("play") + (doneToday ? "עוד אימון" : "להתחיל") + "</button>" +
    '<button class="btn ghost wide quickbtn" type="button" data-a="quick">' + ic("quick") + "אימון מהיר: 4 שאלות, כ-3 דקות</button></section>";
  h += chalPlate();
  var sk = streak(), t = dayNum(), days = "";
  for (var i = 6; i >= 0; i--) { var dn = t - i, dd = new Date(dn * 86400000); days += '<i class="' + (ST.days[dn] ? "on" : "") + (i === 0 && !ST.days[dn] ? " now" : "") + '">' + HEB_DAYS[dd.getUTCDay()] + "</i>"; }
  h += '<div class="streak"><div><b>' + sk + "</b><small>" + (sk === 1 ? "יום ברצף" : "ימים ברצף") + '</small></div><div class="d" style="direction:ltr">' + days + "</div></div>";
  h += '<h2 class="sec">להמשיך</h2><div class="rows">';
  if (!benchNone() && benchDue() && ST.log.length >= 20) h += row("bench", "", "target", "בדיקת הכיול החודשית", "24 שאלות בלי עזרה ובלי משוב, כ-8 דקות. אותה בדיקה בכל חודש", "", '<span class="badge">חדש</span>');
  var pd = predsDue().length; if (pd) h += row("journal", "", "journal", "תחזיות שמחכות להכרעה", "הגיע הזמן לבדוק מה קרה בפועל", "", '<span class="badge">' + pd + "</span>");
  if (!ST.lessons.c1) h += row("lesson", "c1", "lesson", "מתחילים כאן: מה זה כיול?", "למה זה לא מבחן ידע, ולמה זה חשוב", "");
  h += row("prac", "srs", "srs", "חזרה מרווחת", due ? "כרטיסים שמחכים לשליפה היום" : "אין כרטיסים לחזרה היום", "", due ? '<span class="badge">' + due + "</span>" : ic("chev", "chev"));
  var nl = nextLesson(); if (nl && nl.id !== "c1") h += row("lesson", nl.id, "lesson", "השיעור הבא: " + esc(nl.t), esc(SECS[nl.sec]) + ", " + nl.m + " דקות", "");
  h += row("tab", "prog", "prog", "התקדמות ותובנות", "גרף הכיול, נושאים ומגמות", "");
  h += "</div>";
  return h;
};
VIEWS.cal = function () {
  var o = calc(calLog().filter(function (e) { return e.s !== "think"; })), cats = catsOn();
  var h = topBar() + '<h2 class="page-h">כיול</h2><p class="page-p">לדעת כמה אתם יודעים. התרגולים כאן בודקים את ההתאמה בין הביטחון שלכם לבין המציאות, לא את כמות הידע. גם ״אין לי מושג״ יכול להיות תשובה מכוילת.</p>';
  h += '<div class="hero" style="padding:4px 14px 14px">' + figsRow(o).replace('class="figs"', 'class="figs" style="border-top:0"') + "</div>";
  h += '<h2 class="sec">תרגול</h2><div class="rows">' + ["range", "bin", "mcq", "levels", "spies", "past", "per", "time", "selfpred"].map(function (k) { return row("prac", k, PR[k].ic, PR[k].t, PR[k].d, ""); }).join("") + "</div>";
  var openP = (ST.preds || []).filter(function (p) { return p.res == null; }).length, openT = (ST.plans || []).filter(function (p) { return p.act == null; }).length;
  h += '<h2 class="sec">מהחיים ועם חברים</h2><div class="rows">' + row("journal", "", "journal", "יומן התחזיות שלי", "תחזיות על החיים, לפי תחום, עם אחוז. כשמכריעים, הן נכנסות לגרף הכיול", openP ? openP + " פתוחות" : "") +
    row("plan", "", "time", "הערכות זמן למשימות", "טווח של 80% לפני שמתחילים, והזמן האמיתי בסוף", openT ? openT + " פתוחות" : "") +
    row("duel", "", "duel", "דו־קרב כיול לשניים", "שני שחקנים, טלפון אחד, חמש שאלות טווח", "") + "</div>";
  h += '<h2 class="sec">נושאים לשאלות הידע</h2><div class="chips" role="group" aria-label="נושאים">' + Object.keys(CATS).map(function (k) { return '<button class="chip" type="button" data-a="cat" data-v="' + k + '" aria-pressed="' + (cats.indexOf(k) >= 0) + '">' + esc(CATS[k]) + "</button>"; }).join("") +
    '</div><p class="note">' + RANGE.length + " שאלות טווח ו-" + BIN.length + " טענות במאגר. שאלה לא חוזרת עד שעברתם על כל המאגר בנושאים שבחרתם. שאלות התפיסה והזמן לא תלויות בנושא.</p>";
  var dm = ST.set.diff || "auto", lvB = (ST.adapt && ST.adapt.b) || 2;
  h += '<h2 class="sec">רמת הקושי</h2><div class="chips" role="radiogroup" aria-label="רמת הקושי">' + [["auto", "מותאם אישית"], ["mix", "מעורב"], ["easy", "קל"], ["hard", "קשה"]].map(function (x) { return '<button class="chip" type="button" role="radio" data-a="diff" data-v="' + x[0] + '" aria-checked="' + (dm === x[0]) + '">' + x[1] + "</button>"; }).join("") +
    '</div><p class="note">' + (dm === "auto" ? "בכל נושא בנפרד, ובטווחים וגם בטענות, הקושי זז לפי התשובות שלכם, כדי שתצדקו בערך ב-70% מהמקרים. כך יש מקום לכל רמות הביטחון. את הרמה בכל נושא אפשר לראות ולתקן ב<button class=\"link inl\" type=\"button\" data-a=\"learn\">מה האפליקציה למדה עליכם</button>." : dm === "mix" ? "שליש קלות, שליש בינוניות ושליש קשות. זה המצב הטוב ביותר כדי לראות את אפקט ״קשה–קל״ בגרף ההתקדמות." : "כל השאלות יגיעו מהרמה הזו, כל עוד יש כאלה שעוד לא ראיתם.") + "</p>";
  h += '<h2 class="sec">שיעורים</h2>' + lessonRows("cal");
  return h;
};
VIEWS.mem = function () {
  var due = srsDue().length, f = memRec("dsf"), b = memRec("dsb"), g = memRec("grid"), c = memRec("chunk");
  var h = topBar() + '<h2 class="page-h">זיכרון</h2><p class="page-p">שיפור כללי של קידוד ושליפה, בשיטות שנבדקו במחקר. בלי הבטחות לקסמים: מה שמשתפר הוא האסטרטגיה, והיא עוברת איתכם לכל מקום.</p>';
  h += '<h2 class="sec">לטווח ארוך</h2><div class="rows">' + row("prac", "srs", "srs", PR.srs.t, PR.srs.d, "", due ? '<span class="badge">' + due + "</span>" : ic("chev", "chev")) + row("prac", "read", "story", PR.read.t, PR.read.d, "") + row("prac", "words", "words", PR.words.t, PR.words.d, "") + "</div>";
  h += '<p class="note">' + (ST.pending ? (pairsReady() ? "זוגות המילים מהאימון הקודם מחכים לשליפה באימון היומי." : "זוגות המילים שלכם יחכו לשליפה באימון היומי הבא, אחרי 6 שעות לפחות.") : "בסוף כל אימון יומי תקבלו זוגות מילים לשלוף באימון הבא.") + "</p>";
  /* from life (December 2026): the tools where the content is your own */
  var np = pplState().list.length, lc = listState().cur, nn = numState().list.length;
  h += '<h2 class="sec">מהחיים</h2><div class="rows" data-life>' + row("people", "", "names", "לזכור אנשים", "שמות ופרטים של אנשים אמיתיים, ושגרה שתעבור אליכם", np ? plural(np, "אדם אחד", "אנשים") : "") +
    row("lists", "", "list", "הרשימה שלי", "רשימה אמיתית על המסלול או על היתדות. בכניסה הבאה בודקים מה נשאר", "", listReady(lc) ? '<span class="badge">1</span>' : "") +
    row("nums", "", "hash", "מספרים בעל פה", "טלפונים ומספרים שכדאי לדעת, בחזרה המרווחת", nn ? plural(nn, "מספר אחד", "מספרים") : "") + "</div>";
  h += '<h2 class="sec">טכניקות</h2><div class="rows">' + ["palace", "pegs"].map(function (k) { return row("prac", k, PR[k].ic, PR[k].t, PR[k].d, ""); }).join("") +
    row("prac", "chunk", "chunk", PR.chunk.t, PR.chunk.d, c.best ? "שיא " + c.best : "") + "</div>";
  /* measures, not training: digit span and the location sequence */
  h += '<h2 class="sec">מדידה</h2><div class="rows" data-meas>' + row("prac", "digits", "digits", PR.digits.t, PR.digits.d, f.best || b.best ? "שיא " + (f.best || "—") + " / " + (b.best || "—") : "") + row("prac", "grid", "grid", PR.grid.t, PR.grid.d, g.best ? "שיא " + g.best : "") + "</div>" +
    '<p class="note" data-meas-note>שני המבחנים האלה מודדים איפה אתם עומדים בזיכרון לטווח קצר. הם לא אימון: תרגול חוזר משפר בעיקר את המבחן עצמו, ולא את הזיכרון בחיים, ולכן הם לא חלק מהאימון היומי. ההיסטוריה והשיאים שלכם נשמרים.<br>' + measureLine() + "</p>";
  h += '<h2 class="sec">שיעורים: זיכרון לטווח ארוך</h2>' + lessonRows("ltm") + '<h2 class="sec">שיעורים: זיכרון לטווח קצר וטכניקות</h2>' + lessonRows("stm");
  return h;
};
/* when digit span or the location sequence was last measured, and a gentle word about measuring once a month */
function measureLast() {
  var t = 0;
  ["dsf", "dsb", "grid"].forEach(function (k) { var r = ST.mem[k], h = r && r.h; if (h && h.length && h[h.length - 1].t > t) t = h[h.length - 1].t; });
  return t;
}
function measureLine() {
  var t = measureLast(); if (!t) return "אם זה מעניין אתכם, מדידה אחת בחודש מספיקה כדי לראות אם משהו משתנה.";
  var d = Math.max(0, dayNum() - dayNum(new Date(t))), when = d === 0 ? "היום" : d === 1 ? "אתמול" : "לפני " + d + " ימים";
  return d >= 30 ? "המדידה האחרונה הייתה " + when + ". אם מתחשק, אפשר למדוד שוב." : "מדדתם " + when + ". מדידה אחת בחודש מספיקה.";
}
VIEWS.think = function () {
  var h = topBar() + '<h2 class="page-h">חשיבה</h2><p class="page-p">הסתברות, מתי לעצור ולבדוק תשובה מהירה, הטיות, וסיבה מול מקרה. בכל שאלה יש רמז לפני התשובה והסבר אחריה.</p>';
  h += '<h2 class="sec">תרגול</h2><div class="rows">' + ["trap", "prob", "bayes", "bias", "cause", "fermi"].map(function (k) { var r = ST.think[k], nb = k === "bias" ? bmeState().res.length : 0; return row("prac", k, PR[k].ic, PR[k].t, PR[k].d, k === "bias" ? (nb ? plural(nb, "החלטה אחת", "החלטות") : "") : r && r.n ? pct(r.ok / r.n) : ""); }).join("") + "</div>";
  h += '<h2 class="sec">שיעורים</h2>' + lessonRows("think");
  return h;
};
/* ---------- progress screen: the bottom line first, the detail in groups that open on demand ----------
   Display only: nothing here writes to the saved state. Which groups are open lives in memory, not in ST. */
var PROG_OPEN = {};
function grp(id, title, head, body) {
  return '<details class="grp" data-grp="' + id + '"' + (PROG_OPEN[id] ? " open" : "") + '><summary><span class="gt"><h3>' + title + "</h3>" +
    (head ? '<span class="gh">' + head + "</span>" : "") + '</span></summary><div class="grp-b">' + body + "</div></details>";
}
function moreBox(id, label, body) { return '<details class="more" data-grp="' + id + '"' + (PROG_OPEN[id] ? " open" : "") + "><summary>" + label + "</summary>" + body + "</details>"; }
/* where the calibration gap is heading: mean distance from 0 in the last 5 sessions against the 5 before */
function progDir() {
  var S = (ST.sessions || []).filter(function (s) { return s && typeof s.oc === "number" && isFinite(s.oc); });
  if (S.length < 6) return { n: S.length, d: null };
  var a = S.slice(-5), b = S.slice(-10, -5), ab = function (L) { return mean(L.map(function (s) { return Math.abs(s.oc); })); };
  var now = ab(a), before = ab(b);
  return { n: S.length, now: now, before: before, d: now - before, side: mean(a.map(function (s) { return s.oc; })) };
}
function dirLine(D) {
  if (D.d == null) return "המגמה תופיע אחרי 6 אימונים עם שאלות כיול" + (D.n ? " (עד עכשיו " + D.n + ")" : "") + ".";
  var A = "<bdi>" + Math.round(D.before) + "</bdi>", B = "<bdi>" + Math.round(D.now) + "</bdi>";
  var side = Math.abs(D.side) > 5 ? (D.side > 0 ? ", בעיקר לכיוון ביטחון יתר" : ", בעיקר לכיוון ביטחון חסר") : "";
  if (D.d <= -2) return '<b data-dir="closer">מתקרבים לכיול.</b> הפער הממוצע ירד מ-' + A + " ל-" + B + " נקודות בחמשת האימונים האחרונים" + side + ".";
  if (D.d >= 2) return '<b data-dir="away">מתרחקים מהכיול.</b> הפער הממוצע עלה מ-' + A + " ל-" + B + " נקודות בחמשת האימונים האחרונים" + side + ".";
  return '<b data-dir="steady">יציב.</b> הפער הממוצע בחמשת האימונים האחרונים הוא ' + B + " נקודות, בערך כמו בחמשת שלפניהם (" + A + ")" + side + ".";
}
function benchLine() {
  var R = (ST.bench && ST.bench.res) || [], last = R[R.length - 1], due = benchDue(), base = benchBase(), C = benchCmp(base, last);
  var t = last ? "בדיקה חודשית אחרונה (" + monthTxt(last.m) + "): <bdi>" + (last.oc != null ? signed(last.oc) : "—") + "</bdi>" + (last.oc != null ? ", " + verdict(last.oc).t : "") + "." + (last === base ? " זו גם נקודת ההתחלה שלכם: הבדיקות הבאות יושוו אליה." : "")
    : "עוד לא נעשתה בדיקה חודשית. היא בודקת את הכיול בלי עזרה ובלי משוב, והראשונה תהיה נקודת ההתחלה שלכם.";
  return '<p class="sum-bench">' + ic("target") + "<span>" + t + "</span></p>" +
    (C ? '<p class="sum-bench sum-base" data-cmp="' + C.st + '">' + ic("flag") + "<span>" + benchCmpTxt(C) + "</span></p>" : "") +
    (due && (ST.log.length >= 20 || !R.length) ? '<button class="btn soft wide" type="button" data-a="bench">' + ic("target") + (R.length ? "לבדיקה של החודש" : "לבדיקת הפתיחה") + "</button>" : "");
}
/* the one line about answers to questions met before (rpStats, core.js); nothing when there are none */
function rpLine() {
  var R = rpStats(); if (!R.n && !R.skip) return "";
  var t = R.n ? "שאלות שחזרו: <b>" + plural(R.n, "תשובה אחת", "תשובות") + "</b>, <b><bdi>" + pct(R.k / R.n) + "</bdi></b> מהן פגעו (נכונה או בתוך הטווח). לא נספרות במדדים שלמעלה, כי אולי זכרתם את התשובה." : "";
  if (R.skip) t += R.n ? " דילגתם על " + (R.skip === 1 ? "שאלה אחת" : R.skip + " שאלות") + " כי זכרתם." : "דילגתם על " + (R.skip === 1 ? "שאלה אחת שחזרה" : R.skip + " שאלות שחזרו") + ", כי זכרתם את התשובה.";
  return '<p class="sum-rp" data-rp>' + ic("srs") + "<span>" + t + "</span></p>";
}
/* ---------- a backup reminder on the Today screen, with no notifications ----------
   Shown when there is something to lose (BK_MIN answers or more), no backup file was made in the last BK_DAYS days
   (DataGuard's dg:lastBackup, or this app's own export), and "not now" was not chosen in the last BK_QUIET days.
   "Back up now" makes DataGuard's backup file; when the phone can share files, sharing it is offered too. The status in
   the settings is unchanged. */
var BK_DAYS = 14, BK_QUIET = 7, BK_MIN = 50, BK_CARD = null;
function bkLast() {
  var dg = window.DG && DG.last ? DG.last() : +(lsGet("dg:lastBackup") || 0);
  return Math.max(dg || 0, (ST.bk && ST.bk.x) || 0);
}
function bkDue() {
  var q = (ST.bk && ST.bk.q) || 0, t = bkLast();
  return ST.log.length >= BK_MIN && (!t || Date.now() - t >= BK_DAYS * 864e5) && dayNum() >= q;
}
function bkPlate() {
  var t = bkLast(), d = t ? Math.floor((Date.now() - t) / 864e5) : 0, share = !!(window.DG && DG.canShare && DG.canShare());
  return '<section class="plate bkplate" data-bkcard aria-labelledby="bkh"><h3 id="bkh">' + ic("down") + "כדאי לגבות את ההתקדמות</h3><p>" +
    (t ? "הגיבוי האחרון לקובץ היה לפני " + d + " ימים." : "עוד לא נעשה גיבוי לקובץ.") + " ההתקדמות שמורה רק בטלפון, ויש בה כבר <bdi>" + group(ST.log.length) + "</bdi> תשובות. אם נתוני האתר יימחקו, רק קובץ גיבוי יחזיר אותן. זה לוקח כמה שניות.</p>" +
    '<div class="btn-row"><button class="btn" type="button" data-a="bkup">' + ic("down") + 'לגבות עכשיו</button><button class="btn soft" type="button" data-a="bklater">לא עכשיו</button></div>' +
    (share ? '<button class="link" type="button" data-a="bkshare">' + ic("share") + "או לשתף את הקובץ, למשל לדרייב או לוואטסאפ לעצמי</button>" : "") + "</section>";
}
function bkNow(share) {
  if (!window.DG || !DG.backup) { if (window.DG) DG.open(); return; }
  BK_CARD = share ? "share" : "dl";
  if (share) DG.share(); else DG.backup();
}
function bkLater() { if (!ST.bk || typeof ST.bk !== "object") ST.bk = { q: 0, x: 0 }; ST.bk.q = dayNum() + BK_QUIET; save(); haptic("tap"); render(); }
/* until a first monthly check is made: the opening check, the starting point every later check is compared with */
function basePlate() {
  return '<section class="plate baseplate" data-baseplate aria-labelledby="baseh"><h3 id="baseh">' + ic("target") + "בדיקת פתיחה</h3><p>" +
    (ST.log.length >= 20 ? "עוד לא נעשתה בדיקת כיול מסודרת. " : "לפני שמתחילים להתאמן: ") + "24 שאלות, כ-8 דקות, בלי עזרה ובלי משוב עד הסוף. זו נקודת ההתחלה שלכם: כל בדיקה חודשית אחריה תושווה אליה, כדי לראות אם הכיול באמת משתפר.</p>" +
    '<button class="btn wide" type="button" data-a="bench">' + ic("target") + "לבדיקת הפתיחה</button></section>";
}
function sumCard() {
  var o = calc(calLog()), oc = o.n >= 10 ? o.oc : null, vd = verdict(oc), ses = ST.sessions.slice(-20);
  var h = '<section class="card sumcard" aria-labelledby="sumh"><h3 id="sumh">איפה אתם עומדים</h3>';
  h += oc != null ? '<div class="sum-top"><b class="big ltr">' + signed(oc) + '</b><div><span class="verdict ' + vd.c + '">' + vd.t + '</span><span class="lbl">' + (Math.abs(oc) <= 5 ? "נקודות מהכיול המושלם" : oc > 0 ? "נקודות ביטחון יתר" : "נקודות ביטחון חסר") + "</span></div></div>"
    : '<div class="sum-top"><b class="big sm">המד מתכייל</b><div><span class="lbl">' + (o.n ? "עוד " + (10 - o.n) + " תשובות והמספר יופיע כאן" : "אחרי 10 תשובות יופיע כאן אם יש לכם ביטחון יתר או חסר") + "</span></div></div>";
  h += figsRow(o) + rpLine();
  h += '<h4 class="sum-h">לאן אתם מתקדמים</h4><p class="dir">' + dirLine(progDir()) + "</p>";
  h += ses.length >= 2 ? '<div class="chart">' + trendSVG(ses.map(function (s) { var d = new Date(s.t); return { v: s.oc, d: d.getDate() + "." + (d.getMonth() + 1) }; })) + '</div><p class="cap tr-cap">מגמה לאורך האימונים: מד הביטחון בכל אימון. הרצועה הירקרקה היא אזור הכיול (±5).</p>'
    : '<p class="cap tr-cap">מגמה לאורך האימונים: הגרף יופיע אחרי שני אימונים לפחות.</p>';
  return h + benchLine() + "</section>";
}
VIEWS.prog = function () {
  var all = calLog().filter(function (e) { return e.s !== "think"; }), o = calc(all);
  var h = topBar() + '<h2 class="page-h">התקדמות</h2><p class="page-p">כל הנתונים נשמרים רק במכשיר הזה.</p>' + sumCard();
  /* the calibration chart */
  h += '<div class="card calcard"><h3>גרף הכיול שלכם</h3><p class="cap">כל נקודה היא רמת ביטחון שבחרתם. נקודה מתחת לקו האלכסוני: צדקתם פחות ממה שהצהרתם.</p>' +
    (o.np >= 3 ? '<div class="chart">' + calChartSVG(o) + '</div><div class="lgd" aria-hidden="true"><span><i class="ln diag"></i>כיול מושלם</span><span><i class="dot fill"></i>הדיוק שלכם בכל רמה</span><span><i class="dot hollow brass"></i>פחות מ-10 תשובות</span></div><button class="link" type="button" data-a="tbl">להציג כטבלה</button><div data-tbl hidden><table class="tbl"><thead><tr><th>ביטחון</th><th>תשובות</th><th>צדקתם</th><th>טווח סביר</th></tr></thead><tbody>' +
      o.bins.map(function (b) { return "<tr><td>" + b.lab + "</td><td>" + b.n + "</td><td>" + (b.n ? pct(b.acc) : "—") + "</td><td>" + (b.n ? "<bdi>" + pct(b.lo) + "–" + pct(b.hi) + "</bdi>" : "—") + "</td></tr>"; }).join("") + "</tbody></table></div>" +
      moreBox("howto", "איך לקרוא את הגרף", '<p class="cap">הקו האנכי סביב כל נקודה הוא טווח אי־הוודאות שלה: עם מעט תשובות הוא ארוך, כי מזל לבד יכול להזיז את הנקודה. נקודה חלולה: פחות מ-10 תשובות. הקישו על נקודה לפרטים.</p>')
      : '<div class="empty">ענו על כמה שאלות ״נכון או לא״ והגרף יופיע כאן.</div>') + "</div>";
  /* what to do now */
  var ins = insights(6), li = function (s) { return "<li>" + s + "</li>"; };
  h += '<div class="card"><h3>תובנות: מה לעשות עכשיו</h3><ul class="ins">' + ins.slice(0, 3).map(li).join("") + "</ul>" +
    (ins.length > 3 ? moreBox("moreins", "עוד תובנות (" + (ins.length - 3) + ")", '<ul class="ins">' + ins.slice(3).map(li).join("") + "</ul>") : "") + "</div>";
  h += weekCard();
  /* does it carry over to life (life.js) */
  h += workCard();

  /* ---------- advanced detail, closed by default ---------- */
  h += '<h2 class="sec">פירוט מתקדם</h2><p class="note grp-note">כל קבוצה נפתחת בהקשה. בכותרת מופיע הנתון המרכזי שלה.</p>';
  var numbers = '<div class="card"><h3>המספרים</h3><p class="cap">ביטחון יתר כולל: ההפרש בין הביטחון שהצהרתם לבין מה שקרה, בנקודות אחוז. היעד: קרוב ל-0. כאן בלי שאלות החשיבה, ולכן המספר יכול להיות שונה מהמספר שבראש המסך ובמסך ״היום״.</p><div class="kv">' +
    "<div><b class='ltr'>" + (o.oc != null ? signed(o.oc) : "—") + "</b><span>ביטחון יתר כולל</span></div>" +
    "<div><b>" + (o.n90 ? pct(o.rate) : "—") + "</b><span>פגיעה בטווחי 90% (" + o.n90 + ")</span></div>" +
    "<div><b class='ltr'>" + (o.np ? o.brier.toFixed(3) : "—") + "</b><span>ציון Brier (נמוך = טוב)</span></div>" +
    "<div><b class='ltr'>" + (o.np ? signed(o.skill * 100) + "%" : "—") + "</b><span>מדד מיומנות מול ״תמיד 50%״</span></div></div></div>";
  var deepHead = o.np ? "ציון Brier <bdi>" + o.brier.toFixed(3) + "</bdi>" + (o.np >= 20 && o.slope != null ? " · הבחנה <bdi dir='ltr'>" + signed(o.slope * 100) + "</bdi>" : "") : "יופיע אחרי כמה תשובות ״נכון או לא״";
  h += grp("deep", "כיול לעומק", deepHead, discCard(o) + numbers + levelsCard(o) + diffCard());

  var rows = Object.keys(CATS).map(function (k) { return [k, CATS[k]]; }).concat([["per", "תפיסה"], ["time", "תחושת זמן"], ["fermi", "הערכות פרמי"], ["past", "תחזיות לאחור"], ["own", "תחזיות אישיות"], ["plan", "הערכות זמן למשימות"]]).map(function (c) {
    var x = calc(calLog().filter(function (e) { return e.s === c[0]; }));
    var tip = "<b>" + c[1] + "</b>" + (x.nr ? "טווחים: " + pct(x.rateAll) + " בפנים (" + x.nr + "), יעד " + pct(x.target) : "") + (x.nr && x.np ? "<br>" : "") + (x.np ? "ביטחון " + pct(x.meanP) + ", דיוק " + pct(x.acc) + " (" + x.np + ")" : "");
    return { lab: c[1], v: x.n >= 4 ? x.oc : null, tip: tip };
  });
  var shown = rows.filter(function (r) { return r.v != null; }), wait = rows.filter(function (r) { return r.v == null; });
  var far = shown.slice().sort(function (a, b) { return Math.abs(b.v) - Math.abs(a.v); })[0];
  h += grp("topic", "לפי נושא", far ? "הכי רחוק מהכיול: " + esc(far.lab) + " <bdi dir='ltr'>" + signed(far.v) + "</bdi>" : "מופיע אחרי 4 תשובות לפחות בנושא",
    '<div class="card"><h3>לפי נושא</h3><p class="cap">ימינה מהקו: ביטחון יתר. שמאלה: ביטחון חסר. מופיע אחרי 4 תשובות לפחות בנושא.</p>' +
    (shown.length ? '<div class="chart">' + divBarsSVG(shown) + "</div>" : '<div class="empty">אין עדיין נושא עם 4 תשובות.</div>') +
    (wait.length ? '<p class="note">עוד אין מספיק תשובות: ' + wait.map(function (r) { return esc(r.lab); }).join(", ") + ".</p>" : "") + "</div>");

  var Q = calLog().filter(function (e) { return e.k === "q"; }), SP = calLog().filter(function (e) { return e.k === "s" && e.ps; }), th = [];
  if (Q.length >= 3) th.push("בחירה מרובה <bdi dir='ltr'>" + signed((mean(Q.map(function (e) { return e.p; })) - mean(Q.map(function (e) { return e.ok ? 1 : 0; }))) * 100) + "</bdi>");
  if (SP.length >= 3) th.push("חלוקות: <bdi>" + pct(mean(SP.map(function (e) { return e.ps[e.j]; }))) + "</bdi> למקטע הנכון");
  h += grp("types", "סוגי תשובה", th.length ? th.join(" · ") : "חלוקת הסתברות ובחירה מרובה, אחרי 3 שאלות מכל סוג", spiesCard() + mcqCard());

  var BR = (ST.bench && ST.bench.res) || [], bl = BR[BR.length - 1];
  h += grp("bench", "בדיקות חודשיות", BR.length ? plural(BR.length, "בדיקה אחת", "בדיקות") + ", האחרונה <bdi>" + (bl.oc != null ? signed(bl.oc) : "—") + "</bdi>" : "עוד לא נעשתה בדיקה", benchCard());
  var IS = invStats();
  h += grp("inv", "מלאי שאלות", invHead(IS), invCard());
  var CR = chalState().res;
  h += grp("chal", "אתגר היום", CR.length ? "שיא <bdi dir='ltr'>" + signed(chalBest()) + "</bdi> · ממוצע 7 אחרונים <bdi dir='ltr'>" + signed(chalAvg(7)) + "</bdi> · רצף " + chalStreak() : "עוד לא עשיתם אתגר", chalCard());

  var f = memRec("dsf"), b = memRec("dsb"), g = memRec("grid"), c = memRec("chunk");
  function avgOf(key) { var a = memList(key).slice(-10); return a.length ? pct(sum(a.map(function (x) { return x.g; })) / sum(a.map(function (x) { return x.n || 12; }))) : "—"; }
  var mw = ST.meta.filter(function (m) { return m.k === "words"; }).slice(-10), LSt = listStats();
  function wordsKV(mw) {
    if (!mw.length) return "<div><b>—</b><span>מילים שנזכרתם</span></div>";
    var ns = mw.map(function (m) { return m.n || 12; }), same = ns.every(function (n) { return n === ns[0]; }), avp = trimz(mean(mw.map(function (m) { return m.p; })).toFixed(1));
    if (same) return "<div><b>" + trimz(mean(mw.map(function (m) { return m.g; })).toFixed(1)) + "</b><span>מילים שנזכרתם (מתוך " + ns[0] + "), ניבאתם " + avp + "</span></div>";
    return "<div><b>" + pct(sum(mw.map(function (m) { return m.g; })) / sum(ns)) + "</b><span>מהמילים שנזכרתם (רשימות של " + Math.min.apply(null, ns) + " עד " + Math.max.apply(null, ns) + ")</span></div>";
  }
  h += grp("mem", "זיכרון", f.best ? "טווח ספרות קדימה: שיא <bdi>" + f.best + "</bdi>" + (b.best ? ", הפוך <bdi>" + b.best + "</bdi>" : "") : "השיאים יופיעו אחרי התרגול הראשון",
    '<div class="card"><h3>זיכרון</h3><p class="cap">שיאים, וממוצע של עשרת התרגולים האחרונים.</p><div class="kv">' +
    "<div><b>" + (f.best || "—") + "</b><span>טווח ספרות קדימה</span></div><div><b>" + (b.best || "—") + "</b><span>טווח ספרות בסדר הפוך</span></div>" +
    "<div><b>" + (c.best || "—") + "</b><span>ספרות במספר ארוך</span></div><div><b>" + (g.best || "—") + "</b><span>רצף מיקומים</span></div>" +
    wordsKV(mw) +
    "<div><b>" + avgOf("pairs") + "</b><span>זוגות שנשמרו לאימון הבא</span></div>" +
    "<div><b>" + avgOf("read") + "</b><span>מה שנזכרתם מטקסטים (שליפה פתוחה)</span></div><div><b>" + avgOf("story") + "</b><span>פרטים מסיפורים</span></div><div><b>" + (pplRec7() != null ? pct(pplRec7()) : "—") + "</b><span>שמות ופרטים של אנשים, אחרי שבוע</span></div>" +
    "<div><b>" + avgOf("palace") + "</b><span>ארמון זיכרון</span></div><div><b>" + avgOf("pegs") + "</b><span>יתדות</span></div>" +
    "<div><b>" + (LSt.n ? pct(LSt.rate) : "—") + "</b><span>מה שנשאר מרשימות אמיתיות" + (LSt.n ? " (" + LSt.n + ")" : "") + "</span></div><div><b>" + (numRec7() != null ? pct(numRec7()) : "—") + "</b><span>מספרים בעל פה, אחרי שבוע</span></div></div></div>");

  var TS = trapStats();
  function trapCard() {
    var kv = function (v, lab) { return "<div><b>" + v + "</b><span>" + lab + "</span></div>"; };
    var note = "";
    if (TS.fw.length >= 3 && TS.fr.length >= 3) {
      note = TS.fwP >= TS.frP - .05 ? "הביטחון שלכם כמעט זהה כשהתשובה המהירה נכונה וכשהיא שגויה. כלומר, התחושה ״זה ברור״ לא מבדילה ביניהן. מה שכן מבדיל: בדיקה קצרה של התשובה, בכל שאלה עם מספרים."
        : "כשהתשובה המהירה שגויה, הביטחון שלכם נמוך יותר מאשר כשהיא נכונה. זה סימן טוב: משהו בכם מרגיש שכדאי לבדוק. כדאי להקשיב לתחושה הזו.";
    }
    return '<div class="card" data-trapcard><h3>לעצור או לא?</h3><p class="cap">חלק מהשאלות הן מלכודות, וחלק רק נראות כמו מלכודות, אבל התשובה המהירה בהן נכונה. המטרה היא לא לחשוד בכל דבר, אלא לדעת מתי לבדוק.</p><div class="kv">' +
      kv(TS.T.n ? pct(TS.T.k / TS.T.n) : "—", "דיוק במלכודות" + (TS.T.n ? " (" + TS.T.n + ")" : "")) +
      kv(TS.F.n ? pct(TS.F.k / TS.F.n) : "—", "דיוק כשהתשובה המהירה נכונה" + (TS.F.n ? " (" + TS.F.n + ")" : "")) +
      kv(TS.fwP != null ? "<bdi>" + pct(TS.fwP) + "</bdi>" : "—", "ביטחון ממוצע כשבחרתם בתשובה המהירה והיא הייתה שגויה" + (TS.fw.length ? " (" + TS.fw.length + ")" : "")) +
      kv(TS.frP != null ? "<bdi>" + pct(TS.frP) + "</bdi>" : "—", "ביטחון ממוצע כשבחרתם בתשובה המהירה והיא הייתה נכונה" + (TS.fr.length ? " (" + TS.fr.length + ")" : "")) + "</div>" +
      (note ? '<p class="note">' + note + "</p>" : '<p class="note">את הביטחון בתשובות המהירות אפשר לראות אחרי שלוש תשובות מכל סוג.</p>') + "</div>";
  }
  var tt = Object.keys(TTYPES).map(function (k) { var r = ST.think[k]; return { lab: TTYPES[k], v: r && r.n ? r.ok / r.n : null, n: r && r.n ? r.n : 0, tip: "<b>" + TTYPES[k] + "</b>" + (r && r.n ? r.ok + " נכונות מתוך " + r.n : "") }; });
  var tr = ST.log.filter(function (e) { return e.k === "p" && e.s === "think"; }), dz = tr.filter(function (e) { return !e.ok && e.p >= .85; }).length;
  var fe = ST.fermi.filter(function (x) { return !x.rp; }), tn = sum(tt.map(function (r) { return r.n; })), tok = sum(Object.keys(TTYPES).map(function (k) { var r = ST.think[k]; return r && r.n ? r.ok : 0; }));
  h += grp("think", "חשיבה", tn ? "<bdi>" + pct(tok / tn) + "</bdi> נכונות מתוך " + tn + " שאלות" : "יופיע אחרי שאלות החשיבה הראשונות",
    '<div class="card"><h3>חשיבה</h3><p class="cap">אחוז התשובות הנכונות לפי סוג שאלה.</p><div class="chart">' + hbarsSVG(tt) + '</div><div class="kv" style="margin-top:12px">' +
    "<div><b>" + dz + "</b><span>״אזור מסוכן״: בטוחים מאוד וטעיתם, בשאלות ״לעצור או לא?״</span></div>" +
    "<div><b>" + (fe.length ? pct(mean(fe.map(function (x) { return x.h1; }))) + " ← " + pct(mean(fe.map(function (x) { return x.h2; }))) : "—") + "</b><span>פרמי: פגיעה לפני הפירוק ואחריו</span></div></div></div>" + trapCard() + bmeCard());

  var t = dayNum(), start = t - 55 - ((new Date(t * 86400000).getUTCDay() + 1) % 7), cols = "", act = 0, past = 0, top = 0;
  for (var w = 0; w < 8; w++) { cols += '<div class="col">'; for (var d = 0; d < 7; d++) { var dn = start + w * 7 + d, n = ST.days[dn] || 0, lv = dn > t ? "fut" : n === 0 ? "" : n < 6 ? "l1" : n < 15 ? "l2" : n < 30 ? "l3" : "l4"; if (dn <= t) { past++; if (n) act++; if (n > top) top = n; } cols += '<i class="' + lv + '" title="' + dayKey(dn) + ": " + n + '"></i>'; } cols += "</div>"; }
  var heatLab = "שמונת השבועות האחרונים: תרגלתם ב-" + act + " מתוך " + past + " ימים." + (top ? " ביום הפעיל ביותר: " + top + " תשובות." : "");
  h += grp("habits", "הרגלים", "תרגלתם ב-" + act + " מתוך " + past + " הימים האחרונים",
    '<div class="card"><h3>הרגלים</h3><p class="cap">שמונה השבועות האחרונים. כל משבצת היא יום. ככל שהמשבצת בהירה יותר, תרגלתם יותר.</p><div class="heat" role="img" aria-label="' + esc(heatLab) + '">' + cols + '</div><div class="legend-s" aria-hidden="true">פחות <i style="background:var(--well)"></i><i style="background:var(--heat1)"></i><i style="background:var(--heat2)"></i><i style="background:var(--brass-d)"></i><i style="background:var(--brass)"></i> יותר</div></div>');

  var li2 = levelInfo(), got = ACH.filter(function (a) { return ST.ach[a.id]; }).length;
  h += grp("level", "רמה והישגים", "רמה " + li2.L + ": " + li2.t + " · " + got + " מתוך " + ACH.length + " הישגים", achCard());

  /* ---------- always visible ---------- */
  h += '<div class="rows" style="margin:22px 0 14px">' + row("learn", "", "target", "מה האפליקציה למדה עליכם", "רמה לפי נושא, הדגש באימון, תחומי עניין ואורך אימון. אפשר לתקן ולאפס", "") + "</div>";
  h += '<div class="card"><h3>הנתונים שלכם</h3><p class="cap">הכול נשמר בדפדפן במכשיר הזה בלבד, בלי שרת ובלי חשבון. אפשר לייצא גיבוי ולייבא אותו במכשיר אחר.</p><div class="btn-row"><button class="btn soft" type="button" data-a="export">' + ic("down") + 'ייצוא</button><button class="btn soft" type="button" data-a="import">' + ic("up") + 'ייבוא</button></div><div class="btn-row"><button class="btn ghost danger" type="button" data-a="reset">' + ic("trash") + "איפוס כל הנתונים</button></div></div>";
  return h;
};

function discCard(o) {
  if (o.np < 20 || o.slope == null) return '<div class="card"><h3>כיול מול הבחנה</h3><p class="cap">שתי מיומנויות שונות. <b>כיול</b>: האם הביטחון תואם את המציאות. <b>הבחנה</b>: האם הביטחון גבוה יותר כשאתם צודקים מאשר כשאתם טועים. מי שעונה תמיד 50% יכול להיות מכויל בלי שום הבחנה.</p><div class="empty">יופיע אחרי 20 תשובות של ״נכון או לא״, עם לפחות טעות אחת.</div></div>';
  var sl = Math.round(o.slope * 100);
  return '<div class="card"><h3>כיול מול הבחנה</h3><p class="cap">שתי מיומנויות שונות. <b>כיול</b>: האם הביטחון תואם את המציאות. <b>הבחנה</b>: האם הביטחון גבוה יותר כשאתם צודקים מאשר כשאתם טועים. מי שעונה תמיד 50% יכול להיות מכויל בלי שום הבחנה.</p><div class="kv">' +
    "<div><b class='ltr'>" + signed(sl) + "</b><span>פער ההבחנה, בנקודות אחוז (״השיפוע של ייטס״). גבוה = טוב</span></div>" +
    "<div><b class='ltr'>" + o.brier.toFixed(3) + "</b><span>ציון Brier הכולל. נמוך = טוב</span></div>" +
    "<div><b>" + pct(o.pRight) + "</b><span>ביטחון ממוצע כשצדקתם (" + o.nRight + ")</span></div>" +
    "<div><b>" + pct(o.pWrong) + "</b><span>ביטחון ממוצע כשטעיתם (" + o.nWrong + ")</span></div>" +
    "<div><b class='ltr'>" + o.rel.toFixed(3) + "</b><span>רכיב הכיול בציון Brier. נמוך = טוב</span></div>" +
    "<div><b class='ltr'>" + o.res.toFixed(3) + "</b><span>רכיב ההבחנה (רזולוציה) בציון Brier. גבוה = טוב</span></div></div>" +
    '<p class="note">פירוק מרפי: ציון Brier שווה בקירוב לרכיב הכיול, פחות רכיב ההבחנה, ועוד אי־הוודאות של השאלות עצמן (<bdi>' + o.unc.toFixed(3) + "</bdi>). " +
    (sl < 4 ? "כרגע הביטחון שלכם כמעט לא משתנה בין תשובות נכונות לשגויות. זה המקום לשפר: לשאול ״מה בדיוק אני יודע כאן?״ לפני שבוחרים אחוז." : sl < 10 ? "יש הבחנה, אבל היא עדיין קטנה. נסו להשתמש בכל הסקאלה: 50% כשבאמת אין לכם מושג, ו-90% ומעלה רק כשאתם באמת יודעים." : "יש לכם הבחנה טובה: הביטחון שלכם עולה כשאתם באמת יודעים.") + "</p></div>";
}
function diffCard() {
  var d = diffStats(calLog()), any = [1, 2, 3].some(function (k) { return d.b[k].n >= 5; });
  var cap = '<p class="cap">אפקט ״קשה–קל״: אצל רוב האנשים, בשאלות קשות הביטחון גבוה מהדיוק, ובשאלות קלות הוא דווקא נמוך ממנו. לכל טענה במאגר נקבעה רמת קושי מראש.</p>';
  if (!any) return '<div class="card"><h3>לפי רמת קושי</h3>' + cap + '<div class="empty">יופיע אחרי 5 טענות לפחות באחת הרמות.</div></div>';
  var rows = [1, 2, 3].map(function (k) { var x = d.b[k]; return { lab: DIFF_LAB[k], n: x.n >= 5 ? x.n : 0, conf: x.meanP, acc: x.acc }; });
  var rr = [1, 2, 3].map(function (k) { var x = d.r[k]; return "<div><b>" + (x.n >= 3 ? pct(x.rate) : "—") + "</b><span>פגיעה בטווחים בשאלות " + DIFF_LAB[k] + (x.n >= 3 ? " (" + x.n + "), יעד " + pct(x.target) : "") + "</span></div>"; }).join("");
  return '<div class="card"><h3>לפי רמת קושי</h3>' + cap + '<div class="chart">' + dumbbellSVG(rows) + '</div><div class="lgd"><span><i class="dot fill"></i>ביטחון ממוצע</span><span><i class="dot hollow"></i>דיוק בפועל</span><span><i class="ln over"></i>ביטחון יתר</span><span><i class="ln under"></i>ביטחון חסר</span></div><div class="kv" style="margin-top:12px">' + rr + "</div></div>";
}
function levelsCard(o) {
  var L = o.lv || {}, rows = [50, 80, 90].map(function (c) { var x = L[c] || { n: 0 }; return { c: c, n: x.n, rate: x.rate, lo: x.ci ? x.ci[0] : 0, hi: x.ci ? x.ci[1] : 1 }; });
  var any = rows.some(function (r) { return r.n && r.c !== 90; });
  return '<div class="card"><h3>טווחים לפי רמת ביטחון</h3><p class="cap">בכל רמה, התשובה אמורה ליפול בתוך הטווח בדיוק באחוז של הרמה. הקו הירקרק הוא היעד, הנקודה היא הפגיעה שלכם, והקו הדק סביבה הוא טווח אי־הוודאות.</p>' +
    '<div class="chart">' + levelsSVG(rows) + "</div>" + (any ? "" : '<p class="note">את טווחי ה-50% וה-80% מתרגלים ב״טווחים ברמות שונות״ בלשונית כיול, ולפעמים גם באימון היומי.</p>') + "</div>";
}
function spiesCard() {
  var S = calLog().filter(function (e) { return e.k === "s" && e.ps; });
  var cap = '<p class="cap">בחלוקת הסתברות אתם נותנים אחוז לכל מקטע. כאן בודקים אם האחוזים האלה מכוילים: כשנתתם למקטע בערך 30%, האם התשובה הייתה בו בערך ב-30% מהפעמים?</p>';
  if (S.length < 3) return '<div class="card"><h3>חלוקת הסתברות</h3>' + cap + '<div class="empty">יופיע אחרי 3 שאלות של ״חלוקת הסתברות״.</div></div>';
  var B = [[0, .125, "0–10%"], [.125, .325, "15–30%"], [.325, .575, "35–55%"], [.575, 1.01, "60% ומעלה"]].map(function (b) {
    var ps = [], hit = 0; S.forEach(function (e) { e.ps.forEach(function (p, k) { if (p >= b[0] && p < b[1]) { ps.push(p); if (k === e.j) hit++; } }); });
    return { lab: b[2], n: ps.length, p: ps.length ? mean(ps) : null, f: ps.length ? hit / ps.length : null };
  });
  var pj = mean(S.map(function (e) { return e.ps[e.j]; })), topOk = mean(S.map(function (e) { var m = Math.max.apply(null, e.ps); return e.ps[e.j] === m ? 1 : 0; })), topP = mean(S.map(function (e) { return Math.max.apply(null, e.ps); }));
  return '<div class="card"><h3>חלוקת הסתברות</h3>' + cap + '<div class="kv"><div><b>' + pct(pj) + '</b><span>ממוצע האחוז שנתתם למקטע הנכון (' + S.length + ")</span></div><div><b><bdi>" + pct(topOk) + "</bdi></b><span>המקטע שקיבל הכי הרבה היה הנכון. נתתם לו בממוצע <bdi>" + pct(topP) + "</bdi></span></div></div>" +
    '<table class="tbl" style="margin-top:12px"><thead><tr><th>אחוז שנתתם למקטע</th><th>כמה פעמים</th><th>התשובה הייתה בו</th></tr></thead><tbody>' + B.map(function (b) { return "<tr><td><bdi>" + b.lab + "</bdi></td><td>" + b.n + "</td><td>" + (b.n ? pct(b.f) + " (ממוצע שנתתם: " + pct(b.p) + ")" : "—") + "</td></tr>"; }).join("") + "</tbody></table></div>";
}

/* ============ lesson reader ============ */
var CUR_LESSON = null;
function lessonDone() { if (!ST.lessons[CUR_LESSON.id]) { ST.lessons[CUR_LESSON.id] = Date.now(); award(40); setTimeout(checkAch, 500); } }
function openLesson(id) {
  var L = lessonById(id); if (!L) return; CUR_LESSON = L;
  var sec = LESSONS.filter(function (x) { return x.sec === L.sec; }), idx = sec.indexOf(L), nxt = sec[idx + 1];
  var h = '<div class="ls-top"><small>' + esc(SECS[L.sec]) + ", שיעור " + (idx + 1) + " מתוך " + sec.length + "</small><h1>" + esc(L.t) + "</h1><p>" + esc(L.s) + ". כ-" + L.m + " דקות קריאה.</p></div>";
  /* heading levels never skip one (axe: heading-order): an example before the first section heading is one level below the title */
  var hx = "h2";
  L.b.forEach(function (b, i) {
    var t = b[0];
    if (t === "p") h += '<p class="ls-p">' + b[1] + "</p>";
    else if (t === "h") { h += '<h2 class="ls-h">' + b[1] + "</h2>"; hx = "h3"; }
    else if (t === "ex") h += '<div class="ls-ex"><' + hx + ">" + b[1] + "</" + hx + ">" + b[2] + "</div>";
    else if (t === "vs") h += '<div class="ls-vs"><div><' + hx + ">" + b[1][0] + "</" + hx + ">" + b[1][1] + "</div><div><" + hx + ">" + b[2][0] + "</" + hx + ">" + b[2][1] + "</div></div>";
    else if (t === "sci") h += '<div class="ls-sci"><div class="lab">' + ic("flask") + "מה המחקר אומר</div>" + b[1] + "</div>";
    else if (t === "tip") h += '<div class="ls-tip"><div class="lab">' + ic("think") + "בפועל</div>" + b[1] + "</div>";
    else if (t === "fig") h += '<figure class="ls-fig">' + FIGS[b[1]]() + "</figure>";
    else if (t === "key") h += '<div class="ls-key"><' + hx + ">בקצרה</" + hx + "><ul>" + b[1].map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>";
    else if (t === "go") h += '<button class="btn soft wide" type="button" data-go="' + b[1] + '" style="margin:0 0 14px">' + ic(PR[b[1]] ? PR[b[1]].ic : b[1] === "journal" ? "journal" : b[1] === "plan" ? "time" : b[1] === "people" ? "names" : b[1] === "lists" ? "list" : b[1] === "nums" ? "hash" : "play") + esc(b[2]) + "</button>";
    else if (t === "q") {
      var ord = shuffle(b[2].map(function (_, k) { return k; }));
      h += '<div class="ls-q" data-q="' + i + '"><div class="lab">בדקו את עצמכם</div><div class="qq">' + esc(b[1]) + '</div><div class="opts">' +
        ord.map(function (oi, k) { return '<button class="opt" type="button" data-qo="' + oi + '"><span class="k">' + "אבגד"[k] + "</span><span>" + esc(b[2][oi]) + "</span></button>"; }).join("") +
        '</div><button class="link hint-btn" type="button" data-qh>' + ic("think") + ' רמז</button><div data-qhb></div><div data-qf></div></div>';
    }
  });
  h += '<div class="ls-end"><button class="btn wide" type="button" data-ldone>' + ic("check") + (ST.lessons[L.id] ? "קראתי, לחזור" : "סיימתי את השיעור") + "</button>" +
    (nxt ? '<button class="btn ghost wide" type="button" data-lnext="' + nxt.id + '">לשיעור הבא: ' + esc(nxt.t) + "</button>" : "") + "</div>";
  $("#readTtl").textContent = L.t;
  var body = $("#readBody"); body.innerHTML = '<div class="in">' + h + "</div>"; body.scrollTop = 0;
  if (!$("#reader").classList.contains("open")) openLayer("reader");
  readProgress();
}
function readProgress() { var b = $("#readBody"), m = b.scrollHeight - b.clientHeight; $("#readBar").style.width = (m > 0 ? Math.min(100, b.scrollTop / m * 100) : 100) + "%"; }
function lessonClick(e) {
  var t = e.target;
  var qh = t.closest("[data-qh]"); if (qh) { var box = qh.closest("[data-q]"), b = CUR_LESSON.b[+box.dataset.q]; box.querySelector("[data-qhb]").innerHTML = '<div class="hintbox">' + esc(b[4]) + "</div>"; qh.remove(); return; }
  var qo = t.closest("[data-qo]");
  if (qo) {
    var bx = qo.closest("[data-q]"), qi = +bx.dataset.q, q = CUR_LESSON.b[qi], opts = bx.querySelector(".opts"); if (opts.classList.contains("locked")) return;
    opts.classList.add("locked"); var c = +qo.dataset.qo, ok = c === q[3]; haptic(ok ? "good" : "bad");
    opts.querySelectorAll("[data-qo]").forEach(function (x) { var oi = +x.dataset.qo; if (oi === q[3]) x.classList.add("right"); else if (oi === c) x.classList.add("wrong"); });
    var h2 = bx.querySelector("[data-qh]"); if (h2) h2.remove();
    srsAdd("l:" + CUR_LESSON.id + ":" + qi); award(3); touchDay(); save();
    bx.querySelector("[data-qf]").innerHTML = fbHTML(ok, ok ? "נכון" : "לא בדיוק", "", esc(q[5]));
    return;
  }
  var go = t.closest("[data-go]"); if (go) { var k = go.dataset.go; AFTER = function () { if (k === "people") openPeople(); else if (k === "lists") openLists(); else if (k === "nums") openNums(); else if (k === "journal" || k === "plan") openPage(k); else startPractice(k); }; history.back(); return; }
  if (t.closest("[data-ldone]")) { lessonDone(); touchDay(); save(); history.back(); return; }
  var ln = t.closest("[data-lnext]"); if (ln) { lessonDone(); save(); openLesson(ln.dataset.lnext); }
}

/* ============ sheets ============ */
function openSheet(html) { var s = $("#sheet"); s.innerHTML = '<div class="grab"></div>' + html; sheetName(s); openLayer("scrim"); }
/* the dialog's accessible name is the sheet's own title (axe: aria-dialog-name) */
function sheetName(s) { var t = s.querySelector("h2, h3"); if (t) { if (!t.id) t.id = "sheetTtl"; s.setAttribute("aria-labelledby", t.id); s.removeAttribute("aria-label"); } else { s.removeAttribute("aria-labelledby"); s.setAttribute("aria-label", "חלון"); } }
function closeSheet() { history.back(); }
function toastSheet(title, text) { openSheet("<h3>" + title + "</h3><p>" + text + '</p><button class="btn wide" type="button" data-sx>הבנתי</button>'); }
function askExit() {
  openSheet('<h3>לצאת מהאימון?</h3><p>התשובות שכבר נתתם נשמרו, והן כבר נכנסו לגרף הכיול.' + (RUN && RUN.kind === "chal" ? " אתגר היום יסתיים עכשיו: השאלות שעוד לא עניתם עליהן יקבלו 0 נקודות, ואין אתגר נוסף היום." : "") + '</p><div class="btn-row"><button class="btn soft" type="button" data-sx>להמשיך</button><button class="btn" type="button" data-exit>לצאת</button></div>');
}
function openSettings() {
  var th = ST.set.theme || "dark", pc = ST.set.pace == null ? 1 : ST.set.pace, reps = ST.reports || [], unsent = reps.filter(function (r) { return !r.sent; }), fl = (ST.flags.r || []).length + (ST.flags.b || []).length;
  openSheet('<h3>הגדרות</h3><h4 class="fh" style="margin-top:4px">מראה</h4><div class="seg" role="radiogroup" aria-label="מראה">' +
    [["dark", "כהה", "moon"], ["light", "בהיר", "sun"], ["auto", "לפי המכשיר", "auto"]].map(function (x) { return '<button type="button" role="radio" data-thm="' + x[0] + '" aria-checked="' + (th === x[0]) + '">' + ic(x[2]) + "<span>" + x[1] + "</span></button>"; }).join("") + "</div>" +
    '<button class="toggle" type="button" role="switch" aria-checked="' + (!!ST.set.haptic) + '" data-hap><span><b style="display:block;font-weight:600">רטט במשוב</b><span style="color:var(--mute);font-size:14px">רטט קצר בתשובה נכונה ושגויה, במכשירים שתומכים</span></span><span class="sw"></span></button>' +
    '<div class="setsec" data-paceset><h4 class="fh">קצב תצוגה בתרגילי זיכרון</h4><p>כמה זמן מוצגים מילים, ספרות, משבצות וכרטיסים לפני שהם נעלמים או מתחלפים. ״בלי הגבלה״: מה שלומדים מחכה ל״הבא״, ורצפים מוצגים לאט פי 3. בתפיסה ובתחושת זמן הזמן הקצר הוא חלק מהשאלה, ולכן הוא לא משתנה.</p><div class="seg s4" role="radiogroup" aria-label="קצב תצוגה">' +
    [[1, "רגיל"], [1.5, "איטי פי 1.5"], [2, "איטי פי 2"], [0, "בלי הגבלה"]].map(function (x) { return '<button type="button" role="radio" data-pace="' + x[0] + '" aria-checked="' + (pc === x[0]) + '"><span>' + x[1] + "</span></button>"; }).join("") + "</div></div>" +
    '<div class="setsec"><h4 class="fh">התאמה אישית</h4><p>האפליקציה לומדת מהתשובות שלכם ומתאימה את עצמה. אפשר לראות מה היא למדה, לתקן ולאפס.</p><button class="btn soft wide" type="button" data-learn>מה האפליקציה למדה עליכם</button></div>' +
    '<div class="setsec"><h4 class="fh">שמירת ההתקדמות</h4><p data-dgstat></p><button class="btn soft wide" type="button" data-dgopen>גיבוי ושחזור</button></div>' +
    '<div class="setsec"><h4 class="fh">דיווחים על טעויות בשאלות</h4><p>' + (reps.length ? "שמרתם " + plural(reps.length, "דיווח אחד", "דיווחים") + (unsent.length ? ", ו-" + plural(unsent.length, "אחד", "") + (unsent.length > 1 ? " מהם" : "") + " עוד לא נשלח." : ", וכולם נשלחו.") : "עוד לא דיווחתם על טעויות. בכל שאלת ידע יש קישור ״יש טעות בשאלה?״ מתחת למשוב.") + "</p>" +
    (unsent.length ? '<button class="btn soft wide" type="button" data-repall>' + ic("flag") + "לפתוח את הדיווחים שלא נשלחו ב-GitHub</button>" : "") +
    (fl ? '<button class="btn ghost wide" type="button" data-unflag>להחזיר לתרגול ' + plural(fl, "שאלה אחת שהוצאה", "שאלות שהוצאו") + "</button>" : "") + "</div>" +
    '<div class="setsec"><h3 style="font-size:17px">על האפליקציה</h3><p><bdi>Mind Gauge</bdi> מאמנת שלוש יכולות: <b>כיול</b> (לדעת כמה אתם יודעים), <b>זיכרון</b> (קידוד ושליפה, בשיטות שנבדקו במחקר) ו<b>חשיבה</b> (הסתברות, הטיות וסיבתיות). ההסברים מבוססים על מחקרים מוכרים, ובכל מקום שבו המחקר מוגבל או שנוי במחלוקת, זה כתוב במפורש.</p>' +
    "<p>האפליקציה עובדת גם בלי אינטרנט. עובדות שמשתנות עם הזמן (כמו אוכלוסייה, שיעורי מס או מספר חברות בארגון) מסומנות בשנה שבה נכונו, ומופיע לידן ״עשוי להשתנות״.</p>" +
    "<p>אחרי כל שאלת ידע יש קישור ״לבדיקה בוויקיפדיה״, שפותח חיפוש של הנושא. ויקיפדיה היא נקודת התחלה טובה לבדיקה, ולא מקור סופי. אם מצאתם סתירה, דווחו עליה.</p>" +
    '<details class="more"><summary>פרטיות</summary><p class="cap">מידע כללי בלבד, ולא ייעוץ משפטי.</p><p>האפליקציה לא אוספת ולא שולחת שום נתון: אין חשבון, אין שרת, אין עוגיות מעקב ואין כלי מדידה. כל התשובות, התחזיות וההגדרות נשמרות רק בדפדפן במכשיר הזה, ונמחקות אם מוחקים את נתוני האתר או בוחרים ״איפוס״. קבצי האפליקציה נטענים מ-GitHub Pages, שרואה בקשות רשת רגילות כמו כל אתר, לפי המדיניות של GitHub (עשויה להשתנות). דיווח על טעות יוצא מהמכשיר רק אם בוחרים לפתוח אותו ב-GitHub, ושם הוא ציבורי.</p></details>' +
    '<details class="more"><summary>מקורות לחלק הכיול</summary><ul class="srcs">' + SOURCES.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></details>" +
    '<details class="more"><summary>זכויות יוצרים</summary><p>© ' + COPYRIGHT_YEAR + " " + COPYRIGHT_OWNER + ". " + COPYRIGHT_HE + "</p></details>" +
    '<button class="btn soft wide" type="button" data-wnopen>' + ic("star") + "מה חדש בעדכונים האחרונים</button>" +
    '<p style="font-size:13px;color:var(--dim)">גרסה ' + APP_VERSION + '<br>© ' + COPYRIGHT_YEAR + " " + COPYRIGHT_OWNER + ". כל הזכויות שמורות.</p></div>" +
    '<button class="btn wide soft" type="button" data-sx>סגירה</button>');
  if (window.DG) DG.fill();
}
var SOURCES = [
  "Lichtenstein, Fischhoff & Phillips (1982). Calibration of probabilities: The state of the art to 1980. סקירה מוקדמת של מחקרי כיול.",
  "Lichtenstein & Fischhoff (1977). Do those who know more also know more about how much they know? אפקט ״קשה–קל״.",
  "Alpert & Raiffa (1982); Soll & Klayman (2004). טווחים של 90% מכילים את התשובה הרבה פחות מ-90% מהמקרים.",
  "Moore & Healy (2008). The trouble with overconfidence. סוגי ביטחון היתר, ובהם ״ביטחון יתר בדיוק״.",
  "Haran, Moore & Morewedge (2010). A simple remedy for overprecision in judgment. שיטת SPIES.",
  "Budescu & Du (2007). טווחים של 90% יצאו צרים מדי, של 70% מכוילים ושל 50% רחבים מדי.",
  "Brier (1950); Murphy (1973). ציון Brier והפירוק שלו לכיול ולהבחנה.",
  "Yates (1990). Judgment and Decision Making. ״השיפוע״ כמדד הבחנה.",
  "Gneiting & Raftery (2007). כללי ניקוד נאותים, וציון הטווחים (Interval score).",
  "Greenberg (2018). Calibration scoring rules for practical prediction training.",
  "Babadimas, Boras, Rendoulis, Welsh & Begg (2019). העברה מוגבלת של אימון כיול כללי לתחום מקצועי.",
  "Gruetzemacher, Lee & Paradice (2024). Calibration training for improving probabilistic judgments using an interactive app."
];
function themeSet(v) {
  ST.set.theme = v; save(); applyTheme();
  $$("#sheet [data-thm]").forEach(function (b) { b.setAttribute("aria-checked", b.dataset.thm === v ? "true" : "false"); });
  render(); haptic("tap");
}
function openLociSheet(after) {
  var L = loci();
  openSheet('<h3>המסלול שלי</h3><p>10 תחנות בבית שלכם, בסדר שבו הייתם הולכים. מסלול מוכר עובד הרבה יותר טוב.</p><div class="loci-edit">' + L.map(function (x, i) { return '<label><span style="width:20px">' + (i + 1) + '</span><input type="text" maxlength="30" value="' + esc(x) + '" data-li="' + i + '"></label>'; }).join("") +
    '</div><div class="btn-row"><button class="btn soft" type="button" data-lreset>ברירת מחדל</button><button class="btn" type="button" data-lsave>שמירה</button></div>');
  $("#sheet").dataset.after = "1"; LOCI_AFTER = after;
}
var LOCI_AFTER = null;
function sheetClick(e) {
  var t = e.target;
  var tp = t.closest("[data-tp]"); if (tp && planClick(tp)) return;
  if (reportClick(t)) return;
  if (t.closest("[data-learn]")) { ACT.learn(); return; }
  if (t.closest("[data-wnopen]")) { ACT.wn(); return; }
  var thb = t.closest("[data-thm]"); if (thb) { themeSet(thb.dataset.thm); return; }
  var pcb = t.closest("[data-pace]"); if (pcb) { ST.set.pace = +pcb.dataset.pace; save(); $$("#sheet [data-pace]").forEach(function (b) { b.setAttribute("aria-checked", b === pcb ? "true" : "false"); }); haptic("tap"); return; }
  if (t.closest("[data-repall]")) { var us = ST.reports.filter(function (r) { return !r.sent; }); try { window.open(issueURL(us), "_blank", "noopener"); } catch (x) { } us.forEach(function (r) { r.sent = 1; }); save(); AFTER = openSettings; closeSheet(); return; }
  if (t.closest("[data-unflag]")) { ST.flags = { r: [], b: [] }; save(); AFTER = openSettings; closeSheet(); return; }
  if (predSheetClick(t)) return;
  if (pplSheetClick(t)) return;
  if (listSheetClick(t)) return;
  if (numSheetClick(t)) return;
  if (t.closest("[data-sx]")) { closeSheet(); return; }
  if (t.closest("[data-exit]")) { AFTER = function () { FORCE = true; history.back(); }; closeSheet(); return; }
  if (t.closest("[data-hap]")) { ST.set.haptic = ST.set.haptic ? 0 : 1; save(); t.closest("[data-hap]").setAttribute("aria-checked", !!ST.set.haptic); haptic("good"); return; }
  if (t.closest("[data-lreset]")) { ST.set.loci = null; save(); var f = LOCI_AFTER; AFTER = f; closeSheet(); return; }
  if (t.closest("[data-lsave]")) {
    var v = $$("[data-li]").map(function (x) { return x.value.trim(); });
    ST.set.loci = v.every(function (x) { return x; }) ? v : null; save(); AFTER = LOCI_AFTER; closeSheet(); return;
  }
  if (t.closest("[data-rconf]")) { ST = fresh(); gameInit(); save(); applyTheme(); AFTER = function () { render(); }; closeSheet(); return; }
  if (t.closest("[data-iconf]")) { if (IMPORTED) { adoptState(IMPORTED); IMPORTED = null; gameInit(); save(); applyTheme(); } AFTER = function () { render(); }; closeSheet(); }
}
var IMPORTED = null;
function doExport() {
  try {
    var blob = new Blob([JSON.stringify(ST)], { type: "application/json" }), a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "mind-gauge-backup-" + new Date().toISOString().slice(0, 10) + ".json"; document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 500);
    /* a backup of this app counts for the reminder on the Today screen */
    if (!ST.bk || typeof ST.bk !== "object") ST.bk = { q: 0, x: 0 }; ST.bk.x = Date.now(); save();
  } catch (e) { toastSheet("הייצוא לא הצליח", "הדפדפן לא אפשר להוריד את הקובץ. נסו שוב מדפדפן Chrome."); }
}
function doImport() {
  var inp = document.createElement("input"); inp.type = "file"; inp.accept = "application/json,.json";
  inp.onchange = function () {
    var f = inp.files[0]; if (!f) return; var r = new FileReader();
    r.onload = function () {
      try { var d = JSON.parse(r.result); if (!d || d.v !== 1 || !Array.isArray(d.log)) throw 0; IMPORTED = d;
        openSheet("<h3>לייבא את הגיבוי?</h3><p>בגיבוי יש " + d.log.length + ' תשובות. הנתונים הנוכחיים במכשיר יוחלפו בנתוני הגיבוי.</p><div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn" type="button" data-iconf>לייבא</button></div>');
      } catch (e) { toastSheet("הקובץ לא נקרא", "זה לא נראה כמו קובץ גיבוי של <bdi>Mind Gauge</bdi>. בחרו קובץ שנוצר בכפתור ״ייצוא״."); }
    };
    r.readAsText(f);
  };
  inp.click();
}
function askReset() { openSheet('<h3>לאפס את כל הנתונים?</h3><p>כל התשובות, השיאים, כרטיסי החזרה וההתקדמות בשיעורים יימחקו מהמכשיר. אי אפשר לבטל את זה. כדאי לייצא גיבוי קודם.</p><div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-rconf>למחוק הכול</button></div>'); }
