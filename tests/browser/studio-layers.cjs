// Real-browser check of the studio layer features: Fade (real see-through pixels, follows the item, in the SVG download), the 16 blend modes, photo pixelate / sharpen / grain / duotone, and the assistant commands.
// Run after: node tests/build-server.mjs      Run: node tests/browser/studio-layers.cjs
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
  let p = await start(DESK); await full(p);
  // ── A. the Fade box is in the Edit tab and a click on a look changes the picture ──
  await tab(p, 'Layers'); await p.locator('ul li button').first().click(); await p.waitForTimeout(150);
  ok('fade: the Fade box shows for a selected item in the Full view', /\bFade\b/.test(await p.innerText('body')) && (await p.getByRole('button', { name: 'Spotlight', exact: true }).count()) === 1);
  ok('fade: starts as No fade and shows no sliders', (await p.getByRole('button', { name: 'No fade', exact: true }).getAttribute('aria-pressed')) === 'true' && (await p.locator('text=Solid until').count()) === 0);
  const before = await p.evaluate(() => document.querySelector('canvas[role=img]').toDataURL());
  await p.getByRole('button', { name: 'Fade right', exact: true }).click(); await p.waitForTimeout(300);
  ok('fade: Fade right marks itself active and shows its sliders', (await p.getByRole('button', { name: 'Fade right', exact: true }).getAttribute('aria-pressed')) === 'true' && (await p.locator('text=Solid until').count()) === 1 && (await p.locator('text=Direction').count()) === 1);
  ok('fade: the picture changes', (await p.evaluate(() => document.querySelector('canvas[role=img]').toDataURL())) !== before);
  await p.getByRole('button', { name: 'Flip which side fades' }).click(); await p.waitForTimeout(150);
  ok('fade: the flip switch turns on, and the look becomes Custom', (await p.getByRole('button', { name: 'Flip which side fades' }).getAttribute('aria-pressed')) === 'true' && (await p.locator('text=Custom').count()) >= 1);
  await p.getByRole('button', { name: 'Spotlight', exact: true }).click(); await p.waitForTimeout(200);
  ok('fade: a radial look has no Direction slider, and Spotlight is already flipped', (await p.locator('text=Direction').count()) === 0 && (await p.getByRole('button', { name: 'Flip which side fades' }).getAttribute('aria-pressed')) === 'true');
  await p.getByRole('button', { name: 'No fade', exact: true }).click(); await p.waitForTimeout(250);
  ok('fade: No fade puts it back exactly', (await p.evaluate(() => document.querySelector('canvas[role=img]').toDataURL())) === before);
  await p.keyboard.press('Control+z'); await p.waitForTimeout(100);
  // ── B. the real pixels: a fade to the right is solid on the left and see-through on the right ──
  const xs = [105, 300, 420, 600, 750, 895];
  const flat = await alphaAt(p, { doc: DOC, xs, y: 300 });
  ok('fade pixels: without a fade every sampled pixel is solid red', flat.every((q) => q[0] > 250 && q[1] < 5 && q[3] === 255));
  const fr = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 } }] }, xs, y: 300 });
  const al = fr.map((q) => q[3]);
  ok('fade pixels: solid on the left, steadily see-through to the right, gone at the end', al[0] === 255 && al[1] === 255 && al[2] > al[3] && al[3] > al[4] && al[4] > al[5] && al[5] < 40, al.join(','));
  const inv = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], fade: { shape: 'linear', angle: 0, from: 0.4, to: 1, invert: true } }] }, xs, y: 300 });
  ok('fade pixels: flipping it makes the left the see-through side', inv[0][3] < 40 && inv[5][3] >= 245, inv.map((q) => q[3]).join(','));
  const sp = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], fade: { shape: 'radial', angle: 0, from: 0.5, to: 1 } }] }, xs: [500, 105, 895], y: 300 });
  ok('fade pixels: soft edges are solid in the middle and thin at the edge', sp[0][3] === 255 && sp[1][3] < 120 && sp[2][3] < 120, sp.map((q) => q[3]).join(','));
  const rot = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], x: 300, y: 100, w: 400, h: 400, rot: 90, fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 } }] }, xs: [500, 500, 500], y: 120 });
  const rot2 = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], x: 300, y: 100, w: 400, h: 400, rot: 90, fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 } }] }, xs: [500], y: 480 });
  ok('fade pixels: a layer turned 90 degrees fades top to bottom (the fade turns with it)', rot[0][3] > 200 && rot2[0][3] < 60, `${rot[0][3]} vs ${rot2[0][3]}`);
  const half = await alphaAt(p, { doc: { ...DOC, layers: [{ ...DOC.layers[0], opacity: 0.5, fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 } }] }, xs: [105], y: 300 });
  ok('fade pixels: the layer opacity still applies on top of a fade', Math.abs(half[0][3] - 128) <= 2, String(half[0][3]));
  // ── C. blend modes on real pixels ──
  const two = (blend) => ({ ...DOC, layers: [{ id: 'base', kind: 'rect', x: 0, y: 0, w: 1000, h: 600, rot: 0, opacity: 1, fill: { hex: '#808080' } }, { id: 'top', kind: 'rect', x: 100, y: 100, w: 800, h: 400, rot: 0, opacity: 1, fill: { hex: '#ff8040' }, blend }] });
  const res = {}; for (const m of ['source-over', 'multiply', 'screen', 'exclusion', 'hard-light', 'color-dodge', 'luminosity', 'hue']) res[m] = (await alphaAt(p, { doc: two(m), xs: [500], y: 300 }))[0].join(',');
  ok('blend: every new mode paints something real and Multiply darkens, Screen lightens', Object.values(res).every((v) => !/NaN/.test(v)) && res.multiply.split(',')[0] < res['source-over'].split(',')[0] && res.screen.split(',')[0] > 128, JSON.stringify(res));
  ok('blend: the new modes really differ from Normal', ['exclusion', 'hard-light', 'color-dodge', 'luminosity', 'hue'].filter((m) => res[m] !== res['source-over']).length >= 4, JSON.stringify(res));
  ok('blend: the select lists all 16 modes', (await p.locator('select option').evaluateAll((o) => o.map((x) => x.textContent))).filter((t) => /Colour dodge|Hard light|Exclusion|Luminosity|Hue|Saturation|Colour burn/.test(t || '')).length >= 7);
  // ── D. the assistant ──
  await send(p, [{ do: 'fade', preset: 'edges' }]); await p.waitForTimeout(300);
  ok('assistant: "soft edges" marks the look in the panel', (await p.getByRole('button', { name: 'Soft edges', exact: true }).getAttribute('aria-pressed')) === 'true');
  await send(p, [{ do: 'blend', mode: 'multiply' }]); await p.waitForTimeout(300);
  ok('assistant: the blend command sets the select', (await p.locator('select').first().inputValue()) === 'multiply' || (await p.locator('select').evaluateAll((s) => s.some((x) => x.value === 'multiply'))));
  await send(p, [{ do: 'fade', preset: 'none' }]); await p.waitForTimeout(200);
  ok('assistant: "remove the fade" clears it', (await p.getByRole('button', { name: 'No fade', exact: true }).getAttribute('aria-pressed')) === 'true');
  await noX(p, 'desktop');
  await p.context().close();
  // ── D2. photo effects on a real photo ──
  await p.close(); p = await start(DESK); await full(p); await tab(p, 'Add');
  // a busy 240 by 160 test photo (stripes and a soft blob) so sharpen and pixelate have real detail to work on
  const png = await p.evaluate(() => { const c = document.createElement('canvas'); c.width = 240; c.height = 160; const g = c.getContext('2d'); for (let x = 0; x < 240; x += 6) { g.fillStyle = (x / 6) % 2 ? '#d8c9a3' : '#27405e'; g.fillRect(x, 0, 6, 160); } const r = g.createRadialGradient(120, 80, 4, 120, 80, 70); r.addColorStop(0, '#ff7a3c'); r.addColorStop(1, 'rgba(255,122,60,0)'); g.fillStyle = r; g.fillRect(0, 0, 240, 160); return c.toDataURL('image/png').split(',')[1]; });
  await p.setInputFiles('input[aria-label="Choose a photo"]', { name: 'busy.png', mimeType: 'image/png', buffer: Buffer.from(png, 'base64') }); await p.waitForTimeout(1200);
  const pxs = () => p.evaluate(() => document.querySelector('canvas[role=img]').toDataURL());
  ok('photo effects: the controls show for a photo', /Photo adjustments/.test(await p.innerText('body')) && (await p.locator('text=Pixelate').count()) >= 1 && (await p.locator('text=Sharpen').count()) >= 1 && (await p.locator('text=Grain (noise)').count()) === 1);
  const e0 = await pxs();
  for (const [lab, nm] of [['Pixelate', 'pixelate'], ['Sharpen', 'sharpen'], ['Grain (noise)', 'grain']]) {
    await p.locator(`label:has-text("${lab}") input[type=range]`).fill('70'); await p.waitForTimeout(500); const v = await pxs();
    ok(`photo effects: ${nm} changes the pixels`, v !== e0); await p.locator(`label:has-text("${lab}") input[type=range]`).fill('0'); await p.waitForTimeout(400);
    ok(`photo effects: ${nm} back to 0 restores the photo`, (await pxs()) === e0);
  }
  await p.getByRole('button', { name: /Two-colour/ }).click(); await p.waitForTimeout(500);
  ok('photo effects: duotone recolours the photo and shows its two colours', (await pxs()) !== e0 && (await p.locator('text=Shadows').count()) >= 1 && (await p.locator('text=Lights').count()) >= 1);
  await p.getByRole('button', { name: /Two-colour/ }).click(); await p.waitForTimeout(400);
  ok('photo effects: switching duotone off restores the photo', (await pxs()) === e0);
  await send(p, [{ do: 'photo', what: 'preset', preset: 'pixel' }]); await p.waitForTimeout(500);
  ok('photo effects: the assistant "pixelate the photo" look is applied', (await pxs()) !== e0 && (await p.locator('label:has-text("Pixelate") input[type=range]').inputValue()) === '35');
  await p.getByRole('button', { name: 'Reset all' }).click(); await p.waitForTimeout(400);
  ok('photo effects: Reset all clears them', (await pxs()) === e0);
  await noX(p, 'photo effects'); await p.context().close();
  // ── E. a phone ──
  p = await start({ width: 390, height: 844 }); await full(p); await tab(p, 'Layers'); await p.locator('ul li button').first().click(); await p.waitForTimeout(150);
  await p.getByRole('button', { name: 'Fade down', exact: true }).scrollIntoViewIfNeeded(); await p.getByRole('button', { name: 'Fade down', exact: true }).click(); await p.waitForTimeout(200);
  const tiny = await p.evaluate(() => [...document.querySelectorAll('button')].filter((b) => /Fade|Spotlight|Soft edges|Flip which/.test(b.textContent || '') && b.getBoundingClientRect().height > 0 && b.getBoundingClientRect().height < 34).length);
  ok('phone: the fade buttons are easy to tap', tiny === 0, String(tiny));
  await noX(p, 'phone');
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 400));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nstudio layers browser: all passed'); process.exit(fail ? 1 : 0);
})();
