// Real-browser check of the Privacy and Terms layout (LegalPage) at phone width: no sideways scroll, contents links jump to real sections,
// every section has a heading, tap targets are usable, and the page text carries no placeholder. Bundles the REAL LegalPage with the REAL text builders.
// Run: node tests/browser/legal.cjs   (needs Playwright and esbuild)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8187; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'legal-'));
const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', `import { createRoot } from 'react-dom/client';
import LegalPage from '@/components/site/LegalPage';
import { privacySections, privacySummary, termsSections, longDate, PRIVACY_UPDATED } from '@/lib/legal';
const c = { name: 'Acme Repairs', email: 'hello@acme.test', place: 'Gulu, Uganda', marketplace: true };
const which = location.pathname === '/terms';
const Chrome = ({ children }: any) => <><header id="hdr">Menu</header><div id="fab" className="fixed bottom-2 right-2">Chat</div>{children}<div data-print="doc" id="lk"><a id="ext" href="https://example.test/a">Example</a><a id="loc" href="#top">Top</a></div><footer id="ftr">Footer</footer></>;
createRoot(document.getElementById('root')!).render(<Chrome>{which
  ? <LegalPage title="Terms and policies" updated={longDate(PRIVACY_UPDATED)} intro="How Acme Repairs works with customers." sections={termsSections(c, { warranty: 'Thirty days on parts.\\n\\nNot water damage.', refunds: '', other: '', updated: '' })} other={{ href: '/privacy', label: 'Privacy notice' }} />
  : <LegalPage title="Privacy notice" updated={longDate(PRIVACY_UPDATED)} intro="Based in Gulu, Uganda." summary={privacySummary()} sections={privacySections(c)} other={{ href: '/terms', label: 'Terms' }} />}</Chrome>);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"production"' }, logLevel: 'error',
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  const g = fs.readFileSync(path.join(root, 'src/app/globals.css'), 'utf8'); const printCss = g.slice(g.indexOf('@media print {'), g.indexOf('[data-magnetic]'));
  w('site.css', (await buildCss([path.join(root, 'src/components/site/LegalPage.tsx'), path.join(OUT, 'entry.tsx')])) + '\n' + printCss);
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b"><div id=root></div><script src=/entry.js></script></body></html>');
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = /\.(js|css)$/.test(u) ? u.slice(1) : 'index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(path.join(OUT, f))); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  for (const [route, h1, shot] of [['/privacy', 'Privacy notice', '/tmp/legal-privacy.png'], ['/terms', 'Terms and policies', '/tmp/legal-terms.png']]) {
    const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
    await p.goto(`http://localhost:${PORT}${route}`); await p.waitForSelector('h1');
    ok(`${route}: heading renders`, (await p.textContent('h1')) === h1);
    ok(`${route}: no sideways scroll at 390px`, await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
    const secs = await p.$$eval('section[id]', (s) => s.map((x) => ({ id: x.id, h: !!x.querySelector('h2') })));
    const links = await p.$$eval('nav[aria-label="Contents"] a', (a) => a.map((x) => x.getAttribute('href').slice(1)));
    ok(`${route}: every section has an h2 and a contents link`, secs.length >= 8 && secs.every((s) => s.h) && secs.every((s) => links.includes(s.id)) && links.length === secs.length, `${secs.length} sections`);
    ok(`${route}: contents links all point at a real section`, links.every((id) => secs.some((s) => s.id === id)));
    const last = links[links.length - 1]; const before = await p.evaluate(() => scrollY); await p.click(`nav[aria-label="Contents"] a[href="#${last}"]`); await p.waitForTimeout(900);
    ok(`${route}: tapping a contents link scrolls to it`, await p.evaluate((id) => { const r = document.getElementById(id).getBoundingClientRect(); return r.top < innerHeight && r.bottom > 0; }, last), JSON.stringify({ before, after: await p.evaluate(() => scrollY), hash: await p.evaluate(() => location.hash) }));
    const tiny = await p.$$eval('nav[aria-label="Contents"] a', (a) => a.filter((x) => { const r = x.getBoundingClientRect(); return r.height < 40; }).length);
    ok(`${route}: links are not tiny`, tiny === 0, String(tiny));
    const body = await p.textContent('body'); ok(`${route}: no placeholder wording on the page`, !/replace with|lorem|TODO|undefined|\[object/i.test(body));
    ok(`${route}: no browser errors`, errs.length === 0, errs.join(' | ').slice(0, 160));
    if (route === '/terms') ok('/terms: the owner warranty words show as separate paragraphs', /Thirty days on parts\./.test(body) && /Not water damage\./.test(body) && /Software and digital products/.test(body));
    await p.evaluate(() => scrollTo(0, 0)); await p.screenshot({ path: shot, fullPage: false }); await ctx.close();
  }
  {
    const ctx = await b.newContext({ viewport: { width: 794, height: 1123 } }); const p = await ctx.newPage(); await p.goto(`http://localhost:${PORT}/terms`); await p.waitForSelector('h1');
    const disp = (sel) => p.evaluate((q) => getComputedStyle(document.querySelector(q)).display, sel);
    ok('screen: menu, chat button and footer are visible', (await disp('#hdr')) !== 'none' && (await disp('#fab')) !== 'none' && (await disp('#ftr')) !== 'none');
    await p.emulateMedia({ media: 'print' });
    ok('print: menu, floating chat button and footer are hidden', (await disp('#hdr')) === 'none' && (await disp('#fab')) === 'none' && (await disp('#ftr')) === 'none');
    const col = await p.evaluate(() => { const h = getComputedStyle(document.querySelector('h1')); return { c: h.color, bg: getComputedStyle(document.body).backgroundColor }; });
    ok('print: dark page becomes dark text on white paper', col.bg === 'rgb(255, 255, 255)' && /^rgb\((17|0), (17|0), (17|0)\)$/.test(col.c), JSON.stringify(col));
    ok('print: web links spell out their address, in-page links do not', (await p.evaluate(() => getComputedStyle(document.querySelector('#ext'), '::after').content)).includes('https://example.test/a') && (await p.evaluate(() => getComputedStyle(document.querySelector('#loc'), '::after').content)) === '""');
    await ctx.close();
  }
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nlegal browser: all passed'); process.exit(fail ? 1 : 0);
})();
