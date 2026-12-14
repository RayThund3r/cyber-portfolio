// Real-browser check of the pay shortcut card, the admin editor for it, and the redesigned art page header/footer bands.
// Bundles the REAL components with esbuild (next/link shimmed) and stubs the network. Run: node tests/browser/pay.cjs
const http = require('http'), fs = require('fs'), os = require('os'), path = require('path'); const { chromium } = require('./pw.cjs');
const root = path.join(__dirname, '..', '..');
const find = (n) => { for (const p of [root, '/opt/npm-tools', '/home/claude/.npm-global/lib']) { try { return require(require.resolve(n, { paths: [p, path.join(p, 'node_modules')] })); } catch { /* next */ } } throw new Error(n + ' not found'); };
const esbuild = find('esbuild');
const { buildCss } = require('./tw.cjs');
const T = require(path.join(__dirname, '..', '.build-server', 'lib/pay/tariffs.js'));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const PORT = 8183; const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'pay-ui-')); const w = (f, s) => fs.writeFileSync(path.join(OUT, f), s);
w('link.js', `import { createElement } from 'react';
export default function Link({ href, children, prefetch, scroll, replace, shallow, ...r }) { return createElement('a', { href, ...r }, children); }`);
w('pay.tsx', `import { createRoot } from 'react-dom/client';
import UssdPay from '@/components/pay/UssdPay';
const q = new URLSearchParams(location.search);
const props: any = { amount: Number(q.get('amount') || 50000), mtn: q.get('mtn') ?? '0777123456', airtel: q.get('airtel') ?? '0752225156', mtnName: 'Ray Tech', airtelName: 'Ray T', reference: 'SYS-ABC123' };
createRoot(document.getElementById('root')!).render(<div style={{ maxWidth: 420, padding: 16 }}><UssdPay {...props} /></div>);`);
w('admin.tsx', `import { createRoot } from 'react-dom/client';
import PayConfigCard from '@/components/admin/PayConfigCard';
createRoot(document.getElementById('root')!).render(<div style={{ maxWidth: 700, padding: 12 }}><PayConfigCard /></div>);`);
w('ways.tsx', `import { createRoot } from 'react-dom/client';
import OtherWays from '@/components/pay/OtherWays';
const q = new URLSearchParams(location.search);
const methods = q.get('empty') ? [] : [
  { id: 'm1', kind: 'bank', label: 'Stanbic transfer', details: 'Account name: Ray Tech\\nAccount number: 9030012345678', link: '' },
  { id: 'm2', kind: 'paypal', label: 'PayPal', details: '<img src=x onerror=window.__pwned=1>', link: 'https://paypal.me/raytech' },
  { id: 'm3', kind: 'paypal', label: 'Bad link', details: 'x', link: 'javascript:window.__pwned=1' },
];
createRoot(document.getElementById('root')!).render(<div style={{ maxWidth: 420, padding: 16 }}><OtherWays methods={methods} reference="SYS-ABC123" /></div>);`);
w('payadmin.tsx', `import { createRoot } from 'react-dom/client';
import PayCard from '@/components/admin/PayCard';
createRoot(document.getElementById('root')!).render(<div style={{ maxWidth: 700, padding: 12 }}><PayCard /></div>);`);
w('art.tsx', `import { createRoot } from 'react-dom/client';
import Spotlight from '@/components/art/Spotlight';
import CommissionBand from '@/components/art/CommissionBand';
const picks = [{ id: 'a1', title: 'Kampala Coffee logo', category: 'Branding', description: '', tools: [], year: '2024', featured: true, w: 800, h: 800, v: 1, color: '#e4572e', tone: '#2b1a14' }, { id: 'a2', title: 'Poster', category: 'Poster', description: '', tools: [], year: '2023', featured: true, w: 800, h: 1000, v: 1, color: '#2ec4b6', tone: '#10201f' }];
createRoot(document.getElementById('root')!).render(<div><Spotlight picks={picks as any} total={12} categories={4} since="2019" onOpen={() => {}} /><CommissionBand /></div>);`);
for (const n of ['pay', 'admin', 'art', 'ways', 'payadmin']) w(n + '.html', `<!doctype html><html lang=en><head><meta charset=utf-8><meta name=viewport content="width=device-width,initial-scale=1"><link rel=stylesheet href="./site.css"></head><body class="bg-zinc-950 text-zinc-100 antialiased"><div id=root></div><script src="./${n}.js"></script></body></html>`);
(async () => {
  const srcs = ['components/pay/UssdPay.tsx', 'components/admin/PayConfigCard.tsx', 'components/admin/adminKit.ts', 'components/art/Spotlight.tsx', 'components/art/CommissionBand.tsx', 'components/pay/OtherWays.tsx', 'components/admin/PayCard.tsx'].map((f) => path.join(root, 'src', f));
  w('site.css', await buildCss(srcs));
  for (const n of ['pay', 'admin', 'art', 'ways', 'payadmin']) await esbuild.build({ entryPoints: [path.join(OUT, n + '.tsx')], bundle: true, outfile: path.join(OUT, n + '.js'), format: 'iife', jsx: 'automatic', define: { 'process.env.NODE_ENV': '"development"' },
    alias: { '@': path.join(root, 'src'), 'next/link': path.join(OUT, 'link.js') }, nodePaths: [path.join(root, 'node_modules'), '/opt/npm-tools/node_modules'], banner: { js: 'var process={env:{NODE_ENV:"development"}};' }, logLevel: 'error' });
  const srv = http.createServer((q, r) => { const u = q.url.split('?')[0].replace(/^\//, ''); const fp = path.join(OUT, u);
    if (fs.existsSync(fp) && fs.statSync(fp).isFile()) { r.writeHead(200, { 'Content-Type': fp.endsWith('.js') ? 'application/javascript' : fp.endsWith('.css') ? 'text/css' : 'text/html' }); return r.end(fs.readFileSync(fp)); } r.writeHead(404); r.end(); });
  await new Promise((r) => srv.listen(PORT, r)); const b = await chromium.launch();
  const mk = async (opts = {}) => { const ctx = await b.newContext({ viewport: { width: 390, height: 844 }, permissions: ['clipboard-read', 'clipboard-write'], ...opts }); const p = await ctx.newPage(); const errs = [];
    p.on('pageerror', (e) => errs.push(String(e).slice(0, 160))); p.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource/.test(m.text())) errs.push(m.text().slice(0, 160)); }); return { p, errs, ctx }; };
  const cfgRoute = (p, config, status = 200) => p.route('**/api/pay/config', (r) => r.fulfill({ status, contentType: 'application/json', body: JSON.stringify({ config }) }));
  const href = (p) => p.getAttribute('a:has-text("Open the PIN screen")', 'href');
  const noScroll = (p) => p.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);

  // ---------- 1. the pay card ----------
  {
    const { p, errs, ctx } = await mk(); await cfgRoute(p, null, 500);
    await p.goto(`http://localhost:${PORT}/pay.html?amount=50000`); await p.waitForSelector('text=Pay with a shortcut');
    ok('the card shows with the compiled-in defaults when the config call fails', await p.isVisible('a:has-text("Open the PIN screen")'));
    ok('MTN line to the MTN number builds the right tel: link (# encoded)', (await href(p)) === 'tel:*165*1*1*0777123456*50000%23', await href(p));
    ok('the code is shown and selectable', (await p.textContent('code[aria-label="Dial code"]')) === '*165*1*1*0777123456*50000#');
    ok('the price, total and an estimated send charge are shown', /UGX 50,000/.test(await p.textContent('dl')) && /send charge/.test(await p.textContent('dl')) && /UGX 500/.test(await p.textContent('dl')));
    ok('the registered name is shown for the customer to check', /Ray Tech/.test(await p.textContent('section')));
    await p.click('[role=radio]:has-text("Airtel")');
    ok('choosing the Airtel line switches to the Airtel number and Airtel menu', (await href(p)) === 'tel:*185*1*1*0752225156*50000%23', await href(p));
    ok('the by-hand steps follow the choice', /\*185#/.test(await p.evaluate(() => document.querySelector('details').textContent)) && /Ray T\b|0752225156/.test(await p.evaluate(() => document.querySelector('details').textContent)));
    await p.click('[role=radio]:has-text("MTN")');
    await p.click('input[type=checkbox]');
    const want = T.grossUp(T.DEFAULT_TARIFFS, 'MTN', 50000);
    ok('ticking "cover our cash-out charge" sends the grossed-up amount', (await href(p)) === `tel:*165*1*1*0777123456*${want}%23`, `${await href(p)} want ${want}`);
    ok('the card shows the extra and the total that match the maths', new RegExp(`\\+UGX ${(want - 50000).toLocaleString('en-US')}`).test(await p.textContent('dl')) && new RegExp(`UGX ${want.toLocaleString('en-US')}`).test(await p.textContent('dl')));
    await p.click('button[aria-label="Copy dial code"]');
    ok('Copy puts the exact code on the clipboard', (await p.evaluate(() => navigator.clipboard.readText())) === `*165*1*1*0777123456*${want}#`);
    ok('no sideways scroll at phone width', await noScroll(p));
    ok('no console errors', errs.length === 0, errs.join(' | '));
    await p.screenshot({ path: path.join(OUT, 'pay-card.png'), fullPage: true });
    await ctx.close();
  }
  // different numbers and amounts
  {
    const { p, ctx } = await mk(); await cfgRoute(p, null, 500);
    await p.goto(`http://localhost:${PORT}/pay.html?amount=50000&mtn=&airtel=0752225156`); await p.waitForSelector('text=Pay with a shortcut');
    ok('MTN payer, only an Airtel number saved: cross-network code (MTN line to the Airtel number)', (await href(p)) === 'tel:*165*1*2*0752225156*50000%23', await href(p));
    await ctx.close();
  }
  for (const [name, q] of [['no numbers saved', 'mtn=&airtel='], ['amount below the 500 minimum', 'amount=300'], ['a landline-looking number only', 'mtn=0212345678&airtel=']]) {
    const { p, ctx } = await mk(); await cfgRoute(p, null, 500);
    await p.goto(`http://localhost:${PORT}/pay.html?${q}`); await p.waitForTimeout(300);
    ok(`nothing is drawn when: ${name}`, (await p.$$('text=Pay with a shortcut')).length === 0);
    await ctx.close();
  }
  // server-side settings change the card
  {
    const cfg = { enabled: true, cover: 'always', tariffs: T.DEFAULT_TARIFFS, templates: { 'MTN>MTN': { code: '*999*{to}*{amount}#', verified: true }, 'MTN>AIRTEL': { code: '', verified: false }, 'AIRTEL>MTN': { code: '*185*1*2*{to}*{amount}#', verified: false }, 'AIRTEL>AIRTEL': { code: '*185*1*1*{to}*{amount}#', verified: false } } };
    const { p, ctx } = await mk(); await cfgRoute(p, cfg);
    await p.goto(`http://localhost:${PORT}/pay.html?amount=50000`); await p.waitForSelector('text=Pay with a shortcut'); await p.waitForTimeout(400);
    const want = T.grossUp(T.DEFAULT_TARIFFS, 'MTN', 50000);
    ok('an admin-edited dial code is used', (await href(p)) === `tel:*999*0777123456*${want}%23`, await href(p));
    ok('"always" mode hides the tick box and says the charge is included', (await p.$$('input[type=checkbox]')).length === 0 && /includes UGX/.test(await p.textContent('section')));
    await ctx.close();
    const c2 = await mk(); await cfgRoute(c2.p, { ...cfg, enabled: false });
    await c2.p.goto(`http://localhost:${PORT}/pay.html`); await c2.p.waitForTimeout(500);
    ok('switching the shortcut off in admin removes the card', (await c2.p.$$('text=Pay with a shortcut')).length === 0); await c2.ctx.close();
    const c3 = await mk(); await cfgRoute(c3.p, { ...cfg, cover: 'never', templates: { ...cfg.templates, 'MTN>MTN': { code: '', verified: false } } });
    await c3.p.goto(`http://localhost:${PORT}/pay.html`); await c3.p.waitForSelector('text=Pay with a shortcut'); await c3.p.waitForTimeout(400);
    ok('an empty dial code for the pair shows the by-hand steps instead of a broken button', (await c3.p.$$('a:has-text("Open the PIN screen")')).length === 0 && /not available for this combination/.test(await c3.p.textContent('section')));
    ok('"never" mode hides the cover tick box', (await c3.p.$$('input[type=checkbox]')).length === 0); await c3.ctx.close();
    const c4 = await mk(); await cfgRoute(c4.p, { ...cfg, cover: 'ask', templates: cfg.templates });
    await c4.p.goto(`http://localhost:${PORT}/pay.html?amount=4999999`); await c4.p.waitForSelector('text=Pay with a shortcut'); await c4.p.waitForTimeout(300); await c4.p.click('input[type=checkbox]');
    ok('a price too big to cover falls back to the plain price with a note', /too large/.test(await c4.p.textContent('section')) && (await c4.p.getAttribute('a:has-text("Open the PIN screen")', 'href')).includes('*4999999%23')); await c4.ctx.close();
  }
  // iPhone note
  {
    const { p, ctx } = await mk({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 Mobile/15E148' }); await cfgRoute(p, null, 500);
    await p.goto(`http://localhost:${PORT}/pay.html`); await p.waitForSelector('text=Pay with a shortcut'); await p.waitForTimeout(200);
    ok('iPhones are told dial links are often blocked', /iPhones often block/.test(await p.textContent('section'))); await ctx.close();
  }
  // ---------- 2. the admin editor ----------
  {
    const { p, errs, ctx } = await mk({ viewport: { width: 390, height: 900 } }); const posts = [];
    await p.route('**/api/admin', async (r) => { const body = JSON.parse(r.request().postData() || '{}'); posts.push(body);
      const j = (o, s = 200) => r.fulfill({ status: s, contentType: 'application/json', body: JSON.stringify(o) });
      if (body.action === 'payconfig.get') return j({ config: null });
      if (body.action === 'pay.get') return j({ pay: { mtnNumber: '0777123456', mtnName: 'Ray', airtelNumber: '0752225156', airtelName: 'Ray', note: '' } });
      if (body.action === 'payconfig.save') { if (/BAD/.test(JSON.stringify(body))) return j({ error: 'MTN cash-out: Could not read "BAD". Use: 500-2500 330' }, 400); return j({ config: body.config }); }
      return j({}, 404); });
    await p.goto(`http://localhost:${PORT}/admin.html`); await p.waitForSelector('text=Auto-pay shortcut and charges');
    ok('the editor loads with four dial codes, all marked untested', (await p.$$('input[aria-label^="Dial code"]')).length === 4 && (await p.$$('text=Not tested yet')).length === 4);
    ok('each code has a Test link built from the saved number', (await p.$$eval('a:has-text("Test with UGX 500")', (a) => a.map((x) => x.getAttribute('href')))).sort().join() === ['tel:*165*1*1*0777123456*500%23', 'tel:*165*1*2*0752225156*500%23', 'tel:*185*1*1*0752225156*500%23', 'tel:*185*1*2*0777123456*500%23'].sort().join());
    ok('Save starts disabled (nothing changed)', await p.isDisabled('button:has-text("Save auto-pay settings")'));
    await p.fill('input[aria-label="Dial code, MTN line to your MTN number"]', '*165*1*1*{to}#');
    ok('a bad dial code shows a plain error and loses its Test link', /must contain \{to\} and \{amount\}/.test(await p.textContent('section')) && (await p.$$('a:has-text("Test with UGX 500")')).length === 3);
    await p.fill('input[aria-label="Dial code, MTN line to your MTN number"]', '*165*1*1*{to}*{amount}#');
    await p.check('label:has-text("Tested on my phone") input >> nth=0');
    ok('ticking Tested hides the "Not tested yet" note for that pair', (await p.$$('text=Not tested yet')).length === 3);
    await p.click('summary:has-text("MTN charges")');
    await p.fill('input[aria-label="Amount to try"]', '70000');
    const g = T.grossUp(T.DEFAULT_TARIFFS, 'MTN', 70000), c = T.calcCharges(T.DEFAULT_TARIFFS, 'MTN', 'MTN', 70000);
    const txt = await p.textContent('section'); const num = (n) => n.toLocaleString('en-US');
    ok('the "Try it" box shows the send charge, cash-out fee, tax and gross-up from the same maths', txt.includes(`UGX ${num(c.sendFee)}`) && txt.includes(`UGX ${num(c.withdrawFee)}`) && txt.includes(`UGX ${num(c.withdrawTax)}`) && txt.includes(`UGX ${num(g)}`), `gross ${g}`);
    await p.click('button:has-text("Save auto-pay settings")'); await p.waitForSelector('text=Saved. Customers see this straight away.');
    const sent = posts.find((x) => x.action === 'payconfig.save').config;
    ok('the save posts every table as text and the codes with their tested flag', typeof sent.tariffs.MTN.send === 'string' && /500-2500 100/.test(sent.tariffs.MTN.send) && sent.templates['MTN>MTN'].verified === true && sent.cover === 'ask' && sent.enabled === true);
    await p.fill('textarea[aria-label="MTN withdraw charges"]', 'BAD');
    await p.click('button:has-text("Save auto-pay settings")'); await p.waitForSelector('text=Could not read');
    ok('a server rejection is shown to the admin in plain words', /Could not read "BAD"/.test(await p.textContent('[role=status]')));
    await p.click('button:has-text("Reset charges to the starting figures")');
    ok('reset restores the starting tables', (await p.inputValue('textarea[aria-label="MTN withdraw charges"]')).startsWith('500-2500 330'));
    ok('no sideways scroll in the editor at phone width', await noScroll(p));
    ok('no console errors in the editor', errs.length === 0, errs.join(' | '));
    await p.screenshot({ path: path.join(OUT, 'admin-card.png'), fullPage: true }); await ctx.close();
  }
  // ---------- 3. the art page header and closing band ----------
  {
    const { p, errs, ctx } = await mk(); await p.goto(`http://localhost:${PORT}/art.html`); await p.waitForSelector('text=Start a project');
    const links = await p.$$eval('a', (a) => a.map((x) => [x.textContent.replace(/\s+/g, ' ').trim(), x.getAttribute('href')]));
    const sp = links.filter(([t]) => t === 'Start a project');
    ok('both "Start a project" buttons (header and closing band) open the website builder', sp.length === 2 && sp.every(([, h]) => h === '/builder'), JSON.stringify(sp));
    ok('"Commission a design" still goes to the design request form (header link and closing band)', links.filter(([t]) => t === 'Commission a design').length === 2 && links.filter(([t]) => t === 'Commission a design').every(([, h]) => h === '/contact?type=design'));
    ok('four crop marks frame the piece', (await p.$$('section[aria-label="Featured work"] span.border-white\\/35')).length === 4);
    ok('the headline is the new one', /works on a signboard and on a phone/.test(await p.textContent('h1')));
    ok('the stats are one plain sentence, not three big numbers', /12 pieces across 4 kinds of work, designing since 2019\./.test(await p.textContent('section')));
    ok('the colour code is shown and is a button', /#E4572E/i.test(await p.textContent('button[aria-label^="Copy colour"]')));
    const hex = 'button[aria-label^="Copy colour"]';
    for (let i = 0; i < 5; i++) {
      await p.click(hex);
      await p.waitForFunction((sel) => /Copied|good colour/.test(document.querySelector(sel).textContent), hex);
      const t = await p.textContent(hex);
      if (i === 0) ok('the first copy says Copied and puts the colour on the clipboard', /^Copied$/.test(t.trim()) && (await p.evaluate(() => navigator.clipboard.readText())).toLowerCase() === '#e4572e', t);
      if (i === 3) ok('copies two to four still just say Copied', /^Copied$/.test(t.trim()), t);
      if (i === 4) ok('the fifth copy earns the hidden compliment', /good colour/.test(t), t);
      await p.waitForFunction((sel) => !/Copied|good colour/.test(document.querySelector(sel).textContent), hex, { timeout: 4000 });
    }
    ok('after the message fades the colour code is back', /#E4572E/i.test(await p.textContent(hex)));
    ok('no sideways scroll at phone width', await noScroll(p));
    ok('no console errors', errs.length === 0, errs.join(' | '));
    await p.screenshot({ path: path.join(OUT, 'art.png'), fullPage: true }); await ctx.close();
    const d = await mk({ viewport: { width: 1280, height: 800 } }); await d.p.goto(`http://localhost:${PORT}/art.html`); await d.p.waitForSelector('text=Start a project');
    ok('no sideways scroll on a laptop either', await noScroll(d.p));
    await d.p.screenshot({ path: path.join(OUT, 'art-desktop.png') }); await d.ctx.close();
  }
  // ---------- 4. extra ways to pay ----------
  {
    const { p, errs, ctx } = await mk({ viewport: { width: 390, height: 844 } }); await p.goto(`http://localhost:${PORT}/ways.html`); await p.waitForSelector('text=Other ways to pay');
    ok('every method is listed with its name', (await p.$$('section[aria-label="Other ways to pay"] li')).length === 3 && /Stanbic transfer/.test(await p.textContent('section')));
    ok('line breaks in the details are kept', await p.evaluate(() => getComputedStyle(document.querySelector('section li p')).whiteSpace) === 'pre-line');
    await p.click('button[aria-label="Copy Stanbic transfer details"]');
    ok('Copy puts the details on the clipboard', (await p.evaluate(() => navigator.clipboard.readText())) === 'Account name: Ray Tech\nAccount number: 9030012345678');
    ok('markup in the details is shown as plain text and never runs', (await p.evaluate(() => !window.__pwned && !document.querySelector('section img'))) && /onerror/.test(await p.textContent('section')));
    const links = await p.$$eval('section a', (a) => a.map((x) => [x.getAttribute('href'), x.getAttribute('target'), x.getAttribute('rel')]));
    ok('only the https link becomes a button, opened safely in a new tab', links.length === 1 && links[0][0] === 'https://paypal.me/raytech' && links[0][1] === '_blank' && /noopener/.test(links[0][2]), JSON.stringify(links));
    ok('the reference and the "choose Other" hint are shown', /SYS-ABC123/.test(await p.textContent('section')) && /choose\s*Other/.test(await p.textContent('section')));
    ok('no sideways scroll', await noScroll(p)); ok('no console errors', errs.length === 0, errs.join(' | '));
    await p.screenshot({ path: path.join(OUT, 'ways.png'), fullPage: true }); await ctx.close();
    const e = await mk(); await e.p.goto(`http://localhost:${PORT}/ways.html?empty=1`); await e.p.waitForTimeout(300);
    ok('no methods saved: nothing is drawn', (await e.p.$$('text=Other ways to pay')).length === 0); await e.ctx.close();
  }
  {
    const { p, errs, ctx } = await mk({ viewport: { width: 390, height: 900 } }); const posts = [];
    await p.route('**/api/admin', async (r) => { const body = JSON.parse(r.request().postData() || '{}'); posts.push(body); const j = (o, st = 200) => r.fulfill({ status: st, contentType: 'application/json', body: JSON.stringify(o) });
      if (body.action === 'pay.get') return j({ pay: { mtnNumber: '0777123456', mtnName: 'Ray', airtelNumber: '', airtelName: '', note: '', methods: [] } });
      if (body.action === 'pay.save') { if (body.pay.methods.some((m) => /^http:/.test(m.link))) return j({ error: 'PayPal: the link must start with https://' }, 400); return j({ pay: body.pay }); }
      return j({}, 404); });
    await p.goto(`http://localhost:${PORT}/payadmin.html`); await p.waitForSelector('text=Other ways to pay (optional)');
    ok('five "Add" buttons offer the kinds of method', (await p.$$('button:has-text("Add ")')).length === 5);
    await p.click('button:has-text("Add bank transfer")');
    ok('adding a bank transfer pre-fills a starter the owner completes', /Account number/.test(await p.inputValue('textarea[aria-label="Details of method 1"]')) && (await p.inputValue('input[aria-label="Name of method 1"]')) === 'Bank transfer');
    await p.fill('textarea[aria-label="Details of method 1"]', 'Bank: Stanbic\nAccount number: 9030012345678');
    await p.click('button:has-text("Add paypal or card link")'); await p.fill('input[aria-label="Link of method 2"]', 'http://paypal.me/x');
    await p.click('button:has-text("Save payment details")'); await p.waitForSelector('text=must start with https://');
    ok('a server rejection of a link is shown in plain words', /PayPal: the link must start with https:\/\//.test(await p.textContent('[role=status]')));
    await p.fill('input[aria-label="Link of method 2"]', 'https://paypal.me/raytech');
    await p.click('button:has-text("Save payment details")'); await p.waitForSelector('text=Saved.');
    const sent = posts.filter((x) => x.action === 'pay.save').pop().pay;
    ok('the save sends the numbers and both methods together', sent.mtnNumber === '0777123456' && sent.methods.length === 2 && sent.methods[0].kind === 'bank' && sent.methods[1].link === 'https://paypal.me/raytech');
    await p.click('button[aria-label^="Remove PayPal"]');
    ok('Remove deletes just that method', (await p.$$('input[aria-label^="Name of method"]')).length === 1);
    ok('no sideways scroll', await noScroll(p)); ok('no console errors', errs.length === 0, errs.join(' | '));
    await p.screenshot({ path: path.join(OUT, 'payadmin.png'), fullPage: true }); await ctx.close();
  }
  await b.close(); srv.close(); fs.mkdirSync('/tmp/payshots', { recursive: true }); for (const f of ['pay-card.png', 'admin-card.png', 'art.png', 'art-desktop.png', 'ways.png', 'payadmin.png']) fs.copyFileSync(path.join(OUT, f), '/tmp/payshots/' + f);
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})().catch((e) => { console.error(e); process.exit(1); });
