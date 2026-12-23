// Guarda la aplicación entera para que funcione sin conexión. vite.movil.config.js rellena la versión y los archivos
const PREFIJO = 'the-forge-movil-';
const CACHE = `${PREFIJO}__VERSION__`;
const ARCHIVOS = __ARCHIVOS__;

self.addEventListener('install', (e) => {
    // cache: 'reload' evita guardar una copia vieja que tuviera el navegador
    e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARCHIVOS.map((a) => new Request(a, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
    // La dirección puede compartirla con otras webs (usuario.github.io): solo borra lo suyo
    e.waitUntil(caches.keys()
        .then((claves) => Promise.all(claves.filter((c) => c.startsWith(PREFIJO) && c !== CACHE).map((c) => caches.delete(c))))
        .then(() => self.clients.claim()));
});

// La versión nueva espera a que se acepte: así no cambia a mitad de una partida
self.addEventListener('message', (e) => {
    if (e.data === 'actualiza') self.skipWaiting();
});

self.addEventListener('fetch', (e) => {
    const url = new URL(e.request.url);
    if (e.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
    const busca = e.request.mode === 'navigate' ? './index.html' : e.request;
    e.respondWith(caches.open(CACHE).then((c) => c.match(busca, { ignoreSearch: true })).then((guardado) => guardado ?? fetch(e.request)));
});
