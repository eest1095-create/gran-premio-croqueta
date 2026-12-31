// Guarda el juego en el móvil para jugar sin conexión. Sube el número al publicar cambios.
const V = 'gpc-2';
const FILES = ['./', 'index.html', 'style.css', 'manifest.webmanifest', 'vendor/three.js', 'js/core.js', 'js/faces.js', 'js/cast.js', 'js/net.js', 'vendor/peerjs.min.js', 'js/tracks.js', 'js/audio.js', 'js/game.js', 'fonts/titan.woff2', 'fonts/fredoka-latin-500-normal.woff2', 'fonts/fredoka-latin-700-normal.woff2', 'icons/rocio.jpg', 'icons/lourdes.jpg', 'icons/carlos.jpg', 'icons/puerto.jpg', 'icons/moraleja.jpg', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/icon-mask.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(V).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith('gpc-') && n !== V).map(n => caches.delete(n)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => { if (e.request.method === 'GET' && new URL(e.request.url).origin === location.origin) e.respondWith(caches.match(e.request, { ignoreSearch: true }).then(r => r || fetch(e.request))); });
