// src/lib/pwa/swSource.ts — the text of the service worker served at /sw.js.
//
// It does exactly one job: when a page cannot be loaded because the phone has no connection, show the small offline page (/offline,
// which lists the phone and WhatsApp numbers) instead of the browser's "no internet" screen. It never stores pages, scripts, pictures
// or API answers, so it cannot show anyone an old version of the site or someone else's data.

/** `version` makes the file different on every deploy, so browsers replace the worker (and its offline page copy) with each release. */
export function swSource(version: string): string {
  const v = String(version || 'dev').replace(/[^A-Za-z0-9._-]/g, '').slice(0, 40) || 'dev';
  return `// SYS_PORTFOLIO offline helper (${v}). Handles page loads that fail for lack of a connection. Stores nothing else.
const CACHE = 'sys-offline-${v}';
const OFFLINE = '/offline';
const fresh = () => caches.open(CACHE).then((c) => c.add(new Request(OFFLINE, { cache: 'reload' })));

self.addEventListener('install', (event) => {
  // Installing must never fail just because the offline page could not be fetched this second.
  event.waitUntil(fresh().catch(() => undefined).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.indexOf('sys-offline-') === 0 && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  // Only top-level page loads (not forms, downloads' POSTs, frames, scripts, pictures or API calls).
  if (req.method !== 'GET' || req.mode !== 'navigate' || req.destination !== 'document') return;
  event.respondWith(
    fetch(req).catch(() => caches.open(CACHE).then((c) => c.match(OFFLINE)).then((r) => r || Response.error()))
  );
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'refresh-offline') event.waitUntil(fresh().catch(() => undefined));
});
`;
}
