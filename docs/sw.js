// Red primero; si no hay cobertura (típico en un pabellón), se usa lo último visto.
const N = 'mesa-10';
self.addEventListener('install', e => { e.waitUntil(caches.open(N).then(c => c.addAll(['./', 'app.js', 'comun.js', 'mimazo.js', 'analisis.js', 'diario.js', 'live.js', 'guias.js', 'fichas.js', 'config.js', 'nube.js', 'sprites.js', 'duelo.js', 'azar.js', 'lineas.js', 'partida.js', 'inicio.js', 'herramientas.js', 'consejo.js', 'motor.js', 'motor-cartas.js', 'prob.js', 'estilo.css', 'data/meta.json', 'data/mazos.json', 'data/torneos.json', 'data/cartas.json', 'data/nucleos.json', 'data/textos.json', 'data/sprites.json', 'data/planes.json', 'data/juego.json', 'data/motor.json', 'data/cruces.json', 'data/tendencias.json', 'data/eventos.json', 'guias/index.json']))); self.skipWaiting(); });
self.addEventListener('activate', e => e.waitUntil(clients.claim()));
self.addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const c = r.clone(); e.waitUntil(caches.open(N).then(k => k.put(e.request, c))); } return r; }).catch(async () => (await caches.match(e.request, { ignoreSearch: true })) || Response.error()));
});
