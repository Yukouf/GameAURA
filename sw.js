/* GameAURA hors ligne : le site s'ouvre même sans réseau.
   Pages et scripts : réseau d'abord (toujours la dernière version), copie de secours sinon.
   Images : copie locale d'abord, pour ne pas les retélécharger. L'import (api/) ne passe jamais par ici. */
const CACHE = 'gameaura-v2';
self.addEventListener('install', e => { self.skipWaiting(); e.waitUntil(caches.open(CACHE).then(c => c.addAll(['./', './index.html']))); });
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())
));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.pathname.includes('/api/')) return;
  const image = req.destination === 'image' || /\.(webp|png|jpe?g|svg)$/i.test(url.pathname);
  if (image) {
    e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(res => {
      if (res.ok || res.type === 'opaque') { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
      return res;
    })));
    return;
  }
  if (url.origin !== location.origin) return;
  // « no-cache » : le navigateur redemande toujours au serveur si la page a changé (GitHub Pages la garde 10 min sinon)
  e.respondWith(fetch(req, { cache: 'no-cache' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req).then(hit => hit || caches.match('./index.html'))));
});
