/* DataGuard: persistent storage + backup/restore for all apps on danshef-hash.github.io.
   Same file in every app. Opens from any element with data-dgopen; fills [data-dgstat] with a status line.
   Optional: an app can set window.DG_APP = { name, owns(key), extra(), restore(file, scope), backedUp() } to put more of
   its data in the backup file (extra: kept under "extra", restored by restore before the reload), to let a restore cover
   only its own keys, and to hear when a backup file was made (backedUp). Files without "extra" restore as before, and every
   copy of this file can read files made by any other. window.DG also offers backup(), share(), canShare() and last() (the
   time of the last backup file), so an app can offer a backup outside this dialog. */
(function () {
  if (window.DG) return;
  var LBK = "dg:lastBackup", PRE = "dg:prerestore", FMT = "danshef-apps-backup";
  var APPS = "Mind Gauge, שפת הפרומפט, סדנת התפקידים ומדריך ה-Prompt Injection";
  function L() { try { return window.localStorage; } catch (e) { return null; } }
  function get(k) { try { return L().getItem(k); } catch (e) { return null; } }
  function set(k, v) { try { L().setItem(k, v); return true; } catch (e) { return false; } }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function esc(s) { return String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;"); }

  /* ---------- persistent storage ---------- */
  var PST = null; /* true | false | null (unsupported or unknown) */
  function checkPersist() {
    var s = navigator.storage;
    if (!s || !s.persisted) return Promise.resolve(PST = null);
    return s.persisted().then(function (p) { return (PST = !!p); }, function () { return (PST = null); });
  }
  function requestPersist() {
    var s = navigator.storage;
    if (!s || !s.persist) return checkPersist();
    return checkPersist().then(function (p) {
      if (p) return true;
      return s.persist().then(function (g) { PST = !!g; return PST; }, function () { return PST; });
    });
  }

  /* ---------- backup ---------- */
  function snapshot() {
    var o = {}, st = L(); if (!st) return o;
    for (var i = 0; i < st.length; i++) { var k = st.key(i); if (k && k !== PRE) o[k] = st.getItem(k); }
    return o;
  }
  function sizeKB() {
    var o = snapshot(), n = 0;
    for (var k in o) n += k.length + String(o[k]).length;
    return Math.max(1, Math.round(n * 2 / 1024));
  }
  function stamp() { var d = new Date(); return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate()); }
  function APP() { var a = window.DG_APP; return a && typeof a.owns === "function" ? a : null; }
  function backupText() {
    var o = { app: FMT, v: 1, created: new Date().toISOString(), origin: location.origin, from: document.title, keys: snapshot() }, a = APP(), x = null;
    if (a && typeof a.extra === "function") { try { x = a.extra(); } catch (e) { x = null; } }
    if (x) o.extra = x;
    return JSON.stringify(o);
  }
  function markBackup() {
    set(LBK, String(Date.now())); render(); fillAll();
    var a = APP(); if (a && typeof a.backedUp === "function") { try { a.backedUp(); } catch (e) { } }
  }
  function download() {
    var txt = backupText(), blob = new Blob([txt], { type: "application/json" });
    var a = document.createElement("a");
    a.href = URL.createObjectURL(blob); a.download = "apps-backup-" + stamp() + ".json";
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(a.href); a.remove(); }, 3000);
    markBackup(); msg("הקובץ נשמר בתיקיית ההורדות.", "ok");
  }
  function shareFile() {
    var f;
    try { f = new File([backupText()], "apps-backup-" + stamp() + ".txt", { type: "text/plain" }); } catch (e) { return; }
    if (!(navigator.canShare && navigator.canShare({ files: [f] }))) return msg("השיתוף לא זמין במכשיר הזה. אפשר להשתמש בהורדה.", "warn");
    navigator.share({ files: [f], title: "גיבוי התקדמות" }).then(function () { markBackup(); msg("הגיבוי נשלח.", "ok"); }, function () { });
  }
  function canShareFiles() {
    try { return !!(navigator.canShare && navigator.canShare({ files: [new File(["x"], "t.txt", { type: "text/plain" })] })); } catch (e) { return false; }
  }

  /* ---------- restore ---------- */
  var PENDING = null, ARMED = null, ARM_T = null;
  function lockAndReload() {
    /* keep the app from writing its old in-memory state over the restored data before the reload */
    try { Storage.prototype.setItem = function () { }; Storage.prototype.removeItem = function () { }; Storage.prototype.clear = function () { }; } catch (e) { }
    location.reload();
  }
  function applyKeys(keys) {
    var ok = true;
    for (var k in keys) if (Object.prototype.hasOwnProperty.call(keys, k) && k !== PRE) { if (!set(k, String(keys[k]))) ok = false; }
    return ok;
  }
  function readFile(file) {
    var r = new FileReader();
    r.onload = function () {
      var o = null;
      try { o = JSON.parse(String(r.result)); } catch (e) { }
      if (!o || o.app !== FMT || !o.keys || typeof o.keys !== "object") { PENDING = null; render(); return msg("זה לא נראה כמו קובץ גיבוי של האפליקציות האלה.", "warn"); }
      PENDING = o; render();
    };
    r.onerror = function () { msg("לא הצלחתי לקרוא את הקובץ.", "warn"); };
    r.readAsText(file);
  }
  /* which keys of the file a restore writes: all of them, or (scope "app") only the keys of the app that is open */
  function scopeKeys(keys, scope) {
    var a = APP(); if (scope !== "app" || !a) return keys;
    var o = {}; for (var k in keys) if (Object.prototype.hasOwnProperty.call(keys, k) && a.owns(k)) o[k] = keys[k];
    return o;
  }
  function appSplit(keys) {
    var a = APP(), mine = 0, other = 0; if (!a) return { mine: 0, other: 0 };
    for (var k in keys) if (Object.prototype.hasOwnProperty.call(keys, k) && k !== LBK) { if (a.owns(k)) mine++; else other++; }
    return { mine: mine, other: other };
  }
  function doRestore(scope) {
    if (!PENDING) return;
    set(PRE, JSON.stringify({ created: new Date().toISOString(), keys: snapshot() }));
    if (!applyKeys(scopeKeys(PENDING.keys, scope))) return msg("חלק מהנתונים לא נכתבו, כנראה כי אין מספיק מקום פנוי.", "warn");
    var a = APP(), p = null, done = false, go = function () { if (!done) { done = true; lockAndReload(); } };
    if (a && typeof a.restore === "function" && appSplit(PENDING.keys).mine) { try { p = a.restore(PENDING, scope); } catch (e) { p = null; } }
    Promise.resolve(p).then(go, go);
    setTimeout(go, 4000);
  }
  function undoRestore() {
    var p = null; try { p = JSON.parse(get(PRE) || "null"); } catch (e) { }
    if (!p || !p.keys) return;
    var cur = snapshot();
    for (var k in cur) if (!(k in p.keys) && k !== LBK) { try { L().removeItem(k); } catch (e) { } }
    applyKeys(p.keys); try { L().removeItem(PRE); } catch (e) { }
    lockAndReload();
  }
  function arm(btn, what, label) {
    if (ARMED === what) { clearTimeout(ARM_T); ARMED = null; return true; }
    ARMED = what; btn.textContent = label;
    clearTimeout(ARM_T); ARM_T = setTimeout(function () { ARMED = null; render(); }, 5000);
    return false;
  }

  /* ---------- text ---------- */
  function ago(t) {
    var d = Math.floor((Date.now() - t) / 864e5);
    if (d <= 0) return "היום"; if (d === 1) return "אתמול"; if (d === 2) return "לפני יומיים";
    return "לפני " + d + " ימים";
  }
  function fmtDate(iso) { var d = new Date(iso); if (isNaN(d)) return "תאריך לא ידוע"; return pad(d.getDate()) + "." + pad(d.getMonth() + 1) + "." + d.getFullYear() + ", " + pad(d.getHours()) + ":" + pad(d.getMinutes()); }
  function statusLine() {
    var p = PST === true ? "אחסון קבוע: מאושר" : PST === false ? "אחסון קבוע: עוד לא מאושר" : "אחסון קבוע: לא ידוע בדפדפן הזה";
    var t = +get(LBK);
    return p + ". " + (t ? "גיבוי אחרון: " + ago(t) + "." : "עוד לא נעשה גיבוי לקובץ.");
  }
  function fillAll() {
    var els = document.querySelectorAll("[data-dgstat]");
    for (var i = 0; i < els.length; i++) { els[i].textContent = statusLine(); els[i].setAttribute("data-dgs", PST === true ? "ok" : "warn"); }
  }

  /* ---------- dialog ---------- */
  var CSS = ".dg-ov{position:fixed;inset:0;z-index:2147483000;background:rgba(0,0,0,.55);display:flex;align-items:flex-end;justify-content:center;padding:0}" +
    ".dg-pn{direction:rtl;text-align:right;font-family:inherit;background:var(--dg-bg,#fff);color:var(--dg-text,#111);width:100%;max-width:560px;max-height:92vh;overflow:auto;border-radius:20px 20px 0 0;padding:22px 20px calc(22px + env(safe-area-inset-bottom));box-shadow:0 -10px 40px rgba(0,0,0,.35);line-height:1.6;font-size:16px}" +
    "@media(min-width:640px){.dg-ov{align-items:center}.dg-pn{border-radius:20px}}" +
    ".dg-hd{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:6px}.dg-hd h2{margin:0;font-size:21px;font-weight:700}" +
    ".dg-x{width:44px;height:44px;border-radius:12px;border:1px solid var(--dg-line,#ccc);background:transparent;color:inherit;display:grid;place-items:center;cursor:pointer}" +
    ".dg-pn h3{font-size:16px;margin:20px 0 6px;font-weight:700}.dg-pn p{margin:0 0 8px;color:var(--dg-mute,#555)}.dg-pn p b{color:var(--dg-text,#111)}" +
    ".dg-st{display:flex;gap:12px;align-items:flex-start;border:1px solid var(--dg-line,#ccc);border-radius:14px;padding:12px 14px;margin:8px 0}" +
    ".dg-dot{flex:none;width:12px;height:12px;border-radius:50%;margin-top:7px;background:var(--dg-warn,#d9822b)}.dg-st[data-s=ok] .dg-dot{background:var(--dg-ok,#2a9d6a)}" +
    ".dg-st b{display:block}.dg-st span{color:var(--dg-mute,#555);font-size:15px}" +
    ".dg-b{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;min-height:48px;margin:8px 0 0;border-radius:14px;border:1px solid var(--dg-line,#ccc);background:transparent;color:inherit;font:inherit;font-weight:600;cursor:pointer;padding:10px 14px}" +
    ".dg-b.pri{background:var(--dg-acc,#1d4ed8);border-color:var(--dg-acc,#1d4ed8);color:var(--dg-on-acc,#fff)}.dg-b:focus-visible,.dg-x:focus-visible{outline:3px solid var(--dg-acc,#1d4ed8);outline-offset:2px}" +
    ".dg-msg{margin-top:12px;padding:10px 14px;border-radius:12px;border:1px solid var(--dg-line,#ccc);font-size:15px}.dg-msg[data-k=ok]{border-color:var(--dg-ok,#2a9d6a)}.dg-msg[data-k=warn]{border-color:var(--dg-warn,#d9822b)}" +
    ".dg-pn .dg-sm{font-size:14px}";
  var OV = null, MSG = "", MSGK = "";
  function msg(t, k) { MSG = t; MSGK = k || ""; render(); }
  function ensureCss() { if (document.getElementById("dg-css")) return; var s = document.createElement("style"); s.id = "dg-css"; s.textContent = CSS; document.head.appendChild(s); }
  var X_SVG = '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
  function html() {
    var t = +get(LBK), pre = null; try { pre = JSON.parse(get(PRE) || "null"); } catch (e) { }
    var h = '<div class="dg-hd"><h2 id="dg-t">שמירה וגיבוי</h2><button class="dg-x" type="button" data-dg="close" aria-label="סגירה">' + X_SVG + "</button></div>";
    h += "<p>ההתקדמות נשמרת רק בטלפון, בתוך הדפדפן. כאן אפשר לראות אם היא מוגנת, ולשמור עותק בקובץ.</p>";
    h += '<div class="dg-st" data-s="' + (PST === true ? "ok" : "warn") + '"><i class="dg-dot"></i><div>';
    if (PST === true) h += "<b>אחסון קבוע: מאושר</b><span>הדפדפן לא ימחק את ההתקדמות בעצמו, גם כשהזיכרון בטלפון מתמלא, למשל לפני עדכון מערכת. מחיקה ידנית של נתוני הגלישה עדיין תמחק אותה.</span>";
    else if (PST === false) h += "<b>אחסון קבוע: עוד לא מאושר</b><span>כרגע הדפדפן רשאי למחוק את ההתקדמות כשחסר מקום. הוא מחליט לבד אם לאשר, והסיכוי עולה כשהאפליקציה מותקנת במסך הבית ובשימוש קבוע. החוקים המדויקים עשויים להשתנות בין גרסאות של הדפדפן.</span>";
    else h += "<b>אחסון קבוע: לא ידוע</b><span>הדפדפן הזה לא מדווח אם האחסון קבוע. כדאי לגבות לקובץ מדי פעם.</span>";
    h += "</div></div>";
    if (PST === false) h += '<button class="dg-b" type="button" data-dg="ask">לבקש שוב אחסון קבוע</button>';
    h += '<div class="dg-st" data-s="' + (t ? "ok" : "warn") + '"><i class="dg-dot"></i><div><b>' + (t ? "גיבוי אחרון לקובץ: " + ago(t) : "עוד לא נעשה גיבוי לקובץ") + "</b><span>הנתונים תופסים כ-" + sizeKB() + " ק״ב.</span></div></div>";
    h += "<h3>גיבוי לקובץ</h3><p>הקובץ כולל את ההתקדמות של כל האפליקציות בכתובת הזו: " + APPS + ". אפשר לשחזר אותו מכל אחת מהן, גם בטלפון אחר.</p>";
    h += '<button class="dg-b pri" type="button" data-dg="dl">הורדת קובץ גיבוי</button>';
    if (canShareFiles()) h += '<button class="dg-b" type="button" data-dg="share">שיתוף הקובץ, למשל לדרייב או לוואטסאפ לעצמי</button>';
    h += "<h3>שחזור מקובץ</h3>";
    if (PENDING) {
      var n = 0; for (var k in PENDING.keys) n++;
      var sp = appSplit(PENDING.keys), an = APP() ? esc(APP().name || "האפליקציה הזו") : "";
      h += "<p>נבחר גיבוי מ-<b><bdi dir=\"ltr\">" + esc(fmtDate(PENDING.created)) + "</bdi></b>, עם " + n + " פריטים. השחזור יחליף את ההתקדמות הנוכחית בזו שבקובץ. לפני כן תישמר העתקה של המצב הנוכחי, כדי שאפשר יהיה לבטל.</p>";
      if (sp.mine && sp.other) {
        h += "<p>בקובץ יש נתונים גם של אפליקציות אחרות. אפשר לשחזר רק את <b><bdi>" + an + "</bdi></b> ולהשאיר את האחרות כמו שהן עכשיו, או לשחזר את כולן.</p>";
        h += '<button class="dg-b pri" type="button" data-dg="restore-app">שחזור של <bdi>' + an + '</bdi> בלבד</button><button class="dg-b" type="button" data-dg="restore">שחזור של כל האפליקציות שבקובץ</button><button class="dg-b" type="button" data-dg="cancel">ביטול</button>';
      } else {
        h += "<p>השחזור יחול על האפליקציות שיש להן נתונים בקובץ.</p>";
        h += '<button class="dg-b pri" type="button" data-dg="restore">שחזור מהקובץ הזה</button><button class="dg-b" type="button" data-dg="cancel">ביטול</button>';
      }
    } else {
      h += '<p>בוחרים קובץ גיבוי שנשמר קודם. לפני השחזור תופיע בקשת אישור.</p><button class="dg-b" type="button" data-dg="pick">בחירת קובץ גיבוי</button>';
    }
    if (pre && pre.keys) h += '<p class="dg-sm" style="margin-top:14px">נשמר המצב שהיה לפני השחזור האחרון (<bdi dir="ltr">' + esc(fmtDate(pre.created)) + '</bdi>).</p><button class="dg-b" type="button" data-dg="undo">ביטול השחזור האחרון</button>';
    if (MSG) h += '<div class="dg-msg" role="status" data-k="' + MSGK + '">' + esc(MSG) + "</div>";
    h += '<input type="file" accept=".json,.txt,application/json,text/plain" hidden data-dg="file">';
    return h;
  }
  function render() {
    if (!OV) return;
    var pn = OV.firstChild, st = pn.scrollTop;
    pn.innerHTML = html(); pn.scrollTop = st;
  }
  var LASTFOCUS = null;
  function open() {
    ensureCss(); MSG = ""; PENDING = null;
    if (OV) return render();
    LASTFOCUS = document.activeElement;
    OV = document.createElement("div"); OV.className = "dg-ov";
    OV.innerHTML = '<div class="dg-pn" role="dialog" aria-modal="true" aria-labelledby="dg-t"></div>';
    document.body.appendChild(OV);
    OV.addEventListener("click", onClick);
    OV.addEventListener("change", function (e) { var f = e.target; if (f.getAttribute && f.getAttribute("data-dg") === "file" && f.files && f.files[0]) readFile(f.files[0]); });
    document.addEventListener("keydown", onKey, true);
    render();
    var x = OV.querySelector(".dg-x"); if (x) x.focus();
    checkPersist().then(function () { render(); fillAll(); });
  }
  function close() {
    if (!OV) return;
    document.removeEventListener("keydown", onKey, true);
    OV.remove(); OV = null; PENDING = null;
    if (LASTFOCUS && LASTFOCUS.focus) try { LASTFOCUS.focus(); } catch (e) { }
  }
  function onKey(e) { if (e.key === "Escape") { e.stopPropagation(); close(); } }
  function onClick(e) {
    if (e.target === OV) return close();
    var b = e.target.closest ? e.target.closest("[data-dg]") : null; if (!b) return;
    var a = b.getAttribute("data-dg");
    if (a === "close") close();
    else if (a === "dl") download();
    else if (a === "share") shareFile();
    else if (a === "pick") { MSG = ""; var f = OV.querySelector('[data-dg="file"]'); if (f) { f.value = ""; f.click(); } }
    else if (a === "cancel") { PENDING = null; MSG = ""; render(); }
    else if (a === "restore") { if (arm(b, "restore", "לחצו שוב כדי לאשר את השחזור")) doRestore("all"); }
    else if (a === "restore-app") { if (arm(b, "restore-app", "לחצו שוב כדי לאשר את השחזור")) doRestore("app"); }
    else if (a === "undo") { if (arm(b, "undo", "לחצו שוב כדי לבטל את השחזור")) undoRestore(); }
    else if (a === "ask") { requestPersist().then(function (p) { msg(p ? "האחסון הקבוע אושר." : "הדפדפן עדיין לא אישר. הוא בודק שוב בכל בקשה, אז שווה לנסות שוב אחרי שימוש נוסף.", p ? "ok" : "warn"); fillAll(); }); }
  }
  document.addEventListener("click", function (e) {
    var t = e.target.closest ? e.target.closest("[data-dgopen]") : null;
    if (t) { e.preventDefault(); open(); }
  });

  window.DG = { open: open, close: close, fill: fillAll, status: statusLine, persisted: function () { return PST; },
    backup: download, share: shareFile, canShare: canShareFiles, last: function () { return +get(LBK) || 0; } };
  requestPersist().then(fillAll);
  function watch() {
    fillAll();
    if (!window.MutationObserver || !document.body) return;
    var queued = false;
    new MutationObserver(function () {
      if (queued) return; queued = true;
      requestAnimationFrame(function () { queued = false; if (document.querySelector("[data-dgstat]:not([data-dgs])")) fillAll(); });
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", watch); else watch();
})();
