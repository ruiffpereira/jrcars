// Service Worker — JRcars PWA
// Estratégia: navegações em network-first (com fallback offline ao shell),
// estáticos same-origin em cache-first. Cross-origin (Unsplash, Google Fonts)
// é deixado ao browser para evitar respostas opacas em cache.

// Subir o número sempre que o design muda: o activate apaga as caches antigas, e os
// telemóveis deixam de ficar presos na página velha.
const CACHE = 'jrcars-v32';
const SHELL = ['/', '/manifest.webmanifest', '/favicon.svg', '/logo-jrcars.svg', '/icons/icon-192.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE)
      .then((cache) => cache.addAll(SHELL))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  if (new URL(req.url).origin !== self.location.origin) return; // deixa cross-origin ao browser

  // Navegações: rede primeiro, fallback ao shell em cache (offline)
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(req, copy));
          return res;
        })
        .catch(() => caches.match(req).then((r) => r || caches.match('/')))
    );
    return;
  }

  // Estáticos: cache primeiro, depois rede (e guarda)
  event.respondWith(
    caches.match(req).then((cached) =>
      cached ||
      fetch(req).then((res) => {
        const copy = res.clone();
        caches.open(CACHE).then((c) => c.put(req, copy));
        return res;
      })
    )
  );
});
