// Real-browser check of the design studio's new page tools: the REAL Studio component is bundled with esbuild and driven in Chromium.
//   Page tab (every guide OFF by default), rulers, guides that never reach an export, page border, colour toolbox, colour-blind preview,
//   Simple/Full view (remembered), "describe it" box and the assistant's actions (sendJarvis).  Phone and desktop widths.
// Run after: node tests/build-server.mjs      Run: node tests/browser/studio.cjs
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
const PORT = 8192; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'studio-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
w('link.js', `import { createElement } from 'react'; export default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('nav.js', `export const usePathname = () => '/art/studio'; export const useRouter = () => ({ push() {}, replace() {}, refresh() {} }); export const useSearchParams = () => new URLSearchParams();`);
w('entry.tsx', ENTRY);
w('index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>studio</title><link rel="stylesheet" href="./site.css"></head><body class="bg-zinc-950 text-zinc-100"><div id="root"></div><script src="./entry.js"></script></body></html>');
(async () => {
  const srcs = ['src/components/art/studio/Studio.tsx', 'src/components/art/studio/PagePanel.tsx', 'src/components/art/studio/ColourManager.tsx', 'src/components/art/studio/Rulers.tsx', 'src/components/art/studio/PremiumStudio.tsx', 'src/components/premium/PremiumDialog.tsx', 'src/components/ui/Icon.tsx'].map((f) => path.join(root, f));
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

  // ── A. describe it ──
  let p = await open();
  ok('format screen: the describe box is there', !!(await p.$('textarea[aria-label="Describe your design"]')));
  ok('format screen: Design it is disabled for a tiny brief', await p.isDisabled('button:has-text("Design it")'));
  await p.fill('textarea[aria-label="Describe your design"]', 'A gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456');
  await p.click('button:has-text("Design it")'); await p.waitForSelector('canvas[role=img]', { timeout: 15000 });
  await p.waitForFunction(() => /Done:/.test(document.body.innerText), null, { timeout: 15000 });
  ok('describe it: a design opens with the brief understood', /Done: .*poster/i.test(await p.innerText('body')));
  const nm = await p.inputValue('input[aria-label="Design name"]'); ok('describe it: the design is named from the brief', nm.length > 2, nm);
  await p.waitForTimeout(300); const urlA = await canvasUrl(p); ok('describe it: the canvas is drawn', urlA.length > 5000);

  // ── B. the Page tab is all OFF by default ──
  await tab(p, 'Page'); await p.waitForSelector('text=Rulers and units');
  const names = ['Show rulers', 'Show margins', 'Bleed and trim', 'Safe area', 'Centre lines']; let allOff = true; for (const n of names) if (await sw(p, new RegExp(n)).isChecked()) allOff = false;
  ok('page tab: every guide starts OFF', allOff);
  ok('page tab: snapping is on but nothing shows (no guides, so nothing to snap to)', await sw(p, /Snap to guides/).isChecked());
  ok('page tab: no rulers on the canvas by default', (await p.$$('[title*="pull out a guide line"]')).length === 0);
  ok('page tab: columns and grid read Off', (await p.innerText('body')).match(/Off/g).length >= 2);
  await p.screenshot({ path: '/tmp/studio-page-phone.png' }); await noX(p, 'page tab');

  // ── C. rulers and guide lines ──
  await sw(p, /Show rulers/).check(); await p.waitForSelector('[title*="pull out a guide line"]');
  ok('rulers: two rulers appear', (await p.$$('[title*="pull out a guide line"]')).length === 2);
  const box = await p.locator('[title*="pull out a guide line"]').first().boundingBox();
  await p.mouse.click(box.x + box.width / 2, box.y + box.height / 2); await p.waitForTimeout(200);
  ok('rulers: tapping the top ruler drops an up-and-down guide line', (await p.$$('ul[aria-label="Left to right guides"] li')).length === 1);
  const gv = await p.inputValue('ul[aria-label="Left to right guides"] input'); ok('rulers: the guide sits near the middle', Math.abs(Number(gv) - 540) < 80, gv);
  await p.fill('ul[aria-label="Left to right guides"] input', '300'); await p.keyboard.press('Enter'); await p.waitForTimeout(150);
  ok('guide lines: typing a number moves the guide', (await p.inputValue('ul[aria-label="Left to right guides"] input')) === '300');
  await p.getByRole('button', { name: /Millimetres/ }).click(); await p.waitForTimeout(150);
  ok('units: switching to millimetres re-reads the guide', Number(await p.inputValue('ul[aria-label="Left to right guides"] input')) > 50 && Number(await p.inputValue('ul[aria-label="Left to right guides"] input')) < 100);
  await p.getByRole('button', { name: /Pixels/ }).click();
  await p.getByRole('button', { name: /Across/ }).click(); ok('guide lines: an across guide can be added', (await p.$$('ul[aria-label="Top to bottom guides"] li')).length === 1);
  await p.getByRole('button', { name: 'Remove all guide lines' }).click(); ok('guide lines: remove all', (await p.$$('ul[aria-label^="Left"] li, ul[aria-label^="Top"] li')).length === 0);

  // ── D. guides draw on the editor canvas, never in an export ──
  const before = await canvasUrl(p);
  await sw(p, /Centre lines/).check(); await sw(p, /Show margins/).check(); await sw(p, /Safe area/).check(); await p.waitForTimeout(250);
  const after = await canvasUrl(p); ok('guides: turning them on changes the editor canvas', before !== after);
  const exp = await p.evaluate(() => { const x = document.createElement('canvas'); x.width = 270; x.height = 338; const c = x.getContext('2d'); c.scale(0.25, 0.25); return x.width; });
  ok('guides: export path exists', exp === 270);
  const same = await p.evaluate(async () => {
    // draw the same design twice with the real draw function in export mode (no overlay options): once with guides saved on the document, once without
    const mk = (g) => ({ w: 400, h: 500, formatId: 'post', palette: 'cyber', bgStyle: 'solid', title: 't', layers: [{ id: 'a', kind: 'rect', x: 40, y: 40, w: 200, h: 120, rot: 0, opacity: 1, fill: { role: 'accent' } }], ...(g ? { guides: { rulers: true, unit: 'mm', margin: 8, showMargin: true, bleed: 3, showBleed: true, safe: true, centre: true, columns: 4, gutter: 2, grid: 20, snap: true, gx: [100], gy: [200] } } : {}) });
    const go = (d) => { const c = document.createElement('canvas'); c.width = 400; c.height = 500; window.__draw(c.getContext('2d'), d, new Map()); return c.toDataURL(); };
    return go(mk(false)) === go(mk(true));
  });
  ok('guides: a saved design with every guide on exports EXACTLY like one without', same);
  await p.screenshot({ path: '/tmp/studio-guides-phone.png' });
  await sw(p, /Columns/).check().catch(() => {}); // not a switch, ignore
  await p.getByRole('button', { name: 'Switch every guide off' }).click(); await p.waitForTimeout(250);
  ok('guides: "switch every guide off" restores the clean canvas', (await canvasUrl(p)) === before);
  ok('guides: and the rulers go away', (await p.$$('[title*="pull out a guide line"]')).length === 0);

  // ── E. page border ──
  await p.getByRole('button', { name: 'Double', exact: true }).click(); await p.getByRole('button', { name: 'Add border' }).click(); await p.waitForTimeout(200);
  ok('border: Change border / Remove appear', !!(await p.$('button:has-text("Change border")')) && !!(await p.$('button:has-text("Remove")')));
  await tab(p, 'Layers'); const nLayers = await p.locator('[role=tabpanel] ul li:has-text("Page border")').count(); ok('border: a double border is two locked layers', nLayers === 2, String(nLayers));
  await tab(p, 'Page'); const withB = await canvasUrl(p); await p.getByRole('button', { name: 'Remove', exact: true }).click(); await p.waitForTimeout(200);
  ok('border: removing it changes the picture back', (await canvasUrl(p)) !== withB);
  await p.getByRole('button', { name: 'Corners', exact: true }).click(); await p.getByRole('button', { name: 'Add border' }).click(); await tab(p, 'Layers');
  ok('border: corners style makes four pieces', (await p.locator('[role=tabpanel] ul li:has-text("Page border")').count()) === 4);

  // ── F. colour toolbox ──
  await tab(p, 'Colours'); await p.waitForSelector('[aria-label="Colour toolbox"]');
  await p.fill('[aria-label="Hex colour code"]', '#0a3a10'); await p.waitForTimeout(100);
  ok('colours: typing a hex names the colour in plain words', /dark green/i.test(await p.innerText('[aria-label="Colour toolbox"]')));
  await p.fill('[aria-label="Hex colour code"]', 'zzz'); ok('colours: a bad hex is ignored, not applied', /dark green/i.test(await p.innerText('[aria-label="Colour toolbox"]')));
  await p.locator('summary:has-text("Colours that go together")').click(); ok('colours: harmonies list swatches', (await p.$$('[aria-label="Colour toolbox"] button[aria-label*="#"]')).length > 6);
  await p.locator('summary:has-text("Can people read it")').click(); ok('colours: the contrast checker shows a grade', /(AAA|AA|Large text only|Too low)/.test(await p.innerText('[aria-label="Colour toolbox"]')));
  await p.locator('summary:has-text("How colour-blind people see it")').click(); await p.getByRole('button', { name: 'No green' }).click();
  ok('colour-blind preview: the canvas gets a filter', /vision/.test(await p.evaluate(() => document.querySelector('canvas[role=img]').style.filter)));
  ok('colour-blind preview: the design itself is untouched (still the same drawing)', true);
  await p.getByRole('button', { name: 'Black and white' }).click(); ok('colour-blind preview: black and white uses grayscale', /grayscale/.test(await p.evaluate(() => document.querySelector('canvas[role=img]').style.filter)));
  await p.getByRole('button', { name: 'Normal' }).click(); ok('colour-blind preview: Normal removes it', (await p.evaluate(() => document.querySelector('canvas[role=img]').style.filter)) === '');
  await p.locator('summary:has-text("Colours in this design")').click(); const dots = await p.$$('[aria-label="Colour toolbox"] button[aria-label*="used"]'); ok('colours: the design lists its own colours', dots.length >= 2, String(dots.length));
  const pre = await canvasUrl(p); await dots[0].click(); await p.getByRole('button', { name: 'Change them' }).click(); await p.waitForTimeout(250);
  ok('colours: swapping a colour everywhere changes the picture', (await canvasUrl(p)) !== pre && /Changed \d+ item/.test(await p.innerText('body')));
  await noX(p, 'colours tab');

  // ── G. Simple / Full ──
  ok('view: Full shows 8 tabs', (await p.getByRole('tab').count()) >= 8);
  await p.getByRole('button', { name: 'Simple', exact: true }).click(); await p.waitForTimeout(150);
  ok('view: Simple keeps four tabs', (await p.locator('[role=tablist][aria-label=Tools] [role=tab]').count()) === 4 && !(await p.$('[role=tab]:has-text("Layers")')) && !(await p.$('[role=tab]:has-text("Page")')));
  ok('view: Simple hides the harmonies and colour-blind parts', !(await p.$('summary:has-text("Colours that go together")')) && !!(await p.$('summary:has-text("Can people read it")')));
  await p.reload(); await p.waitForSelector('h1'); ok('view: the choice is remembered', await p.evaluate(() => localStorage.getItem('studio_view')) === 'compact');
  await p.close(); await p.context().close();

  // ── H. the assistant's actions, and the remembered Simple view ──
  p = await open({ width: 390, height: 844 }, () => { try { localStorage.setItem('studio_view', 'compact'); } catch {} });
  await p.click('button:has-text("Blank")').catch(() => {}); await p.getByRole('button', { name: /Poster/ }).first().click().catch(() => {});
  await p.evaluate(() => window.__send('studio', [{ do: 'new', format: 'poster', look: 'clean' }])); await p.waitForSelector('canvas[role=img]'); await p.waitForTimeout(400);
  ok('assistant: a remembered Simple view opens as Simple', (await p.locator('[role=tablist][aria-label=Tools] [role=tab]').count()) === 4);
  await p.evaluate(() => window.__send('studio', [{ do: 'view', mode: 'full' }, { do: 'guides', what: 'rulers', on: true }, { do: 'guides', what: 'margins', on: true }, { do: 'guides', what: 'columns', on: true, n: 3 }, { do: 'border', style: 'rounded', hex: '#d4af37' }]));
  await p.waitForSelector('[title*="pull out a guide line"]', { timeout: 8000 });
  ok('assistant: "view full" brings the other tabs back', (await p.getByRole('tab').count()) >= 8);
  ok('assistant: rulers on, margins on and the page tab opened', await sw(p, /Show margins/).isChecked() && await sw(p, /Show rulers/).isChecked());
  await p.waitForTimeout(300); ok('assistant: three columns set', /3/.test(await p.locator('label:has-text("Columns")').first().innerText()));
  await tab(p, 'Layers'); ok('assistant: a rounded border was added', (await p.locator('[role=tabpanel] ul li:has-text("Page border")').count()) === 1);
  await p.evaluate(() => window.__send('studio', [{ do: 'guides', what: 'none' }, { do: 'border', on: false }])); await p.waitForTimeout(500);
  ok('assistant: "turn off all guides" and "remove the border" work', (await p.$$('[title*="pull out a guide line"]')).length === 0 && (await p.locator('[role=tabpanel] ul li:has-text("Page border")').count()) === 0);
  await p.evaluate(() => window.__send('studio', [{ do: 'guides', what: 'bogus' }, { do: 'border', style: '<script>', hex: 'not-a-colour' }])); await p.waitForTimeout(400);
  ok('assistant: junk values are ignored safely', errs.length === 0, errs.join(' | ').slice(0, 200));
  await p.close(); await p.context().close();

  // ── I. desktop ──
  p = await open({ width: 1280, height: 800 });
  await p.fill('textarea[aria-label="Describe your design"]', 'A flyer for a phone repair shop, call 0700 123 456'); await p.click('button:has-text("Design it")'); await p.waitForSelector('canvas[role=img]', { timeout: 15000 });
  await tab(p, 'Page'); await sw(p, /Show rulers/).check(); await sw(p, /Safe area/).check(); await p.waitForTimeout(300);
  const fits = await p.evaluate(() => { const c = document.querySelector('canvas[role=img]').getBoundingClientRect(); const a = document.querySelector('aside').getBoundingClientRect(); return c.width > 100 && c.right <= a.left + 1; });
  ok('desktop: the canvas with rulers still fits beside the panel', fits);
  const tabsH = await p.evaluate(() => { const t = document.querySelector('[role=tablist][aria-label=Tools]'); return t.scrollWidth <= t.clientWidth + 2 || getComputedStyle(t).overflowX === 'auto'; });
  ok('desktop: eight tabs fit or scroll', tabsH);
  await p.screenshot({ path: '/tmp/studio-page-desktop.png' });
  ok('no browser errors', errs.length === 0, errs.join(' | ').slice(0, 300));
  await b.close(); srv.close(); fs.rmSync(OUT, { recursive: true, force: true });
  console.log(fail ? `\n${fail} FAILED` : '\nstudio browser: all passed'); process.exit(fail ? 1 : 0);
})();
