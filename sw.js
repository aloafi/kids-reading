// Offline support: own files network-first (updates arrive), cache fallback; fonts cache-first. Admin and database always online.
const CACHE = 'kids-read-v3';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (key, r) => { if (r.ok || r.type === 'opaque') { const cp = r.clone(); caches.open(CACHE).then(c => c.put(key, cp)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co') || url.pathname.startsWith('/admin') || url.pathname.startsWith('/api/token') || url.searchParams.has('probe')) return;
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then(r => keep('/', r)).catch(() => caches.match('/'))); return; }
  if (url.origin === self.location.origin) { e.respondWith(fetch(req).then(r => keep(req, r)).catch(() => caches.match(req))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(req, r))));
});
