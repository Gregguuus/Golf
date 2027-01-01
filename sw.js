// Service worker : l'app fonctionne même avec un réseau faible sur le parcours.
const CACHE = 'mongolf-v77';
const SHELL = ['./', 'index.html', 'style.css', 'ios.css', 'icons.js', 'optique.js', 'app.js', 'mesure.js', 'tele.js', 'ghost.js', 'coach.js', 'programme.js', 'golfalert.js', 'dub.js', 'programme.pdf.enc', 'vault.js', 'notes.js', 'entrainement.js', 'harada.js', 'backup.js', 'whs.js', 'etalonnages.js', 'trou.js', 'live.js', 'live.css', 'courses/golf-de-montgriffon-r7743283.json', 'metronome.js', 'lib/maplibre-gl.js', 'lib/maplibre-gl.css', 'manifest.webmanifest', 'icon.svg', 'icon-192.png', 'img/swing-2.jpg.enc', 'img/swing-3.jpg.enc', 'img/swing-4.jpg.enc', 'analyses/mon-debut-de-swing.jpg.enc', 'apple-touch-icon.png', 'courses/index.json', 'prix.html', 'prix/prix.css', 'prix/prix.js', 'lab/index.html', 'lab/lab.js', 'lib/three/three.module.js','lib/three/jsm/loaders/GLTFLoader.js','lib/three/jsm/utils/BufferGeometryUtils.js','lab/data.json','lab/xbot.glb'];
self.addEventListener('install', (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL)).then(() => self.skipWaiting())));
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())));
/* Notifications automatiques (Web Push) : chaque message reçu doit afficher une notification (règle d'Apple) */
self.addEventListener('push', (e) => {
  let m = {}; try { m = e.data ? e.data.json() : {}; } catch { m = { body: e.data && e.data.text() }; }
  e.waitUntil(Promise.all([
    self.registration.showNotification(m.title || 'Mon Golf', { body: m.body || '', icon: 'icon-192.png', badge: 'icon-192.png', tag: m.tag || 'mongolf', data: { url: m.url || './' } }),
    self.navigator && self.navigator.setAppBadge ? self.navigator.setAppBadge(1).catch(() => {}) : null,
  ]));
});
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const url = new URL((e.notification.data && e.notification.data.url) || './', self.registration.scope).href;
  e.waitUntil(clients.matchAll({ type: 'window', includeUncontrolled: true }).then((ws) => { const w = ws.find((x) => x.url.startsWith(self.registration.scope)); return w ? w.focus() : clients.openWindow(url); }));
});
self.addEventListener('fetch', (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  const tile = u.hostname === 'server.arcgisonline.com';
  const own = u.origin === location.origin && !u.pathname.includes('/signets/');
  if (!own && !tile) return;
  if (tile) { // tuiles satellite : cache d'abord (le plan reste visible si le réseau faiblit)
    e.respondWith(caches.open('mongolf-tiles').then(async (c) => (await c.match(e.request)) || fetch(e.request).then((r) => { if (r.ok) c.put(e.request, r.clone()); return r; })));
    return;
  }
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(e.request, copy)); } return r; })
    .catch(() => caches.match(e.request, { ignoreSearch: true })));
});
