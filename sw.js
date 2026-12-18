// שומר את קבצי האפליקציה כדי שתיפתח גם בלי רשת. הנתונים עצמם נשמרים על ידי פיירבייס.
const CACHE = 'wedding-v2';
const SHELL = ['./', 'index.html', 'app.js', 'style.css', 'firebase-config.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(SHELL)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  const ok = e.request.method === 'GET' && (url.origin === location.origin || url.hostname === 'www.gstatic.com');
  if (!ok) return;
  // קודם הרשת (כדי לקבל עדכונים), ואם אין רשת – מהמטמון
  e.respondWith(
    fetch(e.request, url.origin === location.origin ? {cache:'no-cache'} : undefined).then(r => {
      const copy = r.clone();
      caches.open(CACHE).then(c => c.put(e.request, copy));
      return r;
    }).catch(() => caches.match(e.request))
  );
});
