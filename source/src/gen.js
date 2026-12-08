/* Generated thinking questions: the same reasoning patterns as the bank (at least once, expected value, weighted average,
   dice sums, absolute and relative risk, percent up and down, successive discounts, average speed, reverse discount,
   percent versus percentage points), with fresh numbers each time, so an answer cannot be remembered, only worked out.
   genThink(t, lv) returns a THINK-shaped item {t, c, q, o, a:0, h, e, g:1}; lv is the target level (1 to 3). */

function gRand(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
function gPick(a) { return a[Math.floor(Math.random() * a.length)]; }
/* a number as Hebrew text uses it: thousands separators, at most `dec` decimals, no trailing zeros */
function gN(x, dec) {
  var p = Math.pow(10, dec == null ? 1 : dec), v = Math.round(x * p) / p, neg = v < 0, s = Math.abs(v).toFixed(dec == null ? 1 : dec);
  if (s.indexOf(".") >= 0) s = s.replace(/0+$/, "").replace(/\.$/, "");
  var parts = s.split("."); parts[0] = parts[0].replace(/\B(?=(\d{3})+(?!\d))/g, ",");
  return (neg ? "−" : "") + parts.join(".");
}
function gGcd(a, b) { return b ? gGcd(b, a % b) : a; }
function gFrac(n, d) { var g = gGcd(n, d); return (n / g) + "/" + (d / g); }
/* options: the right answer first, then up to `k` distinct wrong ones (first from the list, then from the backups) */
function gOpts(right, wrongs, backups, k) {
  var o = [right];
  wrongs.concat(backups || []).forEach(function (w) { if (o.length < (k || 3) + 1 && w != null && o.indexOf(w) < 0) o.push(w); });
  return o;
}
/* level for this question: near the target, sometimes one step off */
function gLevel(lv) {
  var w = [1, 2, 3].map(function (d) { return Math.exp(-(d - lv) * (d - lv) / 1.1); });
  return [1, 2, 3][wIndex(w)];
}

var GEN = {
  prob: {
    /* at least once in n independent tries */
    once: function (L) {
      var ctx = gPick([["האוטובוס יאחר", "ימים", "אחד"], ["יירד גשם", "ימים", "אחד"], ["תקבלו שיחה ממספר לא מוכר", "ימים", "אחד"], ["הרמזור הראשון בדרך יהיה ירוק", "נסיעות", "אחת"], ["תמצאו חניה ליד הבית", "ערבים", "אחד"]]);
      var p = L === 1 ? gPick([50, 40, 30]) : L === 2 ? gPick([20, 25, 10, 30]) : gPick([5, 10, 15]);
      var n = L === 1 ? gRand(2, 3) : L === 2 ? gRand(3, 6) : gRand(7, 14);
      var none = Math.pow(1 - p / 100, n), r = Math.round(100 * (1 - none));
      var naive = p * n, nn = Math.round(100 * none);
      return {
        q: "בכל " + ctx[2] + " מה" + ctx[1] + " יש סיכוי של " + p + "% ש" + ctx[0] + ", בלי קשר למה שקרה בפעמים האחרות. מה הסיכוי שזה יקרה לפחות פעם אחת ב-" + n + " " + ctx[1] + "?",
        o: gOpts("כ-" + r + "%", ["כ-" + naive + "%", "כ-" + p + "%", "כ-" + nn + "%"], ["כ-" + Math.min(99, r + 12) + "%", "כ-" + Math.max(1, r - 15) + "%"]),
        h: "קל יותר לחשב קודם את הסיכוי שזה לא יקרה אף פעם.",
        e: "הסיכוי שזה לא יקרה בפעם אחת הוא " + (100 - p) + "%. הסיכוי שזה לא יקרה באף אחת מ-" + n + " הפעמים: " + gN(1 - p / 100, 2) + " בחזקת " + n + ", כלומר כ-" + gN(100 * none, 1) + "%. לכן הסיכוי שזה יקרה לפחות פעם אחת הוא כ-" + r + "%. חיבור הסיכויים (" + n + " × " + p + "%) נותן תשובה גבוהה מדי, כי הוא סופר כמה פעמים את המקרים שבהם זה קורה יותר מפעם אחת."
      };
    },
    /* expected value of a simple game */
    ev: function (L) {
      var N = L === 1 ? 10 : L === 2 ? gPick([20, 50]) : gPick([100, 200, 1000]);
      var v = L === 3 ? gPick([2, 3, 4, 6, 8]) + gPick([0, .5]) : gPick([2, 3, 4, 5, 6]);
      var W = Math.round(v * N), C = v + gPick([-2, -1, 1, 2, 3]) * (L === 3 ? 1 : 1);
      if (C < 1) C = v + 2;
      var ev = v - C, abs = gN(Math.abs(ev)), right = ev < 0 ? "מפסידים בממוצע " + abs + " ש״ח" : "מרוויחים בממוצע " + abs + " ש״ח";
      var flip = ev < 0 ? "מרוויחים בממוצע " + abs + " ש״ח" : "מפסידים בממוצע " + abs + " ש״ח";
      return {
        q: "משחק: משלמים " + gN(C) + " ש״ח, ובסיכוי של 1 ל-" + gN(N, 0) + " זוכים ב-" + gN(W, 0) + " ש״ח. כמה מרוויחים או מפסידים בממוצע בכל משחק?",
        o: gOpts(right, [flip, "יוצאים באפס בממוצע", "מפסידים בממוצע " + gN(C) + " ש״ח"], ["מרוויחים בממוצע " + gN(W - C) + " ש״ח"]),
        h: "חשבו על " + gN(N, 0) + " משחקים: כמה משלמים בסך הכול, וכמה זוכים בממוצע?",
        e: "ב-" + gN(N, 0) + " משחקים משלמים " + gN(C * N, 0) + " ש״ח, ובממוצע זוכים פעם אחת, ב-" + gN(W, 0) + " ש״ח. בכל משחק: " + gN(W, 0) + " ÷ " + gN(N, 0) + " = " + gN(v) + " ש״ח זכייה ממוצעת, פחות " + gN(C) + " ש״ח מחיר. זו ״תוחלת״: הרווח הממוצע לאורך הרבה משחקים."
      };
    },
    /* weighted average of two groups */
    wavg: function (L) {
      var ctx = gPick([["בכיתה", "תלמידים", "הציון הממוצע", [12, 18]], ["בסניף", "עובדים", "הגיל הממוצע", [7, 11]]]);
      var n1 = L === 1 ? gPick([10, 20]) : gRand(2, 9) * 5, n2 = L === 1 ? n1 * gPick([2, 3]) : gRand(2, 9) * 5;
      if (n1 === n2) n2 += 10;
      var m1 = gRand(ctx[3][0], ctx[3][1]) * 5, m2 = m1 - gRand(2, 4) * 5;
      var avg = (n1 * m1 + n2 * m2) / (n1 + n2), simple = (m1 + m2) / 2;
      if (Math.abs(avg - simple) < 1) { n2 = n1 * 3; avg = (n1 * m1 + n2 * m2) / (n1 + n2); }
      var swapped = (n2 * m1 + n1 * m2) / (n1 + n2);
      return {
        q: ctx[0] + " א׳ יש " + n1 + " " + ctx[1] + ", ו" + ctx[2] + " שלהם הוא " + m1 + ". " + ctx[0] + " ב׳ יש " + n2 + " " + ctx[1] + ", ו" + ctx[2] + " שלהם הוא " + m2 + ". מה " + ctx[2] + " של כל ה" + ctx[1] + " יחד?",
        o: gOpts(gN(avg, 1), [gN(simple, 1), gN(swapped, 1), gN(m1, 0)], [gN(m2, 0), gN(avg + 4, 1)]),
        h: "האם לשתי הקבוצות צריך להיות אותו משקל, כשבאחת יש יותר אנשים?",
        e: "זה ״ממוצע משוקלל״: כל קבוצה משפיעה לפי מספר האנשים בה. סכום כל הערכים: " + n1 + " × " + m1 + " + " + n2 + " × " + m2 + " = " + gN(n1 * m1 + n2 * m2, 0) + ". מחלקים ב-" + (n1 + n2) + " אנשים: " + (Math.abs(avg - Math.round(avg)) < 1e-9 ? "" : "כ-") + gN(avg, 1) + ". הממוצע הפשוט של שני הממוצעים (" + gN(simple, 1) + ") נותן לקבוצה הקטנה משקל גדול מדי."
      };
    },
    /* the sum of two dice */
    dice: function (L) {
      function ways(s) { return s < 2 || s > 12 ? 0 : 6 - Math.abs(s - 7); }
      var q, right, w, wrong, how;
      if (L === 3) {
        var S = gRand(8, 11), k = 0; for (var s = S; s <= 12; s++) k += ways(s);
        right = gFrac(k, 36); wrong = [gFrac(ways(S), 36), gFrac(13 - S, 11), gFrac(13 - S, 12)];
        q = "מטילים שתי קוביות רגילות. מה הסיכוי שהסכום יהיה " + S + " או יותר?";
        how = "יש 36 צירופים אפשריים. סופרים את הצירופים לכל סכום מ-" + S + " עד 12: " + (function () { var a = []; for (var s2 = S; s2 <= 12; s2++) a.push(ways(s2)); return a.join(" + "); })() + " = " + k + ". הסיכוי: " + k + "/36, כלומר " + right + ".";
      } else {
        var S1 = L === 1 ? gPick([7, 2, 12]) : gPick([4, 5, 6, 8, 9, 10]);
        w = ways(S1); right = gFrac(w, 36);
        wrong = [gFrac(1, 11), gFrac(Math.max(1, ways(S1 + (S1 < 7 ? 1 : -1))), 36), S1 === 7 ? gFrac(1, 12) : gFrac(Math.min(6, w + 2), 36)];
        q = "מטילים שתי קוביות רגילות. מה הסיכוי שהסכום יהיה בדיוק " + S1 + "?";
        how = "לכל קובייה 6 תוצאות, ולכן יש 6 × 6 = 36 צירופים, כולם באותו סיכוי. לסכום " + S1 + " יש " + w + " " + (w === 1 ? "צירוף" : "צירופים") + ", ולכן הסיכוי הוא " + w + "/36" + (right !== w + "/36" ? ", כלומר " + right : "") + ".";
      }
      return {
        q: q,
        o: gOpts(right, wrong, [gFrac(1, 6), gFrac(1, 36), gFrac(1, 9)]),
        h: "כמה צירופים שונים יש לשתי קוביות, ובכמה מהם מתקבל הסכום הזה?",
        e: how + " הטעות הנפוצה היא לחשוב שלכל אחד מ-11 הסכומים האפשריים (2 עד 12) יש אותו סיכוי."
      };
    },
    /* absolute versus relative risk, and how many need treatment to prevent one case */
    risk: function (L) {
      var a = gPick([2, 4, 6, 8, 10, 20]), b = a / 2;
      if (L === 3 && Math.random() < .6) { b = a * gPick([.5, .75]); if (b !== Math.round(b)) b = a / 2; }
      var rel = Math.round(100 * (a - b) / a), absPP = gN((a - b) / 10, 2), nnt = Math.round(1000 / (a - b));
      var ppW = absPP === "1" ? "נקודת אחוז אחת" : absPP + " נקודות אחוז";
      if (L === 3) {
        return {
          q: "תרופה מורידה את הסיכון למחלה מ-" + a + " מכל 1,000 אנשים ל-" + gN(b) + " מכל 1,000. כמה אנשים צריכים לקחת את התרופה כדי למנוע מקרה מחלה אחד, בממוצע?",
          o: gOpts(gN(nnt, 0), [gN(Math.round(1000 / a), 0), gN(a - b, 1), gN(nnt * 2, 0)], [gN(Math.round(nnt / 2), 0), gN(a, 0)]),
          h: "בכמה מקרים פחות יהיו מתוך 1,000 אנשים שלוקחים את התרופה?",
          e: "מתוך 1,000 אנשים, התרופה מונעת " + gN(a - b) + " מקרים. כדי למנוע מקרה אחד: 1,000 ÷ " + gN(a - b) + " = כ-" + gN(nnt, 0) + " אנשים. המספר הזה נקרא ״מספר הנדרשים לטיפול״, והוא מראה את התועלת בצורה מוחשית יותר מ״ירידה של " + rel + "%״."
        };
      }
      return {
        q: "תרופה מורידה את הסיכון למחלה מ-" + a + " מכל 1,000 אנשים ל-" + gN(b) + " מכל 1,000. מה התיאור הנכון?",
        o: gOpts("ירידה של " + rel + "% בסיכון היחסי, ושל " + ppW + " בסיכון המוחלט",
          ["ירידה של " + absPP + "% בסיכון היחסי, ושל " + rel + " נקודות אחוז בסיכון המוחלט", "ירידה של " + rel + "% בסיכון, כלומר " + rel + "% מהאנשים שייקחו את התרופה לא יחלו", "ירידה של " + rel + " נקודות אחוז בסיכון המוחלט"]),
        h: "״סיכון יחסי״ משווה בין שני הסיכונים. ״סיכון מוחלט״ מראה כמה אנשים, מתוך כולם, ירוויחו בפועל.",
        e: "הסיכון ירד מ-" + gN(a / 10, 2) + "% ל-" + gN(b / 10, 2) + "%. ביחס לסיכון המקורי זו ירידה של " + rel + "% (״סיכון יחסי״). בפועל, מתוך כל האנשים, הסיכון ירד רק ב" + (absPP === "1" ? "נקודת אחוז אחת" : "-" + absPP + " נקודות אחוז") + " (״סיכון מוחלט״). ״נקודת אחוז״ היא ההפרש הפשוט בין שני אחוזים. פרסומות מציגות לרוב את המספר היחסי, כי הוא נשמע גדול יותר."
      };
    }
  },
  trap: {
    /* up by p%, then down by p% (or the other way) */
    updown: function (L) {
      var up, dn, first = Math.random() < .5 ? "up" : "down";
      if (L === 1) { up = dn = 50; } else if (L === 2) { up = dn = gPick([10, 20, 30, 40]); } else { up = gPick([20, 25, 50]); dn = gPick([20, 25, 40]); if (up === dn) dn = 40; }
      if (up !== dn && Math.abs((1 + up / 100) * (1 - dn / 100) - 1) < 1e-9) dn = 40;
      var res = (1 + up / 100) * (1 - dn / 100) - 1, r = Math.round(1000 * res) / 10;
      var item = gPick(["מחיר של מוצר", "שכר דירה", "ערך של מניה"]);
      var word = function (x) { return x === 0 ? "בדיוק באותה נקודה" : gN(Math.abs(x)) + "% " + (x < 0 ? "מתחת" : "מעל") + " לנקודת ההתחלה"; };
      var s1 = first === "up" ? "עלה ב-" + up + "%, ואחר כך ירד ב-" + dn + "%" : "ירד ב-" + dn + "%, ואחר כך עלה ב-" + up + "%";
      var simple = up - dn;
      return {
        q: item + " " + s1 + ". איפה הוא עכשיו ביחס לנקודת ההתחלה?",
        o: gOpts(word(r), [word(simple), word(-r), word(r * 2)], [word(r / 2), word(r - 5)]),
        h: "נסו עם מספר עגול: מחיר של 100 ש״ח.",
        e: "מתחילים מ-100. " + (first === "up" ? "אחרי העלייה: " + gN(100 + up) + ". אחרי הירידה: " + gN((100 + up) * (1 - dn / 100), 1) : "אחרי הירידה: " + gN(100 - dn) + ". אחרי העלייה: " + gN((100 - dn) * (1 + up / 100), 1)) + ". האחוז השני מחושב מבסיס אחר מהראשון, ולכן העלייה והירידה לא מתקזזות, וגם הסדר לא משנה את התוצאה."
      };
    },
    /* two discounts one after the other */
    discounts: function (L) {
      var a = L === 1 ? gPick([50, 20]) : gPick([20, 25, 30, 40]), b = L === 1 ? (a === 50 ? 50 : 20) : gPick([10, 20, 25, 50]);
      if (L === 3) { a = gPick([15, 30, 35]); b = gPick([20, 40]); }
      var tot = a + b - a * b / 100, naive = a + b;
      return {
        q: "בחנות יש הנחה של " + a + "% על הכול, ובקופה מקבלים עוד " + b + "% הנחה על המחיר אחרי ההנחה הראשונה. כמה הנחה זו בסך הכול?",
        o: gOpts(gN(tot) + "%", [gN(naive) + "%", gN(Math.max(a, b)) + "%", gN(a * b / 100) + "%"], [gN(tot + 5) + "%", gN(tot - 5) + "%"]),
        h: "נסו עם מוצר שעולה 100 ש״ח: כמה הוא עולה אחרי כל הנחה?",
        e: "100 ש״ח אחרי " + a + "% הנחה: " + gN(100 - a) + ". ההנחה השנייה, " + b + "%, מחושבת מ-" + gN(100 - a) + " ולא מ-100, ולכן היא שווה רק " + gN((100 - a) * b / 100, 2) + " ש״ח. המחיר הסופי: " + gN(100 - tot, 2) + " ש״ח, כלומר " + gN(tot) + "% הנחה. חיבור ההנחות (" + gN(naive) + "%) נותן יותר מדי."
      };
    },
    /* average speed over the same distance there and back */
    speed: function (L) {
      var pairs = L === 1 ? [[30, 60], [40, 120], [60, 120]] : L === 2 ? [[40, 60], [60, 90], [50, 75], [60, 100]] : [[80, 120], [45, 90], [70, 105], [36, 90], [60, 140]];
      var pr = gPick(pairs), v1 = pr[0], v2 = pr[1];
      if (Math.random() < .5) { v1 = pr[1]; v2 = pr[0]; }
      var h = 2 * v1 * v2 / (v1 + v2), ar = (v1 + v2) / 2, g = gGcd(v1, v2);
      function hrs(x) { return x === 1 ? "שעה אחת" : x === 2 ? "שעתיים" : gN(x, 0) + " שעות"; }
      return {
        q: "נסעתם לעיר אחרת במהירות קבועה של " + v1 + " קמ״ש, וחזרתם באותה דרך במהירות קבועה של " + v2 + " קמ״ש. מה המהירות הממוצעת בכל הנסיעה, הלוך וחזור?",
        o: gOpts(gN(h) + " קמ״ש", [gN(ar) + " קמ״ש", gN(Math.max(v1, v2)) + " קמ״ש", gN(Math.abs(v2 - v1)) + " קמ״ש"], [gN(h - 6) + " קמ״ש"]),
        h: "האם נסעתם אותו זמן בכל מהירות? בחרו מרחק נוח, וחשבו כמה זמן לקח כל כיוון.",
        e: "נניח שהמרחק " + gN(v1 * v2 / g, 0) + " ק״מ. הלוך: " + hrs(v2 / g) + ". חזור: " + hrs(v1 / g) + ". סך הכול " + gN(2 * v1 * v2 / g, 0) + " ק״מ ב" + ((v1 + v2) / g === 1 ? "" : "-") + hrs((v1 + v2) / g) + ": " + gN(h) + " קמ״ש. בכיוון האיטי נוסעים יותר זמן, ולכן הוא משפיע יותר על הממוצע, והממוצע הפשוט (" + gN(ar) + ") גבוה מדי."
      };
    },
    /* the original price, from the price after a discount */
    reverse: function (L) {
      var p = L === 1 ? gPick([50, 20]) : L === 2 ? gPick([20, 25, 10]) : gPick([15, 35, 40]);
      var O = gRand(L === 1 ? 2 : 3, L === 3 ? 30 : 12) * (p === 15 || p === 35 ? 20 : 10), X = O * (1 - p / 100);
      return {
        q: "אחרי הנחה של " + p + "%, המחיר של מוצר הוא " + gN(X) + " ש״ח. מה היה המחיר המקורי?",
        o: gOpts(gN(O) + " ש״ח", [gN(X * (1 + p / 100)) + " ש״ח", gN(X + p) + " ש״ח", gN(X * (1 + 2 * p / 100)) + " ש״ח"], [gN(O + 10) + " ש״ח", gN(O - 10) + " ש״ח"]),
        h: "ה-" + p + "% חושבו מהמחיר המקורי, לא מ-" + gN(X) + ". איזה חלק מהמחיר המקורי נשאר?",
        e: "אחרי הנחה של " + p + "% נשארים " + (100 - p) + "% מהמחיר המקורי. לכן " + gN(X) + " ש״ח הם " + (100 - p) + "% מהמחיר, והמחיר המלא: " + gN(X) + " ÷ " + gN(1 - p / 100, 2) + " = " + gN(O) + " ש״ח. הוספה של " + p + "% ל-" + gN(X) + " נותנת פחות מזה, כי הבסיס קטן יותר."
      };
    },
    /* percent change versus percentage points */
    points: function (L) {
      var a = L === 1 ? gPick([10, 20, 25]) : L === 2 ? gPick([20, 40, 50]) : gPick([30, 60, 15]);
      var rel = L === 1 ? 100 : gPick([10, 20, 25, 50]), b = a * (1 + rel / 100);
      if (b !== Math.round(b) || b >= 100) { a = 20; rel = 50; b = 30; }
      var ctx = gPick(["שיעור ההצבעה", "אחוז המשתמשים באפליקציה", "שיעור ההצלחה במבחן"]);
      return {
        q: ctx + " עלה מ-" + a + "% ל-" + b + "%. בכמה אחוזים הוא עלה?",
        o: gOpts("ב-" + rel + "%", ["ב-" + (b - a) + "%", "ב-" + gN(100 * (b - a) / b, 0) + "%", "ב-" + b + "%"], ["ב-" + (rel * 2) + "%"]),
        h: "״אחוזים״ נמדדים ביחס לנקודת ההתחלה. מה היחס בין העלייה לבין " + a + "%?",
        e: "העלייה היא " + (b - a) + " ״נקודות אחוז״: ההפרש הפשוט בין שני האחוזים. ביחס לנקודת ההתחלה זה " + (b - a) + " ÷ " + a + ", כלומר עלייה של " + rel + "%. כשמישהו אומר ״עלה ב-" + (b - a) + "%״ במקום ״ב-" + (b - a) + " נקודות אחוז״, המספר נשמע קטן מהשינוי האמיתי."
      };
    }
  }
};
var GEN_LAST = [];
function genThink(t, lv) {
  var kinds = Object.keys(GEN[t] || {}); if (!kinds.length) return null;
  var fresh = kinds.filter(function (k) { return GEN_LAST.indexOf(t + k) < 0; }), k = gPick(fresh.length ? fresh : kinds);
  GEN_LAST.push(t + k); if (GEN_LAST.length > 3) GEN_LAST.shift();
  var L = gLevel(lv || 2), it = GEN[t][k](L);
  it.t = t; it.c = 1; it.a = 0; it.g = 1; it.k = k; it.d = L;
  return it;
}
