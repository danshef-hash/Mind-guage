/* ============ runner ============ */
var RUN = null, STEPS = {};
function startRun(o) {
  RUN = { title: o.title, steps: o.steps, i: -1, res: [], kind: o.kind || "practice", again: o.again || null, ctx: o.ctx || {}, tok: 0, timers: [] };
  $("#playTtl").textContent = o.title;
  learnRunStart();
  openLayer("play");
  nextStep();
}
function later(fn, ms) { var tok = RUN && RUN.tok; var id = setTimeout(function () { if (RUN && RUN.tok === tok) fn(); }, ms); if (RUN) RUN.timers.push(id); return id; }
function alive(tok) { return RUN && RUN.tok === tok; }
function clearTimers() { if (!RUN) return; RUN.timers.forEach(clearTimeout); RUN.timers = []; }
function nextStep(r) {
  if (!RUN) return;
  if (r) (Array.isArray(r) ? r : [r]).forEach(function (x) { RUN.res.push(x); });
  if (r) (Array.isArray(r) ? r : [r]).forEach(function (x) { if (x && x.k === "m") award(25 + (x.xp || 0)); });
  clearTimers(); RUN.tok++; RUN.i++; LAST_CP = null; learnRunStep();
  var total = RUN.steps.length;
  $("#playBar").style.width = Math.round(Math.min(RUN.i, total) / total * 100) + "%";
  $("#playCnt").textContent = RUN.i < total ? (RUN.i + 1) + "/" + total : "";
  var body = $("#playBody"); body.scrollTop = 0;
  body.innerHTML = '<div class="in" id="stepIn"></div>';
  if (RUN.i >= total) { finishRun(); return; }
  var st = RUN.steps[RUN.i];
  try { STEPS[st.type](st, $("#stepIn"), nextStep); } catch (e) { console.error(e); nextStep(); }
}
function exitRun() { clearTimers(); if (RUN) { if (RUN.kind === "chal") chalFinalize(); RUN.tok++; save(); } RUN = null; }

/* ============ shared bits ============ */
function kicker(icon, text) { return '<div class="kicker">' + ic(icon) + "<span>" + text + "</span></div>"; }
var CONF2 = [[.5, "50%", "ניחוש"], [.6, "60%", "נטייה"], [.7, "70%", "די בטוח"], [.8, "80%", "בטוח"], [.9, "90%", "בטוח מאוד"], [.99, "99%", "כמעט ודאי"]];
function confSet(n) { if (n <= 2) return CONF2; return [[1 / n, Math.round(100 / n) + "%", "ניחוש"], [.5, "50%", "נטייה"], [.7, "70%", "בטוח"], [.9, "90%", "מאוד"], [.99, "99%", "ודאי"]]; }
function confHTML(n, mir) {
  var set = confSet(n), hasM = mir && Object.keys(mir).length;
  return '<div class="conf"><h4>כמה אתם בטוחים בתשובה?</h4><div class="cg' + (set.length === 5 ? " c5" : "") + '">' +
    set.map(function (c, i) { var m = hasM && mir[c[0]]; return '<button type="button" data-ci="' + i + '"><b class="ltr">' + c[1] + "</b><small>" + c[2] + "</small>" + (hasM ? '<em class="mir">' + (m ? "צדקתם <bdi>" + pct(m.acc) + "</bdi>" : "&nbsp;") + "</em>" : "") + "</button>"; }).join("") + "</div>" +
    (hasM ? '<p class="mir-note">מתחת לכל רמה: כמה צדקתם בה עד עכשיו. מכויל זה כשהמספרים קרובים לאחוז שמעליהם.</p>' : "") + "</div>";
}
function fbHTML(ok, title, sub, body, extra) {
  var chip = LAST_CP != null ? ptsChip(LAST_CP) : ""; LAST_CP = null;
  return '<div class="fb ' + (ok ? "good" : "bad") + '"><div class="v">' + ic(ok ? "check" : "x") + "<span>" + title + "</span>" + chip + "</div>" + (sub ? '<div class="s">' + sub + "</div>" : "") + (extra || "") + (body ? "<p>" + body + "</p>" : "") + "</div>";
}
function contBtn(label) { return '<div class="btn-row"><button class="btn wide" data-next type="button">' + (label || "המשך") + "</button></div>"; }
function bindNext(el, fn) { var b = el.querySelector("[data-next]"); if (b) { b.addEventListener("click", fn, { once: true }); setTimeout(function () { b.scrollIntoView({ behavior: "smooth", block: "nearest" }); }, 60); } }
function brierTxt(p, ok) { var d = p - (ok ? 1 : 0); return "ציון Brier לשאלה: <b class='ltr'>" + (d * d).toFixed(2) + "</b> (נמוך יותר = טוב יותר)"; }

/* ---------- a knowledge question met before (rpSeen, core.js) ----------
   Whether a question repeats is decided once, when it is first shown, from the answers given before it. A repeat says so
   under the heading, and until it is answered offers "I remember the answer from last time": another question of the same
   kind, with no score. A question shown for the first time never offers it, so there is no skipping what one knows.
   The monthly check has its own reserve and never repeats. Pastcasting keeps its own button for remembering the outcome. */
var RP_BANK_OF = { rng: "r", mcq: "r", spies: "r", bin: "b", past: "pc", fermi: "f" };
function rpMark(st, bank) {
  if (st.rp == null) st.rp = !st.bm && st.i != null && rpSeen(bank, st.i) ? 1 : 0;
  return !!st.rp;
}
function rpDecorate(st, el, done) {
  if (!st.rp) return;
  var k = el.querySelector(".kicker");
  if (k) k.insertAdjacentHTML("afterend", '<p class="rptag" data-rptag>' + ic("srs") + "<span>שאלה שחוזרת: התשובה לא נספרת במדדי הכיול</span></p>");
  if (st.type === "past") return;
  el.insertAdjacentHTML("beforeend", '<div class="rpnote" data-rpnote><p>כבר עניתם על השאלה הזו בעבר. אם אתם זוכרים מה הייתה התשובה, עדיף לדלג: תגיע שאלה אחרת, בלי ניקוד.</p>' +
    '<button class="btn ghost wide" type="button" data-rpskip>' + ic("srs") + "אני זוכר/ת את התשובה מהפעם הקודמת</button></div>");
  el.querySelector("[data-rpskip]").addEventListener("click", function () { rpSkip(st, el, done); });
}
/* once the question is answered, skipping is no longer offered */
function rpDone(el) { var n = el.querySelector("[data-rpnote]"); if (n) n.remove(); }
/* the same kind of question with another item: first one never answered, otherwise any other one */
function rpNext(st) {
  var bank = RP_BANK_OF[st.type], i0 = st.i, more = st.type === "mcq" ? mcqOK : null;
  if (!bank) return null;
  function okAny(x) { return x !== i0 && (!more || more(x)); }
  function okNew(x) { return okAny(x) && !rpSeen(bank, x); }
  function one(f) { return bank === "r" || bank === "b" ? pickBank(bank, 1, f)[0] : pickFrom(bank, bank === "pc" ? PAST.length : FERMI.length, 1, f)[0]; }
  var nx = one(okNew); if (nx == null) nx = one(okAny);
  if (nx == null) return null;
  var o = {}; for (var key in st) o[key] = st[key];
  o.i = nx; o.rp = null; o.alt = (st.alt || 0) + 1;
  return o;
}
function rpSkip(st, el, done) {
  if (el.dataset.done) return;
  ST.rpk = (ST.rpk || 0) + 1; save(); haptic("tap");
  var nx = rpNext(st);
  if (!nx) { done({ k: "x" }); return; }
  if (RUN && RUN.steps[RUN.i] === st) RUN.steps[RUN.i] = nx;
  delete el.dataset.done; el.innerHTML = ""; $("#playBody").scrollTop = 0;
  STEPS[nx.type](nx, el, done);
  var f = el.querySelector(".qtext"); if (f) { f.setAttribute("tabindex", "-1"); try { f.focus({ preventScroll: true }); } catch (e) { } }
}

/* ============ range ruler ============ */
/* The scale of a range question is moved at random each time it is shown, so where the answer sits on the
   scale gives nothing away. The span (the zoom) stays the item's own, so widths stay comparable over time.
   Natural limits are kept: an amount that cannot be negative never gets a negative scale, percentages stay
   within 0 to 100, and a year scale does not run past the current year unless the item's own scale did. */
function shownScale(min, max, ans, scale, unit) {
  var thisYear = new Date().getFullYear();
  for (var tries = 0; tries < 30; tries++) {
    var p = 0.08 + Math.random() * 0.84, lo, hi;
    if (scale === "log") {
      var L = Math.log(max / min);
      lo = +sig(Math.exp(Math.log(ans) - p * L), 1).toPrecision(1); hi = +sig(lo * Math.exp(L), 2).toPrecision(2);
      if (unit === "%" && max <= 100 && hi > 100) { hi = 100; lo = +sig(100 / Math.exp(L), 2).toPrecision(2); }
    } else {
      var S = max - min, st = scale === "y" ? (S <= 40 ? 1 : S <= 150 ? 5 : 10) : niceStep(S / 10);
      lo = ans - p * S;
      if (min >= 0) lo = Math.max(0, lo);
      if (unit === "%" && max <= 100) lo = Math.min(lo, 100 - S);
      if (scale === "y" && max <= thisYear) lo = Math.min(lo, thisYear - S);
      lo = Math.round(lo / st) * st; hi = lo + S;
      if (min >= 0 && lo < 0) { lo = 0; hi = S; }
      if (unit === "%" && max <= 100 && hi > 100) { hi = 100; lo = 100 - S; }
      if (scale === "y" && max <= thisYear && hi > thisYear) { hi = thisYear; lo = hi - S; }
    }
    if (ans >= lo && ans <= hi && hi > lo) return [lo, hi];
  }
  return [min, max];
}
function makeRuler(host, o) {
  var isLog = o.scale === "log", lmin = isLog ? Math.log(o.min) : 0, lmax = isLog ? Math.log(o.max) : 0;
  var step = o.step || (o.scale === "y" ? 1 : isLog ? 0 : niceStep((o.max - o.min) / 300));
  function toF(v) { return clamp(isLog ? (Math.log(v) - lmin) / (lmax - lmin) : (v - o.min) / (o.max - o.min), 0, 1); }
  function toV(f) { return isLog ? Math.exp(lmin + f * (lmax - lmin)) : o.min + f * (o.max - o.min); }
  function snap(v) { v = clamp(v, o.min, o.max); if (isLog) return clamp(sig(v, 2), o.min, o.max); return clamp(Math.round(v / step) * step, o.min, o.max); }
  function fmt(v) { return fmtVal(v, o.scale, step); }
  var init = o.init || [toV(.25), toV(.75)];
  var lo = snap(init[0]), hi = snap(init[1]), locked = false, act = null;
  var ticks = ""; for (var i = 0; i <= 20; i++) ticks += '<i class="' + (i % 5 ? "" : "mj") + '" style="left:' + (i * 5) + '%"></i>';
  var unit = o.unit ? " " + o.unit : "";
  host.innerHTML = '<div class="ruler"><div class="rd" style="direction:ltr">' +
    '<div><small>גבול תחתון</small><b data-r="lo"></b><div class="nud"><button type="button" data-n="lo-" aria-label="הקטנת הגבול התחתון">−</button><button type="button" data-n="lo+" aria-label="הגדלת הגבול התחתון">+</button></div></div>' +
    '<div><small>גבול עליון</small><b data-r="hi"></b><div class="nud"><button type="button" data-n="hi-" aria-label="הקטנת הגבול העליון">−</button><button type="button" data-n="hi+" aria-label="הגדלת הגבול העליון">+</button></div></div></div>' +
    '<div class="track"><div class="rail"></div><div class="ticks">' + ticks + '</div><div class="band"></div>' +
    '<div class="h" data-h="lo" role="slider" tabindex="0" aria-label="גבול תחתון"></div><div class="h" data-h="hi" role="slider" tabindex="0" aria-label="גבול עליון"></div>' +
    '<span class="ax" style="left:0%">' + fmt(o.min) + '</span><span class="ax" style="left:50%">' + fmt(snap(toV(.5))) + '</span><span class="ax" style="left:100%">' + fmt(o.max) + "</span></div>" +
    (isLog ? '<div class="scale-note">סקאלה לוגריתמית: כל קטע שווה על הסרגל הוא מכפלה, לא תוספת</div>' : "") +
    '<div class="scale-note" data-r="sent" style="color:var(--mute);font-size:14.5px;margin-top:8px"></div></div>';
  var track = host.querySelector(".track"), band = host.querySelector(".band"), hL = host.querySelector('[data-h="lo"]'), hH = host.querySelector('[data-h="hi"]');
  function paint() {
    var a = toF(lo) * 100, b = toF(hi) * 100;
    hL.style.left = a + "%"; hH.style.left = b + "%"; band.style.left = a + "%"; band.style.width = Math.max(0, b - a) + "%";
    host.querySelector('[data-r="lo"]').textContent = fmt(lo); host.querySelector('[data-r="hi"]').textContent = fmt(hi);
    hL.setAttribute("aria-valuetext", fmt(lo) + unit); hH.setAttribute("aria-valuetext", fmt(hi) + unit);
    host.querySelector('[data-r="sent"]').innerHTML = "בין <bdi>" + fmt(lo) + "</bdi> ל-<bdi>" + fmt(hi) + "</bdi>" + esc(unit);
  }
  function setH(which, v) { v = snap(v); if (which === "lo") lo = Math.min(v, hi); else hi = Math.max(v, lo); paint(); }
  function nudge(which, dir) {
    var v = which === "lo" ? lo : hi, nv;
    if (isLog) { var u = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 1); nv = sig(v + dir * u, 2); if (nv === v) nv = v + dir * u; }
    else nv = v + dir * step;
    setH(which, nv); haptic("tap");
  }
  function fx(e) { var r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }
  function down(e) {
    if (locked) return; e.preventDefault();
    var h = e.target.closest(".h");
    if (h) act = h.dataset.h;
    else { var f = fx(e), dl = Math.abs(f - toF(lo)), dh = Math.abs(f - toF(hi)); act = dl < dh ? "lo" : dh < dl ? "hi" : (f < toF(lo) ? "lo" : "hi"); setH(act, toV(f)); }
    (act === "lo" ? hL : hH).classList.add("act");
    try { track.setPointerCapture(e.pointerId); } catch (x) { }
  }
  function move(e) { if (!act || locked) return; setH(act, toV(fx(e))); }
  function up() { if (act) (act === "lo" ? hL : hH).classList.remove("act"); act = null; }
  track.addEventListener("pointerdown", down); track.addEventListener("pointermove", move);
  track.addEventListener("pointerup", up); track.addEventListener("pointercancel", up);
  host.querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { if (locked) return; var n = b.dataset.n; nudge(n.slice(0, 2), n[2] === "+" ? 1 : -1); }); });
  [hL, hH].forEach(function (h) { h.addEventListener("keydown", function (e) { if (locked) return; var d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); nudge(h.dataset.h, d); } }); });
  paint();
  return {
    get: function () { return [lo, hi]; },
    width: function () { return toF(hi) - toF(lo); },
    dist: function (a) { var f = toF(a); return +Math.max(0, toF(lo) - f, f - toF(hi)).toFixed(4); },
    lock: function () { locked = true; host.querySelectorAll("[data-n]").forEach(function (b) { b.disabled = true; b.style.opacity = .35; }); },
    answer: function (a, inside) { var m = document.createElement("i"); m.className = "ans " + (inside ? "hit" : "miss"); m.style.left = (toF(a) * 100) + "%"; track.appendChild(m); },
    fmt: fmt
  };
}

/* ============ range answer for knowledge questions ============
   No range is set at the start. The two bounds are typed, or set on the slider: a first tap marks a point, and
   dragging away from it opens the range. The slider is only an aid. Its window is placed at random, and in about a
   third of the showings the answer lies outside it, so neither the window nor a position on it says where the answer
   is. The window can be moved, and a typed value outside it moves it.
   Width and miss distance are measured on the item's own span (base), whatever the window shows, so scores stay
   comparable with every earlier answer. */
var RW_OUT = 0.3;
function rwLim(base, unit) {
  var y = new Date().getFullYear();
  return { log: base.scale === "log", nonneg: base.scale === "log" || base.min >= 0, pct: unit === "%" && base.max <= 100, ycap: base.scale === "y" && base.max <= y ? y : null };
}
/* keep a window inside the natural limits by moving it, never by shrinking it */
function rwClamp(w, L) {
  var lo = w[0], hi = w[1];
  if (!L.log && L.nonneg && lo < 0) { hi -= lo; lo = 0; }
  if (L.pct && hi > 100) { if (L.log) lo = lo * 100 / hi; else lo = Math.max(L.nonneg ? 0 : -Infinity, lo - (hi - 100)); hi = 100; }
  if (L.ycap != null && hi > L.ycap) { lo -= hi - L.ycap; hi = L.ycap; }
  return [lo, hi];
}
function honestWindow(min, max, ans, scale, unit) {
  var L = rwLim({ min: min, max: max, scale: scale }, unit);
  for (var tries = 0; tries < 30; tries++) {
    var p = -RW_OUT + Math.random() * (1 + 2 * RW_OUT), lo, hi;
    if (scale === "log") {
      var G = Math.log(max / min);
      lo = +sig(Math.exp(Math.log(ans) - p * G), 1).toPrecision(1); hi = +sig(lo * Math.exp(G), 2).toPrecision(2);
    } else {
      var S = max - min, st = scale === "y" ? (S <= 40 ? 1 : S <= 150 ? 5 : 10) : niceStep(S / 10);
      lo = Math.round((ans - p * S) / st) * st; hi = lo + S;
    }
    var w = rwClamp([lo, hi], L);
    if (w[1] > w[0] && (scale !== "log" || w[0] > 0)) return w;
  }
  return [min, max];
}
/* the smallest move or widening of window w that shows every value in vals, with a margin */
function rwFit(w, vals, L) {
  var f = L.log ? Math.log : function (x) { return x; }, g = L.log ? Math.exp : function (x) { return x; };
  var a = f(w[0]), b = f(w[1]), span = b - a, xs = vals.filter(function (v) { return v != null && isFinite(v) && (!L.log || v > 0); }).map(f);
  if (!xs.length) return w;
  var mn = Math.min.apply(null, xs), mx = Math.max.apply(null, xs), pad = span * 0.06;
  if (mn >= a + pad * .5 && mx <= b - pad * .5) return w;
  var need = (mx - mn) * 1.2 + 2 * pad;
  if (need > span) span = need;
  var mid = (mn + mx) / 2;
  if (mx - mn + 2 * pad <= b - a) { if (mn < a + pad) mid = mn - pad + span / 2; else mid = mx + pad - span / 2; }
  return rwClamp([g(mid - span / 2), g(mid + span / 2)], L);
}
var MULTS = [[1, "רגיל"], [1e3, "אלפים"], [1e6, "מיליונים"], [1e9, "מיליארדים"], [1e12, "טריליונים"]];
function numTxt(x) { var a = Math.abs(x), dec = a >= 100 ? 0 : a >= 10 ? 1 : a >= 1 ? 2 : a >= .01 ? 3 : 6; return trimz(group(x, dec)); }
function parseNum(s) {
  s = String(s == null ? "" : s).replace(/[\s,‎‏]/g, "").replace(/[−–]/g, "-");
  return /^-?(\d+\.?\d*|\.\d+)$/.test(s) ? parseFloat(s) : NaN;
}
function makeRange(host, o) {
  var B = o.base, L = rwLim(B, o.unit), isLog = L.log, isY = B.scale === "y";
  var b0 = isLog ? Math.log(B.min) : B.min, b1 = isLog ? Math.log(B.max) : B.max;
  function bF(v) { return ((isLog ? Math.log(v) : v) - b0) / (b1 - b0); }
  var W = o.win.slice();
  function tf(v) { return isLog ? Math.log(v) : v; }
  function toF(v) { return (tf(v) - tf(W[0])) / (tf(W[1]) - tf(W[0])); }
  function toV(f) { var x = tf(W[0]) + f * (tf(W[1]) - tf(W[0])); return isLog ? Math.exp(x) : x; }
  function stp() { return o.step || (isY ? 1 : isLog ? 0 : niceStep((W[1] - W[0]) / 300)); }
  function snap(v) { if (isY) return Math.round(v); if (isLog) return sig(v, 2); var s = stp(); return +(Math.round(v / s) * s).toFixed(9); }
  function fmt(v) { return fmtVal(v, B.scale, isLog ? 0 : stp()); }
  var lo = o.init ? o.init[0] : null, hi = o.init ? o.init[1] : null, locked = false, act = null, split = null, unit = o.unit ? " " + o.unit : "";
  var big = !isY && Math.max(Math.abs(W[1]), Math.abs(B.max)) >= 1e5;
  var mult = 1;
  if (big) { var gm = isLog ? Math.sqrt(W[0] * W[1]) : (W[0] + W[1]) / 2; MULTS.forEach(function (m) { if (gm / m[0] >= 1) mult = m[0]; }); }
  var mOpts = big ? MULTS.filter(function (m) { return m[0] <= Math.max(W[1], B.max) * 10; }) : [];
  var ticks = ""; for (var i = 0; i <= 20; i++) ticks += '<i class="' + (i % 5 ? "" : "mj") + '" style="left:' + (i * 5) + '%"></i>';
  var box = function (k, lab, tail) {
    return '<div><small>' + lab + '</small>' + (tail ? '<em class="tl">' + tail + "</em>" : "") + '<input class="rin" data-in="' + k + '" type="text" inputmode="' + (isY ? "numeric" : "decimal") + '" dir="ltr" autocomplete="off" placeholder="—" aria-label="' + lab + (tail ? ", " + tail : "") + '">' +
      '<div class="nud"><button type="button" data-n="' + k + '-" aria-label="להקטין את ה' + lab + '">−</button><button type="button" data-n="' + k + '+" aria-label="להגדיל את ה' + lab + '">+</button></div></div>';
  };
  host.innerHTML = '<div class="ruler rng2"><div class="rd" style="direction:ltr">' + box("lo", "גבול תחתון", o.tails && o.tails[0]) + box("hi", "גבול עליון", o.tails && o.tails[1]) + "</div>" +
    (mOpts.length > 1 ? '<div class="mults" role="group" aria-label="ביחידות של">' + '<span>המספרים ביחידות של:</span>' + mOpts.map(function (m) { return '<button type="button" data-mul="' + m[0] + '" aria-pressed="' + (m[0] === mult) + '">' + m[1] + "</button>"; }).join("") + "</div>" : "") +
    '<p class="rerr" data-err role="alert"></p>' +
    '<div class="track"><div class="rail"></div><div class="ticks">' + ticks + '</div><div class="band"></div>' +
    '<div class="h" data-h="lo" role="slider" tabindex="0" aria-label="גבול תחתון"></div><div class="h" data-h="hi" role="slider" tabindex="0" aria-label="גבול עליון"></div>' +
    '<span class="ax" data-ax="0" style="left:0%"></span><span class="ax" data-ax="1" style="left:50%"></span><span class="ax" data-ax="2" style="left:100%"></span></div>' +
    (o.fixed ? "" : '<div class="pan"><button type="button" data-pan="-1">‹ ערכים קטנים יותר</button><button type="button" data-pan="1">ערכים גדולים יותר ›</button></div>') +
    (isLog ? '<div class="scale-note">סקאלה לוגריתמית: כל קטע שווה על הסרגל הוא מכפלה, לא תוספת</div>' : "") +
    '<div class="scale-note" data-r="sent" style="color:var(--mute);font-size:14.5px;margin-top:8px"></div></div>';
  var track = host.querySelector(".track"), band = host.querySelector(".band"), hL = host.querySelector('[data-h="lo"]'), hH = host.querySelector('[data-h="hi"]');
  var inLo = host.querySelector('[data-in="lo"]'), inHi = host.querySelector('[data-in="hi"]'), errEl = host.querySelector("[data-err]");
  function inTxt(v) { return v == null ? "" : isY ? String(Math.round(v)) : numTxt(v / mult); }
  function err(t) { errEl.textContent = t || ""; }
  function paint() {
    var both = lo != null && hi != null;
    [[hL, lo], [hH, hi]].forEach(function (p) { p[0].style.display = p[1] == null ? "none" : ""; if (p[1] != null) { p[0].style.left = clamp(toF(p[1]), 0, 1) * 100 + "%"; p[0].setAttribute("aria-valuetext", fmt(p[1]) + unit); } });
    band.style.display = both ? "" : "none";
    if (both) { var a = clamp(toF(lo), 0, 1) * 100, b = clamp(toF(hi), 0, 1) * 100; band.style.left = a + "%"; band.style.width = Math.max(.6, b - a) + "%"; }
    if (document.activeElement !== inLo) inLo.value = inTxt(lo);
    if (document.activeElement !== inHi) inHi.value = inTxt(hi);
    host.querySelector('[data-ax="0"]').textContent = fmt(W[0]); host.querySelector('[data-ax="1"]').textContent = fmt(snap(toV(.5))); host.querySelector('[data-ax="2"]').textContent = fmt(W[1]);
    host.querySelector('[data-r="sent"]').innerHTML = both ? "בין <bdi>" + fmt(lo) + "</bdi> ל-<bdi>" + fmt(hi) + "</bdi>" + esc(unit) : "עוד לא נקבע טווח. אפשר להקליד מספרים, או לגעת בסרגל ולגרור.";
    host.querySelectorAll("[data-n]").forEach(function (b) { b.disabled = locked || (b.dataset.n.slice(0, 2) === "lo" ? lo == null : hi == null); });
    var pl = host.querySelector('[data-pan="-1"]'), pr = host.querySelector('[data-pan="1"]');
    if (pl) pl.disabled = locked || (!isLog && L.nonneg && W[0] <= 0);
    if (pr) pr.disabled = locked || (L.pct && W[1] >= 100) || (L.ycap != null && W[1] >= L.ycap);
    if (o.onChange) o.onChange(both);
  }
  function setV(which, v) {
    if (which === "lo") { lo = hi != null ? Math.min(v, hi) : v; } else { hi = lo != null ? Math.max(v, lo) : v; }
    err(""); paint();
  }
  /* a typed value: checked, and the window follows it */
  function valid(v) {
    if (!isFinite(v)) return "צריך להקליד מספר.";
    if (isLog && v <= 0) return "צריך מספר גדול מ-0.";
    if (L.nonneg && v < 0) return "צריך מספר שאינו שלילי.";
    if (L.pct && v > 100) return "צריך מספר עד 100.";
    return "";
  }
  function typed(which) {
    var inp = which === "lo" ? inLo : inHi, raw = inp.value.trim();
    if (!raw) { if (which === "lo") lo = null; else hi = null; paint(); return true; }
    var v = parseNum(raw); v = isY ? Math.round(v) : v * mult;
    var m = valid(v); if (m) { err(m); inp.setAttribute("aria-invalid", "true"); return false; }
    if (which === "lo" && hi != null && v > hi) { err("הגבול התחתון גדול מהעליון."); inp.setAttribute("aria-invalid", "true"); return false; }
    if (which === "hi" && lo != null && v < lo) { err("הגבול העליון קטן מהתחתון."); inp.setAttribute("aria-invalid", "true"); return false; }
    inp.removeAttribute("aria-invalid");
    if (which === "lo") lo = v; else hi = v;
    W = rwFit(W, [lo, hi], L); err(""); paint(); return true;
  }
  [inLo, inHi].forEach(function (inp) {
    var k = inp.dataset.in;
    inp.addEventListener("change", function () { if (!locked) typed(k); });
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); if (typed(k) && k === "lo") inHi.focus(); else inp.blur(); } });
    inp.addEventListener("blur", function () { if (!locked) paint(); });
  });
  host.querySelectorAll("[data-mul]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (locked) return;
      [["lo", inLo], ["hi", inHi]].forEach(function (p) { if (document.activeElement === p[1]) typed(p[0]); });
      mult = +b.dataset.mul; host.querySelectorAll("[data-mul]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      haptic("tap"); paint();
    });
  });
  function fx(e) { var r = track.getBoundingClientRect(); return clamp((e.clientX - r.left) / r.width, 0, 1); }
  function down(e) {
    if (locked) return; e.preventDefault();
    var h = e.target.closest(".h"), v = snap(toV(fx(e)));
    if (h && h.style.display !== "none") act = h.dataset.h;
    else if (lo == null && hi == null) { lo = hi = v; split = v; act = "split"; paint(); }
    else if (lo == null || hi == null) { var s = lo != null ? lo : hi; if (v >= s) { lo = s; hi = v; act = "hi"; } else { lo = v; hi = s; act = "lo"; } paint(); }
    else { var dl = Math.abs(toF(v) - toF(lo)), dh = Math.abs(toF(v) - toF(hi)); act = dl < dh ? "lo" : dh < dl ? "hi" : (v < lo ? "lo" : "hi"); setV(act, v); }
    if (act !== "split") (act === "lo" ? hL : hH).classList.add("act");
    err(""); try { track.setPointerCapture(e.pointerId); } catch (x) { }
  }
  function move(e) {
    if (!act || locked) return;
    var v = snap(toV(fx(e)));
    if (act === "split") { if (v < split) { act = "lo"; hL.classList.add("act"); } else if (v > split) { act = "hi"; hH.classList.add("act"); } else return; lo = hi = split; }
    setV(act, v);
  }
  function up() { hL.classList.remove("act"); hH.classList.remove("act"); act = null; split = null; }
  track.addEventListener("pointerdown", down); track.addEventListener("pointermove", move);
  track.addEventListener("pointerup", up); track.addEventListener("pointercancel", up);
  function nudge(which, dir) {
    var v = which === "lo" ? lo : hi; if (v == null) return;
    var nv;
    if (isLog) { var u = Math.pow(10, Math.floor(Math.log10(Math.abs(v))) - 1); nv = sig(v + dir * u, 2); if (nv === v) nv = v + dir * u; if (nv <= 0) return; }
    else { nv = +(v + dir * stp()).toFixed(9); if (L.nonneg && nv < 0) nv = 0; if (L.pct && nv > 100) nv = 100; }
    setV(which, nv); W = rwFit(W, [lo, hi], L); paint(); haptic("tap");
  }
  host.querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { if (locked) return; var n = b.dataset.n; nudge(n.slice(0, 2), n[2] === "+" ? 1 : -1); }); });
  [hL, hH].forEach(function (h) { h.addEventListener("keydown", function (e) { if (locked) return; var d = e.key === "ArrowRight" || e.key === "ArrowUp" ? 1 : e.key === "ArrowLeft" || e.key === "ArrowDown" ? -1 : 0; if (d) { e.preventDefault(); nudge(h.dataset.h, d); } }); });
  host.querySelectorAll("[data-pan]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (locked) return;
      var d = +b.dataset.pan, a = tf(W[0]), z = tf(W[1]), s = (z - a) * .5 * d, g = isLog ? Math.exp : function (x) { return x; };
      W = rwClamp([g(a + s), g(z + s)], L); haptic("tap"); paint();
    });
  });
  paint();
  return {
    get: function () { return lo != null && hi != null ? [lo, hi] : null; },
    /* reads any value still being typed; false when a typed value is not valid */
    commit: function () { var ok = true; if (inLo.value.trim() !== inTxt(lo)) ok = typed("lo") && ok; if (inHi.value.trim() !== inTxt(hi)) ok = typed("hi") && ok; return ok; },
    width: function () { return +(bF(hi) - bF(lo)).toFixed(4); },
    dist: function (a) { var f = bF(a); return +Math.max(0, bF(lo) - f, f - bF(hi)).toFixed(4); },
    distRange: function (a, b) { return +Math.max(0, bF(lo) - bF(b), bF(a) - bF(hi)).toFixed(4); },
    lock: function () { locked = true; inLo.readOnly = inHi.readOnly = true; host.querySelectorAll(".rng2 button").forEach(function (b) { b.disabled = true; }); paint(); },
    /* after answering: the window moves to show the answer, the accepted range (if any) and the user's range */
    answer: function (a, inside, acc) {
      W = rwFit(W, [lo, hi, a].concat(acc || []), L); paint();
      if (acc) { var ab = document.createElement("i"), x = clamp(toF(acc[0]), 0, 1) * 100, y = clamp(toF(acc[1]), 0, 1) * 100; ab.className = "accb"; ab.style.left = x + "%"; ab.style.width = Math.max(.8, y - x) + "%"; track.appendChild(ab); }
      var m = document.createElement("i"); m.className = "ans " + (inside ? "hit" : "miss"); m.style.left = clamp(toF(a), 0, 1) * 100 + "%"; track.appendChild(m);
    },
    win: function () { return W.slice(); },
    fmt: fmt
  };
}
/* accepted range of a range question whose true value is approximate (data_acc.js), by position */
var ACC_IDX = null;
function accOf(i) {
  if (!ACC_IDX) { ACC_IDX = {}; var cur = contentIx(); (typeof RANGE_ACC !== "undefined" ? RANGE_ACC : []).forEach(function (a) { var k = cur.r.indexOf(fpOf(a[0])); if (k >= 0) ACC_IDX[k] = [a[1], a[2]]; }); }
  return ACC_IDX[i] || null;
}
/* how the hit is decided: inside the range, or for an approximate fact, overlapping its accepted range */
function rangeHit(it, i, lh) { var acc = accOf(i); return acc ? lh[1] >= acc[0] && lh[0] <= acc[1] : it[2] >= lh[0] && it[2] <= lh[1]; }
function ansTxt(it, i) { var acc = accOf(i), u = it[3] ? " " + esc(it[3]) : ""; return "<bdi>" + fmtAns(it[2], it[6]) + "</bdi>" + u + (acc ? ' <span class="acc">(הטווח המקובל: <bdi>' + fmtAns(acc[0], it[6]) + "–" + fmtAns(acc[1], it[6]) + "</bdi>)</span>" : ""); }
/* the two bounds as tail probabilities: for a 90% range, 95% sure the answer is above the lower bound */
function tailTxt(c) { var t = Math.round((1 + c) / 2 * 100); return [t + "% שהתשובה מעליו", t + "% שהתשובה מתחתיו"]; }

/* ============ calibration: true / false with confidence ============ */
STEPS.bin = function (st, el, done) {
  var it = BIN[st.i], choice = null, bm = !!st.bm, AID = bm ? { m: null, a: null } : binAid(), tShow = Date.now(), rp = rpMark(st, "b");
  var tn = bm ? "" : st.lifeNote || topicNote(it[0]);
  el.innerHTML = kicker("bin", esc(CATS[it[0]])) + '<p class="qtext">' + esc(it[1]) + '</p><p class="inst">האם הטענה נכונה? אחר כך תבחרו כמה אתם בטוחים.</p>' + (tn ? '<p class="coach">' + ic("target") + "<span>" + tn + "</span></p>" : "") +
    '<div class="tf"><button type="button" data-tf="1">' + ic("check") + 'נכון</button><button type="button" data-tf="0">' + ic("x") + 'לא נכון</button></div><div data-c></div><div data-f></div>';
  rpDecorate(st, el, done);
  var cbox = el.querySelector("[data-c]");
  el.querySelectorAll("[data-tf]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (el.dataset.done) return;
      choice = b.dataset.tf === "1"; haptic("tap");
      el.querySelectorAll("[data-tf]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (!cbox.innerHTML) { cbox.innerHTML = confHTML(2, AID.m); cbox.querySelectorAll("[data-ci]").forEach(function (c) { c.addEventListener("click", function () { answer(CONF2[+c.dataset.ci][0]); }); }); cbox.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
    });
  });
  function answer(p) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var ok = choice === it[2];
    var le = { k: "p", s: it[0], p: p, ok: ok ? 1 : 0, i: st.i, ms: Date.now() - tShow }; if (AID.a != null) le.a = AID.a; if (bm) le.bm = 1; if (rp) le.rp = 1;
    logAns(le); rpDone(el);
    if (bm) { haptic("tap"); done({ k: "p", ok: ok, p: p, s: it[0], bm: 1 }); return; }
    if ((ST.set.diff || "auto") === "auto" && !rp) adaptAfter(ok);
    if (st.sp && RUN.ctx.sp) { RUN.ctx.sp.n++; if (ok) RUN.ctx.sp.got++; }
    haptic(ok ? "good" : "bad");
    var added = !ok && p >= .7, t0 = Date.now(); if (added) { srsAdd("b:" + st.i); save(); }
    cbox.innerHTML = "";
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "צדקתם" : "טעיתם",
      "בחרתם ״" + (choice ? "נכון" : "לא נכון") + "״ בביטחון <bdi>" + Math.round(p * 100) + "%</bdi>. הטענה " + (it[2] ? "נכונה" : "לא נכונה") + ".",
      esc(it[3]), '<div class="s" style="margin-top:6px">' + brierTxt(p, ok) + "</div>" + (added ? '<div class="s">העובדה נוספה לחזרה המרווחת, כי היא הפתיעה אתכם.</div>' : "") + yearNote("b", st.i)) + repLink("b", st.i) + contBtn();
    bindNext(el, function () { learnDwell(it[0], t0); done({ k: "p", ok: ok, p: p, s: it[0], rp: rp ? 1 : 0 }); });
  }
};

/* ============ calibration: range at 50% / 80% / 90% ============ */
var LV_TXT = {
  50: "בטווח של 50%, התשובה אמורה ליפול בחוץ בערך בחצי מהמקרים. החטאה כאן היא חלק מהמשחק.",
  80: "בטווח של 80%, התשובה אמורה ליפול בחוץ בערך פעם אחת מכל חמש.",
  90: "החטאה אחת מתוך עשר היא בדיוק מה שצריך לקרות בטווח של 90%."
};
function yearNote(bank, i) { var y = yearOf(bank, i); return y ? '<div class="s yr">' + ic("info") + "נתון נכון לשנת <bdi>" + y + "</bdi>. עשוי להשתנות.</div>" : ""; }
function srcLink(bank, i) {
  var t = srcOf(bank, i); if (!t) return "";
  var it = bank === "r" ? RANGE[i] : BIN[i];
  return '<a class="srcl" href="' + esc(srcURL(t)) + '" target="_blank" rel="noopener" data-sc="' + (it ? it[0] : "") + '">' + ic("ext") + '<span>לבדיקה בוויקיפדיה: <bdi>' + esc(srcName(t)) + "</bdi></span></a>";
}
function repLink(bank, i) { return '<div class="rep-row">' + srcLink(bank, i) + '<button class="link rep" type="button" data-rep="' + bank + ":" + i + '">' + ic("flag") + "יש טעות בשאלה? דווחו</button></div>"; }
STEPS.rng = function (st, el, done) {
  var it = RANGE[st.i], c = st.c || .9, cp = Math.round(c * 100), bm = !!st.bm, acc = accOf(st.i), rp = rpMark(st, "r");
  var tip2 = !bm && (ST.cnt.rng2 || 0) < 6;
  el.innerHTML = kicker(cp === 90 ? "range" : "levels", esc(CATS[it[0]]) + "<span style='color:var(--mute)'>, טווח של <bdi>" + cp + "%</bdi></span>") + '<p class="qtext">' + esc(it[1]) + '</p><p class="inst">קבעו גבול תחתון ועליון, כך שתהיו בטוחים ב-<bdi>' + cp + "%</bdi> שהתשובה ביניהם" + (it[3] ? " (ביחידות: " + esc(it[3]) + ")" : "") + ". " +
    (cp === 50 ? " טווח של 50% צר יותר: מטבע הוגן אם התשובה בפנים או בחוץ." : cp === 80 ? " טווח של 80% צר יותר מטווח של 90%." : "") +
    (tip2 ? " אפשר להקליד מספרים או לסמן על הסרגל. הסרגל הוא רק עזר: התשובה לא תמיד נמצאת עליו." : "") + '</p><div data-r></div><div data-f>' +
    '<div class="btn-row"><button class="btn wide" data-ok type="button" disabled>אישור הטווח</button></div></div>';
  if (tip2) ST.cnt.rng2 = (ST.cnt.rng2 || 0) + 1;
  rpDecorate(st, el, done);
  var cht = bm ? "" : st.lifeNote || coachText(c) || topicNoteR(it[0]);
  if (cht) el.querySelector("[data-r]").insertAdjacentHTML("beforebegin", '<p class="coach">' + ic("target") + "<span>" + cht + "</span></p>");
  var okb = el.querySelector("[data-ok]");
  var R = makeRange(el.querySelector("[data-r]"), { base: { min: it[4], max: it[5], scale: it[6] }, win: honestWindow(it[4], it[5], it[2], it[6], it[3]), unit: it[3], tails: tailTxt(c), onChange: function (both) { if (okb) okb.disabled = !both; } });
  okb.addEventListener("click", function () {
    if (!R.commit() || !R.get()) return;
    var lh = R.get(), ok = rangeHit(it, st.i, lh);
    R.lock(); R.answer(it[2], ok, acc);
    var e = { k: "r", s: it[0], ok: ok ? 1 : 0, w: R.width(), d: acc ? R.distRange(acc[0], acc[1]) : R.dist(it[2]), i: st.i, lo: +sig(lh[0], 6), hi: +sig(lh[1], 6) };
    if (cp !== 90) e.c = c; if (bm) e.bm = 1; if (rp) e.rp = 1;
    logAns(e); rpDone(el);
    if (bm) { haptic("tap"); done({ k: "r", ok: ok, s: it[0], c: c, bm: 1 }); return; }
    var tip = (ST.cnt.rngTip || 0) < 8; if (tip) ST.cnt.rngTip = (ST.cnt.rngTip || 0) + 1;
    haptic(ok ? "good" : "bad");
    var t0 = Date.now(); if (!ok && c >= .8) { srsAdd("r:" + st.i); save(); }
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? (acc ? "הטווח פוגש את הטווח המקובל" : "בתוך הטווח") : "מחוץ לטווח", "",
      esc(it[7]), '<div class="ans">התשובה: <b>' + ansTxt(it, st.i) + "</b></div>" + (ok ? "" : '<div class="s">' + LV_TXT[cp] + (c >= .8 ? " העובדה נוספה לחזרה המרווחת." : "") + "</div>") + (tip ? '<div class="s">ניקוד: טווח צר שפוגע מרוויח יותר נקודות, והחטאה מורידה לפי המרחק מהטווח. לכן הכי משתלם לתת טווח אמיתי ברמת הביטחון שהתבקשה.</div>' : "") + yearNote("r", st.i)) + repLink("r", st.i) + contBtn();
    bindNext(el, function () { learnDwell(it[0], t0); done({ k: "r", ok: ok, s: it[0], c: c, rp: rp ? 1 : 0 }); });
  });
};

/* ============ SPIES: spread 100% over five bins that cover every possible answer ============ */
function niceEdge(v, scale, gv) {
  if (scale === "log") return sig(v, 2);
  var stp = scale === "y" ? (gv >= 15 ? 5 : gv >= 6 ? 2 : 1) : niceStep(gv / 2);
  return Math.round(v / stp) * stp;
}
/* acc: the accepted range of an approximate fact. No bin edge may fall inside it, so the right bin is never in doubt. */
function spiesBins(it, acc) {
  var o = { min: it[4], max: it[5], scale: it[6] }, sc = rulerScale(o), fa = sc.toF(it[2]);
  for (var tries = 0; tries < 80; tries++) {
    var j = rnd(0, 4), g = 0.09 + Math.random() * 0.06, e1;
    if (j === 0) e1 = fa + (0.25 + Math.random() * 0.6) * g;
    else if (j === 4) e1 = fa - 3 * g - (0.25 + Math.random() * 0.6) * g;
    else e1 = fa - (j - 1) * g - (0.2 + Math.random() * 0.6) * g;
    var fe = [e1, e1 + g, e1 + 2 * g, e1 + 3 * g];
    if (fe[0] < 0.03 || fe[3] > 0.97) continue;
    var gv = g * (it[5] - it[4]), ev = fe.map(function (f) { return niceEdge(sc.toV(f), it[6], gv); }), good = true;
    for (var q = 0; q < 4; q++) {
      if (q && !(ev[q] > ev[q - 1])) good = false;
      if (Math.abs(sc.toF(ev[q]) - fa) < 0.01 || ev[q] === it[2]) good = false;
      if (acc && ev[q] > acc[0] && ev[q] <= acc[1]) good = false;
    }
    if (!good) continue;
    var jj = it[2] < ev[0] ? 0 : it[2] >= ev[3] ? 4 : it[2] < ev[1] ? 1 : it[2] < ev[2] ? 2 : 3;
    return { e: ev, j: jj, fmt: sc.fmt };
  }
  return null;
}
function spiesLabels(B) {
  var f = B.fmt, e = B.e;
  return ["פחות מ-<bdi>" + f(e[0]) + "</bdi>", "<bdi>" + f(e[0]) + "</bdi> עד <bdi>" + f(e[1]) + "</bdi>", "<bdi>" + f(e[1]) + "</bdi> עד <bdi>" + f(e[2]) + "</bdi>", "<bdi>" + f(e[2]) + "</bdi> עד <bdi>" + f(e[3]) + "</bdi>", "<bdi>" + f(e[3]) + "</bdi> ומעלה"];
}
STEPS.spies = function (st, el, done) {
  var it = RANGE[st.i], B = spiesBins(it, accOf(st.i)), rp = rpMark(st, "r");
  if (!B) { STEPS.rng({ type: "rng", i: st.i, c: .8, rp: st.rp, alt: st.alt }, el, done); return; }
  var P = [20, 20, 20, 20, 20], free = 0, labs = spiesLabels(B), unit = it[3] ? " " + esc(it[3]) : "";
  el.innerHTML = kicker("spies", esc(CATS[it[0]]) + "<span style='color:var(--mute)'>, חלוקת הסתברות</span>") + '<p class="qtext">' + esc(it[1]) + '</p><p class="inst">חמשת המקטעים מכסים כל תשובה אפשרית' + (it[3] ? " (ביחידות: " + esc(it[3]) + ")" : "") + '. חלקו ביניהם 100%: כמה סיכוי שהתשובה בכל מקטע? כל מקטע כולל את הגבול התחתון שלו.</p>' +
    '<div class="spies" role="group" aria-label="חלוקת ההסתברות בין המקטעים">' + labs.map(function (l, k) {
      return '<div class="sp-row" data-b="' + k + '"><span class="sp-lab">' + l + '</span><span class="sp-ctl"><button type="button" data-sp="' + k + ':-1" aria-label="להוריד 5% מהמקטע">−</button><b class="ltr" data-v></b><button type="button" data-sp="' + k + ':1" aria-label="להוסיף 5% למקטע">+</button></span><span class="sp-bar"><i></i></span></div>';
    }).join("") + '</div><div class="sp-sum" data-sum></div><div data-f><div class="btn-row"><button class="btn wide" data-ok type="button">אישור החלוקה</button></div></div>';
  rpDecorate(st, el, done);
  var rows = el.querySelectorAll(".sp-row"), okb = el.querySelector("[data-ok]"), locked = false;
  function paint() {
    rows.forEach(function (r, k) { r.querySelector("[data-v]").textContent = P[k] + "%"; r.querySelector(".sp-bar i").style.width = P[k] + "%"; r.querySelector('[data-sp$=":-1"]').disabled = locked || P[k] === 0; r.querySelector('[data-sp$=":1"]').disabled = locked || (P[k] === 100); });
    el.querySelector("[data-sum]").innerHTML = free ? "נשארו <b><bdi>" + free + "%</bdi></b> לחלק" : "חולקו כל <bdi>100%</bdi>";
    if (okb) okb.disabled = !!free;
  }
  el.querySelectorAll("[data-sp]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (locked) return;
      var a = b.dataset.sp.split(":"), k = +a[0], d = +a[1];
      if (d < 0) { if (P[k] < 5) return; P[k] -= 5; free += 5; }
      else {
        if (P[k] >= 100) return;
        if (free >= 5) free -= 5;
        else { var big = -1; P.forEach(function (v, x) { if (x !== k && v > 0 && (big < 0 || v > P[big])) big = x; }); if (big < 0) return; P[big] -= 5; }
        P[k] += 5;
      }
      haptic("tap"); paint();
    });
  });
  paint();
  okb.addEventListener("click", function () {
    if (free) return; locked = true; paint();
    var ps = P.map(function (v) { return v / 100; }), pj = P[B.j];
    var le = { k: "s", s: it[0], ps: ps, j: B.j, i: st.i }; if (rp) le.rp = 1;
    logAns(le); rpDone(el);
    haptic(pj >= 40 ? "good" : "bad");
    rows.forEach(function (r, k) { if (k === B.j) r.classList.add("hit"); });
    var top = Math.max.apply(null, P), topRight = P[B.j] === top;
    el.querySelector("[data-f]").innerHTML = fbHTML(pj >= 40, "נתתם <bdi>" + pj + "%</bdi> למקטע הנכון", "התשובה נמצאת במקטע " + labs[B.j] + ".",
      esc(it[7]), '<div class="ans">התשובה: <b>' + ansTxt(it, st.i) + "</b></div>" + '<div class="s">' + (topRight ? "המקטע שנתתם לו הכי הרבה הוא הנכון." : "המקטע שנתתם לו הכי הרבה (<bdi>" + top + "%</bdi>) לא היה הנכון.") + " ניקוד: הכי משתלם לתת לכל מקטע בדיוק את הסיכוי שאתם מאמינים בו. מי שמפזר הכול שווה בשווה מקבל 0.</div>" + yearNote("r", st.i)) + repLink("r", st.i) + contBtn();
    bindNext(el, function () { done({ k: "s", ok: topRight, pj: pj, s: it[0], rp: rp ? 1 : 0 }); });
  });
};

/* ============ perception ============ */
function scatter(n, W, H, md) {
  var pts = [], tries = 0;
  while (pts.length < n && tries < 20000) {
    tries++; var x = rnd(10, W - 10), y = rnd(10, H - 10), okp = true;
    for (var i = 0; i < pts.length; i++) { var dx = pts[i][0] - x, dy = pts[i][1] - y; if (dx * dx + dy * dy < md * md) { okp = false; break; } }
    if (okp) pts.push([x, y]);
  }
  return pts;
}
STEPS.dots = function (st, el, done) {
  var n = rnd(18, 170), pts = scatter(n, 320, 220, n > 120 ? 10 : 13), tok = RUN.tok;
  n = pts.length;
  var svg = '<svg viewBox="0 0 320 220">' + pts.map(function (p) { return '<circle cx="' + p[0] + '" cy="' + p[1] + '" r="3.6" fill="var(--stim)"/>'; }).join("") + "</svg>";
  el.innerHTML = kicker("per", "תפיסה, בלי שום ידע") + '<p class="qtext sm">כמה נקודות יופיעו? יש לכם שתי שניות להסתכל.</p>' +
    '<div class="stage">' + svg + '<div class="cover" data-cov><button class="btn" type="button" data-go>' + ic("eye") + "להציג</button></div></div><div class=\"countdown\"><i></i></div><div data-r></div><div data-f></div>";
  var cov = el.querySelector("[data-cov]"), bar = el.querySelector(".countdown i");
  el.querySelector("[data-go]").addEventListener("click", function () {
    cov.style.display = "none"; bar.style.transition = "width 2s linear"; requestAnimationFrame(function () { bar.style.width = "0%"; });
    later(function () {
      cov.style.display = "grid"; cov.innerHTML = "כמה נקודות היו? תנו טווח של 90%.";
      var R = makeRange(el.querySelector("[data-r]"), { base: { min: 0, max: 250, scale: "lin" }, win: [0, 250], step: 1, unit: "נקודות", fixed: true, tails: tailTxt(.9), onChange: function (b) { var k = el.querySelector("[data-ok]"); if (k) k.disabled = !b; } });
      el.querySelector("[data-f]").innerHTML = '<div class="btn-row"><button class="btn wide" data-ok type="button"' + (R.get() ? "" : " disabled") + '>אישור הטווח</button></div>';
      el.querySelector("[data-ok]").addEventListener("click", function () {
        if (!R.commit() || !R.get()) return; var lh = R.get(), ok = n >= lh[0] && n <= lh[1]; R.lock(); R.answer(n, ok); cov.style.display = "none";
        var pe = { k: "r", s: "per", ok: ok ? 1 : 0, w: +R.width().toFixed(3), d: R.dist(n), lo: lh[0], hi: lh[1] }; if (st.bm) pe.bm = 1;
        logAns(pe);
        if (st.bm) { haptic("tap"); done({ k: "r", ok: ok, s: "per", bm: 1 }); return; }
        haptic(ok ? "good" : "bad");
        el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "בתוך הטווח" : "מחוץ לטווח", "היו <b>" + n + "</b> נקודות. הנה הן שוב.", "בשאלות תפיסה אין ״ידע״ שיכול לעזור. זה מבחן נקי של כיול: האם הטווח שלכם משקף את אי־הוודאות האמיתית?") + contBtn();
        bindNext(el, function () { done({ k: "r", ok: ok, s: "per" }); });
      });
    }, 2000);
  });
};
STEPS.lines = function (st, el, done) {
  var L1 = rnd(150, 230), d = (rnd(15, 75) / 1000) * (Math.random() < .5 ? 1 : -1), L2 = Math.round(L1 * (1 + d)), topLonger = L1 > L2;
  var x1 = rnd(20, 300 - L1), x2 = rnd(20, 300 - L2);
  var svg = '<svg viewBox="0 0 320 170"><line x1="' + x1 + '" x2="' + (x1 + L1) + '" y1="55" y2="55" stroke="var(--stim)" stroke-width="5" stroke-linecap="round"/><line x1="' + x2 + '" x2="' + (x2 + L2) + '" y1="118" y2="118" stroke="var(--stim2)" stroke-width="5" stroke-linecap="round"/></svg>';
  var choice = null;
  el.innerHTML = kicker("per", "תפיסה, בלי שום ידע") + '<p class="qtext sm">איזה קו ארוך יותר?</p><div class="stage">' + svg + '</div><div class="tf" style="margin-top:14px"><button type="button" data-tf="1">העליון</button><button type="button" data-tf="0">התחתון</button></div><div data-c></div><div data-f></div>';
  var cbox = el.querySelector("[data-c]");
  el.querySelectorAll("[data-tf]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (el.dataset.done) return; choice = b.dataset.tf === "1"; haptic("tap");
      el.querySelectorAll("[data-tf]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (!cbox.innerHTML) { cbox.innerHTML = confHTML(2); cbox.querySelectorAll("[data-ci]").forEach(function (c) { c.addEventListener("click", function () { fin(CONF2[+c.dataset.ci][0]); }); }); }
    });
  });
  function fin(p) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var ok = choice === topLonger, pe = { k: "p", s: "per", p: p, ok: ok ? 1 : 0 }; if (st.bm) pe.bm = 1; logAns(pe);
    if (st.bm) { haptic("tap"); done({ k: "p", ok: ok, p: p, s: "per", bm: 1 }); return; }
    haptic(ok ? "good" : "bad"); cbox.innerHTML = "";
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "צדקתם" : "טעיתם", "הקו " + (topLonger ? "העליון" : "התחתון") + " ארוך יותר, בכ-" + Math.round(Math.abs(d) * 100) + "%. בחרתם בביטחון <bdi>" + Math.round(p * 100) + "%</bdi>.", "", '<div class="s" style="margin-top:6px">' + brierTxt(p, ok) + "</div>") + contBtn();
    bindNext(el, function () { done({ k: "p", ok: ok, p: p, s: "per" }); });
  }
};
STEPS.angle = function (st, el, done) {
  var A = rnd(12, 168), bis = 90 + rnd(-20, 20), cx = 160, cy = 150, L = 120, r0 = (bis + A / 2) * Math.PI / 180, r1 = (bis - A / 2) * Math.PI / 180;
  var p0 = [cx + L * Math.cos(r0), cy - L * Math.sin(r0)], p1 = [cx + L * Math.cos(r1), cy - L * Math.sin(r1)];
  var svg = '<svg viewBox="0 0 320 230"><g transform="translate(0 -20)"><line x1="' + cx + '" y1="' + cy + '" x2="' + p0[0].toFixed(1) + '" y2="' + p0[1].toFixed(1) + '" stroke="var(--stim)" stroke-width="5" stroke-linecap="round"/><line x1="' + cx + '" y1="' + cy + '" x2="' + p1[0].toFixed(1) + '" y2="' + p1[1].toFixed(1) + '" stroke="var(--stim)" stroke-width="5" stroke-linecap="round"/><circle cx="' + cx + '" cy="' + cy + '" r="6" fill="var(--stim)"/></g></svg>';
  el.innerHTML = kicker("per", "תפיסה, בלי שום ידע") + '<p class="qtext sm">מה גודל הזווית במעלות? יש לכם שלוש שניות.</p><div class="stage">' + svg + '<div class="cover" data-cov><button class="btn" type="button" data-go>' + ic("eye") + 'להציג</button></div></div><div class="countdown"><i></i></div><div data-r></div><div data-f></div>';
  var cov = el.querySelector("[data-cov]"), bar = el.querySelector(".countdown i");
  el.querySelector("[data-go]").addEventListener("click", function () {
    cov.style.display = "none"; bar.style.transition = "width 3s linear"; requestAnimationFrame(function () { bar.style.width = "0%"; });
    later(function () {
      cov.style.display = "grid"; cov.innerHTML = "תנו טווח של 90% לגודל הזווית.";
      var R = makeRange(el.querySelector("[data-r]"), { base: { min: 0, max: 180, scale: "lin" }, win: [0, 180], step: 1, unit: "מעלות", fixed: true, tails: tailTxt(.9), onChange: function (b) { var k = el.querySelector("[data-ok]"); if (k) k.disabled = !b; } });
      el.querySelector("[data-f]").innerHTML = '<div class="btn-row"><button class="btn wide" data-ok type="button"' + (R.get() ? "" : " disabled") + '>אישור הטווח</button></div>';
      el.querySelector("[data-ok]").addEventListener("click", function () {
        if (!R.commit() || !R.get()) return; var lh = R.get(), ok = A >= lh[0] && A <= lh[1]; R.lock(); R.answer(A, ok); cov.style.display = "none";
        logAns({ k: "r", s: "per", ok: ok ? 1 : 0, w: +R.width().toFixed(3), d: R.dist(A) }); haptic(ok ? "good" : "bad");
        el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "בתוך הטווח" : "מחוץ לטווח", "הזווית היא <b>" + A + "</b> מעלות. זווית ישרה היא 90.", "") + contBtn();
        bindNext(el, function () { done({ k: "r", ok: ok, s: "per" }); });
      });
    }, 3000);
  });
};
STEPS.time = function (st, el, done) {
  var D = rnd(30, 140) / 10;
  el.innerHTML = kicker("time", "תחושת זמן") + '<p class="qtext sm">כשתלחצו ״להתחיל״, העיגול יידלק לזמן מסוים. נסו להעריך כמה זמן הוא דלק, בלי לספור בראש.</p>' +
    '<div class="pulse" data-pulse></div><div data-r></div><div data-f><div class="btn-row"><button class="btn wide" data-go type="button">' + ic("play") + "להתחיל</button></div></div>";
  var P = el.querySelector("[data-pulse]");
  el.querySelector("[data-go]").addEventListener("click", function () {
    el.querySelector("[data-f]").innerHTML = ""; P.classList.add("on");
    later(function () {
      P.classList.remove("on");
      var R = makeRange(el.querySelector("[data-r]"), { base: { min: 0, max: 30, scale: "lin" }, win: [0, 30], step: 0.5, unit: "שניות", fixed: true, tails: tailTxt(.9), onChange: function (b) { var k = el.querySelector("[data-ok]"); if (k) k.disabled = !b; } });
      el.querySelector("[data-f]").innerHTML = '<div class="btn-row"><button class="btn wide" data-ok type="button"' + (R.get() ? "" : " disabled") + '>אישור הטווח</button></div>';
      el.querySelector("[data-ok]").addEventListener("click", function () {
        if (!R.commit() || !R.get()) return; var lh = R.get(), ok = D >= lh[0] && D <= lh[1]; R.lock(); R.answer(D, ok);
        logAns({ k: "r", s: "time", ok: ok ? 1 : 0, w: +R.width().toFixed(3), d: R.dist(D) }); haptic(ok ? "good" : "bad");
        el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "בתוך הטווח" : "מחוץ לטווח", "העיגול דלק <b><bdi>" + D.toFixed(1) + "</bdi></b> שניות.", "תחושת הזמן משתנה לפי עייפות, עניין וקשב. גם כאן המטרה היא לא לדייק, אלא שהטווח ישקף כמה אתם באמת לא בטוחים.") + contBtn();
        bindNext(el, function () { done({ k: "r", ok: ok, s: "time" }); });
      });
    }, D * 1000);
  });
};

/* ============ self prediction ============ */
STEPS.selfpred = function (st, el, done) {
  el.innerHTML = kicker("target", "ניבוי עצמי") + '<p class="qtext sm">בעוד רגע יגיעו 5 טענות של נכון או לא נכון. לפני שתראו אותן: בכמה מהן תצדקו?</p><div class="conf" style="margin-top:6px"><div class="cg" style="grid-template-columns:repeat(6,1fr)">' +
    [0, 1, 2, 3, 4, 5].map(function (n) { return '<button type="button" data-n="' + n + '"><b>' + n + "</b></button>"; }).join("") + "</div></div>";
  el.querySelectorAll("[data-n]").forEach(function (b) { b.addEventListener("click", function () { RUN.ctx.sp = { pred: +b.dataset.n, got: 0, n: 0 }; haptic("tap"); done(); }); });
};
STEPS.selfres = function (st, el, done) {
  var sp = RUN.ctx.sp || { pred: 0, got: 0, n: 0 }, diff = sp.pred - sp.got;
  ST.meta.push({ k: "quiz", p: sp.pred, g: sp.got, n: sp.n, t: Date.now() }); save();
  el.innerHTML = kicker("target", "ניבוי עצמי") + '<div class="cmp"><div><b>' + sp.pred + '</b><span>ניבאתם</span></div><div><b>' + sp.got + '</b><span>צדקתם בפועל</span></div></div>' +
    '<div class="insight">' + (diff === 0 ? "ניבוי מדויק. ידעתם בדיוק כמה אתם יודעים." : diff > 0 ? "ניבאתם " + plural(diff, "תשובה אחת יותר", "תשובות יותר") + " ממה שקרה. זה ביטחון יתר ברמת הסט כולו." : "צדקתם ב-" + plural(-diff, "תשובה אחת יותר", "תשובות יותר") + " ממה שניבאתם. אתם יודעים יותר ממה שנדמה לכם.") +
    " ניבוי של ביצועים עתידיים הוא סוג נוסף של כיול, ומחקרים מראים שגם בו רוב האנשים אופטימיים מדי.</div>" + contBtn();
  bindNext(el, function () { done({ k: "sp", pred: sp.pred, got: sp.got }); });
};

/* ============ thinking MCQ ============ */
/* "לעצור או לא?": the option a quick reader picks. In a trap it is o[1], the wrong answer that comes to mind first (a bank
   convention, and gOpts puts it there in generated traps). In a question that only looks like a trap (fast: 1) it is the
   right answer. Answers record whether the question was a trap (tr) and whether that quick option was chosen (fq). */
function quickOpt(it) { return it.fast ? it.a : it.a === 1 ? 0 : 1; }
STEPS.think = function (st, el, done) {
  var it = st.gen || THINK[st.i], order = shuffle(it.o.map(function (_, i) { return i; })), choice = null, hinted = false, t0 = Date.now(), ms = 0;
  el.innerHTML = kicker(it.t, esc(TTYPES[it.t])) + '<p class="qtext sm">' + esc(it.q) + '</p><div class="opts" data-o>' +
    order.map(function (oi, k) { return '<button class="opt" type="button" data-oi="' + oi + '"><span class="k">' + "אבגד"[k] + "</span><span>" + esc(it.o[oi]) + "</span></button>"; }).join("") +
    '</div><button class="link hint-btn" type="button" data-hint>' + ic("think") + ' רמז</button><div data-hb></div><div data-c></div><div data-f></div>';
  el.querySelector("[data-hint]").addEventListener("click", function (e) { hinted = true; e.currentTarget.remove(); el.querySelector("[data-hb]").innerHTML = '<div class="hintbox">' + esc(it.h) + "</div>"; });
  var cbox = el.querySelector("[data-c]");
  el.querySelectorAll("[data-oi]").forEach(function (b) {
    b.addEventListener("click", function () {
      if (el.dataset.done) return; choice = +b.dataset.oi; ms = Date.now() - t0; haptic("tap");
      el.querySelectorAll("[data-oi]").forEach(function (x) { x.setAttribute("aria-pressed", x === b ? "true" : "false"); });
      if (it.c) {
        if (!cbox.innerHTML) { cbox.innerHTML = confHTML(it.o.length); var set = confSet(it.o.length); cbox.querySelectorAll("[data-ci]").forEach(function (c) { c.addEventListener("click", function () { fin(set[+c.dataset.ci][0]); }); }); cbox.scrollIntoView({ behavior: "smooth", block: "nearest" }); }
      } else fin(null);
    });
  });
  function fin(p) {
    if (el.dataset.done) return; el.dataset.done = 1;
    var ok = choice === it.a, rec = ST.think[it.t] || (ST.think[it.t] = { n: 0, ok: 0 }); rec.n++; if (ok) rec.ok++;
    var le = p != null ? { k: "p", s: "think", tt: it.t, p: p, ok: ok ? 1 : 0 } : { k: "t", s: it.t, ok: ok ? 1 : 0 };
    if (st.gen) le.g = 1; else le.i = st.i;
    if (it.t === "trap") { le.tr = it.fast ? 0 : 1; le.fq = choice === quickOpt(it) ? 1 : 0; if (it.fast) { var rs = ST.think.str || (ST.think.str = { n: 0, ok: 0 }); rs.n++; if (ok) rs.ok++; } }
    if (ms > 0) le.ms = ms;
    logAns(le);
    haptic(ok ? "good" : "bad"); cbox.innerHTML = "";
    var box = el.querySelector("[data-o]"); box.classList.add("locked");
    box.querySelectorAll("[data-oi]").forEach(function (x) { var oi = +x.dataset.oi; if (oi === it.a) x.classList.add("right"); else if (oi === choice) x.classList.add("wrong"); });
    var hb = el.querySelector("[data-hint]"); if (hb) hb.remove();
    var sub = p != null ? "בחרתם בביטחון <bdi>" + Math.round(p * 100) + "%</bdi>." + (!ok && p >= .85 ? " זה בדיוק ״האזור המסוכן״: בטוחים מאוד, וטועים." : "") : (hinted ? "השתמשתם ברמז. זה בסדר: המטרה היא ללמוד את הדרך." : "");
    /* after the answer, and only then: was this a trap? */
    if (it.t === "trap") sub = '<span class="trapkind" data-kind="' + (it.fast ? "fast" : "trap") + '">' + (it.fast ? "בלי מלכודת: התשובה הראשונה שעולה לראש נכונה כאן." + (!ok ? " חשדתם במלכודת שלא הייתה. בדיקה קצרה הייתה מאשרת את התשובה הראשונה." : "") : "מלכודת: התשובה הראשונה שעולה לראש שגויה כאן.") + "</span> " + sub;
    el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "נכון" : "לא בדיוק", sub, esc(it.e)) + contBtn();
    bindNext(el, function () { done(p != null ? { k: "p", ok: ok, p: p, s: "think", tt: it.t } : { k: "t", ok: ok, s: it.t }); });
  }
};

/* ============ Fermi ============ */
/* An open Fermi question gives no numbers: the assumptions are the solver's. Each step then shows its
   question part first and hides the usual assumption until asked. */
function fermiOpen(it) { return !!it.o || !/\d/.test(it.q); }
function fermiSplit(txt) {
  var m = /^([^?:]*[?:])\s*(.+)$/.exec(txt);
  return m && m[1].length > 2 ? [m[1], m[2]] : null;
}
STEPS.fermi = function (st, el, done) {
  var it = FERMI[st.i], r1, R, shown = 0, dom = shownScale(it.d[0], it.d[1], it.a, "log", it.u), open = fermiOpen(it), rp = rpMark(st, "f");
  el.innerHTML = kicker("fermi", "הערכת פרמי") + '<p class="qtext sm">' + esc(it.q) + '</p><p class="inst">שלב 1: טווח של 90%, מהבטן, בלי לחשב.</p><div data-r></div><div data-s></div><div data-f><div class="btn-row"><button class="btn wide" data-ok type="button">אישור הטווח הראשון</button></div></div>';
  rpDecorate(st, el, done);
  var fok = el.querySelector("[data-ok]"); fok.disabled = true;
  R = makeRange(el.querySelector("[data-r]"), { base: { min: dom[0], max: dom[1], scale: "log" }, win: dom, unit: it.u, tails: tailTxt(.9), onChange: function (b) { if (fok) fok.disabled = !b; } });
  fok.addEventListener("click", function () {
    if (!R.commit() || !R.get()) return;
    r1 = R.get(); var d1 = R.dist(it.a); R.lock(); RUN.ctx.fd1 = d1; el.dataset.done = 1; rpDone(el);
    el.querySelector(".inst").textContent = open ? "שלב 2: נפרק את השאלה לחלקים. בכל שלב, חשבו קודם על מספר משלכם, ורק אחר כך הציגו הנחה מקובלת." : "שלב 2: עכשיו נפרק את השאלה לחלקים.";
    el.querySelector("[data-r]").style.display = "none";
    var sb = el.querySelector("[data-s]"); sb.innerHTML = '<div class="fsteps"></div>';
    var f = el.querySelector("[data-f]");
    function more() {
      var d = document.createElement("div"), cut = open ? fermiSplit(it.s[shown]) : null;
      d.innerHTML = "<b>" + (shown + 1) + "</b><span>" + (cut ? esc(cut[0]) + ' <button type="button" class="link inl" data-rv>להציג הנחה</button><span class="rvv" hidden> ' + esc(cut[1]) + "</span>" : esc(it.s[shown])) + "</span>";
      if (cut) d.querySelector("[data-rv]").addEventListener("click", function () { this.remove(); d.querySelector(".rvv").hidden = false; haptic("tap"); });
      sb.firstChild.appendChild(d); shown++;
      f.innerHTML = '<div class="btn-row"><button class="btn wide ' + (shown < it.s.length ? "soft" : "") + '" type="button" data-m>' + (shown < it.s.length ? "השלב הבא" : "לתת טווח שני") + "</button></div>";
      f.querySelector("[data-m]").addEventListener("click", function () { if (shown < it.s.length) more(); else second(); });
    }
    more();
  });
  function second() {
    el.querySelector(".inst").textContent = "שלב 3: אחרי הפירוק, תנו טווח שני של 90%.";
    var host = el.querySelector("[data-r]"); host.style.display = "";
    var f = el.querySelector("[data-f]"); f.innerHTML = '<div class="btn-row"><button class="btn wide" data-ok2 type="button">אישור הטווח השני</button></div>';
    var ok2 = f.querySelector("[data-ok2]");
    R = makeRange(host, { base: { min: dom[0], max: dom[1], scale: "log" }, win: dom, unit: it.u, init: r1, tails: tailTxt(.9), onChange: function (b) { if (ok2) ok2.disabled = !b; } });
    ok2.addEventListener("click", function () {
      if (!R.commit() || !R.get()) return;
      var r2 = R.get(), h1 = it.a >= r1[0] && it.a <= r1[1], h2 = it.a >= r2[0] && it.a <= r2[1];
      R.lock(); R.answer(it.a, h2);
      var w1 = Math.log(r1[1] / r1[0]) / Math.log(dom[1] / dom[0]), w2 = R.width();
      var e1 = { k: "r", s: "fermi", ok: h1 ? 1 : 0, w: +w1.toFixed(3), d: RUN.ctx.fd1 || 0, ph: 1, i: st.i }, e2 = { k: "r", s: "fermi", ok: h2 ? 1 : 0, w: +w2.toFixed(3), d: R.dist(it.a), ph: 2, i: st.i };
      if (rp) { e1.rp = 1; e2.rp = 1; }
      logAns(e1); logAns(e2);
      var fr = { h1: h1 ? 1 : 0, h2: h2 ? 1 : 0, w1: +w1.toFixed(3), w2: +w2.toFixed(3), t: Date.now() }; if (rp) fr.rp = 1;
      ST.fermi.push(fr); save();
      haptic(h2 ? "good" : "bad");
      f.innerHTML = fbHTML(h2, h2 ? "הטווח השני פגע" : "הטווח השני החטיא", "",
        esc(it.e), '<div class="ans">' + (open ? "התשובה" : "התשובה, לפי ההנחות") + ': <b><bdi>' + fmtAns(it.a, "log") + "</bdi> " + esc(it.u) + '</b></div><div class="s">טווח ראשון (מהבטן): ' + (h1 ? "בתוך הטווח" : "מחוץ לטווח") + ". טווח שני (אחרי פירוק): " + (h2 ? "בתוך הטווח" : "מחוץ לטווח") + (w2 < w1 && h2 ? ". והוא גם צר יותר: פירוק נותן הערכה מדויקת יותר." : ".") + "</div>") + contBtn();
      bindNext(el, function () { done([{ k: "r", ok: h1, s: "fermi", rp: rp ? 1 : 0 }, { k: "r", ok: h2, s: "fermi", rp: rp ? 1 : 0 }]); });
    });
  }
};

/* ============ spaced review ============ */
STEPS.srs = function (st, el, done) {
  var id = st.id, p = id.split(":"), kind = p[0];
  var lab = kind === "l" ? "מתוך השיעור ״" + esc(lessonById(p[1]).t) + "״" : kind === "pp" ? "לזכור אנשים" : kind === "nm" ? "מספרים בעל פה" : "עובדה שהפתיעה אתכם בתרגול הכיול";
  var head = kicker("srs", "חזרה מרווחת") + '<p class="inst" style="margin-top:-4px">' + lab + "</p>";
  function grade(g, extra) { srsGrade(id, g); done({ k: "srs", ok: g === 2, g: g }); }
  if (kind === "pp") { pplRecall(st, el, head, pplFind(p[1]), pplFact(p[1], p[2]), grade); return; }
  if (kind === "nm") { numRecall(st, el, head, numFind(p[1]), grade); return; }
  if (kind === "r") {
    var it = RANGE[+p[1]];
    el.innerHTML = head + '<p class="qtext sm">' + esc(it[1]) + '</p><p class="inst">נסו להיזכר בתשובה, ורק אז הציגו אותה.</p><div data-f><div class="btn-row"><button class="btn wide soft" type="button" data-show>' + ic("eye") + "להציג תשובה</button></div></div>";
    el.querySelector("[data-show]").addEventListener("click", function () {
      el.querySelector("[data-f]").innerHTML = '<div class="fb good" style="border-color:var(--rule2)"><div class="ans" style="font-size:20px;margin:0">התשובה: <b><bdi>' + fmtAns(it[2], it[6]) + "</bdi> " + esc(it[3]) + "</b></div><p>" + esc(it[7]) + '</p></div><p class="inst" style="margin:16px 0 8px">כמה טוב זכרתם?</p><div class="tf" style="grid-template-columns:repeat(3,1fr)"><button type="button" data-g="0">לא זכרתי</button><button type="button" data-g="1">בערך</button><button type="button" data-g="2">זכרתי</button></div>';
      el.querySelectorAll("[data-g]").forEach(function (b) { b.addEventListener("click", function () { haptic("tap"); grade(+b.dataset.g); }); });
    });
  } else if (kind === "b") {
    var bt = BIN[+p[1]];
    el.innerHTML = head + '<p class="qtext sm">' + esc(bt[1]) + '</p><div class="tf"><button type="button" data-tf="1">' + ic("check") + 'נכון</button><button type="button" data-tf="0">' + ic("x") + 'לא נכון</button></div><div data-f></div>';
    el.querySelectorAll("[data-tf]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (el.dataset.done) return; el.dataset.done = 1;
        var ok = (b.dataset.tf === "1") === bt[2]; haptic(ok ? "good" : "bad");
        el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "זכרתם" : "עוד לא", "הטענה " + (bt[2] ? "נכונה" : "לא נכונה") + ".", esc(bt[3])) + contBtn();
        bindNext(el, function () { grade(ok ? 2 : 0); });
      });
    });
  } else {
    var L = lessonById(p[1]), q = L.b[+p[2]], ord = shuffle(q[2].map(function (_, i) { return i; }));
    el.innerHTML = head + '<p class="qtext sm">' + esc(q[1]) + '</p><div class="opts" data-o>' + ord.map(function (oi, k) { return '<button class="opt" type="button" data-oi="' + oi + '"><span class="k">' + "אבגד"[k] + "</span><span>" + esc(q[2][oi]) + "</span></button>"; }).join("") + '</div><div data-f></div>';
    el.querySelectorAll("[data-oi]").forEach(function (b) {
      b.addEventListener("click", function () {
        if (el.dataset.done) return; el.dataset.done = 1;
        var c = +b.dataset.oi, ok = c === q[3]; haptic(ok ? "good" : "bad");
        var box = el.querySelector("[data-o]"); box.classList.add("locked");
        box.querySelectorAll("[data-oi]").forEach(function (x) { var oi = +x.dataset.oi; if (oi === q[3]) x.classList.add("right"); else if (oi === c) x.classList.add("wrong"); });
        el.querySelector("[data-f]").innerHTML = fbHTML(ok, ok ? "זכרתם" : "עוד לא", "", esc(q[5])) + contBtn();
        bindNext(el, function () { grade(ok ? 2 : 0); });
      });
    });
  }
};

/* ============ summary ============ */
function finishRun() {
  var res = RUN.res, el = $("#stepIn");
  $("#playBar").style.width = "100%";
  if (RUN.kind === "duel") { $("#playCnt").textContent = ""; finishDuel(el); return; }
  if (RUN.kind === "bench") { $("#playCnt").textContent = ""; finishBench(el); return; }
  if (RUN.kind === "chal") { $("#playCnt").textContent = ""; finishChal(el); return; }
  /* answers to a question met before (rp) are counted on a line of their own and stay out of the calibration lines */
  var RP = res.filter(function (r) { return r && r.rp; }), cres = res.filter(function (r) { return r && !r.rp; });
  var P = cres.filter(function (r) { return r.k === "p"; }), R = cres.filter(function (r) { return r.k === "r"; }),
    T = res.filter(function (r) { return r.k === "t" || (r.k === "p" && r.s === "think"); }), M = res.filter(function (r) { return r.k === "m"; }),
    S = res.filter(function (r) { return r.k === "srs"; }), BM = res.filter(function (r) { return r.k === "bm"; });
  var calList = cres.filter(function (r) { return (r.k === "p" || r.k === "r" || r.k === "q") && r.s !== "think"; }).map(function (r) { return { k: r.k, p: r.p, ok: r.ok ? 1 : 0, c: r.c }; }),
    SP = cres.filter(function (r) { return r.k === "s"; });
  var cs = calc(calList), lines = [];
  var CP = P.filter(function (r) { return r.s !== "think"; });
  if (CP.length) lines.push(["ביטחון ממוצע מול דיוק", "<bdi>" + pct(mean(CP.map(function (r) { return r.p; }))) + "</bdi> מול <bdi>" + pct(mean(CP.map(function (r) { return r.ok ? 1 : 0; }))) + "</bdi>"]);
  if (R.length) {
    var lvs = {}; R.forEach(function (r) { var c = Math.round((r.c || .9) * 100), x = lvs[c] || (lvs[c] = [0, 0]); x[1]++; if (r.ok) x[0]++; });
    var lk = Object.keys(lvs);
    if (lk.length === 1) lines.push([lk[0] === "90" ? "טווחים שפגעו" : "טווחים של " + lk[0] + "% שפגעו", lvs[lk[0]][0] + " מתוך " + lvs[lk[0]][1]]);
    else lk.forEach(function (c) { lines.push(["טווחים של " + c + "% שפגעו", lvs[c][0] + " מתוך " + lvs[c][1] + " (היעד: " + c + "%)"]); });
  }
  var QQ = cres.filter(function (r) { return r.k === "q"; });
  if (QQ.length) lines.push(["בחירה מרובה: ביטחון מול דיוק", "<bdi>" + pct(mean(QQ.map(function (r) { return r.p; }))) + "</bdi> מול <bdi>" + pct(mean(QQ.map(function (r) { return r.ok ? 1 : 0; }))) + "</bdi>"]);
  if (SP.length) lines.push(["חלוקות הסתברות: ממוצע למקטע הנכון", "<bdi>" + Math.round(mean(SP.map(function (r) { return r.pj; }))) + "%</bdi>"]);
  if (T.length) lines.push(["שאלות חשיבה", T.filter(function (r) { return r.ok; }).length + " מתוך " + T.length]);
  M.forEach(function (m) { lines.push([m.label, m.val]); });
  if (BM.length) lines.push(["החלטות ב״הטיות עליכם״", String(BM.length)]);
  if (S.length) lines.push(["כרטיסי חזרה שזכרתם", S.filter(function (r) { return r.ok; }).length + " מתוך " + S.length]);
  if (RP.length) lines.push(["תשובות לשאלות שחזרו (לא נספרות בכיול)", String(RP.length)]);
  var oc = calList.length >= 4 ? cs.oc : null;
  if (oc != null) {
    lines.push(["מד הביטחון באימון", "<bdi>" + (oc > 0 ? "+" : oc < 0 ? "−" : "") + Math.abs(Math.round(oc)) + "</bdi> (" + verdict(oc).t + ")"]);
    ST.sessions.push({ t: Date.now(), oc: +oc.toFixed(1), n: calList.length }); if (ST.sessions.length > 80) ST.sessions.shift();
  }
  learnRunEnd();
  if (RUN.kind === "daily") { if (!ST.daily[dayNum()]) award(50); ST.daily[dayNum()] = 1; }
  if (RUN.cp != null && (calList.length || SP.length || RP.length)) lines.push(["ניקוד כיול באימון", "<bdi dir='ltr'>" + signed(RUN.cp) + "</bdi> נק׳"]);
  if (RUN.xp) lines.push(["XP שנצבר", "<bdi>+" + RUN.xp + "</bdi>" + (RUN.lvlUp ? " (עליתם לרמה " + RUN.lvlUp + ")" : "")]);
  touchDay(); save();
  var ins;
  if (R.length >= 3 && R.filter(function (r) { return r.ok; }).length / R.length < .6) ins = "היום רוב הטווחים החטיאו. בפעם הבאה, לפני האישור, שאלו את עצמכם: ״אם התשובה תהיה ממש מחוץ לטווח, כמה אופתע?״ ואם התשובה היא ״לא הרבה״, הרחיבו.";
  else if (CP.length >= 3 && cs.np && cs.meanP - cs.acc > .15) ins = "היום הביטחון שלכם היה גבוה בבירור מהדיוק. נסו לשמור את 90% ו-99% רק למקרים שבהם טעות באמת תדהים אתכם.";
  else if (!calList.length && BM.length && !M.length) ins = esc(BME_INFO[pick(BM).kind].tip);
  else if (!calList.length && M.length) ins = pick(MEM_TIPS);
  else if (!calList.length && T.length) ins = pick(THINK_TIPS);
  else ins = insights(1)[0];
  if (RUN.ctx && RUN.ctx.ins) ins = RUN.ctx.ins;
  /* once or twice a week, the daily summary offers one prediction from life in place of the bridge */
  var lp = RUN.kind === "daily" && lifePredDue();
  var sk = streak();
  el.innerHTML = '<div class="sum-hero">' + ic("trophy") + "<h2>" + (RUN.kind === "daily" ? "האימון היומי הושלם" : RUN.kind === "quick" ? "האימון המהיר הושלם" : (RUN.ctx && RUN.ctx.doneT) || "הסבב הושלם") + "</h2><p>" + (sk > 1 ? "רצף של " + sk + " ימים ברציפות" : RP.length ? "תשובות לשאלות שחזרו לא נכנסות לגרף הכיול" : "כל תשובה מוסיפה לגרף הכיול שלכם") + "</p></div>" +
    (lines.length ? '<div class="lines">' + lines.map(function (l) { return "<div><span>" + l[0] + "</span><b>" + l[1] + "</b></div>"; }).join("") + "</div>" : "") +
    '<div class="insight">' + ins + "</div>" +
    (RUN.kind === "daily" ? (lp ? lifePredHTML() : '<div class="insight bridge"><b class="bl">' + ic("bridge") + "גשר לחיים</b>" + BRIDGE[dayNum() % BRIDGE.length] + "</div>") : "") +
    '<div class="btn-row">' + (RUN.again ? '<button class="btn soft" type="button" data-again>עוד סבב</button>' : "") + '<button class="btn" type="button" data-end>סיום</button></div>';
  $("#playCnt").textContent = "";
  var again = RUN.again;
  el.querySelector("[data-end]").addEventListener("click", function () { closeLayer("play", true); });
  if (again) el.querySelector("[data-again]").addEventListener("click", function () { var o = again(); RUN = null; startRunInPlace(o); });
  if (lp) { var LP = lifeP(); LP.last = dayNum(); LP.n = (LP.n || 0) + 1; save(); lifePredBind(el.querySelector("[data-lp]")); }
  var li = levelInfo();
  el.querySelector(".sum-hero").insertAdjacentHTML("afterend", '<div class="sumlv"><span>רמה ' + li.L + ": " + li.t + '</span><span class="bar"><i style="width:' + li.pct + '%"></i></span><span class="ltr">' + li.into + " / " + li.need + " XP</span></div>");
  setTimeout(checkAch, 400);
}
var BRIDGE = [
  "היום, לפני שאתם מתחילים משימה, כתבו כמה זמן היא תיקח, כטווח של 80%. בסוף, בדקו. אפשר לעשות את זה ב״הערכות זמן״ בלשונית כיול.",
  "בפעם הבאה שמישהו אומר ״בטוח״, שאלו בשקט: ״כמה אחוז?״. רוב ״בטוח״ ביומיום הוא בעצם 70% עד 80%.",
  "בחרו החלטה אחת מהשבוע, ותנו לה אחוז: מה הסיכוי שזה יעבוד? רשמו אותה ביומן התחזיות, ותבדקו בהמשך.",
  "כשאתם נותנים הערכה בעבודה, תנו טווח ולא מספר אחד. ״בין שלושה לחמישה ימים״ מלמד את השומע יותר מ״ארבעה ימים״.",
  "במחקר אחד, אימון כיול כללי עבר רק באופן חלקי לתחום מקצועי, כי המשתתפים לא זיהו שהמיומנות רלוונטית גם שם. לכן כדאי לתרגל בכוונה דווקא בתחום שחשוב לכם: נסו תחזית אחת היום על משהו מהעבודה או מהבית.",
  "כששאלה מרגישה קשה, הביטחון נוטה להיות גבוה מדי. כשהיא מרגישה קלה, הוא נוטה להיות נמוך מדי. שימו לב לזה בפעם הבאה שאתם מנחשים.",
  "לפני שאתם קובעים לוח זמנים, חשבו על הפעם האחרונה שעשיתם משהו דומה: כמה זמן זה לקח בפועל? זו נקודת הפתיחה הטובה ביותר.",
  "כשאתם מתלבטים בין שתי אפשרויות, תנו לכל אחת אחוז, ולא רק ״כנראה״. המספר מכריח לשאול מה יגרום לכם לשנות אותו.",
  "לפני שאתם קונים משהו יקר, כתבו מה הסיכוי שתשתמשו בו לפחות פעם בשבוע בעוד חודש. בדקו את עצמכם כשהחודש עובר.",
  "כשאתם קוראים כותרת עם מספר מפחיד, שאלו: ״מתוך כמה?״. שיעור הבסיס (כמה הדבר נפוץ מלכתחילה) משנה את התמונה כמעט תמיד.",
  "נסו היום ״בדיקת שבוע הבא״: כתבו משפט אחד על מה שאתם בטוחים שיקרה בשבוע הבא, עם אחוז. בעוד שבוע תדעו כמה הייתם מכוילים.",
  "כשמישהו מבקש מכם הערכה בטלפון, אמרו את הטווח בקול: ״בין... ל...״. המשפט עצמו מזכיר לכם שאתם לא יודעים בדיוק.",
  "לפני שיחה חשובה, כתבו מה הסיכוי שהיא תסתיים בתוצאה שאתם רוצים. אחרי השיחה, בדקו. עם הזמן תראו אם אתם אופטימיים מדי.",
  "אם אתם בטוחים במשהו ב-100%, חפשו דרך אחת שבה אתם עלולים לטעות. אם מצאתם, הביטחון האמיתי כנראה נמוך יותר.",
  "כשאתם מתכננים יום, הוסיפו לכל משימה רבע מהזמן שהערכתם. אחרי שבוע, בדקו אם התוספת הספיקה או שצריך יותר.",
  "בפעם הבאה שתשמעו תחזית, למשל על מזג האוויר או על כלכלה, שאלו מה הסיכוי שהיא תתגשם, ולא רק מה היא אומרת.",
  "כשאתם מנחשים כמה משהו עולה לפני שאתם רואים את המחיר, תנו טווח. אחרי כמה פעמים תדעו אם הטווחים שלכם רחבים מספיק.",
  "כשאתם משתכנעים ממשהו שקראתם, שאלו: ״מה הייתי מצפה לראות אם זה לא נכון?״. אם התשובה היא ״בדיוק את אותו הדבר״, הראיה חלשה.",
  "שמרו ברשימה בטלפון שלוש החלטות מהחודש, עם מה שציפיתם שיקרה. בסוף החודש, השוו. זה יומן תחזיות קטן משלכם.",
  "כשאתם לא בטוחים בתשובה במבחן או בשיחה, נסו לומר ״אני חושב שכן, בערך 70%״. זה משפט כן, וגם עוזר לאחרים להחליט.",
  "הערכת זמן נסיעה היא אימון כיול חינמי: לפני שאתם יוצאים, נחשו את זמן ההגעה כטווח, ובדקו כשאתם מגיעים.",
  "כשאתם שומעים סיפור מרשים על הצלחה, שאלו כמה אחרים ניסו אותו דבר ונכשלו. את הכישלונות שומעים הרבה פחות.",
  "כשאתם מחליטים על סמך ניסיון של פעם אחת, שאלו את עצמכם אם הייתם מגיעים לאותה מסקנה אחרי חמש פעמים. מקרה אחד יכול להטעות.",
  "כשאתם מעריכים כמה זמן ייקח לילד או לחבר להתארגן, נחשו טווח ובדקו. גם הערכות על אנשים אחרים צריכות כיול.",
  "לפני שאתם מתחילים לקרוא ספר או לראות סדרה, כתבו מה הסיכוי שתסיימו. זו דרך פשוטה ללמוד על האופטימיות שלכם.",
  "כשאתם מתווכחים, נסו לומר במספר עד כמה אתם בטוחים. לעיתים קרובות מתברר ששני הצדדים בטוחים פחות ממה שנשמע.",
  "כשתוכנית משתבשת, שאלו מה הייתה ההערכה המקורית ולמה היא פספסה. לא כדי להאשים, אלא כדי לתקן את ההערכה הבאה.",
  "נסו לנחש את התוצאה של משחק או של בחירות שמעניינים אתכם, באחוזים. אחרי עשר תחזיות כאלה כבר אפשר לראות מגמה.",
  "כשאתם בוחרים בין שני מסלולים לעבודה או לבית, אל תשאלו רק איזה מהיר יותר בדרך כלל, אלא גם עד כמה הוא משתנה מיום ליום."
];
var MEM_TIPS = [
  "הזיכרון נבנה ב<b>שליפה</b>, לא בחשיפה. נסו להיזכר בתרגיל הזה שוב בעוד שעה, בלי להציץ: זה האימון האמיתי.",
  "תמונה <b>חיה, מוגזמת ובתנועה</b> נזכרת הרבה יותר מתמונה רגילה. אם פריט ״ברח״, בפעם הבאה השקיעו בו עוד שנייה אחת של דמיון.",
  "מה שעובר מתרגיל לחיים הוא <b>האסטרטגיה</b>: גושים, מקומות, סיפור. נסו להשתמש באחת מהן היום, ברשימת קניות או במספר טלפון.",
  "שינה אחרי למידה עוזרת לייצב את הזיכרון. תרגול בערב, ושליפה למחרת בבוקר, הם שילוב טוב במיוחד.",
  "אם הניבוי שלכם היה רחוק מהתוצאה, זה מידע חשוב: <b>גם זיכרון צריך כיול</b>. מי שיודע כמה הוא זוכר, יודע מתי לרשום.",
  "<b>גושים</b> (קיבוץ פריטים לקבוצות קטנות) מקטינים את העומס: מספר של עשר ספרות זוכרים בקלות יותר כשלושה גושים מאשר כעשר ספרות בודדות.",
  "כשפוגשים מישהו חדש, אמרו את השם שלו בקול <b>פעם אחת בשיחה</b>, וחברו אותו לתמונה. החזרה המיידית עוזרת לשם להיקלט.",
  "<b>מרווחים</b> מנצחים דחיסה: שלוש חזרות קצרות לאורך כמה ימים עדיפות על חזרה ארוכה אחת באותו ערב.",
  "כשאתם לומדים משהו, נסו <b>להסביר אותו במילים שלכם</b>, כאילו לחבר. מה שקשה להסביר הוא בדיוק מה שעוד לא נקלט.",
  "<b>ארמון הזיכרון</b> (שיטת המקומות): מניחים כל פריט בנקודה במסלול מוכר, כמו הבית שלכם, ואחר כך ״הולכים״ במסלול ואוספים אותם.",
  "כשפריט נשכח, אל תציצו מיד. נסו עוד כמה שניות להיזכר: <b>מאמץ השליפה</b> עצמו מחזק את הזיכרון, גם אם בסוף צריך להציץ.",
  "<b>סיפור קצר</b> שמחבר את הפריטים אחד לשני, ״הפיל ישב על המטריה והפיל עליה עוגה״, הופך רשימה מנותקת לרצף שקל לשחזר.",
  "<b>ערבוב</b> נושאים בתרגול (במקום לתרגל נושא אחד ברצף) מרגיש קשה יותר, אבל בדרך כלל משאיר זיכרון חזק יותר.",
  "כשאתם רוצים לזכור משהו מחר בבוקר, כמו לקחת מפתחות, <b>דמיינו את הרגע עצמו</b>: את הדלת, את היד שמושטת. התמונה תקפוץ בזמן הנכון.",
  "זיכרון של פרטים בסיפור עובד טוב יותר כשמחפשים <b>מספרים, שמות וצבעים</b> כבר בזמן הקריאה. אלה הפרטים שהשאלות נוטות לבדוק."
];
var THINK_TIPS = [
  "כשתשובה קופצת לראש מהר בשאלה עם מספרים, זה הרגע <b>לעצור ולבדוק</b>. מהירות היא לא סימן לנכונות.",
  "בשאלות הסתברות, תרגמו אחוזים ל<b>מספרי אנשים</b>: מתוך 1,000, כמה? רוב הטעויות נעלמות.",
  "לפני שמאמינים לקשר בין שני דברים, שאלו: <b>מה עוד שונה בין הקבוצות?</b> ואולי הכיוון הפוך?",
  "הגנה טובה מהטיות היא <b>נוהל קבוע</b>, לא כוונה טובה: כתבו הערכה לפני שרואים מספר של מישהו אחר.",
  "כשמישהו מציג רק את ההצלחות, שאלו <b>כמה ניסו ונכשלו</b>. מי שנכשל בדרך כלל לא מספר, וזה גורם להצלחה להיראות נפוצה מכפי שהיא.",
  "<b>מדגם קטן</b> נותן תוצאות קיצוניות יותר: בית חולים קטן יראה יותר ימים חריגים מבית חולים גדול, גם בלי שום סיבה מיוחדת.",
  "אחרי תוצאה קיצונית, הפעם הבאה נוטה להיות <b>קרובה יותר לממוצע</b>. זו לא בהכרח השפעה של שבח או נזיפה, אלא חזרה טבעית לממוצע.",
  "כשמספר ראשון שאתם שומעים משפיע על ההערכה שלכם (<b>עיגון</b>), נסו לחשוב מאפס: מאיפה הייתם מתחילים אילו לא שמעתם אותו?",
  "כשמשהו מוצג כ״90% הצלחה״ או כ״10% כישלון״, זו <b>אותה עובדה</b>. אם ההחלטה שלכם משתנה לפי הניסוח, עצרו ובדקו שוב.",
  "הערכה גסה (<b>פרמי</b>) מתחילה מפירוק: כמה אנשים, כמה פעמים, כמה כל פעם. כל חלק קל לנחש, והטעויות נוטות לקזז זו את זו.",
  "כשאתם רוצים לבדוק רעיון, חפשו <b>ראיה שיכולה להפריך אותו</b>, לא רק כזו שמתאימה לו. ראיה שמתאימה גם להסבר אחר לא מוכיחה הרבה.",
  "״זה נדיר, ולכן כנראה זה לא זה״ ו״זה מתאים בדיוק לתיאור, ולכן כנראה זה זה״: <b>צריך לשקלל את שניהם</b>. זה כל הרעיון של עדכון אמונה."
];
function startRunInPlace(o) { RUN = { title: o.title, steps: o.steps, i: -1, res: [], kind: o.kind || "practice", again: o.again || null, ctx: o.ctx || {}, tok: 0, timers: [] }; $("#playTtl").textContent = o.title; learnRunStart(); nextStep(); }
