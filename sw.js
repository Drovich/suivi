// Garde l'application sur le téléphone. Change VERSION à chaque mise à jour.
const VERSION = 'suivi-0.50.0';
const FILES = ['./', 'index.html', 'style.css', 'program.js', 'exercises.js', 'main3d.js', 'schemas.js', 'app.js', 'serie.js', 'bilan.js', 'charge.js', 'muscles.js', 'courbes.js', 'alertes.js', 'douleurs.js', 'matin.js', 'evolution.js', 'rangs.js', 'profil.js', 'plan.js', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png'];
self.addEventListener('install', e => e.waitUntil(
  caches.open(VERSION).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('suivi-') && k !== VERSION).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
  e.respondWith(caches.open(VERSION).then(c => c.match(e.request, { ignoreSearch: true }).then(hit => hit || fetch(e.request))));
});
