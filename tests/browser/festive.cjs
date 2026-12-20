// Real-browser check of the celebration flow: the screen effect leads, the strip is only the caption and folds into a replay pill.
// Bundles the REAL EventRibbon, FxLayer and Tailwind CSS. Timers are sped up in the page (100 s -> 0.3 s, 10 s -> 0.6 s) so this takes seconds.
// Run after: node tests/build-server.mjs      Run: node tests/browser/festive.cjs      SHOTS=<dir> keeps screenshots.
const ENTRY = `import { createRoot } from 'react-dom/client';
import EventRibbon from '@/components/site/EventRibbon';
import FxLayer from '@/components/site/FxLayer';
createRoot(document.getElementById('root')!).render(<div><div className="border-b border-zinc-800 p-2 text-center text-xs">announcement bar</div><EventRibbon /><main className="p-4 text-sm text-zinc-400">Page content goes here. Lorem ipsum dolor sit amet.</main><FxLayer /></div>);
`;
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('missing ' + n); };
const esbuild = find('esbuild'); const { buildCss } = require('./tw.cjs');
const PORT = 8193; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'festive-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react';\nexport default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('entry.tsx', ENTRY);
w('index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>festive</title><link rel="stylesheet" href="./site.css"></head><body class="bg-zinc-950 text-zinc-100"><div id="root"></div><script src="./entry.js"></script></body></html>');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const CFG = (o = {}) => JSON.stringify({ enabled: true, fx: true, ambient: true, off: [], approved: [], custom: [], ...o });
const SPEED = () => { const si = window.setInterval, st = window.setTimeout; window.setInterval = (f, ms, ...a) => si(f, ms >= 90000 ? 300 : ms, ...a); window.setTimeout = (f, ms, ...a) => st(f, ms === 10000 ? 600 : ms, ...a); window.__fx = []; window.addEventListener('site:fx', (e) => window.__fx.push(e.detail)); };
(async () => {
  w('site.css', await buildCss([path.join(root, 'src/components/site/EventRibbon.tsx'), path.join(root, 'src/components/site/FxLayer.tsx'), path.join(root, 'src/components/ui/Icon.tsx')]));
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' }, alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: ['/opt/npm-tools/node_modules', path.join(root, 'node_modules')], logLevel: 'error', banner: { js: 'var process={env:{NODE_ENV:"development"},cwd:function(){return "/"}};' } });
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\//, '') || 'index.html'; const fp = path.join(OUT, u); if (!fp.startsWith(OUT) || !fs.existsSync(fp)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': /\.js$/.test(u) ? 'text/javascript' : /\.css$/.test(u) ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(fp)); });
  await new Promise((r) => srv.listen(PORT, r));
  const b = await chromium.launch(); const errs = [];
  const ctxs = [];
  const open = async (ctx, q = '', cfg = CFG()) => { const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(q + ' pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(q + ' console: ' + m.text()); }); await page.route('**/api/events*', (r) => r.fulfill({ contentType: 'application/json', body: cfg })); await page.clock.setFixedTime(new Date('2026-12-25T10:00:00Z')); await page.addInitScript(SPEED); await page.goto('http://localhost:' + PORT + '/index.html' + q); return page; };
  const mkctx = async (o = {}) => { const c = await b.newContext({ viewport: { width: 390, height: 800 }, ...o }); ctxs.push(c); return c; };
  const lit = (p) => p.evaluate(() => { const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) n++; return n; });
  const nfx = (p) => p.evaluate(() => window.__fx.length);
  const strip = (p) => p.$('[role=status]'); const pill = (p) => p.$('button[aria-label^="Play the "][aria-label$="celebration again"]:not([role])');

  // ── 1. a normal visit on Christmas Day ──
  { const ctx = await mkctx(); const p = await open(ctx, '', CFG({ ambient: false }));
    await p.waitForSelector('[role=status]'); const txt = await p.textContent('[role=status]');
    ok('first visit: the strip shows the caption', /Merry Christmas/.test(txt), txt.trim().slice(0, 60));
    await p.waitForTimeout(1800);
    ok('first visit: the effect opens the day (string lights painted)', (await lit(p)) > 20 && (await p.evaluate(() => window.__fx[0] && window.__fx[0].fx)) === 'lights' && (await p.evaluate(() => window.__fx[0].ms)) === 9000, JSON.stringify(await p.evaluate(() => window.__fx[0])));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'festive-open.png') });
    await p.waitForTimeout(700);
    ok('the strip folds itself away after its few seconds', !(await strip(p)));
    const pl = await p.$('button[aria-label="Play the Christmas celebration again"]'); ok('and leaves a small replay pill with the event name', !!pl && /Christmas/.test(await pl.textContent()));
    const box = await pl.boundingBox(); ok('the pill sits on screen, clear of the bottom bar', box.x >= 0 && box.x + box.width <= 390 && box.y + box.height < 800 - 56, JSON.stringify(box));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, 'festive-pill.png') });
    ok('opening show is remembered for the day', (await p.evaluate(() => localStorage.getItem('sys_fx_seen'))) === 'christmas:2026-12-25');
    const before = await nfx(p); await pl.click(); ok('tapping the pill replays the effect', (await nfx(p)) === before + 1);
    await p.reload(); await p.waitForTimeout(1500);
    ok('a second visit the same day does not repeat the opening show', (await p.evaluate(() => window.__fx.length)) === 0);
    await p.waitForTimeout(800); const pl2 = await p.$('button[aria-label="Play the Christmas celebration again"]'); ok('but the pill is there', !!pl2);
    await pl2.evaluate((e) => e.nextElementSibling.click()); await p.waitForTimeout(200);
    ok('the pill can be hidden', !(await p.$('button[aria-label^="Play the "]')));
    await p.reload(); await p.waitForTimeout(1600);
    ok('a hidden pill stays hidden for the day (the strip folds away without leaving one)', !(await p.$('button[aria-label="Play the Christmas celebration again"]')) && !(await strip(p)));
    await ctx.close(); }

  // ── 2. dismissing the strip leaves the pill, and the effect still opened the day ──
  { const ctx = await mkctx(); const p = await open(ctx, '', CFG({ ambient: false })); await p.waitForSelector('[role=status]');
    await p.click('button[aria-label="Dismiss"]'); await p.waitForTimeout(150);
    ok('dismissing the strip leaves the pill, not nothing', !!(await p.$('button[aria-label="Play the Christmas celebration again"]')) && !(await strip(p)));
    await p.waitForTimeout(1200); ok('the opening show still played although the strip was dismissed', (await nfx(p)) >= 1);
    await p.reload(); await p.waitForTimeout(400); ok('after a reload the pill is there at once and the strip is not', !!(await p.$('button[aria-label="Play the Christmas celebration again"]')) && !(await strip(p)));
    await ctx.close(); }

  // ── 3. the effect keeps coming back, but only five times ──
  { const ctx = await mkctx(); const p = await open(ctx, '', CFG()); await p.waitForTimeout(4500);
    ok('opening show plus exactly five returns', (await nfx(p)) === 6, String(await nfx(p)));
    const kinds = await p.evaluate(() => window.__fx.map((x) => x.ms)); ok('one long opening (9 s) and five short returns (5 s)', kinds.filter((m) => m === 9000).length === 1 && kinds.filter((m) => m === 5000).length === 5, JSON.stringify(kinds));
    await ctx.close(); }
  { const ctx = await mkctx(); const p = await open(ctx, '', CFG({ ambient: false })); await p.waitForTimeout(3000); ok('the owner can switch the returns off: only the opening show plays', (await nfx(p)) === 1, String(await nfx(p))); await ctx.close(); }
  { const ctx = await mkctx(); const p = await open(ctx, '', CFG({ fx: false })); await p.waitForSelector('[role=status]'); await p.waitForTimeout(2200);
    ok('effects switched off by the owner: no effect, no pill, the strip stays', (await nfx(p)) === 0 && !!(await strip(p)) && !(await p.$('button[aria-label^="Play the "][aria-label$="again"][class*="rounded-full"]'))); await ctx.close(); }

  // ── 4. visitors who prefer reduced motion get only the quiet strip ──
  { const ctx = await mkctx({ reducedMotion: 'reduce' }); const p = await open(ctx, '', CFG()); await p.waitForSelector('[role=status]'); await p.waitForTimeout(2500);
    ok('reduced motion: the caption strip is shown', !!(await strip(p)) && /Merry Christmas/.test(await p.textContent('[role=status]')));
    ok('reduced motion: nothing is played, ever, and no pill', (await nfx(p)) === 0 && (await lit(p)) === 0 && !(await p.$('button[aria-label="Play the Christmas celebration again"][class*="rounded-full"]')));
    await ctx.close(); }

  // ── 5. solemn days: the quiet strip only ──
  { const ctx = await mkctx(); const p = await ctx.newPage(); await p.close();
    const sol = require(path.join(root, 'tests/.build-server/lib/events/calendar.js')).EVENTS.find((e) => e.tone === 'solemn');
    const q = await open(ctx, '?event=' + sol.id, CFG()); await q.waitForSelector('[role=status]'); await q.waitForTimeout(1500);
    ok(`solemn day (${sol.id}): the strip stays, no effects, no pill`, !!(await strip(q)) && (await nfx(q)) === 0 && !(await q.$('button[aria-label^="Play the "][class*="rounded-full"]')));
    await ctx.close(); }

  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no console errors'); if (errs.length) fail++;
  await b.close(); srv.close(); console.log(fail ? `${fail} FAILED` : 'festive browser: all passed'); process.exit(fail ? 1 : 0);
})();
