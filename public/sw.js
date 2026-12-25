/* Habita Studio Service Worker — lightweight, API-safe, controlled updates */
const APP_VERSION = 'habita-v1.0.2';
const SHELL_CACHE = `habita-shell-${APP_VERSION}`;
const SHELL_ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon.svg',
  '/pwa-192x192.png',
  '/pwa-512x512.png',
  '/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(SHELL_CACHE)
      .then((cache) => cache.addAll(SHELL_ASSETS).catch(() => undefined)),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('habita-shell-') && key !== SHELL_CACHE)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'SKIP_WAITING') {
    self.skipWaiting();
    return;
  }
  if (data.type === 'SHOW_UPDATE_NOTIFICATION') {
    const title = typeof data.title === 'string' ? data.title : 'Atualização disponível no Habita Studio';
    const body =
      typeof data.body === 'string'
        ? data.body
        : 'Uma nova versão está pronta. Abra o app e toque em Atualizar agora.';
    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag: 'habita-app-update',
        renotify: true,
        data: { url: '/' },
      }),
    );
  }
  if (data.type === 'SHOW_ADMIN_ALERT') {
    const title = typeof data.title === 'string' ? data.title : 'Nova inscrição no Habita Studio';
    const body =
      typeof data.body === 'string'
        ? data.body
        : 'Um novo cliente precisa de aprovação. Toque para abrir.';
    const userId = data.userId !== undefined ? String(data.userId) : '';
    const tag = typeof data.tag === 'string' && data.tag ? data.tag : `habita-admin-${userId || 'pending'}`;
    const targetUrl = userId
      ? `/?openAdminPending=${encodeURIComponent(userId)}`
      : '/?openAdminPending=1';
    event.waitUntil(
      self.registration.showNotification(title, {
        body,
        icon: '/pwa-192x192.png',
        badge: '/pwa-192x192.png',
        tag,
        renotify: true,
        requireInteraction: true,
        data: { url: targetUrl, kind: 'admin_pending', userId },
      }),
    );
    return;
  }
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const notifData = event.notification.data || {};
  const targetUrl = notifData.url || '/';
  const isAdminPending = notifData.kind === 'admin_pending';
  const userId = notifData.userId || '';
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          client.focus();
          if (isAdminPending && 'postMessage' in client) {
            client.postMessage({
              type: 'OPEN_ADMIN_PENDING',
              userId,
            });
          }
          return;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  // Never cache API calls, auth endpoints, or cross-origin requests
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/')) return;
  if (url.pathname.startsWith('/sw.js')) return;
  if (
    url.pathname.startsWith('/src/') ||
    url.pathname.startsWith('/@') ||
    url.pathname.startsWith('/node_modules/')
  ) {
    return;
  }

  // Network-first for HTML navigations so users see fresh releases immediately
  if (req.mode === 'navigate') {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(SHELL_CACHE).then((cache) => cache.put('/', copy).catch(() => undefined));
          }
          return res;
        })
        .catch(() => caches.match('/').then((cached) => cached || caches.match(req))),
    );
    return;
  }

  // Stale-while-revalidate for static local assets
  if (
    /\.(js|css|png|jpg|jpeg|webp|svg|ico|woff2?|webmanifest)$/.test(url.pathname) ||
    url.pathname.startsWith('/assets/')
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        const fetched = fetch(req)
          .then((res) => {
            if (res && res.status === 200 && res.type === 'basic') {
              const copy = res.clone();
              caches.open(SHELL_CACHE).then((cache) => cache.put(req, copy).catch(() => undefined));
            }
            return res;
          })
          .catch(() => cached);
        return cached || fetched;
      }),
    );
  }
});
