// The installable, private Admin app: its manifest and worker, push actions behind sign-in, auto-lock rules, and the "hide admin" switch.
// Run: node tests/build-server.mjs && node tests/adminapp.test.cjs
const PASSWORD = 'correct-horse-battery-91'; process.env.ADMIN_PASSWORD = PASSWORD; delete process.env.ADMIN_TOTP_SECRET; delete process.env.ADMIN_ALLOWED_IPS;
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), path = require('path'), vm = require('vm'), crypto = require('crypto');
const A = H.req('lib/pwa/adminApp'), S = H.req('lib/pwa/adminSw'), ST = H.req('lib/siteSettings'), V = H.req('lib/adminVisibility'), T = H.req('lib/terminal/commands');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
(async () => {
  // ── helpers ──
  const e = crypto.createECDH('prime256v1'); e.generateKeys(); const kb = A.keyBytes(e.getPublicKey().toString('base64url')); ok('keyBytes: round trip of a real 65-byte key (url-safe characters, no padding)', kb.length === 65 && kb[0] === 4 && Buffer.from(kb).equals(e.getPublicKey()));
  ok('lock minutes: installed app defaults to 15, browser tab to never; stored choices win; junk falls back safely', A.lockMinutes(null, true) === 15 && A.lockMinutes(null, false) === 0 && A.lockMinutes('5', true) === 5 && A.lockMinutes('0', true) === 0 && A.lockMinutes('60', false) === 60 && A.lockMinutes('7', true) === 15 && A.lockMinutes('abc', true) === 15 && A.lockMinutes('', false) === 0);
  const now = 1_700_000_000_000;
  ok('shouldLock: only after longer than the limit; never when off; a missing or future time never locks (no sign-out loops)', A.shouldLock(now - 16 * 60e3, now, 15) && !A.shouldLock(now - 14 * 60e3, now, 15) && !A.shouldLock(now - 99 * 60e3, now, 0) && !A.shouldLock(0, now, 15) && !A.shouldLock(NaN, now, 15) && !A.shouldLock(now + 5e3, now, 15));
  ok('platform detection: iPhone, iPad desktop-mode, Android, desktop', A.platformOf('Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)') === 'ios' && A.platformOf('Mozilla/5.0 (Macintosh; Intel Mac OS X) Mobile/15E148') === 'ios' && A.platformOf('Mozilla/5.0 (Linux; Android 14; Pixel)') === 'android' && A.platformOf('Mozilla/5.0 (Windows NT 10.0) Chrome/120') === 'desktop');
  const env = (o) => ({ hasSw: true, hasPush: true, hasNotification: true, platform: 'android', standalone: false, permission: 'default', ...o });
  ok('notification blockers explain themselves (iPhone needs the home-screen app; denied; unsupported; fine = empty)', /Home Screen/.test(A.pushBlocker(env({ platform: 'ios', hasPush: false }))) && /blocked/i.test(A.pushBlocker(env({ permission: 'denied' }))) && /cannot receive/i.test(A.pushBlocker(env({ hasSw: false }))) && A.pushBlocker(env({})) === '' && A.pushBlocker(env({ permission: 'granted' })) === '');
  // ── manifest ──
  const m = S.adminManifest(); const pub = read('src/app/manifest.ts');
  ok('admin manifest: its own id and scope (a separate app from the public site), start page inside the scope', m.id === '/admin' && m.scope === '/admin' && m.start_url.startsWith('/admin') && /id: '\/',/.test(pub) && m.display === 'standalone');
  ok('admin manifest: every shortcut stays inside /admin; icons are the amber admin variant including a maskable one', m.shortcuts.every((s) => s.url.startsWith('/admin')) && m.icons.every((i) => /a=1/.test(i.src)) && m.icons.some((i) => i.purpose === 'maskable') && m.icons.some((i) => i.sizes === '512x512'));
  const mr = H.req('app/admin/manifest.webmanifest/route'); const mres = await mr.GET();
  ok('manifest route: correct content type, valid JSON', /manifest\+json/.test(mres.headers.get('content-type')) && JSON.parse(await mres.text()).name === 'Site Admin');
  const lay = read('src/app/admin/layout.tsx'); ok('the admin layout points the browser at the admin manifest and registers the app helper', /manifest: '\/admin\/manifest\.webmanifest'/.test(lay) && /<AdminAppRegister \/>/.test(lay));
  const icon = read('src/app/pwa-icon/route.tsx'); ok('the icon route has an admin variant (a=1)', /get\('a'\) === '1'/.test(icon) && /#f59e0b/.test(icon));
  // ── service worker ──
  const sr = H.req('app/admin/sw.js/route'); const sres = await sr.GET(); const src = await sres.text();
  ok('worker route: JavaScript, never cached long, allowed only for /admin', /javascript/.test(sres.headers.get('content-type')) && /max-age=0/.test(sres.headers.get('cache-control')) && sres.headers.get('service-worker-allowed') === '/admin');
  ok('worker stores nothing: no cache API, no IndexedDB, no storage, no importScripts', !/caches\.|indexedDB|localStorage|importScripts|CacheStorage/.test(src));
  const listeners = {}; const shown = []; const opened = []; const focused = [];
  const clientsList = [];
  const self = { addEventListener: (t, f) => { listeners[t] = f; }, skipWaiting: () => 0, clients: { claim: () => Promise.resolve(), matchAll: async () => clientsList, openWindow: async (u) => { opened.push(u); } }, registration: { showNotification: async (t, o) => { shown.push({ t, o }); } } };
  vm.runInNewContext(src, { self, URL, Response, fetch: async () => { throw new Error('offline'); } });
  const evt = (extra) => { const ps = []; return { waitUntil: (p) => ps.push(p), done: () => Promise.all(ps), ...extra }; };
  let ev = evt({ data: { json: () => ({ t: 'New request', b: 'Phone repair', u: '/admin?tab=tickets', g: 'tickets' }) } }); listeners.push(ev); await ev.done();
  ok('push: shows a notification with the title, body, tag and the admin icon; tapping will open the given admin page', shown[0].t === 'New request' && shown[0].o.body === 'Phone repair' && shown[0].o.tag === 'tickets' && /a=1/.test(shown[0].o.icon) && shown[0].o.data.u === '/admin?tab=tickets');
  shown.length = 0; ev = evt({ data: { json: () => ({ t: 'x', u: 'https://evil.com/phish' }) } }); listeners.push(ev); await ev.done(); ok('push: an off-site link in a message is replaced by /admin', shown[0].o.data.u === '/admin');
  shown.length = 0; ev = evt({ data: { json: () => { throw new Error('garbage'); } } }); listeners.push(ev); await ev.done(); ok('push: a broken payload still shows a plain "Admin" notification (browsers require one)', shown.length === 1 && shown[0].t === 'Admin');
  shown.length = 0; ev = evt({}); listeners.push(ev); await ev.done(); ok('push: an empty message is fine too', shown.length === 1);
  shown.length = 0; ev = evt({ data: { json: () => ({ t: 'A'.repeat(500), b: 'B'.repeat(500), g: 'G'.repeat(99) }) } }); listeners.push(ev); await ev.done(); ok('push: over-long text is cut', shown[0].t.length === 80 && shown[0].o.body.length === 160 && shown[0].o.tag.length === 30);
  let closed = 0; const click = (u) => evt({ notification: { close: () => { closed++; }, data: { u } } });
  ev = click('/admin?tab=calendar'); listeners.notificationclick(ev); await ev.done(); ok('tap with no open window opens the admin page', closed === 1 && opened.at(-1) === '/admin?tab=calendar');
  ev = click('//evil.com'); listeners.notificationclick(ev); await ev.done(); ok('tap: a tampered address cannot open another site', opened.at(-1) === '/admin');
  ev = click('/adminx'); listeners.notificationclick(ev); await ev.done(); ok('tap: look-alike paths (/adminx) are refused too', opened.at(-1) === '/admin');
  let navigated = ''; clientsList.push({ url: 'https://x.test/admin/security', focus: async () => ({ navigate: async (u) => { navigated = u; } }) }); ev = click('/admin?tab=tickets'); listeners.notificationclick(ev); await ev.done();
  ok('tap with the app already open focuses it and moves it to the page (no second window)', navigated === '/admin?tab=tickets' && opened.length === 3);
  let responded; ev = evt({ request: { method: 'GET', mode: 'navigate' }, respondWith: (p) => { responded = p; } }); listeners.fetch(ev); const off = await responded;
  ok('offline: a failed page load shows a small "No connection" page, never stale content', off.status === 503 && /No connection/.test(await off.text()) && off.headers.get('cache-control') === 'no-store');
  responded = undefined; listeners.fetch(evt({ request: { method: 'POST', mode: 'navigate' }, respondWith: (p) => { responded = p; } })); listeners.fetch(evt({ request: { method: 'GET', mode: 'cors' }, respondWith: (p) => { responded = p; } })); ok('the worker leaves forms, API calls, scripts and pictures alone', responded === undefined);
  // ── admin endpoint ──
  const adm = H.req('app/api/admin/route'); let ipn = 0;
  const call = (body) => adm.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': `10.9.0.${++ipn}` }, body: JSON.stringify(body) }));
  let r = await call({ action: 'push.status' }); ok('push actions refuse a stranger (status, subscribe, test)', [r.status, (await call({ action: 'push.subscribe', subscription: {} })).status, (await call({ action: 'push.test' })).status].every((s) => s === 401 || s === 403));
  r = await call({ action: 'login', password: PASSWORD }); ok('owner signs in', r.status === 200);
  r = await call({ action: 'push.status' }); ok('status gives the public key (never the private one) and no devices yet', r.status === 200 && r.body.publicKey && !JSON.stringify(r.body).includes((await H.req('server/webpush').vapid()).privateKey) && r.body.devices.length === 0);
  const dev = crypto.createECDH('prime256v1'); dev.generateKeys(); const keys = { p256dh: dev.getPublicKey().toString('base64url'), auth: crypto.randomBytes(16).toString('base64url') };
  r = await call({ action: 'push.subscribe', subscription: { endpoint: 'http://169.254.169.254/latest', keys }, label: 'evil' }); ok('subscribe: an internal address is refused (SSRF guard) with 400', r.status === 400);
  r = await call({ action: 'push.subscribe', subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys: { p256dh: 'x', auth: 'y' } } }); ok('subscribe: bad keys are refused', r.status === 400);
  r = await call({ action: 'push.subscribe', subscription: { endpoint: 'https://fcm.googleapis.com/fcm/send/abc', keys }, label: 'Ray phone (app)' }); const id = r.body.id; ok('subscribe: a real device is saved', r.status === 200 && /^[a-f0-9]{10}$/.test(id));
  const sent = []; global.fetch = async (u, o) => { sent.push({ u: String(u), o }); return { status: 201 }; };
  r = await call({ action: 'push.test' }); ok('test notification is delivered to the device', r.status === 200 && r.body.reached === 1 && sent.length === 1);
  r = await call({ action: 'push.prefs', prefs: { details: true, money: false, evil: true } }); ok('prefs: booleans saved, unknown keys ignored', r.body.prefs.details === true && r.body.prefs.money === false && !('evil' in r.body.prefs));
  r = await call({ action: 'push.unsubscribe', id }); r = await call({ action: 'push.status' }); ok('unsubscribe removes the device', r.body.devices.length === 0);
  // ── hide the admin button ──
  ok('setting: hideAdmin is off by default and only a real true turns it on', ST.DEFAULT_SETTINGS.features.hideAdmin === false && ST.normalizeSettings({}).features.hideAdmin === false && ST.normalizeSettings({ features: { hideAdmin: 'yes' } }).features.hideAdmin === false && ST.normalizeSettings({ features: { hideAdmin: true } }).features.hideAdmin === true);
  ok('the public copy of the settings carries it (the menu and footer need it)', ST.publicSettings(ST.normalizeSettings({ features: { hideAdmin: true } })).features.hideAdmin === true);
  const nav = read('src/components/layout/SiteNav.tsx'), foot = read('src/components/layout/SiteFooter.tsx');
  ok('menu (desktop and phone) and footer hide the admin link when asked', (nav.match(/!features\.hideAdmin/g) || []).length === 2 && /!features\.hideAdmin/.test(foot));
  const run = (c) => T.execute(c, { specs: { os: 'X', resolution: '1x1', cores: '4', memory: '8', platform: 'p' }, history: [], uptimeMs: 1000, now: new Date(0), themes: ['cyan'] });
  V.setHideAdmin(false); ok('terminal: admin works and is listed while visible', run('admin').effects?.[0]?.path === '/admin' && /admin/.test(JSON.stringify(run('help').lines)) && run('go admin').effects?.[0]?.path === '/admin');
  V.setHideAdmin(true); const hl = JSON.stringify(run('help').lines);
  ok('terminal: while hidden, admin, login and "go admin" all behave as unknown, and help does not list it', run('admin').effects === undefined && /not found/.test(JSON.stringify(run('admin').lines)) && !(run('go admin').effects || []).some((x) => x.path === '/admin') && !(run('go login').effects || []).some((x) => x.path === '/admin') && !/Open the owner sign-in/.test(hl));
  const E = H.req('utils/chatEngine/index'); const ask = (q) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: '/' });
  V.setHideAdmin(false); const vis = await ask('open the admin panel'); V.setHideAdmin(true); const hid = await ask('open the admin panel'); V.setHideAdmin(false);
  ok('chat: "open the admin panel" opens it while visible, and does NOT navigate while hidden', JSON.stringify(vis).includes('"/admin"') && !JSON.stringify(hid).includes('"path":"/admin"'));
  const sec = read('src/components/admin/SettingsPanel.tsx'); ok('Admin > Settings has the switch', /Hide the admin button from visitors/.test(sec) && /hideAdmin/.test(sec));
  const sp = read('src/app/admin/(pro)/security/page.tsx'); ok('Admin > Security has an Admin app tab', /Admin app/.test(sp) && /AdminAppPanel/.test(sp));
  fs.rmSync(H.DATA, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
