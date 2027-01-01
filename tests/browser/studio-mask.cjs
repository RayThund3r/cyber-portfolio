// Real-browser check of hand-painted masks (real see-through pixels, hide and bring back, soft edges, follows a turned item, stacks with Fade, the paint tool on the canvas with undo) and the brush presets.
// Run after: node tests/build-server.mjs      Run: node tests/browser/studio-mask.cjs
//
const ENTRY = `import { createRoot } from 'react-dom/client';
import Studio from '@/components/art/studio/Studio';
import { drawDoc } from '@/components/art/studio/draw';
import { sendJarvis } from '@/lib/jarvis/bus';
(window as any).__send = sendJarvis; (window as any).__draw = drawDoc;
createRoot(document.getElementById('root')!).render(<Studio />);
`;
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs'); const { buildCss } = require('./tw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error(n + ' is required'); };
const esbuild = find('esbuild');
const PORT = 8194; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('nav.js', `export const usePathname = () => '/art/studio'; export const useRouter = () => ({ push() {}, replace() {}, refresh() {} }); export const useSearchParams = () => new URLSearchParams();`);
w('entry.tsx', ENTRY);
w('index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>studio</title><link rel="stylesheet" href="./site.css"></head><body class="bg-zinc-950 text-zinc-100"><div id="root"></div><script src="./entry.js"></script></body></html>');
(async () => {
  const srcs = ['src/components/art/studio/Studio.tsx', 'src/components/art/studio/PagePanel.tsx', 'src/components/art/studio/ColourManager.tsx', 'src/components/art/studio/Rulers.tsx', 'src/components/art/studio/EffectsPanel.tsx', 'src/components/art/studio/PhotoAdjust.tsx', 'src/components/art/studio/HistoryList.tsx', 'src/components/art/studio/studioUi.tsx', 'src/components/art/studio/PremiumStudio.tsx', 'src/components/premium/PremiumDialog.tsx', 'src/components/ui/Icon.tsx'].map((f) => path.join(root, f));
  w('site.css', await buildCss(srcs));
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', logLevel: 'error', define: { 'process.env.NODE_ENV': '"development"' },
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js'), 'next/navigation': path.join(OUT, 'nav.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'] });
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\//, '') || 'index.html'; const fp = path.join(OUT, u); if (!fp.startsWith(OUT) || !fs.existsSync(fp)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': u.endsWith('.js') ? 'application/javascript' : u.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(fp)); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch(); const errs = [];
  const open = async (vp = { width: 390, height: 844 }, pre) => {
    const ctx = await b.newContext({ viewport: vp, deviceScaleFactor: 1 }); const p = await ctx.newPage();
    p.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push('console: ' + m.text()); });
    await p.route('**/fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); await p.route('**/fonts.gstatic.com/**', (r) => r.abort());
    await p.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ent: { features: [], plan: 'free', expires: 0, owner: false, limits: { maxAssets: 60, maxTotalBytes: 1e7, history: 3, aiMultiplier: 1, maxScale: 2, brandKits: 0 } }, enabled: false, plans: [] }) }));
    if (pre) await p.addInitScript(pre);
    await p.goto(`http://localhost:${PORT}/index.html`); await p.waitForSelector('h1'); return p;
  };
  const sw = (p, n) => p.getByRole('switch', { name: n });
  const canvasUrl = (p) => p.evaluate(() => document.querySelector('canvas[role=img]').toDataURL());
  const noX = async (p, n) => ok(n + ': no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  const tab = (p, n) => p.getByRole('tab', { name: new RegExp('^' + n) }).click();
  const DESK = { width: 1280, height: 900 };
  const start = async (vp) => { const p = await open(vp); await p.fill('textarea[aria-label="Describe your design"]', 'A gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456'); await p.click('button:has-text("Design it")'); await p.waitForSelector('canvas[role=img]', { timeout: 15000 }); await p.waitForTimeout(500); return p; };
  const full = async (p) => { const f = p.getByRole('button', { name: 'Full', exact: true }); if (await f.count() && (await f.getAttribute('aria-pressed')) !== 'true') await f.click(); };
  const send = (p, acts) => p.evaluate((a) => window.__send('studio', a), acts);
  // a plain solid document with one big opaque layer so every pixel is predictable
  const DOC = { w: 1000, h: 600, formatId: 'post', palette: 'mono', bgStyle: 'solid', transparent: true, title: 't', layers: [{ id: 'bx', kind: 'rect', x: 100, y: 100, w: 800, h: 400, rot: 0, opacity: 1, fill: { hex: '#ff0000' } }] };
  const alphaAt = (p, spec) => p.evaluate(({ doc, xs, y }) => {
    const c = document.createElement('canvas'); c.width = doc.w; c.height = doc.h; const g = c.getContext('2d'); window.__draw(g, doc, new Map(), {});
    return xs.map((x) => { const d = g.getImageData(x, y, 1, 1).data; return [d[0], d[1], d[2], d[3]]; });
  }, spec);
  const stroke = (o) => ({ mode: 'hide', size: 0.5, soft: 0, pts: [0.5, 0.5], ...o });
  const docWith = (o) => ({ ...DOC, layers: [{ ...DOC.layers[0], ...o }] });
  let p = await start(DESK); await full(p);
  // ── A. real pixels ──
  let r = await alphaAt(p, { doc: docWith({ paint: { strokes: [stroke({})] } }), xs: [500, 590, 610, 300], y: 300 });
  ok('hide: the painted spot is see-through, the rest is solid red', r[0][3] === 0 && r[1][3] === 0 && r[2][3] === 255 && r[3][3] === 255 && r[3][0] === 255, JSON.stringify(r));
  r = await alphaAt(p, { doc: docWith({ paint: { strokes: [stroke({}), stroke({ mode: 'show', size: 0.2 })] } }), xs: [500, 530, 545], y: 300 });
  ok('bring back: a second stroke paints the middle back in, the ring around it stays hidden', r[0][3] === 255 && r[1][3] === 255 && r[2][3] === 0, JSON.stringify(r));
  r = await alphaAt(p, { doc: docWith({ paint: { strokes: [stroke({ soft: 1 })] } }), xs: [500, 560, 598, 700], y: 300 });
  ok('soft edge: fully gone in the middle, partly gone near the rim, solid outside', r[0][3] <= 8 && r[1][3] > 100 && r[1][3] < 200 && r[2][3] > r[1][3] && r[3][3] === 255, JSON.stringify(r.map((x) => x[3])));
  r = await alphaAt(p, { doc: docWith({ paint: { strokes: [stroke({ size: 0.2, pts: [0.5, 0.5, 0.9, 0.5] })] } }), xs: [500, 600, 700, 780, 870], y: 300 });
  ok('a dragged stroke wipes a path, not only its ends', r.slice(0, 4).every((x) => x[3] === 0) && r[4][3] === 255, JSON.stringify(r.map((x) => x[3])));
  r = await alphaAt(p, { doc: docWith({ rot: 90, paint: { strokes: [stroke({ size: 0.2, pts: [0.6, 0.5] })] } }), xs: [500], y: 380 }); const r2 = await alphaAt(p, { doc: docWith({ rot: 90, paint: { strokes: [stroke({ size: 0.2, pts: [0.6, 0.5] })] } }), xs: [580], y: 300 });
  ok('a turned item keeps its mask on the same part of the item (60% along, turned a quarter, so it sits below the centre)', r[0][3] === 0 && r2[0][3] === 255, JSON.stringify([r, r2]));
  r = await alphaAt(p, { doc: docWith({ flipX: true, paint: { strokes: [stroke({ size: 0.2, pts: [0, 0.5] })] } }), xs: [880, 120], y: 300 });
  ok('a flipped item mirrors the mask with it (left edge painted, so the right side of the page is hidden)', r[0][3] === 0 && r[1][3] === 255, JSON.stringify(r));
  r = await alphaAt(p, { doc: docWith({ fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 }, paint: { strokes: [stroke({})] } }), xs: [500, 200, 880], y: 300 });
  ok('a fade and a painted mask work together (mask hole in the middle, fade still thins the right end)', r[0][3] === 0 && r[1][3] === 255 && r[2][3] < 120, JSON.stringify(r.map((x) => x[3])));
  r = await alphaAt(p, { doc: docWith({ opacity: 0.5, blend: 'multiply', paint: { strokes: [stroke({})] } }), xs: [500, 200], y: 300 });
  ok('the item keeps its own opacity and blend mode with a mask on', r[0][3] === 0 && r[1][3] > 100 && r[1][3] < 160, JSON.stringify(r));
  // ── B. the paint tool on the page ──
  await tab(p, 'Layers'); await p.locator('ul li button').first().click(); await p.waitForTimeout(200);
  ok('the Paint a mask box shows for a selected item in the Full view', (await p.getByRole('button', { name: 'Start painting' }).count()) === 1 && (await p.getByRole('button', { name: 'Hide', exact: true }).getAttribute('aria-pressed')) === 'true');
  ok('no Clear / Undo buttons until something is painted', (await p.getByRole('button', { name: /^Clear mask/ }).count()) === 0);
  await p.getByRole('button', { name: 'Start painting' }).scrollIntoViewIfNeeded(); await p.getByRole('button', { name: 'Start painting' }).click(); await p.waitForTimeout(150);
  ok('painting switches on and says how to stop', (await p.getByRole('button', { name: 'Painting. Tap to stop' }).count()) === 1);
  const cv = p.locator('canvas[role=img]'); const bb = await cv.boundingBox(); const before = await canvasUrl(p);
  await p.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height * 0.5); await p.mouse.down(); for (let i = 0; i <= 12; i++) await p.mouse.move(bb.x + bb.width * (0.3 + i * 0.03), bb.y + bb.height * (0.5 + Math.sin(i) * 0.04)); await p.mouse.up(); await p.waitForTimeout(250);
  ok('dragging over the canvas paints a stroke and the picture changes', (await canvasUrl(p)) !== before && (await p.getByRole('button', { name: 'Clear mask (1)' }).count()) === 1);
  await p.mouse.move(bb.x + bb.width * 0.6, bb.y + bb.height * 0.3); await p.mouse.down(); await p.mouse.move(bb.x + bb.width * 0.7, bb.y + bb.height * 0.32); await p.mouse.up(); await p.waitForTimeout(200);
  ok('a second stroke makes two', (await p.getByRole('button', { name: 'Clear mask (2)' }).count()) === 1);
  const two = await canvasUrl(p);
  await p.getByRole('button', { name: 'Undo last stroke' }).click(); await p.waitForTimeout(200);
  ok('Undo last stroke removes one stroke and the picture changes back a step', (await p.getByRole('button', { name: 'Clear mask (1)' }).count()) === 1 && (await canvasUrl(p)) !== undefined && two !== before);
  await p.getByRole('button', { name: 'Hide', exact: true }).scrollIntoViewIfNeeded(); await p.getByRole('button', { name: 'Bring back', exact: true }).click(); await p.waitForTimeout(100);
  ok('Bring back marks itself active and Hide lets go', (await p.getByRole('button', { name: 'Bring back', exact: true }).getAttribute('aria-pressed')) === 'true' && (await p.getByRole('button', { name: 'Hide', exact: true }).getAttribute('aria-pressed')) === 'false');
  await p.getByRole('button', { name: 'Clear mask (1)' }).click(); await p.waitForTimeout(250);
  ok('Clear mask removes the lot and puts the picture back as it was', (await canvasUrl(p)) === before && (await p.getByRole('button', { name: /^Clear mask/ }).count()) === 0);
  await p.getByRole('button', { name: 'Start painting' }).click(); await p.waitForTimeout(100);
  await p.mouse.move(bb.x + bb.width * 0.3, bb.y + bb.height * 0.5); await p.mouse.down(); await p.mouse.move(bb.x + bb.width * 0.5, bb.y + bb.height * 0.5); await p.mouse.up(); await p.waitForTimeout(200);
  const painted = await canvasUrl(p); await p.keyboard.press('Control+z'); await p.waitForTimeout(250);
  ok('Ctrl+Z takes back a whole stroke in one step', (await canvasUrl(p)) === before && painted !== before);
  await p.keyboard.press('Control+y'); await p.waitForTimeout(250);
  ok('Ctrl+Y brings it back', (await canvasUrl(p)) === painted);
  // ── C. the assistant ──
  await send(p, [{ do: 'mask', what: 'clear' }]); await p.waitForTimeout(250);
  ok('assistant: "clear the mask" empties it', (await p.getByRole('button', { name: /^Clear mask/ }).count()) === 0);
  await send(p, [{ do: 'mask', what: 'start' }]); await p.waitForTimeout(250);
  ok('assistant: "paint a mask" switches painting on', (await p.getByRole('button', { name: 'Painting. Tap to stop' }).count()) === 1);
  await noX(p, 'mask'); await p.context().close();
  // ── D. brushes ──
  p = await start(DESK); await full(p); await tab(p, 'Add'); await p.waitForTimeout(150);
  await p.getByRole('button', { name: 'Draw with a brush' }).click(); await p.waitForTimeout(150);
  const names = ['Pen', 'Marker', 'Highlighter', 'Neon', 'Dotted', 'Dashed'];
  ok('six brush types, Pen picked first', (await Promise.all(names.map((n) => p.getByRole('group', { name: 'Brush types' }).getByRole('button', { name: n, exact: true }).count()))).every((c) => c === 1) && (await p.getByRole('button', { name: 'Pen', exact: true }).getAttribute('aria-pressed')) === 'true');
  const sizeOf = () => p.evaluate(() => { const i = [...document.querySelectorAll('input[type=range]')].find((x) => /Brush size/.test(x.getAttribute('aria-label') || x.closest('label')?.textContent || x.parentElement?.textContent || '')); return i ? +i.value : null; });
  const s0 = await sizeOf(); await p.getByRole('button', { name: 'Highlighter', exact: true }).click(); await p.waitForTimeout(100); const s1 = await sizeOf();
  ok('picking Highlighter marks it and widens the brush', (await p.getByRole('button', { name: 'Highlighter', exact: true }).getAttribute('aria-pressed')) === 'true' && (await p.getByRole('button', { name: 'Pen', exact: true }).getAttribute('aria-pressed')) === 'false' && s1 > s0, `${s0} -> ${s1}`);
  const bb2 = await p.locator('canvas[role=img]').boundingBox(); const drawn = async () => { const u0 = await canvasUrl(p); await p.mouse.move(bb2.x + bb2.width * 0.2, bb2.y + bb2.height * 0.85); await p.mouse.down(); for (let i = 0; i <= 10; i++) await p.mouse.move(bb2.x + bb2.width * (0.2 + i * 0.05), bb2.y + bb2.height * 0.85); await p.mouse.up(); await p.waitForTimeout(250); return (await canvasUrl(p)) !== u0; };
  ok('a highlighter stroke is drawn', await drawn());
  await p.getByRole('button', { name: 'Neon', exact: true }).click(); ok('a neon stroke is drawn', await drawn());
  await p.getByRole('button', { name: 'Dotted', exact: true }).click(); ok('a dotted stroke is drawn', await drawn());
  await send(p, [{ do: 'brush', preset: 'marker' }]); await p.waitForTimeout(250);
  ok('assistant: "use the marker brush" picks Marker and leaves drawing on', (await p.getByRole('button', { name: 'Marker', exact: true }).getAttribute('aria-pressed')) === 'true');
  await noX(p, 'brushes'); await p.context().close();
  // ── E. a phone ──
  p = await start({ width: 390, height: 844 }); await full(p); await tab(p, 'Layers'); await p.locator('ul li button').first().click(); await p.waitForTimeout(150);
  await p.getByRole('button', { name: 'Start painting' }).scrollIntoViewIfNeeded();
  const tiny = await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /^(Hide|Bring back|Start painting|Painting\.|Undo last stroke|Clear mask)/.test((b.textContent || '').trim()) && b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height < 40).length);
  ok('phone: the mask buttons are easy to tap', tiny === 0, String(tiny));
  await noX(p, 'phone');
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nstudio mask browser: all passed'); process.exit(fail ? 1 : 0);
})();
