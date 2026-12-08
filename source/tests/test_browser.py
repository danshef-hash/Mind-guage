#!/usr/bin/env python3
"""Browser checks for Mind Gauge, on the built files.
Usage: python tests/test_browser.py [dist_folder]   (default: dist next to build.py)
Needs: pip install playwright && python -m playwright install chromium
Set CHROME_PATH to use an installed Chrome instead of Playwright's Chromium."""
import asyncio, json, os, random, socket, subprocess, sys, time
from playwright.async_api import async_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DIST = os.path.abspath(sys.argv[1]) if len(sys.argv) > 1 else os.path.join(ROOT, "dist")
FAILS, PASSES = [], []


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
    loc = pg.locator("#playBody " + sel)
    for i in range(await loc.count()):
        el = loc.nth(i)
        if await el.is_visible() and await el.is_enabled():
            return el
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
    check("monthly check: progress shows the result", "בדיקת הכיול החודשית" in await pg.locator("#view").inner_text() and await pg.locator("#view .tbl").count() >= 1)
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
            for v in ("prob", "trap", "bias", "cause", "bayes"):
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

            for tab, v in (("cal", "range"), ("cal", "bin"), ("mem", "story"), ("mem", "names"), ("think", "fermi"), ("mem", "words")):
                await prac(tab, v)
                check(f"practice run completes: {v}", await drive(pg))
            st = json.loads(await pg.evaluate("localStorage.getItem('mg1')"))
            check("word list length is saved", (st["mem"]["words"][-1] or {}).get("n") in (9, 12, 15, 18, 21))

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
            check("progress shows the multiple choice card", await pg.locator(".card h3", has_text="בחירה מרובה עם ביטחון").count() == 1)

            await pg.goto(URL); await pg.wait_for_timeout(500)
            await pg.click('[data-tab="today"]'); await pg.wait_for_timeout(300)
            go = pg.locator('[data-a="daily"]')
            if await go.count():
                await go.first.click(); await pg.wait_for_timeout(600)
                check("daily training completes", await drive(pg))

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
            await b.close()
    finally:
        srv.terminate()
    print(("FAILED" if FAILS else "OK") + f": {len(PASSES)} passed, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
