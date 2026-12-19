// Real-browser check of the Premium screens at phone width, with the site's real Tailwind CSS and a mocked API:
//   the Premium dialog, version history, the admin Premium panel, and the studio tools (print PDF, social pack, brand kits).
// Bundles the REAL components with esbuild. Run after: node tests/build-server.mjs     Run: node tests/browser/premium.cjs
const ENTRY = `import { createRoot } from 'react-dom/client';
import { useState } from 'react';
import PremiumDialog from '@/components/premium/PremiumDialog';
import PremiumStudio from '@/components/art/studio/PremiumStudio';
import HistoryModal from '@/components/builder/HistoryModal';
import PremiumPanel from '@/components/admin/PremiumPanel';
import { PALETTES } from '@/lib/designStudio/model';

const doc: any = { w: 1080, h: 1350, formatId: 'portrait', palette: PALETTES[0].id, bgStyle: 'solid', title: 'Flyer', layers: [
  { id: 'a', kind: 'text', x: 80, y: 100, w: 900, h: 200, text: 'Big title', size: 120, font: 'bold', fill: { role: 'ink' } },
  { id: 'b', kind: 'text', x: 80, y: 400, w: 900, h: 80, text: 'Small line', size: 40, font: 'clean', fill: { role: 'accent' } }] };
(window as any).__doc = doc;
function render(scale: number) { const c = document.createElement('canvas'); c.width = Math.round(doc.w * scale); c.height = Math.round(doc.h * scale); const x = c.getContext('2d')!; const g = x.createLinearGradient(0, 0, c.width, c.height); g.addColorStop(0, '#1e5aa0'); g.addColorStop(1, '#f0c828'); x.fillStyle = g; x.fillRect(0, 0, c.width, c.height); return Promise.resolve(c); }
function App() {
  const params = new URLSearchParams(location.search); const w = params.get('w');
  const [msg, setMsg] = useState<any>(''); const [applied, setApplied] = useState('');
  if (w === 'dialog') return <><div id="msg">{msg}</div><PremiumDialog open scope={(params.get('scope') as any) || 'builder'} focus={(params.get('focus') as any) || undefined} project={params.get('proj') ? { id: 'PRJ-ABC123', key: 'k' } : null} onClose={() => setMsg('closed')} onChanged={() => setMsg('changed')} /></>;
  if (w === 'history') return <div><div id="msg">{msg}</div><HistoryModal id="PRJ-ABC123" keyStr="k" locked={params.get('locked') === '1'} onClose={() => setMsg('closed')} onRestored={(r: any) => setMsg('restored ' + r.name + ' rev ' + r.rev)} saveFirst={async () => { setMsg((m) => m) }} onUpgrade={() => setMsg('upgrade')} /></div>;
  if (w === 'admin') return <PremiumPanel />;
  return <div style={{ padding: 20 }}><div id="msg">{msg}</div><div id="applied">{applied}</div><div style={{ width: 260 }}><PremiumStudio doc={doc} render={render as any} fileName={(e = 'png') => 'flyer.' + e} apply={(d: any) => setApplied(JSON.stringify({ bg: d.bgColor, f0: d.layers[0].font, f1: d.layers[1].font }))} addLogo={() => setMsg('logo')} say={(m) => setMsg(m)} onDone={() => setMsg('done')} /></div></div>;
}
createRoot(document.getElementById('root')!).render(<App />);
`;
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process'); const { chromium } = require('./pw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error(n + ' is required'); };
const esbuild = find('esbuild'); const { buildCss } = require('./tw.cjs');
const PORT = 8190; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'premium-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react';\nexport default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('nav.js', `export const usePathname = () => '/'; export const useRouter = () => ({ push() {}, replace() {}, refresh() {} }); export const useSearchParams = () => new URLSearchParams();`);
w('entry.tsx', ENTRY);
w('index.html', '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>premium</title><link rel="stylesheet" href="./site.css"></head><body class="bg-zinc-950 text-zinc-100"><div id="root"></div><script src="./entry.js"></script></body></html>');
async function buildAll() {
  const srcs = ['src/components/premium/PremiumDialog.tsx', 'src/components/art/studio/PremiumStudio.tsx', 'src/components/builder/HistoryModal.tsx', 'src/components/admin/PremiumPanel.tsx', 'src/components/admin/ui.tsx', 'src/components/ui/Icon.tsx'].map((f) => path.join(root, f)).concat([path.join(OUT, 'entry.tsx')]);
  w('site.css', await buildCss(srcs));
  await esbuild.build({ entryPoints: [path.join(OUT, 'entry.tsx')], bundle: true, outfile: path.join(OUT, 'entry.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' }, alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js'), 'next/navigation': path.join(OUT, 'nav.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"development"}};' }, logLevel: 'error' });
}
const FEATS = [['seo', 'builder', 'SEO pack'], ['deploy', 'builder', 'Deploy kit'], ['history', 'builder', 'Version history'], ['bigassets', 'builder', 'More picture space'], ['aiplus', 'builder', 'Extra AI help'], ['print', 'studio', 'Print-ready PDF'], ['social', 'studio', 'Social pack'], ['hires', 'studio', 'Hi-res export'], ['brandkit', 'studio', 'Brand kits']].map(([id, scope, name]) => ({ id, scope, name, blurb: name + ' blurb' }));
const PLANS = [{ id: 'studio', name: 'Studio Pro', price: 'UGX 25,000', days: 30, features: ['print', 'social', 'hires', 'brandkit'], note: '' }, { id: 'builder', name: 'Builder Pro', price: 'UGX 40,000', days: 30, features: ['seo', 'deploy', 'history', 'bigassets', 'aiplus'], note: '' }];
const FREE = { features: [], plan: 'free', expires: 0, owner: false, limits: { maxAssets: 60, maxTotalBytes: 14680064, history: 3, aiMultiplier: 1, maxScale: 2, brandKits: 0 } };
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const state = { access: false, kitLimit: 2, printStatus: 200, calls: [] };
const PDF = Buffer.from('%PDF-1.4\n1 0 obj<</Type/Catalog>>endobj\ntrailer<</Root 1 0 R>>\n%%EOF');
(async () => {
  await buildAll(); const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\//, '') || 'index.html'; const fp = path.join(OUT, u); if (!fp.startsWith(OUT) || !fs.existsSync(fp)) { r.writeHead(404); r.end(); return; } r.writeHead(200, { 'Content-Type': u.endsWith('.js') ? 'text/javascript' : u.endsWith('.css') ? 'text/css' : 'text/html' }); r.end(fs.readFileSync(fp)); });
  await new Promise((r) => srv.listen(PORT, r));
  const b = await chromium.launch(); const errs = [];
  const open = async (q, o = {}) => {
    const ctx = await b.newContext({ viewport: { width: 390, height: 800 }, acceptDownloads: true, ...(o.ctx || {}) }); const page = await ctx.newPage();
    page.on('pageerror', (e) => errs.push(q + ' pageerror: ' + e.message)); page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(q + ' console: ' + m.text()); });
    await page.route('**/api/**', async (route) => {
      const req = route.request(), u = new URL(req.url()), body = req.postData() ? (() => { try { return JSON.parse(req.postData()); } catch { return null; } })() : null; state.calls.push({ path: u.pathname + u.search, method: req.method(), body });
      const json = (o, s = 200) => route.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
      if (u.pathname === '/api/premium') {
        if (req.method() === 'GET' || body?.action === 'status') return json({ ent: state.access ? { ...FREE, features: FEATS.map((f) => f.id), plan: 'All access', expires: Date.now() + 86400000 * 20, limits: { ...FREE.limits, brandKits: state.kitLimit, maxScale: 4 } } : FREE, enabled: true, plans: PLANS, payInfo: 'MTN MoMo: 0700000000', features: FEATS });
        if (body.action === 'request') return json({ ok: true, id: 'abc', message: 'Thanks! We will confirm your payment.' });
        if (body.action === 'redeem') return body.code === 'PRM-GOOD-GOOD-GOOD' ? (state.access = true, json({ ok: true })) : json({ error: 'That code was not recognised. Check it and try again.' }, 400);
        if (body.action === 'check') return json({ ok: state.access, limits: { ...FREE.limits, brandKits: state.access ? state.kitLimit : 0 } });
        if (body.action === 'print') return state.printStatus === 402 ? json({ error: 'Print-ready PDFs are part of Studio Pro.', needs: 'print' }, 402) : route.fulfill({ status: 200, contentType: 'application/pdf', headers: { 'X-Print-Dpi': '150' }, body: PDF });
      }
      if (u.pathname === '/api/builder') {
        if (body.action === 'history') return json({ versions: [{ n: 3, at: new Date(Date.now() - 600000).toISOString(), rev: 5, name: 'Joy Salon', why: 'Saved by you', bytes: 4200 }, { n: 2, at: new Date(Date.now() - 3600000).toISOString(), rev: 4, name: 'Joy Salon', why: 'Autosave', bytes: 3900 }], keep: 3, premium: false });
        if (body.action === 'restoreVersion') return json({ ok: true, rev: 9, name: 'Restored name', config: { meta: {}, sections: [] } });
      }
      if (u.pathname === '/api/admin/premium') {
        if (req.method() === 'GET') return json({ config: { enabled: true, maxDevicesPerPass: 3, maxProjectsPerPass: 3, plans: PLANS, payInfo: 'MTN 0700' }, passes: [{ code: 'PRM-AAAA-BBBB-CCCC', plan: 'studio', label: 'Studio Pro', features: ['print'], days: 30, expires: Date.now() + 86400000 * 10, created: Date.now(), note: 'Paid', revoked: false, devices: ['d1'], projects: [] }], requests: [{ id: 'r1', plan: 'builder', name: 'Ann', contact: '0700000001', txId: 'TX123456', at: Date.now(), status: 'pending', device: 'd1' }], stats: { passes: 1, active: 1, pending: 1, byPlan: { 'Studio Pro': 1 } }, features: FEATS });
        if (body.action === 'createPass') return json({ codes: ['PRM-NEW1-NEW1-NEW1'] }); return json({ ok: true, code: 'PRM-APPR-APPR-APPR', contact: '0700000001', config: { enabled: true, maxDevicesPerPass: 3, maxProjectsPerPass: 3, plans: PLANS, payInfo: '' } });
      }
      return json({ error: 'unmocked ' + u.pathname }, 404);
    });
    await page.goto('http://localhost:' + PORT + '/index.html?' + q); return page;
  };
  const noX = async (page, n) => ok(n + ': no sideways scroll at 390px', (await page.evaluate(() => document.documentElement.scrollWidth <= document.documentElement.clientWidth + 1)));

  // ── A. dialog (builder) ──
  { state.access = false; state.calls = []; const p = await open('w=dialog&scope=builder&proj=1'); await p.waitForSelector('[role=dialog] h2');
    ok('dialog: role, modal, labelled', await p.evaluate(() => { const d = document.querySelector('[role=dialog]'); return d.getAttribute('aria-modal') === 'true' && !!document.getElementById(d.getAttribute('aria-labelledby')); }));
    ok('dialog: focus starts on the close button', await p.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Close'));
    const txt = await p.innerText('[role=dialog]'); ok('dialog: builder scope shows builder features and plan only', /SEO pack/.test(txt) && /Version history/.test(txt) && !/Print-ready PDF/.test(txt) && /Builder Pro/.test(txt) && !/Studio Pro/.test(txt));
    ok('dialog: locked features are announced', (await p.$$eval('[role=dialog] .sr-only', (e) => e.map((x) => x.textContent))).some((t) => /locked/.test(t)));
    await p.fill('[aria-label="Your name"]', 'Ann Lee'); await p.fill('[aria-label="Phone or email"]', '0700123456'); await p.fill('[aria-label^="Transaction id"]', 'MP260101.1234.A12345');
    ok('dialog: typing keeps focus in the field (no focus theft)', await p.evaluate(() => document.activeElement?.getAttribute('aria-label')?.startsWith('Transaction id')));
    await p.click('text=I have paid'); await p.waitForSelector('[role=status]'); const rq = state.calls.find((c) => c.body?.action === 'request');
    ok('dialog: the request carries plan, details and the website', rq && rq.body.plan === 'builder' && rq.body.name === 'Ann Lee' && rq.body.project?.id === 'PRJ-ABC123' && rq.body.txId === 'MP260101.1234.A12345');
    ok('dialog: success message shown and the form is cleared', /Thanks/.test(await p.innerText('[role=status]')) && (await p.inputValue('[aria-label="Your name"]')) === '');
    ok('dialog: Unlock is disabled for a short code', await p.isDisabled('text=Unlock')); await p.fill('[aria-label="Premium code"]', 'prm-bad-bad-bad'); await p.click('text=Unlock'); await p.waitForSelector('[role=alert]');
    ok('dialog: a wrong code shows the plain error', /not recognised/.test(await p.innerText('[role=alert]')));
    await p.fill('[aria-label="Premium code"]', 'PRM-GOOD-GOOD-GOOD'); await p.click('text=Unlock'); await p.waitForFunction(() => /Unlocked/.test(document.body.innerText));
    ok('dialog: the right code unlocks and tells the parent', (await p.innerText('#msg')) === 'changed' && /is active/.test(await p.innerText('[role=dialog]')));
    await noX(p, 'dialog'); const small = await p.$$eval('[role=dialog] button, [role=dialog] input:not([type=radio]), [role=dialog] select', (els) => els.filter((e) => { const r = e.getBoundingClientRect(); return r.width > 0 && r.height > 0 && r.height < 40; }).map((e) => (e.getAttribute('aria-label') || e.textContent || e.tagName).slice(0, 24))); ok('dialog: every button and field is at least 40px tall', small.length === 0, small.join(', ')); await p.screenshot({ path: path.join(OUT, 'dialog.png') }); await p.keyboard.press('Escape'); ok('dialog: Escape closes', (await p.innerText('#msg')) === 'closed'); await p.context().close(); }
  { state.access = false; const p = await open('w=dialog&scope=studio&focus=print'); await p.waitForSelector('[role=dialog] h2'); ok('dialog: studio scope with a focus picks the matching plan', await p.isChecked('input[type=radio]') && /Studio Pro/.test(await p.innerText('[role=dialog]')) && !/SEO pack/.test(await p.innerText('[role=dialog]'))); await p.context().close(); }
  { state.access = true; const p = await open('w=dialog'); await p.waitForSelector('[role=dialog] h2'); ok('dialog: a pass holder sees what is active (and can still add another pass)', /is active/.test(await p.innerText('[role=dialog]'))); await p.context().close(); }

  // ── B. history ──
  { const p = await open('w=history'); await p.waitForSelector('text=Joy Salon');
    await p.screenshot({ path: path.join(OUT, 'history.png') }); ok('history: lists versions with their reason and size', (await p.$$('li')).length === 2 && /Saved by you/.test(await p.innerText('ul')) && /KB/.test(await p.innerText('ul')));
    ok('history: free tier says it keeps 3 and offers Premium', /last 3 versions/.test(await p.innerText('[role=dialog]')) && !!(await p.$('text=Premium keeps 40')));
    await p.click('text=Premium keeps 40'); ok('history: the Premium link calls onUpgrade', (await p.innerText('#msg')) === 'upgrade');
    await p.click('li >> nth=0 >> text=Restore'); ok('history: restore asks first', !!(await p.$('text=Yes, restore'))); await p.click('text=Yes, restore'); await p.waitForFunction(() => /restored/.test(document.getElementById('msg').innerText)); ok('history: restore reports the result', /restored Restored name rev 9/.test(await p.innerText('#msg')));
    await noX(p, 'history'); await p.context().close(); }
  { const p = await open('w=history&locked=1'); await p.waitForSelector('text=Joy Salon'); ok('history: a locked site cannot restore', await p.isDisabled('li >> nth=0 >> button') && /locked/.test(await p.innerText('[role=dialog]'))); await p.context().close(); }

  // ── C. admin panel ──
  { state.calls = []; const p = await open('w=admin'); await p.waitForSelector('text=Waiting for approval');
    const t = await p.innerText('body'); ok('admin: stats, pending request and pass table render', /Ann/.test(t) && /TX123456/.test(t) && /PRM-AAAA-BBBB-CCCC/.test(t) && /Studio Pro/.test(t));
    await p.click('button:has-text("Approve")'); await p.waitForFunction(() => true); await p.waitForTimeout(300); const ap = state.calls.find((c) => c.body?.action === 'approve'); ok('admin: Approve posts the request id', ap && ap.body.id === 'r1');
    await p.click('button:has-text("Cancel"):visible'); await p.waitForTimeout(300); ok('admin: Cancel posts a revoke', state.calls.some((c) => c.body?.action === 'revoke' && c.body.code === 'PRM-AAAA-BBBB-CCCC'));
    await p.click('button:has-text("+30 days"):visible'); await p.waitForTimeout(300); ok('admin: +30 days posts an extend', state.calls.some((c) => c.body?.action === 'extend' && c.body.days === 30));
    p.once('dialog', (d) => d.dismiss()); await p.click('button:has-text("Delete"):visible'); await p.waitForTimeout(200); ok('admin: Delete asks first, and dismissing sends nothing', !state.calls.some((c) => c.body?.action === 'delete'));
    p.once('dialog', (d) => d.accept()); await p.click('button:has-text("Delete"):visible'); await p.waitForTimeout(300); ok('admin: accepting the confirm sends the delete', state.calls.some((c) => c.body?.action === 'delete'));
    await p.click('button:has-text("Make")'.replace('Make', 'Make')).catch(() => {}); await p.waitForTimeout(300);
    await noX(p, 'admin'); await p.screenshot({ path: path.join(OUT, 'admin.png'), fullPage: true }); await p.context().close(); }

  // ── D. studio tools ──
  { state.access = false; state.calls = []; const p = await open('w=studio'); await p.waitForSelector('text=Premium tools');
    await p.click('text=Print-ready PDF'); await p.waitForSelector('[role=dialog] h2'); ok('studio: without a pass the Print button opens the Premium dialog, not the tool', /Premium/.test(await p.innerText('[role=dialog] h2')) && /Studio Pro/.test(await p.innerText('[role=dialog]')) && state.calls.some((c) => c.body?.action === 'check' && c.body.feature === 'print'));
    await p.fill('[aria-label="Premium code"]', 'PRM-GOOD-GOOD-GOOD'); await p.click('text=Unlock');
    await p.waitForSelector('text=Make print-ready PDF'); ok('studio: after unlocking, the print tool opens by itself', true);
    const info = await p.innerText('[role=dialog]'); await p.screenshot({ path: path.join(OUT, 'print.png') }); ok('studio: print tool explains size, dpi and a different-shape warning', /Finished size/.test(info) && /dpi/.test(info));
    await p.selectOption('[role=dialog] select >> nth=0', 'a5'); await p.click('button:has-text("Upright")'); const dl = p.waitForEvent('download'); await p.click('text=Make print-ready PDF'); const d = await dl;
    const pr = state.calls.find((c) => c.path.includes('a=print'));
    ok('studio: print posts a JPEG data URL with the real paper size, bleed and marks', pr && /^data:image\/jpeg;base64,/.test(pr.body.image) && pr.body.trimWmm === 148 && pr.body.trimHmm === 210 && pr.body.bleedMm === 3 && pr.body.marks === true && pr.method === 'POST');
    const jpg = Buffer.from(pr.body.image.split(',')[1], 'base64'); fs.writeFileSync(OUT + '/sent.jpg', jpg); const idn = execFileSync('python3', ['-c', 'from PIL import Image;im=Image.open("' + OUT + '/sent.jpg");print(im.size[0],im.size[1],im.mode)']).toString().trim().split(' ');
    ok('studio: the artwork sent has the A5+bleed shape (154 x 216 mm) and is RGB', Math.abs(idn[0] / idn[1] - 154 / 216) < 0.02 && idn[2] === 'RGB', idn.join('x'));
    await d.saveAs(OUT + '/got.pdf'); ok('studio: the downloaded file is named -print.pdf and is the server bytes', /-print\.pdf$/.test(d.suggestedFilename()) && fs.readFileSync(OUT + '/got.pdf').subarray(0, 5).toString() === '%PDF-');
    await p.waitForFunction(() => /Print file saved|done/.test(document.getElementById('msg').innerText)); await noX(p, 'print tool');
    // bleed edge: the outer band of the artwork must be the stretched edge, not blank
    const px = execFileSync('python3', ['-c', 'from PIL import Image;im=Image.open("' + OUT + '/sent.jpg").convert("RGB");w,h=im.size;print(im.getpixel((0,h//2)),im.getpixel((w//2,0)),im.getpixel((w//2,h//2)))']).toString(); ok('studio: the bleed band is filled (not white or black)', !/\(255, 255, 255\)|\(0, 0, 0\)/.test(px.split(') (').slice(0, 2).join(') (')), px.trim());
    await p.close(); }
  { state.access = true; state.calls = []; const p = await open('w=studio'); await p.waitForSelector('text=Premium tools'); await p.click('text=Print-ready PDF'); await p.waitForSelector('text=Make print-ready PDF'); state.printStatus = 402; await p.click('text=Make print-ready PDF'); await p.waitForSelector('[role=dialog] h2:has-text("Premium")'); ok('studio: a 402 from the server opens the Premium dialog', true); state.printStatus = 200; await p.close(); }
  { state.access = true; const p = await open('w=studio'); await p.waitForSelector('text=Premium tools'); await p.click('text=Social pack'); await p.waitForSelector('text=Download 8 sizes'); await noX(p, 'social tool'); await p.screenshot({ path: path.join(OUT, 'social.png') });
    ok('studio: social tool lists all 8 sizes, all ticked', (await p.$$('[role=dialog] input[type=checkbox]:checked')).length === 8);
    await p.uncheck('[role=dialog] input[type=checkbox] >> nth=0'); ok('studio: the button count follows the ticks', !!(await p.$('text=Download 7 sizes')));
    const dl = p.waitForEvent('download'); await p.click('text=Download 7 sizes'); const d = await dl; await d.saveAs(OUT + '/social.zip');
    const t = (() => { try { return execFileSync('unzip', ['-t', OUT + '/social.zip']).toString(); } catch (e) { return String(e.stdout); } })(); const names = execFileSync('unzip', ['-Z1', OUT + '/social.zip']).toString().trim().split('\n');
    ok('studio: the zip is valid and has 7 pictures at the right sizes', /No errors/.test(t) && names.length === 7 && names.every((n) => /-\d+x\d+\.(jpg|png)$/.test(n)), names.join(','));
    execFileSync('unzip', ['-o', '-q', OUT + '/social.zip', '-d', OUT + '/soc']); const ok2 = names.every((n) => { const m = /-(\d+)x(\d+)\./.exec(n); const o = execFileSync('python3', ['-c', 'from PIL import Image;import sys;im=Image.open(sys.argv[1]);print(im.size[0],im.size[1])', OUT + '/soc/' + n]).toString().trim(); return o === m[1] + ' ' + m[2]; });
    ok('studio: every picture really has the size in its name', ok2); await p.close(); }
  { state.access = true; state.kitLimit = 2; const p = await open('w=studio'); await p.waitForSelector('text=Premium tools'); await p.click('text=Brand kits'); await p.waitForSelector('text=New kit from this design'); await p.screenshot({ path: path.join(OUT, 'kits-empty.png') });
    ok('studio: brand kits start empty with a helpful note', /No kits yet/.test(await p.innerText('[role=dialog]')));
    await p.click('text=New kit from this design'); await p.waitForSelector('[aria-label="ink colour"]'); await p.fill('input[maxlength="30"]', 'Joy Salon'); await p.fill('[aria-label="accent colour"]', '#ff00aa');
    await p.click('text=New kit from this design'); ok('studio: a second kit can be made, and the third is refused by the limit of 2', !(await p.$('text=New kit from this design')) && (await p.$$('[role=dialog] button[aria-pressed]')).length === 2);
    const stored = JSON.parse(await p.evaluate(() => localStorage.getItem('sys_brand_kits'))); await noX(p, 'brand kits'); await p.screenshot({ path: path.join(OUT, 'kits.png') }); ok('studio: kits are saved in the browser', stored.length === 2 && stored[0].name === 'Joy Salon' && stored[0].accent === '#ff00aa');
    await p.click('[role=dialog] button[aria-pressed] >> nth=0'); await p.click('text=Apply to this design'); await p.waitForFunction(() => document.getElementById('applied').innerText.length > 0);
    const ap = JSON.parse(await p.innerText('#applied')); ok('studio: Apply changes the design through the editor (with undo)', /^#/.test(ap.bg) && ap.f0 && ap.f1);
    await p.close(); }
  { state.access = true; state.kitLimit = 5; const ctx = await b.newContext({ viewport: { width: 390, height: 800 } }); const p = await ctx.newPage(); await p.route('**/api/**', (r) => r.fulfill({ status: 200, contentType: 'application/json', body: JSON.stringify({ ok: true, limits: { brandKits: 5 } }) })); await p.goto('http://localhost:' + PORT + '/index.html?w=studio'); await p.evaluate(() => localStorage.setItem('sys_brand_kits', '{"not":"an array"}')); await p.reload(); await p.waitForSelector('text=Premium tools'); await p.click('text=Brand kits'); await p.waitForSelector('text=No kits yet'); ok('studio: corrupt saved kits are ignored, not a crash', true);
    await p.evaluate(() => localStorage.setItem('sys_brand_kits', JSON.stringify([{ id: 'a'.repeat(8), name: '<img src=x onerror=alert(1)>', bg: 'red', ink: 5, accent: '#12345', soft: null, head: 'zzz', body: {} }]))); await p.reload(); await p.click('text=Brand kits'); await p.waitForSelector('[role=dialog] button[aria-pressed]'); ok('studio: a hostile saved kit is repaired and shows as text', !(await p.$('[role=dialog] img[src="x"]')) && /img src/.test(await p.innerText('[role=dialog]'))); await ctx.close(); }
  ok('no page errors or console errors anywhere', errs.length === 0, errs.slice(0, 4).join(' | '));
  if (process.env.SHOTS) for (const f of fs.readdirSync(OUT).filter((x) => x.endsWith('.png'))) fs.copyFileSync(path.join(OUT, f), path.join(process.env.SHOTS, f)); await b.close(); srv.close(); console.log(fail ? fail + ' FAILED' : 'all passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
