/* Service worker: app shell cache-first, JSON data network-first (offline fallback), Commons/Mio images stale-while-revalidate. Never caches /downloads/. */
const VERSION = '20261230c01';
const SHELL_CACHE = 'mh-shell-' + VERSION;
const DATA_CACHE = 'mh-data-' + VERSION;
const IMG_CACHE = 'mh-img-v3';
const PHOTO_CACHE = 'mh-photos-v1';
const IMG_LIMIT = 150;
const SHELL = ['./', 'index.html', 'styles.css', 'app.js', 'manifest.webmanifest', 'icon.svg', 'assets/apple-touch-icon.png', 'vendor/leaflet/leaflet.css', 'vendor/leaflet/leaflet.js'];
const DATA = ['data/manifest.json', 'data/img-dims.json', 'data/i18n/uk.json', 'data/timeline.json', 'data/disputes.json', 'data/sources.json',
  'data/places.json', 'data/routes.json', 'data/glossary.json', 'data/uk/express.json', 'data/uk/adult.json', 'data/uk/kids.json', 'data/uk/mio.json',
  'data/i18n/en.json', 'data/en/express.json', 'data/en/adult.json', 'data/en/kids.json', 'data/en/mio.json', 'data/en/glossary.json', 'data/en/timeline.json', 'data/en/disputes.json', 'data/en/sources.json', 'data/en/places.json', 'data/en/routes.json', 'data/guide.json', 'data/en/guide.json', 'data/local-photos.json', 'data/i18n/es.json', 'data/es/express.json', 'data/es/kids.json', 'data/es/mio.json', 'data/es/glossary.json', 'data/es/timeline.json', 'data/es/places.json', 'data/es/routes.json', 'data/es/disputes.json', 'data/es/guide.json'];

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const shell = await caches.open(SHELL_CACHE);
    await shell.addAll(SHELL.map((u) => new Request(u, { cache: 'reload' })));
    const data = await caches.open(DATA_CACHE);
    await Promise.all(DATA.map((u) => data.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    /* offline chapter photos: precache the local compressed copies (individual failures never block install) */
    try {
      const map = await fetch(new Request('data/local-photos.json', { cache: 'reload' })).then((r) => r.ok ? r.json() : {});
      const photos = Array.from(new Set(Object.values(map || {})));
      const imgs = await caches.open(PHOTO_CACHE);
      await Promise.all(photos.map((u) => imgs.add(new Request(u, { cache: 'reload' })).catch(() => null)));
    } catch (e) { /* offline install: photos get cached as they are viewed */ }
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keep = new Set([SHELL_CACHE, DATA_CACHE, IMG_CACHE, PHOTO_CACHE]);
    for (const k of await caches.keys()) if (k.startsWith('mh-') && !keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

async function networkFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  try {
    const res = await fetch(req);
    if (res && res.ok) cache.put(req, res.clone());
    return res;
  } catch (e) {
    const hit = await cache.match(req);
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(req, cacheName) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req, { ignoreSearch: true });
  if (hit) return hit;
  const res = await fetch(req);
  if (res && res.ok) cache.put(req, res.clone());
  return res;
}

async function staleWhileRevalidate(req, cacheName, limit) {
  const cache = await caches.open(cacheName);
  const hit = await cache.match(req);
  const net = fetch(req).then(async (res) => {
    if (res && (res.ok || res.type === 'opaque')) {
      await cache.put(req, res.clone());
      if (limit) {
        const keys = await cache.keys();
        for (let i = 0; i < keys.length - limit; i++) await cache.delete(keys[i]);
      }
    }
    return res;
  }).catch(() => null);
  return hit || (await net) || Response.error();
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  // Contact form and anti-spam verification always go straight to the network.
  if (url.hostname === 'challenges.cloudflare.com' || url.hostname === 'contact.mallorcastory.com') return;
  if (url.origin === self.location.origin) {
    if (url.pathname.includes('/downloads/')) return;
    if (url.pathname.includes('/data/')) { event.respondWith(networkFirst(req, DATA_CACHE)); return; }
    if (url.pathname.includes('/assets/photos/')) { event.respondWith(cacheFirst(req, PHOTO_CACHE).catch(() => caches.match(req))); return; }
    if (url.pathname.includes('/assets/illustrations/') || url.pathname.includes('/assets/mio/')) { event.respondWith(staleWhileRevalidate(req, IMG_CACHE, IMG_LIMIT)); return; }
    if (req.mode === 'navigate') { event.respondWith(networkFirst(req, SHELL_CACHE).catch(() => caches.match('index.html'))); return; }
    event.respondWith(cacheFirst(req, SHELL_CACHE).catch(() => caches.match(req)));
    return;
  }
  if (/(^|.)wikimedia.org$/.test(url.hostname) || /(^|.)tile.openstreetmap.org$/.test(url.hostname)) { event.respondWith(staleWhileRevalidate(req, IMG_CACHE, IMG_LIMIT)); }
});
