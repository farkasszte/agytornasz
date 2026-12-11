const CACHE = 'agytornasz-v1';

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(['./manifest.webmanifest', './icon.svg']);
    try {
      const res = await fetch('./', { cache: 'no-cache' });
      if (res.ok) {
        const html = await res.text();
        await cache.put('./', new Response(html, {
          status: res.status,
          statusText: res.statusText,
          headers: res.headers,
        }));
        const assetUrls = new Set();
        for (const m of html.matchAll(/(?:src|href)="([^"]*\/assets\/[^"]+)"/g)) {
          assetUrls.add(new URL(m[1], self.location.href).href);
        }
        for (const url of assetUrls) {
          try {
            const aRes = await fetch(url);
            if (!aRes.ok) continue;
            await cache.put(url, aRes.clone());
            if (url.endsWith('.css')) {
              const css = await aRes.text();
              for (const fm of css.matchAll(/url\(([^)]+\.woff2)\)/g)) {
                const fontPath = fm[1].replace(/^["']|["']$/g, '');
                const fontUrl = new URL(fontPath, url).href;
                try {
                  const fRes = await fetch(fontUrl);
                  if (fRes.ok) await cache.put(fontUrl, fRes);
                } catch { /* egyes fontok figyelmen kívül hagyása */ }
              }
            }
          } catch { /* egyes assetek figyelmen kívül hagyása */ }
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
    event.respondWith((async () => {
      try {
        const res = await fetch(req);
        if (res.ok) {
          const cache = await caches.open(CACHE);
          cache.put('./', res.clone());
        }
        return res;
      } catch {
        return (await caches.match('./')) || Response.error();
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
