import { clientsClaim } from 'workbox-core';
import { cleanupOutdatedCaches, createHandlerBoundToURL, precacheAndRoute } from 'workbox-precaching';
import { NavigationRoute, registerRoute } from 'workbox-routing';

self.skipWaiting();
clientsClaim();
cleanupOutdatedCaches();
precacheAndRoute(self.__WB_MANIFEST);
const offlineAppShell = createHandlerBoundToURL('/index.html');
registerRoute(new NavigationRoute(async ({ request, event }) => {
  // Prefer the live app shell so installed PWAs don't keep an older UI after deployment.
  try {
    const response = await fetch(request, { cache: 'no-store', signal: AbortSignal.timeout(3000) });
    if (response.ok) return response;
  } catch { /* Fall back to the precached shell while offline. */ }
  return offlineAppShell({ request, event });
}, { denylist: [/^\/estudos(?:\/|$)/] }));

registerRoute(({ url, sameOrigin }) => sameOrigin && /^\/exercises\/[^/]+\/\d+\.jpg$/.test(url.pathname), async ({ request }) => {
  try {
    const cache = await caches.open('tuudo-exercise-images-v1');
    const cached = await cache.match(request);
    if (cached) return cached;
    const response = await fetch(request);
    if (response.ok) {
      try {
        await cache.put(request, response.clone());
        const keys = await cache.keys();
        await Promise.all(keys.slice(0, Math.max(0, keys.length - 250)).map(key => cache.delete(key)));
      } catch { /* The online image remains available when storage is full. */ }
    }
    return response;
  } catch {
    return Response.error();
  }
});

self.addEventListener('push', event => {
  let payload = {};
  try { payload = event.data?.json() || {}; } catch { payload = {}; }
  const title = typeof payload.title === 'string' ? payload.title : 'Lembrete de vencimento';
  const body = typeof payload.body === 'string' ? payload.body : 'Há contas ou faturas próximas do vencimento. Abra o TUUDO para conferir.';
  const workout=payload.kind==='workout-rest';
  const agenda=payload.kind==='agenda-event';
  const water=payload.kind==='water-reminder';
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: '/icon-192.png',
    badge: '/icon-192.png',
    silent: false,
    // O timer ativo já toca o alarme local. O push usa a mesma tag como
    // contingência; reapitar ao substituir a notificação causava alerta duplo.
    renotify: false,
    tag: (workout||agenda||water) && typeof payload.tag==='string' ? payload.tag : 'tuudo-due-reminder',
    data: { url: workout ? '/treinos' : water ? '/agua' : agenda && typeof payload.url==='string' ? payload.url : '/financas' },
  }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  event.waitUntil((async () => {
    const targetPath=event.notification.data?.url;
    const safeTarget=targetPath==='/treinos'||targetPath==='/agua'||typeof targetPath==='string'&&targetPath.startsWith('/agenda?date=')?targetPath:'/financas';
    const targetUrl = new URL(safeTarget, self.location.origin).href;
    const windows = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const client of windows) {
      if ('focus' in client) {
        await client.focus();
        if ('navigate' in client && client.url !== targetUrl) await client.navigate(targetUrl);
        return;
      }
    }
    await self.clients.openWindow(targetUrl);
  })());
});
