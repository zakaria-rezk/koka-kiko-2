const CACHE = 'kk2-v1';
const CORE = [
  '/', '/index.html', '/styles.css', '/app.js', '/games.js', '/manifest.json',
  '/assets/fonts.css', '/assets/fonts/baloo-arabic.woff2', '/assets/fonts/baloo-latin.woff2',
  '/assets/vendor/gsap.min.js', '/assets/vendor/ScrollTrigger.min.js',
  '/assets/favicon.svg', '/assets/icon-192.png',
  '/assets/img/album/real-1.webp', '/assets/img/album/real-2.webp', '/assets/img/album/real-3.webp',
  '/assets/img/album/real-4.webp', '/assets/img/album/real-5.webp', '/assets/img/album/real-6.webp',
  '/assets/img/album/real-7.webp', '/assets/img/album/real-8.webp', '/assets/img/album/real-9.webp',
  '/assets/img/album/cartoon-1.webp',
  '/assets/img/scene-pharaohs.webp', '/assets/img/scene-heroes.webp', '/assets/img/scene-space.webp',
  '/assets/img/scene-fantasy.webp', '/assets/img/scene-underwater.webp', '/assets/img/scene-dream.webp',
  '/assets/img/color-rocket.png', '/assets/img/color-fish.png', '/assets/img/color-star.png'
];
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(CORE)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    fetch(req).then((res) => {
      const copy = res.clone();
      caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
      return res;
    }).catch(() => caches.match(req).then((hit) => hit || caches.match('/index.html')))
  );
});
