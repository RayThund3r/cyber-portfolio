// Real-browser check of the Admin Content > Policies tab: mounts the REAL ContentPanel against a stubbed /api/admin, types owner warranty words,
// saves, and checks the payload (words kept as typed, today's date stamped, nothing else lost) and that the tab fits a 390px phone.
// Run: node tests/browser/policies.cjs   (needs Playwright and esbuild)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8188; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'pol-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', `import { createRoot } from 'react-dom/client'; import ContentPanel from '@/components/admin/ContentPanel';
createRoot(document.getElementById('root')!).render(<div className="mx-auto max-w-3xl p-4"><ContentPanel /></div>);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error',
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  w('site.css', await buildCss([path.join(root, 'src/components/admin/ContentPanel.tsx'), path.join(root, 'src/components/admin/ui.tsx')]));
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b;color:#e4e4e7"><div id=root></div><script src=/entry.js></script></body></html>');
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = /\.(js|css)$/.test(u) ? u.slice(1) : 'index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(path.join(OUT, f))); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = []; let saved = null;
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  const base = { reviews: [], prices: [], faqs: [], guides: [], packages: [], remote: { enabled: true, intro: '' }, promise: { enabled: false, title: 'Our repair promise', intro: '', points: [] }, stats: [], policies: { warranty: '', refunds: '', other: '', updated: '' }, local: { mapsUrl: '', reviewUrl: '', areas: 'Kigo', directions: '', showMap: true } };
  await p.route('**/api/admin', async (route) => { const body = JSON.parse(route.request().postData() || '{}');
    if (body.action === 'content.get') return route.fulfill({ json: { content: base } });
    if (body.action === 'content.save') { saved = body.content; return route.fulfill({ json: { content: body.content } }); }
    return route.fulfill({ json: {} }); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('button');
  await p.getByRole('button', { name: /^Policies$/ }).click();
  ok('Policies tab shows three text boxes', (await p.locator('textarea').count()) === 3);
  ok('no sideways scroll at 390px', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('empty policies explain the fallback', /stated in each quote/.test(await p.textContent('body')));
  const tas = p.locator('textarea');
  await tas.nth(0).fill('Thirty days on parts.\n\nNot water damage.'); await tas.nth(1).fill('Within 7 days if unused.');
  ok('date line appears after editing', new RegExp(new Date().toISOString().slice(0, 10)).test(await p.textContent('body')));
  await p.getByRole('button', { name: /^Save/ }).first().click(); await p.waitForTimeout(300);
  ok('save sends the words as typed', saved && saved.policies.warranty === 'Thirty days on parts.\n\nNot water damage.' && saved.policies.refunds === 'Within 7 days if unused.');
  ok("save stamps today's date and keeps other content", saved.policies.updated === new Date().toISOString().slice(0, 10) && saved.local.areas === 'Kigo' && saved.remote.enabled === true);
  ok('the saved notice shows', /Saved/.test(await p.textContent('body')));
  const long = 'x'.repeat(1500); await tas.nth(0).fill(long); ok('warranty box stops at 1200 characters', (await tas.nth(0).inputValue()).length === 1200);
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 200));
  await p.screenshot({ path: '/tmp/policies.png' });
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\npolicies browser: all passed'); process.exit(fail ? 1 : 0);
})();
