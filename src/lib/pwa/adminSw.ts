// src/lib/pwa/adminSw.ts: the text of the owner admin app's service worker, served at /admin/sw.js (scope /admin only).
//
// It does two things: shows a notification when the server pushes one, and opens the right admin page when that notification is tapped.
// It NEVER stores pages, API answers or anything private, and it touches no request except a failed page load (offline message).

export function adminSwSource(version: string): string {
  const v = String(version || 'dev').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40) || 'dev';
  return `// SYS_PORTFOLIO admin app worker (${v}). Notifications and an offline message. Stores nothing.
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (event) => event.waitUntil(self.clients.claim()));

self.addEventListener('push', (event) => {
  let m = {};
  try { m = event.data ? event.data.json() : {}; } catch (e) { m = {}; }
  const title = typeof m.t === 'string' && m.t ? m.t.slice(0, 80) : 'Admin';
  const url = typeof m.u === 'string' && /^\\/admin(\\/|\\?|$)/.test(m.u) ? m.u : '/admin';
  event.waitUntil(self.registration.showNotification(title, {
    body: typeof m.b === 'string' ? m.b.slice(0, 160) : '',
    tag: typeof m.g === 'string' && m.g ? m.g.slice(0, 30) : 'admin',
    renotify: true,
    icon: '/pwa-icon?s=192&a=1',
    badge: '/pwa-icon?s=192&a=1',
    data: { u: url },
  }));
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const d = event.notification.data || {};
  const url = typeof d.u === 'string' && /^\\/admin(\\/|\\?|$)/.test(d.u) ? d.u : '/admin';
  event.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
    for (const c of list) {
      if (new URL(c.url).pathname.indexOf('/admin') === 0 && 'focus' in c) return c.focus().then((w) => (w && 'navigate' in w ? w.navigate(url) : w));
    }
    return self.clients.openWindow(url);
  }));
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET' || req.mode !== 'navigate') return;
  event.respondWith(fetch(req).catch(() => new Response(
    '<!doctype html><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><title>Offline</title><body style="margin:0;display:grid;place-items:center;min-height:100vh;background:#09090b;color:#e4e4e7;font:16px system-ui;text-align:center;padding:24px"><div><h1 style="font-size:20px">No connection</h1><p style="color:#a1a1aa">The admin needs the internet. Reconnect and pull down to retry.</p></div>',
    { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store' } })));
});
`;
}

/** The admin app's manifest. Its own id and scope make it a SEPARATE app from the public site's install, with its own icon. */
export function adminManifest() {
  return {
    id: '/admin',
    name: 'Site Admin',
    short_name: 'Admin',
    description: 'Private owner panel: requests, bookings, payments and notifications.',
    start_url: '/admin?source=app',
    scope: '/admin',
    display: 'standalone',
    orientation: 'portrait',
    lang: 'en-UG',
    categories: ['business', 'productivity'],
    background_color: '#09090b',
    theme_color: '#09090b',
    icons: [
      { src: '/pwa-icon?s=192&a=1', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?s=512&a=1', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?s=512&a=1&m=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    shortcuts: [
      { name: 'Requests', short_name: 'Requests', url: '/admin?tab=tickets' },
      { name: 'Calendar', short_name: 'Calendar', url: '/admin?tab=calendar' },
      { name: 'Security', short_name: 'Security', url: '/admin/security' },
    ],
  };
}
