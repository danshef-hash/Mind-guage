/* ============ stage G (December 2026): "מה חדש" ============
   After an update with changes you can see, the Today screen shows a short card once: "מה חדש" opens a page with the
   changes, newest first, and "הבנתי" hides the card. The page is also in the settings, under "על האפליקציה".
   ST.wn is the newest entry seen. A new install starts at "new" (nothing to tell), and a state saved before this version
   has no wn at all, so it gets the card once it has answers (normState leaves wn alone). Add an entry at the top of WN
   for an update worth telling, in plain words: what changed for you, not how. */
var WN = [
  { v: "2026.12.10g", t: "נגישות וקצב תצוגה", d: [
    "בהגדרות יש עכשיו <b>קצב תצוגה בתרגילי זיכרון</b>: רגיל, איטי פי 1.5, איטי פי 2, או בלי הגבלה. בלי הגבלה, מילים, יתדות וארמון הזיכרון מחכים ל״הבא״. תוצאות שנמדדו בקצב אחר נשמרות עם הקצב.",
    "תיקוני נגישות לקוראי מסך: לכל חלון יש שם, הכותרות בסדר הנכון, השם של כל כפתור כולל את מה שכתוב עליו, והקישור ״מה האפליקציה למדה עליכם״ גדול מספיק ללחיצה. בדיקה אוטומטית (axe) עוברת על כל המסכים בשתי הערכות בכל עדכון.",
    "המסך הזה: אחרי עדכון עם שינויים שרואים, מופיע כרטיס אחד במסך ״היום״. הרשימה נמצאת גם בהגדרות."] },
  { v: "2026.12.10f", t: "העברה לחיים", d: [
    "<b>האם זה עובד, גם בחיים?</b> כרטיס במסך ההתקדמות: הכיול ביומן התחזיות לצד הכיול באפליקציה, הערכות הזמן, הרשימות, המספרים, האנשים וההטיות, ובכל שורה איך התחלתם ואיך עכשיו.",
    "פער ברור ביומן התחזיות או בהערכות הזמן מוסיף שאלה אחת לאימון היומי, ומסך ״היום״ אומר למה. אפשר לכבות את זה ב״מה האפליקציה למדה עליכם״.",
    "<b>מלאי שאלות</b> במסך ההתקדמות: כמה שאלות חדשות נשארו בכל מאגר, ולכמה זמן הן יספיקו.",
    "16 שאלות טווח ו-20 תחזיות לאחור חדשות, כולן נבדקו מול מקורות."] },
  { v: "2026.12.10e", t: "מדידה נקייה ונתונים בטוחים", d: [
    "שאלה שכבר עניתם עליה מסומנת ״שאלה שחוזרת״ ולא נספרת בכיול, ויש כפתור ״אני זוכר/ת את התשובה מהפעם הקודמת״ שמביא שאלה אחרת.",
    "תזכורת גיבוי במסך ״היום״, בלי התראות, כשלא נעשה גיבוי לקובץ שבועיים.",
    "<b>בדיקת פתיחה</b>: הבדיקה החודשית הראשונה היא נקודת ההתחלה, והבדיקות הבאות מושוות אליה."] },
  { v: "2026.12.10d", t: "טכניקות הזיכרון בחיים", d: [
    "<b>הרשימה שלי</b>: רשימה אמיתית על ארמון הזיכרון או על היתדות, ובדיקה של מה שנשאר בכניסה הבאה.",
    "<b>מספרים בעל פה</b>: מספרים שכדאי לדעת בלי הטלפון, בחזרה המרווחת.",
    "גושים עם מספרים מהחיים, בלי רווחים: את החלוקה לגושים עושים אתם.",
    "פעם או פעמיים בשבוע, בסוף האימון היומי: תחזית אחת מהחיים שלכם."] },
  { v: "", t: "מוקדם יותר בדצמבר 2026: תרגילים שהוחלפו", d: [
    "<b>לעצור או לא?</b> במקום ״מלכודות אינטואיציה״: חלק מהשאלות נראות כמו מלכודת, אבל התשובה המהירה בהן נכונה.",
    "<b>מה זוכרים ממה שקוראים</b> במקום ״סיפור ופרטים״: טקסטים קצרים ושימושיים, ושליפה פתוחה.",
    "<b>הטיות עליכם</b> במקום ״זיהוי הטיות״: החלטה שלכם, ואחר כך רואים כמה ההטיה השפיעה.",
    "בזוגות המילים, ביתדות ובארמון הזיכרון: קודם נזכרים, ורק אחר כך רואים את התשובה, במקום בחירה מתוך ארבע.",
    "טווח ספרות ורצף מיקומים עברו לקבוצה ״מדידה״ ולא נכנסים לאימון היומי: הם מודדים איפה אתם, ולא משפרים זיכרון בחיים."] }
];
function wnDue() {
  if (ST.wn === "new") ST.wn = WN[0].v;   /* a new install: nothing to tell, kept with the next save */
  return ST.wn !== WN[0].v && ST.log.length > 0;
}
function wnSeen() { ST.wn = WN[0].v; save(); }
function wnPlate() {
  return '<section class="plate wnplate" data-wncard aria-labelledby="wnh"><h3 id="wnh">' + ic("star") + "מה חדש באפליקציה</h3><p>" + WN[0].t + ". " + WN[0].d.length + " שינויים, בקצרה.</p>" +
    '<div class="btn-row"><button class="btn" type="button" data-a="wn">' + ic("info") + 'מה חדש</button><button class="btn soft" type="button" data-a="wnok">הבנתי</button></div></section>';
}
function wnHTML() {
  return '<p class="cap">השינויים שרואים באפליקציה, מהחדש לישן. ההתקדמות שלכם נשמרה בכל עדכון.</p>' + WN.map(function (e, k) {
    return '<div class="card wn' + (k ? "" : " now") + '" data-wn="' + (e.v || "old") + '"><h2 class="wn-h">' + e.t + "</h2>" + (e.v ? '<p class="wn-v">גרסה <bdi>' + e.v + "</bdi>" + (e.v === APP_VERSION ? " · הגרסה שלכם" : "") + "</p>" : "") +
      "<ul>" + e.d.map(function (x) { return "<li>" + x + "</li>"; }).join("") + "</ul></div>";
  }).join("") + '<button class="btn soft wide" type="button" data-wnback>' + ic("back") + "חזרה</button>";   /* also keeps the page reachable by keyboard (axe: scrollable-region-focusable) */
}
function openWN() { wnSeen(); openPage("whatsnew"); }
