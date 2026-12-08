/* Mind Gauge. Copyright (c) 2026 Dandan (danshef-hash). All rights reserved. */
const VERSION = "mg-2026-12-08i";
const FILES = ["./", "./index.html", "./app.webmanifest", "./icon-192.png", "./icon-512.png", "./icon-maskable.png"];
self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(FILES.map(u => new Request(u, { cache: "reload" })))).then(() => self.skipWaiting()));
});
self.addEventListener("activate", e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  const isPage = req.mode === "navigate";
  const isManifest = /\.webmanifest$/.test(new URL(req.url).pathname);
  e.respondWith(caches.open(VERSION).then(async c => {
    const key = isPage ? "./index.html" : req;
    const net = fetch(req.url, { cache: "no-cache" }).then(r => { if (r && r.ok) c.put(key, r.clone()); return r; }).catch(() => null);
    if (isManifest) return (await net) || (await c.match(key, { ignoreSearch: true })) || Response.error();
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) { e.waitUntil(net); return hit; }
    return (await net) || (await c.match("./index.html")) || Response.error();
  }));
});
