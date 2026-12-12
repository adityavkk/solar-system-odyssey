// Odyssey v14.0 — Offline-Ready Service Worker
const CACHE_NAME = 'odyssey-v14-cache';

const PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './icon-192.png',
  './icon-512.png',
  './icon-192.svg',
  './icon-512.svg',
  './sky-media/history/apollo8_earthrise.jpg',
  './sky-media/history/voyager_pale_blue_dot.jpg',
  './sky-media/history/cassini_earth_smiled.jpg',
  './sky-media/history/hubble_deep_field.jpg',
  './sky-media/history/pluto_heart_nh.jpg',
  './sky-media/history/apollo11_aldrin.jpg',
  './sky-media/history/voyager_golden_record.jpg',
  './sky-media/worlds/comet_67p.jpg'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        Promise.all(
          PRECACHE_URLS.map((url) =>
            cache.add(url).catch(() => null)
          )
        )
      )
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => (key.startsWith('odyssey-') || key.startsWith('sso-')) && key !== CACHE_NAME)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function sliceRangeResponse(response, rangeHeader) {
  const match = /^bytes=(\d*)-(\d*)$/i.exec(rangeHeader.trim());
  if (!match) return response;

  const buf = await response.arrayBuffer();
  const total = buf.byteLength;
  let start;
  let end;

  if (match[1] === '' && match[2] !== '') {
    const suffix = parseInt(match[2], 10);
    if (!Number.isFinite(suffix) || suffix <= 0) {
      return new Response(null, {
        status: 416,
        statusText: 'Range Not Satisfiable',
        headers: { 'Content-Range': 'bytes */' + total }
      });
    }
    start = Math.max(0, total - suffix);
    end = total - 1;
  } else {
    start = match[1] === '' ? 0 : parseInt(match[1], 10);
    end = match[2] === '' ? total - 1 : Math.min(parseInt(match[2], 10), total - 1);
  }

  if (!Number.isFinite(start) || !Number.isFinite(end) || start < 0 || start >= total || start > end) {
    return new Response(null, {
      status: 416,
      statusText: 'Range Not Satisfiable',
      headers: { 'Content-Range': 'bytes */' + total }
    });
  }

  const chunk = buf.slice(start, end + 1);
  const headers = new Headers();
  const contentType = response.headers.get('Content-Type');
  if (contentType) headers.set('Content-Type', contentType);
  headers.set('Accept-Ranges', 'bytes');
  headers.set('Content-Range', 'bytes ' + start + '-' + end + '/' + total);
  headers.set('Content-Length', String(chunk.byteLength));

  return new Response(chunk, {
    status: 206,
    statusText: 'Partial Content',
    headers
  });
}

async function networkFirstHtml(req, url) {
  const cache = await caches.open(CACHE_NAME);
  // Deduplicate equivalent main-bundle routes (/, /index.html, /v5.html, /CosmicSpellExplorer-v5.html) under one cache key
  const scopePath = (self.location && self.location.href)
    ? new URL('./', self.location.href).pathname
    : '/';
  const relPath = url.pathname.startsWith(scopePath)
    ? url.pathname.slice(scopePath.length)
    : null;
  const isMainBundle =
    relPath === '' ||
    /^(?:index|v5|CosmicSpellExplorer-v5)\.html$/i.test(relPath || '');
  const canonicalKey = isMainBundle ? './index.html' : (url.origin + url.pathname);
  try {
    const networkRes = await fetch(req);
    if (networkRes && networkRes.ok && networkRes.status === 200) {
      cache.put(canonicalKey, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch (_) {
    if (isMainBundle) {
      const cached =
        (await cache.match('./index.html')) ||
        (await cache.match(req));
      if (cached) return cached;
    } else {
      const cached =
        (await cache.match(req)) ||
        (await cache.match(canonicalKey));
      if (cached) return cached;
    }
    return new Response('Odyssey is offline. Reconnect once to update the app cache.', {
      status: 503,
      statusText: 'Offline',
      headers: { 'Content-Type': 'text/plain; charset=utf-8' }
    });
  }
}

async function cacheFirstMedia(req, url) {
  const cache = await caches.open(CACHE_NAME);
  const cacheKey = url.href;
  const rangeHeader = req.headers.get('range');

  const cached = await cache.match(cacheKey);
  if (cached) {
    return rangeHeader ? sliceRangeResponse(cached, rangeHeader) : cached;
  }

  try {
    if (rangeHeader) {
      const fullRes = await fetch(cacheKey);
      if (fullRes && fullRes.status === 200) {
        cache.put(cacheKey, fullRes.clone()).catch(() => {});
        return sliceRangeResponse(fullRes, rangeHeader);
      }
      return fullRes;
    }

    const networkRes = await fetch(req);
    if (networkRes && networkRes.status === 200) {
      cache.put(cacheKey, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch (_) {
    return new Response('', {
      status: 503,
      statusText: 'Offline'
    });
  }
}

async function cacheFirstShell(req) {
  const cache = await caches.open(CACHE_NAME);
  const cached = await cache.match(req);
  if (cached) return cached;
  try {
    const networkRes = await fetch(req);
    if (networkRes && networkRes.status === 200) {
      cache.put(req, networkRes.clone()).catch(() => {});
    }
    return networkRes;
  } catch (_) {
    return new Response('', {
      status: 503,
      statusText: 'Offline'
    });
  }
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (_) {
    return;
  }

  // Ignore cross-origin requests gracefully
  if (url.origin !== self.location.origin) return;

  const pathname = url.pathname;

  // Navigation & HTML documents (index.html, v5.html, CosmicSpellExplorer*.html, root)
  const isHtmlNav =
    req.mode === 'navigate' ||
    req.destination === 'document' ||
    pathname.endsWith('/') ||
    /\.html$/i.test(pathname);

  if (isHtmlNav) {
    event.respondWith(networkFirstHtml(req, url));
    return;
  }

  // Narration audio (.m4a) & NASA/ESA sky-media assets: cache-first with runtime population
  const isNarrationAudio = /\/narration-audio\/.+\.m4a$/i.test(pathname);
  const isSkyMedia = /\/sky-media\//i.test(pathname);

  if (isNarrationAudio || isSkyMedia) {
    event.respondWith(cacheFirstMedia(req, url));
    return;
  }

  // PWA shell assets (manifest & icons)
  if (/\/(?:manifest\.json|icon-(?:192|512)\.(?:png|svg))$/i.test(pathname)) {
    event.respondWith(cacheFirstShell(req));
  }
});
