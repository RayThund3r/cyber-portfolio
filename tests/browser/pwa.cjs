// Real-browser check of the offline helper: the actual /sw.js text and /offline page (built from src/lib/pwa) served by a tiny local server.
// Run: node tests/build-server.mjs && node tests/browser/pwa.cjs
const http = require('http'), path = require('path'); const { chromium } = require('./pw.cjs');
const B = path.join(__dirname, '..', '.build-server');
const { swSource } = require(path.join(B, 'lib/pwa/swSource.js')); const { offlineHtml } = require(path.join(B, 'lib/pwa/offlinePage.js'));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
let version = 'v1', phone = '+256700000001';
const page = (t) => `<!doctype html><html><head><meta charset=utf-8><title>${t}</title></head><body><h1 id=h>${t}</h1><script>navigator.serviceWorker&&navigator.serviceWorker.register('/sw.js',{scope:'/',updateViaCache:'none'})</script></body></html>`;
const srv = http.createServer((q, r) => {
  const u = q.url.split('?')[0];
  if (u === '/sw.js') { r.writeHead(200, { 'Content-Type': 'application/javascript; charset=utf-8', 'Cache-Control': 'public, max-age=0, must-revalidate', 'Service-Worker-Allowed': '/' }); return r.end(swSource(version)); }
  if (u === '/offline') { r.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-cache' }); return r.end(offlineHtml({ name: 'Test Shop', whatsapp: phone, email: 'a@b.co', hours: 'Mon-Sat' })); }
  if (u === '/api/data') { r.writeHead(200, { 'Content-Type': 'application/json' }); return r.end('{"live":true}'); }
  if (u === '/boom') { r.writeHead(500, { 'Content-Type': 'text/html' }); return r.end('<h1 id=h>server error body</h1>'); }
  if (u === '/form') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<form method=post action=/post><button id=b>go</button></form>'); }
  if (u === '/post') { r.writeHead(200, { 'Content-Type': 'text/html' }); return r.end('<h1 id=h>posted</h1>'); }
  r.writeHead(200, { 'Content-Type': 'text/html' }); r.end(page(u === '/' ? 'Home' : 'Page ' + u));
});
(async () => {
  await new Promise((r) => srv.listen(8161, r)); const base = 'http://localhost:8161';
  const b = await chromium.launch(); const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, serviceWorkers: 'allow' }); const p = await ctx.newPage(); const errs = [];
  p.on('pageerror', (e) => errs.push(String(e)));
  const keys = () => p.evaluate(async () => { const out = {}; for (const k of await caches.keys()) out[k] = (await (await caches.open(k)).keys()).map((r) => new URL(r.url).pathname); return out; });
  await p.goto(base + '/'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => !!navigator.serviceWorker.controller, null, { timeout: 8000 }).catch(() => {});
  ok('the worker installs, activates and takes over the open page', await p.evaluate(() => !!navigator.serviceWorker.controller));
  let k = await keys(); ok('exactly one cache exists and holds only /offline', JSON.stringify(k) === '{"sys-offline-v1":["/offline"]}', JSON.stringify(k));
  // normal use online: pages, API and 500s all pass straight through
  await p.goto(base + '/page-a'); ok('online page loads normally through the worker', (await p.textContent('#h')) === 'Page /page-a');
  ok('API calls are not touched', (await p.evaluate(() => fetch('/api/data').then((r) => r.json()))).live === true);
  await p.goto(base + '/boom'); ok('a server error shows the real error page, not the offline page', (await p.textContent('#h')) === 'server error body');
  await p.goto(base + '/form'); await p.click('#b'); await p.waitForSelector('#h'); ok('form posts pass through', (await p.textContent('#h')) === 'posted');
  // offline
  await ctx.setOffline(true);
  await p.goto(base + '/page-never-seen').catch(() => {});
  ok('offline: opening any page shows the offline page', /You are not connected/.test(await p.content()) && (await p.title()).startsWith('You are offline | Test Shop'));
  ok('offline page shows the contact numbers', (await p.$$eval('a', (a) => a.map((x) => x.getAttribute('href')))).join(' ').includes('tel:+256700000001') && (await p.content()).includes('https://wa.me/256700000001'));
  ok('the address bar still shows the page that was asked for', p.url() === base + '/page-never-seen', p.url());
  ok('the offline page is readable on a phone (no sideways scroll, button tall enough)', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth && document.getElementById('retry').getBoundingClientRect().height >= 44));
  await p.click('#retry'); ok('pressing Try again while still offline explains and stays', /Still no connection/.test(await p.textContent('#state')));
  ok('offline: API calls still fail honestly (nothing is served from a cache)', await p.evaluate(() => fetch('/api/data').then(() => false, () => true)));
  k = await keys(); ok('nothing was stored while browsing: the cache still holds only /offline', JSON.stringify(k) === '{"sys-offline-v1":["/offline"]}', JSON.stringify(k));
  // back online: the page reloads itself into the real page
  await ctx.setOffline(false);
  await p.waitForFunction(() => /^Page /.test(document.title), null, { timeout: 8000 }).catch(() => {});
  ok('back online: the offline page reloads itself into the page that was asked for', (await p.title()) === 'Page /page-never-seen', await p.title());
  // a new release replaces the worker and its cache; a refresh message re-fetches the offline copy (new phone number)
  version = 'v2'; phone = '+256700000002';
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.update()));
  for (let i = 0; i < 20 && JSON.stringify(Object.keys(await keys())) !== '["sys-offline-v2"]'; i++) await p.waitForTimeout(400); // poll (an async waitForFunction predicate is always truthy)
  k = await keys(); ok('a new release removes the old cache and keeps only its own', JSON.stringify(Object.keys(k)) === '["sys-offline-v2"]' && JSON.stringify(k['sys-offline-v2']) === '["/offline"]', JSON.stringify(k));
  phone = '+256700000003';
  await p.evaluate(() => navigator.serviceWorker.getRegistration().then((r) => r.active.postMessage({ type: 'refresh-offline' })));
  await p.waitForTimeout(600);
  await ctx.setOffline(true); await p.goto(base + '/again').catch(() => {});
  ok('the daily refresh message updates the contact numbers on the offline page', (await p.content()).includes('256700000003'));
  await ctx.setOffline(false);
  ok('no script errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await b.close(); srv.close(); console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
