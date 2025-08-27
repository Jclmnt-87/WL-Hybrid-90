const CACHE_NAME = 'wl-hybrid-20250827032127';
const ASSETS = [
  './',
  './index.html',
  './404.html',
  './assets/style.css',
  './assets/app.js',
  './assets/program.json',
  './assets/manifest.webmanifest',
  './assets/icon-192.png',
  './assets/icon-512.png'
];

self.addEventListener('install', (e) => {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE_NAME).then(cache => cache.addAll(ASSETS)));
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then(keys => Promise.all(keys.map(k => k!==CACHE_NAME && caches.delete(k))))
  );
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  e.respondWith(
    caches.match(req).then(res => res || fetch(req).then(net => {
      try {
        const url = new URL(req.url);
        if(req.method === 'GET' && url.origin === self.location.origin) {
          const copy = net.clone();
          caches.open(CACHE_NAME).then(c => c.put(req, copy));
        }
      } catch(e){}
      return net;
    }).catch(() => caches.match('./index.html')))
  );
});
