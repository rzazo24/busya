// Service worker mínimo: cachea solo el shell estático (SHELL_FILES) para que la app cargue
// al instante y funcione sin conexión. Nunca toca /api/*: unos tiempos de paso cacheados
// serían tiempos caducados sin aviso.
//
// CACHE_NAME va a juego con "version" de package.json y la del pie de index.html: subirla
// cambia los bytes de este archivo, que es lo único que hace que el navegador detecte una
// versión nueva y salga el aviso "Recargar" (js/pwa.js).
const CACHE_NAME = 'busya-v1.10.5';
const SHELL_FILES = [
  '/',
  '/index.html',
  '/css/style.css',
  '/js/app.js',
  '/js/api.js',
  '/js/favorites.js',
  '/js/ui.js',
  '/js/pwa.js',
  '/js/analytics.js',
  '/manifest.webmanifest',
  '/favicon.svg',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || url.origin !== self.location.origin) return;
  if (!SHELL_FILES.includes(url.pathname)) return;

  // Stale-while-revalidate: sirve la copia cacheada al instante y actualiza la caché en
  // segundo plano (en silencio: el aviso de versión nueva depende de CACHE_NAME).
  event.respondWith(
    caches.open(CACHE_NAME).then((cache) =>
      cache.match(event.request).then((cached) => {
        const network = fetch(event.request.url, { cache: 'reload' })
          .then(async (response) => {
            // Solo respuestas buenas: un 500/404 pasajero no debe quedarse cacheado.
            if (response.ok) await cache.put(event.request, response.clone());
            return response;
          })
          .catch(() => cached);
        event.waitUntil(network);
        return cached || network;
      })
    )
  );
});
