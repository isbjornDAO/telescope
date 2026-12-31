// Keeps the public pages you have opened, for when there is no signal. The network always wins when it answers.
// Forum, profiles, sign-in and every API are left alone: they are personal, or must be live.
const KEEP = "telescope-1";
const PAGES = [/^\/$/, /^\/stories(\/|$)/, /^\/organisations\//];
const FILES = [/^\/_next\/static\//, /^\/sat\//, /^\/bg\//, /^\/earth\//, /^\/logo\.png$/, /^\/logos\//, /^\/emoji\//];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(KEEP).then((c) => c.addAll(["/", "/stories"])).catch(() => {}));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((all) => Promise.all(all.filter((k) => k !== KEEP).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin || e.request.headers.has("range")) return;
  const page = PAGES.some((p) => p.test(url.pathname));
  if (!page && !FILES.some((p) => p.test(url.pathname))) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        if (res.ok && res.type === "basic") {
          const copy = res.clone();
          e.waitUntil(caches.open(KEEP).then((c) => c.put(e.request, copy)));
        }
        return res;
      })
      .catch(async () => (await caches.match(e.request, { ignoreVary: true })) ?? Response.error())
  );
});
