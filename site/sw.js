// Shows notifications while the website is closed. The browser starts this file when one arrives; admin/push.php sends them.
// It stores nothing and does not touch how pages load. It has to stay in the top folder, so that it can serve every page.
addEventListener('install', () => skipWaiting());

addEventListener('push', event => {
  let m = {};
  try { m = event.data.json() } catch {}
  // Safari takes the permission away if a message shows nothing, so there is always something to show
  event.waitUntil(registration.showNotification(m.title || 'aaronlab', { body: m.body || '', tag: m.tag || 'aaronlab', renotify: true, icon: '/assets/icon-192.png', data: { url: m.url || '/' } }));
});

addEventListener('notificationclick', event => {
  event.notification.close();
  const url = new URL(event.notification.data?.url || '/', location.origin);
  if (url.origin !== location.origin) return;
  event.waitUntil((async () => {
    // If the page is open already, it comes to the front and gets told where to go, so nothing on it is lost
    const open = (await clients.matchAll({ type: 'window', includeUncontrolled: true })).find(c => new URL(c.url).pathname === url.pathname);
    if (!open) return clients.openWindow(url.href);
    open.postMessage({ open: url.pathname + url.hash });
    return open.focus();
  })());
});
