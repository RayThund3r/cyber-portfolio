// Real-browser check of the Admin picture library: mounts the REAL PortfolioPanel against a stubbed /api/admin, uploads a picture (shrunk in the browser),
// picks it as a project's main picture, saves, and checks the payloads and that everything fits a 390px phone. Run: node tests/browser/media.cjs
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('need ' + n); };
const esbuild = find('esbuild');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8189; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'med-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
const PNG1 = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==', 'base64');
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', `import { createRoot } from 'react-dom/client'; import PortfolioPanel from '@/components/admin/PortfolioPanel';
createRoot(document.getElementById('root')!).render(<div className="mx-auto max-w-3xl p-4"><PortfolioPanel /></div>);`);
(async () => {
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error',
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"production"}};' } });
  w('site.css', await buildCss([path.join(root, 'src/components/admin/PortfolioPanel.tsx'), path.join(root, 'src/components/admin/MediaPanel.tsx'), path.join(root, 'src/components/admin/ui.tsx')]));
  w('index.html', '<!doctype html><html><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href=/site.css></head><body style="background:#09090b;color:#e4e4e7"><div id=root></div><script src=/entry.js></script></body></html>');
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0]; const f = /\.(js|css)$/.test(u) ? u.slice(1) : 'index.html'; r.writeHead(200, { 'Content-Type': f.endsWith('.js') ? 'application/javascript' : f.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(path.join(OUT, f))); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2 }); const p = await ctx.newPage(); const errs = []; let uploaded = null, savedProject = null; const items = [];
  p.on('pageerror', (e) => errs.push(String(e))); p.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await p.route('**/media/*', (route) => route.fulfill({ body: PNG1, contentType: 'image/png' }));
  await p.route('**/api/admin', async (route) => { const body = JSON.parse(route.request().postData() || '{}');
    if (body.action === 'projects') return route.fulfill({ json: { projects: [] } });
    if (body.action === 'media.list') return route.fulfill({ json: { items, totalBytes: items.reduce((a, m) => a + m.bytes, 0), limits: { items: 300, bytes: 80 * 1048576, item: 716800 } } });
    if (body.action === 'media.upload') { uploaded = body; const m = { id: 'abcdef0123', name: String(body.name).replace(/\.[a-z]+$/i, ''), mime: body.mime, bytes: 120, createdAt: new Date().toISOString(), url: '/media/abcdef0123.png' }; items.push(m); return route.fulfill({ json: { item: m, url: m.url } }); }
    if (body.action === 'media.delete') { items.length = 0; return route.fulfill({ json: {} }); }
    if (body.action === 'project.save') { savedProject = body.project; return route.fulfill({ json: { projects: [{ ...body.project, id: 'p1' }] } }); }
    return route.fulfill({ json: {} }); });
  await p.goto(`http://localhost:${PORT}/`); await p.waitForSelector('button');
  await p.getByRole('button', { name: /Picture library/ }).click();
  ok('the library opens with an empty state and an upload button', /No pictures yet/.test(await p.textContent('body')) && (await p.getByRole('button', { name: /Choose pictures/ }).count()) === 1);
  ok('no sideways scroll at 390px', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.locator('input[type=file]').setInputFiles({ name: 'Shop front.png', mimeType: 'image/png', buffer: PNG1 });
  await p.waitForSelector('img[alt="Shop front"]');
  ok('upload sends a name, a picture type and base64 data (the picture is shrunk in the browser)', uploaded && uploaded.name === 'Shop front.png' && /^image\/(png|jpeg)$/.test(uploaded.mime) && /^[A-Za-z0-9+/]+={0,2}$/.test(uploaded.data));
  ok('the new picture appears with its name and size', /Shop front/.test(await p.innerHTML('body')) && /1 of 300 pictures/.test(await p.textContent('body')));
  if (process.env.SHOT2) await p.screenshot({ path: process.env.SHOT2, fullPage: true });
  ok('no sideways scroll with a picture in the grid', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await p.getByRole('button', { name: /Hide pictures/ }).click();
  await p.getByRole('button', { name: /New project/ }).click();
  await p.getByLabel(/Choose from the picture library/).click(); await p.getByRole('button', { name: /^Use$/ }).first().waitFor();
  ok('choosing a main picture opens the chooser with a Use button', (await p.getByRole('button', { name: /^Use$/ }).count()) === 1);
  if (process.env.SHOT3) await p.screenshot({ path: process.env.SHOT3, fullPage: true });
  await p.getByRole('button', { name: /^Use$/ }).click();
  ok('picking it fills the main image link', (await p.locator('input[placeholder^="https"]').first().inputValue()) === '/media/abcdef0123.png');
  await p.getByRole('button', { name: /Add from the library/ }).click(); await p.getByRole('button', { name: /^Use$/ }).click();
  ok('adding to the gallery appends the link on its own line', (await p.locator('textarea').nth(1).inputValue()) === '/media/abcdef0123.png');
  await p.locator('input').first().fill('Shop sign'); await p.getByRole('button', { name: /Save project/ }).click(); await p.waitForTimeout(300);
  ok('the saved project carries both /media links', savedProject && savedProject.image === '/media/abcdef0123.png' && savedProject.gallery[0] === '/media/abcdef0123.png');
  await p.screenshot({ path: process.env.SHOT || '/tmp/media-form.png', fullPage: true });
  ok('no sideways scroll on the project form', await p.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 200));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nmedia browser: all passed'); process.exit(fail ? 1 : 0);
})();
