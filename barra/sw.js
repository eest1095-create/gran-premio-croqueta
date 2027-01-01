// Abre al instante y sin cobertura; descarga los cambios de fondo para la siguiente vez.
const V = 'barra-7'; // súbelo en cada publicación: así los móviles que la tienen abierta se actualizan solos
const FILES = ['./', 'index.html', 'style.css', 'config.js', 'stats.js', 'glass.js', 'store.js', 'push.js', 'app.js', 'manifest.webmanifest', 'fonts/caprasimo.woff2', 'fonts/figtree.woff2', 'icon-192.png', 'icon-512.png', 'vendor/firebase-app-compat.js', 'vendor/firebase-auth-compat.js', 'vendor/firebase-firestore-compat.js'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('barra-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  const fresh = fetch(e.request.url, { cache: 'no-cache' }).then(async r => { if (r.ok) await (await caches.open(V)).put(e.request.url.split('?')[0], r.clone()); return r; });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(caches.open(V).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fresh));
});

// Avisos. Hay que enseñar siempre uno: iPhone retira el permiso si llega un aviso y no se muestra.
self.addEventListener('push', e => {
  let d = {}; try { d = e.data.json(); } catch {}
  e.waitUntil(self.registration.showNotification(d.title || 'Barra Libre', { body: d.body || 'Hay novedades en el grupo.', tag: d.tag, icon: 'icon-192.png', lang: 'es' }));
});
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window' }).then(l => l.length ? l[0].focus() : self.clients.openWindow('./')));
});
