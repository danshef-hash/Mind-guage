#!/usr/bin/env python3
"""Build Mind Gauge (מכויל) into dist/: one self-contained index.html plus PWA files."""
import base64, json, os, re, shutil, asyncio, sys

ROOT = os.path.dirname(os.path.abspath(__file__))
SRC = os.path.join(ROOT, "src")
DIST = os.path.join(ROOT, "dist")
VERSION = "mg-2026-12-10g"
JS_ORDER = ["dataguard.js", "data_cal.js", "data_think.js", "data_mem.js", "data_more.js", "data_mem2.js", "data_bank2.js", "data_bank3.js", "data_bank4.js", "data_bank5.js", "data_think2.js", "data_think3.js", "data_think4.js", "data_bias.js", "data_read.js", "data_fermi2.js", "data_past.js", "data_diff.js", "data_src.js", "data_fixes.js", "data_acc.js", "data_ixbase.js", "lessons_a.js", "lessons_b.js", "lessons_c.js",
            "ids.js", "core.js", "store.js", "learn.js", "gen.js", "game.js", "figs.js", "steps.js", "mem.js", "extra.js", "choice.js", "challenge.js", "people.js", "lists.js", "nums.js", "biasme.js", "bench.js", "life.js", "whatsnew.js", "views.js", "main.js"]

HEB_RANGE = "U+0307-0308, U+0590-05FF, U+200C-2010, U+20AA, U+25CC, U+FB1D-FB4F"
LAT_RANGE = ("U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+0304, U+0308, "
             "U+0329, U+2000-206F, U+20AC, U+2122, U+2190-2193, U+2212, U+2215, U+FEFF, U+FFFD")


def read(name):
    with open(os.path.join(SRC, name), encoding="utf8") as f:
        return f.read()


def font_face(file, rng):
    with open(os.path.join(SRC, "fonts", file), "rb") as f:
        b64 = base64.b64encode(f.read()).decode()
    return ("@font-face{font-family:'Rubik';font-style:normal;font-display:swap;font-weight:300 900;"
            f"src:url(data:font/woff2;base64,{b64}) format('woff2');unicode-range:{rng}}}")


NAV = [("today", "היום"), ("cal", "כיול"), ("mem", "זיכרון"), ("think", "חשיבה"), ("prog", "התקדמות")]


def duplicate_names():
    """All the JavaScript runs in one function scope, so a second top-level function or var with the same name, or a second
    STEPS.x / VIEWS.x, silently replaces the first. Returns every such name with the files that declare it."""
    seen, dups = {}, {}
    pat = re.compile(r"^(?:function\s+(\w+)\s*\(|var\s+(\w+)\b|((?:STEPS|VIEWS)\.\w+)\s*=\s*function\b)")
    for name in JS_ORDER:
        for no, line in enumerate(read(name).split("\n"), 1):
            m = pat.match(line)
            if not m:
                continue
            key = m.group(1) or m.group(2) or m.group(3)
            where = f"{name}:{no}"
            if key in seen:
                dups.setdefault(key, [seen[key]]).append(where)
            else:
                seen[key] = where
    return dups


def build_html():
    dups = duplicate_names()
    if dups:
        raise SystemExit("Duplicate top-level names (the later one silently replaces the earlier):\n" +
                         "\n".join(f"  {k}: {', '.join(v)}" for k, v in sorted(dups.items())))
    css = font_face("rubik-hebrew-wght-normal.woff2", HEB_RANGE) + font_face("rubik-latin-wght-normal.woff2", LAT_RANGE) + read("style.css")
    js = "\n".join(read(n) for n in JS_ORDER)
    js = "/*! Mind Gauge. Copyright (c) 2026 Daniel Shefer. All rights reserved. See LICENSE. */\n" + '(function(){"use strict";\n' + js + "\n})();"
    icon_js = re.search(r"var IC = \{(.*?)\n\};", read("core.js"), re.S).group(1)
    icons = dict(re.findall(r"(\w+): '(.*?)'", icon_js))

    def ic(n):
        return ('<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" '
                f'stroke-linejoin="round" aria-hidden="true">{icons[n]}</svg>')

    nav = "".join(f'<button type="button" data-tab="{k}">{ic(k)}<span>{t}</span></button>' for k, t in NAV)
    return f"""<!DOCTYPE html>
<!-- Mind Gauge. Copyright (c) 2026 Daniel Shefer. All rights reserved. No part may be copied, modified or distributed without prior written permission. See LICENSE. -->
<html lang="he" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="copyright" content="© 2026 Daniel Shefer. All rights reserved.">
<meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<title>Mind Gauge</title>
<meta name="description" content="אימון יומי לכיול ביטחון, זיכרון לטווח קצר וארוך, וחשיבה הסתברותית. עובד גם בלי אינטרנט.">
<meta name="theme-color" content="#0a1830">
<meta name="color-scheme" content="dark light">
<script>try{{var t=localStorage.getItem("mg-theme")||"dark";if(t==="auto")t=matchMedia("(prefers-color-scheme: light)").matches?"light":"dark";document.documentElement.setAttribute("data-theme",t);if(t==="light")document.querySelector('meta[name="theme-color"]').setAttribute("content","#edf1f7")}}catch(e){{}}</script>
<meta name="mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="apple-mobile-web-app-status-bar-style" content="black-translucent">
<meta name="apple-mobile-web-app-title" content="Mind Gauge">
<link rel="manifest" href="app.webmanifest">
<link rel="icon" type="image/png" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<style>{css}</style>
</head>
<body>
<div id="app"><main id="view" aria-live="polite"></main></div>
<nav class="nav" aria-label="ניווט ראשי"><div class="in">{nav}</div></nav>
<section class="layer" id="play" role="dialog" aria-modal="true" aria-labelledby="playTtl">
  <div class="lhead"><button class="icon-btn" type="button" data-close aria-label="יציאה מהאימון">{ic("close")}</button><div class="ttl" id="playTtl"></div><div class="cnt num" id="playCnt"></div></div>
  <div class="pbar"><i id="playBar"></i></div>
  <div class="lbody" id="playBody"></div>
</section>
<section class="layer reader" id="reader" role="dialog" aria-modal="true" aria-labelledby="readTtl">
  <div class="lhead"><button class="icon-btn" type="button" data-close aria-label="חזרה">{ic("back")}</button><div class="ttl" id="readTtl"></div></div>
  <div class="pbar"><i id="readBar"></i></div>
  <div class="lbody" id="readBody"></div>
</section>
<section class="layer" id="page" role="dialog" aria-modal="true" aria-labelledby="pageTtl">
  <div class="lhead"><button class="icon-btn" type="button" data-close aria-label="חזרה">{ic("back")}</button><div class="ttl" id="pageTtl"></div></div>
  <div class="lbody" id="pageBody"></div>
</section>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<div class="scrim" id="scrim"><div class="sheet" id="sheet" role="dialog" aria-modal="true"></div></div>
<noscript><p style="padding:24px">האפליקציה צריכה JavaScript כדי לעבוד.</p></noscript>
<script>{js}</script>
</body>
</html>
"""


SW = """/* Mind Gauge. Copyright (c) 2026 Daniel Shefer. All rights reserved. */
const VERSION = "%s";
const FILES = ["./", "./index.html", "./app.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === "navigate";
  const isManifest = /\\.webmanifest$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(VERSION).then(async c => {
    const key = isPage ? "./index.html" : req;
    const net = fetch(req.url, { cache: "no-cache" }).then(r => { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (isManifest) return (await net) || (await c.match(key, { ignoreSearch: true })) || Response.error();
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match("./index.html")) || Response.error();
  }));
});
""" % VERSION

MANIFEST = {
    "name": "Mind Gauge",
    "short_name": "Mind Gauge",
    "description": "אימון יומי לכיול ביטחון, זיכרון וחשיבה הסתברותית",
    "lang": "he", "dir": "rtl",
    "start_url": "./", "scope": "./", "id": "./",
    "display": "standalone", "orientation": "portrait",
    "background_color": "#0a1830", "theme_color": "#0a1830",
    "categories": ["education", "productivity"],
    "icons": [
        {"src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any"},
        {"src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any"},
        {"src": "icon-maskable.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"},
    ],
}


def icon_svg(size, maskable):
    s = 0.62 if maskable else 0.8
    rx = 0 if maskable else 112
    g = f'translate({256 - 256 * s} {268 - 256 * s}) scale({s})'
    return f"""<svg xmlns="http://www.w3.org/2000/svg" width="{size}" height="{size}" viewBox="0 0 512 512">
<defs><linearGradient id="bg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#18396a"/><stop offset="1" stop-color="#0a1830"/></linearGradient>
<linearGradient id="nd" x1="0" y1="1" x2="1" y2="0"><stop offset="0" stop-color="#b98633"/><stop offset="1" stop-color="#f6d796"/></linearGradient>
<radialGradient id="hb" cx=".4" cy=".35"><stop offset="0" stop-color="#fbe2a8"/><stop offset=".55" stop-color="#e7b75f"/><stop offset="1" stop-color="#9c6d22"/></radialGradient></defs>
<rect width="512" height="512" rx="{rx}" fill="url(#bg)"/>
<g transform="{g}">
<path d="M76 330a180 180 0 0 1 360 0" fill="none" stroke="#1f3f70" stroke-width="44" stroke-linecap="round"/>
<path d="M210.4 156a180 180 0 0 1 91.2 0" fill="none" stroke="#4fd1c5" stroke-width="44"/>
<g stroke="#7d97bd" stroke-width="10" stroke-linecap="round"><path d="M118 330h-26M152 222l-18-18M256 176v-26M360 222l18-18M394 330h26"/></g>
<path d="M256 330 L246 312 L322 176 L266 336 Z" fill="url(#nd)"/>
<path d="M256 330 L333 170" stroke="url(#nd)" stroke-width="22" stroke-linecap="round"/>
<circle cx="256" cy="330" r="34" fill="url(#hb)" stroke="#0a1830" stroke-width="10"/>
</g></svg>"""


async def render_icons():
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path="/usr/bin/google-chrome", args=["--no-sandbox"])
        pg = await b.new_page(device_scale_factor=1)
        for name, size, mask in [("icon-192.png", 192, False), ("icon-512.png", 512, False), ("icon-maskable.png", 512, True)]:
            await pg.set_viewport_size({"width": size, "height": size})
            await pg.set_content(f'<html><body style="margin:0;background:transparent">{icon_svg(size, mask)}</body></html>')
            await pg.screenshot(path=os.path.join(DIST, name), omit_background=True, clip={"x": 0, "y": 0, "width": size, "height": size})
        await b.close()


def main():
    os.makedirs(DIST, exist_ok=True)
    html = build_html()
    with open(os.path.join(DIST, "index.html"), "w", encoding="utf8") as f:
        f.write(html)
    with open(os.path.join(DIST, "sw.js"), "w", encoding="utf8") as f:
        f.write(SW)
    for name in ("app.webmanifest", "manifest.webmanifest"):  # the old name stays for pages still cached from earlier versions
        with open(os.path.join(DIST, name), "w", encoding="utf8") as f:
            json.dump(MANIFEST, f, ensure_ascii=False, indent=2)
    open(os.path.join(DIST, ".nojekyll"), "w").close()
    shutil.copy(os.path.join(ROOT, "README.md"), os.path.join(DIST, "README.md"))
    if "--no-icons" not in sys.argv:
        asyncio.run(render_icons())
    print("index.html", round(len(html.encode()) / 1024), "KB")


if __name__ == "__main__":
    main()
