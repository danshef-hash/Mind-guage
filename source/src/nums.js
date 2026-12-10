/* ============ "מספרים בעל פה": numbers I want to know by heart (December 2026) ============
   Real numbers worth knowing without the phone: a family member's phone, the car's plate, a customer number asked for
   again and again. You split each number into groups (as in the chunking drill), add a link if you like, and it comes
   back in the spaced repetition, asked as in life ("הטלפון של אמא: מה המספר?") and typed on the keypad: exactly right
   counts as remembered, one digit off as "almost", anything else as not yet. Built like "לזכור אנשים" (people.js).
   A visible note asks not to keep passwords, secret codes or card and bank details here; a label that names one, or a
   number that passes the card checksum, is refused.
   Data: ST.nums.list = [{ id, lab, v (digits), g (group sizes), hk, t, lr, h: [[time, grade, days since the previous]] }].
   Cards: "nm:<id>". */
var NUM = { mode: "list", id: null, err: "", flash: "" }, NDR = {};
var NUM_SECRET = /סיסמ|ה?קוד\s+ה?סודי|ה?קוד\s+ה?אישי|אשראי|כרטיס\s+חיוב|חשבון\s+ב?בנק|מספר\s+ה?חשבון|כספומט|cvv|\bpin\b/i;
function numState() {
  if (!ST.nums || typeof ST.nums !== "object") ST.nums = { list: [] };
  if (!Array.isArray(ST.nums.list)) ST.nums.list = [];
  return ST.nums;
}
function numFind(id) { return numState().list.filter(function (n) { return n.id === id; })[0] || null; }
function numCardId(n) { return "nm:" + n.id; }
function numDigits(s) { return String(s == null ? "" : s).replace(/[^0-9]/g, ""); }
/* the checksum of payment card numbers (Luhn) */
function luhnOK(d) { var s = 0, alt = false; for (var i = d.length - 1; i >= 0; i--) { var x = +d.charAt(i); if (alt) { x *= 2; if (x > 9) x -= 9; } s += x; alt = !alt; } return s % 10 === 0; }
function numSecret(lab, d) { if (NUM_SECRET.test(String(lab || ""))) return "label"; if (d.length >= 13 && d.length <= 19 && luhnOK(d)) return "card"; return null; }
/* exactly right: 2. One digit off (one wrong, missing, extra, or two neighbours swapped): 1. Otherwise 0. */
function numGrade(want, got) {
  want = numDigits(want); got = numDigits(got);
  if (want === got) return 2;
  var a = want, b = got, n = a.length, m = b.length; if (Math.abs(n - m) > 1) return 0;
  var D = []; for (var i = 0; i <= n; i++) { D[i] = [i]; for (var j = 1; j <= m; j++) D[i][j] = i ? 0 : j; }
  for (i = 1; i <= n; i++) for (j = 1; j <= m; j++) {
    var c = a.charAt(i - 1) === b.charAt(j - 1) ? 0 : 1;
    D[i][j] = Math.min(D[i - 1][j] + 1, D[i][j - 1] + 1, D[i - 1][j - 1] + c);
    if (i > 1 && j > 1 && a.charAt(i - 1) === b.charAt(j - 2) && a.charAt(i - 2) === b.charAt(j - 1)) D[i][j] = Math.min(D[i][j], D[i - 2][j - 2] + 1);
  }
  return D[n][m] <= 1 ? 1 : 0;
}
function numShow(n) { return ckSplit(n.v, n.g && n.g.length ? n.g : []).join(" "); }

/* ---------- the numbers ---------- */
function numReviews() { var o = []; numState().list.forEach(function (n) { (n.h || []).forEach(function (x) { o.push(x); }); }); return o; }
function numRec7() { var R = numReviews().filter(function (x) { return x[2] >= 7; }); return R.length >= 3 ? R.filter(function (x) { return x[1] === 2; }).length / R.length : null; }

/* ---------- saving ---------- */
function numDraft() { NDR = { lab: "", v: "", hk: "", g: [] }; NUM.err = ""; }
function numCollect() { $$("#pageBody [data-nf]").forEach(function (el) { NDR[el.dataset.nf] = el.value; }); }
function numSave() {
  var lab = String(NDR.lab || "").replace(/\s+/g, " ").trim().slice(0, 40), raw = numDigits(NDR.v), hk = String(NDR.hk || "").replace(/\s+/g, " ").trim().slice(0, 160);
  if (!lab) return "כתבו של מה המספר, למשל ״הטלפון של אמא״.";
  if (raw.length < 3) return "המספר קצר מדי: לפחות 3 ספרות.";
  if (raw.length > 20) return "עד 20 ספרות. מספר ארוך יותר אפשר לשמור בשני חלקים.";
  var sec = numSecret(lab, raw);
  if (sec === "label") return "לא לשמור כאן סיסמאות, קודים סודיים, או פרטי כרטיס אשראי וחשבון בנק. מספרים כאלה עדיף לשמור במנהל סיסמאות.";
  if (sec === "card") return "המספר נראה כמו מספר של כרטיס אשראי, ואותו לא כדאי לשמור כאן. אם זה לא כרטיס, אפשר לשמור את המספר בשני חלקים.";
  if (numState().list.some(function (x) { return x.v === raw; })) return "המספר הזה כבר ברשימה.";
  var n = { id: pplId(), lab: lab, v: raw, g: ckGroups(raw.length, NDR.g || []), hk: hk, t: Date.now(), lr: dayNum(), h: [] };
  numState().list.push(n); srsAdd(numCardId(n));
  NUM.flash = "נשמר. מחר תופיע שאלה על " + esc(lab) + " בחזרה המרווחת. ועד אז: נסו להיזכר במספר בעוד כמה דקות, בלי להציץ.";
  award(8); touchDay(); save();
  return null;
}
function numDelete(id) { delete ST.srs["nm:" + id]; numState().list = numState().list.filter(function (n) { return n.id !== id; }); save(); }

/* ---------- the page ---------- */
var NUM_WARN = '<div class="warnbox" data-nmwarn>' + "<span class=\"wi\">" + '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="5" y="10.5" width="14" height="10" rx="2.5"/><path d="M8 10.5V8a4 4 0 0 1 8 0v2.5"/></svg></span>' +
  "<span><b>לא לשמור כאן סיסמאות, קודים סודיים, או פרטי כרטיס אשראי וחשבון בנק.</b> הכול נשמר בטלפון ובקובץ הגיבוי, בלי הצפנה. מספרים כאלה עדיף לשמור במנהל סיסמאות.</span></div>";
function openNums() { NUM.mode = "list"; NUM.flash = ""; NUM.err = ""; openPage("nums"); }
function numDue(n) { var c = ST.srs[numCardId(n)], t = dayNum(); if (!c) return ""; return c.d <= t ? "היום" : c.d === t + 1 ? "מחר" : fmtDay(c.d); }
function numListHTML() {
  var L = numState().list, r7 = numRec7();
  var h = NUM.flash ? '<div class="done-note" style="margin-bottom:14px">' + ic("check") + "<span>" + NUM.flash + "</span></div>" : "";
  h += '<p class="page-p">מספרים שכדאי לדעת בלי הטלפון: הטלפון של בן משפחה, מספר הרכב, מספר לקוח שמבקשים ממכם שוב ושוב. מחלקים כל מספר לגושים, והאפליקציה שואלת עליו שוב בימים הבאים, במרווחים הולכים וגדלים.</p>' + NUM_WARN;
  h += '<button class="btn wide" type="button" data-nm="new" style="margin-top:14px">' + ic("hash") + "מספר חדש</button>";
  if (L.length) {
    var t = dayNum();
    h += '<h2 class="sec">המספרים</h2><div class="rows">' + L.slice().sort(function (a, b) { return b.t - a.t; }).map(function (n) {
      var c = ST.srs[numCardId(n)], d = c ? c.d : Infinity;
      return '<button class="row" type="button" data-nm="open" data-v="' + n.id + '"><span class="ic">' + ic("hash") + '</span><span class="tx"><b>' + esc(n.lab) + '</b><span><bdi class="ltr">' + numShow(n) + '</bdi></span></span><span class="meta">' + (d <= t ? "היום" : d === t + 1 ? "מחר" : "") + "</span>" + ic("chev", "chev") + "</button>";
    }).join("") + "</div>";
    h += '<h2 class="sec">איך זה הולך</h2><div class="kv"><div><b>' + L.length + "</b><span>מספרים</span></div><div><b>" + (r7 != null ? pct(r7) : "—") + "</b><span>נזכרתם אחרי שבוע ומעלה</span></div></div>";
  }
  h += '<div class="ls-tip" style="margin-top:16px"><div class="lab">' + ic("chunk") + "מה עוזר</div><b>גושים:</b> 3 ו-4 ספרות, או לפי המבנה (קידומת, שנה, קומה).<br><b>משמעות לכל גוש:</b> שנה, גיל, מספר של קו או של בית.<br><b>לשלוף, לא לקרוא:</b> לפני שמחייגים, נסו קודם מהזיכרון.</div>";
  return h;
}
function numNewHTML() {
  var d = numDigits(NDR.v).slice(0, 20), g = NDR.g || [];
  var h = '<h2 class="sec" style="margin-top:4px">מספר חדש</h2>' + NUM_WARN;
  h += '<label class="flabel" for="nf_lab" style="margin-top:14px">של מה המספר?</label><input id="nf_lab" class="ftext" data-nf="lab" maxlength="40" autocomplete="off" placeholder="למשל: הטלפון של אמא" value="' + esc(NDR.lab || "") + '">';
  h += '<label class="flabel" for="nf_v" style="margin-top:14px">המספר</label><input id="nf_v" class="ftext ltr" data-nf="v" inputmode="numeric" maxlength="30" autocomplete="off" placeholder="0521234567" value="' + esc(NDR.v || "") + '">';
  h += '<p class="flabel" style="margin-top:14px">חלוקה לגושים: כמה ספרות בכל גוש?</p>' + (d ? ckShowHTML(d, g) : '<p class="note" style="margin:0 0 8px">כתבו את המספר, ואז חלקו אותו לגושים בכפתורים.</p>') + ckPadHTML("data-nc");
  h += '<label class="flabel" for="nf_hk" style="margin-top:14px">מה עוזר לזכור? (לא חובה)</label><textarea id="nf_hk" class="ftext" data-nf="hk" rows="2" maxlength="160" placeholder="למשל: 052, ואז 739 כמו... ו-8164">' + esc(NDR.hk || "") + "</textarea>";
  h += (NUM.err ? '<p class="note" style="color:var(--coral)" data-nmerr>' + NUM.err + "</p>" : "") +
    '<div class="btn-row" style="margin-top:16px"><button class="btn soft" type="button" data-nm="back">ביטול</button><button class="btn" type="button" data-nm="save">' + ic("check") + "לשמור</button></div>";
  return h;
}
function numItemHTML() {
  var n = numFind(NUM.id); if (!n) { NUM.mode = "list"; return numListHTML(); }
  var hh = (n.h || []).slice(-8).map(function (x) { return '<i class="' + (x[1] === 2 ? "g" : x[1] === 1 ? "y" : "r") + '"></i>'; }).join("");
  return (NUM.flash ? '<div class="done-note" style="margin-bottom:14px">' + ic("check") + "<span>" + NUM.flash + "</span></div>" : "") +
    '<h2 class="ppl-name">' + esc(n.lab) + '</h2><div class="pred"><p class="nm-big"><bdi class="ltr">' + numShow(n) + "</bdi></p>" + (n.hk ? '<p class="note" style="margin:4px 0 0">הקשר: ' + esc(n.hk) + "</p>" : "") +
    '<div class="pm"><span>שליפה הבאה: ' + (numDue(n) || "—") + "</span>" + (hh ? '<span class="chal-marks sm" aria-label="שליפות קודמות">' + hh + "</span>" : "") + "</div></div>" +
    '<div class="btn-row" style="margin-top:6px"><button class="btn soft" type="button" data-nm="back">לרשימה</button></div>' +
    '<button class="link" type="button" data-nm="del" style="margin-top:14px;color:var(--coral)">למחוק את המספר</button>';
}
function numsHTML() { return NUM.mode === "new" ? numNewHTML() : NUM.mode === "item" ? numItemHTML() : numListHTML(); }
function numsClick(b) {
  var a = b.dataset.nm, v = b.dataset.v;
  if (NUM.mode === "new") numCollect();
  if (a !== "save") NUM.err = "";
  if (a === "new") { numDraft(); NUM.mode = "new"; NUM.flash = ""; }
  else if (a === "back") { NUM.mode = "list"; NUM.flash = ""; }
  else if (a === "save") { var err = numSave(); if (err) NUM.err = err; else NUM.mode = "list"; }
  else if (a === "open") { NUM.id = v; NUM.mode = "item"; NUM.flash = ""; }
  else if (a === "del") { var n = numFind(NUM.id); if (n) openSheet("<h3>למחוק את המספר?</h3><p>" + esc(n.lab) + "</p>" + '<div class="btn-row"><button class="btn soft" type="button" data-sx>ביטול</button><button class="btn dangerbtn" type="button" data-nmdel="' + n.id + '">למחוק</button></div>'); return; }
  haptic("tap"); var sc = NUM.mode === "new" ? $("#pageBody").scrollTop : 0; renderPage(); $("#pageBody").scrollTop = sc;
}
/* the group buttons on the form: each tap makes the next group, undo removes the last */
function numChunkClick(b) {
  numCollect(); NUM.err = "";
  var d = numDigits(NDR.v).slice(0, 20), g = NDR.g || (NDR.g = []), x = b.getAttribute("data-nc");
  while (g.length && sum(g) > d.length) g.pop();
  if (x === "u") g.pop(); else if (sum(g) < d.length) g.push(Math.min(+x, d.length - sum(g)));
  haptic("tap"); var sc = $("#pageBody").scrollTop; renderPage(); $("#pageBody").scrollTop = sc;
}
function numSheetClick(t) {
  var d = t.closest("[data-nmdel]"); if (d) { numDelete(d.dataset.nmdel); NUM.mode = "list"; NUM.flash = ""; AFTER = renderPage; closeSheet(); return true; }
  return false;
}

/* ---------- retrieval, inside the spaced repetition ---------- */
function numRecall(st, el, head, n, grade) {
  var gs = n.g && n.g.length ? n.g : ckGroups(n.v.length, []);
  keyEntry(el, head + '<p class="qtext sm">' + esc(n.lab) + ": מה המספר?</p>", "נסו להיזכר ולהקליד, בלי להציץ.", ckBreaks(gs), function (v) {
    var g = numGrade(n.v, v), today = dayNum(); haptic(g === 2 ? "good" : g ? "tap" : "bad");
    n.h = n.h || []; n.h.push([Date.now(), g, Math.max(0, today - (n.lr != null ? n.lr : today))]); if (n.h.length > 60) n.h = n.h.slice(-60); n.lr = today; save();
    var shown = '<bdi class="ltr">' + numShow(n) + "</bdi>";
    if (g === 2) {
      el.innerHTML = head + fbHTML(true, "נכון", "המספר: " + shown, n.hk ? "הקשר שלכם: " + esc(n.hk) : "") + contBtn();
      bindNext(el, function () { grade(2); }); return;
    }
    /* a miss is the best moment for a stronger link */
    el.innerHTML = head + fbHTML(false, g ? "כמעט: ספרה אחת" : "עוד לא", "המספר: " + shown + " · הקלדתם: <bdi class=\"ltr\">" + esc(v) + "</bdi>",
      (n.hk ? "הקשר הקודם: " + esc(n.hk) + ". " : "") + "זה הרגע הכי טוב לחזק את הקשר: מה המבנה של המספר, ומה כל גוש מזכיר לכם?") +
      '<label class="flabel" for="nmHk">' + (n.hk ? "קשר חזק יותר (לא חובה)" : "קשר (לא חובה)") + '</label><textarea id="nmHk" class="ftext" rows="2" maxlength="160" placeholder="למשל: 739, כמו מספר הבית של סבתא"></textarea>' + contBtn();
    bindNext(el, function () { var nv = (el.querySelector("#nmHk").value || "").trim(); if (nv) { n.hk = nv.slice(0, 160); save(); } grade(g); });
  });
}
