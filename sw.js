/* Keeps the app openable without reception.
   Network first (so updates arrive as soon as there is a connection), cached copy when offline.
   Live data (Firestore) and the version check never go through the cache.

   Each file of the site is kept once, under its address without the "?v=…" stamp, so the copy
   used offline is always the newest one that was downloaded. (Keeping one copy per version let
   an old app.js be served with a new index.html, which showed an old, half-working screen.) */
const CACHE = "trip-split-v7";
const CORE = ["./", "app.js", "i18n.js", "fx.js", "motion.js", "magnet.js", "cinema.js", "world.js", "theme.js", "config.js", "deep/deep.css", "deep/icons.js", "deep/deep.js", "manifest.json", "icon-192.png", "apple-touch-icon.png",
  "deep/a_far.webp", "deep/a_far2.webp", "deep/a_front.webp", "deep/a_front2.webp", "deep/a_mid.webp", "deep/a_mid2.webp", "deep/a_near.webp", "deep/a_near2.webp", "deep/a_paper.webp", "deep/a_sky.webp", "deep/a_sky2.webp", "deep/b_o0.webp", "deep/b_o02.webp", "deep/b_o1.webp", "deep/b_o12.webp", "deep/b_o2.webp", "deep/b_o22.webp", "deep/b_o3.webp", "deep/b_o32.webp", "deep/b_o4.webp", "deep/b_o42.webp", "deep/b_p0.webp", "deep/b_p02.webp", "deep/b_p1.webp", "deep/b_p12.webp", "deep/b_st0.webp", "deep/b_st1.webp", "deep/b_sun.webp", "deep/b_sun2.webp", "deep/rubik-hebrew.woff2", "deep/rubik-latin.woff2",
  "vendor/firebase-app-compat-10.12.2.js", "vendor/firebase-firestore-compat-10.12.2.js"];

const keyOf = req => {
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return req;
  /* every page of the app is the same index.html */
  if (req.mode === "navigate" || url.pathname.endsWith("/") || url.pathname.endsWith("/index.html")) return new URL("./", self.location).href;
  return url.origin + url.pathname;
};

self.addEventListener("install", e => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(CORE.map(p =>
    fetch(new Request(p, { cache: "reload" })).then(r => r.ok ? c.put(new URL(p, self.location).href, r) : null).catch(() => null)
  ))));
});
self.addEventListener("activate", e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
  await self.clients.claim();
})()));

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.pathname.endsWith("/version.json") || url.pathname.endsWith("/sw.js")) return;
  if (/firestore\.googleapis\.com|googleapis\.com\/google\.firestore|ntfy\.sh/.test(url.href)) return;

  const key = keyOf(req);
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res && (res.ok || res.type === "opaque")) {
          const copy = res.clone();
          caches.open(CACHE).then(c => c.put(key, copy)).catch(() => {});
        }
        return res;
      })
      .catch(async () => (await caches.match(key)) || Response.error())
  );
});
