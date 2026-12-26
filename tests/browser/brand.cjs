// Real-browser checks for the builder gallery: (1) every Pro design draws inside a sandboxed thumbnail frame (the "Pro live preview is blank" bug),
// (2) the REAL BrandTray works at phone width. Run after: node tests/build-lib.mjs && node tests/browser/brand.cjs
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); }
const esbuild = find('esbuild'); const B = (n) => require('../.build/' + n + '.js');
const { PRESETS } = B('templates'), { sanitizeConfig } = B('sanitize'), { buildSite } = B('generate'), { thumbHtml, thumbSandbox } = B('thumb');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'brand-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s); const PORT = 8192;
w('entry.tsx', `import { createRoot } from 'react-dom/client'; import { useState } from 'react'; import BrandTray from '@/components/builder/BrandTray';
function App() { const [b, setB] = useState<any>({}); return <div><BrandTray brand={b} onChange={setB} defaultName="Mama Pima Bakery" /><pre id="out">{JSON.stringify(b)}</pre></div>; }
createRoot(document.getElementById('root')!).render(<App />);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error', alias: { '@': path.join(root, 'src') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  w('site.css', await buildCss([path.join(root, 'src/components/builder/BrandTray.tsx')]));
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b;color:#e4e4e7"><div id=root></div><script src=/entry.js></script></body></html>');
  // (1) thumbnails: one page that holds a sandboxed frame per Pro design, built exactly like the gallery does
  const pros = PRESETS.filter((p) => p.config.kind === 'pro'); const frames = pros.map((p) => { const cfg = sanitizeConfig(p.config); const html = thumbHtml('pro', buildSite(cfg, { mode: 'preview', assetSrc: (i) => i }).html); return `<iframe data-id="${p.id}" sandbox="${thumbSandbox('pro')}" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" style="width:360px;height:500px"></iframe>`; });
  const stripped = PRESETS.filter((p) => p.config.kind === 'pro').slice(0, 1).map((p) => { const html = buildSite(sanitizeConfig(p.config), { mode: 'preview', assetSrc: (i) => i }).html.replace(/<script[\s\S]*?<\/script>/gi, ''); return `<iframe data-id="stripped" sandbox="" srcdoc="${html.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" style="width:360px;height:500px"></iframe>`; });
  w('thumbs.html', '<!doctype html><meta charset=utf-8><body>' + frames.join('') + stripped.join(''));
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = u === '/' ? 'index.html' : u.slice(1); const fp = path.join(OUT, f); if (!fs.existsSync(fp)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(fp)); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 1400, height: 900 } }); const p = await ctx.newPage(); await p.goto(`http://localhost:${PORT}/thumbs.html`); await p.waitForTimeout(2500);
  const lens = {}; for (const f of p.frames()) { const el = await f.frameElement().catch(() => null); if (!el) continue; const id = await el.getAttribute('data-id'); lens[id] = await f.evaluate(() => (document.body ? document.body.innerText.trim().length : 0)).catch(() => -1); }
  ok(`all ${pros.length} Pro designs draw real content inside a sandboxed thumbnail frame`, pros.every((x) => lens[x.id] > 200), JSON.stringify(Object.fromEntries(Object.entries(lens).map(([k, v]) => [k.replace('pro-', ''), v]))));
  ok('the same design with its scripts stripped shows only the no-script notice (this is what the old gallery did)', lens.stripped < 200 && lens.stripped * 4 < lens['pro-electronics'], 'stripped=' + lens.stripped + ' vs drawn=' + lens['pro-electronics']);
  await ctx.close();
  // (2) the BrandTray at phone width
  const m = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, hasTouch: true, isMobile: true }); const q = await m.newPage(); const errs = []; q.on('pageerror', (e) => errs.push(String(e))); q.on('console', (x) => x.type() === 'error' && errs.push(x.text()));
  await q.goto(`http://localhost:${PORT}/`); await q.waitForSelector('text=Try your brand'); const out = async () => JSON.parse(await q.textContent('#out'));
  ok('starts closed and unchanged', (await q.getByText('Your business name').count()) === 0 && Object.keys(await out()).length === 0);
  await q.getByRole('button', { name: 'Try your brand' }).click(); await q.waitForSelector('text=Your business name');
  await q.getByPlaceholder('Mama Pima Bakery').fill('Zuri Cakes'); await q.getByRole('button', { name: 'Violet' }).click(); await q.getByRole('button', { name: 'Editorial', exact: true }).click(); await q.getByRole('button', { name: 'Round', exact: true }).click();
  let o = await out(); ok('name, colour, layout and corners reach the preview', o.name === 'Zuri Cakes' && o.accent === '#7c3aed' && o.layout === 'editorial' && o.radius === 'round', JSON.stringify(o));
  ok('chosen options show as pressed', (await q.getByRole('button', { name: 'Violet' }).getAttribute('aria-pressed')) === 'true' && (await q.getByRole('button', { name: 'Editorial', exact: true }).getAttribute('aria-pressed')) === 'true');
  await q.getByRole('button', { name: 'Editorial', exact: true }).click(); o = await out(); ok('tapping a chosen option again clears it', o.layout === undefined && o.name === 'Zuri Cakes');
  const small = await q.evaluate(() => [...document.querySelectorAll('button,input,select')].filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && (r.height < 39 || r.width < 39) && e.textContent !== 'Reset'; }).map((e) => (e.textContent || e.getAttribute('aria-label') || e.tagName).slice(0, 16))); ok('every control is at least 40px tall (thumb friendly)', small.length === 0, small.join(','));
  ok('no sideways scroll at 390px', await q.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
  await q.getByRole('button', { name: 'Reset' }).click(); ok('Reset clears everything', Object.keys(await out()).length === 0);
  ok('no console errors', errs.length === 0, errs.join(' | ')); await b.close(); srv.close(); console.log(fail ? `\n${fail} FAILED` : '\nbrand browser: all passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
