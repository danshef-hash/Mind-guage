/* ============ saving: a second copy in IndexedDB, the full answer history, and a warning when saving fails ============
   localStorage holds the working copy, with the last LS_CAP answers (core.js). IndexedDB holds a second, full copy:
   every answer, with no cap. It is written a moment after each save, at once when a localStorage write fails, and
   when the app goes to the background.
   At boot the two are reconciled (reconcile below):
   - localStorage has no valid state (deleted or damaged) and the second copy has one: the second copy is used.
   - the last localStorage write failed: the second copy records the save id that localStorage still holds, so when
     localStorage still holds it at boot, the second copy is newer and is used.
   - otherwise localStorage is the truth. This also covers a restore from a backup file. Answers older than its first
     answer are added from the second copy when both belong to the same history (the same "created" time).
   Both copies live in the same browser storage, so clearing the site's data clears both. The backup file protects
   against that. */
var IDB = { ok: false, ready: false, db: null, failed: false }, MIR_T = null, WARN_HIDE = false;

/* opens the database; if it exists without the "kv" store (made by something else), opens it again one version up to add it */
function idbOpen() {
  return new Promise(function (res) {
    var done = false, fin = function (v) { if (!done) { done = true; if (v) v.onversionchange = function () { try { v.close(); } catch (e) { } IDB.ok = false; }; res(v); } };
    function open(ver) {
      var req;
      try { req = ver ? indexedDB.open("mind-gauge", ver) : indexedDB.open("mind-gauge"); } catch (e) { return fin(null); }
      req.onupgradeneeded = function () { try { if (!req.result.objectStoreNames.contains("kv")) req.result.createObjectStore("kv"); } catch (e) { } };
      req.onsuccess = function () {
        var db = req.result;
        if (db.objectStoreNames.contains("kv")) return fin(db);
        var v = db.version + 1; db.close();
        if (ver) return fin(null);
        open(v);
      };
      req.onerror = req.onblocked = function () { fin(null); };
    }
    open(0);
    setTimeout(function () { fin(null); }, 4000);
  });
}
function idbReq(write, fn) {
  return new Promise(function (res) {
    if (!IDB.db) return res(write ? false : null);
    try {
      var tx = IDB.db.transaction("kv", write ? "readwrite" : "readonly"), r = fn(tx.objectStore("kv")), out = null;
      if (r) r.onsuccess = function () { out = r.result; };
      tx.oncomplete = function () { res(write ? true : out); };
      tx.onerror = tx.onabort = function () { res(write ? false : null); };
    } catch (e) { res(write ? false : null); }
  });
}
function idbGet(k) { return idbReq(false, function (s) { return s.get(k); }); }
function idbPut(k, v) { return idbReq(true, function (s) { return s.put(v, k); }); }

function storeBoot() {
  if (!window.indexedDB) { IDB.ready = true; return Promise.resolve(); }
  return idbOpen().then(function (db) {
    if (!db) return null;
    IDB.db = db; IDB.ok = true;
    return idbGet("state");
  }).then(function (rec) {
    try { reconcile(rec); } catch (e) { console.error(e); }
  }).then(function () {
    IDB.ready = true;
    if (IDB.ok) mirrorNow();
  });
}

/* answers in "full" that come before the first answer of "cur" */
function olderPart(full, cur) {
  if (!cur.length || !full.length) return [];
  var k = full.length - cur.length;
  if (k > 0 && JSON.stringify(full[k]) === JSON.stringify(cur[0])) return full.slice(0, k);
  var t0 = cur[0].t || 0;
  return full.filter(function (e) { return (e.t || 0) < t0; });
}
function reconcile(rec) {
  if (!rec || typeof rec.st !== "string") return;
  var S = null; try { S = JSON.parse(rec.st); } catch (e) { }
  if (!S || S.v !== 1 || !Array.isArray(S.log)) return;
  normState(S); ixPrepare(S);
  var untouched = ST.log.length === BOOT_LOGN && !STACK.length;
  var stale = LS_VALID && rec.lsFail && rec.lsFail === BOOT_SID && rec.sid !== BOOT_SID;
  if ((!LS_VALID || stale) && untouched) {
    ST = S; gameInit(); applyTheme(); save(); render();
    queueToast("check", "ההתקדמות שוחזרה", !LS_VALID ? "העותק הרגיל לא נמצא או נפגם, אז ההתקדמות נטענה מהעותק השני ששמור במכשיר." : "השמירה האחרונה בעותק הרגיל לא הצליחה, אז ההתקדמות נטענה מהעותק השני, שהוא העדכני.");
    return;
  }
  if (S.created === ST.created) {
    var older = olderPart(S.log, ST.log);
    if (older.length) { ST.log = older.concat(ST.log); if (!STACK.length) render(); }
  }
}

function mirrorSoon(urgent) {
  if (!IDB.ok || !IDB.ready) return;
  clearTimeout(MIR_T); MIR_T = setTimeout(mirrorNow, urgent ? 0 : 1200);
}
function mirrorNow() {
  clearTimeout(MIR_T); MIR_T = null;
  if (!IDB.ok || !IDB.ready || !ST) return Promise.resolve(false);
  var rec;
  try { rec = { st: JSON.stringify(ST), sid: ST.sid || null, lsFail: LS_FAILED ? LS_GOOD : null, t: Date.now(), n: ST.log.length }; }
  catch (e) { return Promise.resolve(false); }
  return idbPut("state", rec).then(function (ok) {
    if (IDB.failed !== !ok) { IDB.failed = !ok; saveWarn(); }
    return ok;
  });
}
document.addEventListener("visibilitychange", function () { if (document.visibilityState === "hidden" && MIR_T) mirrorNow(); });
window.addEventListener("pagehide", function () { if (MIR_T) mirrorNow(); });

/* a banner that stays while localStorage writes fail */
function saveWarn() {
  var el = document.getElementById("savewarn");
  if (!LS_FAILED) { if (el) el.remove(); WARN_HIDE = false; return; }
  if (WARN_HIDE) return;
  var hard = !IDB.ok || IDB.failed;
  if (!el) {
    el = document.createElement("div"); el.id = "savewarn"; el.setAttribute("role", "alert");
    el.addEventListener("click", function (e) { if (e.target.closest("[data-swx]")) { WARN_HIDE = true; el.remove(); } });
    document.body.appendChild(el);
  }
  el.className = hard ? "hard" : "";
  el.innerHTML = "<b>" + (hard ? "ההתקדמות לא נשמרת כרגע" : "השמירה הרגילה לא הצליחה") + "</b><p>" +
    (hard ? "הדפדפן לא מאפשר לשמור עכשיו. כדאי לשמור קובץ גיבוי כבר עכשיו, כדי לא לאבד את מה שעשיתם."
      : "כנראה נגמר המקום שהדפדפן נותן לאתר הזה. ההתקדמות עדיין נשמרת בעותק השני, אבל כדאי לשמור קובץ גיבוי.") +
    '</p><div class="sw-row"><button class="btn" type="button" data-dgopen>גיבוי לקובץ</button><button class="btn soft" type="button" data-swx>הבנתי</button></div>';
}

/* DataGuard hooks: the backup file also carries the full state (every answer), and a restore can be limited to this app */
window.DG_APP = {
  name: "Mind Gauge",
  owns: function (k) { return /^mg[1-]/.test(k); },
  extra: function () { try { return { mg1: JSON.stringify(ST) }; } catch (e) { return null; } },
  /* called after the keys are written and before the reload. With a full copy in the file, it becomes the second copy,
     marked as newer than the localStorage copy when the two differ, so the next boot uses it. */
  restore: function (p) {
    var full = p && p.extra && typeof p.extra.mg1 === "string" ? p.extra.mg1 : null;
    if (!full || !IDB.ok) return Promise.resolve(true);
    var fs = null, ls = null;
    try { fs = JSON.parse(full).sid || null; } catch (e) { return Promise.resolve(true); }
    try { ls = p.keys && p.keys.mg1 ? JSON.parse(p.keys.mg1).sid || null : null; } catch (e) { }
    IDB.ready = false; clearTimeout(MIR_T);
    return idbPut("state", { st: full, sid: fs, lsFail: ls && ls !== fs ? ls : null, t: Date.now(), n: -1 });
  },
  /* a backup file was made: the reminder on the Today screen goes away, and a backup started from it is confirmed */
  backedUp: function () {
    var how = BK_CARD; BK_CARD = null;
    if (how) queueToast("check", "הגיבוי נשמר", how === "share" ? "הקובץ נשלח. אפשר לשחזר ממנו בכל טלפון, בהגדרות, ב״גיבוי ושחזור״." : "הקובץ נשמר בתיקיית ההורדות. אפשר לשחזר ממנו בהגדרות, ב״גיבוי ושחזור״.");
    if (TAB === "today") render();
  }
};
