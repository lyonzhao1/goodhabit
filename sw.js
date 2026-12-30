// 只保存同源的静态页面与带版本号的资源。音频分段、账户和数据请求交给浏览器。
const root = new URL(self.registration.scope).pathname;
const cacheName = 'goodhabit-static-f4f9468d5b137f4d';
self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    const page = await fetch(root, { cache: 'reload' });
    if (!page.ok) throw Error('无法加载首页');
    const html = await page.clone().text();
    const scripts = [...html.matchAll(/src="([^"]*\/_expo\/static\/[^"]+\.js)"/g)].map(m => m[1]);
    await cache.addAll([...scripts, root + 'manifest.webmanifest', root + 'icon-180.png', root + 'icon-192.png', root + 'icon-512.png']);
    await cache.put(root, page);
  })());
});
self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key.startsWith('goodhabit-static-') && key !== cacheName) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});
self.addEventListener('fetch', event => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin || req.headers.has('range') ||
      req.headers.has('authorization') || url.search || !url.pathname.startsWith(root) || url.pathname === root + 'reset-password') return;
  if (req.mode === 'navigate') {
    event.respondWith(fetch(req).catch(() => caches.match(root)));
    return;
  }
  if (!/^\/(assets|_expo\/static)\/.+\.(js|css|png|ttf|woff2?)$/.test('/' + url.pathname.slice(root.length))) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const hit = await cache.match(req);
    if (hit) return hit;
    const response = await fetch(req);
    if (response.ok && !response.headers.get('content-type')?.includes('text/html')) {
      await cache.put(req, response.clone()).catch(() => {});
    }
    return response;
  })());
});
