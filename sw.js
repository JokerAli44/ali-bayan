/* service worker — the shell and the Quran data work offline; the app itself
   always tries the network first so a fix reaches the phone on the next visit */
const CACHE = 'quran-v62';
const SHELL = [
  './', 'index.html', 'manifest.webmanifest', 'css/style.css',
  'icons/icon-192.png', 'icons/icon-512.png', 'icons/maskable-512.png', 'icons/apple-touch-icon.png',
  'js/core.js', 'js/views.js', 'js/reader.js', 'js/router.js',
  'data/surahs.json', 'data/juz.json',
  'fonts/amiri-quran-0.woff2', 'fonts/scheherazade-400.woff2',
  'fonts/naskh-400.woff2', 'fonts/naskh-600.woff2',
  'fonts/plex-400.woff2', 'fonts/plex-500.woff2', 'fonts/plex-600.woff2'
];

self.addEventListener('install', (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => Promise.all(SHELL.map((u) => c.add(u).catch(() => {}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

function put(req, res) {
  if (res && res.ok) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // audio and APIs stay on the network

  const fresh = req.mode === 'navigate' || /\.(?:html|css|js|webmanifest)$/.test(url.pathname) || url.pathname.endsWith('/');
  if (fresh) {
    // never let the browser's own http cache hide a shipped fix: the shell is
    // always fetched from the network, and only falls back to the cache offline
    e.respondWith(
      fetch(req, { cache: 'no-store' }).then((res) => put(req, res)).catch(() =>
        caches.match(req, { ignoreSearch: true }).then((hit) => hit || caches.match('index.html'))
      )
    );
    return;
  }
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit || fetch(req).then((res) => put(req, res)))
  );
});
