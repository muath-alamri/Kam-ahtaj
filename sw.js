// Network first, so updates show at once; the saved copy is only for when there is no connection.
const CACHE = 'kam-ahtaj-3';
const FILES = ['./', 'index.html', 'style.css', 'icon.svg', 'manifest.webmanifest', 'src/app.js', 'src/core.js', 'src/i18n.js', 'src/poster.js', 'src/scales.js', 'src/scene.js', ...['ar', 'en', 'es', 'fr', 'tr', 'ur', 'zh'].map(l => `src/lang/${l}.js`)];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(x => x.startsWith('kam-ahtaj-') && x !== CACHE).map(x => caches.delete(x)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); } return r; }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || Response.error())));
});
