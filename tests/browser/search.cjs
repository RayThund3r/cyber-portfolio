// Real-browser check of the Search page layout (SearchView) at phone width with the REAL ranking code: popular searches, results, "some words" notice,
// nothing-found card, submitting the form goes to /search?q=..., no sideways scroll, big tap targets, no errors.
// Run: node tests/browser/search.cjs   (needs Playwright and esbuild)
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8189; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'srch-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', `import { createRoot } from 'react-dom/client'; import SearchView from '@/components/site/SearchView'; import { buildDocs, queryOf, search } from '@/lib/siteSearch'; import { allGuides } from '@/lib/builtinGuides';
const q = queryOf(new URLSearchParams(location.search).get('q'));
const docs = buildDocs({ marketplace: false, prices: [{ id: 'p1', group: 'Repairs', name: 'Phone screen replacement', from: 80000, to: 250000, note: 'Original and copy', shown: true }], faqs: [{ id: 'f', q: 'Do you give a warranty?', a: 'Yes.', shown: true }], guides: allGuides([]).map((g) => ({ id: g.id, title: g.title, summary: g.summary, category: g.category })) });
createRoot(document.getElementById('root')!).render(<SearchView q={q} res={q ? search(q, docs) : null} />);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error', alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  w('site.css', await buildCss([path.join(root, 'src/components/site/SearchView.tsx')]));
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b;color:#e4e4e7"><div id=root></div><script src=/entry.js></script></body></html>');
  const seen = []; const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; seen.push(q.url); const f = /\.(js|css)$/.test(u) ? u.slice(1) : 'index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(path.join(OUT, f))); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const open = async (url) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = []; p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await p.goto(`http://localhost:${PORT}${url}`); await p.waitForSelector('h1'); return { ctx, p, errs }; };
  let { ctx, p, errs } = await open('/search');
  ok('empty page shows popular searches as links', (await p.locator('a[href^="/search?q="]').count()) >= 5);
  ok('no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('search box has a label and the button is at least 44px tall', (await p.locator('label[for=q]').count()) === 1 && (await p.locator('button[type=submit]').evaluate((e) => e.getBoundingClientRect().height)) >= 44);
  await p.fill('#q', 'screen'); await Promise.all([p.waitForURL(/q=screen/), p.press('#q', 'Enter')]);
  ok('submitting goes to /search?q=screen', /\/search\?q=screen/.test(p.url()));
  await p.waitForSelector('ul li'); const first = await p.locator('ul li').first().textContent();
  ok('results list renders with the matching entries', (await p.locator('ul li').count()) >= 2 && /screen/i.test(first), first.slice(0, 60));
  ok('a price result shows its range', /UGX 80,000 to UGX 250,000/.test(await p.textContent('body')));
  ok('result links are large enough to tap', (await p.locator('ul li a').first().evaluate((e) => e.getBoundingClientRect().height)) >= 44);
  ok('the box keeps the typed query', (await p.inputValue('#q')) === 'screen');
  await p.screenshot({ path: '/tmp/search-results.png' }); await ctx.close();
  ({ ctx, p, errs } = await open('/search?q=screen%20zebra')); ok('some-words notice is shown', /match some of them/.test(await p.textContent('body'))); await ctx.close();
  ({ ctx, p, errs } = await open('/search?q=zzzzqq')); ok('nothing-found card with a way out', /Nothing found for/.test(await p.textContent('body')) && (await p.locator('a[href="/contact"]').count()) === 1); await ctx.close();
  ({ ctx, p, errs } = await open('/search?q=' + encodeURIComponent('<img src=x onerror=alert(1)>'))); ok('markup in the query is shown as text, never run', (await p.locator('img[src="x"]').count()) === 0 && errs.length === 0); await ctx.close();
  ok('no browser errors on the normal pages', errs.length === 0, errs.join(' | ').slice(0, 160));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nsearch browser: all passed'); process.exit(fail ? 1 : 0);
})();
