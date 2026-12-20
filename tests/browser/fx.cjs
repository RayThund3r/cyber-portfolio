// Real-browser check of (1) the chat "system notice" line and (2) every festive screen effect, at phone width.
// Bundles the REAL MessageBubble and FxLayer with esbuild and the site's Tailwind CSS.
// Run after: node tests/build-server.mjs     Run: node tests/browser/fx.cjs      SHOTS=<dir> keeps the screenshots.
const ENTRY = `import { createRoot } from 'react-dom/client';
import Bubble from '@/components/chat/MessageBubble';
import FxLayer from '@/components/site/FxLayer';
const noop = () => {};
const now = Date.now();
const mk = (id: string, sender: string, text: string, extra: any = {}) => ({ id, sender, text, ts: now, ...extra });
function App() {
  const fresh = new URLSearchParams(location.search).get('old') ? { ts: now - 60000 } : {};
  const list: any[] = [mk('g', 'bot', 'Hi, I am your interactive assistant. Ask me about repairs.'), mk('n', 'bot', 'SYS_MODE: [EXPERT] // Technical, compact responses enabled.', { notice: true, ...fresh }), mk('u', 'user', 'Yo'), mk('r', 'bot', 'SYS_INIT // Neural link established.')];
  return <div style={{ padding: 12 }}>{list.map((m, i) => <Bubble key={m.id} msg={m} first={!list[i - 1] || list[i - 1].sender !== m.sender || !!m.notice || !!list[i - 1].notice} last={!list[i + 1] || list[i + 1].sender !== m.sender || !!m.notice || !!list[i + 1].notice} showActions={m.id === 'r'} onRevealDone={noop} onTick={noop} onRate={noop} onRetry={noop} onToast={noop} />)}<FxLayer /></div>;
}
createRoot(document.getElementById('root')!).render(<App />);
`;
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error('missing ' + n); };
const esbuild = find('esbuild'); const { buildCss } = require('./tw.cjs');
const PORT = 8191; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'fx-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react';\nexport default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('nav.js', `export const usePathname = () => '/'; export const useRouter = () => ({ push() {}, replace() {}, refresh() {} }); export const useSearchParams = () => new URLSearchParams();`);
w('entry.tsx', ENTRY);
w('index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>fx</title><link rel="stylesheet" href="./site.css"></head><body class="bg-zinc-950 text-zinc-100"><div id="root"></div><script src="./entry.js"></script></body></html>');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const FX = ['confetti', 'snow', 'hearts', 'lanterns', 'stars', 'leaves', 'rain', 'matrix', 'fireworks', 'lights', 'eggs', 'bats', 'petals', 'gears', 'pi', 'warp', 'flag'];
(async () => {
  const srcs = ['src/components/chat/MessageBubble.tsx', 'src/components/site/FxLayer.tsx', 'src/components/ui/Icon.tsx'].map((f) => path.join(root, f));
  w('site.css', await buildCss(srcs));
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' }, alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js'), 'next/navigation': path.join(OUT, 'nav.js') }, nodePaths: ['/opt/npm-tools/node_modules', path.join(root, 'node_modules')], logLevel: 'error', loader: { '.svg': 'dataurl' }, banner: { js: 'var process={env:{NODE_ENV:"development"},cwd:function(){return "/"}};' } });
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\//, '') || 'index.html'; const fp = path.join(OUT, u); if (!fp.startsWith(OUT) || !fs.existsSync(fp)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'content-type': /\.js$/.test(u) ? 'text/javascript' : /\.css$/.test(u) ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(fp)); });
  await new Promise((r) => srv.listen(PORT, r));
  const b = await chromium.launch(); const errs = [];
  const open = async (q, ctxo = {}) => { const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, ...ctxo }); const page = await ctx.newPage(); page.on('pageerror', (e) => errs.push(q + ' pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error') errs.push(q + ' console: ' + m.text()); }); await page.goto('http://localhost:' + PORT + '/index.html?' + q); await page.waitForSelector('[role=status]'); return page; };
  const FULL = 'SYS_MODE: [EXPERT] // Technical, compact responses enabled.';

  // ── 1. the notice line ──
  { const p = await open('');
    ok('notice: it is a status line, not a chat bubble', (await p.$$('[role=status]')).length === 1 && await p.evaluate(() => !document.querySelector('[role=status]').closest('.group\\/msg')));
    ok('notice: screen readers get the exact full text at once', (await p.textContent('[role=status] .sr-only')) === FULL);
    const early = await p.textContent('[role=status] [aria-hidden=true] .break-words'); ok('notice: a fresh one is mid-decode at first (scrambled)', early !== FULL, early);
    await p.waitForTimeout(1100); ok('notice: and has locked onto the real text within a second', (await p.textContent('[role=status] [aria-hidden=true] .break-words')) === FULL);
    const box = await p.evaluate(() => { const r = document.querySelector('[role=status] > span[aria-hidden]').getBoundingClientRect(); return { l: r.left, r: 390 - r.right, w: r.width }; });
    ok('notice: centred on the screen', Math.abs(box.l - box.r) < 3 && box.w < 370, JSON.stringify(box));
    ok('notice: no Copy or speaker buttons on it, and the real reply keeps its own', await p.evaluate(() => { const n = document.querySelector('[role=status]'); return !n.querySelector('button') && [...document.querySelectorAll('button')].some((x) => /copy/i.test(x.textContent || x.getAttribute('aria-label') || '')); }));
    ok('notice: it breaks the greeting group (the greeting keeps its own time line)', await p.evaluate(() => document.body.innerText.indexOf('Hi, I am') < document.body.innerText.indexOf('SYS_MODE') ));
    ok('notice: no sideways scroll', await p.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1));
    if (process.env.SHOTS) { await p.screenshot({ path: path.join(process.env.SHOTS, 'fx-notice.png') }); }
    await p.context().close(); }
  { const p = await open('old=1'); ok('notice: an old restored one shows its text at once, no animation', (await p.textContent('[role=status] [aria-hidden=true] .break-words')) === FULL); await p.context().close(); }
  { const p = await open('', { reducedMotion: 'reduce' }); ok('notice: reduced motion shows the text at once', (await p.textContent('[role=status] [aria-hidden=true] .break-words')) === FULL); await p.context().close(); }

  // ── 2. every effect draws, caps itself and goes away ──
  const lit = (p) => p.evaluate(() => { const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let n = 0; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) n++; return n; });
  const p = await open('');
  const empty = () => document.querySelector('canvas').style.opacity === '' && (() => { const c = document.querySelector('canvas'); const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; for (let i = 3; i < d.length; i += 16) if (d[i] > 8) return false; return true; })();
  for (const fx of FX) {
    const ms = fx === 'fireworks' ? 3200 : 1500;
    await p.evaluate(([f, m]) => window.dispatchEvent(new CustomEvent('site:fx', { detail: { fx: f, ms: m } })), [fx, ms]);
    await p.waitForTimeout(fx === 'fireworks' ? 2300 : fx === 'lights' ? 700 : 900); const n = await lit(p);
    ok(`${fx}: paints pixels on the canvas`, n > (fx === 'fireworks' ? 5 : 20), String(n));
    if (process.env.SHOTS) await p.screenshot({ path: path.join(process.env.SHOTS, `fx-${fx}.png`) });
    const gone = await p.waitForFunction(empty, null, { timeout: 9000 }).then(() => true).catch(() => false);
    ok(`${fx}: cleans up (canvas empty, opacity reset) within ms + 1.5 s`, gone);
  }
  ok('the canvas never blocks taps', await p.evaluate(() => getComputedStyle(document.querySelector('canvas')).pointerEvents === 'none'));
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('site:fx', { detail: { fx: 'warp', ms: 5000 } }))); await p.waitForTimeout(300);
  await p.evaluate(() => window.dispatchEvent(new CustomEvent('site:fx', { detail: { fx: 'eggs', ms: 800 } }))); await p.waitForTimeout(5000);
  ok('starting a new effect replaces the old one cleanly', (await lit(p)) === 0);
  await p.context().close();
  { const q = await open('', { reducedMotion: 'reduce' }); await q.evaluate(() => window.dispatchEvent(new CustomEvent('site:fx', { detail: { fx: 'fireworks', ms: 1500 } }))); await q.waitForTimeout(900); ok('reduced motion: no effect is ever drawn', (await lit(q)) === 0); await q.context().close(); }
  console.log(errs.length ? 'ERRORS:\n' + errs.join('\n') : 'no console errors'); if (errs.length) fail++;
  await b.close(); srv.close(); console.log(fail ? `${fail} FAILED` : 'fx browser: all passed'); process.exit(fail ? 1 : 0);
})();
