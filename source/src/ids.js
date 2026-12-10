/* ============ permanent question references ============
   Saved progress points at questions by their position in each bank: the "seen" lists, spaced-repetition cards
   ("r:12", "b:40", "l:c1:7"), error reports and flags, and the "i" of logged answers. Positions can move when content
   is edited, so the saved state also keeps a fingerprint for every position (ST.ix). On load, when a bank's
   fingerprints differ from the app's, every saved reference moves to wherever its question sits now. A question that
   no longer exists loses its references instead of pointing at a different question.

   A fingerprint hashes the question's own text, letters and digits only, so spacing and punctuation fixes keep it.
   Rewording a question changes it: put the old and the new wording in ITEM_ALIAS (data_fixes.js) so its history follows.
   States saved before fingerprints existed (up to v3.5) are read with IX_BASE, the order of the v3.5 content.
   CONTENT_FIXES (data_fixes.js) corrects past answers once, when a question's answer was wrong or it was ambiguous. */
var IX_V = 1, IX_BANKS = ["r", "b", "th", "f", "st", "by", "pc"];

function fpOf(s) {
  s = String(s == null ? "" : s).toLowerCase().replace(/[^0-9a-zא-ת]/g, "");
  var h = 0x811c9dc5;
  for (var i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(36);
}
function ixItemText(bank, it) {
  if (bank === "r" || bank === "b") return it[0] + "|" + it[1];
  if (bank === "th") return it.t + "|" + it.q;
  if (bank === "f") return it.q;
  if (bank === "st") return it.t;
  if (bank === "by") return it.t + "|" + it.x;
  if (bank === "pc") return it.d + "|" + it.q;
  return "";
}
function ixBlockText(bl) { return bl[0] + "|" + (typeof bl[1] === "string" ? bl[1] : JSON.stringify(bl[1])); }
function ixBank(bank) { return { r: RANGE, b: BIN, th: THINK, f: FERMI, st: STORIES, by: BAYES, pc: PAST }[bank] || []; }

/* fingerprints of the content this app ships: arrays per bank, per lesson, and the packed form kept in saved states */
var IX_CUR = null;
function contentIx() {
  if (IX_CUR) return IX_CUR;
  var o = { l: {} }, p = { v: IX_V, l: {} };
  IX_BANKS.forEach(function (b) { o[b] = ixBank(b).map(function (it) { return fpOf(ixItemText(b, it)); }); p[b] = o[b].join(","); });
  LESSONS.forEach(function (L) { o.l[L.id] = L.b.map(function (bl) { return fpOf(ixBlockText(bl)); }); p.l[L.id] = o.l[L.id].join(","); });
  o.packed = p;
  return (IX_CUR = o);
}
var IX_AL = null;
function ixAlias() {
  if (IX_AL) return IX_AL;
  var a = {}, src = typeof ITEM_ALIAS !== "undefined" ? ITEM_ALIAS : {};
  Object.keys(src).forEach(function (b) { a[b] = {}; src[b].forEach(function (pr) { a[b][fpOf(pr[0])] = fpOf(pr[1]); }); });
  return (IX_AL = a);
}
/* old position -> new position (-1: gone), following reworded questions through the alias chain */
function ixMap(oldL, curL, al) {
  var pos = {};
  curL.forEach(function (fp, i) { if (!(fp in pos)) pos[fp] = i; });
  return oldL.map(function (fp) {
    for (var k = 0; k < 8 && fp != null; k++) { if (fp in pos) return pos[fp]; fp = al ? al[fp] : null; }
    return -1;
  });
}
function ixMove(m, i) { if (!m) return i; i = +i; return i >= 0 && i < m.length ? m[i] : -1; }
/* which bank a logged answer's "i" points into */
function logBank(e) {
  if (!e || e.i == null) return null;
  if ((e.k === "r" || e.k === "s" || e.k === "q") && CATS[e.s]) return "r";
  if (e.k === "p" && CATS[e.s]) return "b";
  if (e.k === "p" && e.s === "past") return "pc";
  /* Fermi ranges carry the question's position from December 2026 on (stage E); older ones have no "i" */
  if (e.k === "r" && e.s === "fermi") return "f";
  if (!e.g && (e.k === "t" || (e.k === "p" && e.s === "think"))) return "th";
  return null;
}

/* move every saved reference of state S to the current content. Returns counts, for tests and diagnostics. */
function ixRemap(S) {
  var cur = contentIx(), rep = { moved: 0, lost: 0, banks: [] };
  var old = S.ix && S.ix.v === IX_V ? S.ix : (typeof IX_BASE !== "undefined" ? IX_BASE : null);
  if (!old) { S.ix = cur.packed; return rep; }
  var al = ixAlias(), M = {}, LM = {}, any = false;
  IX_BANKS.forEach(function (b) {
    if (old[b] == null || String(old[b]) === cur.packed[b]) return;
    M[b] = ixMap(old[b] ? String(old[b]).split(",") : [], cur[b], al[b]); rep.banks.push(b); any = true;
  });
  Object.keys(cur.l).forEach(function (id) {
    var o = old.l ? old.l[id] : null;
    if (o == null || String(o) === cur.packed.l[id]) return;
    LM[id] = ixMap(o ? String(o).split(",") : [], cur.l[id], al.l); rep.banks.push("l:" + id); any = true;
  });
  if (any) {
    var mv = function (m, i) { var n = ixMove(m, i); if (n !== +i) { if (n < 0) rep.lost++; else rep.moved++; } return n; };
    var uniq = function (a, m) { var out = []; (a || []).forEach(function (i) { var n = mv(m, i); if (n >= 0 && out.indexOf(n) < 0) out.push(n); }); return out; };
    if (S.seen) IX_BANKS.forEach(function (b) { if (M[b] && S.seen[b]) S.seen[b] = uniq(S.seen[b], M[b]); });
    if (S.srs) {
      var ns = {};
      Object.keys(S.srs).forEach(function (k) {
        var p = k.split(":"), nk = k, n;
        if ((p[0] === "r" || p[0] === "b") && M[p[0]]) { n = mv(M[p[0]], +p[1]); nk = n < 0 ? null : p[0] + ":" + n; }
        else if (p[0] === "l" && LM[p[1]]) { n = mv(LM[p[1]], +p[2]); nk = n < 0 ? null : "l:" + p[1] + ":" + n; }
        if (nk && !(nk in ns)) ns[nk] = S.srs[k];
      });
      S.srs = ns;
    }
    if (S.flags) ["r", "b"].forEach(function (b) { if (M[b] && S.flags[b]) S.flags[b] = uniq(S.flags[b], M[b]); });
    if (S.reports) S.reports = S.reports.filter(function (r) {
      if (!M[r.b] || r.i == null) return true;
      var n = mv(M[r.b], r.i); if (n < 0) return false; r.i = n; return true;
    });
    if (S.log) S.log.forEach(function (e) {
      var b = logBank(e); if (!b || !M[b]) return;
      var n = mv(M[b], e.i); if (n < 0) delete e.i; else e.i = n;
    });
  }
  S.ix = cur.packed;
  return rep;
}

/* one-time corrections of past answers. "flip": a true/false statement whose answer was wrong, so every past answer
   to it is regraded. "void": an ambiguous question, so past answers to it stop counting. Each fix runs once per state. */
function ixFixesAllDone() { var o = {}, t = Date.now(); (typeof CONTENT_FIXES !== "undefined" ? CONTENT_FIXES : []).forEach(function (f) { o[f.id] = t; }); return o; }
function ixFixes(S) {
  var done = S.fixes || (S.fixes = {}), cur = contentIx(), rep = { n: 0, flip: 0, void: 0 };
  (typeof CONTENT_FIXES !== "undefined" ? CONTENT_FIXES : []).forEach(function (f) {
    if (done[f.id]) return;
    done[f.id] = Date.now();
    var idx = cur[f.bank] ? cur[f.bank].indexOf(fpOf(f.key)) : -1; if (idx < 0) return;
    var mine = function (e) { return logBank(e) === f.bank && e.i === idx; }, hit = 0;
    if (f.act === "flip") {
      (S.log || []).forEach(function (e) {
        if (!mine(e) || e.ok == null) return;
        e.ok = e.ok ? 0 : 1; hit++;
        if (e.cp != null && typeof calPts === "function") e.cp = calPts(e);
      });
    } else if (f.act === "void") {
      S.log = (S.log || []).filter(function (e) { if (mine(e)) { hit++; return false; } return true; });
    }
    if ((f.bank === "b" || f.bank === "r") && S.srs) {
      var key = f.bank + ":" + idx;
      var need = f.act === "flip" && (S.log || []).some(function (e) { return mine(e) && !e.ok && (f.bank === "b" ? e.p >= .7 : (e.c || .9) >= .8); });
      if (need && !S.srs[key]) S.srs[key] = { d: (typeof dayNum === "function" ? dayNum() : 0) + 1, s: 1, n: 0, l: 0 };
      else if (!need && S.srs[key]) delete S.srs[key];
    }
    if (hit) { rep.n += hit; rep[f.act] += hit; }
  });
  return rep;
}
/* answers to a knowledge question met before are marked by the question's fingerprint (rpSeen, core.js). Fermi answers
   saved before December 2026 do not say which question they were, so once, the Fermi questions of the current round of
   that bank (seen.f, already moved to the current content) stand in for them, kept as fingerprints in S.rpf. */
function rpBoot(S) {
  if (Array.isArray(S.rpf)) return 0;
  var cur = contentIx().f;
  S.rpf = ((S.seen && S.seen.f) || []).map(function (i) { return cur[i]; }).filter(function (fp) { return !!fp; });
  return S.rpf.length;
}
function ixPrepare(S) { return { ix: ixRemap(S), fx: ixFixes(S), rp: rpBoot(S) }; }
