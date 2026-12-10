#!/usr/bin/env python3
"""Browser checks for Mind Gauge, on the built files.
Usage: python tests/test_browser.py [dist_folder]   (default: dist next to build.py)
Needs: pip install playwright && python -m playwright install chromium
Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium."""
import asyncio, json, os, random, re, socket, subprocess, sys, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, "dist")
FAILS, PASSES = [], []
APPV = re.search(r'APP_VERSION = "([^"]+)"', open(os.path.join(ROOT, "src", "main.js"), encoding="utf8").read()).group(1)


def check(name, ok, info=""):
    (PASSES if ok else FAILS).append(name)
    print(("ok    " if ok else "FAIL  ") + name + (("  " + str(info)) if info else ""), flush=True)


def seed():
    """A realistic saved state: some history, a pending pairs review, settings."""
    random.seed(4); log = []; now = int(time.time() * 1000)
    cats = ["il", "sci", "world", "tech", "body", "life"]
    for i in range(160):
        t = now - (160 - i) * 3600 * 1000 * 9; c = random.choice(cats)
        if random.random() < .45:
            log.append({"k": "r", "s": c, "ok": 1 if random.random() < .7 else 0, "w": round(random.uniform(.1, .5), 3), "t": t})
        else:
            p = random.choice([.5, .6, .7, .8, .9, .99]); log.append({"k": "p", "s": c, "p": p, "ok": 1 if random.random() < p - .05 else 0, "t": t})
    return {"v": 1, "created": now, "log": log, "seen": {}, "mem": {"words": [{"g": 7, "p": 9, "n": 12, "t": now}]},
            "think": {}, "fermi": [], "meta": [], "srs": {"r:3": {"d": 0, "s": 1, "n": 0, "l": 0}}, "pending": None,
            "days": {}, "lessons": {"c1": now}, "sessions": [], "daily": {}, "xp": 300, "lvl": 2,
            "set": {"haptic": 1, "cats": None, "loci": None, "pegsSeen": 0}}


async def vis(pg, sel):
    """The first visible, enabled match. A drill can replace its buttons on a timer, so an element that is gone by the
    time it is checked is skipped instead of being waited for."""
    loc = pg.locator("#playBody " + sel)
    for i in range(await loc.count()):
        el = loc.nth(i)
        try:
            if await el.is_visible() and await el.is_enabled(timeout=1000):
                return el
        except Exception:
            continue
    return None


async def drive(pg, maxit=300):
    """Plays through a run with simple, valid answers until the summary appears."""
    for _ in range(maxit):
        if await pg.locator("#playBody .sum-hero").count():
            return True
        # a range answer starts empty: mark a range on the slider (tap at 30%, drag to 70%)
        if await pg.locator("#playBody .rng2 .rin:not([readonly])").count() and await pg.locator("#playBody [data-ok]:disabled, #playBody [data-ok2]:disabled, #playBody [data-lock]:disabled").count():
            tr = pg.locator("#playBody .rng2 .track").last
            if await tr.is_visible():
                bb = await tr.bounding_box(); y = bb["y"] + bb["height"] / 2
                await pg.mouse.move(bb["x"] + bb["width"] * .3, y); await pg.mouse.down()
                await pg.mouse.move(bb["x"] + bb["width"] * .5, y, steps=4); await pg.mouse.move(bb["x"] + bb["width"] * .7, y, steps=4); await pg.mouse.up()
                await pg.wait_for_timeout(150); continue
        # a decision in "הטיות עליכם": above or below the number, a typed estimate, a 1-6 scale or a chance, and naming
        if await vis(pg, 'button[data-ab="1"]') and not await pg.locator("#playBody [data-num]").count():
            await pg.locator('#playBody button[data-ab="1"]').click(); await pg.wait_for_timeout(200); continue
        num = pg.locator("#playBody [data-num]:not([readonly])")
        if await num.count() and await num.first.is_visible():
            await num.first.fill("40"); await pg.wait_for_timeout(100)
            await pg.locator("#playBody [data-ok]").first.click(); await pg.wait_for_timeout(350); continue
        el = await vis(pg, "button[data-r]")
        if el: await el.click(); await pg.wait_for_timeout(350); continue
        el = await vis(pg, ".opts:not(.locked) [data-ni]")
        if el: await el.click(); await pg.wait_for_timeout(300); continue
        for sel, wait in (("[data-go]", 3400),):
            el = await vis(pg, sel)
            if el:
                await el.click(); await pg.wait_for_timeout(wait); break
        else:
            el = await vis(pg, ".cg [data-n]")
            if el:
                els = pg.locator("#playBody .cg [data-n]"); k = await els.count(); await els.nth(min(4, k - 1)).click(); await pg.wait_for_timeout(300); continue
            el = await vis(pg, "[data-m]")
            if el: await el.click(); await pg.wait_for_timeout(400); continue
            el = await vis(pg, "[data-ci]")
            if el: await pg.locator("#playBody [data-ci]").nth(2).click(); await pg.wait_for_timeout(300); continue
            if not await pg.locator("#playBody .fb").count():
                el = await vis(pg, "[data-tf]:not([aria-pressed='true'])")
                if el and not await pg.locator("#playBody [data-tf][aria-pressed='true']").count(): await el.click(); await pg.wait_for_timeout(250); continue
            el = await vis(pg, ".opts:not(.locked) [data-oi]")
            if el and not await pg.locator("#playBody [data-oi][aria-pressed='true']").count(): await el.click(); await pg.wait_for_timeout(300); continue
            if await pg.locator("#playBody .keypad").count():
                for d in "4721": await pg.click(f'#playBody [data-d="{d}"]')
                await pg.click("#playBody [data-ok]"); await pg.wait_for_timeout(2400); continue
            done = False
            for sel in ("[data-lock]", "[data-ok]", "[data-ok2]"):
                el = await vis(pg, sel)
                if el: await el.click(); await pg.wait_for_timeout(350); done = True; break
            if done: continue
            if await pg.locator("#playBody .g4:not(.wait)").count(): await pg.click('#playBody [data-c="0"]'); await pg.wait_for_timeout(300); continue
            if await pg.locator("#playBody .g4.wait").count(): await pg.wait_for_timeout(500); continue
            el = await vis(pg, "[data-p]")
            if el:
                try: await el.click(timeout=1500)
                except Exception: pass
                await pg.wait_for_timeout(700); continue
            el = await vis(pg, "[data-show]")
            if el: await el.click(); await pg.wait_for_timeout(300); continue
            el = await vis(pg, "[data-g]")
            if el: await pg.locator('#playBody [data-g="2"]').click(); await pg.wait_for_timeout(300); continue
            if await pg.locator("#playBody .wgrid [data-w]").count() and not await pg.locator("#playBody .wgrid [aria-pressed='true']").count():
                ws = pg.locator("#playBody .wgrid [data-w]")
                for i in range(0, 6, 2): await ws.nth(i).click()
                continue
            el = await vis(pg, "[data-next]")
            if el: await el.click(); await pg.wait_for_timeout(350); continue
            await pg.wait_for_timeout(500)
    return False


def bin_index(text):
    """Position of a true/false statement in the built content, read with node from the source data files."""
    js = ("var fs=require('fs'),vm=require('vm'),p=require('path'),S=%r;" % os.path.join(ROOT, "src")) + r"""
    var order=fs.readFileSync(p.join(S,'..','build.py'),'utf8').match(/JS_ORDER = \[([\s\S]*?)\]/)[1].match(/"([^"]+)"/g).map(function(x){return x.slice(1,-1)}).filter(function(f){return /^data_|^lessons_/.test(f)});
    var c={console:console};c.lessonById=function(id){return c.LESSONS.filter(function(l){return l.id===id})[0]};vm.createContext(c);
    vm.runInContext(order.map(function(f){return fs.readFileSync(p.join(S,f),'utf8')}).join('\n')+';this.LESSONS=LESSONS;this.B=BIN;',c);
    process.stdout.write(String(c.B.map(function(b){return b[1]}).indexOf(process.argv[1])));"""
    return int(subprocess.check_output(["node", "-e", js, text]).decode())


def bin_truths():
    """True/false of every statement in the built content, in order."""
    js = ("var fs=require('fs'),vm=require('vm'),p=require('path'),S=%r;" % os.path.join(ROOT, "src")) + r"""
    var order=fs.readFileSync(p.join(S,'..','build.py'),'utf8').match(/JS_ORDER = \[([\s\S]*?)\]/)[1].match(/"([^"]+)"/g).map(function(x){return x.slice(1,-1)}).filter(function(f){return /^data_|^lessons_/.test(f)});
    var c={console:console};c.lessonById=function(id){return c.LESSONS.filter(function(l){return l.id===id})[0]};vm.createContext(c);
    vm.runInContext(order.map(function(f){return fs.readFileSync(p.join(S,f),'utf8')}).join('\n')+';this.LESSONS=LESSONS;this.B=BIN;',c);
    process.stdout.write(JSON.stringify(c.B.map(function(b){return !!b[2]})));"""
    return json.loads(subprocess.check_output(["node", "-e", js]).decode())


IDB_READ = """async () => new Promise(res => {
  const r = indexedDB.open('mind-gauge');
  r.onsuccess = () => { const db = r.result; if (!db.objectStoreNames.contains('kv')) { db.close(); return res(null); }
    const g = db.transaction('kv').objectStore('kv').get('state');
    g.onsuccess = () => { const v = g.result; db.close(); if (!v) return res(null); const S = JSON.parse(v.st);
      res({ sid: v.sid, lsFail: v.lsFail, n: S.log.length, last: S.log.length ? S.log[S.log.length - 1].t : null, created: S.created }); };
    g.onerror = () => { db.close(); res(null); }; };
  r.onerror = () => res(null); })"""
LS_READ = "() => { const v = localStorage.getItem('mg1'); try { const S = JSON.parse(v); return { n: S.log.length, last: S.log.length ? S.log[S.log.length - 1].t : null, sid: S.sid, ix: !!S.ix, created: S.created }; } catch (e) { return null; } }"


async def storage_checks(b, URL):
    """Upgrading from v3.5, the second copy in IndexedDB, the full answer history, failed saves, and backup files."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def ls(): return await pg.evaluate(LS_READ)
    async def idb(): return await pg.evaluate(IDB_READ)
    async def settle(ms=1800): await pg.wait_for_timeout(ms)

    # --- upgrade from a v3.5 state, with answers to the two corrected statements
    fr = bin_index("המהפכה הצרפתית פרצה לפני מלחמת העצמאות של ארצות הברית.")
    ht = bin_index("רוב הלב נמצא משמאל לקו האמצע של הגוף.")
    check("corrected statements found in the content", fr >= 0 and ht >= 0, f"{fr} {ht}")
    st = seed(); now = int(time.time() * 1000); n0 = len(st["log"])
    st["log"] += [{"k": "p", "s": "world", "p": .9, "ok": 0, "i": fr, "t": now - 5000, "cp": -9},
                  {"k": "p", "s": "body", "p": .8, "ok": 0, "i": ht, "t": now - 4000},
                  {"k": "p", "s": "body", "p": .6, "ok": 1, "i": ht, "t": now - 3000}]
    st["srs"]["b:%d" % fr] = {"d": 0, "s": 1, "n": 0, "l": 0}; st["srs"]["b:%d" % ht] = {"d": 0, "s": 1, "n": 0, "l": 0}
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(700)
    toast = await pg.locator("#toast").inner_text()
    await settle()
    S = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    mine = [e for e in S["log"] if e.get("i") == fr and e.get("s") == "world"]
    check("upgrade: the state gets fingerprints", bool(S.get("ix")) and S["ix"].get("v") == 1 and bool(S.get("fixes")))
    check("upgrade: the answer to the wrong statement is regraded", len(mine) == 1 and mine[0]["ok"] == 1)
    check("upgrade: answers to the ambiguous statement no longer count", not [e for e in S["log"] if e.get("i") == ht and e.get("s") == "body"])
    check("upgrade: review cards made by those grades are removed", "b:%d" % fr not in S["srs"] and "b:%d" % ht not in S["srs"])
    check("upgrade: the rest of the progress is kept", len(S["log"]) == n0 + 1 and "r:3" in S["srs"] and S.get("xp", 0) >= 300)
    check("upgrade: the user is told about the content fix", "תיקון בתוכן" in toast, toast[:60])
    await pg.reload(); await settle(1200)
    S = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    check("upgrade: a fix runs only once", [e["ok"] for e in S["log"] if e.get("i") == fr and e.get("s") == "world"] == [1])

    # --- the second copy
    a, c = await ls(), await idb()
    check("second copy: written to IndexedDB, in step with the main copy", c is not None and a is not None and c["sid"] == a["sid"] and c["n"] == a["n"], f"{a} {c}")

    # --- more answers than the main copy keeps
    big = seed(); base = big["log"][:]; t0 = int(time.time() * 1000) - 5300 * 60000
    big["log"] = [dict(base[i % len(base)], t=t0 + i * 60000) for i in range(5300)]
    await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", big); await pg.reload(); await settle()
    a, c = await ls(), await idb()
    check("full history: the main copy keeps the last 5,000 answers, the second copy all of them", a["n"] == 5000 and c["n"] == 5300, f"{a['n']} / {c['n']}")
    await pg.reload(); await settle(); await pg.reload(); await settle()
    a, c = await ls(), await idb()
    check("full history: older answers survive reloads", a["n"] == 5000 and c["n"] == 5300 and a["last"] == c["last"], f"{a['n']} / {c['n']}")

    # --- localStorage writes fail: a warning, the second copy keeps the newer state, and the next start uses it
    await pg.goto(URL); await pg.wait_for_timeout(600)
    await pg.evaluate("""() => { const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k, v) {
        if (k === 'mg1') throw new DOMException('full', 'QuotaExceededError'); return o.call(this, k, v); }; }""")
    await pg.click('[data-tab="cal"]'); await pg.wait_for_timeout(250)
    await pg.locator('[data-a="prac"][data-v="bin"]').first.click(); await pg.wait_for_timeout(600)
    check("failed save: the run still completes", await drive(pg))
    warn = await pg.locator("#savewarn").count() and await pg.locator("#savewarn").is_visible()
    check("failed save: a warning stays on screen", bool(warn))
    await settle(600)
    a, c = await ls(), await idb()
    check("failed save: the second copy has the newer answers and knows the main copy is behind", c["n"] > 5300 and c["lsFail"] == a["sid"], f"{a['n']} / {c['n']} {c['lsFail']}")
    newest, total = c["last"], c["n"]
    await pg.reload(); await pg.wait_for_timeout(700)
    toast = await pg.locator("#toast").inner_text(); await settle()
    a, c = await ls(), await idb()
    check("failed save: the next start uses the newer copy", a["last"] == newest and c["n"] == total and c["lsFail"] is None, f"{a['last']} vs {newest}")
    check("failed save: the user is told", "שוחזרה" in toast, toast[:60])
    check("failed save: the warning is gone once saving works", not await pg.locator("#savewarn").count())

    # --- the main copy is damaged: the second copy is used, and the damaged text is kept aside
    await pg.evaluate("() => localStorage.setItem('mg1', '{broken')"); await pg.reload(); await settle()
    a, c = await ls(), await idb()
    bad = await pg.evaluate("() => Object.keys(localStorage).filter(k => k.startsWith('mg1-bad-')).length")
    check("damaged copy: progress comes back from the second copy", a is not None and a["last"] == newest and c["n"] == total, str(a))
    check("damaged copy: the damaged text is kept aside", bad == 1)

    # --- backup file: carries every answer; restoring only this app leaves the others alone
    await pg.evaluate("() => DG.open()"); await pg.wait_for_timeout(300)
    async with pg.expect_download() as dl:
        await pg.click('[data-dg="dl"]')
    fp = await (await dl.value).path(); bk = json.load(open(fp, encoding="utf8"))
    full = json.loads(bk.get("extra", {}).get("mg1", "null") or "null")
    check("backup file: carries every answer, beyond what the main copy keeps", full is not None and len(full["log"]) == total and len(json.loads(bk["keys"]["mg1"])["log"]) == 5000)
    await pg.evaluate("() => DG.close()")
    # reset, then restore only Mind Gauge from the file
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(300)
    await pg.locator('[data-a="reset"]').first.click(); await pg.wait_for_timeout(300)
    await pg.click("#sheet [data-rconf]"); await settle()
    await pg.reload(); await settle()
    a, c = await ls(), await idb()
    check("reset: the second copy does not bring old answers back", a["n"] == 0 and c["n"] == 0, f"{a['n']} / {c['n']}")
    await pg.evaluate("() => localStorage.setItem('promptlang:test', 'OLD')")
    bk["keys"]["promptlang:test"] = "NEW"
    mod = os.path.join(os.path.dirname(fp), "backup-mod.json"); json.dump(bk, open(mod, "w", encoding="utf8"))
    await pg.evaluate("() => DG.open()"); await pg.wait_for_timeout(300)
    await pg.set_input_files('[data-dg="file"]', mod); await pg.wait_for_timeout(500)
    has_app = await pg.locator('[data-dg="restore-app"]').count()
    check("restore: offers to restore only Mind Gauge", has_app == 1)
    if has_app:
        await pg.click('[data-dg="restore-app"]'); await pg.wait_for_timeout(150)
        async with pg.expect_navigation():
            await pg.click('[data-dg="restore-app"]')
        await settle(2200)
        a, c = await ls(), await idb()
        other = await pg.evaluate("() => localStorage.getItem('promptlang:test')")
        check("restore: another app's data is left as it was", other == "OLD", str(other))
        check("restore: every answer comes back, including those beyond the main copy", a["n"] == 5000 and c["n"] == total and a["last"] == newest, f"{a['n']} / {c['n']}")
    check("storage checks: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


async def bench_checks(b, URL):
    """The monthly check: reserve of unseen questions, fixed format, no feedback, results, kept out of practice."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    st = seed(); st["seen"] = {"r": list(range(0, 300)), "b": list(range(0, 400))}
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(900)
    await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
    row = pg.locator('#view [data-a="bench"]')
    check("monthly check: offered on the Today screen when due", await row.count() == 1)
    await row.first.click(); await pg.wait_for_timeout(600)
    fb_seen = False
    for _ in range(60):
        if await pg.locator("#playBody .sum-hero").count(): break
        if await pg.locator("#playBody .fb").count(): fb_seen = True
        if not await drive(pg, maxit=1): pass
    done = await drive(pg)
    check("monthly check: the run completes", done)
    check("monthly check: no feedback during the check", not fb_seen)
    S = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    B = S.get("bench") or {}
    res = (B.get("res") or [{}])[-1]
    bm = [e for e in S["log"] if e.get("bm")]
    check("monthly check: 24 answers in the fixed format (8 ranges, 8 statements, 4 dot counts, 4 line comparisons)",
          len(bm) == 24 and len([e for e in bm if e["k"] == "r" and e["s"] != "per"]) == 8 and len([e for e in bm if e["k"] == "p" and e["s"] != "per"]) == 8
          and len([e for e in bm if e["k"] == "r" and e["s"] == "per"]) == 4 and len([e for e in bm if e["k"] == "p" and e["s"] == "per"]) == 4, len(bm))
    check("monthly check: the result is saved with its month", res.get("m") and res.get("R", {}).get("n") == 12 and res.get("P", {}).get("n") == 12 and res.get("oc") is not None, str(res)[:120])
    ixr, ixb = S["ix"]["r"].split(","), S["ix"]["b"].split(",")
    pr, pb = set(B["pool"]["r"]), set(B["pool"]["b"])
    check("monthly check: a reserve of 48 + 48 questions, 8 + 8 used", len(pr) == 48 and len(pb) == 48 and len(B["used"]["r"]) == 8 and len(B["used"]["b"]) == 8)
    check("monthly check: the reserve has only questions never seen before", not any(ixr[i] in pr for i in range(300)) and not any(ixb[i] in pb for i in range(400)))
    used_b = [ixb[e["i"]] for e in bm if e["k"] == "p" and e.get("i") is not None]
    truths = bin_truths()
    check("monthly check: statements are half true", sum(1 for e in bm if e["k"] == "p" and e["s"] != "per" and truths[e["i"]]) == 4)
    sm = await pg.locator("#playBody").inner_text()
    check("monthly check: the summary shows the questions and answers", "כל שאלות הידע והתשובות" in sm and await pg.locator("#playBody .bench-items li").count() == 16)
    await pg.click("#playBody [data-end]"); await pg.wait_for_timeout(500)
    await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
    check("monthly check: not offered again in the same month", await pg.locator('#view [data-a="bench"]').count() == 0)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(300)
    check("monthly check: the progress summary shows the result", "בדיקה חודשית אחרונה" in await pg.locator("#view .sumcard").inner_text())
    await pg.locator('#view details.grp[data-grp="bench"] summary').click(); await pg.wait_for_timeout(200)
    check("monthly check: progress shows the result", "בדיקת הכיול החודשית" in await pg.locator("#view").inner_text() and await pg.locator('#view details.grp[data-grp="bench"] .tbl').is_visible())
    # practice never draws reserved questions
    for v in ("bin", "range", "bin", "range"):
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click('[data-tab="cal"]'); await pg.wait_for_timeout(250)
        await pg.locator(f'[data-a="prac"][data-v="{v}"]').first.click(); await pg.wait_for_timeout(500)
        await drive(pg)
    S = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    leak = [e for e in S["log"] if not e.get("bm") and e.get("i") is not None and e["s"] in ("il", "sci", "world", "tech", "body", "life") and ((e["k"] == "r" and ixr[e["i"]] in pr) or (e["k"] == "p" and ixb[e["i"]] in pb))]
    check("monthly check: practice never shows a reserved question", not leak, len(leak))
    check("monthly check: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


def seed_rich():
    """The seed plus a month of everything the progress screen shows: probability splits, multiple choice, thinking, sessions,
    habits, memory records and two monthly checks."""
    st = seed(); random.seed(7); now = int(time.time() * 1000)
    t = int((time.time() - time.timezone) // 86400)
    cats = ["il", "sci", "world", "tech", "body", "life"]; L = st["log"]
    for i in range(40): L.append({"k": "s", "s": cats[i % 6], "ps": [.1, .2, .4, .2, .1], "j": random.randrange(5), "i": i, "t": now - i * 3000000})
    for p in (.25, .5, .7, .9, .99):
        for i in range(8): L.append({"k": "q", "s": cats[i % 6], "p": p, "ok": 1 if random.random() < p - .08 else 0, "n": 4, "i": i, "t": now - i * 4000000})
    for i in range(30):
        p = [.6, .7, .8, .9, .99][i % 5]; L.append({"k": "p", "s": "think", "p": p, "ok": 1 if random.random() < p - .15 else 0, "t": now - i * 5000000})
    for i in range(24):
        c = [.5, .8][i % 2]; L.append({"k": "r", "s": "il", "c": c, "ok": 1 if random.random() < c - .1 else 0, "w": .2, "i": i, "t": now - i * 6000000})
    for i in range(30):   # bank statements, so the difficulty card has data
        p = [.6, .7, .8, .9][i % 4]; L.append({"k": "p", "s": "sci", "p": p, "ok": 1 if random.random() < p - .1 else 0, "i": i, "t": now - i * 7000000})
    L.sort(key=lambda e: e["t"])
    st["think"] = {"prob": {"n": 20, "ok": 13}, "trap": {"n": 18, "ok": 9}, "bias": {"n": 12, "ok": 9}, "cause": {"n": 10, "ok": 7}, "bayes": {"n": 8, "ok": 4}}
    st["fermi"] = [{"h1": 0 if k % 3 else 1, "h2": k % 2, "w1": .2, "w2": .4, "t": now} for k in range(1, 7)]
    st["sessions"] = [{"t": now - (16 - i) * 86400000 * 2, "oc": round(14 - i * .8, 1), "n": 12} for i in range(16)]
    st["days"] = {str(t - d): (d * 7) % 40 + 1 for d in range(56) if d % 3}
    st["mem"].update({"dsf": {"best": 7, "last": 6, "h": []}, "dsb": {"best": 5, "last": 5, "h": []}, "grid": {"best": 6, "last": 5, "h": []}, "chunk": {"best": 9, "last": 8, "h": []},
                      "story": [{"g": 7, "n": 10}], "names": [{"g": 5, "n": 8}], "pairs": [{"g": 6, "n": 8}]})
    st["meta"] = [{"k": "words", "g": 7, "p": 9, "n": 12}, {"k": "words", "g": 9, "p": 10, "n": 12}, {"k": "words", "g": 8, "p": 9, "n": 12}]
    st["bench"] = {"pool": {"r": [], "b": []}, "used": {"r": [], "b": []}, "res": [
        {"m": "2026-10", "t": now - 60 * 86400000, "R": {"k": 6, "n": 8}, "P": {"mp": .78, "k": 11, "n": 16, "bs": .21}, "oc": 9.4},
        {"m": "2026-11", "t": now - 30 * 86400000, "R": {"k": 7, "n": 8}, "P": {"mp": .76, "k": 12, "n": 16, "bs": .19}, "oc": 4.1}]}
    st["xp"] = 2400
    # answers to questions met before (stage E): kept out of every measure, shown on one line of the summary
    for i in range(6): L.append({"k": "r", "s": cats[i % 6], "ok": i % 2, "w": .2, "i": 100 + i, "rp": 1, "t": now - 1000 - i})
    st["rpk"] = 2
    return st


# every measure the progress screen showed before the redesign (v2026.12.08l); none may go missing
PROG_LABELS = ["רמה", "הישגים", "XP לרמה הבאה", "השבוע שלכם", "ימים עם תרגול", "פגיעה בטווחים", "ניקוד כיול", "הרצף הארוך ביותר שלכם",
               "בדיקת הכיול החודשית", "פער הכיול", "טווחים שפגעו", "ביטחון מול דיוק", "החצי הראשון של הבדיקות", "מה האפליקציה למדה עליכם",
               "גרף הכיול שלכם", "להציג כטבלה", "טווח סביר", "כיול מול הבחנה", "פער ההבחנה", "ציון Brier הכולל", "ביטחון ממוצע כשצדקתם",
               "ביטחון ממוצע כשטעיתם", "רכיב הכיול בציון Brier", "רכיב ההבחנה (רזולוציה)", "פירוק מרפי", "לפי רמת קושי", "פגיעה בטווחים בשאלות",
               "טווחים לפי רמת ביטחון", "חלוקת הסתברות", "ממוצע האחוז שנתתם למקטע הנכון", "המקטע שקיבל הכי הרבה היה הנכון",
               "בחירה מרובה עם ביטחון", "המספרים", "ביטחון יתר כולל", "פגיעה בטווחי 90%", "ציון Brier (נמוך = טוב)", "מדד מיומנות מול",
               "לפי נושא", "ישראל", "תפיסה", "תחושת זמן", "הערכות פרמי", "תחזיות לאחור", "תחזיות אישיות", "הערכות זמן למשימות",
               "מגמה לאורך האימונים", "תובנות", "זיכרון", "טווח ספרות קדימה", "טווח ספרות בסדר הפוך", "ספרות במספר ארוך", "רצף מיקומים",
               "מילים שנזכרתם", "זוגות שנשמרו לאימון הבא", "פרטים מסיפורים", "שמות ופרטים של אנשים, אחרי שבוע", "ארמון זיכרון", "יתדות", "חשיבה",
               "אזור מסוכן", "פרמי: פגיעה לפני הפירוק ואחריו", "הרגלים", "הנתונים שלכם", "ייצוא", "ייבוא", "איפוס כל הנתונים"]

CONTRAST = r"""(sels) => {
  const P = s => { const m = s.match(/[\d.]+/g).map(Number); return { r: m[0], g: m[1], b: m[2], a: m.length > 3 ? m[3] : 1 }; };
  const lum = c => { const f = v => { v /= 255; return v <= .03928 ? v / 12.92 : Math.pow((v + .055) / 1.055, 2.4); }; return .2126 * f(c.r) + .7152 * f(c.g) + .0722 * f(c.b); };
  const ratio = (a, b) => { const x = lum(a), y = lum(b); return (Math.max(x, y) + .05) / (Math.min(x, y) + .05); };
  const mix = (top, bot) => ({ r: top.r * top.a + bot.r * (1 - top.a), g: top.g * top.a + bot.g * (1 - top.a), b: top.b * top.a + bot.b * (1 - top.a), a: 1 });
  function bgs(el) {   /* every colour the text could sit on: gradient stops and translucent layers, down to an opaque one */
    const layers = [];
    for (let e = el; e; e = e.parentElement) {
      const cs = getComputedStyle(e); let opaque = false;
      const c = P(cs.backgroundColor.replace("transparent", "rgba(0,0,0,0)"));
      if (cs.backgroundImage !== "none") { const g = (cs.backgroundImage.match(/rgba?\([^)]+\)/g) || []).map(P); if (g.length) { layers.push(g); opaque = g.every(x => x.a >= 1) && c.a >= 0; } }
      if (!opaque && c.a > 0) { layers.push([c]); opaque = c.a >= 1; }
      if (opaque) break;
    }
    let cand = [{ r: 255, g: 255, b: 255, a: 1 }];
    for (let i = layers.length - 1; i >= 0; i--) { const n = []; layers[i].forEach(t => cand.forEach(b => n.push(t.a >= 1 ? t : mix(t, b)))); cand = n; }
    return cand;
  }
  const out = [];
  sels.forEach(sel => document.querySelectorAll(sel).forEach(el => {
    if (!el.offsetParent || !el.textContent.trim()) return;
    const fg = P(getComputedStyle(el).color), worst = Math.min.apply(null, bgs(el).map(b => ratio(fg, b)));
    out.push({ sel: sel, text: el.textContent.trim().slice(0, 30), r: Math.round(worst * 100) / 100 });
  }));
  return out;
}"""
CONTRAST_SELS = [".sumcard h3", ".sumcard .lbl", ".sumcard .verdict", ".sumcard .figs b", ".sumcard .figs span", ".sumcard .sum-h", ".sumcard .dir",
                 ".sumcard .tr-cap", ".sumcard .sum-bench span", ".sumcard .sum-rp span", ".wrk .nm small", ".wrk .v small", "[data-workv]", "[data-invcard] td", ".invn", "details.grp .gt h3", "details.grp .gh", ".grp-note", "h2.sec", ".calcard .lgd span",
                 "details.more summary"]
WRITE_SPY = """() => { window.__w = 0; window.__iw = 0;
  const o = Storage.prototype.setItem; Storage.prototype.setItem = function (k) { if (k === 'mg1') window.__w++; return o.apply(this, arguments); };
  const p = IDBObjectStore.prototype.put; IDBObjectStore.prototype.put = function () { window.__iw++; return p.apply(this, arguments); }; }"""


async def prog_checks(b, URL):
    """The progress screen: bottom line first, every measure kept, groups that open on demand, accessibility, and no effect on saved progress."""
    async def page_with(state, theme=None):
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(500)
        if state is not None:
            if theme: state["set"]["theme"] = theme
            await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", state); await pg.reload(); await pg.wait_for_timeout(900)
        return ctx, pg, errs

    async def to_prog(pg):
        await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)

    # --- saved progress is not touched: no writes while using the screen, and the data is the same after a reload
    ctx, pg, errs = await page_with(seed_rich())
    await pg.wait_for_timeout(1800)
    before = json.loads(await pg.evaluate("localStorage.getItem('mg1')")); idb0 = await pg.evaluate(IDB_READ)
    await pg.evaluate(WRITE_SPY)
    await to_prog(pg)
    sums = pg.locator("#view details summary")
    for i in range(await sums.count()):
        await sums.nth(i).click(); await pg.wait_for_timeout(60)
    await pg.locator('#view [data-a="tbl"]').click(); await pg.wait_for_timeout(100)
    pts = pg.locator("#view .calcard .chart [data-tip]")
    if await pts.count(): await pts.first.click(); await pg.wait_for_timeout(100)
    await pg.evaluate("scrollTo(0, document.documentElement.scrollHeight)"); await pg.wait_for_timeout(200)
    for i in range(await sums.count()):
        await sums.nth(i).click(); await pg.wait_for_timeout(40)
    w = await pg.evaluate("[window.__w, window.__iw]")
    check("progress: using the screen writes nothing to the saved progress", w == [0, 0], str(w))
    await pg.reload(); await pg.wait_for_timeout(1800)
    after = json.loads(await pg.evaluate("localStorage.getItem('mg1')")); idb1 = await pg.evaluate(IDB_READ)
    keys = ("log", "srs", "mem", "think", "fermi", "meta", "sessions", "days", "lessons", "bench", "xp", "seen", "ach")
    diff = [k for k in keys if before.get(k) != after.get(k)]
    check("progress: the saved progress is the same after using the screen and reloading", not diff, str(diff))
    check("progress: the second copy is the same too", idb0 is not None and idb1 is not None and idb0["n"] == idb1["n"] == len(after["log"]) and idb0["last"] == idb1["last"], f"{idb0} {idb1}")

    # --- nothing lost, and the order
    await to_prog(pg)
    txt = await pg.evaluate("document.querySelector('#view').textContent")
    missing = [x for x in PROG_LABELS if x not in txt]
    check("progress: every measure of the old screen is still there", not missing, str(missing))
    check("progress: every chart is still there", await pg.locator("#view .chart svg[role=img]").count() == 6 and await pg.locator("#view .heat[role=img]").count() == 1)
    check("progress: all the insights are still there (the first three shown, the rest one tap away)", await pg.locator("#view .ins li").count() >= 4 and await pg.locator("#view .card .ins").first.locator("li").count() <= 3)
    first = await pg.evaluate("(() => { const p = document.querySelector('#view .page-p'); return p && p.nextElementSibling ? p.nextElementSibling.className : ''; })()")
    check("progress: the summary comes first", "sumcard" in first, first)
    top = await pg.evaluate("Math.round(document.querySelector('#view .calcard .chart').getBoundingClientRect().top + scrollY)")
    check("progress: the calibration chart starts within the first screen and a half", top < 844 * 1.5, str(top))
    dirs = await pg.locator("#view .sumcard .dir [data-dir]").get_attribute("data-dir")
    check("progress: the summary says where the calibration is heading", dirs == "closer", str(dirs))
    check("progress: the summary shows the last monthly check", "נובמבר 2026" in await pg.locator("#view .sumcard").inner_text())

    # --- text descriptions of the charts
    labs = await pg.evaluate("Array.from(document.querySelectorAll('#view svg[role=img], #view .heat[role=img]')).map(e => e.getAttribute('aria-label') || '')")
    check("progress: every chart has a text description with its numbers", labs and all(re.search(r"\d", l) and len(l) > 25 for l in labs), str([l[:40] for l in labs if not re.search(r"\d", l)]))

    # --- groups: closed at first, open on tap, stay open after a re-render
    await pg.reload(); await pg.wait_for_timeout(900); await to_prog(pg)
    n_grp = await pg.locator("#view details.grp").count(); n_open = await pg.locator("#view details.grp[open]").count()
    check("progress: the advanced groups start closed", n_grp >= 8 and n_open == 0, f"{n_grp} / {n_open}")
    deep = pg.locator('#view details.grp[data-grp="deep"]')
    await deep.locator("summary").click(); await pg.wait_for_timeout(200)
    check("progress: tapping a group opens it", await deep.get_attribute("open") is not None and await deep.locator(".chart svg").first.is_visible())
    await pg.locator('#view details.grp[data-grp="level"] summary').click(); await pg.wait_for_timeout(150)
    await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(300)
    await pg.locator('#sheet [data-thm="light"]').click(); await pg.wait_for_timeout(300)
    await pg.locator("#sheet [data-sx]").last.click(); await pg.wait_for_timeout(400)
    check("progress: open groups stay open after the theme changes", await pg.locator('#view details.grp[data-grp="deep"][open]').count() == 1 and await pg.locator('#view details.grp[data-grp="level"][open]').count() == 1)

    # --- touch targets and contrast, with every group open, in both themes
    for theme in ("light", "dark"):
        if theme == "dark":
            await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(300)
            await pg.locator('#sheet [data-thm="dark"]').click(); await pg.wait_for_timeout(300)
            await pg.locator("#sheet [data-sx]").last.click(); await pg.wait_for_timeout(400)
        closed = pg.locator("#view details:not([open]) > summary")
        while await closed.count():
            await closed.first.click(); await pg.wait_for_timeout(50)
        small = await pg.evaluate("""Array.from(document.querySelectorAll('#view button, #view summary')).filter(e => e.offsetParent)
            .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(r.height), Math.round(r.width)]; }).filter(x => x[1] < 48 || x[2] < 48)""")
        check(f"progress ({theme}): every button and group title is at least 48px", not small, str(small[:4]))
        cr = await pg.evaluate(CONTRAST, CONTRAST_SELS)
        bad = [x for x in cr if x["r"] < 4.5]
        check(f"progress ({theme}): new text has contrast of at least 4.5:1", len(cr) >= 15 and not bad, str(bad[:4]) if bad else f"{len(cr)} texts, lowest {min(x['r'] for x in cr)}:1")
    check("progress: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()

    # --- the trend sentence
    def with_sessions(ocs):
        st = seed(); now = int(time.time() * 1000)
        st["sessions"] = [{"t": now - (len(ocs) - i) * 86400000, "oc": v, "n": 10} for i, v in enumerate(ocs)]
        return st
    for name, ocs, want in (("closer", [20, 18, 16, 15, 14, 6, 5, 4, 3, 2], "closer"), ("away", [2, 3, 4, 5, 6, 14, 15, 16, 18, 20], "away"),
                            ("steady", [5, -6, 5, 4, -5, 5, 4, -5, 6, 5], "steady"), ("too few", [10, 8, 6], None)):
        ctx, pg, errs = await page_with(with_sessions(ocs)); await to_prog(pg)
        got = await pg.locator("#view .sumcard .dir [data-dir]").count() and await pg.locator("#view .sumcard .dir [data-dir]").get_attribute("data-dir")
        txt = await pg.locator("#view .sumcard .dir").inner_text()
        ok = got == want if want else (not got and "אחרי 6 אימונים" in txt)
        check(f"progress: trend sentence, {name}", ok and not errs, f"{got} {txt[:50]} {errs[:1]}")
        await ctx.close()

    # --- a fresh install, and a state saved by an older version
    ctx, pg, errs = await page_with(None); await to_prog(pg)
    s = await pg.locator("#view .sumcard").inner_text()
    check("progress: a fresh install shows guidance, not numbers", "המד מתכייל" in s and await pg.locator("#view .calcard .empty").count() == 1 and not errs, "; ".join(errs[:2]))
    await ctx.close()
    old = seed()
    for k in ("sessions", "fermi", "meta", "days", "daily"): old.pop(k, None)
    ctx, pg, errs = await page_with(old); await to_prog(pg)
    for i in range(await pg.locator("#view details summary").count()):
        await pg.locator("#view details summary").nth(i).click(); await pg.wait_for_timeout(40)
    check("progress: a state from an older version shows without errors", await pg.locator("#view details.grp").count() >= 8 and not errs, "; ".join(errs[:2]))
    await ctx.close()


async def life_checks(b, URL):
    """Stage D, bridges to life: the list on the route, the abstract-to-picture drill, numbers from life chunked by you,
    numbers by heart in the spaced repetition, and the lessons that point to them."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def mg(): return json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    async def tap(sel, ms=250): await pg.locator(sel).first.click(); await pg.wait_for_timeout(ms)
    async def to_mem():
        await pg.goto(URL); await pg.wait_for_timeout(600)
        await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(300)
    await pg.goto(URL); await pg.wait_for_timeout(700)
    await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", seed()); await pg.reload(); await pg.wait_for_timeout(700)

    # the memory tab: a group "מהחיים" with the three tools where the content is your own
    await to_mem()
    life = [await x.get_attribute("data-a") for x in await pg.locator("#view [data-life] .row").all()]
    check("memory tab: 'מהחיים' holds people, my list and numbers by heart; chunking stays with the techniques", life == ["people", "lists", "nums"] and await pg.locator('#view [data-a="prac"][data-v="chunk"]').count() == 1, str(life))

    # my list: written, placed on the route item by item, with a picture of your own and help for abstract items
    await tap('[data-a="lists"]', 500)
    check("my list: opens with how it works and both buttons", (await pg.locator("#pageTtl").inner_text()) == "הרשימה שלי" and await pg.locator('#pageBody [data-ls="new"]').count() == 1 and await pg.locator('#pageBody [data-ls="abs"]').count() == 1 and await pg.locator("#pageBody [data-lsci]").count() == 1)
    await tap('#pageBody [data-ls="new"]'); await tap('#pageBody [data-ls="kind"][data-v="errand"]')
    await pg.fill("#lsTxt", "חלב\nביצים"); await tap('#pageBody [data-ls="go"]', 400)
    check("my list: fewer than 3 items says what is missing and places nothing", "לפחות 3" in await pg.locator("#pageBody [data-lserr]").inner_text() and not (await mg()).get("lists", {}).get("cur") and await pg.locator('#pageBody [data-ls="kind"][data-v="errand"][aria-pressed="true"]').count() == 1)
    await pg.fill("#lsTxt", "חלב\nלשאול על התקציב\nלחם\nלאסוף חבילה"); await tap('#pageBody [data-ls="go"]', 700)
    first = (await pg.locator("#playBody [data-lw]").inner_text(), await pg.locator("#playBody [data-li]").inner_text())
    check("my list: placing opens above the page, the first item at the first station of the route", await pg.locator("#play.open").count() == 1 and first == ("דלת הכניסה", "חלב"), str(first))
    await tap("#playBody [data-abw]", 200)
    check("my list: help for abstract items: four ways to make a picture", await pg.locator("#playBody .abs-ways").count() == 1 and (await pg.locator("#playBody .abs-ways b").count()) == 4)
    await pg.fill("#lpIm", "צונאמי של חלב בדלת")
    for _ in range(4): await tap("#playBody [data-next]", 300)
    st = await mg(); C = st["lists"]["cur"] or {}
    check("my list: placed, with the route as it was and the picture of the first item", C.get("ok") == 1 and C.get("m") == "palace" and C.get("k") == "errand" and [x["t"] for x in C.get("it", [])] == ["חלב", "לשאול על התקציב", "לחם", "לאסוף חבילה"] and C["it"][0]["im"] == "צונאמי של חלב בדלת" and len(C.get("loci", [])) == 10, str(C)[:200])
    await tap("#playBody [data-next]", 500)
    check("my list: the summary says the list is placed and the check waits for the next visit", (await pg.locator("#playBody .sum-hero h2").inner_text()) == "הרשימה מונחת" and "בכניסה הבאה" in await pg.locator("#playBody .insight").inner_text())
    await tap("#playBody [data-end]", 500)
    check("my list: back on the page, in the same visit, the check waits", await pg.locator('#pageBody [data-lstate="placed"]').count() == 1)
    await pg.reload(); await pg.wait_for_timeout(800)
    check("my list: at the next opening of the app, the Today screen offers the check", await pg.locator("#view [data-listcard]").count() == 1 and "4 פריטים" in await pg.locator("#view [data-listcard]").inner_text())
    await tap('#view [data-a="listcheck"]', 600)
    check("my list: the check asks without showing the list", "בלי להציץ" in await pg.locator("#playBody").inner_text() and "חלב" not in await pg.locator("#playBody").inner_text())
    await tap("#playBody [data-next]", 300)
    q0 = await pg.locator("#playBody .qtext").inner_text(); shown = ""
    for i, g in enumerate(["0", "2", "1", "2"]):
        await tap("#playBody [data-show]", 200)
        if i == 0: shown = await pg.locator("#playBody .recall-ans").inner_text()
        await tap(f'#playBody [data-g="{g}"]', 250)
    check("my list: each station asked in order, the answer and your picture shown only after trying", "דלת הכניסה" in q0 and "חלב" not in q0 and "חלב" in shown and "צונאמי של חלב בדלת" in shown, q0 + " | " + shown)
    await tap('#playBody [data-lu="2"]', 150); await tap("#playBody [data-next]", 400)
    res = await pg.locator("#playBody").inner_text()
    check("my list: the result shows what was recalled, and which items were missed and where", "2.5" in res and "חלב" in res and "דלת הכניסה" in res and "לחם" in res, res[:120])
    await tap("#playBody [data-next]", 400)
    st = await mg(); R = (st["lists"].get("res") or [{}])[-1]; raw = await pg.evaluate("localStorage.getItem('mg1')")
    check("my list: after the check the list is gone and only the numbers stay, with use in life", st["lists"]["cur"] is None and R.get("n") == 4 and R.get("g") == 2.5 and R.get("u") == 2 and R.get("k") == "errand" and "לשאול על התקציב" not in raw and "צונאמי" not in raw, str(R))
    # on the pegs, left halfway: the page offers to continue or to drop the list
    await to_mem(); await tap('[data-a="lists"]', 500)
    check("my list: the page shows the numbers so far", "רשימות שבדקתם" in await pg.locator("#pageBody .kv").inner_text())
    await tap('#pageBody [data-ls="new"]'); await tap('#pageBody [data-ls="m"][data-v="pegs"]')
    await pg.fill("#lsTxt", "להודות לצוות\nלהציע עבודה מהבית\nלשאול על התקציב"); await tap('#pageBody [data-ls="go"]', 700)
    check("my list: on the pegs, the first item hangs on peg 1", (await pg.locator("#playBody [data-lw]").inner_text()) == "נר" and "להודות לצוות" in await pg.locator("#playBody [data-li]").inner_text())
    await tap("#play [data-close]", 600)
    check("my list: left halfway, the page offers to continue placing or to drop the list", await pg.locator('#pageBody [data-lstate="open"]').count() == 1 and await pg.locator('#pageBody [data-ls="place"]').count() == 1)
    await tap('#pageBody [data-ls="drop"]', 400); await tap("[data-lsdrop]", 500)
    check("my list: dropping the list removes it", (await mg())["lists"]["cur"] is None and await pg.locator("#pageBody [data-lstate]").count() == 0)
    # abstract to picture: four abstract items, your picture first, then two examples
    await tap('#pageBody [data-ls="abs"]', 600)
    q = await pg.locator("#playBody .qtext").inner_text()
    await pg.fill("#playBody [data-abin]", "תמונה שלי"); await tap("#playBody [data-show]", 250)
    check("abstract to picture: the examples, with the way of each, come only after trying", await pg.locator("#playBody .recall-ans p b").count() == 2 and q)
    check("practice run completes: abstract to picture", await drive(pg))
    check("abstract to picture: four items counted", (await mg())["lists"]["ab"]["n"] == 4)

    # numbers from life, chunked by you
    await to_mem(); await tap('#view [data-a="prac"][data-v="chunk"]', 600)
    check("chunking: the first time explains that you split the number yourself", "את החלוקה לגושים עושים אתם" in await pg.locator("#playBody").inner_text())
    await tap("#playBody [data-next]", 300)
    num = (await pg.locator("#playBody [data-ckn]").inner_text()).strip(); ctxt = await pg.locator("#playBody .ck-ctx").inner_text()
    check("chunking: a number from life (its use is named), shown with no spaces and no groups", re.fullmatch(r"\d{5,18}", num) is not None and len(ctxt) > 6 and await pg.locator("#playBody .ck-g").count() == 0, num + " | " + ctxt)
    await tap('#playBody [data-cs="3"]', 120); await tap('#playBody [data-cs="2"]', 120); await tap('#playBody [data-cs="4"]', 120); await tap('#playBody [data-cs="u"]', 120)
    gs = await pg.locator("#playBody .ck-g").all_inner_texts()
    check("chunking: each tap makes the next group, and undo removes the last", gs == [num[:3], num[3:5]], str(gs))
    await tap("#playBody [data-next]", 9200)
    check("chunking: after a short break, the number is typed on the keypad", await pg.locator("#playBody .keypad").count() == 1)
    for d in num: await pg.click(f'#playBody [data-d="{d}"]')
    await tap("#playBody [data-ok]", 300)
    fb = await pg.locator("#playBody .fb").inner_text()
    check("chunking: the answer shows the number in your groups, and the structure it really has", "נכון" in fb and (num[:3] + " " + num[3:5]) in fb and await pg.locator("#playBody .ck-part").count() >= 2 and await pg.locator("#playBody .ck-part small").count() >= 2, fb[:80])
    check("practice run completes: chunking, numbers from life", await drive(pg))
    st = await mg(); CH = st["mem"]["chunk"]; H = CH["h"][-1]
    check("chunking: the round is saved with the level, marked as from life, with the longest number recalled", H.get("f") == 1 and H.get("of") == 4 and H.get("n", 0) >= 1 and H.get("v", 0) >= 5 and CH.get("lv") in (1, 2, 3) and CH.get("best", 0) >= 5, str(H))

    # numbers by heart: a visible warning, refused secrets, groups, and the keypad in the spaced repetition
    await to_mem(); await tap('[data-a="nums"]', 500)
    warn = await pg.locator("#pageBody [data-nmwarn]").inner_text()
    check("numbers: the page shows the warning about passwords and cards", "סיסמאות" in warn and "כרטיס אשראי" in warn)
    await tap('#pageBody [data-nm="new"]')
    check("numbers: the form shows the warning too", await pg.locator("#pageBody [data-nmwarn]").count() == 1)
    await pg.fill("#nf_lab", "הקוד הסודי של הכספת"); await pg.fill("#nf_v", "482915"); await tap('#pageBody [data-nm="save"]', 300)
    e1 = await pg.locator("#pageBody [data-nmerr]").inner_text()
    await pg.fill("#nf_lab", "משהו"); await pg.fill("#nf_v", "4111 1111 1111 1111"); await tap('#pageBody [data-nm="save"]', 300)
    e2 = await pg.locator("#pageBody [data-nmerr]").inner_text()
    check("numbers: a secret code or a card number is refused, and nothing is saved", "סיסמאות" in e1 and "כרטיס אשראי" in e2 and not (await mg())["nums"]["list"], e1[:40] + " | " + e2[:40])
    await pg.fill("#nf_lab", "הטלפון של אמא"); await pg.fill("#nf_v", "052-739-8164")
    for x in ("3", "3"): await tap(f'#pageBody [data-nc="{x}"]', 150)
    check("numbers: the groups show as you make them, and what you typed stays", (await pg.locator("#pageBody .ck-g").all_inner_texts()) == ["052", "739"] and await pg.input_value("#nf_lab") == "הטלפון של אמא" and await pg.locator("#pageBody [data-nmerr]").count() == 0)
    await pg.fill("#nf_hk", "052 כמו כולם"); await tap('#pageBody [data-nm="save"]', 400)
    st = await mg(); N = (st["nums"]["list"] or [{}])[0]
    check("numbers: saved as digits with your groups, and one card in the spaced repetition", N.get("v") == "0527398164" and N.get("g") == [3, 3, 4] and f"nm:{N.get('id')}" in st["srs"] and await pg.locator('#pageBody [data-nm="open"]', has_text="052 739 8164").count() == 1, str(N))
    await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('mg1')); for (const k of Object.keys(s.srs)) { if (k.startsWith('nm:')) s.srs[k].d = 1; else delete s.srs[k]; } localStorage.setItem('mg1', JSON.stringify(s)); }""")
    await to_mem(); await tap('#view [data-a="prac"][data-v="srs"]', 600)
    check("numbers: the card opens as 'מספרים בעל פה', asked from the label", "מספרים בעל פה" in await pg.locator("#playBody").inner_text() and (await pg.locator("#playBody .qtext").inner_text()) == "הטלפון של אמא: מה המספר?" and "8164" not in await pg.locator("#playBody").inner_text())
    for d in "0527398146": await pg.click(f'#playBody [data-d="{d}"]')
    await tap("#playBody [data-ok]", 300)
    fb = await pg.locator("#playBody .fb").inner_text()
    check("numbers: one pair swapped counts as almost, shows the number in groups, and offers a stronger link", "כמעט" in fb and "052 739 8164" in fb and await pg.locator("#nmHk").count() == 1, fb[:80])
    await pg.fill("#nmHk", "8164: שמונה, ואז השורש של 64"); await tap("#playBody [data-next]", 500)
    st = await mg(); N = st["nums"]["list"][0]
    check("numbers: the retrieval is recorded, the new link kept, and the card moved on", len(N["h"]) == 1 and N["h"][0][1] == 1 and N["hk"] == "8164: שמונה, ואז השורש של 64" and st["srs"][f"nm:{N['id']}"]["d"] > 1 and await pg.locator("#playBody .sum-hero").count() == 1)
    await to_mem(); await tap('[data-a="nums"]', 500); await tap('#pageBody [data-nm="open"]', 300)
    check("numbers: the number's page shows its history", await pg.locator("#pageBody .chal-marks i.y").count() == 1)
    await tap('#pageBody [data-nm="del"]', 400); await tap("[data-nmdel]", 500)
    st = await mg()
    check("numbers: deleting a number removes it and its card", not st["nums"]["list"] and not any(k.startswith("nm:") for k in st["srs"]))

    # lessons: m6 goes to the new chunking, m7 to the list
    await to_mem(); await tap('#view [data-a="lesson"][data-v="m6"]', 500)
    gb = pg.locator('#readBody [data-go="chunk"]')
    check("lesson m6: the button names numbers from life", await gb.count() == 1 and "מהחיים" in await gb.inner_text())
    await to_mem(); await tap('#view [data-a="lesson"][data-v="m7"]', 500)
    check("lesson m7: the long-term finding is there, with its sources", "112" in await pg.locator("#readBody").inner_text() and "2014" in await pg.locator("#readBody").inner_text())
    await tap('#readBody [data-go="lists"]', 700)
    check("lesson m7: the button opens my list", (await pg.locator("#pageTtl").inner_text()) == "הרשימה שלי")
    check("from life: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


MET_ALL = """() => { const s = JSON.parse(localStorage.getItem('mg1')), n = k => s.ix[k].split(',').length, t0 = Date.now() - 400 * 86400000;
  s.seen = { r: [...Array(n('r')).keys()], b: [...Array(n('b')).keys()], pc: [...Array(n('pc')).keys()], f: [...Array(n('f')).keys()] };
  for (let i = 0; i < n('r'); i++) s.log.push({ k: 'r', s: 'il', ok: 1, w: .2, i: i, t: t0 + i });
  for (let i = 0; i < n('b'); i++) s.log.push({ k: 'p', s: 'il', p: .7, ok: 1, i: i, t: t0 + 1000 + i });
  for (let i = 0; i < n('pc'); i++) s.log.push({ k: 'p', s: 'past', p: .7, ok: 1, i: i, t: t0 + 3000 + i });
  delete s.rpf; s.log.sort((a, b) => a.t - b.t); localStorage.setItem('mg1', JSON.stringify(s)); }"""


async def stage_e_checks(b, URL):
    """Stage E: questions met before (marked, kept out of calibration, skippable), the backup reminder, the opening check."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True, accept_downloads=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def mg(): return json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    async def put(st):
        await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(900)
    async def prac(tab, v):
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click(f'[data-tab="{tab}"]'); await pg.wait_for_timeout(250)
        await pg.locator(f'[data-a="prac"][data-v="{v}"]').first.click(); await pg.wait_for_timeout(600)
    async def tag(): return await pg.locator("#playBody [data-rptag]").count()
    async def skip(): return await pg.locator("#playBody [data-rpskip]").count()
    await pg.goto(URL); await pg.wait_for_timeout(600)
    today = await pg.evaluate("Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)")

    # --- a question met for the first time: no mark and no skip
    await put(seed())
    await prac("cal", "range")
    check("repeats: a question met for the first time has no mark and no way to skip it", await tag() == 0 and await skip() == 0)
    for v in ("bin", "mcq", "past"):
        await prac("cal", v)
        if v == "past":
            check("repeats: pastcasting met for the first time keeps its usual button", await tag() == 0 and "מהפעם הקודמת" not in await pg.locator("#playBody [data-known]").inner_text())
        else:
            check(f"repeats: no mark on a first showing ({v})", await tag() == 0 and await skip() == 0)

    # --- every range question, statement and pastcasting question answered once, and every bank started over
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.evaluate(MET_ALL); await pg.reload(); await pg.wait_for_timeout(1500)
    S = await mg()
    check("repeats: an older state gets its Fermi questions met so far, once", len(S.get("rpf", [])) == len(S["ix"]["f"].split(",")), len(S.get("rpf", [])))
    await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
    gauge0 = await pg.locator("#view .hero .big").inner_text()
    await prac("cal", "range")
    check("repeats: a question met before is marked, and offers 'I remember the answer from last time'", await tag() == 1 and await skip() == 1 and "מהפעם הקודמת" in await pg.locator("#playBody [data-rpskip]").inner_text())
    sk = pg.locator("#playBody [data-rpskip]"); bb = await sk.bounding_box()
    check("repeats: the skip button is a full touch target", bb and bb["height"] >= 48, str(bb))
    q0 = await pg.locator("#playBody .qtext").inner_text(); n0 = len((await mg())["log"]); c0 = await pg.locator("#playCnt").inner_text()
    await sk.click(); await pg.wait_for_timeout(400)
    S = await mg(); q1 = await pg.locator("#playBody .qtext").inner_text()
    check("repeats: skipping brings another range question, scores nothing and keeps the count", q1 != q0 and len(S["log"]) == n0 and S.get("rpk") == 1 and await pg.locator("#playCnt").inner_text() == c0 and await pg.locator("#playBody .ruler, #playBody .rng2").count() >= 1, f"{q0[:30]} | {q1[:30]}")
    check("practice run completes: ranges met before", await drive(pg))
    new = (await mg())["log"][n0:]
    check("repeats: every answer to a question met before is marked, with its question", len(new) == 8 and all(e.get("rp") == 1 and isinstance(e.get("i"), int) for e in new), str([(e.get("rp"), e.get("i")) for e in new])[:120])
    summ = await pg.locator("#playBody").inner_text()
    check("repeats: the run summary counts them on a line of their own, out of the calibration lines", "תשובות לשאלות שחזרו" in summ and "טווחים שפגעו" not in summ, summ[:160])
    await pg.goto(URL); await pg.wait_for_timeout(600)
    check("repeats: the gauge on the Today screen does not move with answers to questions met before", await pg.locator("#view .hero .big").inner_text() == gauge0, gauge0)
    for v, sel in (("bin", "[data-tf]"), ("mcq", "[data-oi]"), ("spies", "[data-sp]")):
        await prac("cal", v)
        ok_tag = await tag() == 1 and await skip() == 1 and await pg.locator("#playBody " + sel).count() > 0
        n1 = len((await mg())["log"])
        done = await drive(pg)
        new = (await mg())["log"][n1:]
        check(f"repeats: marked, skippable and logged as such ({v})", ok_tag and done and new and all(e.get("rp") == 1 for e in new), f"{ok_tag} {done} {len(new)}")
    await prac("cal", "past")
    kn = await pg.locator("#playBody [data-known]").inner_text()
    check("repeats: pastcasting met before is marked, with one button that names the last answer", await tag() == 1 and await skip() == 0 and "מהפעם הקודמת" in kn, kn)
    await prac("think", "fermi")
    check("repeats: a Fermi question met before the update is marked (its round of the bank stands in)", await tag() == 1 and await skip() == 1)
    n1 = len((await mg())["log"])
    check("practice run completes: Fermi met before", await drive(pg))
    F = [e for e in (await mg())["log"][n1:] if e.get("s") == "fermi"]
    check("repeats: Fermi answers carry their question and the mark", len(F) == 6 and all(e.get("rp") == 1 and isinstance(e.get("i"), int) for e in F), str(F)[:160])
    # the daily challenge: the same score, every answer marked
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.locator('.chal-plate [data-a="chal"]').click(); await pg.wait_for_timeout(600)
    check("repeats: the daily challenge marks repeats too", await tag() == 1 and await skip() == 1)
    check("practice run completes: daily challenge with questions met before", await drive(pg))
    S = await mg(); R0 = (S.get("chal", {}).get("res") or [{}])[-1]; DC = [e for e in S["log"] if e.get("dc")]
    check("repeats: the challenge score is unchanged (every answer counts), and its answers are marked", R0.get("a") == 7 and len(DC) == 7 and all(e.get("rp") == 1 for e in DC) and R0.get("pts") == sum(e.get("cp", 0) for e in DC), str(R0)[:120])
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    rl = pg.locator("#view .sumcard [data-rp]")
    rt = await rl.inner_text() if await rl.count() else ""
    nrp = len([e for e in S["log"] if e.get("rp")])
    check("progress: one line counts answers to questions met before, with their hit rate and the skips", await rl.count() == 1 and str(nrp) in rt and "%" in rt and "דילגתם" in rt and "לא נספרות" in rt, rt[:160])

    # --- the backup reminder
    await put(seed())
    card = pg.locator("#view [data-bkcard]")
    check("backup reminder: on the Today screen when there is no backup file and enough answers", await card.count() == 1 and "עוד לא נעשה גיבוי" in await card.inner_text())
    await pg.locator('#view [data-a="bklater"]').click(); await pg.wait_for_timeout(300)
    S = await mg()
    check("backup reminder: 'not now' hides it for 7 days", await card.count() == 0 and S.get("bk", {}).get("q") == today + 7, str(S.get("bk")))
    await pg.reload(); await pg.wait_for_timeout(800)
    check("backup reminder: still quiet after a restart", await card.count() == 0)
    await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('mg1')); s.bk.q = %d; localStorage.setItem('mg1', JSON.stringify(s)); }" % today); await pg.reload(); await pg.wait_for_timeout(800)
    check("backup reminder: back after the quiet days", await card.count() == 1)
    for theme in ("dark", "light"):
        if theme == "light":
            await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('mg1')); s.set.theme = 'light'; localStorage.setItem('mg1', JSON.stringify(s)); }"); await pg.reload(); await pg.wait_for_timeout(800)
        small = await pg.evaluate("""Array.from(document.querySelectorAll('#view [data-bkcard] button, #view [data-baseplate] button')).filter(e => e.offsetParent)
            .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(r.height)]; }).filter(x => x[1] < 48)""")
        cr = await pg.evaluate(CONTRAST, ["[data-bkcard] h3", "[data-bkcard] p", "[data-bkcard] .btn", "[data-baseplate] h3", "[data-baseplate] p"])
        bad = [x for x in cr if x["r"] < 4.5]
        check(f"backup reminder and opening check ({theme}): 48px buttons and contrast of at least 4.5:1", not small and len(cr) >= 5 and not bad, str(small[:2]) + str(bad[:2]))
    async with pg.expect_download() as dl:
        await pg.locator('#view [data-a="bkup"]').click()
    fp = await (await dl.value).path(); bk = json.load(open(fp, encoding="utf8")); await pg.wait_for_timeout(500)
    last = await pg.evaluate("+localStorage.getItem('dg:lastBackup')")
    toast = await pg.locator("#toast").inner_text()
    check("backup reminder: 'back up now' makes DataGuard's backup file, with every answer", bk.get("app") == "danshef-apps-backup" and len(json.loads(bk["extra"]["mg1"])["log"]) == len((await mg())["log"]))
    check("backup reminder: the backup is recorded, the card goes away and the user is told", last > 0 and await card.count() == 0 and "הגיבוי נשמר" in toast, toast[:60])
    await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400)
    stl = await pg.locator("#sheet [data-dgstat]").inner_text()
    check("backup reminder: the settings show the same status as before, now with today's backup", "גיבוי אחרון: היום" in stl, stl)
    await pg.locator("#sheet [data-sx]").last.click(); await pg.wait_for_timeout(300)
    for days, want in ((13, 0), (15, 1)):
        await pg.evaluate("d => localStorage.setItem('dg:lastBackup', String(Date.now() - d * 86400000))", days); await pg.reload(); await pg.wait_for_timeout(800)
        txt = await card.inner_text() if await card.count() else ""
        check(f"backup reminder: {days} days after the last backup file it is {'shown' if want else 'not shown'}", await card.count() == want and (not want or "לפני 15 ימים" in txt), txt[:60])
    st = seed(); st["log"] = st["log"][:40]
    await pg.evaluate("() => localStorage.removeItem('dg:lastBackup')"); await put(st)
    check("backup reminder: not with only a few answers", await card.count() == 0)

    # --- the opening check, on a fresh install
    ctx2 = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    p2 = await ctx2.new_page(); p2.on("pageerror", lambda e: errs.append(str(e)))
    await p2.goto(URL); await p2.wait_for_timeout(900)
    bp = p2.locator("#view [data-baseplate]")
    check("opening check: offered on the Today screen before anything else is done, as the only way to the check", await bp.count() == 1 and await p2.locator('#view [data-a="bench"]').count() == 1 and "נקודת ההתחלה" in await bp.inner_text())
    await bp.locator('[data-a="bench"]').click(); await p2.wait_for_timeout(600)
    check("opening check: opens as 'בדיקת פתיחה'", (await p2.locator("#playTtl").inner_text()) == "בדיקת פתיחה" and "בדיקת פתיחה" in await p2.locator("#playBody .kicker").first.inner_text())
    check("opening check: the run completes", await drive(p2))
    hd = await p2.locator("#playBody .sum-hero").inner_text()
    S2 = json.loads(await p2.evaluate("localStorage.getItem('mg1')")); res = (S2.get("bench") or {}).get("res") or [{}]
    check("opening check: saved as the starting point, and the summary says so", len(res) == 1 and res[0].get("base") == 1 and "בדיקת הפתיחה הושלמה" in hd and "נקודת ההתחלה" in hd, hd[:80])
    await p2.locator("#playBody [data-end]").click(); await p2.wait_for_timeout(500)
    check("opening check: no longer offered once done", await p2.locator("#view [data-baseplate]").count() == 0 and await p2.locator('#view [data-a="bench"]').count() == 0)
    await p2.click('[data-tab="prog"]'); await p2.wait_for_timeout(400)
    check("opening check: the progress summary says the last check is the starting point", "נקודת ההתחלה" in await p2.locator("#view .sumcard").inner_text())
    await ctx2.close()
    # two checks: the latest is compared with the starting point, which is tagged in the table
    await put(seed_rich()); await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    cmp = pg.locator("#view .sumcard [data-cmp]")
    ct = await cmp.inner_text() if await cmp.count() else ""
    check("opening check: the progress summary compares the latest check with the starting point, honestly", await cmp.count() == 1 and "אוקטובר 2026" in ct and await cmp.get_attribute("data-cmp") == "same" and "הרעש" in ct, ct[:120])
    await pg.locator('#view details.grp[data-grp="bench"] summary').click(); await pg.wait_for_timeout(200)
    check("opening check: the starting point is tagged in the table of checks", await pg.locator('#view details.grp[data-grp="bench"] .basetag').count() == 1)
    check("stage E: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


async def stage_f_checks(b, URL):
    """Stage F: does it carry over to life (the work card), the question inventory, and results from life steering the session."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def mg(): return json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    async def put(st):
        await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(900)
    async def txt(sel):
        loc = pg.locator(sel)
        return (await loc.first.inner_text()) if await loc.count() else ""
    def nrng(t):
        m = re.search(r"(\d+) טווחים", t); return int(m.group(1)) if m else (1 if "טווח אחד" in t else 0)
    async def learn_page():
        await pg.goto(URL); await pg.wait_for_timeout(500)
        await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
        await pg.locator('#view [data-a="learn"]').first.click(); await pg.wait_for_timeout(500)
    now = int(time.time() * 1000); DAY = 86400000
    def life_state(journal=None, plan=None):
        st = seed_rich(); L = st["log"]
        for i, (p, ok, dm) in enumerate(journal or []): L.append({"k": "p", "s": "own", "p": p, "ok": ok, "dm": dm, "t": now - (30 - i) * DAY})
        for i, ok in enumerate(plan or []): L.append({"k": "r", "s": "plan", "c": .8, "ok": ok, "w": .2, "d": .02, "t": now - (30 - i) * DAY})
        L.sort(key=lambda e: e["t"]); return st
    JOVER = [(.9, i % 2, "work") for i in range(12)]          # 90% sure, half happened: +40 points, in work
    await pg.goto(URL); await pg.wait_for_timeout(500)

    # --- no results from life yet: nothing changes, and the work card says what is missing
    await put(life_state())
    check("life: with no decided predictions, the Today screen has no line from life", await pg.locator("#view [data-lifefocus]").count() == 0)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    wc = pg.locator("#view [data-workcard]")
    check("work card: on the progress screen, with a row each for the app, journal, time, lists, numbers, people and biases",
          await wc.count() == 1 and await wc.locator("[data-wk]").count() == 7 and [await wc.locator("[data-wk]").nth(i).get_attribute("data-wk") for i in range(7)] == ["app", "journal", "plan", "lists", "nums", "people", "bias"])
    v0 = await txt("#view [data-workv]")
    check("work card: before 8 decided predictions it says the journal is the direct test, and offers it", "לפחות 8 תחזיות" in v0 and await wc.locator('[data-a="journal"]').count() == 1, v0[:80])
    await wc.locator('[data-a="journal"]').click(); await pg.wait_for_timeout(500)
    check("work card: the button opens the predictions journal", await txt("#pageTtl") == "התחזיות שלי" and await pg.locator("#pageBody").is_visible())

    # --- clear overconfidence in the journal's work area
    await pg.goto(URL); await pg.wait_for_timeout(300)
    await put(life_state(JOVER, [1, 1, 1, 1, 1, 1, 1, 0]))
    lt = await txt("#view [data-lifefocus]")
    check("life: clear overconfidence in one area shows on the Today screen, naming the area and the extra 90% range", "עבודה" in lt and "90%" in lt and "+40" not in lt and "40" in lt, lt[:120])
    parts_on = await txt("#view .plate .parts")
    await pg.locator('#view [data-a="daily"]').first.click(); await pg.wait_for_timeout(600)
    seen_note, k = "", 0
    while k < 30 and not seen_note:
        for c in await pg.locator("#playBody .coach").all_inner_texts():
            if "מהחיים" in c: seen_note = c
        if not seen_note: await drive(pg, 1)
        k += 1
    check("life: the extra range comes early in the daily session and says why it is there", "ביטחון יתר" in seen_note and await pg.locator("#playBody .ruler, #playBody .rng2").count() == 1 and "90%" in await txt("#playBody .kicker"), seen_note[:80])
    check("practice run completes: daily session with a question from life", await drive(pg))
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    jr = await txt('#view [data-workcard] [data-wk="journal"]'); pr = await txt('#view [data-workcard] [data-wk="plan"]')
    check("work card: the journal row shows +40 points of overconfidence (90% sure, half happened)", "+40" in jr and "90%" in jr and "50%" in jr, jr.replace("\n", " ")[:120])
    check("work card: the time row shows how many tasks ended inside their 80% range", "88%" in pr and "מתוך 8" in pr, pr.replace("\n", " ")[:120])
    check("work card: with 8 predictions or more the journal button goes, and a bottom line compares the journal with the app",
          await pg.locator('#view [data-workcard] [data-a="journal"]').count() == 0 and len(await txt("#view [data-workv]")) > 30)

    # --- the question inventory
    await pg.locator('#view details.grp[data-grp="inv"] summary').click(); await pg.wait_for_timeout(200)
    rows = pg.locator("#view [data-invcard] tr[data-inv]")
    check("inventory: a row for each bank: ranges, statements, pastcasting, Fermi, thinking",
          [await rows.nth(i).get_attribute("data-inv") for i in range(await rows.count())] == ["r", "b", "pc", "f", "th"])
    rr = await rows.first.inner_text(); gh = await txt('#view details.grp[data-grp="inv"] .gh')
    check("inventory: each row says how many new questions are left out of how many, and for how long", "מתוך" in rr and ("ימים" in rr or "חודשים" in rr or "שנתיים" in rr or "—" in rr) and len(gh) > 10, rr.replace("\n", " ")[:100])
    await pg.goto(URL); await pg.wait_for_timeout(400)
    await pg.evaluate(MET_ALL); await pg.reload(); await pg.wait_for_timeout(1200)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    gh = await txt('#view details.grp[data-grp="inv"] .gh')
    await pg.locator('#view details.grp[data-grp="inv"] summary').click(); await pg.wait_for_timeout(200)
    rr = await txt('#view [data-invcard] tr[data-inv="r"]')
    check("inventory: when a bank has been answered in full, it says so, and that its questions now repeat", "נגמרו" in gh and "שאלות טווח" in gh and "חוזרות" in gh and "נגמרו" in rr, gh[:100])

    # --- 'מה האפליקציה למדה': the results, the switch and the restart
    await put(life_state(JOVER))
    await learn_page()
    lc = await txt("#pageBody [data-lifelrn]")
    check("life: 'מה האפליקציה למדה' shows the journal by area, and what it changes now", "ביטחון יתר" in lc and "עבודה" in lc and "עכשיו:" in lc, lc.replace("\n", " ")[:140])
    parts_on = None
    await pg.goto(URL); await pg.wait_for_timeout(400); parts_on = await txt("#view .plate .parts")
    await learn_page()
    await pg.locator('#pageBody [data-v="tg:life"]').click(); await pg.wait_for_timeout(400)
    S = await mg(); lc = await txt("#pageBody [data-lifelrn]")
    check("life: turned off, it is saved and says the session does not change", S["learn"]["on"].get("life") == 0 and "כבוי" in lc and await pg.locator('#pageBody [data-v="tg:life"]').get_attribute("aria-checked") == "false")
    await pg.goto(URL); await pg.wait_for_timeout(400)
    parts_off = await txt("#view .plate .parts")
    check("life: turned off, the Today screen drops the line and the extra range", await pg.locator("#view [data-lifefocus]").count() == 0 and nrng(parts_off) == nrng(parts_on) - 1, f"{parts_on} | {parts_off}")
    await learn_page()
    await pg.locator('#pageBody [data-v="tg:life"]').click(); await pg.wait_for_timeout(300)
    await pg.locator('#pageBody [data-v="rs:life"]').click(); await pg.wait_for_timeout(400)
    S = await mg(); lc = await txt("#pageBody [data-lifelrn]")
    check("life: 'לחשב מחדש מעכשיו' starts counting again; nothing to change until new results come", S["learn"]["on"].get("life") == 1 and (S["learn"]["rs"].get("life") or 0) > now - DAY and "אין פער ברור מהחיים" in lc, lc.replace("\n", " ")[:120])
    await pg.goto(URL); await pg.wait_for_timeout(400)
    check("life: after the restart the Today screen has no line from life", await pg.locator("#view [data-lifefocus]").count() == 0)
    await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
    check("work card: the restart does not hide results from the work card", "+40" in await txt('#view [data-workcard] [data-wk="journal"]'))

    # --- underconfidence adds a statement; time ranges that are too narrow add an 80% range
    await put(life_state([(.6, 1, "money") for _ in range(12)]))
    lt = await txt("#view [data-lifefocus]")
    check("life: clear underconfidence in the journal adds a statement", "טענה" in lt and "כסף" in lt, lt[:120])
    await put(life_state(None, [1, 1, 1, 0, 0, 0, 0, 0, 0, 0]))
    lt = await txt("#view [data-lifefocus]")
    check("life: time estimates far below their 80% target add an 80% range", "הערכות הזמן" in lt and "30%" in lt and "80%" in lt, lt[:120])

    # --- touch targets and contrast, in both themes
    await put(life_state(JOVER))
    for theme in ("dark", "light"):
        if theme == "light":
            await pg.evaluate("() => { const s = JSON.parse(localStorage.getItem('mg1')); s.set.theme = 'light'; localStorage.setItem('mg1', JSON.stringify(s)); }"); await pg.reload(); await pg.wait_for_timeout(800)
        crT = await pg.evaluate(CONTRAST, ["[data-lifefocus] span", "[data-lifefocus] b"])
        await learn_page()
        small = await pg.evaluate("""Array.from(document.querySelectorAll('#pageBody [data-lifelrn] button')).filter(e => e.offsetParent)
            .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(r.height)]; }).filter(x => x[1] < 48)""")
        crL = await pg.evaluate(CONTRAST, ["[data-lifelrn] h3", "[data-lifelrn] .cap", "[data-lifelrn] span", "[data-lifelrn] b", "[data-lifelrn] .insight"])
        bad = [x for x in crT + crL if x["r"] < 4.5]
        check(f"life ({theme}): 48px buttons and contrast of at least 4.5:1 on the Today line and the learn card", not small and len(crT) >= 1 and len(crL) >= 5 and not bad, str(small[:2]) + str(bad[:3]))
    check("stage F: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


# axe-core, the engine behind Lighthouse's accessibility audit, pinned in CI (see .github/workflows). Locally: AXE_PATH, or
# npm install --prefix source/tests --no-save axe-core@4.14.1
AXE_PATH = os.environ.get("AXE_PATH") or os.path.join(ROOT, "tests", "node_modules", "axe-core", "axe.min.js")
AXE_RUN = """async () => { const r = await axe.run(document, { runOnly: { type: 'tag', values: ['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa', 'best-practice'] }, resultTypes: ['violations'] });
  return r.violations.map(v => v.id + ' (' + v.nodes.length + '): ' + v.nodes.slice(0, 2).map(n => n.target.join(' ')).join(', ')); }"""

async def a11y_checks(b, URL):
    """axe on every screen, sheet, page and kind of question, in both themes: no violation of WCAG 2.2 AA or best practice."""
    if not os.path.exists(AXE_PATH):
        check("accessibility: axe-core is installed (set AXE_PATH, or npm install --prefix source/tests axe-core)", not os.environ.get("AXE_REQUIRED"), AXE_PATH)
        print("  (axe-core not found: accessibility audit skipped)"); return
    AXE = open(AXE_PATH, encoding="utf8").read()
    found = {}
    for theme in ("dark", "light"):
        ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
        pg = await ctx.new_page(); errs = []
        pg.on("pageerror", lambda e: errs.append(str(e)))
        await pg.goto(URL); await pg.wait_for_timeout(400)
        st = seed_rich(); st["set"]["theme"] = theme
        await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(900)
        async def audit(name):
            if not await pg.evaluate("typeof axe !== 'undefined'"): await pg.add_script_tag(content=AXE)
            found.setdefault(name, {})[theme] = await pg.evaluate(AXE_RUN)
        async def tab(t):
            await pg.goto(URL); await pg.wait_for_timeout(350); await pg.click(f'[data-tab="{t}"]'); await pg.wait_for_timeout(350)
        async def run(t, v, name=None):
            await tab(t); await pg.locator(f'[data-a="prac"][data-v="{v}"]').first.click(); await pg.wait_for_timeout(800)
            await audit(name or ("question: " + v))
        for t in ("today", "cal", "mem", "think", "prog"):
            await tab(t)
            if t == "prog":
                closed = pg.locator("#view details:not([open]) > summary")
                while await closed.count(): await closed.first.click(); await pg.wait_for_timeout(30)
            await audit("screen: " + t)
            if t == "cal":   # the link inside the difficulty note was 22px tall; inline links now have a 48px touch area
                inl = await pg.evaluate("Array.from(document.querySelectorAll('#view .link.inl')).filter(e => e.offsetParent).map(e => Math.round(e.getBoundingClientRect().height))")
                check(f"accessibility ({theme}): the inline link to 'מה האפליקציה למדה' has a 48px touch area", inl and min(inl) >= 48, str(inl))
        # sheets, pages and a lesson
        await tab("today"); await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400); await audit("sheet: settings")
        await tab("prog"); await pg.evaluate("() => { const d = document.querySelector('#view [data-a=ach]').closest('details'); if (d) d.querySelector('summary').click(); }"); await pg.wait_for_timeout(200)
        await pg.locator('#view [data-a="ach"]').first.click(); await pg.wait_for_timeout(400); await audit("sheet: achievement")
        for pgn, t in (("learn", "prog"), ("journal", "cal"), ("plan", "cal"), ("people", "mem"), ("lists", "mem"), ("nums", "mem")):
            await tab(t); await pg.locator(f'#view [data-a="{pgn}"]').first.click(); await pg.wait_for_timeout(500)
            await audit("page: " + pgn)
        await tab("today"); await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400); await pg.locator("#sheet [data-wnopen]").click(); await pg.wait_for_timeout(600); await audit("page: what's new")
        await tab("cal"); await pg.evaluate("() => document.querySelector('#view [data-a=\"journal\"]').click()"); await pg.wait_for_timeout(400)
        await pg.locator('#pageBody [data-pa="new"]').first.click(); await pg.wait_for_timeout(400); await audit("sheet: new prediction")
        await tab("cal"); await pg.locator('#view [data-a="lesson"]').first.click(); await pg.wait_for_timeout(600); await audit("lesson")
        # every kind of question, and the feedback after an answer
        for t, vs in (("cal", ("range", "bin", "mcq", "levels", "spies", "past", "per", "time", "selfpred")), ("mem", ("srs", "read", "words", "palace", "pegs", "chunk", "digits", "grid")),
                      ("think", ("trap", "prob", "bayes", "bias", "cause", "fermi"))):
            for v in vs: await run(t, v)
        await run("cal", "bin", "feedback: statement")
        await pg.locator("#playBody [data-tf]").first.click(); await pg.wait_for_timeout(250)
        await pg.locator("#playBody [data-c]").first.click(); await pg.wait_for_timeout(500); await audit("feedback: statement")
        await run("cal", "bin", "summary")
        await drive(pg); await audit("summary")
        await tab("today"); await pg.locator('#view [data-a="daily"]').first.click(); await pg.wait_for_timeout(700); await audit("daily session")
        check(f"accessibility ({theme}): no page errors while auditing", not errs, "; ".join(errs[:2]))
        await ctx.close()
    for name, by in found.items():
        bad = [f"{th}: {v}" for th, vs in by.items() for v in vs]
        check(f"accessibility: axe finds nothing (WCAG 2.2 AA and best practice), dark and light: {name}", not bad and len(by) == 2, "; ".join(bad[:3]))

async def stage_g_checks(b, URL):
    """Stage G: what's new after an update, and the display pace (WCAG 2.2.1)."""
    ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
    pg = await ctx.new_page(); errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    async def mg(): return json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
    async def put(st):
        await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", st); await pg.reload(); await pg.wait_for_timeout(900)
    async def prac(tab, v):
        await pg.goto(URL); await pg.wait_for_timeout(450); await pg.click(f'[data-tab="{tab}"]'); await pg.wait_for_timeout(250)
        await pg.locator(f'[data-a="prac"][data-v="{v}"]').first.click(); await pg.wait_for_timeout(600)
    async def word(): return await pg.locator("#playBody [data-w]").inner_text()
    async def pace_to(v):
        S = await mg(); S["set"]["pace"] = v; await put(S)
    card = pg.locator("#view [data-wncard]")

    # --- what's new: a new install has nothing to tell, even after it answers
    await pg.goto(URL); await pg.wait_for_timeout(700)
    check("what's new: no card on a new install", await card.count() == 0)
    await prac("cal", "bin"); await drive(pg)
    await pg.goto(URL); await pg.wait_for_timeout(600)
    S = await mg()
    check("what's new: still no card after a new install's first answers, and the version is kept as seen", await card.count() == 0 and S.get("wn") == APPV and len(S["log"]) > 0, str(S.get("wn")))
    # --- a state saved by an earlier version
    await put(seed())
    ct = await card.inner_text() if await card.count() else ""
    check("what's new: shown once on Today to someone who used an earlier version", await card.count() == 1 and "מה חדש" in ct, ct[:60])
    await pg.locator('#view [data-a="wnok"]').click(); await pg.wait_for_timeout(300)
    S = await mg()
    check("what's new: 'הבנתי' hides it, saves it, and it stays hidden after a restart", await card.count() == 0 and S.get("wn") == APPV and (await pg.reload() or True) and (await pg.wait_for_timeout(700) or True) and await card.count() == 0)
    old = seed(); old["wn"] = "2026.12.10d"; await put(old)
    check("what's new: shown again after a later update", await card.count() == 1)
    await pg.locator('#view [data-a="wn"]').click(); await pg.wait_for_timeout(500)
    cards = pg.locator("#pageBody .card.wn")
    first = await cards.first.inner_text() if await cards.count() else ""
    check("what's new: the page lists the changes, newest first, and marks your version", await pg.locator("#pageTtl").inner_text() == "מה חדש" and await cards.count() >= 5 and "הגרסה שלכם" in first and APPV in first, first[:80])
    check("what's new: opening the page counts as seen", (await mg()).get("wn") == APPV)
    await pg.locator("#pageBody [data-wnback]").click(); await pg.wait_for_timeout(500)
    check("what's new: 'חזרה' at the end of the page goes back to Today", await pg.locator("#page.open").count() == 0 and await pg.locator("#view .hero").count() == 1)
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400)
    await pg.locator("#sheet [data-wnopen]").click(); await pg.wait_for_timeout(700)
    check("what's new: also in the settings, under 'על האפליקציה'", await pg.locator("#pageTtl").inner_text() == "מה חדש" and await pg.locator("#scrim.open").count() == 0)

    # --- the display pace
    await pg.goto(URL); await pg.wait_for_timeout(500)
    await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400)
    opts = pg.locator("#sheet [data-paceset] [role=radio]")
    check("pace: the settings offer four paces, the normal one chosen", await opts.count() == 4 and await pg.locator('#sheet [data-pace="1"]').get_attribute("aria-checked") == "true" and await pg.locator("#sheet [data-paceset] [role=radiogroup]").get_attribute("aria-label") == "קצב תצוגה")
    await pg.locator('#sheet [data-pace="2"]').click(); await pg.wait_for_timeout(250)
    check("pace: a choice is saved and shown", (await mg())["set"]["pace"] == 2 and await pg.locator('#sheet [data-pace="2"]').get_attribute("aria-checked") == "true" and await pg.locator('#sheet [data-pace="1"]').get_attribute("aria-checked") == "false")
    await prac("mem", "words"); await pg.locator("#playBody [data-n]").first.click(); await pg.wait_for_timeout(700)
    w0 = await word(); await pg.wait_for_timeout(2700); w1 = await word(); await pg.wait_for_timeout(2800); w2 = await word()
    check("pace: twice as slow, each word stays about 4.6 seconds instead of 2.3", w0 and w0 == w1 and w2 != w1, f"{w0} {w1} {w2}")
    await pace_to(0)
    await prac("mem", "words"); await pg.locator("#playBody [data-n]").first.click(); await pg.wait_for_timeout(700)
    w0 = await word(); await pg.wait_for_timeout(3500); w1 = await word()
    nb = pg.locator("#playBody [data-next]"); bb = await nb.bounding_box()
    await nb.click(); await pg.wait_for_timeout(300); w2 = await word()
    check("pace: with no limit each word waits for 'המילה הבאה' (a 48px button)", w0 == w1 and w2 != w1 and bb and bb["height"] >= 48 and "המילה הבאה" in await nb.inner_text(), f"{w0} {w1} {w2}")
    check("practice run completes: words with no time limit", await drive(pg))
    await prac("mem", "pegs"); await drive(pg, 2)
    p0 = await pg.locator("#playBody .flash").inner_text() if await pg.locator("#playBody .flash").count() else ""
    await pg.wait_for_timeout(7600)
    p1 = await pg.locator("#playBody .flash").inner_text() if await pg.locator("#playBody .flash").count() else ""
    check("pace: with no limit a pegs card does not move on by itself", p0 and p0 == p1, p0[:30])
    await pace_to(1.5)
    await prac("mem", "digits"); found, k = "", 0
    while k < 300 and not found:
        if await pg.locator("#playBody [data-pacenote]").count(): found = await pg.locator("#playBody [data-pacenote]").inner_text()
        else: await drive(pg, 1)
        k += 1
    rec = (await mg())["mem"].get("dsf", {}).get("h", [])
    check("pace: a measurement at another pace says so on its result, and is saved with the pace", "פי 1.5" in found and rec and rec[-1].get("pc") == 1.5, found[:60])
    await pace_to(1)
    await prac("mem", "digits"); await drive(pg, 300)
    rec = (await mg())["mem"].get("dsf", {}).get("h", [])
    check("pace: at the normal pace a record is as before", rec and "pc" not in rec[-1])

    # --- touch targets and contrast for the card and the pace choice
    for theme in ("dark", "light"):
        old = seed(); old["set"]["theme"] = theme; await put(old)
        small = await pg.evaluate("""Array.from(document.querySelectorAll('#view [data-wncard] button')).filter(e => e.offsetParent)
            .map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(r.height)]; }).filter(x => x[1] < 48)""")
        cr = await pg.evaluate(CONTRAST, ["[data-wncard] h3", "[data-wncard] p", "[data-wncard] .btn"])
        await pg.locator('[data-a="settings"]').click(); await pg.wait_for_timeout(400)
        small += await pg.evaluate("""Array.from(document.querySelectorAll('#sheet [data-paceset] button, #sheet [data-wnopen]')).map(e => { const r = e.getBoundingClientRect(); return [e.textContent.trim().slice(0, 20), Math.round(r.height)]; }).filter(x => x[1] < 48)""")
        cr += await pg.evaluate(CONTRAST, ["[data-paceset] h4", "[data-paceset] p", "[data-paceset] button span", "[data-wnopen]"])
        bad = [x for x in cr if x["r"] < 4.5]
        check(f"what's new and pace ({theme}): 48px buttons and contrast of at least 4.5:1", not small and len(cr) >= 6 and not bad, str(small[:2]) + str(bad[:2]))
    check("stage G: no page errors", not errs, "; ".join(errs[:3]))
    await ctx.close()


async def main():
    port = socket.socket(); port.bind(("127.0.0.1", 0)); PORT = port.getsockname()[1]; port.close()
    srv = subprocess.Popen([sys.executable, "-m", "http.server", str(PORT), "--bind", "127.0.0.1"], cwd=DIST, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    time.sleep(1)
    URL = f"http://127.0.0.1:{PORT}/index.html"
    try:
        async with async_playwright() as p:
            kw = {"args": ["--no-sandbox"]}
            if os.environ.get("CHROME_PATH"): kw["executable_path"] = os.environ["CHROME_PATH"]
            b = await p.chromium.launch(**kw)
            ctx = await b.new_context(viewport={"width": 390, "height": 844}, has_touch=True)
            pg = await ctx.new_page(); errs = []
            pg.on("pageerror", lambda e: errs.append(str(e)))
            await pg.goto(URL); await pg.wait_for_timeout(800)
            await pg.evaluate("s=>localStorage.setItem('mg1',JSON.stringify(s))", seed()); await pg.reload(); await pg.wait_for_timeout(800)
            check("app loads", await pg.locator('[data-tab="cal"]').count() > 0)

            async def prac(tab, v):
                await pg.goto(URL); await pg.wait_for_timeout(500)
                await pg.click(f'[data-tab="{tab}"]'); await pg.wait_for_timeout(250)
                await pg.locator(f'[data-a="prac"][data-v="{v}"]').first.click(); await pg.wait_for_timeout(600)

            # hints open in every drill that has one
            for v in ("prob", "trap", "cause", "bayes"):
                await prac("think", v); opened = 0
                for _ in range(3):
                    h = pg.locator("#playBody .hint-btn")
                    if not await h.count(): break
                    await h.first.tap(); await pg.wait_for_timeout(200)
                    opened += 1 if await pg.locator("#playBody .hintbox").count() else 0
                    if v == "bayes":
                        knob = await pg.locator("#playBody .sld .h").count()
                        await pg.click("#playBody [data-ok]"); await pg.wait_for_timeout(250)
                        check("bayes: slider knob stays after answering", knob == 1 and await pg.locator("#playBody .sld .h").count() == 1)
                    else:
                        await pg.locator("#playBody [data-oi]").first.click(); await pg.wait_for_timeout(200)
                        if await pg.locator("#playBody [data-ci]").count(): await pg.locator("#playBody [data-ci]").nth(2).click(); await pg.wait_for_timeout(200)
                    nx = pg.locator("#playBody [data-next]")
                    if await nx.count(): await nx.first.click(); await pg.wait_for_timeout(300)
                check(f"hint opens in {v}", opened == 3, f"{opened}/3")

            # range scale moves between showings (answer position is not fixed)
            edges = set()
            for _ in range(4):
                await prac("cal", "range")
                edges.add(await pg.locator("#playBody .ruler").inner_text())
            check("range scale is not always the same", len(edges) > 1)

            for tab, v in (("cal", "range"), ("cal", "bin"), ("mem", "read"), ("think", "fermi"), ("mem", "words")):
                await prac(tab, v)
                check(f"practice run completes: {v}", await drive(pg))
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            check("word list length is saved", (st["mem"]["words"][-1] or {}).get("n") in (9, 12, 15, 18, 21))
            RL = (st["mem"].get("read") or [{}])[-1]
            check("reading: the result of the point, the why and the detail is saved, out of 3, with the text", RL.get("n") == 3 and 0 <= RL.get("g", -1) <= 3 and RL.get("id"), str(RL))
            check("reading: the old stories are gone from the memory tab", await pg.locator('[data-a="prac"][data-v="story"]').count() == 0)
            await prac("mem", "pegs")
            check("practice run completes: pegs, with open recall", await drive(pg))
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            PG = (st["mem"].get("pegs") or [{}])[-1]
            check("pegs: open recall with self-rating is saved and marked", PG.get("r") == 1 and PG.get("n") == 6, str(PG))

            # multiple choice with confidence: four numeric options, the right one marked, answers logged with their confidence
            await prac("cal", "mcq")
            check("multiple choice: four options", await pg.locator("#playBody .opts [data-oi]").count() == 4)
            await pg.locator("#playBody [data-oi]").first.click(); await pg.wait_for_timeout(200)
            check("multiple choice: confidence from 25% after choosing", await pg.locator("#playBody [data-ci]").count() == 5 and "25%" in await pg.locator("#playBody [data-ci]").first.inner_text())
            await pg.locator("#playBody [data-ci]").nth(1).click(); await pg.wait_for_timeout(300)
            check("multiple choice: the right option is marked after answering", await pg.locator("#playBody .opt.right").count() == 1)
            await pg.locator("#playBody [data-next]").first.click(); await pg.wait_for_timeout(300)
            check("practice run completes: mcq", await drive(pg))
            # pastcasting: dated question, yes/no and confidence; "I remember" swaps the question without scoring
            await prac("cal", "past")
            check("pastcasting: the question shows its date", "נכון ל" in await pg.locator("#playBody .asof").inner_text())
            n0 = len(json.loads(await pg.evaluate("localStorage.getItem('mg1')"))["log"]); q0 = await pg.locator("#playBody .qtext").inner_text()
            await pg.locator("#playBody [data-known]").click(); await pg.wait_for_timeout(300)
            n1 = len(json.loads(await pg.evaluate("localStorage.getItem('mg1')"))["log"]); q1 = await pg.locator("#playBody .qtext").inner_text()
            check("pastcasting: 'I remember what happened' brings another question and scores nothing", n1 == n0 and q1 != q0 and await pg.locator("#playBody [data-known]").count() == 1)
            check("practice run completes: past", await drive(pg))
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            Q = [e for e in st["log"] if e.get("k") == "q"]; PCs = [e for e in st["log"] if e.get("k") == "p" and e.get("s") == "past"]
            check("multiple choice answers are logged with confidence, topic and question", len(Q) >= 8 and all(e.get("n") == 4 and e.get("p") in (.25, .5, .7, .9, .99) and isinstance(e.get("i"), int) and e.get("s") in ("il", "sci", "world", "tech", "body", "life") for e in Q), len(Q))
            check("pastcasting answers are logged as true/false forecasts", len(PCs) >= 4 and all(isinstance(e.get("i"), int) and e.get("p") >= .5 and e.get("ok") in (0, 1) for e in PCs), len(PCs))
            check("pastcasting questions are marked as seen", len(st["seen"].get("pc", [])) >= 5)
            check("saved fingerprints include the pastcasting bank", "pc" in st.get("ix", {}))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
            await pg.locator('#view details.grp[data-grp="types"] summary').click(); await pg.wait_for_timeout(200)
            check("progress shows the multiple choice card", await pg.locator("#view .card h3", has_text="בחירה מרובה עם ביטחון").count() == 1 and await pg.locator("#view .card h3", has_text="בחירה מרובה עם ביטחון").is_visible())

            # daily challenge: 7 questions once a day, one score, then a done card with the result and a share button
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            check("today: the daily challenge card invites to start", await pg.locator('.chal-plate [data-a="chal"]').count() == 1)
            await pg.locator('.chal-plate [data-a="chal"]').click(); await pg.wait_for_timeout(600)
            check("daily challenge: opens as 'אתגר היום' with 7 questions", (await pg.locator("#playTtl").inner_text()) == "אתגר היום" and "7" in await pg.locator("#playCnt").inner_text(), await pg.locator("#playCnt").inner_text())
            check("practice run completes: daily challenge", await drive(pg))
            check("daily challenge: the result shows the score, 7 marks and a share button", await pg.locator("#playBody .chal-big").count() == 1 and await pg.locator("#playBody .chal-marks i").count() == 7 and await pg.locator("#playBody [data-share]").count() == 1)
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            C = st.get("chal", {}); R0 = (C.get("res") or [{}])[-1]
            DC = [e for e in st["log"] if e.get("dc")]
            check("daily challenge: one result saved and closed, with the points of its 7 tagged answers", len(C.get("res", [])) == 1 and C.get("cur") is None and R0.get("a") == 7 and len(DC) == 7 and R0.get("pts") == sum(e.get("cp", 0) for e in DC), str(R0))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            check("today: after the challenge, the card shows today's score and no second start", await pg.locator(".chal-plate .chal-big").count() == 1 and await pg.locator('.chal-plate [data-a="chal"]').count() == 0 and await pg.locator('.chal-plate [data-a="chalshare"]').count() == 1)
            await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
            await pg.locator('#view details.grp[data-grp="chal"] summary').click(); await pg.wait_for_timeout(200)
            check("progress: the daily challenge group shows the history", await pg.locator('#view details.grp[data-grp="chal"] .tbl tbody tr').count() == 1)
            # a challenge left halfway counts the answers given so far, and the day is closed
            await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('mg1')); s.chal.res = []; localStorage.setItem('mg1', JSON.stringify(s)); }""")
            await pg.goto(URL); await pg.wait_for_timeout(600)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            await pg.locator('.chal-plate [data-a="chal"]').click(); await pg.wait_for_timeout(600)
            await drive(pg, 6)
            await pg.goto(URL); await pg.wait_for_timeout(700)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')")); R1 = (st.get("chal", {}).get("res") or [{}])[-1]
            check("daily challenge left halfway: closed at the next start, answers given counted, the rest unanswered", st["chal"].get("cur") is None and 1 <= R1.get("a", 0) < 7 and R1.get("m", "").endswith("-"), str(R1))
            check("today: a partial challenge says where it stopped", await pg.locator(".chal-plate .note", has_text="הופסק").count() == 1)

            # remembering people: someone met now, a forgotten detail, retrieval from a cue as in life, deleting
            async def mg(): return json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            async def tap(sel, ms=220): await pg.locator("#pageBody " + sel).first.click(); await pg.wait_for_timeout(ms)
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(250)
            check("memory tab: the old drawn people drill is gone, 'לזכור אנשים' is there", await pg.locator('[data-a="prac"][data-v="names"]').count() == 0 and await pg.locator('[data-a="people"]').count() == 1)
            await pg.locator('[data-a="people"]').first.click(); await pg.wait_for_timeout(500)
            check("people: opens with the routine and both paths", (await pg.locator("#pageTtl").inner_text()) == "לזכור אנשים" and await pg.locator("#pageBody .ls-tip").count() == 1 and await pg.locator('#pageBody [data-pe="new"]').count() == 1 and await pg.locator('#pageBody [data-pe="known"]').count() == 1)
            await tap('[data-pe="new"]'); await tap('[data-pe="save"]')
            check("people: saving without a name says what is missing, and saves nothing", await pg.locator("#pageBody .note", has_text="חסר שם").count() == 1 and not (await mg()).get("people", {}).get("list"))
            await pg.fill("#pf_n", "נועה"); await tap('[data-pe="ctx"][data-v="work"]')
            qs = [k for k in ("q1", "q2", "ft", "ln", "hk") if await pg.locator(f"#pf_{k}").count()]
            check("people: the name stays after choosing a chip, and the first people get three short questions", await pg.input_value("#pf_n") == "נועה" and len(qs) == 3 and "ln" in qs, str(qs))
            for k in qs: await pg.fill(f"#pf_{k}", {"q1": "נועה קירל", "q2": "תנועה", "ft": "משקפיים אדומות", "ln": "מורה למתמטיקה"}[k])
            await pg.fill("#pf_cx", "ישיבת צוות"); await tap('[data-pe="said"]'); await tap('[data-pe="save"]', 400)
            check("people: saved, with what happens tomorrow, and the person is on the list", await pg.locator("#pageBody .done-note", has_text="מחר").count() == 1 and await pg.locator('#pageBody [data-pe="open"]', has_text="נועה").count() == 1)
            st = await mg(); PL = st.get("people", {}).get("list", []); N0 = PL[0] if PL else {}; F0 = (N0.get("facts") or [{}])[0]
            check("people: saved with one name card, its link, and the moment check", len(PL) == 1 and F0.get("k") == "name" and F0.get("v") == "נועה" and "נועה קירל" in F0.get("hk", "") and N0.get("rt") == {"s": 1, "k": 0} and f"pp:{N0.get('id')}:{F0.get('id')}" in st.get("srs", {}), str(N0)[:200])
            await tap('[data-pe="open"]', 300); await tap('[data-pe="known"]')
            check("people: 'another detail' opens the forgotten-detail form for that person", await pg.locator('#pageBody [data-pe="pick"][aria-pressed="true"]', has_text="נועה").count() == 1 and await pg.locator("#pf_n").count() == 0)
            await tap('[data-pe="kind"][data-v="job"]'); await pg.fill("#pf_v", "מורה למתמטיקה"); await pg.fill("#pf_hk", "כמו המורה שלי מהתיכון"); await tap('[data-pe="save"]', 400)
            check("people: the detail is saved and the person's page shows both", await pg.locator("#pageBody .pred").count() == 2 and await pg.locator("#pageBody .done-note").count() == 1)
            await tap('[data-pe="back"]'); await tap('[data-pe="known"]')
            await pg.fill("#pf_n", "יוסי"); await tap('[data-pe="ctx"][data-v="neigh"]'); await tap('[data-pe="kind"][data-v="other"]')
            await pg.fill("#pf_lab", "שם הכלב"); await pg.fill("#pf_v", "רקס"); await tap('[data-pe="save"]', 400)
            check("people: someone not on the list can come with a forgotten detail", await pg.locator('#pageBody [data-pe="open"]').count() == 2)
            st = await mg(); PP = [k for k in st["srs"] if k.startswith("pp:")]
            check("people: each detail is its own card in the spaced repetition", len(PP) == 3, str(PP))
            # the cards come up: only these, and due now
            await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('mg1')); for (const k of Object.keys(s.srs)) { if (k.startsWith('pp:')) s.srs[k].d = 1; else delete s.srs[k]; } localStorage.setItem('mg1', JSON.stringify(s)); }""")
            await prac("mem", "srs")
            check("people: the cards open as 'לזכור אנשים' in the spaced repetition", await pg.locator("#playBody", has_text="לזכור אנשים").count() == 1)
            cue_ok = miss_ok = ask_ok = False
            for _ in range(30):
                if await pg.locator("#playBody .sum-hero").count(): break
                if await vis(pg, "[data-show]"):
                    qt = await pg.locator("#playBody .qtext").inner_text()
                    if await pg.locator("#playBody .pastx").count():
                        cue = await pg.locator("#playBody .pastx").inner_text()
                        cue_ok = "ישיבת צוות" in cue and "משקפיים אדומות" in cue and "נועה" not in cue + qt
                        await pg.locator("#playBody [data-show]").click(); await pg.wait_for_timeout(250)
                        shown = "נועה" in await pg.locator("#playBody .ans").inner_text() and "נועה קירל" in await pg.locator("#playBody .fb").inner_text()
                        await pg.locator('#playBody [data-g="0"]').click(); await pg.wait_for_timeout(250)
                        miss_ok = shown and await pg.locator("#playBody #pf_nhk").count() == 1
                        if miss_ok: await pg.fill("#pf_nhk", "נועה כמו תנועה: לא מפסיקה לזוז")
                    else:
                        ask_ok = ask_ok or qt in ("מה העבודה של נועה?", "מה שם הכלב של יוסי?")
                        await pg.locator("#playBody [data-show]").click(); await pg.wait_for_timeout(250)
                        await pg.locator('#playBody [data-g="2"]').click(); await pg.wait_for_timeout(250)
                    continue
                el = await vis(pg, "[data-next]")
                if el: await el.click(); await pg.wait_for_timeout(350); continue
                await pg.wait_for_timeout(300)
            check("people: a name is asked from the cue (where you met, what stood out), never showing the name", cue_ok)
            check("people: a detail is asked from the name", ask_ok)
            check("people: a miss shows the answer and the link, and offers a stronger link", miss_ok)
            check("practice run completes: people cards", await pg.locator("#playBody .sum-hero").count() == 1)
            st = await mg(); N0 = [p for p in st["people"]["list"] if p["n"] == "נועה"][0]; F0 = [f for f in N0["facts"] if f["k"] == "name"][0]
            check("people: the retrieval is recorded with its grade, and the new link replaces the old", len(F0.get("h", [])) == 1 and F0["h"][0][1] == 0 and F0.get("hk") == "נועה כמו תנועה: לא מפסיקה לזוז", str(F0)[:200])
            check("people: the graded cards moved on in the schedule", all(st["srs"][k]["d"] > 1 for k in st["srs"] if k.startswith("pp:")))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(250)
            await pg.locator('[data-a="people"]').first.click(); await pg.wait_for_timeout(400)
            await pg.locator('#pageBody [data-pe="open"]', has_text="נועה").click(); await pg.wait_for_timeout(300)
            check("people: the person's page shows the retrieval history", await pg.locator("#pageBody .pred .chal-marks i.r").count() == 1)
            await tap('[data-pe="delp"]', 400)
            await pg.locator("[data-ppldel]").click(); await pg.wait_for_timeout(500)
            st = await mg()
            check("people: deleting a person removes them and their cards", await pg.locator('#pageBody [data-pe="open"]').count() == 1 and [p["n"] for p in st["people"]["list"]] == ["יוסי"] and not any(k.startswith("pp:" + N0["id"]) for k in st["srs"]))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(250)
            await pg.locator('[data-a="lesson"][data-v="m9"]').click(); await pg.wait_for_timeout(500)
            gp = pg.locator('[data-go="people"]')
            check("people: the lesson 'לזכור אנשים בחיים' opens with a button to the tool", await gp.count() == 1)
            if await gp.count():
                await gp.first.click(); await pg.wait_for_timeout(600)
                check("people: the lesson button opens the tool", (await pg.locator("#pageTtl").inner_text()) == "לזכור אנשים" and await pg.locator('#pageBody [data-pe="new"]').count() == 1)

            # measurement: digit span and the location sequence are measures now, not daily drills
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(250)
            vt = await pg.locator("#view").inner_text()
            meas = pg.locator('#view [data-meas] [data-a="prac"]')
            vs = [await meas.nth(i).get_attribute("data-v") for i in range(await meas.count())]
            check("memory tab: digit span and the location sequence sit under 'מדידה', with an honest note", vs == ["digits", "grid"] and "מדידה" in vt and "הם לא אימון" in vt and "זיכרון עבודה" not in vt, str(vs))
            check("memory tab: chunking stays, with the techniques", await pg.locator('#view [data-a="prac"][data-v="chunk"]').count() == 1)
            check("memory tab: before any measurement, a gentle offer to measure once a month", "פעם בחודש" in await pg.locator("#view [data-meas-note]").inner_text() or "בחודש מספיקה" in await pg.locator("#view [data-meas-note]").inner_text())
            await meas.first.click(); await pg.wait_for_timeout(600)
            check("digit span: the intro says it is a measure, not training", "זו מדידה" in await pg.locator("#playBody").inner_text())
            await pg.locator('#playBody [data-m="f"]').click(); await pg.wait_for_timeout(300)
            check("practice run completes: digit span as a measure", await drive(pg))
            st = await mg()
            check("digit span: the result and its time are saved as before", len(st["mem"].get("dsf", {}).get("h", [])) == 1 and st["mem"]["dsf"]["h"][0].get("t"))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="mem"]'); await pg.wait_for_timeout(250)
            check("memory tab: after measuring, it says when, and that once a month is enough", "מדדתם היום" in await pg.locator("#view [data-meas-note]").inner_text())

            # stop or not: traps and look-alikes mixed, the kind told only after answering
            await prac("think", "trap")
            check("stop or not: the drill opens under its new name", (await pg.locator("#playTtl").inner_text()) == "לעצור או לא?")
            n0 = len((await mg())["log"]); kinds = []; kick_ok = True; hidden_ok = True
            for _ in range(6):
                if await pg.locator("#playBody .sum-hero").count(): break
                kick_ok = kick_ok and (await pg.locator("#playBody .kicker").first.inner_text()).strip() == "לעצור או לא?"
                hidden_ok = hidden_ok and await pg.locator("#playBody .trapkind").count() == 0
                await pg.locator("#playBody [data-oi]").first.click(); await pg.wait_for_timeout(150)
                await pg.locator("#playBody [data-ci]").nth(2).click(); await pg.wait_for_timeout(250)
                k = pg.locator("#playBody .trapkind")
                kinds.append(await k.get_attribute("data-kind") if await k.count() else None)
                await pg.locator("#playBody [data-next]").first.click(); await pg.wait_for_timeout(300)
            check("stop or not: every question carries the same label, so the label gives nothing away", kick_ok)
            check("stop or not: whether it was a trap shows only after answering", hidden_ok and all(x in ("fast", "trap") for x in kinds), str(kinds))
            check("stop or not: both kinds come up in a set of six", "fast" in kinds and "trap" in kinds, str(kinds))
            L = [e for e in (await mg())["log"][n0:] if e.get("tt") == "trap"]
            check("stop or not: each answer records its kind, whether the quick option was chosen, confidence and time", len(L) == 6 and all(e.get("tr") in (0, 1) and e.get("fq") in (0, 1) and e.get("p") and e.get("ms", 0) > 0 for e in L) and [("fast" if e["tr"] == 0 else "trap") for e in L] == kinds, str(L)[:200])
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
            await pg.locator('#view details.grp[data-grp="think"] summary').click(); await pg.wait_for_timeout(200)
            tc = pg.locator("#view [data-trapcard]")
            tct = await tc.inner_text() if await tc.count() else ""
            check("progress: the thinking group shows accuracy on traps and look-alikes, and confidence in quick answers", await tc.count() == 1 and all(x in tct for x in ("דיוק במלכודות", "דיוק כשהתשובה המהירה נכונה", "ביטחון ממוצע כשבחרתם בתשובה המהירה והיא הייתה שגויה")))

            # biases on you: your own decision first, then what happened, the name, and the remedy
            async def bme_answer():
                b = pg.locator("#playBody")
                if await b.locator("[data-ab]").count():
                    await b.locator('[data-ab="1"]').click(); await pg.wait_for_timeout(150)
                    await b.locator("[data-num]").fill("50"); await b.locator("[data-ok]").click()
                elif await b.locator("[data-num]").count():
                    await b.locator("[data-num]").fill("3"); await b.locator("[data-ok]").click()
                elif await b.locator("button[data-r]").count():
                    n = await b.locator("button[data-r]").count(); await b.locator("button[data-r]").nth(n - 2).click()
                elif await b.locator("[data-oi]").count():
                    await b.locator("[data-oi]").nth(1).click()
                await pg.wait_for_timeout(300)
            await prac("think", "bias")
            check("biases on you: opens under its name, and the decision itself is labelled neutrally", (await pg.locator("#playTtl").inner_text()) == "הטיות עליכם" and (await pg.locator("#playBody .kicker").first.inner_text()).strip() == "החלטה שלכם" and "הטי" not in await pg.locator("#playBody .qtext").first.inner_text())
            flow = []
            for _ in range(4):
                if await pg.locator("#playBody .sum-hero").count(): break
                tip_before = await pg.locator("#playBody .ls-tip").count()
                await bme_answer()
                eff = await pg.locator("#playBody .bme-eff").count() == 1
                asked = await pg.locator("#playBody [data-ni]").count() > 0
                if asked:
                    tip_wait = await pg.locator("#playBody .ls-tip").count() == 0
                    await pg.locator("#playBody [data-ni]").first.click(); await pg.wait_for_timeout(250)
                else: tip_wait = True
                named = await pg.locator("#playBody .bme-name").count() == 1
                tip = await pg.locator("#playBody .ls-tip").count() == 1
                flow.append(tip_before == 0 and eff and tip_wait and named and tip)
                await pg.locator("#playBody [data-next]").click(); await pg.wait_for_timeout(350)
            check("biases on you: after each decision, what happened, then the name (asked about someone else first), then the remedy", len(flow) == 4 and all(flow), str(flow))
            check("practice run completes: biases on you", await pg.locator("#playBody .sum-hero").count() == 1 and "החלטות ב״הטיות עליכם״" in await pg.locator("#playBody").inner_text())
            st = await mg(); BR = st.get("bme", {}).get("res", [])
            check("biases on you: four decisions saved, of four different kinds", len(BR) == 4 and len(set(r["k"] for r in BR)) == 4, str([r["k"] for r in BR]))
            # a pair: the first half three days ago, so now the other wording comes first, with the two answers side by side
            await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('mg1')); const t = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
                s.bme.open = { 'frame:surgery': { v: 'a', d: t - 3, r: 6 } }; localStorage.setItem('mg1', JSON.stringify(s)); }""")
            await prac("think", "bias")
            q1 = await pg.locator("#playBody .qtext").first.inner_text()
            check("biases on you: a pair due comes first, in the other version", "10 מתים" in q1, q1[:60])
            await pg.locator('#playBody [data-r="2"]').click(); await pg.wait_for_timeout(300)
            ef = await pg.locator("#playBody .bme-eff").inner_text()
            check("biases on you: completing a pair shows both answers and how much the wording moved the decision", "לפני 3 ימים" in ef and "6 מתוך 6" in ef and "2 מתוך 6" in ef and "4" in ef, ef[:160])
            st = await mg(); last = st["bme"]["res"][-1]
            check("biases on you: the pair's effect is saved, and the pair is closed", last.get("k") == "frame" and last.get("e") == 4 and "frame:surgery" not in st["bme"]["open"] and "surgery" in st["bme"]["seen"].get("frame", []), str(last))
            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="think"]'); await pg.wait_for_timeout(250)
            check("think tab: the drill row counts decisions", "החלטות" in await pg.locator('#view [data-a="prac"][data-v="bias"]').inner_text())
            await pg.click('[data-tab="prog"]'); await pg.wait_for_timeout(400)
            await pg.locator('#view details.grp[data-grp="think"] summary').click(); await pg.wait_for_timeout(200)
            bc = pg.locator("#view [data-bmecard]")
            bct = await bc.inner_text() if await bc.count() else ""
            check("progress: 'הטיות עליכם' shows each bias with decisions and the measured effect", all(x in bct for x in ("עיגון", "עלות שקועה", "מסגור", "הטיית אישוש", "כשל התכנון", "מבט מבפנים")) and await bc.locator(".bmelist > div").count() == 6, bct[:120])

            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            check("today: the plan no longer lists perception", "תפיסה" not in await pg.locator(".plate .parts").first.inner_text())
            await pg.evaluate("""() => { const s = JSON.parse(localStorage.getItem('mg1')); s.pending = { pairs: [['פיל', 'גיטרה'], ['שעון', 'מטרייה'], ['תפוח', 'רכבת'], ['כובע', 'דג'], ['ספר', 'ענן'], ['מפתח', 'ירח']], t: Date.now() - 7 * 3600000 }; localStorage.setItem('mg1', JSON.stringify(s)); }""")
            await pg.reload(); await pg.wait_for_timeout(700)
            go = pg.locator('[data-a="daily"]')
            if await go.count():
                n0 = len((await mg())["log"])
                await go.first.click(); await pg.wait_for_timeout(600)
                await pg.locator("#playBody [data-next]").first.click(); await pg.wait_for_timeout(400)
                check("yesterday's pairs: recalled openly, with the answer shown only after trying", await pg.locator("#playBody [data-show]").count() == 1 and await pg.locator("#playBody [data-oi]").count() == 0 and "גיטרה" not in await pg.locator("#playBody").inner_text())
                check("daily training completes", await drive(pg))
                D0 = (await mg())["log"][n0:]
                PR0 = ((await mg())["mem"].get("pairs") or [{}])[-1]
                check("yesterday's pairs: the open recall result is saved and marked", PR0.get("r") == 1 and PR0.get("n") == 6, str(PR0))
                check("daily training: no perception or time-sense question", D0 and not [e for e in D0 if e.get("s") in ("per", "time")], str([e.get("s") for e in D0]))
                # once or twice a week, the daily summary offers one prediction from life, in place of the bridge
                lp = pg.locator("#playBody [data-lp]")
                check("daily summary: one prediction from life, in place of the bridge, short and optional", await lp.count() == 1 and await pg.locator("#playBody .insight.bridge").count() == 1 and await pg.locator("#playBody [data-lpskip]").count() == 1)
                if await lp.count():
                    sv = pg.locator("#playBody [data-lpsave]")
                    d0 = await sv.is_disabled()
                    idea = pg.locator("#playBody [data-lpi]").first; itxt = await idea.get_attribute("data-lpi"); idm = await idea.get_attribute("data-dm")
                    await idea.click(); await pg.locator('#playBody [data-lpp="70"]').click(); await pg.wait_for_timeout(150)
                    await sv.click(); await pg.wait_for_timeout(300)
                    S1 = await mg(); P1 = (S1.get("preds") or [{}])[-1]; today = await pg.evaluate("Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000)")
                    check("daily summary: the prediction goes into the journal, due in a week, with its domain", d0 and P1.get("txt") == itxt and P1.get("p") == .7 and P1.get("due") == today + 7 and P1.get("dm") == idm and P1.get("res") is None and S1.get("lifep", {}).get("last") == today and S1["lifep"].get("made") == 1, str(P1))
                    await pg.locator("#playBody [data-lpj]").click(); await pg.wait_for_timeout(700)
                    check("daily summary: from the saved prediction to the journal, where it waits", (await pg.locator("#pageTtl").inner_text()) == "התחזיות שלי" and await pg.locator("#pageBody .pred", has_text=itxt).count() == 1)

            # offline: the service worker serves the app with no network
            await pg.goto(URL)
            ready = False
            for _ in range(40):
                ready = await pg.evaluate("""async () => {
                    if (!navigator.serviceWorker || !navigator.serviceWorker.controller) return false;
                    for (const k of await caches.keys()) { const c = await caches.open(k); if (await c.match('./index.html') || await c.match('index.html')) return true; }
                    return false; }""")
                if ready: break
                await pg.wait_for_timeout(500)
                if _ == 10: await pg.reload()
            check("service worker is active and has the app cached", ready)
            await ctx.set_offline(True)
            try:
                await pg.reload(); await pg.wait_for_timeout(1200)
                check("works offline", await pg.locator('[data-tab="cal"]').count() > 0)
            except Exception as e:
                check("works offline", False, str(e)[:120])
            finally:
                await ctx.set_offline(False)
            check("no page errors", not errs, "; ".join(errs[:3]))
            await storage_checks(b, URL)
            await bench_checks(b, URL)
            await prog_checks(b, URL)
            await life_checks(b, URL)
            await stage_e_checks(b, URL)
            await stage_f_checks(b, URL)
            await stage_g_checks(b, URL)
            await a11y_checks(b, URL)
            await b.close()
    finally:
        srv.terminate()
    print(("FAILED" if FAILS else "OK") + f": {len(PASSES)} passed, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
