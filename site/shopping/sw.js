// Keeps this page on the device, so that it opens in a supermarket without reception. The list itself is kept by shopping.js.
// With a connection, everything still comes from the server; the kept copy only steps in when that fails or takes too long.
const KEPT = 'shopping', WAIT = 4000;
const FONTS = ['/assets/fonts/source-serif.woff2', '/assets/fonts/figtree.woff2'];

async function keep(request, answer) {
  if (!answer.ok || answer.redirected || answer.type !== 'basic') return;
  const url = new URL(typeof request === 'string' ? request : request.url, location), cache = await caches.open(KEPT);
  await cache.put(url.href, answer);
  // An older ?v= of the same file is no longer needed
  for (const old of await cache.keys()) { const o = new URL(old.url); if (o.pathname === url.pathname && o.search !== url.search) await cache.delete(old); }
}

self.addEventListener('install', event => event.waitUntil((async () => {
  const page = await fetch('/shopping/', { cache: 'no-cache' }), text = await page.clone().text();
  await keep('/shopping/', page);
  const files = [...text.matchAll(/(?:src|href)="([^"#]+\.(?:js|css|svg|png)(?:\?[^"]*)?)"/g)].map(m => new URL(m[1], new URL('/shopping/', location)).href);
  await Promise.all([...new Set([...files, ...FONTS])].map(async file => keep(file, await fetch(file))));
  await self.skipWaiting();
})()));
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()));

self.addEventListener('fetch', event => {
  const { request } = event, url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== location.origin || /\.php$|^\/(impressum|signin)\//.test(url.pathname)) return;
  const page = request.mode === 'navigate';
  if (page && url.pathname !== '/shopping/') return;
  // An older version of a file is better than none
  const kept = async () => await caches.match(page ? '/shopping/' : request.url) || caches.match(request.url, { ignoreSearch: true });
  const fresh = fetch(request).then(answer => { event.waitUntil(keep(page ? '/shopping/' : request.url, answer.clone()).catch(() => {})); return answer; });
  event.respondWith((async () => {
    const late = new Promise(done => setTimeout(done, WAIT));
    try { return await Promise.race([fresh, late.then(kept).then(copy => copy || fresh)]); }
    catch (error) { const copy = await kept(); if (copy) return copy; throw error; }
  })());
  event.waitUntil(fresh.catch(() => {}));
});
