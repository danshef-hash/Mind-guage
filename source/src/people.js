/* ============ remembering people ============
   Names and details of real people: someone met just now, or someone already known whose name or detail was forgotten
   or matters. The tool asks short questions that make a meaningful link (a name has no meaning of its own, so it needs
   one), then asks for each detail again in the spaced repetition, from a cue as in life ("the neighbour with the big dog:
   what is his name?"). The questions fade as the routine becomes the user's own: the measure that counts is how often
   the routine already happened during the conversation. Everything stays on the device.
   Data: ST.people.list = [{ id, n, ctx, cx, ft, ln, imp, via: "new" | "known", rt: { s, k } (new only), t, facts: [
   { id, k, lab, v, hk, t, lr, h: [[time, grade, days since the previous retrieval]] }] }]. Cards: "pp:<person>:<fact>". */
var PPL_CTX = [["work", "עבודה"], ["family", "משפחה"], ["friends", "חברים"], ["neigh", "שכנים"], ["school", "בית ספר וגן"], ["study", "לימודים"], ["other", "אחר"]];
var PPL_KIND = {
  name: { t: "השם", ph: "השם", hook: "את מי אתם מכירים עם אותו שם, או מה השם מזכיר לכם?" },
  partner: { t: "בן או בת זוג", ph: "השם של בן או בת הזוג", q: "איך קוראים לבן או לבת הזוג של {n}?", hook: "למי עוד יש שם כזה, או מה השם מזכיר לכם?" },
  kids: { t: "ילדים", ph: "שמות הילדים", q: "איך קוראים לילדים של {n}?", hook: "למי עוד יש שמות כאלה, או מה הם מזכירים לכם?" },
  job: { t: "עבודה", ph: "במה עובדים", q: "מה העבודה של {n}?", hook: "איך זה מתחבר למה שאתם כבר יודעים על {n}?" },
  city: { t: "מגורים", ph: "איפה גרים", q: "איפה {n} גר או גרה?", hook: "איך זה מתחבר למה שאתם כבר יודעים על {n}?" },
  bday: { t: "יום הולדת", ph: "התאריך", q: "מתי יום ההולדת של {n}?", hook: "לאיזה תאריך אחר הוא קרוב? חג, אירוע, יום הולדת של מישהו אחר" },
  other: { t: "פרט אחר", ph: "הפרט עצמו", q: "מה {lab} של {n}?", hook: "איך זה מתחבר למה שאתם כבר יודעים על {n}?" }
};
var PPL_KIND_ORDER = ["name", "partner", "kids", "job", "city", "bday", "other"];
var PPL = { mode: "list", pid: null, flash: "", err: "" }, PD = {};

function pplState() {
  if (!ST.people || typeof ST.people !== "object") ST.people = { list: [] };
  if (!Array.isArray(ST.people.list)) ST.people.list = [];
  return ST.people;
}
function pplId() { return Date.now().toString(36) + rnd(100, 999); }
function pplFind(id) { return pplState().list.filter(function (p) { return p.id === id; })[0] || null; }
function pplFact(pid, fid) { var p = pplFind(pid); return p ? (p.facts || []).filter(function (f) { return f.id === fid; })[0] || null : null; }
function pplCardId(p, f) { return "pp:" + p.id + ":" + f.id; }
function pplCtxName(k) { for (var i = 0; i < PPL_CTX.length; i++) if (PPL_CTX[i][0] === k) return PPL_CTX[i][1]; return ""; }
/* the cue that stands for the person when the name is what has to come back */
function pplCue(p) {
  var a = [];
  if (p.ctx || p.cx) a.push((p.ctx && p.ctx !== "other" ? "מ" + pplCtxName(p.ctx) : "") + (p.cx ? (p.ctx && p.ctx !== "other" ? ": " : "") + p.cx : ""));
  if (p.ft) a.push("פרט בולט: " + p.ft);
  if (p.ln) a.push("עוד דבר: " + p.ln);
  return a.join(". ");
}
function pplQuestion(p, f) {
  if (f.k === "name") return "איך קוראים לאדם הזה?";
  return (PPL_KIND[f.k] || PPL_KIND.other).q.replace("{n}", p.n).replace("{lab}", f.lab || "הפרט");
}

/* ---------- the numbers ---------- */
function pplReviews() { var o = []; pplState().list.forEach(function (p) { (p.facts || []).forEach(function (f) { (f.h || []).forEach(function (x) { o.push(x); }); }); }); return o; }
function pplRec7() { var R = pplReviews().filter(function (x) { return x[2] >= 7; }); return R.length >= 3 ? R.filter(function (x) { return x[1] === 2; }).length / R.length : null; }
function pplMoment() {
  var N = pplState().list.filter(function (p) { return p.via === "new" && p.rt; });
  return { n: N.length, k: N.filter(function (p) { return p.rt.s && p.rt.k; }).length };
}
/* the scaffold fades: 3 questions for the first people, 2 after that, and one once the routine works (10 people met,
   and 70% or more of the names and details come back after a week or longer) */
function pplLevel() {
  var nn = pplState().list.filter(function (p) { return p.via === "new"; }).length, r = pplRec7();
  return nn < 3 ? 0 : nn >= 10 && r != null && r >= .7 ? 2 : 1;
}

/* ---------- forms ---------- */
function pplDraft(mode, pid) { PD = { mode: mode, pid: pid || "", n: "", ctx: "", cx: "", ft: "", ln: "", q1: "", q2: "", hk: "", s: 0, kk: 0, imp: 0, k: mode === "new" ? "name" : "", lab: "", v: "" }; PPL.err = ""; }
function pplCollect() { $$("#pageBody [data-pf]").forEach(function (el) { PD[el.dataset.pf] = el.value; }); }
function pplInput(key, label, ph, multi) {
  var v = esc(PD[key] || "");
  return '<label class="flabel" for="pf_' + key + '">' + label + "</label>" + (multi
    ? '<textarea id="pf_' + key + '" class="ftext" data-pf="' + key + '" rows="2" maxlength="160" placeholder="' + esc(ph || "") + '">' + v + "</textarea>"
    : '<input id="pf_' + key + '" class="ftext" data-pf="' + key + '" maxlength="60" autocomplete="off" placeholder="' + esc(ph || "") + '" value="' + v + '">');
}
function pplChip(act, val, label, on) { return '<button class="chip" type="button" data-pe="' + act + '" data-v="' + esc(val) + '" aria-pressed="' + (on ? "true" : "false") + '">' + label + "</button>"; }
function pplCtxChips() { return '<div class="chips" style="margin:6px 0 4px">' + PPL_CTX.map(function (c) { return pplChip("ctx", c[0], c[1], PD.ctx === c[0]); }).join("") + "</div>"; }
function pplMomentChips() {
  return '<p class="flabel" style="margin-top:16px">בזמן השיחה:</p><div class="chips">' + pplChip("said", "1", (PD.s ? "✓ " : "") + "אמרתי את השם בקול", PD.s) + pplChip("kk", "1", (PD.kk ? "✓ " : "") + "יצרתי קשר כבר אז", PD.kk) + "</div>";
}
function pplNewHTML() {
  var lv = pplLevel(), alt = pplState().list.length % 2 === 0;
  var h = '<h2 class="sec" style="margin-top:4px">הכרתי מישהו עכשיו</h2><p class="page-p">' +
    (lv === 0 ? "כמה שאלות קצרות, כדי לחבר את השם למשהו בעל משמעות. אין תשובות נכונות: הקשר הכי טוב הוא זה שאתם ממציאים." : lv === 1 ? "שתי שאלות קצרות. ככל שתתרגלו, הכלי ישאל פחות, כי המטרה היא שתעשו את זה לבד בזמן השיחה." : "אתם כבר עושים את זה לבד. רק השם, איפה נפגשתם, והקשר שיצרתם.") + "</p>";
  h += pplInput("n", "השם", "למשל: נועה") + '<p class="flabel" style="margin-top:14px">איפה נפגשתם?</p>' + pplCtxChips() + pplInput("cx", "בכמה מילים, מה ההקשר (לא חובה)", "למשל: בחתונה של בן הדוד");
  if (lv === 2) h += pplInput("hk", "איזה קשר יצרתם כבר בשיחה?", "למשל: נועה כמו נועה קירל, וגם היא שרה", true) + pplInput("ft", "פרט בולט במראה או בקול (לא חובה)", "למשל: משקפיים אדומות");
  else {
    h += alt ? pplInput("q1", "את מי אתם מכירים עם אותו שם?", "חבר, בן משפחה, דמות מוכרת") : pplInput("q2", "מה השם מזכיר לכם? מילה, צליל או תמונה", "למשל: נועה, נוע, תנועה: היא רקדה כל הערב");
    h += pplInput("ft", "פרט אחד בולט במראה או בקול", "למשל: משקפיים אדומות, צחוק רם");
    if (lv === 0) h += pplInput("ln", "דבר אחד שלמדתם עליו או עליה", "למשל: מורה למתמטיקה ברחובות");
  }
  h += pplMomentChips() + '<div class="chips" style="margin-top:10px">' + pplChip("imp", "1", "★ חשוב לי לזכור", PD.imp) + "</div>";
  return h + pplSaveRow();
}
function pplKnownHTML() {
  var L = pplState().list, p = PD.pid ? pplFind(PD.pid) : null, K = PD.k ? PPL_KIND[PD.k] : null, nm = p ? p.n : (PD.n || "").trim() || "האדם הזה";
  var h = '<h2 class="sec" style="margin-top:4px">שכחתי, או רוצה לזכור</h2><p class="page-p">רגע ששמתם לב ששכחתם הוא רגע טוב ללמידה: ניסיון שנכשל, ואחריו התשובה, נזכר טוב יותר מקריאה רגילה. כדאי לתעד עכשיו, ולא אחר כך.</p>';
  h += '<p class="flabel">על מי מדובר?</p><div class="chips" style="margin:6px 0 4px">' + L.slice(-12).reverse().map(function (x) { return pplChip("pick", x.id, esc(x.n), PD.pid === x.id); }).join("") + pplChip("pick", "", "מישהו שעוד לא ברשימה", !PD.pid) + "</div>";
  if (!p) h += pplInput("n", "השם", "השם של האדם") + '<p class="flabel" style="margin-top:14px">מאיפה אתם מכירים?</p>' + pplCtxChips() + pplInput("cx", "בכמה מילים (לא חובה)", "למשל: השכן מהקומה השלישית");
  h += '<p class="flabel" style="margin-top:16px">מה לזכור?</p><div class="chips" style="margin:6px 0 4px">' + PPL_KIND_ORDER.map(function (k) { return pplChip("kind", k, PPL_KIND[k].t, PD.k === k); }).join("") + "</div>";
  if (K) {
    if (PD.k === "other") h += pplInput("lab", "איזה פרט?", "למשל: שם הכלב");
    if (PD.k === "name") {
      h += '<p class="note">בשליפה תראו תיאור של האדם, ותצטרכו להיזכר בשם. לכן כדאי להוסיף פרט שיעזור לזהות אותו.</p>' + pplInput("ft", "פרט בולט במראה או בקול", "למשל: הכלב הגדול, הקול העמוק");
      if (p) h += '<p class="note">השם: <b>' + esc(p.n) + "</b>.</p>";
    } else h += pplInput("v", K.ph, "");
    h += pplInput("hk", K.hook.replace("{n}", esc(nm)), "", true);
  }
  if (!p) h += '<div class="chips" style="margin-top:10px">' + pplChip("imp", "1", "★ חשוב לי לזכור", PD.imp) + "</div>";
  return h + pplSaveRow();
}
function pplSaveRow() {
  return (PPL.err ? '<p class="note" style="color:var(--coral)">' + PPL.err + "</p>" : "") +
    '<div class="btn-row" style="margin-top:16px"><button class="btn soft" type="button" data-pe="back">ביטול</button><button class="btn" type="button" data-pe="save">' + ic("check") + "לשמור</button></div>";
}
function pplSave() {
  var t = Date.now(), n = (PD.n || "").trim(), p = PD.pid ? pplFind(PD.pid) : null;
  function val(k) { return String(PD[k] || "").trim().slice(0, 160); }
  if (PD.mode === "new") {
    if (!n) return "חסר שם.";
    if (!PD.ctx && !val("cx") && !val("ft") && !val("ln")) return "הוסיפו לפחות איפה נפגשתם, או פרט אחד: בשליפה הוא יעמוד במקום הפנים.";
    p = { id: pplId(), n: n.slice(0, 60), ctx: PD.ctx || "", cx: val("cx"), ft: val("ft"), ln: val("ln"), imp: PD.imp ? 1 : 0, via: "new", rt: { s: PD.s ? 1 : 0, k: PD.kk ? 1 : 0 }, t: t, facts: [] };
    var hk = [val("q1") && "דומה ל: " + val("q1"), val("q2"), val("hk")].filter(Boolean).join(" · ");
    var f = { id: pplId(), k: "name", lab: "", v: p.n, hk: hk, t: t, lr: dayNum(), h: [] };
    p.facts.push(f); pplState().list.push(p); srsAdd(pplCardId(p, f));
    PPL.flash = "נשמר. מחר תופיע שאלה על " + esc(p.n) + " בחזרה המרווחת. ועד אז: נסו להיזכר בשם בעוד כמה דקות, ושוב בערב.";
  } else {
    if (!p && !n) return "חסר שם.";
    if (!PD.k) return "בחרו מה לזכור.";
    if (PD.k === "other" && !val("lab")) return "כתבו איזה פרט.";
    if (PD.k !== "name" && !val("v")) return "כתבו את " + (PPL_KIND[PD.k].ph) + ".";
    if (!p) p = { id: pplId(), n: n.slice(0, 60), ctx: PD.ctx || "", cx: val("cx"), ft: "", ln: "", imp: PD.imp ? 1 : 0, via: "known", t: t, facts: [] };
    if (PD.k === "name") {
      if ((p.facts || []).some(function (x) { return x.k === "name"; })) return "השם של " + esc(p.n) + " כבר ברשימה.";
      if (!pplCue(p) && !val("ft")) return "הוסיפו מאיפה אתם מכירים או פרט בולט: בשליפה הוא יעמוד במקום הפנים.";
      if (val("ft")) p.ft = val("ft");
    }
    var g = { id: pplId(), k: PD.k, lab: PD.k === "other" ? val("lab").slice(0, 40) : "", v: PD.k === "name" ? p.n : val("v"), hk: val("hk"), t: t, lr: dayNum(), h: [] };
    if (!pplFind(p.id)) pplState().list.push(p);
    p.facts = p.facts || []; p.facts.push(g); srsAdd(pplCardId(p, g));
    PPL.flash = "נשמר. מחר תופיע שאלה על " + esc(p.n) + " בחזרה המרווחת.";
  }
  award(8); touchDay(); save(); setTimeout(checkAch, 300);
  return null;
}
function pplDelete(pid) {
  Object.keys(ST.srs).forEach(function (id) { if (id.indexOf("pp:" + pid + ":") === 0) delete ST.srs[id]; });
  pplState().list = pplState().list.filter(function (p) { return p.id !== pid; }); save();
}
function pplDeleteFact(pid, fid) {
  var p = pplFind(pid); if (!p) return;
  delete ST.srs["pp:" + pid + ":" + fid]; p.facts = (p.facts || []).filter(function (f) { return f.id !== fid; });
  if (!p.facts.length) pplDelete(pid); else save();
}

/* ---------- the page ---------- */
function pplDue(p, f) { var c = ST.srs[pplCardId(p, f)], t = dayNum(); if (!c) return ""; return c.d <= t ? "היום" : c.d === t + 1 ? "מחר" : fmtDay(c.d); }
function pplListHTML() {
  var L = pplState().list, m = pplMoment(), r7 = pplRec7(), lv = pplLevel(), nf = sum(L.map(function (p) { return (p.facts || []).length; }));
  var intro = '<p class="page-p">שמות ופרטים של אנשים אמיתיים: מי שהכרתם עכשיו, ומי שחשוב לכם לזכור. הכלי עוזר ליצור קשר בזיכרון, ושואל עליהם שוב בימים הבאים. המטרה היא שהשגרה תעבור אליכם, גם בלי האפליקציה.</p>';
  var tip = '<div class="ls-tip"><div class="lab">' + ic("names") + "השגרה, כשפוגשים מישהו</div><b>1. לומר את השם בקול:</b> ״נעים מאוד, נועה״.<br><b>2. ליצור קשר אחד:</b> מישהו מוכר עם אותו שם, מה השם מזכיר, או פרט שלמדתם.<br><b>3. לשלוף שוב:</b> אחרי כמה דקות, ושוב בסוף היום.</div>";
  var btns = '<button class="btn wide" type="button" data-pe="new">' + ic("names") + "הכרתי מישהו עכשיו</button>" +
    '<button class="btn soft wide" type="button" data-pe="known" style="margin-top:10px">' + ic("srs") + "שכחתי, או רוצה לזכור</button>";
  var privacy = '<p class="note" style="margin-top:16px">הכול נשמר רק בטלפון ובגיבוי שלכם. כדאי לשמור פרטים שעוזרים לכם להיות קשובים לאנשים, ולא מידע רגיש עליהם.</p>';
  var h = PPL.flash ? '<div class="done-note" style="margin-bottom:14px">' + ic("check") + "<span>" + PPL.flash + "</span></div>" : "";
  if (!L.length) return h + intro + tip + btns + privacy;
  var S = L.slice().sort(function (a, b) { return (b.imp || 0) - (a.imp || 0) || b.t - a.t; }), t = dayNum();
  h += btns + '<h2 class="sec">הרשימה</h2><div class="rows">' + S.map(function (p) {
    var nx = (p.facts || []).map(function (f) { var c = ST.srs[pplCardId(p, f)]; return c ? c.d : Infinity; }), d = Math.min.apply(null, nx.concat([Infinity]));
    var sub = [pplCtxName(p.ctx), p.cx].filter(Boolean).join(": ") || "בלי הקשר";
    return '<button class="row" type="button" data-pe="open" data-v="' + p.id + '"><span class="ic">' + ic("names") + '</span><span class="tx"><b>' + (p.imp ? "★ " : "") + esc(p.n) + "</b><span>" + esc(sub) + " · " + plural((p.facts || []).length, "פרט אחד", "פרטים") + '</span></span><span class="meta">' + (d === Infinity ? "" : d <= t ? "היום" : d === t + 1 ? "מחר" : "") + "</span>" + ic("chev", "chev") + "</button>";
  }).join("") + "</div>";
  h += '<h2 class="sec">איך זה הולך</h2><div class="kv"><div><b>' + L.length + "</b><span>אנשים</span></div><div><b>" + nf + "</b><span>שמות ופרטים</span></div>" +
    "<div><b>" + (r7 != null ? pct(r7) : "—") + "</b><span>נזכרתם אחרי שבוע ומעלה</span></div><div><b>" + (m.n ? m.k + "/" + m.n : "—") + "</b><span>השגרה קרתה בזמן השיחה</span></div></div>";
  h += '<p class="note">' + ["השלב הראשון: הכלי שואל שלוש שאלות.", "השלב השני: הכלי שואל שתי שאלות, ובודק אם עשיתם את השגרה בזמן השיחה.", "השלב השלישי: אתם עושים את זה לבד. הכלי רק רושם."][lv] + " המדד שהכי חשוב: כמה פעמים השגרה קרתה כבר בשיחה עצמה.</p>";
  return h + tip + privacy;
}
function pplPersonHTML() {
  var p = pplFind(PPL.pid); if (!p) { PPL.mode = "list"; return pplListHTML(); }
  var h = (PPL.flash ? '<div class="done-note" style="margin-bottom:14px">' + ic("check") + "<span>" + PPL.flash + "</span></div>" : "") + '<h2 class="ppl-name">' + (p.imp ? "★ " : "") + esc(p.n) + "</h2><p class=\"page-p\">" + esc([pplCtxName(p.ctx), p.cx].filter(Boolean).join(": ") || "בלי הקשר") + (p.ft ? " · " + esc(p.ft) : "") + (p.ln ? " · " + esc(p.ln) : "") + "</p>";
  h += (p.facts || []).map(function (f) {
    var hh = (f.h || []).slice(-8).map(function (x) { return x[1] === 2 ? "g" : x[1] === 1 ? "y" : "r"; }).join("");
    return '<div class="pred"><p><b>' + esc(f.k === "name" ? "השם" : f.k === "other" ? f.lab || "פרט" : PPL_KIND[f.k].t) + ":</b> " + esc(f.v) + "</p>" + (f.hk ? '<p class="note" style="margin:4px 0 0">הקשר: ' + esc(f.hk) + "</p>" : "") +
      '<div class="pm"><span>שליפה הבאה: ' + (pplDue(p, f) || "—") + "</span>" + (hh ? '<span class="chal-marks sm" aria-label="שליפות קודמות">' + hh.split("").map(function (c) { return '<i class="' + c + '"></i>'; }).join("") + "</span>" : "") +
      '<button class="link inl" type="button" data-pe="delf" data-v="' + f.id + '">למחוק את הפרט</button></div></div>';
  }).join("");
  return h + '<button class="btn soft wide" type="button" data-pe="known" data-pid="' + p.id + '" style="margin-top:6px">' + ic("edit") + "פרט נוסף על " + esc(p.n) + "</button>" +
    '<div class="btn-row" style="margin-top:10px"><button class="btn soft" type="button" data-pe="star">' + (p.imp ? "לבטל ״חשוב״" : "★ חשוב לי לזכור") + '</button><button class="btn soft" type="button" data-pe="back">לרשימה</button></div>' +
    '<button class="link" type="button" data-pe="delp" style="margin-top:14px;color:var(--coral)">למחוק את ' + esc(p.n) + " ואת כל הפרטים</button>";
}
function peopleHTML() {
  if (PPL.mode === "new") return pplNewHTML();
  if (PPL.mode === "known") return pplKnownHTML();
  if (PPL.mode === "person") return pplPersonHTML();
  return pplListHTML();
}
function openPeople() { PPL.mode = "list"; PPL.flash = ""; openPage("people"); }
function peopleClick(b) {
  var a = b.dataset.pe, v = b.dataset.v;
  if (PPL.mode === "new" || PPL.mode === "known") pplCollect();
  if (a !== "save") PPL.err = "";
  if (a === "new") { pplDraft("new"); PPL.mode = "new"; PPL.flash = ""; }
  else if (a === "known") { pplDraft("known", b.dataset.pid || ""); PPL.mode = "known"; PPL.flash = ""; }
  else if (a === "back") { PPL.flash = ""; PPL.mode = PPL.mode === "known" && PD.pid && PPL.pid === PD.pid ? "person" : "list"; }
  else if (a === "ctx") PD.ctx = PD.ctx === v ? "" : v;
  else if (a === "said") PD.s = PD.s ? 0 : 1;
  else if (a === "kk") PD.kk = PD.kk ? 0 : 1;
  else if (a === "imp") PD.imp = PD.imp ? 0 : 1;
  else if (a === "kind") PD.k = v;
  else if (a === "pick") PD.pid = v;
  else if (a === "save") { var err = pplSave(); if (err) PPL.err = err; else if (PD.mode === "known" && PD.pid) { PPL.pid = PD.pid; PPL.mode = "person"; } else PPL.mode = "list"; }
  else if (a === "open") { PPL.pid = v; PPL.mode = "person"; PPL.flash = ""; }
  else if (a === "star") { PPL.flash = ""; var sp = pplFind(PPL.pid); if (sp) { sp.imp = sp.imp ? 0 : 1; save(); } }
  else if (a === "delp") { var dp = pplFind(PPL.pid); if (dp) openSheet("<h3>למחוק את " + esc(dp.n) + "?</h3><p>כל הפרטים והשליפות שלו יימחקו מהטלפון.</p>" + '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-ppldel="' + dp.id + '">למחוק</button></div>'); return; }
  else if (a === "delf") { var fp = pplFind(PPL.pid), ff = fp && pplFact(fp.id, v); if (ff) openSheet("<h3>למחוק את הפרט?</h3><p>" + esc(ff.v) + "</p>" + '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-ppldelf="' + fp.id + ":" + ff.id + '">למחוק</button></div>'); return; }
  haptic("tap"); var sc = PPL.mode === "list" || PPL.mode === "person" ? 0 : $("#pageBody").scrollTop; renderPage(); $("#pageBody").scrollTop = sc;
}
function pplSheetClick(t) {
  var d = t.closest("[data-ppldel]"); if (d) { pplDelete(d.dataset.ppldel); PPL.mode = "list"; AFTER = renderPage; closeSheet(); return true; }
  var df = t.closest("[data-ppldelf]"); if (df) { var x = df.dataset.ppldelf.split(":"); pplDeleteFact(x[0], x[1]); PPL.mode = pplFind(x[0]) ? "person" : "list"; AFTER = renderPage; closeSheet(); return true; }
  return false;
}

/* ---------- retrieval, inside the spaced repetition ---------- */
function pplRecall(st, el, head, p, f, grade) {
  var q = pplQuestion(p, f), cue = f.k === "name" ? pplCue(p) : "";
  el.innerHTML = head + (cue ? '<p class="pastx">' + esc(cue) + "</p>" : "") + '<p class="qtext sm">' + esc(q) + '</p><p class="inst">נסו להיזכר, בקול או בראש, ורק אז הציגו.</p>' +
    '<div data-f><div class="btn-row"><button class="btn wide soft" type="button" data-show>' + ic("eye") + "להציג</button></div></div>";
  el.querySelector("[data-show]").addEventListener("click", function () {
    el.querySelector("[data-f]").innerHTML = '<div class="fb good" style="border-color:var(--rule2)"><div class="ans" style="font-size:22px;margin:0"><b>' + esc(f.v) + "</b></div>" + (f.hk ? "<p>הקשר שיצרתם: " + esc(f.hk) + "</p>" : "") + "</div>" +
      '<p class="inst" style="margin-top:12px">איך היה?</p><div class="btn-row gr3"><button class="btn soft" type="button" data-g="2">נזכרתי</button><button class="btn soft" type="button" data-g="1">על קצה הלשון</button><button class="btn soft" type="button" data-g="0">לא נזכרתי</button></div>';
    el.querySelectorAll("[data-g]").forEach(function (b) {
      b.addEventListener("click", function () {
        var g = +b.dataset.g, today = dayNum(); haptic("tap");
        f.h = f.h || []; f.h.push([Date.now(), g, Math.max(0, today - (f.lr != null ? f.lr : today))]); if (f.h.length > 60) f.h = f.h.slice(-60); f.lr = today;
        if (g === 2) { grade(2); return; }
        /* a miss is the best moment for a stronger link */
        el.querySelector("[data-f]").innerHTML = '<div class="fb" style="border-color:var(--rule2)"><div class="ans" style="font-size:20px;margin:0"><b>' + esc(f.v) + '</b></div>' + (f.hk ? "<p>הקשר הקודם: " + esc(f.hk) + "</p>" : "") + '<p>זה הרגע הכי טוב לחזק את הקשר: מה עוד אפשר לחבר לזה? משהו מוחשי, מצחיק או אישי נזכר טוב יותר.</p></div>' +
          '<label class="flabel" for="pf_nhk">' + (f.hk ? "קשר חזק יותר (לא חובה)" : "קשר (לא חובה)") + '</label><textarea id="pf_nhk" class="ftext" rows="2" maxlength="160" placeholder="למשל: משהו מוחשי שקשור לשם"></textarea>' + contBtn();
        bindNext(el, function () { var nv = (el.querySelector("#pf_nhk").value || "").trim(); if (nv) f.hk = nv.slice(0, 160); grade(g); });
      });
    });
  });
}
