/* ============ layers, history, events, boot ============ */
var APP_VERSION = "2026.12.10g";
var COPYRIGHT_OWNER = "דניאל שפר", COPYRIGHT_YEAR = "2026";
var COPYRIGHT_HE = "כל הזכויות שמורות. הקוד, השאלות, ההסברים, השיעורים, הטקסטים והעיצוב של Mind Gauge מוגנים בזכויות יוצרים. " +
  "אין להעתיק, לשנות, להפיץ, לפרסם או למכור אותם, כולם או חלקם, בשום צורה, בלי אישור מראש ובכתב. הגופן Rubik מופץ ברישיון SIL Open Font License 1.1.";
var STACK = [], FORCE = false, AFTER = null;
function openLayer(name) {
  $("#" + name).classList.add("open"); STACK.push(name);
  /* the newest layer on top: a run started from a page (״הרשימה שלי״) opens above it */
  if (name !== "scrim") $("#" + name).style.zIndex = 40 + STACK.length;
  try { history.pushState({ l: name }, ""); } catch (e) { }
  document.body.style.overflow = "hidden";
  var f = $("#" + name).querySelector("[data-close],button"); if (f && name !== "scrim") setTimeout(function () { try { f.focus({ preventScroll: true }); } catch (e) { } }, 50);
}
function hideLayer(name) {
  var i = STACK.lastIndexOf(name); if (i >= 0) STACK.splice(i, 1);
  $("#" + name).classList.remove("open"); $("#" + name).style.zIndex = "";
  if (name === "play") { exitRun(); render(); if (PAGE && $("#page").classList.contains("open")) renderPage(); }
  else if (name === "reader" || name === "page") { render(); }
  if (!STACK.length) document.body.style.overflow = "";
}
function closeLayer() { history.back(); }
function runActive() { return RUN && RUN.i > 0 && RUN.i < RUN.steps.length; }
window.addEventListener("popstate", function () {
  var top = STACK[STACK.length - 1]; if (!top) return;
  if (top === "play" && !FORCE && runActive()) { try { history.pushState({ l: "play" }, ""); } catch (e) { } askExit(); return; }
  FORCE = false; hideLayer(top);
  if (AFTER) { var f = AFTER; AFTER = null; setTimeout(f, 30); }
});

/* tooltips for charts */
function hideTips() { $$(".chart .tip").forEach(function (t) { t.remove(); }); }
function showTip(g) {
  hideTips();
  var ch = g.closest(".chart"), r = g.getBoundingClientRect(), cr = ch.getBoundingClientRect(), t = document.createElement("div");
  t.className = "tip"; t.innerHTML = g.dataset.tip; ch.appendChild(t);
  var w = t.offsetWidth, x = clamp(r.left + r.width / 2 - cr.left, w / 2 + 2, cr.width - w / 2 - 2);
  t.style.left = x + "px"; t.style.top = (r.top - cr.top + 6) + "px";
}

/* keep arithmetic left-to-right inside Hebrew text */
var MATH_RE = /[0-9(][0-9A-Za-z.,()²%]*(?:\s*[×÷=+−≈]\s*[0-9A-Za-z(][0-9A-Za-z.,()²%]*)+/g;
function isoMath(root) {
  if (!root || !root.ownerDocument) return;
  var w = document.createTreeWalker(root, NodeFilter.SHOW_TEXT, null), nodes = [], n;
  while ((n = w.nextNode())) { var p = n.parentNode; if (!p || p.nodeName === "BDI" || p.closest("svg,bdi,.ltr,.entry,.keypad")) continue; MATH_RE.lastIndex = 0; if (MATH_RE.test(n.nodeValue)) nodes.push(n); }
  nodes.forEach(function (t) {
    var s = t.nodeValue, frag = document.createDocumentFragment(), last = 0, mm; MATH_RE.lastIndex = 0;
    while ((mm = MATH_RE.exec(s))) {
      if (mm.index > last) frag.appendChild(document.createTextNode(s.slice(last, mm.index)));
      var bd = document.createElement("bdi"); bd.dir = "ltr"; bd.textContent = mm[0]; frag.appendChild(bd); last = mm.index + mm[0].length;
    }
    if (last < s.length) frag.appendChild(document.createTextNode(s.slice(last)));
    t.parentNode.replaceChild(frag, t);
  });
}
function watchMath(el) {
  if (!window.MutationObserver) return;
  new MutationObserver(function (ms) { ms.forEach(function (m) { m.addedNodes.forEach(function (x) { if (x.nodeType === 1) isoMath(x); else if (x.nodeType === 3 && x.parentNode) isoMath(x.parentNode); }); }); }).observe(el, { childList: true, subtree: true });
}

var ACT = {
  settings: openSettings,
  daily: function () { startRun(buildDaily()); },
  prac: function (k) { startPractice(k); },
  lesson: function (id) { openLesson(id); },
  tab: function (t) { setTab(t); },
  cat: function (k, el) {
    var c = catsOn().slice(), i = c.indexOf(k);
    if (i >= 0) { if (c.length === 1) return; c.splice(i, 1); } else c.push(k);
    ST.set.cats = c.length === Object.keys(CATS).length ? null : c; save();
    el.setAttribute("aria-pressed", i < 0 ? "true" : "false"); haptic("tap");
  },
  tbl: function (v, el) { var t = $("[data-tbl]"); t.hidden = !t.hidden; el.textContent = t.hidden ? "להציג כטבלה" : "להסתיר את הטבלה"; },
  export: doExport, import: doImport, reset: askReset,
  journal: function () { openPage("journal"); },
  duel: function () { startDuel(); },
  quick: function () { startRun(buildQuick()); },
  ach: function (id) { openAch(id); },
  plan: function () { openPage("plan"); },
  diff: function (v) { ST.set.diff = v; save(); haptic("tap"); render(); },
  learn: function () { if (STACK.indexOf("scrim") >= 0) { AFTER = function () { openPage("learn"); }; closeSheet(); } else openPage("learn"); },
  wn: function () { if (STACK.indexOf("scrim") >= 0) { AFTER = openWN; closeSheet(); } else openWN(); },
  wnok: function () { wnSeen(); render(); },
  lrn: function (v, el) { learnAct(v, el); },
  bench: function () { startBench(); },
  chal: function () { startChal(); },
  people: function () { openPeople(); },
  lists: function () { openLists(); },
  nums: function () { openNums(); },
  listcheck: function () { startListCheck(); },
  chalshare: function () { chalShare(); },
  bkup: function () { bkNow(false); },
  bkshare: function () { bkNow(true); },
  bklater: function () { bkLater(); }
};

/* tell the user, once, when a content fix changed their past answers */
function bootNotes() {
  var fx = BOOT_REP && BOOT_REP.fx; if (!fx || !fx.n) return;
  var t = [];
  if (fx.flip) t.push("בטענה אחת התשובה שהופיעה באפליקציה הייתה שגויה. היא תוקנה, והתשובות הקודמות שלכם עליה נבדקו מחדש.");
  if (fx.void) t.push("טענה אחת שהייתה דו־משמעית נוסחה מחדש, והתשובות הקודמות עליה כבר לא נספרות בכיול.");
  queueToast("edit", "תיקון בתוכן", t.join(" "));
}

function boot() {
  load(); gameInit(); applyTheme();
  if (window.matchMedia) { var mq = window.matchMedia("(prefers-color-scheme: light)"); var onMq = function () { if (ST.set.theme === "auto") { applyTheme(); render(); } }; if (mq.addEventListener) mq.addEventListener("change", onMq); else if (mq.addListener) mq.addListener(onMq); }
  try { history.replaceState({ l: "root" }, ""); } catch (e) { }
  document.addEventListener("click", function (e) {
    var tab = e.target.closest("[data-tab]"); if (tab) { if (STACK.length) return; setTab(tab.dataset.tab); return; }
    var g = e.target.closest(".chart [data-tip]"); if (g) { showTip(g); return; } else hideTips();
    var a = e.target.closest("[data-a]");
    if (a && a.isConnected && !a.closest(".layer") && !a.closest(".scrim") && ACT[a.dataset.a]) ACT[a.dataset.a](a.dataset.v, a);
  });
  /* progress groups: remember in memory which are open, so a re-render (theme change) keeps them; never saved */
  document.addEventListener("toggle", function (e) { var d = e.target; if (d && d.matches && d.matches("#view details[data-grp]")) { PROG_OPEN[d.dataset.grp] = d.open; hideTips(); } }, true);
  document.addEventListener("focusin", function (e) { var g = e.target.closest && e.target.closest(".chart [data-tip]"); if (g) showTip(g); });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && STACK.length) history.back(); });
  $("#readBody").addEventListener("click", lessonClick);
  $("#pageBody").addEventListener("click", pageClick);
  $("#playBody").addEventListener("click", function (e) { var s = e.target.closest("a.srcl[data-sc]"); if (s) learnSrc(s.dataset.sc); var r = e.target.closest("[data-rep]"); if (r) openReport(r.dataset.rep); });
  $("#readBody").addEventListener("scroll", readProgress, { passive: true });
  $("#sheet").addEventListener("click", sheetClick);
  $("#scrim").addEventListener("click", function (e) { if (e.target.id === "scrim") closeSheet(); });
  $$("[data-close]").forEach(function (b) { b.addEventListener("click", function () { history.back(); }); });
  watchMath($("#playBody")); watchMath($("#readBody")); watchMath($("#pageBody"));
  if (ST.chal && ST.chal.cur) chalFinalize();
  listsBoot();
  render();
  save(); storeBoot(); bootNotes();
  if ("serviceWorker" in navigator && /^https?:/.test(location.protocol)) window.addEventListener("load", function () { navigator.serviceWorker.register("./sw.js").catch(function () { }); });
}
boot();
