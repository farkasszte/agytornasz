const CACHE = 'agytornasz-v2';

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
  for (const url of live) {
    let aRes = await cache.match(url);
    if (!aRes) {
      try {
        const fetched = await fetch(url);
        if (!fetched.ok) continue;
        await cache.put(url, fetched.clone());
        aRes = fetched;
      } catch { continue; }
    }
    if (url.endsWith('.css') && aRes) {
      try {
        const css = await aRes.text();
        for (const fm of css.matchAll(/url\(([^)]+\.woff2)\)/g)) {
          const fontPath = fm[1].replace(/^["']|["']$/g, '');
          const fontUrl = new URL(fontPath, url).href;
          live.add(fontUrl);
          if (await cache.match(fontUrl)) continue;
          try {
            const fRes = await fetch(fontUrl);
            if (fRes.ok) await cache.put(fontUrl, fRes);
          } catch { /* egyes fontok figyelmen kívül hagyása */ }
        }
      } catch { /* css olvasási hiba */ }
    }
  }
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
