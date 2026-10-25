// 墨 SUMI service worker: the app keeps working offline once it has been opened.
//  - pages: network first, falling back to the cached app shell
//  - hashed assets and stroke files: cache first (they never change)
//  - data files: stale-while-revalidate
// The build (vite.config.ts) fills in the version and the list of JS/CSS files to precache.
const VERSION = "sumi-v__VERSION__";
const PRECACHE = __PRECACHE__;
const SHELL = `${VERSION}-shell`;
const STATIC = "sumi-static";
const STROKES = "sumi-strokes";

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([
      caches.open(SHELL).then((c) => c.addAll(["/", "/data/kanji.json", "/data/vocab.json", "/favicon.svg", "/manifest.webmanifest"])),
      caches.open(STATIC).then((c) => c.addAll(PRECACHE)),
    ]).then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k.startsWith("sumi-v") && !k.startsWith(VERSION)).map((k) => caches.delete(k)));
      // Drop scripts and styles from older builds; fonts and icons stay.
      const statics = await caches.open(STATIC);
      const keep = new Set(PRECACHE);
      for (const req of await statics.keys()) {
        const path = new URL(req.url).pathname;
        if (/\.(js|css)$/.test(path) && !keep.has(path)) await statics.delete(req);
      }
      await self.clients.claim();
    })(),
  );
});

// ignoreVary: module scripts are requested with an Origin header, the precache without one.
const MATCH = { ignoreVary: true };

async function cacheFirst(request, name) {
  const hit = await caches.match(request, MATCH);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) (await caches.open(name)).put(request, response.clone());
  return response;
}

async function staleWhileRevalidate(request) {
  const cache = await caches.open(SHELL);
  const hit = await cache.match(request, MATCH);
  const fresh = fetch(request)
    .then((response) => {
      if (response.ok) cache.put(request, response.clone());
      return response;
    })
    .catch(() => hit);
  return hit ?? fresh;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(SHELL).then((c) => c.put("/", copy));
          return response;
        })
        .catch(() => caches.match("/", MATCH)),
    );
    return;
  }
  if (url.pathname.startsWith("/strokes/")) return event.respondWith(cacheFirst(request, STROKES));
  if (url.pathname.startsWith("/assets/") || url.pathname.startsWith("/icons/")) return event.respondWith(cacheFirst(request, STATIC));
  if (url.pathname.startsWith("/data/")) return event.respondWith(staleWhileRevalidate(request));
});
