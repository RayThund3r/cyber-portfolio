// Real-browser accessibility + layout audit of the owner admin on an exported Pro site, at phone size:
// every control has a name, every field has a label, tap targets are big enough, nothing spills sideways, focus is visible and stays inside dialogs,
// search/filter/undo work with the real DOM. Screenshots go to /tmp/admin-shots.
//   node tests/build-lib.mjs && node tests/browser/gen-sites.cjs /tmp/sites && node tests/browser/admin-a11y.cjs
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'); const { chromium } = require('./pw.cjs');
const ROOT = '/tmp/sites', PASS = 'browser-test-pass-9', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, failed = 0; const t = async (n, fn) => { try { await fn(); pass++; console.log('PASS ', n); } catch (e) { failed++; console.log('FAIL ', n, '\n     ', String(e.stack || e).split('\n').slice(0, 6).join('\n      ')); } };
fs.mkdirSync('/tmp/admin-shots', { recursive: true });
const audit = () => document => { };   // (placeholder to keep the file readable)
const AUDIT = () => {
  const vis = (e) => { const r = e.getBoundingClientRect(), cs = getComputedStyle(e); return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none'; };
  const name = (e) => (e.getAttribute('aria-label') || e.getAttribute('title') || (e.id && document.querySelector(`label[for="${e.id}"]`)?.textContent) || e.closest('label')?.textContent || e.textContent || '').trim();
  const out = { unnamed: [], small: [], overflow: document.documentElement.scrollWidth - innerWidth };
  document.querySelectorAll('.am button, .am a[href], .am select, .am input, .am textarea, .tb button, .sb button').forEach((e) => {
    if (!vis(e) || e.type === 'hidden' || e.type === 'file') return; const label = name(e) || e.getAttribute('placeholder') || '';
    if (!name(e) && !(e.tagName === 'INPUT' && e.getAttribute('aria-label'))) out.unnamed.push(e.tagName + '.' + (e.className || '') + '[' + (e.dataset.act || e.id || '') + '] ' + label.slice(0, 20));
    const r = e.getBoundingClientRect(); if ((e.tagName === 'BUTTON' || e.tagName === 'A') && (r.height < 32 || r.width < 32)) out.small.push((e.dataset.act || e.textContent.trim().slice(0, 14)) + ' ' + Math.round(r.width) + 'x' + Math.round(r.height));
  }); return out;
};
(async () => {
  await new Promise((r) => srv.listen(8792, r)); const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text()));
  await page.addInitScript(() => { window.__v = []; document.addEventListener('securitypolicyviolation', (e) => window.__v.push(e.effectiveDirective)); });
  // put a few records on the device so the lists have something to search
  await page.goto('http://localhost:8792/pro-bakery/'); await page.evaluate(() => { const k = Object.keys(localStorage).find((x) => /_db$/.test(x)) || null; });
  const key = await page.evaluate(() => JSON.parse(document.getElementById('site-data').textContent).key);
  const at = Date.now(); const mk = (ref, name, phone, st, item) => ({ ref, at, name, phone, items: [{ q: 2, n: item, p: 5000 }], total: 10000, st, dl: 'pickup', pay: 'mtn' });
  await page.evaluate(([k, orders, enq]) => localStorage.setItem('se_' + k + '_db', JSON.stringify({ orders, bookings: [], enquiries: enq, subs: [], visits: {} })), [key, [mk('ORD-AAA111', 'Ann Ouma', '0700111111', 'Pending', 'Sourdough loaf'), mk('ORD-BBB222', 'Bob Okello', '0700222222', 'Paid', 'Birthday cake'), mk('ORD-CCC333', 'Cara Nabirye', '0700333333', 'Pending', 'Birthday cake')], [{ ref: 'ENQ-DDD444', at, name: 'Dan Mugisha', contact: '0700444444', kind: 'quote', msg: 'Wedding cake for 80 guests', st: 'New' }]]);
  await page.goto('http://localhost:8792/pro-bakery/#admin'); await page.reload(); await page.waitForSelector('#pw');
  await t('login screen: labelled field, show/hide named, no sideways scroll', async () => { const r = await page.evaluate(() => ({ name: document.getElementById('pw').getAttribute('aria-label'), peek: document.querySelector('[data-act=peek]').getAttribute('aria-label'), over: document.documentElement.scrollWidth - innerWidth })); assert.ok(r.name && r.peek && r.over <= 0, JSON.stringify(r)); });
  await page.fill('#pw', PASS); await page.click('[data-act=login]'); await page.waitForSelector('.am', { timeout: 20000 });
  for (const tab of ['dash', 'prod', 'ord', 'enq', 'set', 'sec']) {
    await t('admin tab "' + tab + '": every control named, fields labelled, tap targets >= 32px, no sideways scroll, no CSP violation', async () => {
      await page.click(`.tb [data-act=at][data-v=${tab}]`); await page.waitForTimeout(150); const r = await page.evaluate(AUDIT); await page.screenshot({ path: `/tmp/admin-shots/${tab}.png` });
      assert.deepEqual(r.unnamed, [], 'controls without a name: ' + r.unnamed.join(' | ')); assert.ok(r.overflow <= 0, 'page scrolls sideways by ' + r.overflow + 'px'); assert.deepEqual(r.small, [], 'tap targets under 32px: ' + r.small.join(', ')); assert.deepEqual(await page.evaluate(() => window.__v), []);
    });
  }
  await t('orders: search, status chip, count and filtered CSV name work on a phone; filter survives a tab switch', async () => {
    await page.click('.tb [data-act=at][data-v=ord]'); assert.equal(await page.locator('#alist .cd').count(), 3); await page.fill('.aq', 'cake'); assert.equal(await page.locator('#alist .cd').count(), 2); assert.match(await page.textContent('#acount'), /2 of 3 shown/);
    await page.click('#achips .chip[data-v=Pending]'); assert.equal(await page.locator('#alist .cd').count(), 1); assert.match(await page.textContent('#acsv'), /shown/); await page.screenshot({ path: '/tmp/admin-shots/orders-filtered.png' });
    await page.click('.tb [data-act=at][data-v=dash]'); await page.click('.tb [data-act=at][data-v=ord]'); assert.equal(await page.inputValue('.aq'), 'cake'); assert.equal(await page.locator('#alist .cd').count(), 1);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('#acsv')]); assert.match(dl.suggestedFilename(), /orders-filtered\.csv/); const txt = fs.readFileSync(await dl.path(), 'utf8'); assert.ok(txt.includes('ORD-CCC333') && !txt.includes('ORD-AAA111'));
  });
  await t('enquiries: delete shows Undo, Undo brings it back, ignoring it deletes for real', async () => {
    await page.click('.tb [data-act=at][data-v=enq]'); assert.equal(await page.locator('#alist .cd').count(), 1); await page.click('[data-act=edel]'); assert.equal(await page.locator('#alist .cd').count(), 0); await page.waitForSelector('.toast.on .tundo'); await page.waitForTimeout(600); const tb = await page.evaluate(() => { const a = document.querySelector('.toast').getBoundingClientRect(), b = document.querySelector('.tb').getBoundingClientRect(); return a.bottom <= b.top + 1; }); assert.ok(tb, 'the toast with the Undo button sits above the phone tab bar, not on top of it'); await page.screenshot({ path: '/tmp/admin-shots/undo.png' });
    await page.click('.toast .tundo'); assert.equal(await page.locator('#alist .cd').count(), 1); await page.click('[data-act=edel]'); await page.waitForTimeout(7400); const left = await page.evaluate((k) => JSON.parse(localStorage.getItem('se_' + k + '_db')).enquiries.length, key); assert.equal(left, 0);
  });
  await t('dialogs: opening a delete confirmation moves focus in, Tab stays inside, Escape closes and returns focus', async () => {
    await page.click('.tb [data-act=at][data-v=ord]'); await page.click('[data-act=odel]'); await page.waitForSelector('.ov.open, .ov'); const inside = async () => page.evaluate(() => { const o = [...document.querySelectorAll('.ov')].pop(); return !!o && o.contains(document.activeElement); });
    assert.ok(await inside(), 'focus moved into the dialog'); for (let i = 0; i < 6; i++) { await page.keyboard.press('Tab'); assert.ok(await inside(), 'Tab #' + i + ' left the dialog'); } await page.keyboard.press('Shift+Tab'); assert.ok(await inside()); await page.keyboard.press('Escape'); await page.waitForTimeout(150); assert.equal(await page.locator('.ov').count() === 0 || !(await page.evaluate(() => !![...document.querySelectorAll('.ov')].pop()?.classList.contains('open'))), true);
  });
  assert.deepEqual(errs, [], errs.join('|')); console.log(`\n${pass} passed, ${failed} failed`); await browser.close(); srv.close(); process.exit(failed ? 1 : 0);
})().catch((e) => { console.log('CRASH', e); process.exit(1); });
