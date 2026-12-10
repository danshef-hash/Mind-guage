/* ============ stage F (December 2026): does the training carry over to life? ============
   1. "האם זה עובד, גם בחיים?" (workCard, on the progress screen): calibration in the predictions journal and in the time
      estimates for real tasks, set against calibration in the app; the memory tools whose content is your own; and the
      biases. Each line shows how it started next to how it is now. With few results a difference can be chance, and the
      card says so.
   2. The question inventory (invCard): how many questions never answered are left in each bank, and how long they last
      at the pace of the last four weeks.
   3. Results from life steer the daily session (lifeFocus, used by dailyPlan in learn.js): clear overconfidence in the
      journal (overall, or in one area of life) adds a 90% range, clear underconfidence adds a statement, and time
      estimates that miss their 80% target add an 80% range. "מה האפליקציה למדה" shows it, turns it off and restarts it. */
var LIFE_J = 8, LIFE_T = 6;
/* calibration of predictions from life. P: journal answers, where p is the confidence in the outcome that was favoured.
   "over" and "under" only when the stated confidence is outside the plausible range of the hit rate (Wilson, 90%) */
function lifeJ(P) {
  var n = P.length, k = P.filter(function (e) { return e.ok; }).length, mp = n ? mean(P.map(function (e) { return e.p; })) : null, wi = wilson(k, n), a = n ? k / n : null;
  return { n: n, k: k, acc: a, mp: mp, oc: n ? (mp - a) * 100 : null, se: n ? 100 * Math.sqrt(Math.max(a * (1 - a), .05) / n) : null,
    st: n < LIFE_J ? "few" : mp > wi[1] ? "over" : mp < wi[0] ? "under" : "ok" };
}
/* the journal (overall and by area of life) and the time estimates. all: every result; otherwise since the last restart */
function lifeCal(all) {
  var since = all ? 0 : (LS().rs.life || 0), CL = calLog();
  var J = CL.filter(function (e) { return e.k === "p" && e.s === "own" && (e.t || 0) > since; }), T = CL.filter(function (e) { return e.k === "r" && e.s === "plan" && (e.t || 0) > since; });
  var dom = {}; DOMS.forEach(function (d) { dom[d[0]] = lifeJ(J.filter(function (e) { return (e.dm || "other") === d[0]; })); });
  var tk = T.filter(function (e) { return e.ok; }).length, tn = T.length, twi = wilson(tk, tn);
  return { J: J, T: T, j: lifeJ(J), dom: dom, t: { n: tn, k: tk, rate: tn ? tk / tn : null, st: tn < LIFE_T ? "few" : .8 > twi[1] ? "narrow" : .8 < twi[0] ? "wide" : "ok" } };
}
/* the clearest gap from life, and the question it adds to the daily session; null when there is none or it is turned off */
function lifeFocus() {
  if (!LS().on.life) return null;
  var C = lifeCal(), cands = [];
  var doms = DOMS.map(function (d) { return { dm: d[0], s: C.dom[d[0]] }; }).filter(function (x) { return x.s.st === "over" || x.s.st === "under"; })
    .sort(function (a, b) { return Math.abs(b.s.oc) - Math.abs(a.s.oc); });
  if (doms.length) cands.push({ f: doms[0].s.st === "over" ? "jover" : "junder", s: doms[0].s, dm: doms[0].dm === "other" ? null : doms[0].dm, gap: Math.abs(doms[0].s.oc) });
  else if (C.j.st === "over" || C.j.st === "under") cands.push({ f: C.j.st === "over" ? "jover" : "junder", s: C.j, dm: null, gap: Math.abs(C.j.oc) });
  if (C.t.st === "narrow" || C.t.st === "wide") cands.push({ f: "t" + C.t.st, s: C.t, gap: Math.abs(C.t.rate - .8) * 100 });
  cands.sort(function (a, b) { return b.gap - a.gap; });
  var f = cands[0]; if (!f) return null;
  f.add = f.f === "junder" ? { type: "bin" } : { type: "rng", c: f.f === "jover" ? .9 : .8 };
  f.text = lifeFocusText(f);
  f.note = { jover: "מהחיים: ביומן התחזיות יש לכם ביטחון יתר. כאן מתרגלים טווח רחב מספיק.", junder: "מהחיים: ביומן התחזיות אתם צודקים יותר ממה שאתם מעריכים. כאן מתרגלים להעז כשאתם יודעים.",
    tnarrow: "מהחיים: בהערכות הזמן הטווחים שלכם צרים מדי. כאן מתרגלים טווח של 80% אמיתי.", twide: "מהחיים: בהערכות הזמן הטווחים שלכם רחבים מדי. כאן מתרגלים טווח של 80% מדויק יותר." }[f.f];
  return f;
}
function lifeFocusText(f) {
  var s = f.s, where = f.dm ? ", בתחום ״" + domName(f.dm) + "״," : "";
  if (f.f === "jover") return "ביומן התחזיות" + where + " הביטחון שלכם גבוה ב-<bdi>" + Math.round(s.oc) + "</bdi> נקודות ממה שקרה (" + s.n + " תחזיות). לכן באימון היומי יש עוד טווח של <bdi>90%</bdi>, לתרגל טווח רחב מספיק.";
  if (f.f === "junder") return "ביומן התחזיות" + where + " התחזיות שהעדפתם התממשו יותר ממה שהערכתם, בכ-<bdi>" + Math.round(-s.oc) + "</bdi> נקודות (" + s.n + " תחזיות). לכן באימון היומי יש עוד טענה, לתרגל אחוז ביטחון גבוה כשאתם יודעים.";
  if (f.f === "tnarrow") return "בהערכות הזמן למשימות, רק <bdi>" + pct(s.rate) + "</bdi> מ-" + s.n + " המשימות הסתיימו בתוך טווח של <bdi>80%</bdi>. לכן באימון היומי יש עוד טווח של <bdi>80%</bdi>.";
  return "בהערכות הזמן למשימות, <bdi>" + pct(s.rate) + "</bdi> מ-" + s.n + " המשימות הסתיימו בתוך הטווח, יותר מהיעד של <bdi>80%</bdi>: הטווחים רחבים מדי. לכן באימון היומי יש עוד טווח של <bdi>80%</bdi>, לתרגל טווח מדויק יותר.";
}

/* ---------- the card ---------- */
/* the first half and the last half of a list of results, once there are at least min of them */
function workHalf(L, min, f) { if (L.length < min) return null; var h = Math.floor(L.length / 2); return [f(L.slice(0, h)), f(L.slice(-h))]; }
function workRow(key, name, what, val, sub) {
  return '<div data-wk="' + key + '"><span class="nm"><b>' + name + "</b><small>" + what + '</small></span><span class="v"><b>' + val + "</b>" + (sub ? "<small>" + sub + "</small>" : "") + "</span></div>";
}
function workCard() {
  var A = calc(calLog().filter(function (e) { return e.s !== "own" && e.s !== "plan" && e.s !== "think"; })), aOK = A.n >= 10 && A.oc != null;
  var C = lifeCal(true), J = C.j, T = C.t, R = (ST.bench && ST.bench.res) || [], base = benchBase(), last = R[R.length - 1], rows = [];
  var sg = function (v) { return "<bdi dir='ltr'>" + signed(v) + "</bdi>"; };
  /* calibration in the app, and the monthly check against the opening check */
  rows.push(workRow("app", "כיול באפליקציה", "שאלות ידע, תחזיות לאחור ותפיסה, בנקודות ביטחון יתר", aOK ? sg(A.oc) + " נק׳" : "עוד " + (10 - A.n) + " תשובות",
    base ? (last !== base ? "בדיקת הפתיחה " + sg(base.oc) + ", האחרונה " + sg(last.oc) : "בדיקת הפתיחה: " + sg(base.oc)) : "עוד לא נעשתה בדיקת פתיחה"));
  /* the journal */
  var jh = workHalf(C.J, 2 * LIFE_J, function (L) { return lifeJ(L).oc; });
  rows.push(workRow("journal", "כיול ביומן התחזיות", "תחזיות על החיים שהוכרעו, בנקודות ביטחון יתר", J.n >= LIFE_J ? sg(J.oc) + " נק׳" : (J.n ? J.n + " מתוך " + LIFE_J : "עוד אין"),
    (J.n ? "ביטחון <bdi>" + pct(J.mp) + "</bdi>, התממש <bdi>" + pct(J.acc) + "</bdi>" : "") + (jh ? "<br>בהתחלה " + sg(jh[0]) + ", לאחרונה " + sg(jh[1]) : "")));
  /* time estimates for real tasks */
  var th = workHalf(C.T, 2 * LIFE_T, function (L) { return L.filter(function (e) { return e.ok; }).length / L.length; });
  rows.push(workRow("plan", "הערכות זמן למשימות", "משימות שהסתיימו בתוך טווח של 80%", T.n ? "<bdi>" + pct(T.rate) + "</bdi>" : "עוד אין", T.n ? "מתוך " + T.n + ", היעד <bdi>80%</bdi>" + (th ? "<br>בהתחלה <bdi>" + pct(th[0]) + "</bdi>, לאחרונה <bdi>" + pct(th[1]) + "</bdi>" : "") : ""));
  /* memory with your own content */
  var LR = listState().res, LSt = listStats(), lh = workHalf(LR, 4, function (L) { return sum(L.map(function (r) { return r.g; })) / sum(L.map(function (r) { return r.n; })); });
  rows.push(workRow("lists", "הרשימה שלי", "מה שנשאר מרשימות אמיתיות, בכניסה הבאה", LSt.n ? "<bdi>" + pct(LSt.rate) + "</bdi>" : "עוד אין",
    (LSt.n ? plural(LSt.n, "רשימה אחת", "רשימות") + (LSt.un ? ", בשימוש בחיים: " + LSt.uk + " מתוך " + LSt.un : "") : "") + (lh ? "<br>בהתחלה <bdi>" + pct(lh[0]) + "</bdi>, לאחרונה <bdi>" + pct(lh[1]) + "</bdi>" : "")));
  function rec7(list) { var R7 = list.filter(function (x) { return x[2] >= 7; }).sort(function (a, b) { return a[0] - b[0]; }); return { n: R7.length, h: workHalf(R7, 6, function (L) { return L.filter(function (x) { return x[1] === 2; }).length / L.length; }) }; }
  var NR = rec7(numReviews()), n7 = numRec7(), PR7 = rec7(pplReviews()), p7 = pplRec7();
  rows.push(workRow("nums", "מספרים בעל פה", "נזכרתם במדויק, שבוע ויותר אחרי החזרה הקודמת", n7 != null ? "<bdi>" + pct(n7) + "</bdi>" : "עוד אין", (NR.n ? "מתוך " + NR.n + " חזרות" : "") + (NR.h ? "<br>בהתחלה <bdi>" + pct(NR.h[0]) + "</bdi>, לאחרונה <bdi>" + pct(NR.h[1]) + "</bdi>" : "")));
  rows.push(workRow("people", "לזכור אנשים", "שמות ופרטים שנזכרתם, שבוע ויותר אחרי החזרה הקודמת", p7 != null ? "<bdi>" + pct(p7) + "</bdi>" : "עוד אין", (PR7.n ? "מתוך " + PR7.n + " חזרות" : "") + (PR7.h ? "<br>בהתחלה <bdi>" + pct(PR7.h[0]) + "</bdi>, לאחרונה <bdi>" + pct(PR7.h[1]) + "</bdi>" : "")));
  /* biases: in how many kinds the effect got smaller from the first decisions to the last */
  var BS = bmeStats(), bk = BME_KINDS.filter(function (k) { return BS[k].first != null; }), better = bk.filter(function (k) { return Math.abs(BS[k].last) < Math.abs(BS[k].first); }).length, ball = sum(BME_KINDS.map(function (k) { return BS[k].all; }));
  rows.push(workRow("bias", "הטיות עליכם", "בכמה סוגי הטיות ההשפעה קטנה מההחלטות הראשונות לאחרונות", bk.length ? better + " מתוך " + bk.length : "עוד אין", ball ? plural(ball, "החלטה אחת", "החלטות") + (bk.length ? "" : "<br>השוואה אחרי 4 החלטות לפחות מאותו סוג") : ""));
  /* the bottom line: the journal against the app */
  var v;
  if (J.n < LIFE_J) v = "הבדיקה הכי ישירה היא יומן התחזיות: ביטחון על דברים אמיתיים, בלי שום עזרה. כדי להשוות אותו לאפליקציה צריך לפחות " + LIFE_J + " תחזיות שהוכרעו" + (J.n ? " (יש " + J.n + ")." : ".");
  else if (!aOK) v = "ביומן התחזיות יש מספיק תחזיות, ובאפליקציה עוד חסרות תשובות כדי להשוות.";
  else {
    var d = J.oc - A.oc, band = Math.max(5, 1.65 * J.se);
    v = Math.abs(d) <= band ? "הכיול ביומן קרוב לכיול באפליקציה: הפרש של " + sg(d) + " נקודות, בתוך הרעש של " + J.n + " תחזיות. זה הסימן שהמיומנות עוברת לחיים."
      : d > 0 ? "ביומן הביטחון שלכם גבוה ב-<bdi>" + Math.round(d) + "</bdi> נקודות יותר מבאפליקציה: המיומנות עוד לא עוברת במלואה לחיים." + (lifeFocus() ? " האימון היומי כבר מוסיף תרגול בגלל זה." : "")
        : "ביומן אתם זהירים יותר מבאפליקציה, ב-<bdi>" + Math.round(-d) + "</bdi> נקודות: התחזיות שהעדפתם מתממשות יותר ממה שהערכתם." + (lifeFocus() ? " האימון היומי כבר מוסיף תרגול בגלל זה." : "");
  }
  return '<div class="card" data-workcard><h3>האם זה עובד, גם בחיים?</h3><p class="cap">המטרה של האימון היא החיים, לא האפליקציה. כאן הכיול בתחזיות אמיתיות לצד הכיול בשאלות, והכלים שבהם התוכן שלכם. בכל שורה: איך התחלתם ואיך עכשיו.</p>' +
    '<div class="bmelist wrk">' + rows.join("") + '</div><div class="insight" data-workv>' + v + "</div>" +
    (J.n < LIFE_J ? '<button class="btn soft wide" type="button" data-a="journal">' + ic("journal") + "ליומן התחזיות</button>" : "") +
    '<p class="note">״בהתחלה״ ו״לאחרונה״ הם החצי הראשון והחצי האחרון של התוצאות בכל שורה. עם מעט תוצאות, הבדל כזה יכול להיות מקרי.</p></div>';
}

/* ---------- the question inventory ---------- */
var INV = [["r", "שאלות טווח", "גם לבחירה מרובה ולחלוקת הסתברות"], ["b", "טענות", "נכון או לא, עם ביטחון"], ["pc", "תחזיות לאחור", ""], ["f", "שאלות פרמי", ""], ["th", "שאלות חשיבה", "בלי השאלות שנוצרות עם מספרים חדשים"]];
var INV_C = { st: null, L: null, n: -1, o: null };
/* when each question was first answered, by bank and fingerprint. Fermi questions met before stage E count, with no time */
function invFirst() {
  var L = ST.log; if (INV_C.st === ST && INV_C.L === L && INV_C.n === L.length) return INV_C.o;
  var cur = contentIx(), o = { r: {}, b: {}, pc: {}, f: {}, th: {} };
  L.forEach(function (e) { var b = logBank(e), fp = b && o[b] && cur[b][e.i]; if (fp && !(fp in o[b])) o[b][fp] = e.t || 0; });
  (ST.rpf || []).forEach(function (fp) { if (!(fp in o.f)) o.f[fp] = 0; });
  INV_C = { st: ST, L: L, n: L.length, o: o };
  return o;
}
/* per bank: questions available to practice (chosen topics, not set aside), never answered, and new ones met per day */
function invStats() {
  var F = invFirst(), cur = contentIx(), now = Date.now();
  return INV.map(function (x) {
    var b = x[0], arr = ixBank(b), ok = b === "r" || b === "b" ? bankOK(b) : null, tot = 0, left = 0;
    for (var i = 0; i < arr.length; i++) { if (ok && !ok(i)) continue; tot++; if (!(b === "th" ? cur.th[i] in F.th : rpSeen(b, i))) left++; }
    var ts = Object.keys(F[b]).map(function (k) { return F[b][k]; }).filter(function (t) { return t > 0; }), first = ts.length ? Math.min.apply(null, ts) : 0;
    var span = first ? Math.min(28, Math.max(7, (now - first) / 864e5)) : 0, recent = ts.filter(function (t) { return t > now - 28 * 864e5; }).length, pace = span ? recent / span : 0;
    return { b: b, lab: x[1], note: x[2], tot: tot, left: left, pace: pace, days: pace > 0 ? left / pace : null };
  });
}
function invDays(d) {
  if (d == null) return "—";
  if (d < 1) return "פחות מיום";
  if (d < 60) return "כ-" + Math.round(d) + " ימים";
  if (d < 730) return "כ-" + Math.round(d / 30.4) + " חודשים";
  return "יותר משנתיים";
}
function invHead(S) {
  var soon = S.filter(function (s) { return s.days != null; }).sort(function (a, b) { return a.days - b.days; })[0], out = S.filter(function (s) { return !s.left; });
  if (out.length) return "נגמרו: " + out.map(function (s) { return s.lab; }).join(", ") + ". השאלות בהם חוזרות";
  return soon ? "הכי קרוב להיגמר: " + soon.lab + ", בעוד " + invDays(soon.days) : "כמה שאלות חדשות נשארו בכל מאגר";
}
function invCard() {
  var S = invStats();
  return '<div class="card" data-invcard><h3>מלאי שאלות</h3><p class="cap">כמה שאלות שעוד לא עניתם עליהן נשארו בכל מאגר, ולכמה זמן הן יספיקו בקצב של ארבעת השבועות האחרונים. כשמאגר נגמר הוא מתחיל מחדש, והשאלות מסומנות ״שאלה שחוזרת״ ולא נספרות בכיול.</p>' +
    '<table class="tbl"><thead><tr><th>מאגר</th><th>חדשות שנשארו</th><th>יספיקו בקצב הנוכחי</th></tr></thead><tbody>' +
    S.map(function (s) { return '<tr data-inv="' + s.b + '"><td>' + s.lab + (s.note ? '<br><small class="invn">' + s.note + "</small>" : "") + "</td><td><bdi>" + group(s.left) + "</bdi> מתוך <bdi>" + group(s.tot) + "</bdi></td><td>" + (s.left ? invDays(s.days) : "נגמרו") + "</td></tr>"; }).join("") +
    '</tbody></table><p class="note">בטווחים ובטענות נספרות רק שאלות מהנושאים שבחרתם, בלי השאלות ששמורות לבדיקה החודשית ובלי שאלות שהוצאו מהתרגול. ״—״: עוד אין קצב, כי לא עניתם על שאלות חדשות מהמאגר הזה.</p></div>';
}
