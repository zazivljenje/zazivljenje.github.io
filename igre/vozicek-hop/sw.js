// Offline shell for this game only. Nothing here caches the portal or user data.
const family = "zz-vozicek-hop-";
const name = family + "5";
const base = self.registration.scope;
const shell = new URL("./", base).href;
const files = ["./", "game.mjs", "engine.mjs", "draw.mjs", "game.css",
  "../../images/games/stroller-run.svg"].map(p => new URL(p, base).href);

self.addEventListener("install", event => {
  event.waitUntil(caches.open(name).then(cache =>
    cache.addAll(files.map(url => new Request(url, {cache: "reload"})))
  ).then(() => self.skipWaiting()));
});
self.addEventListener("activate", event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(
    keys.filter(k => k.startsWith(family) && k !== name).map(k => caches.delete(k))
  )).then(() => self.clients.claim()));
});
self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  const key = url.href === new URL("index.html", base).href ? shell : url.href;
  if (!files.includes(key)) return;
  event.respondWith(caches.open(name).then(async cache => (await cache.match(key)) || fetch(event.request)));
});
