// PQC Watch : service worker. Rend le site installable et consultable sans réseau.
// Réseau d'abord (les articles restent toujours à jour), cache en secours quand il n'y a pas de connexion.
const CACHE = "pqc-watch-v1";
const SHELL = [
  "./", "index.html", "style.css", "app.js", "anim.js", "theme.js", "manifest.webmanifest",
  "assets/brand/icone.png", "assets/brand/icone-blanc.png", "assets/brand/logo-horizontal.png",
  "assets/brand/logo-horizontal-blanc.png", "assets/brand/motif-cell.png", "assets/pwa/icon-192.png",
  "data/articles.json",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => Promise.allSettled(SHELL.map((url) => cache.add(url)))) // un fichier absent n'empêche pas l'installation
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== self.location.origin) return; // polices, images externes : le navigateur s'en charge
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((cache) => cache.put(req, copy)); }
        return res;
      })
      .catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || (req.mode === "navigate" ? caches.match("index.html") : Response.error()))
      )
  );
});
