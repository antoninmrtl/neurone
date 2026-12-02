// Cache de l'app pour qu'elle s'ouvre même hors ligne. Réseau d'abord (mises à jour), cache en secours.
const CACHE = "neurone-v14";
const CDN = ["unpkg.com", "cdn.jsdelivr.net", "rsms.me"];
const SHELL = ["./", "index.html", "manifest.webmanifest",
  "assets/icons/apple-touch-icon.png", "assets/icons/icon-192.png", "assets/icons/icon-512.png", "src/core/course.js", "src/core/gemini.js", "src/core/memory.js", "src/core/sound.js", "src/core/speech.js", "src/core/store.js", "src/core/ui.js", "src/core/util.js", "src/data/english-a2-aux.js", "src/data/english-a2-verbs.js", "src/data/english-a2.js", "src/data/english-b1.js", "src/data/english-b2.js", "src/data/english.js", "src/lesson/exercises.js", "src/lesson/plan.js", "src/lesson/player.js", "src/main.js", "src/tabs/path.js", "src/tabs/settings.js", "src/tabs/talk.js", "src/tabs/today.js", "src/tabs/voices.js", "src/tabs/words.js", "styles/base.css", "styles/lesson.css", "styles/tabs.css"];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL.map((u) => new Request(u, { cache: "reload" })))));
  self.skipWaiting();
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET") return;
  if (CDN.includes(url.hostname)) {
    e.respondWith(caches.match(e.request).then((hit) => hit || fetch(e.request).then((res) => { if (res.ok || res.type === "opaque") { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })));
    return;
  }
  if (url.origin !== location.origin) return; // l'API Gemini passe directement
  e.respondWith(
    // "no-cache" : toujours revérifier (GitHub Pages garde 10 min de cache HTTP)
    fetch(new Request(e.request.url, { cache: "no-cache", credentials: "same-origin" }))
      .then((res) => { if (res.ok) { const copy = res.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return res; })
      .catch(() => caches.match(e.request, { ignoreSearch: true }))
  );
});
