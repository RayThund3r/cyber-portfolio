// Pro-site pipeline tests: editor settings → sanitize → generate → run in the engine. Run: node tests/build-lib.mjs && node tests/builder.pro.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import vm from 'node:vm';
const require = createRequire(import.meta.url);
const B = (n) => require('./.build/' + n + '.js'); const { makeEnv } = require('./dom.js'); const Core = require('../engine/core.js');
const { sanitizeConfig } = B('sanitize'), { buildSite } = B('generate'), { defaultConfig } = B('schema'), P = B('pro'), { sha256, hashPass } = B('sha256'), { applyOps } = B('ops'), { readinessWarnings } = B('readiness');
const queue = []; const t = (n, f) => queue.push([n, f]); const R = (n) => Math.floor(Math.random() * n);
const mkPro = (mode = 'shop', patch) => { const c = defaultConfig(); c.kind = 'pro'; c.pro = P.defaultPro(mode); if (patch) patch(c.pro); return sanitizeConfig(c); };
const site = (cfg, mode = 'view') => { const h = buildSite(cfg, { mode, assetSrc: (i) => 'assets/img-' + i + '.jpg' }).html; return JSON.parse(h.match(/<script type="application\/json" id="site-data">([\s\S]*?)<\/script>/)[1]); };

t('TypeScript SHA-256 == engine SHA-256 == Node crypto (3,000 random inputs); hashPass parity', () => {
  for (let i = 0; i < 3000; i++) { const s = i % 2 ? crypto.randomBytes(R(150)).toString('latin1') : String.fromCodePoint(...Array.from({ length: R(30) }, () => 32 + R(0x2fff))); const n = crypto.createHash('sha256').update(s, 'utf8').digest('hex'); assert.equal(sha256(s), n); assert.equal(Core.sha256(s), n); }
  assert.equal(hashPass('k1', 'pw'), Core.hashPass('k1', 'pw'));
});
t('defaultPro survives sanitize unchanged (idempotent) for every mode', () => { for (const m of ['shop', 'book', 'quote', 'none']) { const c = mkPro(m); assert.equal(JSON.stringify(sanitizeConfig(c)), JSON.stringify(c)); assert.equal(c.kind, 'pro'); assert.match(c.pro.key, /^[a-z0-9]{8}$/); } });
t('classic sites are untouched: no kind/pro keys, identical output path', () => { const c = sanitizeConfig(defaultConfig()); assert.ok(!('kind' in c) && !('pro' in c)); const out = buildSite(c, { mode: 'export', assetSrc: (i) => i }); assert.ok(out.html.includes('bootstrap') && out.files.some((f) => f.name === 'js/script.js')); });
t('export file set, embedded data == site-data.json, no editor/preview markers', () => {
  const out = buildSite(mkPro(), { mode: 'export', assetSrc: (i) => 'assets/img-' + i + '.jpg' }); const names = out.files.map((f) => f.name).sort();
  assert.deepEqual(names, ['css/app.css', 'index.html', 'js/app.js', 'js/core.js', 'site-data.json']);
  const emb = JSON.parse(out.html.match(/id="site-data">([\s\S]*?)<\/script>/)[1]), file = JSON.parse(out.files.find((f) => f.name === 'site-data.json').text); assert.deepEqual(emb, file);
  assert.ok(out.html.includes('src="js/core.js"') && out.html.includes('href="css/app.css"') && !out.html.includes('FRAME') && !/preview":true/.test(out.html)); assert.ok(out.html.includes('application/ld+json') && out.html.includes('<noscript>'));
});
t('compile mapping: closed days, deposits, section order/hiding, asset URLs, endpoint https-only, owner hash rules', () => {
  const c = mkPro('book', (p) => { p.booking.closed0 = false; p.booking.closed3 = true; p.booking.deposit = 'Cut=20000'; p.setup.order = [{ id: 'faq', show: true }, { id: 'about', show: false }, { id: 'book', show: true }]; p.hero.slides[0].u = 'asset:abcd1234'; p.contact.endpoint = 'http://insecure.example'; p.owner.adminHash = 'a'.repeat(64); });
  const s = site(c, 'export'); assert.deepEqual(s.bk.closed, [3]); assert.equal(s.bk.deposit, 'Cut=20000'); assert.deepEqual(s.sec, ['hero', 'faq', 'book']); assert.equal(s.hero.slides[0].u, 'assets/img-abcd1234.jpg'); assert.equal(s.ep, ''); assert.equal(s.adm.h, 'a'.repeat(64));
  assert.equal(site(c, 'preview').adm.h, hashPass(c.pro.key, 'demo'), 'preview/demo uses the known demo passcode'); assert.equal(site(c, 'view').preview, true);
  const o = buildSite(c, { mode: 'export', assetSrc: (i) => i, adminHash: 'b'.repeat(64) }); assert.equal(JSON.parse(o.files.find((f) => f.name === 'site-data.json').text).adm.h, 'a'.repeat(64), 'customer passcode beats a generated one');
  const noOwn = mkPro('shop'); assert.equal(JSON.parse(buildSite(noOwn, { mode: 'export', assetSrc: (i) => i, adminHash: 'c'.repeat(64) }).files.find((f) => f.name === 'site-data.json').text).adm.h, 'c'.repeat(64), 'generated passcode used when the customer set none');
  const ok = mkPro('shop', (p) => { p.contact.endpoint = 'https://formspree.io/f/x'; }); assert.equal(site(ok, 'export').ep, 'https://formspree.io/f/x');
});
t('CLOUD in the compiled site: only in the finished download, only when enabled AND the server gave an address; never in previews', () => {
  const c = mkPro('shop'); const exp = (cfg, o = {}) => JSON.parse(buildSite(cfg, { mode: 'export', assetSrc: (i) => i, ...o }).files.find((f) => f.name === 'site-data.json').text);
  assert.deepEqual(exp(c, { cloudUrl: 'https://platform.example' }).cloud, { u: 'https://platform.example', id: c.pro.key });
  assert.ok(!('cloud' in exp(c)), 'no server address → no cloud'); assert.ok(!('cloud' in exp(mkPro('shop', (p) => { p.features.cloud = false; }), { cloudUrl: 'https://platform.example' })), 'owner switched it off');
  for (const m of ['preview', 'view']) assert.ok(!('cloud' in JSON.parse(buildSite(c, { mode: m, assetSrc: (i) => i, cloudUrl: 'https://platform.example' }).html.match(/id="site-data">([\s\S]*?)<\/script>/)[1])), m + ': previews never carry the cloud address');
});
t('passcode companion: cloudVerifier accepts ONLY a sha256 hex string; matches the engine + server formula', () => {
  const { cloudToken, cloudVerifier } = B('sha256'); assert.equal(cloudToken('k1', 'pw'), Core.cloudToken('k1', 'pw')); assert.equal(cloudVerifier(cloudToken('k1', 'pw')), Core.cloudVerifier(Core.cloudToken('k1', 'pw')));
  for (const bad of ['plain', 'A'.repeat(64), 5, null, 'f'.repeat(63)]) assert.equal(mkPro('shop', (p) => { p.owner.cloudVerifier = bad; }).pro.owner.cloudVerifier, ''); assert.equal(mkPro('shop', (p) => { p.owner.cloudVerifier = 'e'.repeat(64); }).pro.owner.cloudVerifier, 'e'.repeat(64));
  const f = P.PRO_GROUPS.find((g) => g.id === 'owner').fields; assert.ok(f.find((x) => x.key === 'cloudVerifier').hidden && f.find((x) => x.key === 'adminHash').companion === 'cloudVerifier');
});
t('passcode strength: builder and engine give IDENTICAL verdicts (and the right ones)', () => {
  const { passwordWeakness } = B('sha256'); const avoid = ['Mama Pima Bakery', '0700123456'];
  const weak = ['', 'short', '123456789', '1234567890', 'aaaaaaaaaa', 'abcdefghij', 'ABCDEFGHJK', 'Password123!', 'welcome2026X', 'qwertyuiop12', 'mama-pima-2026', 'x0700123456y', 'ab ab ab ab', '0000000000a'];
  const strong = ['tiger-lamp-84!x', 'Zx9#kLmQ2w', 'correct horse battery staple', 'okapi_Violin_71', 'sunrise7Harbour'];
  for (const p of weak) { assert.ok(passwordWeakness(p, avoid), 'builder should reject: ' + JSON.stringify(p)); assert.ok(Core.passWeak(p, avoid), 'engine should reject: ' + JSON.stringify(p)); }
  for (const p of strong) { assert.equal(passwordWeakness(p, avoid), '', 'builder should accept: ' + p); assert.equal(Core.passWeak(p, avoid), '', 'engine should accept: ' + p); }
  const rnd = () => Array.from({ length: Math.floor(Math.random() * 24) }, () => 'aA1!_ zq9mamapima0700'.charAt(Math.floor(Math.random() * 21))).join('');
  for (let i = 0; i < 20000; i++) { const p = rnd(); assert.equal(passwordWeakness(p, avoid), Core.passWeak(p, avoid), 'verdicts differ for ' + JSON.stringify(p)); }
});
t('READABLE accent text on BOTH themes: for any brand colour the generated text accents reach WCAG 4.5:1 on the light and the dark background', () => {
  const lum = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); };
  const cr = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
  const colours = ['#eab308', '#fde047', '#b45309', '#1e3a8a', '#000000', '#ffffff', '#be185d', '#0d9488', '#f97316', '#111827', '#22c55e', '#7c3aed']; for (let i = 0; i < 300; i++) colours.push('#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'));
  for (const c of colours) { const a = P.textAccents(c); assert.ok(cr(a.light, '#f7f8fb') >= 4.5, `light text for ${c} → ${a.light} only ${cr(a.light, '#f7f8fb').toFixed(2)}`); assert.ok(cr(a.dark, '#141a25') >= 4.5, `dark text for ${c} → ${a.dark} only ${cr(a.dark, '#141a25').toFixed(2)}`); }
  assert.equal(P.textAccents('#0b3d91').light, '#0b3d91', 'an already-readable colour is left exactly as chosen'); const css = P.proVars(mkPro('shop').pro); assert.ok(/--actl:#[0-9a-f]{6};--actd:#[0-9a-f]{6}/.test(css));
});
t('STRICT CSP on exported Pro sites: scripts only from the site itself (no inline, no eval), nothing framed/embedded, connect-src limited to self + the cloud + the e-mail endpoint', () => {
  const exp = (cfg, o = {}) => buildSite(cfg, { mode: 'export', assetSrc: (i) => i, ...o }); const cspOf = (html) => { const m = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]*)">/); return m ? m[1].replace(/&#39;/g, "'").replace(/&amp;/g, '&') : null; };
  const c = mkPro('shop', (p) => { p.contact.endpoint = 'https://formspree.io/f/abc'; }); const html = exp(c, { cloudUrl: 'https://platform.example' }).html; const csp = cspOf(html);
  assert.ok(csp, 'CSP meta present'); assert.ok(html.indexOf('Content-Security-Policy') < html.indexOf('<link rel="icon"') && html.indexOf('Content-Security-Policy') < html.indexOf('<script'), 'declared before anything else loads');
  const d = Object.fromEntries(csp.split('; ').map((x) => [x.split(' ')[0], x.split(' ').slice(1)]));
  assert.deepEqual(d['default-src'], ["'none'"]); assert.deepEqual(d['script-src'], ["'self'"], 'scripts: own files only — no unsafe-inline, no unsafe-eval'); assert.ok(!/unsafe-eval/.test(csp) && !d['script-src'].includes("'unsafe-inline'"));
  assert.deepEqual(d['connect-src'], ["'self'", 'https://platform.example', 'https://formspree.io'], 'may only talk to itself, the cloud inbox and the e-mail endpoint (origins only)'); assert.deepEqual(d['form-action'], ["'none'"]); assert.deepEqual(d['base-uri'], ["'none'"]); assert.deepEqual(d['object-src'], ["'none'"]);
  assert.deepEqual(cspOf(exp(mkPro('shop')).html).match(/connect-src ([^;]*)/)[1].split(' '), ["'self'"], 'no cloud, no endpoint → only itself');
  // the page itself must comply: every <script> is external or a non-executable data block; no inline event handlers; no javascript: URLs
  const scripts = [...html.matchAll(/<script\b([^>]*)>/g)].map((m) => m[1]); assert.ok(scripts.length >= 4 && scripts.every((a) => /\bsrc="/.test(a) || /type="application\/(ld\+)?json"/.test(a)), 'inline executable script found: ' + JSON.stringify(scripts));
  assert.ok(!/\son[a-z]+\s*=/i.test(html.replace(/<script[\s\S]*?<\/script>/g, '')), 'inline event handler attribute in the generated page'); assert.ok(!/href="javascript:/i.test(html));
  // a customer's own code would be blocked by the policy → the policy is left out, and the README says so
  for (const patch of [(p) => {}, ]) { /* placeholder to keep structure */ }
  const withJs = mkPro('shop'); withJs.code = { css: '', js: 'console.log(1)', head: '' }; assert.equal(cspOf(exp(withJs).html), null, 'custom JS → no CSP');
  const withHead = mkPro('shop'); withHead.code = { css: '', js: '', head: '<script src="https://analytics.example/a.js"></script>' }; assert.equal(cspOf(exp(withHead).html), null, 'custom head → no CSP');
  const withCss = mkPro('shop'); withCss.code = { css: 'body{margin:0}', js: '', head: '' }; assert.ok(cspOf(exp(withCss).html), 'custom CSS alone keeps the CSP');
  for (const m of ['preview', 'view']) assert.equal(cspOf(buildSite(c, { mode: m, assetSrc: (i) => i }).html), null, m + ': previews run inline scripts, so no CSP there');
  assert.ok(/strict Content-Security-Policy/.test(P.readmePro(c))); const evil = P.proCsp({ cloudUrl: 'https://x.example"; script-src *; "', endpoint: 'javascript:alert(1)' }); assert.ok(!/script-src \*/.test(evil) && !/javascript:/.test(evil), 'hostile URLs can not alter the policy: ' + evil);
});
t('next.config.ts sends transport-security and API headers', () => {
  const cfg = require('node:fs').readFileSync(new URL('../next.config.ts', import.meta.url), 'utf8');
  for (const must of ['Strict-Transport-Security', 'max-age=63072000', 'Cross-Origin-Opener-Policy', 'same-origin', 'X-Frame-Options', 'nosniff', 'Referrer-Policy', 'Permissions-Policy', '/api/:path*', "default-src 'none'; frame-ancestors 'none'"]) assert.ok(cfg.includes(must), 'next.config.ts is missing: ' + must); const hsts = cfg.match(/Strict-Transport-Security", value: "([^"]*)"/)[1]; assert.ok(!/preload/i.test(hsts) && /includeSubDomains/.test(hsts), 'HSTS value must not use preload (irreversible): ' + hsts);
});
t('STRETCHED PASSCODES: builder TS == engine JS == Node native; the generated site records the scheme; legacy sites stay legacy', () => {
  const L = B('sha256'); const nat = (p, s, it) => crypto.pbkdf2Sync(Buffer.from(p, 'utf8'), Buffer.from(s, 'utf8'), it, 32, 'sha256').toString('hex');
  for (const p of ['', 'a', 'x'.repeat(64), 'x'.repeat(65), 'Ünï 日本 🍞', 'tiger-lamp-84!x']) for (const s of ['sitepass:abc', 'x'.repeat(55), 'x'.repeat(56), 'x'.repeat(120)]) for (const it of [1, 2, 9, 400]) { const n = nat(p, s, it); assert.equal(L.pbkdf2(p, s, it), n); assert.equal(Core.pbkdf2(p, s, it), n); }
  for (let i = 0; i < 200; i++) { const pass = Array.from({ length: R(140) }, () => String.fromCharCode(32 + R(3000))).join(''), salt = 'sitepass:' + Math.random().toString(36).slice(2, 2 + R(90)), it = 1 + R(40); assert.equal(L.pbkdf2(pass, salt, it), nat(pass, salt, it)); assert.equal(Core.pbkdf2(pass, salt, it), nat(pass, salt, it)); }
  assert.equal(L.stretch('abcd1234', 'tiger-lamp-84!x'), Core.stretch('abcd1234', 'tiger-lamp-84!x')); assert.equal(L.loginHash('k'), Core.loginHash('k')); assert.equal(L.cloudTokenFrom('k'), Core.cloudTokenFrom('k')); assert.ok(L.PBKDF2_N >= 200000 && L.PBKDF2_N === Core.PBKDF2_N);
  const exp = (cfg, o = {}) => JSON.parse(buildSite(cfg, { mode: 'export', assetSrc: (i) => i, ...o }).files.find((f) => f.name === 'site-data.json').text);
  const v2 = mkPro('shop', (p) => { const k = L.stretch(p.key, 'tiger-lamp-84!x', 200); p.owner.adminHash = L.loginHash(k); p.owner.cloudVerifier = L.cloudVerifier(L.cloudTokenFrom(k)); p.owner.hv = '2'; });
  assert.deepEqual(exp(v2).adm, { h: v2.pro.owner.adminHash, v: 2, n: L.PBKDF2_N }, 'a stretched passcode is published with its scheme and work factor');
  const v1 = mkPro('shop', (p) => { p.owner.adminHash = L.hashPass(p.key, 'legacy-pass-1'); }); assert.deepEqual(exp(v1).adm, { h: v1.pro.owner.adminHash }, 'legacy passcodes stay legacy until re-entered');
  assert.deepEqual(exp(mkPro('shop'), { adminHash: 'c'.repeat(64), adminVer: 2 }).adm, { h: 'c'.repeat(64), v: 2, n: L.PBKDF2_N }, 'a server-generated passcode is published as stretched'); assert.deepEqual(exp(mkPro('shop'), { adminHash: 'c'.repeat(64) }).adm, { h: 'c'.repeat(64) });
  for (const m of ['preview', 'view']) assert.ok(!('v' in JSON.parse(buildSite(v2, { mode: m, assetSrc: (i) => i }).html.match(/id="site-data">([\s\S]*?)<\/script>/)[1]).adm), m + ': previews use the throwaway demo passcode');
  for (const bad of ['1', 'x', 2, null, '22']) assert.equal(mkPro('shop', (p) => { p.owner.hv = bad; }).pro.owner.hv, '', 'hv accepts only "" or "2": ' + bad); assert.equal(mkPro('shop', (p) => { p.owner.hv = '2'; }).pro.owner.hv, '2');
});
t('THE EXPORTED STRETCHED SITE RUNS IN THE ENGINE at the real work factor: the right passcode opens the admin, wrong ones and the published hash itself do not', async () => {
  const L = B('sha256'); const PW = 'tiger-lamp-84!x'; const c = mkPro('shop', (p) => { p.business.name = 'Stretch Shop'; p.business.wa = '0700123456'; const k = L.stretch(p.key, PW); p.owner.adminHash = L.loginHash(k); p.owner.cloudVerifier = L.cloudVerifier(L.cloudTokenFrom(k)); p.owner.hv = '2'; });
  const mkEnv = () => { const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); const { files } = buildSite(c, { mode: 'export', assetSrc: (i) => i }); e.sb.parent = { postMessage() {} }; e.doc.getElementById('site-data').textContent = files.find((f) => f.name === 'site-data.json').text; vm.runInContext(files.find((f) => f.name === 'js/core.js').text, e.ctx); vm.runInContext(files.find((f) => f.name === 'js/app.js').text, e.ctx); return e; };
  const until = async (cond, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (cond()) return true; await new Promise((r) => setTimeout(r, 20)); } return false; };
  const attempt = async (e, pw) => { e.loc.hash = '#admin'; e.type(e.$('#pw'), pw); e.click(e.$('[data-act=login]')); assert.equal(e.$('[data-act=login]').textContent, 'Checking…', 'the button tells the owner the (slow) check is running'); await e.sleep(900); return !!e.$('.am'); };
  let e = mkEnv(); assert.ok(await attempt(e, PW), 'right passcode must open the admin');
  e = mkEnv(); assert.ok(!(await attempt(e, 'tiger-lamp-84!y')), 'a near-miss is refused'); e = mkEnv(); assert.ok(!(await attempt(e, c.pro.owner.adminHash)), 'PASS-THE-HASH: typing the published hash as the passcode does not work'); e = mkEnv(); assert.ok(!(await attempt(e, L.stretch(c.pro.key, PW))), 'neither does the intermediate master key');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('PASSCODE METER + SUGGESTER: builder and engine agree on every score; a refused passcode is never above Weak; suggestions are random, well-formed and pass the strength rules', () => {
  const L = B('sha256'); const avoid = ['Pima & Sons', '0772123456']; const R2 = (n) => Math.floor(Math.random() * n);
  const alpha = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789-_ !#'; let tried = 0;
  for (let i = 0; i < 3000; i++) { const len = R2(26); let p = ''; for (let j = 0; j < len; j++) p += alpha[R2(alpha.length)]; const a = L.passwordStrength(p, avoid), b = Core.passScore(p, avoid); assert.equal(a.n, b.n, 'score parity for ' + JSON.stringify(p)); assert.equal(a.label, b.label); assert.equal(a.tip, b.tip); if (L.passwordWeakness(p, avoid)) { assert.ok(a.n <= 1, 'a refused passcode must not look fine: ' + p); tried++; } else assert.ok(a.n >= 2, 'an accepted passcode is at least Okay: ' + p); }
  assert.ok(tried > 100, 'the fuzz really exercised refused passcodes');
  assert.equal(L.passwordStrength('').n, 0); assert.equal(L.passwordStrength('river maple stone lantern 84').n, 4); assert.equal(L.passwordStrength('tiger-lamp-84!x').n, 3);
  const seen = new Set(); for (let i = 0; i < 300; i++) { const sgs = L.suggestPasscode(); assert.match(sgs, /^([a-z]+-){5}\d{2}$/, 'five words and a number: ' + sgs); assert.equal(L.passwordWeakness(sgs, avoid), '', 'a suggestion must pass the rules: ' + sgs); assert.ok(L.passwordStrength(sgs, avoid).n >= 3, 'and score at least Good: ' + sgs); seen.add(sgs); }
  assert.ok(seen.size > 295, 'suggestions are random, not repeated (' + seen.size + ' distinct of 300)');
});
t('ownerPasscode: stable per project, 10 chars, differs per project/secret; sanitize accepts ONLY a sha256 hash', () => {
  const S1 = 'secret-one-0123456789', S2 = 'secret-two-0123456789'; assert.equal(P.ownerPasscode(S1, 'PRJ-AAAAAA'), P.ownerPasscode(S1, 'PRJ-AAAAAA')); assert.notEqual(P.ownerPasscode(S1, 'PRJ-AAAAAA'), P.ownerPasscode(S1, 'PRJ-BBBBBB')); assert.notEqual(P.ownerPasscode(S1, 'PRJ-AAAAAA'), P.ownerPasscode(S2, 'PRJ-AAAAAA')); assert.match(P.ownerPasscode(S1, 'x'), /^[A-HJ-NP-Z2-9]{10}$/);
  for (const weak of ['', 's', 'dev', 'dev-secret', 'short']) assert.throws(() => P.ownerPasscode(weak, 'PRJ-AAAAAA'), /strong server secret/, 'a weak/default secret must be refused: ' + weak);
  for (const bad of ['plaintext', 'A'.repeat(64), 'g'.repeat(64), 123, null, 'a'.repeat(63)]) assert.equal(mkPro('shop', (p) => { p.owner.adminHash = bad; }).pro.owner.adminHash, ''); assert.equal(mkPro('shop', (p) => { p.owner.adminHash = 'f'.repeat(64); }).pro.owner.adminHash, 'f'.repeat(64));
});
t('INJECTION: hostile text in every Pro field cannot escape the JSON script or the HTML', () => {
  const X = '</script><img src=x onerror=alert(1)><!--\u2028\u2029"\'&';
  const c = mkPro('shop', (p) => { for (const g of ['business', 'about', 'services', 'catalog', 'gallery', 'reviews', 'faq', 'contact', 'seo', 'booking']) for (const k of Object.keys(p[g])) if (typeof p[g][k] === 'string' && !/^(mtn|airtel|link|endpoint)$/.test(k)) p[g][k] = X; p.catalog.products = [{ name: X, category: X, price: 1, stock: 1, description: X, images: [{ u: 'javascript:alert(1)' }, { u: 'https://ok.com/a.png' }] }]; p.seo.favicon = X; });
  for (const m of ['preview', 'view', 'export']) {
    const h = buildSite(c, { mode: m, assetSrc: (i) => i }).html; const json = h.match(/id="site-data">([\s\S]*?)<\/script>/)[1]; assert.ok(!json.includes('</') && !json.includes('<!--') && !/[\u2028\u2029]/.test(json), m + ': data blob is inert'); const parsed = JSON.parse(json);
    assert.ok(parsed.b.name.includes('</script>'), 'data round-trips exactly'); const scripts = h.split('<script').length - 1; const body = h.split('<body>')[1].replace(/<script[\s\S]*?<\/script>/g, ''); assert.ok(!/<img src=x/.test(body) && !/<img src=x/.test(h.split('<head>')[1].split('</head>')[0]), m + ': no raw injected tag');
    const ld = h.match(/application\/ld\+json">([\s\S]*?)<\/script>/)[1]; assert.ok(!ld.includes('</'), 'ld+json inert'); assert.ok(scripts <= 8);
  }
});
t('GENERATED SITE RUNS IN THE ENGINE: render, order, admin login with the baked-in passcode', async () => {
  const c = mkPro('shop', (p) => { p.business.name = 'Mama Pima'; p.business.wa = '0700123456'; p.catalog.mtn = '0770111222'; p.catalog.products = [{ name: 'Bread', category: 'Bakery', price: 4000, stock: 5, description: 'Soft', images: [{ u: 'https://x.com/a.jpg' }] }, { name: 'Cake', category: 'Cakes', price: 50000, stock: 2, description: '', images: [] }]; p.owner.adminHash = hashPass(p.key, 'my-secret-pass'); });
  const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); const msgs = []; e.sb.parent = { postMessage: (m) => msgs.push(m) };
  const { files } = buildSite(c, { mode: 'export', assetSrc: (i) => i }); e.doc.getElementById('site-data').textContent = files.find((f) => f.name === 'site-data.json').text;
  vm.runInContext(files.find((f) => f.name === 'js/core.js').text, e.ctx); vm.runInContext(files.find((f) => f.name === 'js/app.js').text, e.ctx); // the REAL exported scripts, not the source files
  assert.ok(e.$('.logo').textContent.includes('Mama Pima')); assert.equal(e.$$('#grid .pc').length, 2); e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); e.type(e.$('#ck_name'), 'Ann'); e.type(e.$('#ck_phone'), '0700555666'); e.click(e.$('[data-act=place]'));
  const o = JSON.parse(e.localStorage.getItem('se_' + c.pro.key + '_db')).orders[0]; assert.equal(o.total, 4000); assert.ok(e.$$('.ov').pop().textContent.includes('0770111222'));
  e.loc.hash = '#admin'; e.type(e.$('#pw'), 'wrong'); e.click(e.$('[data-act=login]')); assert.ok(e.$('#pw')); e.type(e.$('#pw'), 'my-secret-pass'); e.click(e.$('[data-act=login]')); assert.ok(!e.$('#pw') && e.$('.kp'), 'owner passcode set in the builder opens the admin');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('book & quote & none modes render their own sections only', () => {
  for (const [m, has, not] of [['book', 'book', ['catalog', 'quote']], ['quote', 'quote', ['catalog', 'book']], ['none', null, ['catalog', 'book', 'quote']], ['shop', 'catalog', ['book', 'quote']]]) {
    const c = mkPro(m); const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); e.doc.getElementById('site-data').textContent = JSON.stringify(site(c, 'view')); e.sb.parent = { postMessage() {} }; e.load('core.js'); e.load('app.js');
    if (has) assert.ok(e.doc.getElementById(has), m + ' shows ' + has); for (const n of not) assert.ok(!e.doc.getElementById(n), m + ' hides ' + n); assert.equal(e.errors.length, 0);
  }
});
t('AI ops on Pro: setPro merges, string pictures normalised, owner passcode untouchable, classic rejects setPro', () => {
  const c = mkPro('shop'); const r = applyOps(c, [{ op: 'setPro', group: 'business', values: { name: 'Pima', wa: '0700111222', evil: 1 } }, { op: 'setPro', group: 'catalog', values: { products: [{ name: 'Tea', price: '2500', stock: 3, images: ['https://x.com/t.jpg', { u: 'https://x.com/u.jpg' }] }] } },
    { op: 'setPro', group: 'owner', values: { adminHash: 'f'.repeat(64) } }, { op: 'setPro', group: 'nope', values: {} }, { op: 'setSection', id: 'x', values: {} }]);
  assert.equal(r.config.pro.business.name, 'Pima'); assert.equal(r.config.pro.catalog.products[0].price, 2500); assert.deepEqual(r.config.pro.catalog.products[0].images.map((x) => x.u), ['https://x.com/t.jpg', 'https://x.com/u.jpg']); assert.equal(r.config.pro.owner.adminHash, '', 'AI cannot set the passcode'); assert.ok(r.skipped.length >= 2);
  assert.ok(applyOps(sanitizeConfig(defaultConfig()), [{ op: 'setPro', group: 'business', values: { name: 'x' } }]).skipped[0].includes('not a Pro site'));
});
t('readiness warnings catch the common Pro mistakes', () => {
  const w = readinessWarnings(mkPro('shop', (p) => { p.catalog.products = []; p.catalog.cash = false; })); assert.ok(w.some((x) => /placeholder/.test(x)) && w.some((x) => /no products/.test(x)) && w.some((x) => /payment method/.test(x)) && w.some((x) => /WhatsApp/.test(x)));
  assert.equal(readinessWarnings(mkPro('shop', (p) => { p.business.name = 'Real Co'; p.business.wa = '0700123456'; })).filter((x) => /placeholder|WhatsApp|payment|no products/.test(x)).length, 0);
});
t('ALL 20 TEMPLATES: valid categories, stable under sanitize, build in every mode; Pro ones boot in the engine without errors', () => {
  const { PRESETS } = B('templates'), { CATEGORIES } = B('schema'); const cats = new Set(CATEGORIES.map((c) => c.id)); assert.equal(PRESETS.length, 20);
  for (const p of PRESETS) {
    assert.ok(cats.has(p.category), p.id + ' category'); const cfg = sanitizeConfig(p.config); assert.equal(JSON.stringify(cfg), JSON.stringify(p.config), p.id + ' unstable under sanitize (a field was silently altered)');
    for (const m of ['preview', 'view', 'export']) buildSite(cfg, { mode: m, assetSrc: (i) => i });
    if (cfg.kind === 'pro') { const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); e.doc.getElementById('site-data').textContent = JSON.stringify(site(cfg, 'view')); e.sb.parent = { postMessage() {} }; e.load('core.js'); e.load('app.js'); assert.equal(e.errors.length, 0, p.id); assert.ok(e.$$('.slide').length >= 1 && e.$$('section').length >= 4, p.id + ' renders'); }
  }
});
t('FUZZ 3,000 random Pro configs: sanitize never throws & is idempotent, all 3 builds succeed and stay valid', () => {
  const junk = ['</script>', '"\'', null, undefined, 1e99, -5, NaN, [], {}, '\u0000', 'x'.repeat(4000), true, 'asset:zzzzzzzz', 'https://ok.com/a.png', 'javascript:alert(1)', { __proto__: { a: 1 } }, [1, 2, 3], '2026-01-01'];
  const mutate = (o) => { if (o && typeof o === 'object') for (const k of Object.keys(o)) { if (Math.random() < 0.12) o[k] = junk[R(junk.length)]; else mutate(o[k]); } };
  for (let i = 0; i < 3000; i++) {
    const c = JSON.parse(JSON.stringify(mkPro(['shop', 'book', 'quote', 'none'][R(4)]))); c.pro.catalog.products = Array.from({ length: R(8) }, (_, k) => ({ name: 'P' + k, category: 'C', price: 100 * k, stock: k, description: 'd', images: [{ u: 'https://x.com/' + k }] })); mutate(c);
    const a = sanitizeConfig(c), b = sanitizeConfig(a); assert.equal(JSON.stringify(a), JSON.stringify(b));
    for (const m of ['preview', 'view', 'export']) { const o = buildSite(a, { mode: m, assetSrc: (x) => x }); if (a.kind !== 'pro') { assert.ok(o.html.includes('<!doctype html>')); continue; } const j = o.html.match(/id="site-data">([\s\S]*?)<\/script>/)[1]; JSON.parse(j); assert.ok(!j.includes('</')); }
  }
});
t('PERFORMANCE: max-size Pro config (60 products × 6 pictures, 40 gallery photos) sanitizes+builds fast', () => {
  const c = defaultConfig(); c.kind = 'pro'; c.pro = P.defaultPro('shop'); c.pro.catalog.products = Array.from({ length: 80 }, (_, i) => ({ name: 'Product ' + i, category: 'C' + (i % 6), price: 1000 + i, stock: 10, description: 'lorem ipsum '.repeat(30), images: Array.from({ length: 8 }, (_, k) => ({ u: 'https://x.com/' + i + '-' + k + '.jpg' })) })); c.pro.gallery.items = Array.from({ length: 60 }, (_, i) => ({ u: 'https://x.com/g' + i, c: 'cap' }));
  const s = Date.now(); const a = sanitizeConfig(c); const m1 = Date.now() - s; const s2 = Date.now(); buildSite(a, { mode: 'export', assetSrc: (x) => x }); const m2 = Date.now() - s2; assert.ok(a.pro.catalog.products.length === 60 && a.pro.gallery.items.length === 40, 'caps enforced'); assert.ok(m1 < 300 && m2 < 300, `slow ${m1}/${m2}`); console.log(`      (sanitize ${m1}ms · build ${m2}ms)`);
});
(async () => { let p = 0, f = 0; for (const [n, fn] of queue) { try { await fn(); p++; console.log('PASS ', n); } catch (e) { f++; console.log('FAIL ', n, '\n     ', String(e.stack || e).split('\n').slice(0, 6).join('\n      ')); } } console.log(`\n${p} passed, ${f} failed`); process.exit(f ? 1 : 0); })();
