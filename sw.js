// Imperium sin conexión: la primera vez guarda el juego en el teléfono y luego lo abre aunque no haya internet.
// build.py cambia d13ffdc182 en cada montaje; así el teléfono sabe que hay una versión nueva y borra la vieja.
const VERSION = 'd13ffdc182';
const JUEGO = 'imperium-' + VERSION;
const FUENTES = 'imperium-fuentes';
const BASE = ['./', './index.html', './manifest.webmanifest',
  './iconos/icono-180.png', './iconos/icono-192.png', './iconos/icono-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(JUEGO).then(c => c.addAll(BASE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k !== JUEGO && k !== FUENTES).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const r = e.request;
  if (r.method !== 'GET') return;
  const u = new URL(r.url);
  // Las letras del juego vienen de Google Fonts: se guardan la primera vez que se descargan
  if (u.hostname === 'fonts.googleapis.com' || u.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(FUENTES).then(async c => {
      const h = await c.match(r);
      if (h) return h;
      const res = await fetch(r);
      if (res.ok || res.type === 'opaque') c.put(r, res.clone());
      return res;
    }));
    return;
  }
  if (u.origin !== location.origin) return;
  if (r.mode === 'navigate') { e.respondWith(pagina(r)); return; }
  e.respondWith(caches.match(r).then(h => h || fetch(r)));
});

// La página: primero internet, para tener siempre la última versión;
// si no hay conexión o tarda más de 3 segundos, la que está guardada en el teléfono.
async function pagina(r) {
  const c = await caches.open(JUEGO);
  const guardada = await c.match('./index.html');
  const red = fetch(r).then(async res => {
    if (!res.ok) return guardada || res;
    if (res.redirected) res = new Response(await res.blob(), { headers: res.headers });
    c.put('./index.html', res.clone());
    return res;
  });
  if (!guardada) return red;
  const espera = new Promise(ok => setTimeout(() => ok(guardada), 3000));
  return Promise.race([red.catch(() => guardada), espera]);
}
