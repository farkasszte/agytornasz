const CACHE = 'agytornasz-v3';

async function fetchAndPut(cache, url) {
  if (await cache.match(url)) return null;
  try {
    const res = await fetch(url);
    if (!res.ok) return null;
    await cache.put(url, res.clone());
    return res;
  } catch {
    return null;
  }
}

async function cachePageAndAssets(cache, pageUrl) {
  const res = await fetch(pageUrl, { cache: 'no-cache' });
  if (!res.ok) return null;
  const html = await res.text();
  await cache.put(pageUrl, new Response(html, {
    status: res.status,
    statusText: res.statusText,
    headers: res.headers,
  }));
  const live = new Set();
  for (const m of html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)) {
    live.add(new URL(m[1], self.location.origin).href);
  }
  const assetUrls = [...live];
  const fetched = await Promise.all(assetUrls.map(async (url) => {
    const aRes = (await cache.match(url)) || (await fetchAndPut(cache, url));
    return { url, aRes };
  }));
  const fontUrls = [];
  for (const { url, aRes } of fetched) {
    if (!url.endsWith('.css') || !aRes) continue;
    try {
      const css = await aRes.text();
      for (const fm of css.matchAll(/url\(([^)]+\.woff2)\)/g)) {
        const fontPath = fm[1].replace(/^["']|["']$/g, '');
        const fontUrl = new URL(fontPath, url).href;
        if (!live.has(fontUrl)) {
          live.add(fontUrl);
          fontUrls.push(fontUrl);
        }
      }
    } catch { /* css olvasási hiba */ }
  }
  await Promise.allSettled(fontUrls.map((fontUrl) => fetchAndPut(cache, fontUrl)));
  return live;
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(['/manifest.webmanifest', '/icon.svg', '/icon-192.png', '/icon-512.png', '/apple-touch-icon.png']);
    try {
      const a = await cachePageAndAssets(cache, '/');
      const b = await cachePageAndAssets(cache, '/muhely/');
      if (a && b) {
        const live = new Set([...a, ...b]);
        for (const req of await cache.keys()) {
          const u = new URL(req.url);
          if (u.pathname.startsWith('/assets/') && !live.has(u.href)) {
            await cache.delete(req);
          }
        }
      }
    } catch { /* offline telepítésnél az alapprecache marad */ }
    self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== CACHE) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/_vercel/')) return;

  if (req.mode === 'navigate') {
    const fallbackKey = url.pathname.startsWith('/muhely') ? '/muhely/' : '/';
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) {
          const cache = await caches.open(CACHE);
          cache.put(fallbackKey, res.clone());
        }
        return res;
      } catch {
        return (await caches.match(fallbackKey)) || (await caches.match('/')) || Response.error();
      }
    })());
    return;
  }

  event.respondWith((async () => {
    const cached = await caches.match(req);
    if (cached) return cached;
    const res = await fetch(req);
    if (res.ok) {
      const cache = await caches.open(CACHE);
      cache.put(req, res.clone());
    }
    return res;
  })());
});
