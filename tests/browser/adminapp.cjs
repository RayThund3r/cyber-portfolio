// Real-browser check of Admin > Security > Admin app: mounts the REAL AdminAppPanel against a stubbed /api/admin and a stubbed push stack, turns notifications on,
// sends a test, changes the auto sign-out and removes the device, at 390px. Run: node tests/browser/adminapp.cjs
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8190; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'app-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', `import { createRoot } from 'react-dom/client'; import AdminAppPanel from '@/components/admin/AdminAppPanel'; import { AdminProviders } from '@/components/admin/ui'; import DialogHost from '@/components/ui/DialogHost';
createRoot(document.getElementById('root')!).render(<div className="mx-auto max-w-3xl p-4"><AdminProviders><AdminAppPanel /></AdminProviders><DialogHost /></div>);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error',
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  w('site.css', await buildCss([path.join(root, 'src/components/admin/AdminAppPanel.tsx'), path.join(root, 'src/components/admin/ui.tsx'), path.join(root, 'src/components/ui/DialogHost.tsx')]));
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b;color:#e4e4e7"><div id=root></div><script src=/entry.js></script></body></html>');
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = /\.(js|css)$/.test(u) ? u.slice(1) : 'index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(path.join(OUT, f))); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) AppleWebKit/537.36 Chrome/120 Mobile Safari/537.36' }); const p = await ctx.newPage(); const errs = []; const calls = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  // a stand-in push stack: permission prompt, service worker, push subscription
  await p.addInitScript(() => {
    const sub = { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', toJSON: () => ({ endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'P', auth: 'A' } }), unsubscribe: async () => { window.__unsubscribed = true; return true; } };
    let current = null; const reg = { pushManager: { getSubscription: async () => current, subscribe: async (o) => { window.__subscribeOpts = { userVisibleOnly: o.userVisibleOnly, keyLen: o.applicationServerKey.length }; current = sub; return sub; } } };
    Object.defineProperty(navigator, 'serviceWorker', { value: { getRegistration: async () => reg, register: async () => reg, ready: Promise.resolve(reg) }, configurable: true });
    window.PushManager = function () {}; window.Notification = { permission: 'default', requestPermission: async () => { window.Notification.permission = 'granted'; return 'granted'; } };
  });
  const state = { devices: [], prefs: { details: false, tickets: true, money: true, reviews: true } };
  const KEY = Buffer.alloc(65, 4).toString('base64url');
  await p.route('**/api/admin', async (route) => { const body = JSON.parse(route.request().postData() || '{}'); calls.push(body);
    if (body.action === 'push.status') return route.fulfill({ json: { publicKey: KEY, prefs: state.prefs, devices: state.devices } });
    if (body.action === 'push.subscribe') { state.devices.push({ id: 'aaaaaaaaaa', label: body.label, addedAt: '2026-12-24T10:00:00Z', lastOk: '', host: 'fcm.googleapis.com' }); return route.fulfill({ json: { id: 'aaaaaaaaaa' } }); }
    if (body.action === 'push.test') return route.fulfill({ json: { reached: state.devices.length } });
    if (body.action === 'push.prefs') { Object.assign(state.prefs, body.prefs); return route.fulfill({ json: { publicKey: KEY, prefs: state.prefs, devices: state.devices } }); }
    if (body.action === 'push.unsubscribe') { state.devices = []; return route.fulfill({ json: {} }); }
    return route.fulfill({ json: {} }); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('text=Install the Admin app');
  const body = () => p.textContent('body');
  ok('all four cards are there', (await Promise.all(['Install the Admin app', 'Notifications on this device', 'Auto sign-out', 'Devices that get notifications'].map((t) => p.getByText(t, { exact: false }).first().isVisible()))).every(Boolean));
  ok('before installing, the Android install hint and the admin address are shown', /Install from your browser menu/.test(await body()) && /localhost:8190\/admin/.test(await body()));
  ok('no sideways scroll at 390px', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByRole('button', { name: /Turn on notifications/ }).click(); await p.waitForSelector('text=this device');
  const sub = calls.find((c) => c.action === 'push.subscribe');
  ok('turning on asks for permission, subscribes with the server key (65 bytes) and registers the device with a clear label', ((o) => o && o.userVisibleOnly === true && o.keyLen === 65)(await p.evaluate(() => window.__subscribeOpts)) && sub && sub.subscription.endpoint === 'https://fcm.googleapis.com/fcm/send/abc' && /Android phone \(browser\)/.test(sub.label));
  ok('the device appears in the list marked "this device", and the switch shows "on"', /this device/.test(await body()) && (await p.getByText('on', { exact: true }).count()) >= 1);
  await p.getByRole('button', { name: /Send a test/ }).click(); await p.waitForSelector('text=Sent to 1 device');
  ok('a test notification reports how many devices it reached', /Sent to 1 device/.test(await body()));
  await p.getByRole('switch', { name: /Show details on the lock screen/ }).click(); await p.waitForTimeout(200);
  ok('the lock-screen details switch saves only that preference', calls.some((c) => c.action === 'push.prefs' && JSON.stringify(c.prefs) === '{"details":true}') && state.prefs.details === true);
  await p.getByRole('button', { name: '5 min', exact: true }).click(); ok('auto sign-out choice is remembered on this device', (await p.evaluate(() => localStorage.getItem('admin.lockMin'))) === '5' && (await p.getByRole('button', { name: '5 min', exact: true }).getAttribute('aria-pressed')) === 'true');
  await p.getByRole('button', { name: /Turn off here/ }).click(); await p.getByRole('button', { name: /^Stop$/ }).click(); await p.waitForSelector('text=Turn on notifications');
  ok('turning off unsubscribes the browser and removes the device on the server', (await p.evaluate(() => window.__unsubscribed)) === true && state.devices.length === 0 && calls.some((c) => c.action === 'push.unsubscribe'));
  await p.screenshot({ path: process.env.SHOT || '/tmp/adminapp.png', fullPage: true });
  ok('no sideways scroll at the end either', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 200));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nadmin app browser: all passed'); process.exit(fail ? 1 : 0);
})();
