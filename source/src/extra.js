/* ============ predictions journal, duel, Bayes drill, quick session ============ */

/* ---------- generic page layer ---------- */
var PAGE = null;
function openPage(kind) { PAGE = kind; renderPage(); if (!$("#page").classList.contains("open")) openLayer("page"); }
function renderPage() {
  if (PAGE === "journal") { $("#pageTtl").textContent = "התחזיות שלי"; $("#pageBody").innerHTML = '<div class="in">' + journalHTML() + "</div>"; }
  else if (PAGE === "people") { $("#pageTtl").textContent = "לזכור אנשים"; $("#pageBody").innerHTML = '<div class="in">' + peopleHTML() + "</div>"; }
  else if (PAGE === "lists") { $("#pageTtl").textContent = "הרשימה שלי"; $("#pageBody").innerHTML = '<div class="in">' + listsHTML() + "</div>"; }
  else if (PAGE === "nums") { $("#pageTtl").textContent = "מספרים בעל פה"; $("#pageBody").innerHTML = '<div class="in">' + numsHTML() + "</div>"; }
  else if (PAGE === "whatsnew") { $("#pageTtl").textContent = "מה חדש"; $("#pageBody").innerHTML = '<div class="in">' + wnHTML() + "</div>"; }
  else if (PAGE === "plan") { $("#pageTtl").textContent = "הערכות זמן"; $("#pageBody").innerHTML = '<div class="in">' + planHTML() + "</div>"; }
  else if (PAGE === "learn") { var sc = $("#pageBody").scrollTop; $("#pageTtl").textContent = "מה האפליקציה למדה עליכם"; $("#pageBody").innerHTML = '<div class="in">' + learnHTML() + "</div>"; $("#pageBody").scrollTop = sc; }
}
function fmtDay(dn) { var d = new Date(dn * 86400000); return HEB_DAYS_L[d.getUTCDay()] + ", " + d.getUTCDate() + " " + HEB_MONTHS[d.getUTCMonth()]; }
function predsDue() { var t = dayNum(); return (ST.preds || []).filter(function (p) { return p.res == null && p.due <= t; }); }

/* ---------- predictions journal ---------- */
var DOMS = [["work", "עבודה"], ["study", "לימודים והוראה"], ["home", "בית ומשפחה"], ["health", "בריאות וכושר"], ["money", "כסף וקניות"], ["world", "חדשות ועולם"], ["fun", "פנאי וספורט"], ["other", "אחר"]];
var DOM_IDEAS = {
  work: ["אסיים את המשימה עד יום חמישי", "הפגישה תסתיים בזמן", "הלקוח יאשר את ההצעה עד סוף החודש", "אענה על כל המיילים הפתוחים עד סוף השבוע", "הפרויקט יעלה לאוויר בתאריך שנקבע", "המנהל יאשר את הבקשה שלי בשבוע הבא", "אסיים את המצגת יום לפני ההצגה", "יותר מחצי מהמשתתפים יגיעו להדרכה"],
  study: ["רוב הכיתה תסיים את הדף עד סוף השיעור", "אקבל ציון 85 ומעלה במבחן", "אסיים את הפרק עד סוף השבוע", "אגיש את העבודה לפני המועד האחרון", "אזכור את כל המונחים בבוחן הבא", "אצליח לפתור את כל תרגילי הבית בלי עזרה", "אסיים את הקורס המקוון עד סוף החודש", "המרצה יחזיר את הציונים תוך שבועיים"],
  home: ["המשלוח יגיע עד יום ראשון", "נצא מהבית בזמן בשבת", "הילדים יירדמו לפני תשע", "נסיים לסדר את המחסן עד סוף החודש", "הטכנאי יגיע בחלון הזמן שנקבע", "הצמח שבמרפסת יפרח עד הפסח", "נאכל ארוחת ערב משפחתית לפחות ארבע פעמים השבוע", "התיקון בבית ייגמר בתקציב שתכננו"],
  health: ["ארוץ 5 ק״מ ברצף עד סוף החודש", "אגיע לחדר הכושר שלוש פעמים השבוע", "אשן שבע שעות לפחות ברוב הלילות השבוע", "אלך 8,000 צעדים ברוב הימים השבוע", "אשתה לפחות שישה כוסות מים ביום, חמישה ימים השבוע", "אצליח לעשות 20 שכיבות סמיכה ברצף עד סוף החודש", "אוותר על קפה אחרי ארבע אחר הצהריים כל השבוע", "אמתח עשר דקות בכל בוקר השבוע"],
  money: ["החשבון של החודש יהיה נמוך מהקודם", "אעמוד בתקציב הקניות השבוע", "המחיר של המוצר יירד במבצע הבא", "אחסוך את הסכום שתכננתי החודש", "לא אזמין משלוח אוכל השבוע", "אמכור את הפריט שפרסמתי תוך שבועיים", "ההוצאה על דלק החודש תהיה נמוכה מבחודש שעבר", "אבטל לפחות מינוי אחד שאני לא משתמש בו עד סוף החודש"],
  world: ["יירד גשם בסוף השבוע", "הרכבת תגיע בזמן מחר בבוקר", "הקבוצה שלי תנצח במשחק הבא", "הטמפרטורה מחר תעבור את 30 מעלות", "יהיה פקק בדרך לעבודה ביום ראשון", "מחיר הדלק יעלה בחודש הבא", "הסרט החדש יגיע למקום הראשון בקופות בסוף השבוע", "החנות השכונתית תהיה פתוחה בחג"],
  fun: ["אסיים את הספר עד סוף החודש", "נצליח לסגור טיול לחופשה", "אנצח במשחק הבא שלנו", "אצליח לבשל את המתכון החדש בניסיון הראשון", "אסיים את הסדרה עד סוף השבוע", "החברים יסכימו על מקום למפגש תוך יומיים", "התמונה שאעלה תקבל יותר תגובות מהקודמת", "אלמד לנגן שיר שלם עד סוף החודש"],
  other: ["משהו שתדעו עליו בוודאות, בתוך שבוע עד שלושה חודשים"]
};
function domName(k) { for (var i = 0; i < DOMS.length; i++) if (DOMS[i][0] === k) return DOMS[i][1]; return "אחר"; }
function predItem(p, mode) {
  var pc = Math.round(p.p * 100), t = dayNum();
  var meta = "<span class=\"pp\"><bdi>" + pc + "%</bdi> שיקרה</span>" + (p.dm ? '<span class="dmtag">' + esc(domName(p.dm)) + "</span>" : "") + "<span>" + (p.res == null ? (p.due < t ? "היה צריך להכריע ב" : p.due === t ? "מכריעים היום, " : "עד ") + fmtDay(p.due) : "הוכרע ב" + fmtDay(dayNum(new Date(p.rt)))) + "</span>";
  var act = p.res == null
    ? '<div class="pa"><button class="btn soft" type="button" data-pa="yes" data-id="' + p.id + '">' + ic("check") + 'קרה</button><button class="btn soft" type="button" data-pa="no" data-id="' + p.id + '">' + ic("x") + 'לא קרה</button><button class="icon-btn" type="button" data-pa="del" data-id="' + p.id + '" aria-label="מחיקת התחזית">' + ic("trash") + "</button></div>"
    : '<div class="pr ' + (p.res ? "y" : "n") + '">' + ic(p.res ? "check" : "x") + (p.res ? "קרה" : "לא קרה") + (p.cp != null ? ptsChip(p.cp) : "") + "</div>";
  return '<div class="pred' + (mode === "due" ? " due" : "") + '"><p>' + esc(p.txt) + '</p><div class="pm">' + meta + "</div>" + act + "</div>";
}
function journalHTML() {
  var all = ST.preds || [], t = dayNum();
  var due = all.filter(function (p) { return p.res == null && p.due <= t; }).sort(function (a, b) { return a.due - b.due; });
  var open = all.filter(function (p) { return p.res == null && p.due > t; }).sort(function (a, b) { return a.due - b.due; });
  var done = all.filter(function (p) { return p.res != null; }).sort(function (a, b) { return b.rt - a.rt; });
  var own = calc(ST.log.filter(function (e) { return e.s === "own"; }));
  var h = '<p class="page-p">כיול אמיתי נבחן על החיים עצמם. כתבו תחזית על משהו שיקרה, או לא, בשבועות הקרובים, ותנו לה אחוז. כשמגיע הזמן, מכריעים, והתוצאה נכנסת לגרף הכיול שלכם, כמו כל תשובה אחרת.</p>' +
    '<button class="btn wide" type="button" data-pa="new">' + ic("edit") + "תחזית חדשה</button>";
  h += '<div class="kv" style="margin-top:14px"><div><b>' + (due.length + open.length) + '</b><span>תחזיות פתוחות</span></div><div><b>' + done.length + "</b><span>הוכרעו</span></div>" +
    "<div><b>" + (own.np >= 3 ? pct(own.acc) : "—") + "</b><span>התחזית שהעדפתם התממשה</span></div><div><b>" + (own.np >= 3 ? pct(own.meanP) : "—") + "</b><span>ביטחון ממוצע בתחזית שהעדפתם</span></div></div>";
  if (own.np >= 3) h += '<p class="note">כשהביטחון הממוצע והאחוז שהתממש קרובים, אתם מכוילים גם בחיים עצמם. ' + (own.meanP - own.acc > .08 ? "כרגע הביטחון שלכם גבוה מהמציאות." : own.acc - own.meanP > .08 ? "כרגע אתם צודקים יותר ממה שאתם מעריכים." : "וזה בדיוק המצב כרגע.") + "</p>";
  var dstat = DOMS.map(function (d) {
    var L = done.filter(function (p) { return (p.dm || "other") === d[0]; });
    if (!L.length) return null;
    var q = L.map(function (p) { var fav = p.p >= .5; return { p: fav ? p.p : 1 - p.p, ok: fav ? p.res : 1 - p.res }; });
    return { lab: d[1], n: L.length, conf: mean(q.map(function (x) { return x.p; })), hit: mean(q.map(function (x) { return x.ok; })) };
  }).filter(Boolean);
  if (dstat.length >= 2 || (dstat.length === 1 && dstat[0].n >= 3)) h += '<h2 class="sec">לפי תחום</h2><table class="tbl"><thead><tr><th>תחום</th><th>הוכרעו</th><th>ביטחון</th><th>התממש</th></tr></thead><tbody>' + dstat.map(function (d) { return "<tr><td>" + esc(d.lab) + "</td><td>" + d.n + "</td><td>" + pct(d.conf) + "</td><td>" + pct(d.hit) + "</td></tr>"; }).join("") + '</tbody></table><p class="note">כיול נבנה בנפרד בכל תחום. אם בתחום מסוים הביטחון גבוה בבירור מהמציאות, שם כדאי להאט.</p>';
  if (due.length) h += '<h2 class="sec">מחכות להכרעה</h2>' + due.map(function (p) { return predItem(p, "due"); }).join("");
  if (open.length) h += '<h2 class="sec">פתוחות</h2>' + open.map(function (p) { return predItem(p); }).join("") + '<p class="note">אפשר להכריע גם לפני המועד, אם התשובה כבר ידועה.</p>';
  if (done.length) h += '<h2 class="sec">הוכרעו</h2>' + done.slice(0, 30).map(function (p) { return predItem(p); }).join("");
  if (!all.length) h += '<div class="ls-tip" style="margin-top:16px"><div class="lab">' + ic("think") + 'רעיונות לתחזיות</div>״אסיים את המשימה עד יום חמישי״. ״הפגישה תתחיל בזמן״. ״יירד גשם בסוף השבוע״. ״המשלוח יגיע עד יום ראשון״. ״אצליח לרוץ 5 ק״מ ברצף עד סוף החודש״. כדאי לבחור דברים שתדעו עליהם בוודאות, בתוך שבוע עד שלושה חודשים.</div>';
  return h;
}
var PDRAFT = null;
function openPredSheet() {
  PDRAFT = { p: null, due: null, dm: null };
  var probs = [5, 10, 20, 30, 40, 50, 60, 70, 80, 90, 95, 99];
  openSheet('<h3>תחזית חדשה</h3><h4 class="fh" style="margin-top:4px">באיזה תחום?</h4><div class="chips">' + DOMS.map(function (d) { return '<button class="chip" type="button" data-pdm="' + d[0] + '" aria-pressed="false">' + d[1] + "</button>"; }).join("") + '</div><div data-ideas></div>' +
    '<label class="flabel" for="pTxt">מה יקרה?</label><textarea id="pTxt" class="ftext" maxlength="200" rows="3" placeholder="למשל: אסיים את הפרויקט עד סוף החודש"></textarea>' +
    '<h4 class="fh">מה הסיכוי שזה יקרה?</h4><div class="pgrid">' + probs.map(function (v) { return '<button type="button" data-pp="' + v + '"><b class="ltr">' + v + "%</b></button>"; }).join("") + "</div>" +
    '<h4 class="fh">מתי תדעו?</h4><div class="chips">' + [[7, "בעוד שבוע"], [14, "שבועיים"], [30, "חודש"], [90, "שלושה חודשים"]].map(function (d) { return '<button class="chip" type="button" data-pd="' + d[0] + '" aria-pressed="false">' + d[1] + "</button>"; }).join("") +
    '</div><label class="flabel" style="margin-top:10px" for="pDate">או תאריך מדויק</label><input id="pDate" class="ftext" type="date">' +
    '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn" type="button" data-psave disabled>שמירה</button></div>');
  var sh = $("#sheet");
  sh.querySelector("#pTxt").addEventListener("input", predValid);
  sh.querySelector("#pDate").addEventListener("change", function (e) {
    var v = e.target.value; if (!v) return;
    var p = v.split("-"); PDRAFT.due = dayNum(new Date(+p[0], +p[1] - 1, +p[2], 12));
    $$("#sheet [data-pd]").forEach(function (b) { b.setAttribute("aria-pressed", "false"); }); predValid();
  });
}
function predAdd(txt, p, due, dm) {
  if (!ST.preds) ST.preds = [];
  var o = { id: Date.now().toString(36) + rnd(10, 99), txt: String(txt).trim().slice(0, 200), p: p, due: due, t: Date.now(), res: null, dm: dm || "other" };
  ST.preds.push(o); award(10); touchDay(); save();
  return o;
}
function predValid() { var b = $("#sheet [data-psave]"); if (b) b.disabled = !($("#pTxt").value.trim() && PDRAFT.p != null && PDRAFT.due != null && PDRAFT.due >= dayNum()); }
function predIdeas() {
  var all = DOM_IDEAS[PDRAFT.dm] || [], ideas = sample(all, Math.min(3, all.length));
  $("#sheet [data-ideas]").innerHTML = PDRAFT.dm === "other" ? "" : '<div class="ideas"><span>רעיונות:</span>' + ideas.map(function (x) { return '<button type="button" class="idea" data-idea="' + esc(x) + '">' + esc(x) + "</button>"; }).join("") +
    (all.length > 3 ? '<button type="button" class="link inl" data-imore>רעיונות אחרים</button>' : "") + "</div>";
}
function predSheetClick(t) {
  var pdm = t.closest("[data-pdm]");
  if (pdm) {
    PDRAFT.dm = pdm.dataset.pdm; $$("#sheet [data-pdm]").forEach(function (b) { b.setAttribute("aria-pressed", b === pdm ? "true" : "false"); }); haptic("tap");
    predIdeas();
    return true;
  }
  if (t.closest("[data-imore]")) { predIdeas(); haptic("tap"); return true; }
  var idea = t.closest("[data-idea]"); if (idea) { var ta = $("#pTxt"); ta.value = idea.dataset.idea; ta.focus(); predValid(); return true; }
  var pp = t.closest("[data-pp]");
  if (pp) { PDRAFT.p = +pp.dataset.pp / 100; $$("#sheet [data-pp]").forEach(function (b) { b.classList.toggle("on", b === pp); }); haptic("tap"); predValid(); return true; }
  var pd = t.closest("[data-pd]");
  if (pd) { PDRAFT.due = dayNum() + (+pd.dataset.pd); $$("#sheet [data-pd]").forEach(function (b) { b.setAttribute("aria-pressed", b === pd ? "true" : "false"); }); $("#pDate").value = ""; haptic("tap"); predValid(); return true; }
  if (t.closest("[data-psave]")) {
    var txt = $("#pTxt").value.trim(); if (!txt || PDRAFT.p == null || PDRAFT.due == null) return true;
    predAdd(txt, PDRAFT.p, PDRAFT.due, PDRAFT.dm); AFTER = renderPage; closeSheet(); return true;
  }
  var dc = t.closest("[data-pdelc]");
  if (dc) { ST.preds = ST.preds.filter(function (p) { return p.id !== dc.dataset.pdelc; }); save(); AFTER = renderPage; closeSheet(); return true; }
  return false;
}
function pageClick(e) {
  if (e.target.closest("[data-wnback]")) { history.back(); return; }
  var pe = e.target.closest("[data-pe]"); if (pe) { peopleClick(pe); return; }
  var ls = e.target.closest("[data-ls]"); if (ls) { listsClick(ls); return; }
  var nc = e.target.closest("[data-nc]"); if (nc) { numChunkClick(nc); return; }
  var nm = e.target.closest("[data-nm]"); if (nm) { numsClick(nm); return; }
  var tp = e.target.closest("[data-tp]"); if (tp) { planClick(tp); return; }
  var a = e.target.closest("[data-pa]"); if (!a) { var go = e.target.closest("[data-a]"); if (go && ACT[go.dataset.a]) ACT[go.dataset.a](go.dataset.v, go); return; }
  var k = a.dataset.pa, id = a.dataset.id, p = (ST.preds || []).filter(function (x) { return x.id === id; })[0];
  if (k === "new") { openPredSheet(); return; }
  if (k === "del" && p) { openSheet('<h3>למחוק את התחזית?</h3><p>״' + esc(p.txt) + '״</p><div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-pdelc="' + p.id + '">למחוק</button></div>'); return; }
  if ((k === "yes" || k === "no") && p && p.res == null) {
    var res = k === "yes" ? 1 : 0, fav = p.p >= .5, q = fav ? p.p : 1 - p.p, ok = fav ? res : 1 - res;
    p.res = res; p.rt = Date.now();
    p.cp = logAns({ k: "p", s: "own", p: +q.toFixed(2), ok: ok, dm: p.dm || "other" });
    award(15); save(); haptic(ok ? "good" : "bad");
    renderPage(); setTimeout(checkAch, 300);
  }
}

/* ---------- one prediction from your own week, at the end of the daily session (December 2026) ----------
   Once or twice a week, short and optional: offered at most every 4 days, and not when a prediction was written in the
   last 3 days. It goes into the journal like any other, and the daily summary shows it in place of the bridge to life.
   ST.lifep = { last: the day it was last offered, n: times offered, made: predictions written from it }. */
var WEEK_IDEAS = [["work", "אסיים את המשימה הכי חשובה שלי עד יום חמישי"], ["work", "הפגישה הקרובה תסתיים בזמן"], ["home", "נאכל ארוחת ערב משפחתית לפחות שלוש פעמים השבוע"],
  ["home", "המשלוח שהזמנתי יגיע עד סוף השבוע"], ["health", "אלך לישון לפני 23:00 לפחות ארבעה לילות השבוע"], ["health", "אצא להליכה של חצי שעה לפחות שלוש פעמים השבוע"],
  ["money", "אעמוד בתקציב הקניות השבוע"], ["study", "אסיים את הפרק הבא בקורס עד שבת"], ["fun", "אסיים את הספר שעל השידה עד סוף השבוע"], ["world", "יירד גשם באזור שלי השבוע"]];
var LP_DAYS = 4, LP_QUIET = 3;
function lifeP() { if (!ST.lifep || typeof ST.lifep !== "object") ST.lifep = { last: -99, n: 0, made: 0 }; return ST.lifep; }
function lifePredDue() {
  var L = lifeP(), t = dayNum(), recent = (ST.preds || []).some(function (p) { return p.t && Date.now() - p.t < LP_QUIET * 86400000; });
  return t - (typeof L.last === "number" ? L.last : -99) >= LP_DAYS && !recent;
}
function lifePredIdeas() { return sample(WEEK_IDEAS, 3).map(function (x) { return '<button type="button" class="idea" data-lpi="' + esc(x[1]) + '" data-dm="' + x[0] + '">' + esc(x[1]) + "</button>"; }).join(""); }
function lifePredHTML() {
  return '<div class="insight bridge lifepred" data-lp><b class="bl">' + ic("journal") + "תחזית אחת מהחיים שלכם השבוע</b>" +
    '<p style="margin:0 0 10px">משהו שתדעו עליו בוודאות תוך שבוע, ואחוז. לא חובה: התחזית נכנסת ליומן התחזיות, וכשמגיע הזמן מכריעים.</p>' +
    '<label class="sr" for="lpTxt">התחזית</label><textarea id="lpTxt" class="ftext" rows="2" maxlength="200" placeholder="למשל: אסיים את המשימה עד יום חמישי"></textarea>' +
    '<div class="ideas" data-lpideas><span>רעיונות:</span>' + lifePredIdeas() + "</div>" +
    '<h4 class="fh">מה הסיכוי שזה יקרה?</h4><div class="pgrid">' + [10, 20, 30, 40, 50, 60, 70, 80, 90, 95].map(function (v) { return '<button type="button" data-lpp="' + v + '"><b class="ltr">' + v + "%</b></button>"; }).join("") + "</div>" +
    '<h4 class="fh">מתי תדעו?</h4><div class="chips">' + [[3, "בעוד 3 ימים"], [5, "בעוד 5 ימים"], [7, "בעוד שבוע"]].map(function (d) { return '<button class="chip" type="button" data-lpw="' + d[0] + '" aria-pressed="' + (d[0] === 7 ? "true" : "false") + '">' + d[1] + "</button>"; }).join("") + "</div>" +
    '<div class="btn-row"><button class="btn soft" type="button" data-lpskip>לא הפעם</button><button class="btn" type="button" data-lpsave disabled>לשמור ביומן</button></div></div>';
}
function lifePredBind(box) {
  var D = { p: null, w: 7, dm: "other", idea: "" }, ta = box.querySelector("#lpTxt"), sv = box.querySelector("[data-lpsave]");
  function valid() { sv.disabled = !(ta.value.trim() && D.p != null); }
  ta.addEventListener("input", function () { if (ta.value.trim() !== D.idea) D.dm = "other"; valid(); });
  box.addEventListener("click", function (e) {
    var t = e.target, x;
    if ((x = t.closest("[data-lpi]"))) { ta.value = x.dataset.lpi; D.idea = x.dataset.lpi; D.dm = x.dataset.dm || "other"; haptic("tap"); valid(); return; }
    if ((x = t.closest("[data-lpp]"))) { D.p = +x.dataset.lpp / 100; box.querySelectorAll("[data-lpp]").forEach(function (b) { b.classList.toggle("on", b === x); }); haptic("tap"); valid(); return; }
    if ((x = t.closest("[data-lpw]"))) { D.w = +x.dataset.lpw; box.querySelectorAll("[data-lpw]").forEach(function (b) { b.setAttribute("aria-pressed", b === x ? "true" : "false"); }); haptic("tap"); return; }
    if (t.closest("[data-lpskip]")) { box.innerHTML = '<b class="bl">' + ic("journal") + "תחזית מהחיים</b>בסדר. אפשר תמיד לכתוב תחזית ב״יומן התחזיות שלי״, בלשונית כיול."; return; }
    if (t.closest("[data-lpsave]")) {
      if (sv.disabled) return;
      var o = predAdd(ta.value, D.p, dayNum() + D.w, D.dm), L = lifeP(); L.made = (L.made || 0) + 1; save(); haptic("good");
      box.innerHTML = '<b class="bl">' + ic("check") + "נשמר ביומן התחזיות</b>״" + esc(o.txt) + "״, <bdi>" + Math.round(o.p * 100) + "%</bdi>. ב" + fmtDay(o.due) + ' תתבקשו להכריע.<br><button class="link" type="button" data-lpj>' + ic("journal") + " ליומן התחזיות</button>";
      return;
    }
    if (t.closest("[data-lpj]")) { AFTER = function () { openPage("journal"); }; closeLayer(); }
  });
}

/* ---------- single-value slider (0-100%) ---------- */
function makeSlider(host, init) {
  var v = init == null ? 50 : init, locked = false, act = false;
  host.innerHTML = '<div class="sld"><div class="sv"><b class="ltr" data-v></b></div><div class="track one"><div class="rail"></div><div class="ticks">' +
    [0, 10, 20, 30, 40, 50, 60, 70, 80, 90, 100].map(function (x) { return '<i class="' + (x % 50 ? "" : "mj") + '" style="left:' + x + '%"></i>'; }).join("") +
    '</div><div class="fill"></div><div class="h" data-h role="slider" tabindex="0" aria-label="ההערכה שלכם באחוזים"></div><span class="ax" style="left:0%">0%</span><span class="ax" style="left:50%">50%</span><span class="ax" style="left:100%">100%</span></div>' +
    '<div class="snud">' + [-10, -1, 1, 10].map(function (d) { return '<button type="button" data-d="' + d + '">' + (d > 0 ? "+" : "−") + Math.abs(d) + "</button>"; }).join("") + "</div></div>";
  var track = host.querySelector(".track"), h = host.querySelector("[data-h]"), fill = host.querySelector(".fill");
  function paint() { h.style.left = v + "%"; fill.style.width = v + "%"; host.querySelector("[data-v]").textContent = v + "%"; h.setAttribute("aria-valuenow", v); }
  function setV(x) { v = clamp(Math.round(x), 0, 100); paint(); }
  function fx(e) { var r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1) * 100; }
  track.addEventListener("pointerdown", function (e) { if (locked) return; e.preventDefault(); act = true; h.classList.add("act"); setV(fx(e)); try { track.setPointerCapture(e.pointerId); } catch (x) { } });
  track.addEventListener("pointermove", function (e) { if (act && !locked) setV(fx(e)); });
  ["pointerup", "pointercancel"].forEach(function (n) { track.addEventListener(n, function () { act = false; h.classList.remove("act"); }); });
  host.querySelectorAll("[data-d]").forEach(function (b) { b.addEventListener("click", function () { if (!locked) { setV(v + (+b.dataset.d)); haptic("tap"); } }); });
  h.addEventListener("keydown", function (e) { if (locked) return; var d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); setV(v + d); } });
  paint();
  return {
    get: function () { return v; },
    lock: function () { locked = true; host.querySelectorAll("[data-d]").forEach(function (b) { b.disabled = true; b.style.opacity = .35; }); },
    mark: function (x) { var m = document.createElement("i"); m.className = "ans hit"; m.style.left = x + "%"; track.appendChild(m); }
  };
}

/* ---------- Bayes drill ---------- */
function bayesCase() {
  var T = BAYES[pickFrom("by", BAYES.length, 1)[0]], p = rnd(T.base[0], T.base[1]), s = rnd(T.sens[0], T.sens[1]), f = T.fpFromSens ? 100 - s : rnd(T.fp[0], T.fp[1]);
  var post = p * s / (p * s + (100 - p) * f) * 100, N = p < 5 ? 10000 : 1000;
  var a1 = Math.round(N * p / 100), a2 = Math.round(a1 * s / 100), b1 = N - a1, b2 = Math.round(b1 * f / 100);
  function fill(str) { return str.replace(/\{p\}/g, p).replace(/\{s\}/g, s).replace(/\{f\}/g, f).replace(/\{N\}/g, group(N)).replace(/\{a1\}/g, group(a1)).replace(/\{a2\}/g, group(a2)).replace(/\{b1\}/g, group(b1)).replace(/\{b2\}/g, group(b2)).replace(/\{tot\}/g, group(a2 + b2)); }
  return { T: T, p: p, s: s, f: f, post: post, N: N, x: fill(T.x), q: T.q, e: fill(T.e) };
}
STEPS.bayes = function (st, el, done) {
  var c = bayesCase();
  el.innerHTML = kicker("bayes", "עדכון אמונה, " + esc(c.T.t)) + '<p class="qtext sm">' + esc(c.x) + '</p><p class="inst" style="font-weight:600;color:var(--text)">' + esc(c.q) + '</p><div data-s></div>' +
    '<button class="link hint-btn" type="button" data-hint>' + ic("think") + ' רמז</button><div data-hb></div><div data-f><div class="btn-row"><button class="btn wide" type="button" data-ok>זו ההערכה שלי</button></div></div>';
  var S = makeSlider(el.querySelector("[data-s]"), 50);
  el.querySelector("[data-hint]").addEventListener("click", function (e) { e.currentTarget.remove(); el.querySelector("[data-hb]").innerHTML = '<div class="hintbox">דמיינו ' + group(c.N) + " מקרים. כמה מהם מתאימים להשערה, וכמה מהם יראו את הראיה? ואז: כמה מהאחרים יראו אותה גם כן?</div>"; });
  el.querySelector("[data-ok]").addEventListener("click", function () {
    var g = S.get(), err = Math.abs(g - c.post), ans = Math.round(c.post); S.lock(); S.mark(c.post);
    logAns({ k: "b", err: +err.toFixed(1) });
    var rec = ST.think.bayes || (ST.think.bayes = { n: 0, ok: 0 }); rec.n++; if (err <= 5) rec.ok++; save();
    var good = err <= 5, near = err <= 12;
    haptic(near ? "good" : "bad");
    var hb = el.querySelector("[data-hint]"); if (hb) hb.remove();
    var neglect = Math.abs(g - c.s) < Math.abs(g - c.post) && Math.abs(c.s - c.post) > 15;
    el.querySelector("[data-f]").innerHTML = fbHTML(near, good ? "מדויק" : near ? "קרוב" : "רחוק מהתשובה", "התשובה: <b><bdi>" + ans + "%</bdi></b>. ההערכה שלכם: <bdi>" + g + "%</bdi>, הפרש של <bdi>" + Math.round(err) + "</bdi> נקודות.", esc(c.e) + " כלומר בערך " + ans + "%.",
      neglect ? '<div class="s">ההערכה שלכם קרובה ל-' + c.s + "%, כלומר לאחוז הזיהוי של הראיה עצמה. זו ההתעלמות הקלאסית משיעור הבסיס: שוכחים כמה ההשערה נדירה או נפוצה מלכתחילה.</div>" : "") + contBtn();
    bindNext(el, function () { done({ k: "t", ok: good, s: "bayes" }); });
  });
};

/* ---------- duel (two players, one phone) ---------- */
function rulerScale(o) {
  var isLog = o.scale === "log", lmin = isLog ? Math.log(o.min) : 0, lmax = isLog ? Math.log(o.max) : 0, step = o.step || (o.scale === "y" ? 1 : isLog ? 0 : niceStep((o.max - o.min) / 300));
  return {
    toF: function (v) { return clamp(isLog ? (Math.log(v) - lmin) / (lmax - lmin) : (v - o.min) / (o.max - o.min), 0, 1); },
    toV: function (f) { return isLog ? Math.exp(lmin + f * (lmax - lmin)) : o.min + f * (o.max - o.min); },
    fmt: function (v) { return fmtVal(v, o.scale, step); }
  };
}
function startDuel() {
  var idx = pickBank("r", 5), steps = [{ type: "duelSetup" }];
  idx.forEach(function (i, k) { steps.push({ type: "duelRound", i: i, k: k }); });
  startRun({ title: "דו־קרב כיול", steps: steps, kind: "duel" });
}
STEPS.duelSetup = function (st, el, done) {
  var nm = ST.set.duel || ["שחקן 1", "שחקן 2"];
  el.innerHTML = kicker("duel", "דו־קרב כיול") + '<p class="qtext sm">שני שחקנים, טלפון אחד, חמש שאלות טווח.</p><p class="inst">כל שחקן נותן טווח של 90% בלי לראות את הטווח של השני. טווח צר שפוגע מרוויח הרבה נקודות. טווח רחב מדי מרוויח מעט, והחטאה מורידה נקודות לפי המרחק. מי שמכויל יותר, מנצח.</p>' +
    '<div class="loci-edit"><label><span style="width:70px">שחקן א׳</span><input type="text" maxlength="16" data-n="0" value="' + esc(nm[0]) + '"></label><label><span style="width:70px">שחקן ב׳</span><input type="text" maxlength="16" data-n="1" value="' + esc(nm[1]) + '"></label></div>' + contBtn("להתחיל");
  bindNext(el, function () {
    var n = $$("#stepIn [data-n]").map(function (x, i) { return x.value.trim() || (i ? "שחקן 2" : "שחקן 1"); });
    if (n[0] === n[1]) n[1] += " (2)";
    ST.set.duel = n; save();
    RUN.ctx.duel = { names: n, sc: [0, 0], rounds: [] };
    done();
  });
};
STEPS.duelRound = function (st, el, done) {
  var D = RUN.ctx.duel, it = RANGE[st.i], order = st.k % 2 ? [1, 0] : [0, 1], picks = [], phase = 0;
  var dom = honestWindow(it[4], it[5], it[2], it[6], it[3]), o = { min: dom[0], max: dom[1], scale: it[6], unit: it[3] }, sc = rulerScale(o), acc = accOf(st.i);
  function turn() {
    var who = order[phase];
    el.innerHTML = kicker("duel", "סיבוב " + (st.k + 1) + " מתוך 5") + '<div class="turn p' + who + '">התור של <b>' + esc(D.names[who]) + "</b></div>" +
      '<p class="qtext sm">' + esc(it[1]) + '</p><div data-r></div><div class="btn-row"><button class="btn wide" type="button" data-lock disabled>נעלתי את הטווח</button></div>';
    var lk = el.querySelector("[data-lock]");
    var R = makeRange(el.querySelector("[data-r]"), { base: { min: it[4], max: it[5], scale: it[6] }, win: dom, unit: it[3], tails: tailTxt(.9), onChange: function (both) { lk.disabled = !both; } });
    lk.addEventListener("click", function () {
      if (!R.commit() || !R.get()) return;
      var lh = R.get(); picks[who] = { lo: lh[0], hi: lh[1], w: R.width(), d: acc ? R.distRange(acc[0], acc[1]) : R.dist(it[2]), ok: rangeHit(it, st.i, lh) }; haptic("tap");
      phase++;
      if (phase === 1) {
        var nx = order[1];
        el.innerHTML = kicker("duel", "סיבוב " + (st.k + 1) + " מתוך 5") + '<div class="pass">' + ic("duel") + "<p>העבירו את הטלפון ל<b>" + esc(D.names[nx]) + "</b>.<br>בלי להציץ בטווח הקודם.</p></div>" + contBtn("אני " + esc(D.names[nx]) + ", להציג את השאלה");
        bindNext(el, turn);
      } else reveal();
    });
  }
  function reveal() {
    var pts = [0, 1].map(function (i) { return calPts({ k: "r", ok: picks[i].ok ? 1 : 0, w: picks[i].w, d: picks[i].d }); });
    o = { min: 0, max: 0, scale: it[6], unit: it[3] };
    var fw = rwFit(dom, [picks[0].lo, picks[0].hi, picks[1].lo, picks[1].hi, it[2]].concat(acc || []), rwLim({ min: it[4], max: it[5], scale: it[6] }, it[3]));
    o.min = fw[0]; o.max = fw[1]; sc = rulerScale(o);
    D.sc[0] += pts[0]; D.sc[1] += pts[1]; D.rounds.push(pts);
    var a = sc.toF(it[2]) * 100, bands = [0, 1].map(function (i) { var l = sc.toF(picks[i].lo) * 100, r = sc.toF(picks[i].hi) * 100; return '<div class="band p' + i + '" style="left:' + l + "%;width:" + Math.max(.6, r - l) + '%"></div>'; }).join("");
    var ticks = ""; for (var i = 0; i <= 20; i++) ticks += '<i class="' + (i % 5 ? "" : "mj") + '" style="left:' + (i * 5) + '%"></i>';
    var win = pts[0] === pts[1] ? null : pts[0] > pts[1] ? 0 : 1;
    el.innerHTML = kicker("duel", "סיבוב " + (st.k + 1) + " מתוך 5") + '<p class="qtext sm">' + esc(it[1]) + '</p><div class="ruler"><div class="track duelt"><div class="rail"></div><div class="ticks">' + ticks + "</div>" + bands +
      '<i class="ans ' + (picks[0].ok || picks[1].ok ? "hit" : "miss") + '" style="left:' + a + '%"></i><span class="ax" style="left:0%">' + sc.fmt(o.min) + '</span><span class="ax" style="left:100%">' + sc.fmt(o.max) + "</span></div></div>" +
      '<div class="ans" style="text-align:center;margin:4px 0 12px">התשובה: <b>' + ansTxt(it, st.i) + "</b></div>" +
      [0, 1].map(function (i) { return '<div class="dres p' + i + '"><span class="sw"></span><span class="nm">' + esc(D.names[i]) + '</span><span class="rg">בין <bdi>' + sc.fmt(picks[i].lo) + "</bdi> ל-<bdi>" + sc.fmt(picks[i].hi) + "</bdi>" + (picks[i].ok ? "" : ", החטיא") + "</span>" + ptsChip(pts[i]) + "</div>"; }).join("") +
      '<div class="insight">' + (win == null ? "תיקו בסיבוב הזה." : "<b>" + esc(D.names[win]) + "</b> לוקח את הסיבוב.") + " " + esc(it[7]) + '</div><div class="dsc"><span>' + esc(D.names[0]) + ": <b><bdi dir='ltr'>" + signed(D.sc[0]) + "</bdi></b></span><span>" + esc(D.names[1]) + ": <b><bdi dir='ltr'>" + signed(D.sc[1]) + "</bdi></b></span></div>" +
      contBtn(st.k < 4 ? "לסיבוב הבא" : "לתוצאות");
    haptic("good");
    bindNext(el, function () { done(); });
  }
  turn();
};
function finishDuel(el) {
  var D = RUN.ctx.duel || { names: ["", ""], sc: [0, 0], rounds: [] }, w = D.sc[0] === D.sc[1] ? null : D.sc[0] > D.sc[1] ? 0 : 1;
  ST.duels = (ST.duels || 0) + 1; award(20); touchDay(); save();
  el.innerHTML = '<div class="sum-hero">' + ic("trophy") + "<h2>" + (w == null ? "תיקו!" : esc(D.names[w]) + " ניצח בדו־קרב") + "</h2><p>סכום נקודות הכיול בחמשת הסיבובים</p></div>" +
    '<div class="lines">' + D.rounds.map(function (r, i) { return "<div><span>סיבוב " + (i + 1) + "</span><b><bdi dir='ltr'>" + signed(r[0]) + "</bdi> מול <bdi dir='ltr'>" + signed(r[1]) + "</bdi></b></div>"; }).join("") +
    "<div><span>סך הכול</span><b>" + esc(D.names[0]) + " <bdi dir='ltr'>" + signed(D.sc[0]) + "</bdi>, " + esc(D.names[1]) + " <bdi dir='ltr'>" + signed(D.sc[1]) + "</bdi></b></div></div>" +
    '<div class="insight">בדו־קרב מנצח מי שהטווחים שלו משקפים בדיוק את מה שהוא יודע: צרים כשהוא בטוח, רחבים כשהוא לא. זה אותו ניקוד שמופיע בתרגול הרגיל.</div>' +
    '<div class="btn-row"><button class="btn soft" type="button" data-again>עוד דו־קרב</button><button class="btn" type="button" data-end>סיום</button></div>';
  el.querySelector("[data-end]").addEventListener("click", function () { closeLayer(); });
  el.querySelector("[data-again]").addEventListener("click", function () {
    var names = D.names, idx = pickBank("r", 5), s = []; RUN = null;
    idx.forEach(function (i, k) { s.push({ type: "duelRound", i: i, k: k }); });
    startRunInPlace({ title: "דו־קרב כיול", steps: s, kind: "duel", ctx: { duel: { names: names, sc: [0, 0], rounds: [] } } });
  });
  setTimeout(checkAch, 400);
}

/* ---------- quick session ---------- */
function buildQuick() {
  var r = pickBank("r", 1), b = pickBank("b", 1);
  return { title: "אימון מהיר", kind: "quick", steps: [{ type: "rng", i: r[0] }, { type: "bin", i: b[0] }, { type: pick(["dots", "lines", "angle"]) }, nThink("trap", 1)[0]], again: buildQuick };
}


/* ---------- time estimates for real tasks (80% ranges, scored like any range) ---------- */
var PLAN_MIN = 2, PLAN_MAX = 2880, PDR = null, PLAN_R = null;
function fmtMin(m) {
  m = Math.round(m); if (m < 60) return m + " דק׳";
  var h = Math.floor(m / 60), r = m % 60; if (h >= 24 && r === 0 && h % 24 === 0) return (h / 24 === 1 ? "יממה" : h / 24 + " יממות");
  return h + (r ? ":" + (r < 10 ? "0" : "") + r : "") + " " + (h === 1 && !r ? "שעה" : "שעות");
}
function planHTML() {
  var all = ST.plans || [], open = all.filter(function (p) { return p.act == null; }), done = all.filter(function (p) { return p.act != null; }).sort(function (a, b) { return b.rt - a.rt; });
  var h = '<p class="page-p">רוב האנשים מעריכים משימות כקצרות ממה שהן באמת. לפני שמתחילים משימה אמיתית, תנו טווח שבו אתם בטוחים ב-80% שהיא תסתיים. בסוף, רושמים כמה זמן זה לקח בפועל. כך מתרגלים כיול בדיוק במקום שבו הוא חשוב.</p>' +
    '<button class="btn wide" type="button" data-tp="new">' + ic("time") + "הערכה חדשה</button>";
  if (done.length >= 1) {
    var hit = mean(done.map(function (p) { return p.act >= p.lo && p.act <= p.hi ? 1 : 0; }));
    var ratio = Math.exp(mean(done.map(function (p) { return Math.log(p.act / Math.sqrt(p.lo * p.hi)); })));
    h += '<div class="kv" style="margin-top:14px"><div><b>' + pct(hit) + "</b><span>המשימות שהסתיימו בתוך הטווח (" + done.length + "). היעד: 80%</span></div><div><b><bdi>×" + trimz(ratio.toFixed(2)) + "</bdi></b><span>הזמן בפועל, ביחס לאמצע הטווח שנתתם</span></div></div>";
    if (done.length >= 4) h += '<p class="note">' + (ratio > 1.25 ? "המשימות לוקחות לכם בעקביות יותר זמן ממה שאתם מעריכים. זה ״כשל התכנון״: חושבים על התרחיש שבו הכול הולך חלק. נסו לחשוב על הפעם האחרונה שעשיתם משהו דומה, וכמה זמן זה לקח בפועל." : ratio < .8 ? "המשימות מסתיימות לכם מהר יותר מהערכתכם. אפשר להעז ולתת טווחים נמוכים יותר." : "אמצע הטווח שלכם קרוב לזמן האמיתי.") + (hit < .65 ? " והטווחים צרים מדי: הרחיבו אותם, בעיקר כלפי מעלה." : hit > .95 && done.length >= 8 ? " והטווחים רחבים מדי: אפשר לצמצם." : "") + "</p>";
  }
  if (open.length) h += '<h2 class="sec">בתהליך</h2>' + open.map(function (p) {
    return '<div class="pred"><p>' + esc(p.txt) + '</p><div class="pm"><span class="pp">בין <bdi>' + fmtMin(p.lo) + "</bdi> ל-<bdi>" + fmtMin(p.hi) + "</bdi></span><span>התחלתם ב" + fmtDay(dayNum(new Date(p.t))) + '</span></div><div class="pa"><button class="btn soft" type="button" data-tp="fin" data-id="' + p.id + '">' + ic("check") + 'סיימתי</button><button class="icon-btn" type="button" data-tp="del" data-id="' + p.id + '" aria-label="מחיקת ההערכה">' + ic("trash") + "</button></div></div>";
  }).join("");
  if (done.length) h += '<h2 class="sec">הסתיימו</h2>' + done.slice(0, 30).map(function (p) {
    var ok = p.act >= p.lo && p.act <= p.hi;
    return '<div class="pred"><p>' + esc(p.txt) + '</p><div class="pm"><span class="pp">הערכה: <bdi>' + fmtMin(p.lo) + "</bdi> עד <bdi>" + fmtMin(p.hi) + '</bdi></span><span>בפועל: <bdi>' + fmtMin(p.act) + '</bdi></span></div><div class="pr ' + (ok ? "y" : "n") + '">' + ic(ok ? "check" : "x") + (ok ? "בתוך הטווח" : p.act > p.hi ? "לקח יותר זמן" : "לקח פחות זמן") + (p.cp != null ? ptsChip(p.cp) : "") + "</div></div>";
  }).join("");
  if (!all.length) h += '<div class="ls-tip" style="margin-top:16px"><div class="lab">' + ic("think") + "רעיונות</div>לבדוק עבודות של כיתה. לכתוב מייל ארוך. לנקות את המטבח. לסיים פרק בקורס. לבנות מצגת. כל משימה שאתם עומדים להתחיל עכשיו מתאימה.</div>";
  return h;
}
function openPlanSheet() {
  PDR = {};
  openSheet('<h3>הערכה חדשה</h3><label class="flabel" for="tTxt">מה המשימה?</label><input id="tTxt" class="ftext" type="text" maxlength="120" placeholder="למשל: לבדוק 30 מבחנים">' +
    '<h4 class="fh">כמה זמן זה ייקח? טווח של 80%</h4><p class="cap" style="margin:0 0 6px">גבול תחתון ועליון, כך שתהיו בטוחים ב-80% שהמשימה תסתיים ביניהם. הסקאלה לוגריתמית: מ-2 דקות ועד יומיים.</p><div data-tr></div>' +
    '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn" type="button" data-tp="save">מתחילים</button></div>');
  PLAN_R = makeRange($("#sheet [data-tr]"), { base: { min: PLAN_MIN, max: PLAN_MAX, scale: "log" }, win: [PLAN_MIN, PLAN_MAX], unit: "דקות", fixed: true, tails: tailTxt(.8) });
}
function openPlanFin(p) {
  openSheet('<h3>כמה זמן זה לקח בפועל?</h3><p>״' + esc(p.txt) + '״. ההערכה: בין <bdi>' + fmtMin(p.lo) + "</bdi> ל-<bdi>" + fmtMin(p.hi) + '</bdi>.</p><div class="tin"><label><span>שעות</span><input id="tH" class="ftext" type="number" inputmode="numeric" min="0" max="48" value="0"></label><label><span>דקות</span><input id="tM" class="ftext" type="number" inputmode="numeric" min="0" max="59" value="' + Math.min(59, Math.round(Math.sqrt(p.lo * p.hi))) + '"></label></div>' +
    '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn" type="button" data-tp="done" data-id="' + p.id + '">שמירה</button></div>');
}
function planClick(t) {
  var k = t.dataset.tp, id = t.dataset.id, p = (ST.plans || []).filter(function (x) { return x.id === id; })[0];
  if (k === "new") { openPlanSheet(); return true; }
  if (k === "save") {
    var txt = $("#tTxt").value.trim(); if (!txt) { $("#tTxt").focus(); return true; }
    if (!PLAN_R.commit() || !PLAN_R.get()) { $("#sheet .ruler").scrollIntoView({ block: "nearest" }); return true; }
    var lh = PLAN_R.get(); ST.plans.push({ id: Date.now().toString(36) + rnd(10, 99), txt: txt, lo: Math.round(lh[0]), hi: Math.round(lh[1]), t: Date.now(), act: null });
    award(5); touchDay(); save(); AFTER = renderPage; closeSheet(); return true;
  }
  if (k === "fin" && p) { openPlanFin(p); return true; }
  if (k === "del" && p) { openSheet('<h3>למחוק את ההערכה?</h3><p>״' + esc(p.txt) + '״</p><div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-tp="delc" data-id="' + p.id + '">למחוק</button></div>'); return true; }
  if (k === "delc") { ST.plans = ST.plans.filter(function (x) { return x.id !== id; }); save(); AFTER = renderPage; closeSheet(); return true; }
  if (k === "done" && p) {
    var m = (+$("#tH").value || 0) * 60 + (+$("#tM").value || 0); if (!(m > 0)) { $("#tM").focus(); return true; }
    m = clamp(m, 1, 6000);
    var span = Math.log(PLAN_MAX / PLAN_MIN), lo = Math.log(p.lo), hi = Math.log(p.hi), a = Math.log(clamp(m, PLAN_MIN, PLAN_MAX)), ok = m >= p.lo && m <= p.hi;
    var d = +(Math.max(0, lo - a, a - hi) / span).toFixed(4), w = +((hi - lo) / span).toFixed(3);
    p.act = m; p.rt = Date.now();
    p.cp = logAns({ k: "r", s: "plan", c: .8, ok: ok ? 1 : 0, w: w, d: d });
    award(10); save(); haptic(ok ? "good" : "bad"); AFTER = function () { renderPage(); setTimeout(checkAch, 300); }; closeSheet(); return true;
  }
  return false;
}

/* ---------- reporting a mistake in a bank question ---------- */
var REPO_ISSUES = "https://github.com/danshef-hash/Mind-guage/issues/new";
var REP_WHY = [["wrong", "התשובה שגויה"], ["old", "הנתון מיושן"], ["unclear", "השאלה לא ברורה"], ["other", "משהו אחר"]], RDRAFT = null;
function repSrcLine(b, i) { var t = srcOf(b, i); return t ? "\n  מקור לבדיקה: " + srcURL(t) : ""; }
function repItemText(b, i) { var it = b === "r" ? RANGE[i] : BIN[i]; if (!it) return ""; return b === "r" ? it[1] + " (התשובה במאגר: " + fmtAns(it[2], it[6]) + (it[3] ? " " + it[3] : "") + ")" : it[1] + " (במאגר: " + (it[2] ? "נכון" : "לא נכון") + ")"; }
function openReport(key) {
  var a = key.split(":"); RDRAFT = { b: a[0], i: +a[1], why: null };
  openSheet('<h3>דיווח על טעות</h3><p class="cap" style="margin-top:0">״' + esc(repItemText(RDRAFT.b, RDRAFT.i)) + '״</p>' + srcLink(RDRAFT.b, RDRAFT.i) + '<h4 class="fh">מה הבעיה?</h4><div class="chips">' + REP_WHY.map(function (w) { return '<button class="chip" type="button" data-rw="' + w[0] + '" aria-pressed="false">' + w[1] + "</button>"; }).join("") +
    '</div><label class="flabel" for="rTxt">פרטים, אם יש (למשל המקור הנכון)</label><textarea id="rTxt" class="ftext" rows="3" maxlength="400"></textarea>' +
    '<button class="toggle" type="button" role="switch" aria-checked="true" data-rhide><span><b style="display:block;font-weight:600">להוציא את השאלה מהתרגול</b><span style="color:var(--mute);font-size:14px">אפשר להחזיר אותה בהגדרות</span></span><span class="sw"></span></button>' +
    '<div class="btn-row"><button class="btn soft" type="button" data-rsave="0">שמירה במכשיר</button><button class="btn" type="button" data-rsave="1">שמירה ופתיחה ב-GitHub</button></div><p class="note">הדיווח נשמר במכשיר. ״פתיחה ב-GitHub״ פותחת דיווח ציבורי במאגר של האפליקציה, ודורשת חשבון GitHub.</p>');
}
function issueURL(list) {
  var body = list.map(function (r) { return "- [" + (r.b === "r" ? "טווח" : "נכון/לא") + " #" + r.i + "] " + repItemText(r.b, r.i) + "\n  בעיה: " + ((REP_WHY.filter(function (w) { return w[0] === r.why; })[0] || [0, "לא צוין"])[1]) + (r.txt ? "\n  פרטים: " + r.txt : "") + repSrcLine(r.b, r.i); }).join("\n");
  return REPO_ISSUES + "?title=" + encodeURIComponent("דיווח על טעות בשאלה" + (list.length > 1 ? "ות (" + list.length + ")" : "")) + "&body=" + encodeURIComponent(body + "\n\nגרסה: " + APP_VERSION);
}
function reportClick(t) {
  var rw = t.closest("[data-rw]");
  if (rw) { RDRAFT.why = rw.dataset.rw; $$("#sheet [data-rw]").forEach(function (b) { b.setAttribute("aria-pressed", b === rw ? "true" : "false"); }); return true; }
  var rh = t.closest("[data-rhide]"); if (rh) { rh.setAttribute("aria-checked", rh.getAttribute("aria-checked") === "true" ? "false" : "true"); return true; }
  var rs = t.closest("[data-rsave]");
  if (rs) {
    var r = { b: RDRAFT.b, i: RDRAFT.i, why: RDRAFT.why || "other", txt: $("#rTxt").value.trim(), t: Date.now(), sent: rs.dataset.rsave === "1" ? 1 : 0 };
    ST.reports.push(r);
    if ($("#sheet [data-rhide]").getAttribute("aria-checked") === "true" && !flagged(r.b, r.i)) ST.flags[r.b].push(r.i);
    save();
    if (r.sent) { try { window.open(issueURL([r]), "_blank", "noopener"); } catch (e) { } }
    AFTER = function () { queueToast("flag", "הדיווח נשמר", r.sent ? "תודה. הדיווח נפתח ב-GitHub." : "תודה. אפשר לשלוח את כל הדיווחים מההגדרות."); };
    closeSheet(); return true;
  }
  return false;
}
