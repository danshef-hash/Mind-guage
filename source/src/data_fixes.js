/* Content corrections that touch saved progress (read by ids.js).

   ITEM_ALIAS: when a question is reworded, its fingerprint changes. List [old wording, new wording] here, in the same
   form ids.js fingerprints it ("category|question" for ranges and statements, "type|question" for thinking questions,
   the question for Fermi, the title for stories, "kind|text" for lesson blocks), so its history follows the new wording.

   CONTENT_FIXES: past answers to a question are corrected once per saved state.
     act "flip": a true/false statement whose answer was wrong. Every past answer to it is regraded.
     act "void": an ambiguous question that was reworded. Past answers to the old wording stop counting.
   key: the question as it reads now, in the same form as above. id: unique and never reused. */
var ITEM_ALIAS = {
  b: [
    ["body|הלב נמצא בצד שמאל של בית החזה.", "body|רוב הלב נמצא משמאל לקו האמצע של הגוף."],
    ["world|מונט בלאן הוא ההר הגבוה באירופה.", "world|מונט בלאן גבוה יותר מהר אלברוס."],
    ["sci|ארגון הוא הגז השלישי בנפיצותו באוויר.", "sci|ארגון הוא הגז השלישי בשכיחותו באוויר."]
  ]
};
var CONTENT_FIXES = [
  { id: "2026-12-08-french-revolution", bank: "b", act: "flip", key: "world|המהפכה הצרפתית פרצה לפני מלחמת העצמאות של ארצות הברית." },
  { id: "2026-12-08-heart", bank: "b", act: "void", key: "body|רוב הלב נמצא משמאל לקו האמצע של הגוף." },
  { id: "2026-12-08-mont-blanc", bank: "b", act: "void", key: "world|מונט בלאן גבוה יותר מהר אלברוס." }
];
