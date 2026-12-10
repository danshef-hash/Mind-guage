/* ============ "הרשימה שלי": a real list on the palace route or on the pegs (December 2026) ============
   A real list (shopping, errands, points for a talk or a meeting) is placed on the route of the memory palace, or on
   the pegs 1-10, one item at a time, with an optional picture of your own. The next time the app is opened, open recall
   checks what is left: try, show, rate yourself, as in recallSeq. There are no notifications: the check waits for the
   next visit (the app reopened, back after 15 minutes or more away, or 3 hours later). Placing also practises turning
   abstract things into a picture, and there is a short drill for that alone ("מופשט לתמונה").
   Why: after training, most people stop using the method of loci, and its benefit stays mostly with those who keep
   using it (O'Hara et al., 2007; Gross et al., 2014). So the practice here is on lists from life.
   Placing and checking run as kind "life": the session-length learner (learn.js) does not read them as extra practice.
   Data: ST.lists = { cur: null | { id, k, m: "palace" | "pegs", it: [{ t, im }], loci: [10 names], t, bs, ok },
   res: [{ t, m, k, n, g, h, u }], ab: { n, y } }. The items stay only until the check; the results keep numbers only. */
var LIST_KINDS = [["shop", "קניות"], ["errand", "סידורים"], ["talk", "נקודות לשיחה או להרצאה"], ["other", "אחר"]];
var LIST_PH = { shop: "חלב\nביצים\nלחם\nבננות\nסבון כלים", errand: "לשלם חשבון חשמל\nלאסוף חבילה מהדואר\nלקבוע תור לרופא שיניים", talk: "להודות לצוות\nלשאול על התקציב\nלהציע עבודה מהבית ביום רביעי", other: "פריט אחד בכל שורה" };
var LIST_MIN = 3, LIST_MAX = 10, LIST_READY_H = 3, LIST_AWAY_MIN = 15;
/* BOOT_ID: this opening of the app. RETURN_T: when the app came back after being away for a while */
var BOOT_ID = Date.now().toString(36) + Math.random().toString(36).slice(2, 6), RETURN_T = 0, HIDDEN_T = 0;
var LST = { mode: "home", err: "", flash: "" }, LD = {};

function listState() {
  if (!ST.lists || typeof ST.lists !== "object") ST.lists = { cur: null, res: [], ab: { n: 0, y: 0 } };
  if (!Array.isArray(ST.lists.res)) ST.lists.res = [];
  if (!ST.lists.ab || typeof ST.lists.ab !== "object") ST.lists.ab = { n: 0, y: 0 };
  if (ST.lists.cur && (!Array.isArray(ST.lists.cur.it) || !ST.lists.cur.it.length)) ST.lists.cur = null;
  return ST.lists;
}
function listKindName(k) { for (var i = 0; i < LIST_KINDS.length; i++) if (LIST_KINDS[i][0] === k) return LIST_KINDS[i][1]; return ""; }
/* one item a line: spaces tidied, at most 60 characters each */
function listParse(txt) { return String(txt || "").split(/\n+/).map(function (x) { return x.replace(/\s+/g, " ").trim().slice(0, 60); }).filter(function (x) { return x; }); }
function listCheckItems(items) {
  if (items.length < LIST_MIN) return "כתבו לפחות " + LIST_MIN + " פריטים, כל פריט בשורה.";
  if (items.length > LIST_MAX) return "עד " + LIST_MAX + " פריטים: יש 10 תחנות. אפשר לחלק לשתי רשימות.";
  return null;
}
function listMake(items, m, k) {
  var c = { id: Date.now().toString(36), k: k || "", m: m === "pegs" ? "pegs" : "palace", it: items.map(function (t) { return { t: t, im: "" }; }), t: Date.now(), bs: BOOT_ID, ok: 0 };
  if (c.m === "palace") c.loci = loci().slice();
  listState().cur = c;
  return c;
}
/* the check waits for the next visit */
function listReady(c) { return !!(c && c.ok && (c.bs !== BOOT_ID || Date.now() - c.t >= LIST_READY_H * 3600000 || RETURN_T > c.t)); }
function listWhere(c, k) { return c.m === "pegs" ? PEGS[k][0] : (c.loci && c.loci[k]) || "תחנה " + (k + 1); }
function listOnto(c) { return c.m === "pegs" ? "על היתדות" : "על המסלול"; }
/* "לפני ..." */
function listAgo(t) {
  var m = Math.max(1, Math.round((Date.now() - t) / 60000)); if (m < 60) return m === 1 ? "דקה" : m + " דקות";
  var h = Math.round(m / 60); if (h < 24) return h === 1 ? "שעה" : h === 2 ? "שעתיים" : h + " שעות";
  var d = Math.round(h / 24); return d === 1 ? "יום" : d === 2 ? "יומיים" : d + " ימים";
}
/* the check is done: keep the numbers, let the items go. grades: 0-2 per item; u: used it in life (2 without looking,
   1 with a look, 0 not yet) or null */
function listFinish(grades, u) {
  var L = listState(), c = L.cur; if (!c) return null;
  var r = { t: Date.now(), m: c.m, k: c.k || "", n: c.it.length, g: sum(grades.map(function (g) { return clamp(+g || 0, 0, 2); })) / 2, h: +((Date.now() - c.t) / 3600000).toFixed(1), u: u == null ? null : u };
  L.res.push(r); if (L.res.length > 200) L.res = L.res.slice(-200);
  L.cur = null;
  return r;
}
function listStats() {
  var R = listState().res, U = R.filter(function (r) { return r.u != null; });
  return { n: R.length, rate: R.length ? sum(R.map(function (r) { return r.g; })) / sum(R.map(function (r) { return r.n; })) : null, un: U.length, uk: U.filter(function (r) { return r.u >= 1; }).length };
}

/* ---------- turning something abstract into a picture ---------- */
var ABS_WAYS = [
  ["חפץ שקשור אליו", "״לשלם חשבון חשמל״: נורה ענקית שמחזיקה חשבונית"],
  ["מילה שמסתתרת בתוכו", "״סבלנות״: סבל שסוחב ארגז ענק, לאט ובנחת"],
  ["מישהו שעושה את זה", "״לשאול את המנהלת על החופשה״: המנהלת במשקפי שמש, עם מזוודה"],
  ["הגזמה ותנועה", "״להזכיר את המועד האחרון״: שעון חול בגודל של בניין, שהחול שלו נשפך על השולחן"]
];
function absWaysHTML() { return '<div class="hintbox abs-ways">' + ABS_WAYS.map(function (w) { return "<b>" + w[0] + ":</b> " + w[1]; }).join("<br>") + "</div>"; }
/* examples for the drill: [way, picture] */
var ABS = [
  { t: "לבקש העלאה במשכורת", e: [["חפץ שקשור אליו", "תלוש משכורת שמטפס במדרגות נעות"], ["הגזמה ותנועה", "מעלית מלאה מטבעות, שעולה עד הגג"]] },
  { t: "לשאול על התקציב", e: [["חפץ שקשור אליו", "מחשבון ענק שיושב על הארנק"], ["מישהו שעושה את זה", "מנהלת החשבונות סופרת שטרות על השולחן"]] },
  { t: "סבלנות", e: [["מילה שמסתתרת בתוכו", "סבל שסוחב ארגז ענק, לאט ובנחת"], ["חפץ שקשור אליו", "צב שנשען על שעון חול"]] },
  { t: "להאריך את הדרכון", e: [["מילה שמסתתרת בתוכו", "דרך ארוכה שמתגלגלת מתוך הדרכון"], ["הגזמה ותנועה", "דרכון שנמתח כמו מסטיק"]] },
  { t: "גמישות", e: [["מילה שנשמעת דומה", "גומי ענק שמתמתח בין שני קירות"], ["מישהו שעושה את זה", "מתעמלת שמתקפלת לתוך מזוודה"]] },
  { t: "לשלם חשבון חשמל", e: [["חפץ שקשור אליו", "נורה ענקית שמחזיקה חשבונית"], ["מילה שמסתתרת בתוכו", "חשמלית שנוסעת על החשבון"]] },
  { t: "להזכיר לצוות את המועד האחרון", e: [["הגזמה ותנועה", "שעון חול בגודל של בניין, שהחול שלו נשפך על שולחן הישיבות"], ["חפץ שקשור אליו", "לוח שנה שתאריך אחד בו בוער"]] },
  { t: "להודות למתנדבים", e: [["חפץ שקשור אליו", "זר פרחים ענק שאומר ״תודה״ בקול"], ["מישהו שעושה את זה", "כל המתנדבים על במה, ואתם תולים להם מדליות"]] },
  { t: "לבטל את המינוי לחדר הכושר", e: [["הגזמה ותנועה", "מספריים ענקיים שגוזרים משקולת לשניים"], ["חפץ שקשור אליו", "כרטיס מנוי שנזרק לפח וקופץ ממנו בחזרה"]] },
  { t: "לקבוע תור לרופא שיניים", e: [["חפץ שקשור אליו", "שן ענקית שמחזיקה יומן ועט"], ["הגזמה ותנועה", "מברשת שיניים שמצלצלת כמו טלפון"]] },
  { t: "פרטיות", e: [["מילה שמסתתרת בתוכו", "פרט קטן שמתחבא מאחורי וילון"], ["חפץ שקשור אליו", "וילון כבד שנסגר על חלון"]] },
  { t: "שקיפות", e: [["מילה שנשמעת דומה", "שק שקוף מלא מסמכים, שרואים דרכו הכול"], ["חפץ שקשור אליו", "קיר זכוכית בחדר הישיבות"]] },
  { t: "שיתוף פעולה", e: [["מישהו שעושה את זה", "שתי ידיים שמושכות יחד חבל עבה"], ["חפץ שקשור אליו", "סירת משוטים עם ארבעה חותרים באותו קצב"]] },
  { t: "לבדוק את לחץ האוויר בצמיגים", e: [["הגזמה ותנועה", "צמיג שמתנפח כמו בלון ומרחף"], ["חפץ שקשור אליו", "מד לחץ ענק שמחובר לגלגל"]] },
  { t: "לברך את השכנים על הלידה", e: [["חפץ שקשור אליו", "עגלת תינוק עם צרור בלונים בפתח הדלת שלהם"], ["מישהו שעושה את זה", "חסידה שמביאה עוגה לשכנים"]] },
  { t: "לבקש הנחה", e: [["הגזמה ותנועה", "תג מחיר שמתכווץ בזמן שמסתכלים עליו"], ["חפץ שקשור אליו", "מספריים שגוזרים את המחיר לחצי"]] },
  { t: "ביטחון עצמי", e: [["מישהו שעושה את זה", "מישהו עומד על במה, ידיים על המותניים וחיוך רחב"], ["חפץ שקשור אליו", "אריה בעניבה שנכנס לראיון עבודה"]] },
  { t: "לאשר את הטיול השנתי", e: [["חפץ שקשור אליו", "חותמת ענקית שנוחתת על אוטובוס"], ["הגזמה ותנועה", "אוטובוס עם כנפיים שממריא מחצר בית הספר"]] }
];
function startAbs() {
  var idx = pickFrom("abs", ABS.length, 4);
  startRun({ title: "מופשט לתמונה", steps: idx.map(function (i, k) { return { type: "absImg", i: i, k: k, of: idx.length }; }), kind: "practice",
    ctx: { doneT: "התרגול הושלם", ins: "מה שמופשט נשכח, ומה שרואים נשאר. בפעם הבאה שיש לכם רשימה עם דברים כמו ״לשאול״, ״לבקש״ או ״להזכיר״, נסו להפוך כל אחד לתמונה לפני שאתם מניחים אותו." } });
}
STEPS.absImg = function (st, el, done) {
  var A = ABS[st.i], head = kicker("palace", "מופשט לתמונה"), cx = RUN.ctx.ab || (RUN.ctx.ab = { n: 0, y: 0 });
  el.innerHTML = head + '<div class="dotsrow" style="justify-content:flex-start;margin-bottom:12px">' + Array.apply(null, Array(st.of)).map(function (_, k) { return '<i class="' + (k <= st.k ? "on" : "") + '"></i>'; }).join("") + "</div>" +
    '<p class="qtext">' + esc(A.t) + '</p><p class="inst">איזו תמונה תזכיר לכם את זה? משהו שרואים, שומעים או מחזיקים. חשבו על תמונה, או כתבו אותה, ורק אז הציגו דוגמאות.</p>' +
    '<input class="ftext" data-abin maxlength="120" autocomplete="off" placeholder="התמונה שלי (לא חובה)" aria-label="התמונה שלי">' +
    '<div data-f><div class="btn-row"><button class="btn wide soft" type="button" data-show>' + ic("eye") + "להציג שתי דוגמאות</button></div></div>";
  el.querySelector("[data-show]").addEventListener("click", function () {
    el.querySelector("[data-abin]").readOnly = true;
    var f = el.querySelector("[data-f]");
    f.innerHTML = '<div class="fb good recall-ans" style="border-color:var(--rule2)">' + A.e.map(function (x) { return '<p style="margin:0 0 6px"><b>' + esc(x[0]) + ":</b> " + esc(x[1]) + "</p>"; }).join("") +
      '<p class="s" style="margin:4px 0 0">אין תמונה ״נכונה״: הטובה ביותר היא זו שאתם המצאתם.</p></div><p class="inst" style="margin:14px 0 8px">ולכם הייתה תמונה?</p>' +
      '<div class="tf"><button type="button" data-g="2">הייתה לי תמונה</button><button type="button" data-g="0">לא עלה לי רעיון</button></div>';
    f.querySelectorAll("[data-g]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (f.dataset.done) return; f.dataset.done = 1;
        cx.n++; if (b.dataset.g === "2") cx.y++; haptic("tap");
        if (st.k < st.of - 1) { done(); return; }
        var ab = listState().ab; ab.n += cx.n; ab.y += cx.y; touchDay(); save();
        done({ k: "m", label: "מופשט לתמונה", val: "תמונה ל-" + cx.y + " מתוך " + cx.n });
      });
    });
  });
};

/* ---------- placing the list, one item at a time ---------- */
function startListPlace() {
  var c = listState().cur; if (!c) return;
  startRun({ title: "הרשימה שלי", steps: [{ type: "listPlace" }], kind: "life",
    ctx: { doneT: "הרשימה מונחת", ins: "הבדיקה תחכה לכם בכניסה הבאה לאפליקציה. וכשתצטרכו את הרשימה בחיים, בסופר או בשיחה, נסו קודם מהזיכרון, ורק אחר כך הציצו." } });
}
STEPS.listPlace = function (st, el, done) {
  var c = listState().cur, i = 0; if (!c) { done(); return; }
  var pegs = c.m === "pegs", head = kicker(pegs ? "pegs" : "palace", "הרשימה שלי");
  function card() {
    if (!RUN) return;
    if (i >= c.it.length) { fin(); return; }
    var it = c.it[i], where = listWhere(c, i);
    el.innerHTML = head + '<div class="dotsrow" style="margin-bottom:4px">' + c.it.map(function (_, k) { return '<i class="' + (k <= i ? "on" : "") + '"></i>'; }).join("") + "</div>" +
      '<div class="flash"><div>' + (pegs ? '<div class="w num" style="font-size:52px">' + (i + 1) + '</div><div class="w sm" style="margin-top:2px" data-lw>' + esc(where) + "</div>"
        : '<small style="margin:0 0 6px">תחנה ' + (i + 1) + '</small><div class="w sm" data-lw>' + esc(where) + "</div>") +
      '<div class="w" style="margin-top:10px;color:var(--brass2)" data-li>' + esc(it.t) + "</div><small>" +
      (pegs ? "תמונה אחת של " + esc(where) + " עם ״" + esc(it.t) + "״: חיה, מוגזמת ובתנועה." : "תמונה אחת שבה ״" + esc(it.t) + "״ נמצא ב" + esc(where) + ": גדולה, מוגזמת, עם תנועה, צליל או ריח.") + "</small></div></div>" +
      '<button class="link" type="button" data-abw>' + ic("think") + " פריט מופשט? כך הופכים אותו לתמונה</button><div data-abwb></div>" +
      '<label class="flabel" for="lpIm">התמונה שלי (לא חובה)</label><input id="lpIm" class="ftext" maxlength="120" autocomplete="off" placeholder="במילים קצרות, כדי לבדוק אותה אחר כך" value="' + esc(it.im || "") + '">' +
      contBtn(i < c.it.length - 1 ? "הבא" : "סיימתי להניח");
    el.querySelector("[data-abw]").addEventListener("click", function (e) { e.currentTarget.remove(); el.querySelector("[data-abwb]").innerHTML = absWaysHTML(); });
    bindNext(el, function () { it.im = (el.querySelector("#lpIm").value || "").replace(/\s+/g, " ").trim().slice(0, 120); save(); i++; card(); });
  }
  function fin() {
    c.ok = 1; c.t = Date.now(); c.bs = BOOT_ID; award(10); touchDay(); save();
    el.innerHTML = head + '<div class="flash"><div><div class="w sm">הרשימה מונחת</div><small>' + c.it.length + " פריטים " + listOnto(c) + ".</small></div></div>" +
      '<p class="qtext sm">עכשיו ' + (pegs ? "עברו על היתדות מ-1 עד " + c.it.length : "לכו במסלול פעם אחת בדמיון, מהתחנה הראשונה עד האחרונה") + ", ואספו את הפריטים בלי להציץ.</p>" +
      '<p class="inst">הבדיקה תחכה לכם בכניסה הבאה לאפליקציה, בלי התראות. וכשתצטרכו את הרשימה בחיים, נסו קודם מהזיכרון.</p>' + contBtn("סיום");
    bindNext(el, function () { done({ k: "m", label: "הרשימה שלי", val: c.it.length + " פריטים הונחו " + listOnto(c) }); });
  }
  card();
};

/* ---------- the check, at the next visit ---------- */
function startListCheck() {
  var c = listState().cur; if (!c || !c.ok) return;
  startRun({ title: "מה נשאר מהרשימה", steps: [{ type: "listCheck" }], kind: "life", ctx: { doneT: "הבדיקה הושלמה" } });
}
STEPS.listCheck = function (st, el, done) {
  var c = listState().cur; if (!c || !c.ok) { done(); return; }
  var pegs = c.m === "pegs", n = c.it.length, ago = listAgo(c.t), head = kicker(pegs ? "pegs" : "palace", "מה נשאר מהרשימה"), qs = null;
  el.innerHTML = head + '<p class="qtext sm">לפני ' + ago + " הנחתם " + n + " פריטים " + listOnto(c) + (c.k ? " (" + esc(listKindName(c.k)) + ")" : "") + ". בלי להציץ: מה נשאר?</p>" +
    '<p class="inst">' + (pegs ? "עברו על היתדות בראש" : "לכו במסלול בדמיון") + ", ואחר כך הציגו את התשובות אחת אחת. הדירוג תלוי בכנות שלכם.</p>" + contBtn("להתחיל");
  bindNext(el, function () {
    qs = c.it.map(function (it, k) {
      return { q: pegs ? "מה היה על יתד " + (k + 1) + ", " + esc(PEGS[k][0]) + "?" : "מה הנחתם ב" + esc(listWhere(c, k)) + "? (תחנה " + (k + 1) + ")", a: it.t, n: it.im ? "התמונה שלכם: " + it.im : "" };
    });
    recallSeq(el, qs, head, use);
  });
  function use(sc) {
    var u = null;
    el.innerHTML = head + '<p class="qtext sm">ובחיים: השתמשתם ברשימה מהזיכרון?</p><p class="inst">בסופר, בסידורים או בשיחה. לא חובה לענות.</p><div class="chips">' +
      [[2, "כן, בלי להציץ"], [1, "כן, עם הצצה"], [0, "עוד לא, או שלא היה צורך"]].map(function (x) { return '<button class="chip" type="button" data-lu="' + x[0] + '" aria-pressed="false">' + x[1] + "</button>"; }).join("") + "</div>" + contBtn("לסיכום");
    el.querySelectorAll("[data-lu]").forEach(function (b) {
      b.addEventListener("click", function () {
        var v = +b.dataset.lu; u = u === v ? null : v; haptic("tap");
        el.querySelectorAll("[data-lu]").forEach(function (x) { x.setAttribute("aria-pressed", +x.dataset.lu === u ? "true" : "false"); });
      });
    });
    bindNext(el, function () { fin(sc, u); });
  }
  function fin(sc, u) {
    var grades = qs.map(function (q) { return q.g == null ? 0 : q.g; }), items = c.it.slice();
    listFinish(grades, u); award(10); touchDay(); save();
    var miss = [], part = [];
    items.forEach(function (it, k) { var w = (pegs ? "יתד " + (k + 1) + ", " : "") + listWhere(c, k); if (grades[k] === 0) miss.push([it.t, w]); else if (grades[k] === 1) part.push([it.t, w]); });
    var li = function (x) { return "<li><b>" + esc(x[0]) + "</b> (" + esc(x[1]) + ")</li>"; };
    el.innerHTML = head + resultHTML(scTxt(sc) + "<small style='font-size:22px;color:var(--mute)'> / " + n + "</small>", "מה שנשאר מהרשימה, אחרי " + ago,
      (miss.length || part.length ? '<div class="ls-tip lst-miss">' + (miss.length ? '<div class="lab">' + ic("x") + "לא נזכרתם</div><ul>" + miss.map(li).join("") + "</ul>" : "") + (part.length ? '<div class="lab">' + ic("think") + "בערך</div><ul>" + part.map(li).join("") + "</ul>" : "") + "</div>" : "") +
      '<p class="note">' + (miss.length ? "פריט שנשכח הוא בדרך כלל פריט שהתמונה שלו הייתה חלשה, או לא נגעה במקום. בפעם הבאה, תנו לפריט לעשות משהו לתחנה: לשבור, להציף, לצבוע. " : "כל הרשימה נשארה. ") +
      "הרשימה נמחקה מהטלפון, ונשארו רק המספרים.</p>") + contBtn();
    bindNext(el, function () { done({ k: "m", label: "מה נשאר מהרשימה", val: scTxt(sc) + " מתוך " + n }); });
  }
};

/* ---------- the page ---------- */
function openLists() { LST.mode = "home"; LST.flash = ""; LST.err = ""; openPage("lists"); }
function listDraft() { LD = { k: "", m: "palace", txt: "" }; LST.err = ""; }
function listCollect() { var t = $("#lsTxt"); if (t) LD.txt = t.value; }
function listsHTML() { return LST.mode === "new" ? listNewHTML() : listHomeHTML(); }
function listHomeHTML() {
  var L = listState(), c = L.cur, S = listStats();
  var h = LST.flash ? '<div class="done-note" style="margin-bottom:14px">' + ic("check") + "<span>" + LST.flash + "</span></div>" : "";
  if (c && !c.ok) h += '<div class="pred due" data-lstate="open"><p><b>ההנחה לא הסתיימה.</b> ' + c.it.length + " פריטים מחכים " + (c.m === "pegs" ? "ליתדות" : "למסלול") + '.</p><div class="pa"><button class="btn soft" type="button" data-ls="place">להמשיך להניח</button><button class="btn soft" type="button" data-ls="drop">לוותר על הרשימה</button></div></div>';
  else if (c && listReady(c)) h += '<div class="pred due" data-lstate="ready"><p><b>הרשימה מחכה לבדיקה:</b> ' + c.it.length + " פריטים " + listOnto(c) + ", מלפני " + listAgo(c.t) + '. בלי להציץ: מה נשאר?</p><div class="pa"><button class="btn" type="button" data-ls="check">' + ic("eye") + "לבדוק מה נשאר</button></div></div>";
  else if (c) h += '<div class="pred" data-lstate="placed"><p><b>הרשימה מונחת</b> (' + c.it.length + " פריטים " + listOnto(c) + '). הבדיקה תחכה לכם בכניסה הבאה לאפליקציה.</p><p class="note" style="margin:0">כשתצטרכו את הרשימה בחיים, נסו קודם מהזיכרון, ורק אחר כך הציצו.</p><button class="link" type="button" data-ls="drop">לוותר על הרשימה</button></div>';
  h += '<p class="page-p">רשימה אמיתית שלכם: קניות, סידורים, נקודות לשיחה או להרצאה. מניחים אותה על המסלול של ארמון הזיכרון או על היתדות, ובכניסה הבאה לאפליקציה בודקים מה נשאר. כך הטכניקה עוברת מתרגיל לחיים.</p>';
  h += '<button class="btn wide" type="button" data-ls="new">' + ic("list") + "רשימה חדשה</button>" +
    '<button class="btn soft wide" type="button" data-ls="abs" style="margin-top:10px">' + ic("palace") + "תרגול: מופשט לתמונה (כ-2 דקות)</button>";
  h += '<div class="ls-tip" style="margin-top:16px"><div class="lab">' + ic("palace") + "איך זה עובד</div><b>1. כותבים רשימה אמיתית,</b> של היום או של השבוע.<br><b>2. מניחים כל פריט בתחנה,</b> בתמונה חיה ומוגזמת. דבר מופשט הופכים לתמונה.<br><b>3. כשצריך אותה בחיים,</b> מנסים קודם מהזיכרון.<br><b>4. בכניסה הבאה לאפליקציה</b> בודקים מה נשאר.</div>";
  if (S.n) h += '<h2 class="sec">איך זה הולך</h2><div class="kv"><div><b>' + S.n + "</b><span>רשימות שבדקתם</span></div><div><b>" + pct(S.rate) + "</b><span>מהפריטים נשארו, בממוצע</span></div><div><b>" + (S.un ? S.uk + "/" + S.un : "—") + "</b><span>השתמשתם ברשימה בחיים</span></div></div>";
  var ab = L.ab; if (ab.n) h += '<p class="note">במופשט לתמונה: הייתה לכם תמונה ל-' + ab.y + " מתוך " + ab.n + " פריטים.</p>";
  h += '<p class="note" data-lsci>אחרי קורס בשיטת המקומות, רוב האנשים מפסיקים להשתמש בה, והיתרון נשאר בעיקר אצל מי שממשיכים (או׳הרה ועמיתיה, 2007; גרוס ועמיתיו, 2014). לכן מתרגלים כאן על רשימות אמיתיות. הפרטים בשיעור ״ארמון הזיכרון״.</p>';
  h += '<p class="note">הרשימה נשמרת רק בטלפון, ונמחקת אחרי הבדיקה. נשארים רק המספרים.</p>';
  return h;
}
function listNewHTML() {
  var pegs = LD.m === "pegs", L = pegs ? PEGS.map(function (p) { return p[0]; }) : loci();
  var chip = function (a, v, t, on) { return '<button class="chip" type="button" data-ls="' + a + '" data-v="' + v + '" aria-pressed="' + (on ? "true" : "false") + '">' + t + "</button>"; };
  var h = '<h2 class="sec" style="margin-top:4px">רשימה חדשה</h2><p class="page-p">רשימה אמיתית, של היום או של השבוע הקרוב. 3 עד 10 פריטים.</p>';
  h += '<p class="flabel">מה ברשימה? (לא חובה)</p><div class="chips" style="margin:6px 0 4px">' + LIST_KINDS.map(function (k) { return chip("kind", k[0], k[1], LD.k === k[0]); }).join("") + "</div>";
  h += '<p class="flabel" style="margin-top:14px">איפה להניח?</p><div class="chips" style="margin:6px 0 8px">' + chip("m", "palace", "ארמון: המסלול שלי", !pegs) + chip("m", "pegs", "יתדות: 1 עד 10", pegs) + "</div>";
  h += '<div class="peg-list">' + L.map(function (p, k) { return "<div><b>" + (k + 1) + "</b>" + esc(p) + "</div>"; }).join("") + "</div>";
  if (!pegs) h += '<button class="link" type="button" data-ls="route">' + ic("edit") + " להתאים את המסלול לבית שלי</button>";
  h += '<label class="flabel" for="lsTxt" style="margin-top:14px">הפריטים, כל פריט בשורה</label><textarea id="lsTxt" class="ftext" rows="6" maxlength="800" placeholder="' + esc(LIST_PH[LD.k || "other"]) + '">' + esc(LD.txt || "") + "</textarea>";
  h += '<p class="note">גם דברים מופשטים מתאימים, כמו ״לשאול על התקציב״: כשמניחים אותם, הופכים אותם לתמונה.</p>';
  h += (LST.err ? '<p class="note" style="color:var(--coral)" data-lserr>' + LST.err + "</p>" : "") +
    '<div class="btn-row" style="margin-top:16px"><button class="btn soft" type="button" data-ls="back">ביטול</button><button class="btn" type="button" data-ls="go">' + ic("check") + (pegs ? "לתלות על היתדות" : "להניח על המסלול") + "</button></div>";
  return h;
}
function listsClick(b) {
  var a = b.dataset.ls, v = b.dataset.v, L = listState();
  if (LST.mode === "new") listCollect();
  if (a !== "go") LST.err = "";
  if (a === "new") {
    if (L.cur) { openSheet("<h3>להחליף את הרשימה?</h3><p>הרשימה הקודמת (" + L.cur.it.length + " פריטים) עוד לא נבדקה. רשימה חדשה תחליף אותה.</p>" + '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn" type="button" data-lsnew>רשימה חדשה</button></div>'); return; }
    listDraft(); LST.mode = "new"; LST.flash = "";
  }
  else if (a === "back") { LST.mode = "home"; }
  else if (a === "kind") LD.k = LD.k === v ? "" : v;
  else if (a === "m") LD.m = v;
  else if (a === "route") { openLociSheet(renderPage); return; }
  else if (a === "go") {
    var items = listParse(LD.txt), err = listCheckItems(items);
    if (err) LST.err = err;
    else { listMake(items, LD.m, LD.k); save(); LST.mode = "home"; LST.flash = ""; renderPage(); startListPlace(); return; }
  }
  else if (a === "place") { startListPlace(); return; }
  else if (a === "check") { startListCheck(); return; }
  else if (a === "abs") { startAbs(); return; }
  else if (a === "drop") { openSheet("<h3>לוותר על הרשימה?</h3><p>הפריטים יימחקו מהטלפון, בלי בדיקה.</p>" + '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-lsdrop>לוותר</button></div>'); return; }
  haptic("tap"); var sc = LST.mode === "new" ? $("#pageBody").scrollTop : 0; renderPage(); $("#pageBody").scrollTop = sc;
}
function listSheetClick(t) {
  if (t.closest("[data-lsdrop]")) { listState().cur = null; save(); LST.mode = "home"; LST.flash = "הרשימה נמחקה."; AFTER = renderPage; closeSheet(); return true; }
  if (t.closest("[data-lsnew]")) { listState().cur = null; save(); listDraft(); LST.mode = "new"; LST.flash = ""; AFTER = renderPage; closeSheet(); return true; }
  return false;
}
/* back after a while counts as a new visit: the Today screen can offer the check */
function listsBoot() {
  document.addEventListener("visibilitychange", function () {
    if (document.visibilityState === "hidden") { HIDDEN_T = Date.now(); return; }
    if (HIDDEN_T && Date.now() - HIDDEN_T >= LIST_AWAY_MIN * 60000) { RETURN_T = Date.now(); if (!STACK.length && TAB === "today") render(); }
  });
}
