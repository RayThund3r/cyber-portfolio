// Real-browser check of the admin command palette (Ctrl+K request search) and the desk's "?open=REF" deep link.
// It bundles the REAL AdminShell and desk page with esbuild, stands in for next/navigation and next/link, and stubs the admin API.
// Run: node tests/browser/admin-ui.cjs     (needs Playwright and esbuild; both are looked up in the project and in global installs)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error(n + ' is required (npm i -D ' + n + ')'); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8181; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'admin-ui-'));
const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('nav.js', `import { useSyncExternalStore } from 'react';
const subs = new Set(); const emit = () => subs.forEach((f) => f()); addEventListener('popstate', emit);
const sub = (f) => { subs.add(f); return () => subs.delete(f); }; const snap = () => location.pathname + location.search;
export function useSearchParams() { const s = useSyncExternalStore(sub, snap, snap); return new URLSearchParams(s.split('?')[1] || ''); }
export function usePathname() { useSyncExternalStore(sub, snap, snap); return location.pathname; }
export function useRouter() { return { replace: (u) => { history.replaceState({}, '', u); emit(); }, push: (u) => { history.pushState({}, '', u); emit(); } }; }
export function redirect() {}`);
w('link.js', `import { createElement } from 'react';
export default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('shell.tsx', `import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@/context/ThemeContext';
import AdminShell from '@/components/admin/AdminShell';
createRoot(document.getElementById('root')!).render(<ThemeProvider><AdminShell><div id="child">child page</div></AdminShell></ThemeProvider>);`);
w('desk.tsx', `import { createRoot } from 'react-dom/client';
import { ThemeProvider } from '@/context/ThemeContext';
import AdminShell from '@/components/admin/AdminShell';
import Desk from '@/app/admin/page';
createRoot(document.getElementById('root')!).render(<ThemeProvider><AdminShell><Desk /></AdminShell></ThemeProvider>);`);
for (const n of ['shell', 'desk']) w(n + '.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"></head><body style="background:#09090b"><div id=root></div><script src=' + n + '.js></script></body></html>');
const PAGES = { '/admin': 'shell.html' };
(async () => {
  for (const n of ['shell', 'desk']) await esbuild.build({ entryPoints: [path.join(OUT, n + '.tsx')], bundle: true, outfile: path.join(OUT, n + '.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
    alias: { '@': path.join(root, 'src'), 'next/navigation': path.join(OUT, 'nav.js'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"development"}};' }, logLevel: 'error' });
  let page = 'shell.html';
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = u === '/admin' ? page : u.slice(1); const fp = path.join(OUT, f);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) { r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : 'text/html' }); return r.end(fs.readFileSync(fp)); } r.writeHead(404); r.end('nf'); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  // ---------- 1. the command palette ----------
  page = 'shell.html';
  {
  const T = [
    { id: 'SYS-AB12CD', kind: 'repair', name: 'Grace Nakato', email: 'grace@mail.ug', phone: '0752225156', details: 'iPhone cracked screen', status: 'NEW', createdAt: '2026-12-01T08:00:00Z' },
    { id: 'SYS-XY98ZW', kind: 'design', name: 'John Okello', email: '', phone: '0701334455', details: 'Logo', status: 'QUOTED', createdAt: '2026-12-05T08:00:00Z' },
    { id: 'SYS-K7M2PA', kind: 'template', name: 'Grace Akello', email: '', phone: '0772000111', details: 'Salon site', status: 'NEW', createdAt: '2026-12-10T08:00:00Z' },
  ];
  async function open(b, ticketsOk) {
    const ctx = await b.newContext({ viewport: { width: 1000, height: 800 } }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 150))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 150)); });
    await p.route('**/api/admin/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, sid: 's', exp: Date.now() + 3600e3, store: 'memory', totp: false }) }));
    await p.route('**/api/admin', (r) => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch {} if (a === 'tickets') return ticketsOk ? r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ tickets: T }) }) : r.fulfill({ status: 500, contentType: 'application/json', body: '{"error":"x"}' }); return r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }); });
    await p.goto('http://localhost:' + PORT + '/admin'); await p.waitForSelector('#child', { timeout: 8000 });
    return { p, errs, ctx };
  }
  const opts = (p) => p.$$eval('[role=option]', (a) => a.map((x) => x.textContent.replace(/\s+/g, ' ').trim()));

  let { p, errs, ctx } = await open(b, true);
  ok('the admin frame renders with the stubbed session', await p.isVisible('#child'));
  await p.keyboard.press('Control+k'); await p.waitForSelector('[role=dialog]');
  ok('Ctrl+K opens the palette with the box focused', await p.evaluate(() => document.activeElement && document.activeElement.getAttribute('aria-label') === 'Search pages, actions and requests'));
  ok('the placeholder says it can find requests', /reference, name or phone/.test(await p.getAttribute('[role=dialog] input', 'placeholder')));
  ok('with nothing typed, only pages and actions are listed', (await opts(p)).every((o) => !/SYS-/.test(o)) && (await opts(p)).length > 10);
  await p.waitForTimeout(300);
  await p.fill('[role=dialog] input', 'grace'); let o = await opts(p);
  ok('typing a name lists matching requests first (newest first on a tie)', /^SYS-K7M2PA Grace Akello/.test(o[0]) && /^SYS-AB12CD Grace Nakato/.test(o[1]), o.slice(0, 3).join(' || '));
  ok('each result shows type, status and phone', /template · .*NEW.* · 0772000111/i.test(o[0]) || /template · New · 0772000111/i.test(o[0]), o[0]);
  await p.fill('[role=dialog] input', '+256 752 225 156'); o = await opts(p);
  ok('a phone number written differently still finds the request', /^SYS-AB12CD/.test(o[0]), o[0]);
  await p.fill('[role=dialog] input', 'ab12'); o = await opts(p); ok('a partial reference works', /^SYS-AB12CD/.test(o[0]));
  await p.fill('[role=dialog] input', 'seo'); o = await opts(p); ok('page and action search still works', o.some((x) => /SEO audit/i.test(x)) && o.every((x) => !/^SYS-/.test(x)));
  await p.fill('[role=dialog] input', 'zzzzqq'); ok('nothing matches shows the empty message', /Nothing matches/.test(await p.textContent('[role=dialog]')));
  // choosing a result while on /admin: address updates in place and the desk is told
  await p.evaluate(() => { window.__tab = 0; window.addEventListener('admin:tab', () => { window.__tab++; }); });
  await p.fill('[role=dialog] input', 'john'); await p.keyboard.press('Enter');
  ok('Enter on a result opens it: address and desk event', (await p.evaluate(() => location.pathname + location.search)) === '/admin?tab=tickets&open=SYS-XY98ZW' && (await p.evaluate(() => window.__tab)) >= 1, await p.evaluate(() => location.search));
  ok('the palette closes after choosing', !(await p.isVisible('[role=dialog]').catch(() => false)));
  // arrow keys + click
  await p.keyboard.press('Control+k'); await p.fill('[role=dialog] input', 'grace'); await p.keyboard.press('ArrowDown'); await p.keyboard.press('Enter');
  ok('arrow down then Enter chooses the second result', (await p.evaluate(() => location.search)) === '?tab=tickets&open=SYS-AB12CD', await p.evaluate(() => location.search));
  // ghost mode: results must not reveal names or phones
  await p.keyboard.press('Control+k'); await p.fill('[role=dialog] input', 'ghost mode'); await p.keyboard.press('Enter');
  await p.keyboard.press('Control+k'); await p.fill('[role=dialog] input', 'grace'); o = await opts(p);
  ok('ghost mode: results show only the reference, type and status', o.length >= 2 && /^Open request SYS-K7M2PA/.test(o[0]) && o.slice(0, 2).every((x) => !/Grace|Nakato|Akello|0752|0772/.test(x)), o.slice(0, 2).join(' || '));
  await p.keyboard.press('Escape'); ok('Escape closes the palette', !(await p.isVisible('[role=dialog]').catch(() => false)));
  ok('no script errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
  // requests unavailable: the palette must still work for pages
  ({ p, errs, ctx } = await open(b, false));
  await p.keyboard.press('Control+k'); await p.waitForSelector('[role=dialog]'); await p.fill('[role=dialog] input', 'security'); o = await opts(p);
  ok('if the request list cannot load, pages and actions still work, with no error shown', o.some((x) => /Go to Security/.test(x)) && errs.length === 0, errs.join('|'));
  await ctx.close();
  }
  // ---------- 2. the desk page opens the request named in the address ----------
  page = 'desk.html';
  {
  const mk = (id, name, status, i) => ({ id, kind: 'repair', name, email: '', phone: '0752225156', wa: '256752225156', details: 'Cracked screen on my phone', status, createdAt: `2026-12-0${i}T08:00:00Z`, updatedAt: `2026-12-0${i}T08:00:00Z`, payments: [], photos: 0, history: [], notes: [] });
  const T = [mk('SYS-AB12CD', 'Grace Nakato', 'NEW', 1), mk('SYS-XY98ZW', 'John Okello', 'QUOTED', 2), mk('SYS-K7M2PA', 'Abel Ssemakula', 'COMPLETED', 3)];

    const go = async (url) => { const ctx = await b.newContext({ viewport: { width: 1100, height: 900 } }); const p = await ctx.newPage(); const errs = [];
      p.on('pageerror', (e) => errs.push(String(e).slice(0, 200))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); });
      await p.route('**/api/admin/me', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, sid: 's', exp: Date.now() + 36e5, store: 'memory', totp: false }) }));
      await p.route('**/api/admin', (r) => { let a = ''; try { a = JSON.parse(r.request().postData() || '{}').action; } catch {} const body = a === 'tickets' ? { tickets: T } : a === 'me' ? { ok: true, storage: { persistent: true, where: 'x', note: '' } } : {}; return r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify(body) }); });
      await p.route('**/api/admin/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
      await p.goto('http://localhost:' + PORT + url); return { p, errs, ctx }; };

  let { p, errs, ctx } = await go('/admin?tab=tickets&open=SYS-XY98ZW');
  await p.waitForSelector('#t-SYS-XY98ZW', { timeout: 8000 });
  const expanded = (id) => p.getAttribute(`#t-${id} button[aria-expanded]`, 'aria-expanded');
  await p.waitForFunction(() => document.querySelector('#t-SYS-XY98ZW button[aria-expanded]')?.getAttribute('aria-expanded') === 'true', null, { timeout: 5000 }).catch(() => {});
  ok('opening /admin?tab=tickets&open=REF expands that request', (await expanded('SYS-XY98ZW')) === 'true');
  ok('the other requests stay closed', (await expanded('SYS-AB12CD')) === 'false' && (await expanded('SYS-K7M2PA')) === 'false');
  ok('the Requests section is the one showing', await p.isVisible('#t-SYS-AB12CD'));
  ok('the address is tidied (open removed, tab kept)', (await p.evaluate(() => location.pathname + location.search)) === '/admin?tab=tickets', await p.evaluate(() => location.search));
  ok('no script errors', errs.length === 0, errs.slice(0, 2).join(' | ')); await ctx.close();
  // lower case + a reference that does not exist
  ({ p, errs, ctx } = await go('/admin?tab=tickets&open=sys-k7m2pa')); await p.waitForSelector('#t-SYS-K7M2PA');
  await p.waitForFunction(() => document.querySelector('#t-SYS-K7M2PA button[aria-expanded]')?.getAttribute('aria-expanded') === 'true', null, { timeout: 5000 }).catch(() => {});
  ok('a lower-case reference works too', (await expanded('SYS-K7M2PA')) === 'true'); await ctx.close();
  ({ p, errs, ctx } = await go('/admin?tab=tickets&open=SYS-NOPE99')); await p.waitForSelector('#t-SYS-AB12CD'); await p.waitForTimeout(500);
  ok('an unknown reference just shows the list, nothing broken', (await expanded('SYS-AB12CD')) === 'false' && errs.length === 0, errs.join('|')); await ctx.close();
  // open= with junk is ignored
  ({ p, errs, ctx } = await go('/admin?tab=tickets&open=%3Cscript%3E')); await p.waitForSelector('#t-SYS-AB12CD'); await p.waitForTimeout(300);
  ok('a junk open value is ignored', (await expanded('SYS-AB12CD')) === 'false' && errs.length === 0); await ctx.close();
  // from the palette while already on the desk: switch from another tab to the request
  ({ p, errs, ctx } = await go('/admin?tab=overview')); await p.waitForSelector('text=Overview', { timeout: 8000 }); await p.waitForTimeout(700);
  await p.keyboard.press('Control+k'); await p.fill('[role=dialog] input', 'okello'); await p.waitForTimeout(150); await p.keyboard.press('Enter');
  await p.waitForSelector('#t-SYS-XY98ZW', { timeout: 6000 });
  await p.waitForFunction(() => document.querySelector('#t-SYS-XY98ZW button[aria-expanded]')?.getAttribute('aria-expanded') === 'true', null, { timeout: 5000 }).catch(() => {});
  ok('from another section, the palette jumps to Requests with that request open', (await expanded('SYS-XY98ZW')) === 'true' && (await p.evaluate(() => location.search)) === '?tab=tickets', await p.evaluate(() => location.search));
  ok('no script errors from the palette jump', errs.length === 0, errs.slice(0, 2).join(' | '));
  await p.screenshot({ path: '/tmp/tab/desk.png' }); await ctx.close();
  }
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
