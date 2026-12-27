// Keeps a copy of the game on the device. Online you always get the newest version; offline you get the last one.
const STORE = 'gorilla-party';
const FILES = ['./', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(STORE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url); if (e.request.method !== 'GET' || u.origin !== location.origin || /\.(apk|html)$/.test(u.pathname)) return; // online play talks to other addresses and is never stored
  const page = e.request.mode === 'navigate', key = page ? './' : e.request;
  e.respondWith((async () => {
    const store = await caches.open(STORE), saved = await store.match(key);
    const fresh = fetch(e.request).then(async r => { if (r.ok) await store.put(key, r.clone()); return r; });
    if (!saved) return fresh;
    e.waitUntil(fresh.catch(() => {}));
    const slow = new Promise(ok => setTimeout(ok, 6000, saved)); return Promise.race([fresh.catch(() => saved), slow]); // a poor connection should not keep you waiting
  })());
});
