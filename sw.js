// Hver version ligger samlet i sit eget lager, så gamle og nye filer aldrig bliver blandet.
const NAME = 'magisk-skov-a633a8f98539', FILES = ["./", "app.js", "fonts.css", "icon-192.png", "icon-512.png", "index.html", "js/art.js", "js/build.js", "js/colony.js", "js/controls.js", "js/folk.js", "js/life.js", "js/main.js", "js/needs.js", "js/night.js", "js/save.js", "js/sound.js", "js/tools.js", "js/world.js", "lib/phaser.min.js", "manifest.webmanifest", "pixelify-sans-latin-400-normal.woff2", "pixelify-sans-latin-600-normal.woff2", "style.css"];
addEventListener('install', e => { skipWaiting(); e.waitUntil(caches.open(NAME).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' }))))); });
addEventListener('activate', e => e.waitUntil(caches.keys().then(all => Promise.all(all.filter(k => k.startsWith('magisk-skov-') && k !== NAME).map(k => caches.delete(k)))).then(() => clients.claim())));
addEventListener('fetch', e => {
  if (e.request.method !== 'GET' || new URL(e.request.url).origin !== location.origin) return;
  e.respondWith(caches.open(NAME).then(c => c.match(e.request, { ignoreSearch: true })).then(r => r || fetch(e.request)));
});
