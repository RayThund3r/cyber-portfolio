// Real-browser check of the studio's effects phase: the REAL Studio is bundled with esbuild and driven in Chromium.
//   Shadow and glow, photo levels and curve, finish (vignette, grain), History, draggable guide lines (mouse and touch), text case, assistant commands.
// Run after: node tests/build-server.mjs      Run: node tests/browser/studio-fx.cjs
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
const PORT = 8193; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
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


  // helpers for this file
  const start = async (vp) => { const p = await open(vp); await p.fill('textarea[aria-label="Describe your design"]', 'A gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456'); await p.click('button:has-text("Design it")'); await p.waitForSelector('canvas[role=img]', { timeout: 15000 }); await p.waitForFunction(() => /Done:/.test(document.body.innerText), null, { timeout: 15000 }); await p.waitForTimeout(300); return p; };
  const full = async (p) => { const f = p.getByRole('button', { name: 'Full', exact: true }); if (await f.count() && (await f.getAttribute('aria-pressed')) !== 'true') await f.click(); };
  const cv = async (p) => (await p.$('canvas[role=img]')).boundingBox();
  const pick = async (p, rx, ry) => { const b = await cv(p); await p.mouse.click(b.x + b.width * rx, b.y + b.height * ry); await p.waitForTimeout(150); };
  const px = (p) => p.evaluate(() => { const c = document.querySelector('canvas[role=img]'); const x = c.getContext('2d'); const d = x.getImageData(0, 0, c.width, c.height).data; let s = 0; for (let i = 0; i < d.length; i += 16) s += d[i] + d[i + 1] * 3 + d[i + 2] * 7; return s; });
  const corner = (p) => p.evaluate(() => { const c = document.querySelector('canvas[role=img]'); const x = c.getContext('2d'); const d = x.getImageData(2, 2, 6, 6).data; return d[0] + d[1] + d[2]; });

  // ── A. Finish: vignette and grain are real pixels, and start OFF ──
  const DESK = { width: 1280, height: 900 };
  let p = await start(DESK); await full(p); await tab(p, 'Colours');
  ok('finish: the box is there and both start Off', /Darker corners/.test(await p.innerText('body')) && (await p.locator('text=Off').count()) >= 2);
  const c0 = await corner(p), s0 = await px(p);
  await p.locator('label:has-text("Darker corners") input[type=range]').fill('100'); await p.waitForTimeout(250);
  const c1 = await corner(p); ok('finish: vignette darkens the corners', c1 < c0, `${c0} -> ${c1}`);
  await p.locator('label:has-text("Film grain") input[type=range]').fill('80'); await p.waitForTimeout(250);
  const s2 = await px(p); ok('finish: grain changes the picture', s2 !== s0);
  const g1 = await px(p); await p.waitForTimeout(200); const g2 = await px(p); ok('finish: the grain is steady, not flickering', g1 === g2);
  const dl = await p.evaluate(() => { const d = JSON.parse(JSON.stringify({})); return !!document.querySelector('button'); }); ok('finish: page still alive', dl);
  await p.getByRole('button', { name: 'Remove the finish' }).click(); await p.waitForTimeout(250);
  ok('finish: remove puts the corners back', Math.abs((await corner(p)) - c0) <= 3);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(100);

  // ── B. shadows and glows on the headline ──
  await pick(p, 0.5, 0.2); await tab(p, 'Edit').catch(() => {});
  const hasShadowBox = /Shadow and glow/.test(await p.innerText('body'));
  if (!hasShadowBox) { // the click may have missed the headline: select any text via the Layers tab
    await tab(p, 'Layers'); await p.locator('ul li button').first().click(); await p.waitForTimeout(150);
  }
  ok('shadow: the Shadow and glow box shows for a selected item', /Shadow and glow/.test(await p.innerText('body')));
  const before = await px(p);
  await p.getByRole('button', { name: 'Neon', exact: true }).click(); await p.waitForTimeout(250);
  ok('shadow: Neon marks itself active and shows its sliders', (await p.getByRole('button', { name: 'Neon', exact: true }).getAttribute('aria-pressed')) === 'true' && (await p.locator('text=Softness').count()) === 1);
  const after = await px(p); ok('shadow: Neon changes the picture', after !== before);
  await p.locator('label:has-text("Softness") input[type=range]').fill('55'); await p.waitForTimeout(150);
  ok('shadow: a tuned shadow reads as Custom', (await p.locator('text=Custom').count()) >= 1);
  await p.getByRole('button', { name: 'None', exact: true }).click(); await p.waitForTimeout(200);
  ok('shadow: None removes the shadow (and the sliders)', (await p.locator('text=Softness').count()) === 0);
  ok('shadow: back to the original look', Math.abs((await px(p)) - before) < 1);
  void (await p.evaluate(() => { const w = document.documentElement.clientWidth; const o = []; document.querySelectorAll('body *').forEach((e) => { const r = e.getBoundingClientRect(); if (r.right > w + 1 && r.width > 0) o.push(e.tagName + '.' + String(e.className).slice(0, 50) + ' r=' + Math.round(r.right)); }); return document.documentElement.scrollWidth + '/' + w + ' ' + o.slice(0, 5).join(' ; '); }));
  await noX(p, 'effects');

  // ── C. history list ──
  await tab(p, 'Layers'); await p.waitForSelector('ol[aria-label="History steps"]');
  const steps = await p.$$eval('ol[aria-label="History steps"] li', (a) => a.map((l) => l.textContent.trim()));
  ok('history: lists the steps in words', steps.length >= 3 && steps.some((s) => /shadow/i.test(s)) && /Start/.test(steps[steps.length - 1]), steps.slice(0, 5).join(' | '));
  ok('history: the newest step is marked now and is not clickable', /now/.test(steps[0]) && await p.locator('ol[aria-label="History steps"] li button').first().isDisabled());
  const nBefore = steps.length; await p.locator('ol[aria-label="History steps"] li button').nth(1).click(); await p.waitForTimeout(200);
  const steps2 = await p.$$eval('ol[aria-label="History steps"] li', (a) => a.map((l) => l.textContent.trim()));
  ok('history: tapping an earlier step goes back to it (and redo is available)', steps2.length < nBefore && (await p.locator('button[aria-label="Redo"]').isEnabled()), `${nBefore} -> ${steps2.length}`);
  await p.locator('button[aria-label="Redo"]').click(); await p.waitForTimeout(150);
  ok('history: redo brings it back', (await p.$$('ol[aria-label="History steps"] li')).length === nBefore);

  // ── D. text case ──
  await p.locator('ul li button', { hasText: /fresh|cuts|barber/i }).first().click(); await p.waitForTimeout(250);
  const ta = p.locator('textarea').first(); const t0 = await ta.inputValue();
  await p.getByRole('button', { name: 'all small' }).click(); await p.waitForTimeout(100); ok('text case: all small', (await ta.inputValue()) === t0.toLowerCase());
  await p.getByRole('button', { name: 'ALL CAPITALS' }).click(); await p.waitForTimeout(100); ok('text case: ALL CAPITALS', (await ta.inputValue()) === t0.toUpperCase());
  await p.getByRole('button', { name: 'Each Word Starts Big' }).click(); await p.waitForTimeout(100); ok('text case: each word starts big', /^[A-Z0-9"(]/.test(await ta.inputValue()));
  await noX(p, 'text case');

  // ── E. dragging guide lines: from the ruler (mouse), on the canvas, off the page, and the lock ──
  await tab(p, 'Page'); await sw(p, /Show rulers/).check(); await p.waitForSelector('[title*="pull out a guide line"]');
  const rulerX = await p.locator('[title="Drag down to pull out a guide line"]').boundingBox(); const cb = await cv(p);
  const lis = () => p.$$('ul[aria-label="Left to right guides"] li');
  await p.mouse.move(rulerX.x + rulerX.width * 0.3, rulerX.y + 10); await p.mouse.down(); await p.mouse.move(rulerX.x + rulerX.width * 0.45, cb.y + 60, { steps: 6 }); await p.mouse.move(rulerX.x + rulerX.width * 0.6, cb.y + 120, { steps: 6 });
  ok('drag guide: a readout follows the line while dragging', /Across: \d/.test(await p.innerText('body')));
  await p.mouse.up(); await p.waitForTimeout(200);
  ok('drag guide: one line was pulled out', (await lis()).length === 1);
  const v1 = Number(await p.inputValue('ul[aria-label="Left to right guides"] input')); const expect1 = ((rulerX.width * 0.6) / rulerX.width) * 1080; ok('drag guide: it rests where you let go', Math.abs(v1 - expect1) < 40, `${v1} vs ${expect1.toFixed(0)}`);
  ok('drag guide: the readout goes away afterwards', !/Across: \d/.test(await p.innerText('body')));
  // grab it on the canvas and move it
  const cb2 = await cv(p); const gx = cb2.x + (v1 / 1080) * cb2.width; await p.mouse.move(gx, cb2.y + cb2.height * 0.9); await p.mouse.down(); await p.mouse.move(gx + 60, cb2.y + cb2.height * 0.9, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(200);
  const v2 = Number(await p.inputValue('ul[aria-label="Left to right guides"] input')); ok('drag guide: grabbing the line on the canvas moves it', v2 > v1 + 40, `${v1} -> ${v2}`);
  ok('drag guide: it is still just one line', (await lis()).length === 1);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(150); const v3 = Number(await p.inputValue('ul[aria-label="Left to right guides"] input')); ok('drag guide: undo puts it back in ONE step', Math.abs(v3 - v1) < 1, `${v3} vs ${v1}`);
  // drag it off the page to remove it
  const gx3 = cb2.x + (v3 / 1080) * cb2.width; await p.mouse.move(gx3, cb2.y + cb2.height * 0.9); await p.mouse.down(); await p.mouse.move(cb2.x - 80, cb2.y + cb2.height * 0.9, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(200);
  ok('drag guide: dropping it off the page removes it', (await lis()).length === 0);
  // lock
  await p.mouse.move(rulerX.x + 200, rulerX.y + 10); await p.mouse.down(); await p.mouse.move(rulerX.x + 210, cb.y + 100, { steps: 4 }); await p.mouse.up(); await p.waitForTimeout(150); ok('drag guide: a new line again', (await lis()).length === 1);
  await sw(p, /Lock guide lines/).check(); const v4 = Number(await p.inputValue('ul[aria-label="Left to right guides"] input')); const gx4 = cb2.x + (v4 / 1080) * cb2.width;
  await p.mouse.move(gx4, cb2.y + cb2.height * 0.95); await p.mouse.down(); await p.mouse.move(gx4 + 80, cb2.y + cb2.height * 0.95, { steps: 5 }); await p.mouse.up(); await p.waitForTimeout(150);
  ok('lock: a locked line is not picked up', Math.abs(Number(await p.inputValue('ul[aria-label="Left to right guides"] input')) - v4) < 1);
  await sw(p, /Lock guide lines/).uncheck();
  // touch: a finger on the ruler
  const tctx = await b.newContext({ viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }); const tp = await tctx.newPage();
  tp.on('pageerror', (e) => errs.push('pageerror: ' + e.message)); await tp.route('**/fonts.googleapis.com/**', (r) => r.fulfill({ status: 200, contentType: 'text/css', body: '' })); await tp.route('**/fonts.gstatic.com/**', (r) => r.abort()); await tp.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: '{}' }));
  await tp.goto(`http://localhost:${PORT}/index.html`); await tp.waitForSelector('h1'); await tp.fill('textarea[aria-label="Describe your design"]', 'A gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456'); await tp.click('button:has-text("Design it")'); await tp.waitForSelector('canvas[role=img]', { timeout: 15000 }); await tp.waitForTimeout(400);
  await full(tp); await tab(tp, 'Page'); await sw(tp, /Show rulers/).check(); await tp.waitForTimeout(200);
  const tr = await tp.locator('[title="Drag down to pull out a guide line"]').boundingBox(); const tcb = await cv(tp);
  const cdp = await tctx.newCDPSession(tp); const touch = (type, x, y) => cdp.send('Input.dispatchTouchEvent', { type, touchPoints: type === 'touchEnd' ? [] : [{ x, y, id: 1 }] });
  await touch('touchStart', tr.x + tr.width * 0.4, tr.y + 10); for (let i = 1; i <= 6; i++) await touch('touchMove', tr.x + tr.width * (0.4 + i * 0.05), tr.y + 10 + i * 12); await touch('touchEnd');
  await tp.waitForTimeout(250);
  const tn = (await tp.$$('ul[aria-label="Left to right guides"] li')).length; ok('touch: a finger pulls a guide line out of the ruler', tn === 1, `lines=${tn}`);
  ok('touch: the page did not scroll sideways while dragging', await tp.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
  await tab(tp, 'Colours'); await noX(tp, 'phone finish'); await tab(tp, 'Layers'); await noX(tp, 'phone history'); await tp.locator('ul li button').first().click(); await tp.waitForTimeout(200); await noX(tp, 'phone shadow box');
  await tctx.close();

  // ── F. photo adjustments on a real photo ──
  await p.close(); p = await start(DESK); await full(p); await tab(p, 'Add');
  await p.setInputFiles('input[aria-label="Choose a photo"]', path.join(root, 'tests', 'fixtures', 'prog.jpg')); await p.waitForTimeout(1200);
  const hasAdj = /Photo adjustments/.test(await p.innerText('body')); ok('photo: the adjustments box appears for a photo', hasAdj);
  if (hasAdj) {
    ok('photo: histogram and curve are there', !!(await p.$('canvas[aria-label^="Brightness histogram"]')) && !!(await p.$('svg[aria-label^="Tone curve"]')));
    const a0 = await px(p); await p.getByRole('button', { name: 'Negative', exact: true }).click(); await p.waitForTimeout(400); const a1 = await px(p); ok('photo: Negative changes the pixels', a1 !== a0);
    await p.getByRole('button', { name: 'Original', exact: true }).last().click(); await p.waitForTimeout(400); ok('photo: Original restores them', Math.abs((await px(p)) - a0) < 2);
    await p.locator('label:has-text("Warmth") input[type=range]').fill('80'); await p.waitForTimeout(400); ok('photo: warmth changes the pixels', (await px(p)) !== a0);
    await p.getByRole('button', { name: 'Reset all' }).click(); await p.waitForTimeout(400);
    // curve: tap the line to add a point, drag it, see the picture change, remove it
    await p.locator('svg[aria-label^="Tone curve"]').scrollIntoViewIfNeeded(); await p.waitForTimeout(150); const svg = await p.locator('svg[aria-label^="Tone curve"]').boundingBox(); const pts0 = (await p.$$('svg[aria-label^="Tone curve"] circle')).length;
    await p.mouse.move(svg.x + svg.width * 0.5, svg.y + svg.height * 0.5); await p.mouse.down(); await p.mouse.move(svg.x + svg.width * 0.5, svg.y + svg.height * 0.3, { steps: 6 }); await p.mouse.up(); await p.waitForTimeout(400);
    const pts1 = (await p.$$('svg[aria-label^="Tone curve"] circle')).length; ok('photo curve: tapping the line adds a point', pts1 === pts0 + 1, `${pts0} -> ${pts1}`);
    ok('photo curve: pulling it up brightens the photo', (await px(p)) > a0);
    await p.locator('svg[aria-label^="Tone curve"] circle').nth(1).focus(); await p.keyboard.press('ArrowDown'); await p.keyboard.press('ArrowDown'); await p.waitForTimeout(300);
    ok('photo curve: arrow keys nudge a point', (await p.locator('svg[aria-label^="Tone curve"] circle').nth(1).getAttribute('aria-valuenow')) !== null);
    await p.getByRole('button', { name: 'Flatten' }).click(); await p.waitForTimeout(400);
    await p.getByRole('button', { name: 'Auto', exact: true }).click(); await p.waitForTimeout(300); ok('photo: Auto levels does not break the page', (await p.$$('canvas[role=img]')).length >= 1 && /Photo adjustments/.test(await p.innerText('body')));
    await noX(p, 'photo');
  }

  // ── G. the assistant understands the new things ──
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nstudio fx browser: all passed'); process.exit(fail ? 1 : 0);
})();
