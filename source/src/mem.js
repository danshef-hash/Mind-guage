/* ============ memory drills ============ */
function memRec(key) { return ST.mem[key] || (ST.mem[key] = { best: 0, last: 0, h: [] }); }
function memList(key) { return ST.mem[key] || (ST.mem[key] = []); }
function pushCap(a, x, n) { a.push(x); if (a.length > (n || 60)) a.shift(); }

function distractor(el, secs, cb) {
  var n = rnd(11, 99), right = 0, tot = 0;
  el.innerHTML = kicker("time", "הסחה קצרה") + '<p class="inst">כדי שלא תחזרו על החומר בראש: האם המספר זוגי? (' + secs + ' שניות)</p>' +
    '<div class="parity"><div class="n" data-n>' + n + '</div><div class="tf"><button type="button" data-p="0">זוגי</button><button type="button" data-p="1">אי־זוגי</button></div></div><div class="countdown"><i></i></div>';
  var bar = el.querySelector(".countdown i"), nb = el.querySelector("[data-n]");
  bar.style.transition = "width " + secs + "s linear"; requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = "0%"; }); });
  el.querySelectorAll("[data-p]").forEach(function (b) {
    b.addEventListener("click", function () {
      var ok = (n % 2) === +b.dataset.p; tot++; if (ok) right++;
      b.classList.add(ok ? "ok" : "no"); setTimeout(function () { b.classList.remove("ok", "no"); }, 180);
      var m; do { m = rnd(11, 99); } while (m === n); n = m; nb.textContent = n; haptic("tap");
    });
  });
  later(function () { cb(right, tot); }, secs * 1000);
}
function mcqSeq(el, qs, head, onDone) {
  var i = 0, score = 0;
  function show() {
    if (!RUN) return;
    if (i >= qs.length) { onDone(score); return; }
    var q = qs[i], ord = shuffle(q.opts.map(function (_, k) { return k; }));
    el.innerHTML = head + '<div class="dotsrow" style="justify-content:flex-start;margin-bottom:12px">' + qs.map(function (_, k) { return '<i class="' + (k < i ? "on" : "") + '"></i>'; }).join("") + "</div>" + (q.pre || "") +
      '<p class="qtext sm">' + q.q + '</p><div class="opts" data-o>' + ord.map(function (oi, k) { return '<button class="opt" type="button" data-oi="' + oi + '"><span class="k">' + "אבגד"[k] + "</span><span>" + esc(q.opts[oi]) + "</span></button>"; }).join("") + "</div>";
    el.querySelectorAll("[data-oi]").forEach(function (b) {
      b.addEventListener("click", function () {
        var box = el.querySelector("[data-o]"); if (box.classList.contains("locked")) return; box.classList.add("locked");
        var c = +b.dataset.oi, ok = c === q.a; if (ok) score++; haptic(ok ? "good" : "bad");
        box.querySelectorAll("[data-oi]").forEach(function (x) { var oi = +x.dataset.oi; if (oi === q.a) x.classList.add("right"); else if (oi === c) x.classList.add("wrong"); });
        later(function () { i++; show(); }, ok ? 650 : 1500);
      });
    });
  }
  show();
}
/* open recall with self-rating, in place of choosing among four (December 2026): try to recall, show the answer, rate
   yourself, as in the spaced repetition and "לזכור אנשים". qs: [{ q (html), a (text) }]. onDone gets the score: 1 for
   "זכרתי", 1/2 for "בערך" */
var RECALL_G = [[0, "לא זכרתי"], [1, "בערך"], [2, "זכרתי"]];
function gradeRow(labels) { return '<div class="tf" style="grid-template-columns:repeat(3,1fr)">' + (labels || RECALL_G).map(function (g) { return '<button type="button" data-g="' + g[0] + '">' + g[1] + "</button>"; }).join("") + "</div>"; }
function recallSeq(el, qs, head, onDone) {
  var i = 0, score = 0;
  function show() {
    if (!RUN) return;
    if (i >= qs.length) { onDone(score); return; }
    var q = qs[i];
    el.innerHTML = head + '<div class="dotsrow" style="justify-content:flex-start;margin-bottom:12px">' + qs.map(function (_, k) { return '<i class="' + (k < i ? "on" : "") + '"></i>'; }).join("") + "</div>" +
      '<p class="qtext sm">' + q.q + '</p><p class="inst">נסו להיזכר בעצמכם, ורק אז הציגו את התשובה.</p><div data-f><div class="btn-row"><button class="btn wide soft" type="button" data-show>' + ic("eye") + "להציג תשובה</button></div></div>";
    el.querySelector("[data-show]").addEventListener("click", function () {
      var f = el.querySelector("[data-f]");
      f.innerHTML = '<div class="fb good recall-ans" style="border-color:var(--rule2)"><div class="ans" style="font-size:20px;margin:0">' + esc(q.a) + '</div></div><p class="inst" style="margin:14px 0 8px">כמה טוב זכרתם?</p>' + gradeRow();
      f.querySelectorAll("[data-g]").forEach(function (b) {
        b.addEventListener("click", function () { if (f.dataset.done) return; f.dataset.done = 1; var g = +b.dataset.g; score += g / 2; haptic(g === 2 ? "good" : g === 0 ? "bad" : "tap"); i++; show(); });
      });
    });
  }
  show();
}
function scTxt(sc) { return trimz(sc.toFixed(1)); }
function optsWith(correct, pool, n) { var o = [correct], rest = shuffle(pool.filter(function (x) { return x !== correct; })); for (var i = 0; o.length < n && i < rest.length; i++) if (o.indexOf(rest[i]) < 0) o.push(rest[i]); return { opts: o, a: 0 }; }
function resultHTML(big, lbl, extra) { return '<div class="result"><div class="big">' + big + '</div><div class="lbl">' + lbl + "</div></div>" + (extra || ""); }

/* ---------- digit span (forward / backward) ---------- */
function spanDrill(el, o, done) {
  /* o: {key, title, icon, start, gen(len) -> string, show(seq, cb), check(seq, input), unit, label, norm} */
  var rec = memRec(o.key), len = rec.last ? Math.max(o.min, rec.last - 1) : o.start, fails = 0, best = 0, trials = 0;
  var head = kicker(o.icon, o.title);
  function trial() {
    if (!RUN) return;
    trials++;
    var seq = o.gen(len);
    o.show(seq, head, function () { entry(seq); });
  }
  function entry(seq) {
    var val = "";
    el.innerHTML = head + '<p class="inst">' + o.ask + '</p><div class="entry" data-e><span class="ph">הקלידו כאן</span></div><div class="keypad">' +
      [1, 2, 3, 4, 5, 6, 7, 8, 9].map(function (d) { return '<button type="button" data-d="' + d + '">' + d + "</button>"; }).join("") +
      '<button type="button" class="fn" data-del>מחיקה</button><button type="button" data-d="0">0</button><button type="button" class="ok" data-ok>אישור</button></div>';
    var E = el.querySelector("[data-e]");
    function paint() { E.innerHTML = val ? val.split("").map(function (c, i) { return (o.groups && i && o.groups.indexOf(i) >= 0 ? " " : "") + c; }).join("") : '<span class="ph">הקלידו כאן</span>'; }
    el.querySelectorAll("[data-d]").forEach(function (b) { b.addEventListener("click", function () { if (val.length < 30) { val += b.dataset.d; paint(); haptic("tap"); } }); });
    el.querySelector("[data-del]").addEventListener("click", function () { val = val.slice(0, -1); paint(); });
    el.querySelector("[data-ok]").addEventListener("click", function () {
      if (!val) return;
      var ok = o.check(seq, val);
      if (ok) { best = Math.max(best, len); fails = 0; len++; } else fails++;
      haptic(ok ? "good" : "bad");
      el.innerHTML = head + '<div class="flash"><div>' + '<div class="w sm" style="color:' + (ok ? "var(--teal)" : "var(--coral)") + '">' + (ok ? "נכון" : "לא בדיוק") + "</div>" +
        (ok ? "<small>עוברים ל-" + len + " " + o.unit + "</small>" : '<small>הרצף היה <bdi class="ltr">' + seq.split("").join(" ") + "</bdi>" + (fails < 2 ? "<br>עוד ניסיון באותו אורך" : "") + "</small>") + "</div></div>";
      later(function () { if (fails >= 2 || len > o.max || trials > 24) end(); else trial(); }, ok ? 1100 : 2200);
    });
  }
  function end() {
    var span = best;
    rec.last = span || o.min; rec.best = Math.max(rec.best || 0, span); pushCap(rec.h, { v: span, t: Date.now() }); touchDay(); save();
    el.innerHTML = head + resultHTML(span || "—", o.label, '<div class="cmp"><div><b>' + (rec.best || "—") + '</b><span>השיא שלכם</span></div><div><b>' + o.norm + '</b><span>טווח נפוץ אצל מבוגרים</span></div></div><p class="note">' + o.note + "</p>") + contBtn();
    bindNext(el, function () { done({ k: "m", label: o.label, val: span ? span + " " + o.unit : "—" }); });
  }
  trial();
}
function genDigits(len) { var s = "", last = -1; while (s.length < len) { var d = rnd(0, 9); if (d !== last) { s += d; last = d; } } return s; }
function flashSeq(el, head, items, onMs, offMs, cb) {
  var i = 0;
  el.innerHTML = head + '<div class="flash"><div class="w num" data-w></div></div><div class="dotsrow">' + items.map(function () { return "<i></i>"; }).join("") + "</div>";
  var W = el.querySelector("[data-w]"), dots = el.querySelectorAll(".dotsrow i");
  function step() {
    if (i >= items.length) { later(cb, 350); return; }
    W.textContent = items[i]; W.style.animation = "none"; void W.offsetWidth; W.style.animation = ""; dots[i].classList.add("on");
    later(function () { W.textContent = ""; i++; later(step, offMs); }, onMs);
  }
  later(step, 600);
}
STEPS.digits = function (st, el, done) {
  function run(mode) {
    var back = mode === "b";
    spanDrill(el, {
      key: back ? "dsb" : "dsf", title: back ? "טווח ספרות, בסדר הפוך" : "טווח ספרות", icon: "digits", start: back ? 3 : 4, min: back ? 2 : 3, max: back ? 12 : 16, unit: "ספרות",
      gen: genDigits, show: function (seq, head, cb) { flashSeq(el, head, seq.split(""), 850, 220, cb); },
      ask: back ? "הקלידו את הספרות <b>בסדר הפוך</b>: מהאחרונה לראשונה." : "הקלידו את הספרות בסדר שבו הופיעו.",
      check: function (seq, v) { return v === (back ? seq.split("").reverse().join("") : seq); },
      label: back ? "ספרות בסדר הפוך" : "ספרות קדימה", norm: back ? "4–6" : "6–8",
      note: back ? "בסדר הפוך צריך גם להחזיק וגם לסדר מחדש, ולכן הטווח קצר יותר. טיפ: חלקו את הרצף לגושים של שתיים או שלוש, והפכו כל גוש." : "שיפור בתרגיל הזה הוא בעיקר שיפור בתרגיל עצמו. מה שכן עובר למצבים אמיתיים הוא האסטרטגיה: לקבץ לגושים ולחזור בשקט."
    }, done);
  }
  if (st.mode) { run(st.mode); return; }
  var f = memRec("dsf"), b = memRec("dsb");
  el.innerHTML = kicker("digits", "טווח ספרות") + '<p class="qtext sm">ספרות יופיעו אחת אחרי השנייה. אחר כך תקלידו אותן. בכל הצלחה הרצף מתארך באחת, ושתי טעויות באותו אורך מסיימות.</p><p class="inst">זו מדידה, ולא אימון: היא מראה איפה אתם עומדים. מדידה אחת בחודש מספיקה.</p>' +
    '<div class="rows"><button class="row" type="button" data-m="f"><span class="ic">' + ic("digits") + '</span><span class="tx"><b>קדימה</b><span>לחזור על הספרות באותו סדר' + (f.best ? ". שיא: " + f.best : "") + '</span></span>' + ic("chev", "chev") + '</button>' +
    '<button class="row" type="button" data-m="b"><span class="ic">' + ic("srs") + '</span><span class="tx"><b>בסדר הפוך</b><span>מהספרה האחרונה לראשונה' + (b.best ? ". שיא: " + b.best : "") + '</span></span>' + ic("chev", "chev") + "</button></div>";
  el.querySelectorAll("[data-m]").forEach(function (x) { x.addEventListener("click", function () { run(x.dataset.m); }); });
};
STEPS.chunk = function (st, el, done) {
  var groups = [];
  spanDrill(el, {
    key: "chunk", title: "מספרים ארוכים בגושים", icon: "chunk", start: 8, min: 6, max: 24, unit: "ספרות",
    gen: function (len) {
      var s = genDigits(len); groups = []; var i = 0;
      while (i < len) { var g = len - i <= 4 ? len - i : (Math.random() < .6 ? 3 : 4); if (len - i - g === 1) g--; i += g; if (i < len) groups.push(i); }
      return s;
    },
    show: function (seq, head, cb) {
      var txt = seq.split("").map(function (c, i) { return (groups.indexOf(i) >= 0 ? " " : "") + c; }).join(""), ms = Math.round(seq.length * 750);
      el.innerHTML = head + '<p class="inst">המספר יוצג ' + (ms / 1000).toFixed(1).replace(".0", "") + ' שניות. חפשו משמעות בכל גוש.</p><div class="flash"><div class="w num" style="font-size:' + (seq.length > 14 ? 30 : seq.length > 10 ? 38 : 46) + 'px;letter-spacing:2px;word-spacing:14px">' + txt + '</div></div><div class="countdown"><i></i></div>';
      var bar = el.querySelector(".countdown i"); bar.style.transition = "width " + ms + "ms linear"; requestAnimationFrame(function () { requestAnimationFrame(function () { bar.style.width = "0%"; }); });
      later(cb, ms);
    },
    get groups() { return groups; },
    ask: "הקלידו את כל המספר.",
    check: function (seq, v) { return v === seq; },
    label: "ספרות במספר ארוך", norm: "8–12",
    note: "בלי גושים, זיכרון העבודה מחזיק כ-4 יחידות. עם גושים, כל יחידה יכולה להכיל 3–4 ספרות. חפשו שנים, דפוסים ומספרים מוכרים."
  }, done);
};
STEPS.grid = function (st, el, done) {
  var rec = memRec("grid"), len = rec.last ? Math.max(2, rec.last - 1) : 3, fails = 0, best = 0, trials = 0, head = kicker("grid", "רצף מיקומים");
  function cells() { var s = ""; for (var i = 0; i < 16; i++) s += '<button type="button" data-c="' + i + '" aria-label="משבצת ' + (i + 1) + '"></button>'; return s; }
  function trial() {
    if (!RUN) return; trials++;
    var seq = [], last = -1; while (seq.length < len) { var c = rnd(0, 15); if (c !== last) { seq.push(c); last = c; } }
    el.innerHTML = head + '<p class="inst">צפו ברצף, ואז הקישו על המשבצות באותו סדר. (' + len + ")</p>" + '<div class="g4 wait">' + cells() + "</div>";
    var B = el.querySelectorAll("[data-c]"), i = 0;
    function flash() {
      if (i >= seq.length) { later(input, 300); return; }
      var b = B[seq[i]]; b.classList.add("lit");
      later(function () { b.classList.remove("lit"); i++; later(flash, 230); }, 600);
    }
    function input() {
      el.querySelector(".g4").classList.remove("wait"); el.querySelector(".inst").textContent = "עכשיו אתם: הקישו לפי הסדר.";
      var pos = 0;
      B.forEach(function (b) {
        b.addEventListener("click", function () {
          if (el.querySelector(".g4").classList.contains("wait")) return;
          var c = +b.dataset.c;
          if (c === seq[pos]) { b.classList.add("tap"); setTimeout(function () { b.classList.remove("tap"); }, 220); pos++; haptic("tap"); if (pos === seq.length) res(true); }
          else { b.classList.add("bad"); B[seq[pos]].classList.add("lit"); res(false); }
        });
      });
      function res(ok) {
        el.querySelector(".g4").classList.add("wait");
        if (ok) { best = Math.max(best, len); fails = 0; len++; } else fails++;
        haptic(ok ? "good" : "bad");
        el.querySelector(".inst").innerHTML = ok ? '<b style="color:var(--teal)">נכון.</b> הרצף הבא ארוך יותר.' : '<b style="color:var(--coral)">לא בדיוק.</b>' + (fails < 2 ? " עוד ניסיון באותו אורך." : "");
        later(function () { if (fails >= 2 || len > 12 || trials > 24) end(); else trial(); }, ok ? 900 : 1700);
      }
    }
    later(flash, 700);
  }
  function end() {
    rec.last = best || 2; rec.best = Math.max(rec.best || 0, best); pushCap(rec.h, { v: best, t: Date.now() }); touchDay(); save();
    el.innerHTML = head + resultHTML(best || "—", "מיקומים ברצף", '<div class="cmp"><div><b>' + (rec.best || "—") + '</b><span>השיא שלכם</span></div><div><b>5–7</b><span>טווח נפוץ אצל מבוגרים</span></div></div><p class="note">זה החלק ה״חזותי־מרחבי״ של זיכרון העבודה. טיפ: נסו לראות את הרצף כצורה או כמסלול, ולא כנקודות נפרדות.</p>') + contBtn();
    bindNext(el, function () { done({ k: "m", label: "רצף מיקומים", val: best ? best + " משבצות" : "—" }); });
  }
  trial();
};

/* ---------- words with self-prediction ---------- */
/* List length adapts like a staircase: 9 to 21 words, in steps of 3.
   Up after two lists in a row at the current length with at least 80% recalled; down after a list with 40% or less. */
var WORDS_MIN = 9, WORDS_MAX = 21;
function wordsLen() {
  var L = memList("words"), last = L[L.length - 1];
  if (!last) return 12;
  var cur = clamp(last.n || 12, WORDS_MIN, WORDS_MAX), prev = L[L.length - 2], r = last.g / cur;
  if (r <= .4) return Math.max(WORDS_MIN, cur - 3);
  if (r >= .8 && prev && (prev.n || 12) === cur && prev.g / cur >= .8) return Math.min(WORDS_MAX, cur + 3);
  return cur;
}
STEPS.words = function (st, el, done) {
  var N = wordsLen(), words = sample(NOUNS, N), pred = null, head = kicker("words", "רשימת מילים"), opts = [];
  for (var k = 0; k <= N; k++) opts.push(k);
  el.innerHTML = head + '<p class="qtext sm">' + N + ' מילים יופיעו אחת אחרי השנייה. אחר כך תנסו להיזכר בהן.</p>' +
    (N !== 12 ? '<p class="inst">אורך הרשימה מתעדכן לפי התוצאות האחרונות שלכם: כשאתם זוכרים כמעט הכול היא מתארכת, וכשקשה היא מתקצרת.</p>' : "") +
    '<p class="inst">טיפ: חברו את המילים לסיפור, או הניחו אותן לאורך מסלול בבית.</p>' +
    '<div class="conf"><h4>לפני שמתחילים: כמה מילים תזכרו?</h4><div class="cg" style="grid-template-columns:repeat(' + (N > 12 ? 8 : 7) + ',1fr)">' + opts.map(function (n) { return '<button type="button" data-n="' + n + '" style="min-height:50px"><b>' + n + "</b></button>"; }).join("") + "</div></div>";
  el.querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { pred = +b.dataset.n; haptic("tap"); study(); }); });
  function study() {
    var i = 0;
    el.innerHTML = head + '<div class="flash"><div class="w" data-w></div></div><div class="dotsrow">' + words.map(function () { return "<i></i>"; }).join("") + "</div>";
    var W = el.querySelector("[data-w]"), dots = el.querySelectorAll(".dotsrow i");
    function step() {
      if (i >= words.length) { later(function () { distractor(el, 15, recall); }, 300); return; }
      W.textContent = words[i]; W.style.animation = "none"; void W.offsetWidth; W.style.animation = ""; dots[i].classList.add("on");
      later(function () { i++; step(); }, 2300);
    }
    later(step, 500);
  }
  function recall() {
    el.innerHTML = head + '<p class="qtext sm">עכשיו נסו להיזכר בכמה שיותר מילים.</p><p class="inst">אמרו אותן בקול או כתבו על דף, בלי להציץ. אין הגבלת זמן. כשסיימתם, לחצו על הכפתור.</p>' + contBtn("סיימתי להיזכר");
    bindNext(el, check);
  }
  function check() {
    var got = {};
    el.innerHTML = head + '<p class="qtext sm">סמנו את המילים שנזכרתם בהן לפני שראיתם את הרשימה.</p><p class="inst">כנות היא כל העניין: הנתון הזה משמש לכיול של הזיכרון שלכם.</p><div class="wgrid">' +
      shuffle(words).map(function (w) { return '<button type="button" aria-pressed="false" data-w="' + esc(w) + '">' + esc(w) + "</button>"; }).join("") + "</div>" + contBtn("לסיכום");
    el.querySelectorAll("[data-w]").forEach(function (b) { b.addEventListener("click", function () { var on = b.getAttribute("aria-pressed") !== "true"; b.setAttribute("aria-pressed", on ? "true" : "false"); if (on) got[b.dataset.w] = 1; else delete got[b.dataset.w]; haptic("tap"); }); });
    bindNext(el, function () { fin(Object.keys(got).length); });
  }
  function fin(g) {
    pushCap(ST.meta, { k: "words", p: pred, g: g, n: N, t: Date.now() }, 200); pushCap(memList("words"), { g: g, p: pred, n: N, t: Date.now() }); touchDay(); save();
    var nx = wordsLen();
    var d = pred - g;
    el.innerHTML = head + resultHTML(g + "<small style='font-size:22px;color:var(--mute)'> / " + N + "</small>", "מילים שנזכרתם בהן", '<div class="cmp"><div><b>' + pred + '</b><span>ניבאתם</span></div><div><b>' + g + "</b><span>בפועל</span></div></div>" +
      '<div class="insight">' + (d === 0 ? "ניבוי מדויק: יש לכם תחושה טובה של מה שהזיכרון שלכם יכול." : d > 0 ? "ניבאתם " + plural(d, "מילה אחת יותר", "מילים יותר") + " ממה שזכרתם. זה ביטחון יתר בזיכרון, והוא נפוץ מאוד: בזמן הלמידה הכול מרגיש מוכר." : "זכרתם " + plural(-d, "מילה אחת יותר", "מילים יותר") + " ממה שניבאתם. הזיכרון שלכם טוב יותר ממה שאתם חושבים.") +
      (N === 12 ? " בלי טכניקה, רוב המבוגרים נזכרים בכ-5 עד 8 מילים מתוך 12. עם שיטת המקומות או סיפור, אפשר להגיע לרוב הרשימה." : " ככל שהרשימה ארוכה יותר, קשה יותר להחזיק אותה בלי טכניקה, ושיטת המקומות או סיפור עוזרים יותר.") +
      (nx !== N ? " בפעם הבאה הרשימה תהיה של <b>" + nx + "</b> מילים." : "") + "</div>") + contBtn();
    bindNext(el, function () { done({ k: "m", label: "מילים שנזכרתם", val: g + " מתוך " + N + " (ניבאתם " + pred + ")" }); });
  }
};

/* ---------- story (read now, questions later) ---------- */
STEPS.storyRead = function (st, el, done) {
  var S = STORIES[st.s], head = kicker("story", "סיפור קצר");
  RUN.ctx.storyT = Date.now();
  el.innerHTML = head + '<p class="inst">קראו בתשומת לב. השאלות יגיעו ' + (st.later ? "בסוף האימון" : "אחרי הפסקה קצרה") + ', בלי אפשרות לחזור לסיפור.</p><div class="story"><h3>' + esc(S.t) + "</h3>" + esc(S.x) + "</div>" + '<div class="btn-row"><button class="btn wide" data-next type="button" disabled>קראתי</button></div>';
  var b = el.querySelector("[data-next]");
  later(function () { b.disabled = false; }, 8000);
  b.addEventListener("click", function () { if (st.later) done(); else distractor(el, 25, function () { done(); }); }, { once: true });
};
STEPS.storyQ = function (st, el, done) {
  var S = STORIES[st.s], head = kicker("story", "שאלות על ״" + esc(S.t) + "״");
  var mins = RUN.ctx.storyT ? Math.round((Date.now() - RUN.ctx.storyT) / 60000) : 0;
  var qs = S.q.map(function (q) { return { q: esc(q[0]), opts: q[1], a: q[2] }; });
  mcqSeq(el, qs, head, function (sc) {
    pushCap(memList("story"), { g: sc, n: qs.length, m: mins, t: Date.now() }); touchDay(); save();
    el.innerHTML = head + resultHTML(sc + "<small style='font-size:22px;color:var(--mute)'> / " + qs.length + "</small>", "פרטים שזכרתם" + (mins >= 2 ? ", אחרי כ-" + mins + " דקות" : ""), '<p class="note">פרטים כמו מספרים, ימים וצבעים נשכחים מהר יותר מהעלילה. כשקוראים משהו חשוב, כדאי לעצור ולשאול ״מה הפרטים שאצטרך?״, ולקשר אותם זה לזה.</p>') + contBtn();
    bindNext(el, function () { done({ k: "m", label: "פרטים מהסיפור", val: sc + " מתוך " + qs.length }); });
  });
};

/* ---------- what you remember of what you read (in place of the stories) ----------
   A short useful text, a break, then open recall: the point in one sentence of your own, the why, and the detail that
   matters. Each is shown after you try, and rated by you. */
STEPS.readText = function (st, el, done) {
  var R = READS[st.r], head = kicker("story", "טקסט קצר");
  RUN.ctx.readT = Date.now();
  el.innerHTML = head + '<p class="inst">קראו בתשומת לב. ' + (st.later ? "בסוף האימון" : "אחרי הפסקה קצרה") + ' תנסו להיזכר בעיקר, בלמה ובפרט שחשוב, בלי לחזור לטקסט.</p><div class="story read"><small class="rk">' + esc(READ_KINDS[R.k]) + "</small><h3>" + esc(R.t) + "</h3>" + esc(R.x) + "</div>" +
    '<div class="btn-row"><button class="btn wide" type="button" data-next disabled>קראתי</button></div>';
  var b = el.querySelector("[data-next]");
  later(function () { b.disabled = false; }, 8000);
  b.addEventListener("click", function () { if (st.later) done(); else distractor(el, 25, function () { done(); }); }, { once: true });
};
STEPS.readQ = function (st, el, done) {
  var R = READS[st.r], head = kicker("story", "מה זוכרים מ״" + esc(R.t) + "״"), g = [], mins = RUN.ctx.readT ? Math.round((Date.now() - RUN.ctx.readT) / 60000) : 0;
  var parts = [{ q: "מה העיקר כאן? כתבו משפט אחד, במילים שלכם.", a: R.g, gist: 1 }, { q: R.w[0], a: R.w[1] }, { q: R.d[0], a: R.d[1] }], i = 0;
  function show() {
    if (!RUN) return;
    if (i >= parts.length) return end();
    var P = parts[i];
    el.innerHTML = head + '<div class="dotsrow" style="justify-content:flex-start;margin-bottom:12px">' + parts.map(function (_, k) { return '<i class="' + (k < i ? "on" : "") + '"></i>'; }).join("") + "</div>" +
      '<p class="lab-s">' + (P.gist ? "העיקר" : i === 1 ? "הלמה" : "הפרט שחשוב") + '</p><p class="qtext sm">' + esc(P.q) + "</p>" +
      (P.gist ? '<textarea class="ftext" rows="3" data-gist placeholder="במשפט אחד" aria-label="העיקר במשפט אחד"></textarea>' : '<p class="inst">נסו להיזכר בעצמכם, ורק אז הציגו את התשובה.</p>') +
      '<div data-f><div class="btn-row"><button class="btn wide soft" type="button" data-show>' + ic("eye") + (P.gist ? "להשוות לעיקר" : "להציג תשובה") + "</button></div></div>";
    el.querySelector("[data-show]").addEventListener("click", function () {
      var ta = el.querySelector("[data-gist]"); if (ta) ta.readOnly = true;
      var f = el.querySelector("[data-f]");
      f.innerHTML = '<div class="fb good recall-ans" style="border-color:var(--rule2)">' + (P.gist ? '<div class="s" style="margin:0 0 4px">העיקר, במשפט אחד</div>' : "") + '<p style="margin:0">' + esc(P.a) + '</p></div><p class="inst" style="margin:14px 0 8px">' + (P.gist ? "כמה קרוב היה המשפט שלכם?" : "כמה טוב זכרתם?") + "</p>" +
        gradeRow(P.gist ? [[0, "רחוק"], [1, "חלקית"], [2, "תפסתי"]] : null);
      f.querySelectorAll("[data-g]").forEach(function (b) {
        b.addEventListener("click", function () { if (f.dataset.done) return; f.dataset.done = 1; g.push(+b.dataset.g); haptic("tap"); i++; show(); });
      });
    });
  }
  function end() {
    var sc = sum(g) / 2;
    pushCap(memList("read"), { g: sc, n: 3, id: R.id, m: mins, t: Date.now() }); touchDay(); save();
    el.innerHTML = head + resultHTML(scTxt(sc) + "<small style='font-size:22px;color:var(--mute)'> / 3</small>", "מה שנזכרתם" + (mins >= 2 ? ", אחרי כ-" + mins + " דקות" : ""),
      '<p class="note">' + (g[0] < 2 ? "את העיקר כדאי לנסח לעצמכם כבר בזמן הקריאה: ״מה הטקסט הזה רוצה שאדע?״. " : "") + "שליפה פתוחה, שבה מנסים להיזכר לפני שרואים את התשובה, מחזקת את הזיכרון יותר מבחירה מתוך אפשרויות, במיוחד כשמקבלים משוב אחריה.</p>") + contBtn();
    bindNext(el, function () { done({ k: "m", label: "מה שנזכרתם מהטקסט", val: scTxt(sc) + " מתוך 3" }); });
  }
  show();
};

/* ---------- pegs ---------- */
STEPS.pegs = function (st, el, done) {
  var items = sample(NOUNS, 10), head = kicker("pegs", "שיטת היתדות"), i = 0;
  el.innerHTML = head + '<p class="qtext sm">לכל מספר יש תמונה קבועה. תלו על כל תמונה את הפריט שיופיע לידה.</p><div class="peg-list">' + PEGS.map(function (p, k) { return "<div><b>" + (k + 1) + "</b>" + esc(p[0]) + "</div>"; }).join("") + '</div><p class="note">כדאי לעבור על השיעור ״יתדות, סיפורים ושמות״ לפני הפעם הראשונה.</p>' + contBtn("אני מכיר את היתדות, להתחיל");
  bindNext(el, card);
  function card() {
    if (i >= items.length) { distractor(el, 15, quiz); return; }
    var pg = PEGS[i];
    el.innerHTML = head + '<div class="dotsrow" style="margin-bottom:4px">' + items.map(function (_, k) { return '<i class="' + (k <= i ? "on" : "") + '"></i>'; }).join("") + '</div><div class="flash"><div><div class="w num" style="font-size:56px">' + (i + 1) + '</div><div class="w" style="margin-top:4px">' + esc(items[i]) + '</div><small>היתד: ' + esc(pg[0]) + ". דמיינו " + esc(pg[0]) + " ו" + esc(items[i]) + " בתמונה אחת, חיה ומוגזמת.</small></div></div>" + contBtn(i < 9 ? "הבא" : "סיימתי");
    var t = later(function () { i++; card(); }, 7000);
    bindNext(el, function () { clearTimeout(t); i++; card(); });
  }
  function quiz() {
    var idx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]), qs = [];
    idx.slice(0, 4).forEach(function (k) { qs.push({ q: "מה היה במקום " + (k + 1) + "?", a: items[k] }); });
    idx.slice(4, 6).forEach(function (k) { qs.push({ q: "באיזה מקום היה ״" + esc(items[k]) + "״?", a: "במקום " + (k + 1) + " (" + PEGS[k][0] + ")" }); });
    recallSeq(el, qs, head, function (sc) {
      pushCap(memList("pegs"), { g: sc, n: qs.length, r: 1, t: Date.now() }); touchDay(); save();
      el.innerHTML = head + resultHTML(scTxt(sc) + "<small style='font-size:22px;color:var(--mute)'> / " + qs.length + "</small>", "מה ששלפתם מהזיכרון", '<p class="note">היתרון של יתדות: אפשר לשלוף ישירות לפי מספר. בהתחלה זה איטי. אחרי כמה תרגולים התמונות נבנות כמעט מעצמן.</p>') + contBtn();
      bindNext(el, function () { done({ k: "m", label: "יתדות", val: scTxt(sc) + " מתוך " + qs.length }); });
    });
  }
};

/* ---------- memory palace ---------- */
function loci() { return ST.set.loci && ST.set.loci.length === 10 ? ST.set.loci : LOCI; }
STEPS.palace = function (st, el, done) {
  var items = sample(NOUNS, 10), head = kicker("palace", "ארמון זיכרון"), i = 0;
  function intro() {
    var L = loci();
    el.innerHTML = head + '<p class="qtext sm">10 פריטים יונחו לאורך מסלול בבית. דמיינו כל פריט בתחנה שלו, בתמונה חיה ומוגזמת.</p><div class="peg-list">' + L.map(function (p, k) { return "<div><b>" + (k + 1) + "</b>" + esc(p) + "</div>"; }).join("") +
      '</div><button class="link" type="button" data-ed>' + ic("edit") + ' להתאים את המסלול לבית שלי</button>' + contBtn("להתחיל");
    el.querySelector("[data-ed]").addEventListener("click", function () { openLociSheet(intro); });
    bindNext(el, card);
  }
  function card() {
    var L = loci();
    if (i >= items.length) { distractor(el, 15, quiz); return; }
    el.innerHTML = head + '<div class="dotsrow" style="margin-bottom:4px">' + items.map(function (_, k) { return '<i class="' + (k <= i ? "on" : "") + '"></i>'; }).join("") + '</div><div class="flash"><div><small style="margin:0 0 6px">תחנה ' + (i + 1) + "</small><div class=\"w sm\">" + esc(L[i]) + '</div><div class="w" style="margin-top:10px;color:var(--brass2)">' + esc(items[i]) + "</div><small>מה קורה ל" + esc(items[i]) + " ב" + esc(L[i]) + "? תנו לזה תנועה, צליל או ריח.</small></div></div>" + contBtn(i < 9 ? "הבא" : "סיימתי");
    var t = later(function () { i++; card(); }, 8000);
    bindNext(el, function () { clearTimeout(t); i++; card(); });
  }
  function quiz() {
    var L = loci(), idx = shuffle([0, 1, 2, 3, 4, 5, 6, 7, 8, 9]).slice(0, 6), qs = idx.map(function (k) { return { q: "מה היה ב" + esc(L[k]) + "? (תחנה " + (k + 1) + ")", a: items[k] }; });
    recallSeq(el, qs, head, function (sc) {
      pushCap(memList("palace"), { g: sc, n: qs.length, r: 1, t: Date.now() }); touchDay(); save();
      el.innerHTML = head + resultHTML(scTxt(sc) + "<small style='font-size:22px;color:var(--mute)'> / " + qs.length + "</small>", "מה ששלפתם מהזיכרון", '<p class="note">נסו עכשיו ללכת במסלול בדמיון מההתחלה ועד הסוף, ולהיזכר בכל עשרת הפריטים לפי הסדר. אחרי כמה ימים של תרגול, זה נעשה מהיר באופן מפתיע.</p>') + contBtn();
      bindNext(el, function () { done({ k: "m", label: "ארמון זיכרון", val: scTxt(sc) + " מתוך " + qs.length }); });
    });
  }
  intro();
};

/* ---------- yesterday's pairs ---------- */
STEPS.pairsRecall = function (st, el, done) {
  var pend = ST.pending; if (!pend) { done(); return; }
  var hrs = Math.round((Date.now() - pend.t) / 3600000), seconds = pend.pairs.map(function (p) { return p[1]; }), head = kicker("srs", "שליפה מהאימון הקודם");
  var qs = shuffle(pend.pairs).map(function (p) { return { q: "מה היה הזוג של <b>״" + esc(p[0]) + "״</b>?", a: p[1] }; });
  el.innerHTML = head + '<p class="qtext sm">באימון הקודם, לפני כ-' + (hrs >= 24 ? Math.round(hrs / 24) + " " + (Math.round(hrs / 24) === 1 ? "יום" : "ימים") : hrs + " שעות") + ', שיננתם ' + pend.pairs.length + ' זוגות מילים. בואו נראה מה נשאר.</p><p class="inst">זו שליפה אחרי זמן: הסוג שבונה זיכרון לטווח ארוך.</p>' + contBtn("להתחיל");
  bindNext(el, function () {
    recallSeq(el, qs, head, function (sc) {
      pushCap(memList("pairs"), { g: sc, n: qs.length, h: hrs, r: 1, t: Date.now() }); ST.pending = null; touchDay(); save();
      el.innerHTML = head + resultHTML(scTxt(sc) + "<small style='font-size:22px;color:var(--mute)'> / " + qs.length + "</small>", "זוגות שזכרתם אחרי " + (hrs >= 24 ? Math.round(hrs / 24) + " " + (Math.round(hrs / 24) === 1 ? "יום" : "ימים") : hrs + " שעות"), '<p class="note">זוגות שקישרתם בתמונה חיה נשארים הרבה יותר מזוגות ששיננתם בחזרה. אם שכחתם, זה בדיוק המידע שעוזר: בפעם הבאה, השקיעו עוד שנייה בתמונה.</p>') + contBtn();
      bindNext(el, function () { done({ k: "m", label: "זוגות מהאימון הקודם", val: scTxt(sc) + " מתוך " + qs.length }); });
    });
  });
};
STEPS.pairsLearn = function (st, el, done) {
  var w = sample(NOUNS, 12), pairs = [0, 1, 2, 3, 4, 5].map(function (i) { return [w[i * 2], w[i * 2 + 1]]; }), head = kicker("srs", "זוגות לאימון הבא");
  el.innerHTML = head + '<p class="qtext sm">שננו את ששת הזוגות. באימון הבא (אחרי 6 שעות לפחות) תתבקשו להשלים אותם.</p><p class="inst">לכל זוג, דמיינו את שני הדברים נפגשים בתמונה מצחיקה. למשל: ״פיל שמנגן בגיטרה״.</p>' +
    pairs.map(function (p) { return '<div class="pair"><span>' + esc(p[0]) + "</span><i></i><span>" + esc(p[1]) + "</span></div>"; }).join("") + '<div class="btn-row"><button class="btn wide" data-next type="button" disabled>שיננתי</button></div>';
  var b = el.querySelector("[data-next]"); later(function () { b.disabled = false; }, 10000);
  b.addEventListener("click", function () { ST.pending = { pairs: pairs, t: Date.now() }; save(); done({ k: "m", label: "זוגות לאימון הבא", val: "6 זוגות נשמרו" }); }, { once: true });
};
