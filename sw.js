// Offline + speed: pages and code network-first (updates arrive at once), Sara's pictures, fonts and voice lines cache-first.
const CACHE = 'kids-read-v4', MEDIA = 'kids-read-media-v1';
const SHELL = ['/', '/manifest.webmanifest', '/icon-192.png', '/icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting())); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE && k !== MEDIA).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
const keep = (name, key, r) => { if (r.ok) { const cp = r.clone(); caches.open(name).then(c => c.put(key, cp)); } return r; };
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.hostname.endsWith('supabase.co') || url.pathname.startsWith('/admin') || url.pathname === '/api/token' || url.pathname === '/api/stt-token' || url.searchParams.has('probe')) return;
  const media = url.origin === self.location.origin && (url.pathname.startsWith('/img/') || url.pathname.startsWith('/fonts/') || url.pathname === '/api/tts');
  if (media) { e.respondWith(caches.open(MEDIA).then(c => c.match(req).then(hit => hit || fetch(req).then(r => keep(MEDIA, req, r))))); return; }
  if (req.mode === 'navigate') { e.respondWith(fetch(req).then(r => keep(CACHE, '/', r)).catch(() => caches.match('/'))); return; }
  if (url.origin === self.location.origin) { e.respondWith(fetch(req).then(r => keep(CACHE, req, r)).catch(() => caches.match(req))); return; }
  e.respondWith(caches.match(req).then(hit => hit || fetch(req).then(r => keep(CACHE, req, r))));
});
