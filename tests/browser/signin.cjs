// Real-browser check of the owner sign-in experience on an exported Pro site (stretched passcode, real PBKDF2 work factor).
//   node tests/build-lib.mjs && node tests/browser/gen-sites.cjs /tmp/sites && node tests/browser/signin.cjs
const http = require('http'), fs = require('fs'), path = require('path'), assert = require('assert'); const { chromium } = require('./pw.cjs');
const ROOT = '/tmp/sites', PASS = 'browser-test-pass-9', MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.jpg': 'image/jpeg' };
const srv = http.createServer((q, r) => { const p = path.join(ROOT, decodeURIComponent(q.url.split('?')[0])); const f = fs.existsSync(p) && fs.statSync(p).isDirectory() ? path.join(p, 'index.html') : p; if (!fs.existsSync(f)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': MIME[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
let pass = 0, failed = 0; const t = async (n, fn) => { try { await fn(); pass++; console.log('PASS ', n); } catch (e) { failed++; console.log('FAIL ', n, '\n     ', String(e.stack || e).split('\n').slice(0, 4).join('\n      ')); } };
(async () => {
  await new Promise((r) => srv.listen(8791, r)); const browser = await chromium.launch({ headless: true, args: ['--no-sandbox'] });
  const open = async () => { const ctx = await browser.newContext({ viewport: { width: 390, height: 780 }, hasTouch: true, isMobile: true }); const page = await ctx.newPage(); const errs = []; page.on('pageerror', (e) => errs.push(String(e))); page.on('console', (m) => m.type() === 'error' && errs.push(m.text())); await page.addInitScript(() => { window.__v = []; document.addEventListener('securitypolicyviolation', (e) => window.__v.push(e.effectiveDirective)); }); await page.goto('http://localhost:8791/pro-bakery/#admin'); await page.waitForSelector('#pw'); return { ctx, page, errs }; };
  await t('login on a phone: show/hide works, wrong passcodes count down, the right one opens the admin (real 200,000-round check), no console errors or CSP violations', async () => {
    const { ctx, page, errs } = await open(); assert.equal(await page.getAttribute('#pw', 'type'), 'password'); await page.click('[data-act=peek]'); assert.equal(await page.getAttribute('#pw', 'type'), 'text'); await page.click('[data-act=peek]'); assert.equal(await page.getAttribute('#pw', 'type'), 'password');
    await page.click('[data-act=login]'); await page.waitForFunction(() => /Type your passcode/.test(document.getElementById('lgmsg').textContent));
    await page.fill('#pw', 'not-the-passcode'); await page.click('[data-act=login]'); await page.waitForFunction(() => /4 tries left/.test(document.getElementById('lgmsg').textContent), null, { timeout: 15000 });
    const btn = await page.textContent('[data-act=login]'); assert.equal(btn, 'Sign in', 'button text restored after a wrong passcode');
    await page.fill('#pw', PASS); await page.click('[data-act=login]'); await page.waitForSelector('.am', { timeout: 20000 });
    const box = await page.evaluate(() => { const e = document.getElementById('pw'); return null; }); assert.deepEqual(await page.evaluate(() => window.__v), [], 'CSP violations'); assert.deepEqual(errs, [], errs.join('|')); await ctx.close();
  });
  await t('change passcode in the admin: live meter, mismatch caught, then the new passcode signs in after a reload', async () => {
    const { ctx, page, errs } = await open(); await page.fill('#pw', PASS); await page.click('[data-act=login]'); await page.waitForSelector('.am', { timeout: 20000 });
    await page.click('.tb [data-act=at][data-v=sec]'); await page.waitForSelector('#pw1');
    await page.fill('#pw1', 'short'); assert.equal(await page.getAttribute('#pm .pm', 'data-n'), '1'); await page.fill('#pw1', 'river maple stone lantern 84'); assert.equal(await page.getAttribute('#pm .pm', 'data-n'), '4');
    await page.fill('#pw2', 'river maple stone lantern 85'); await page.click('[data-act=pw]'); await page.waitForFunction(() => /do not match/.test(document.querySelector('.toast').textContent));
    await page.fill('#pw2', 'river maple stone lantern 84'); await page.click('[data-act=pw]'); await page.waitForFunction(() => /Passcode changed/.test(document.querySelector('.toast').textContent), null, { timeout: 15000 });
    await page.reload(); await page.waitForSelector('#pw'); await page.fill('#pw', PASS); await page.click('[data-act=login]'); await page.waitForFunction(() => /Wrong passcode/.test(document.getElementById('lgmsg').textContent), null, { timeout: 15000 });
    await page.fill('#pw', 'river maple stone lantern 84'); await page.click('[data-act=login]'); await page.waitForSelector('.am', { timeout: 20000 }); assert.deepEqual(errs, [], errs.join('|')); await ctx.close();
  });
  console.log(`\n${pass} passed, ${failed} failed`); await browser.close(); srv.close(); process.exit(failed ? 1 : 0);
})();
