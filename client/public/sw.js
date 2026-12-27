// Service worker: keeps the app itself (HTML, JS, CSS, fonts) available offline. Match data is cached by the app, not here.
const CACHE = 'krikbuzz-shell-v1';

self.addEventListener('install', (e) => { e.waitUntil(caches.open(CACHE).then((c) => c.add('/index.html')).then(() => self.skipWaiting())); });
self.addEventListener('activate', (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

self.addEventListener('fetch', (e) => {
  const req = e.request; const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || url.pathname.startsWith('/api') || url.pathname === '/ws') return;
  if (req.mode === 'navigate') {
    // Page loads: try the network (fresh deploys), fall back to the cached app shell.
    e.respondWith(fetch(req).then((r) => { const copy = r.clone(); caches.open(CACHE).then((c) => c.put('/index.html', copy)); return r; }).catch(() => caches.match('/index.html')));
    return;
  }
  // Built assets have hashed names, so a cached copy is always correct.
  e.respondWith(caches.match(req).then((hit) => hit || fetch(req).then((r) => {
    if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(req, copy)); }
    return r;
  })));
});

// Web push: the server sends a small JSON message when a wicket falls.
self.addEventListener('push', (e) => {
  let d = {}; try { d = e.data.json(); } catch { /* ignore */ }
  e.waitUntil(self.registration.showNotification(d.title || 'Krikbuzz Live', { body: d.body || '', tag: d.tag, data: { url: d.url || '/' } }));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = e.notification.data?.url || '/';
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((cs) => {
    const open = cs.find((c) => new URL(c.url).pathname === url);
    return open ? open.focus() : self.clients.openWindow(url);
  }));
});
