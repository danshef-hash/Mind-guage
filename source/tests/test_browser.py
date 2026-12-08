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
            await b.close()
    finally:
        srv.terminate()
    print(("FAILED" if FAILS else "OK") + f": {len(PASSES)} passed, {len(FAILS)} failed")
    sys.exit(1 if FAILS else 0)

asyncio.run(main())
