// Premium: the public API (/api/premium): access, redeem, request, check, and the server-built print PDF. Run after: node tests/build-server.mjs
process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'test-secret-0123456789'; process.env.ADMIN_PASSWORD = 'correct-horse-battery-1';
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const route = H.req('app/api/premium/route'), adminRoute = H.req('app/api/admin/route'), PR = H.req('server/premium'), P = H.req('server/projects');
const A5 = fs.readFileSync(path.join(__dirname, 'fixtures', 'a5-bleed.jpg')), GREY = fs.readFileSync(path.join(__dirname, 'fixtures', 'grey.jpg'));
const url = (big) => 'http://x/api/premium' + (big ? '?a=print' : '');
let ipn = 10; const nextIp = () => '9.9.' + Math.floor(ipn / 250) + '.' + (ipn++ % 250);
// one visitor = one cookie jar + one address
const visitor = () => { const v = { cookie: '', extra: '', ip: nextIp() }; const jar = () => [v.cookie, v.extra].filter(Boolean).join('; ');
  v.post = async (body, o = {}) => { const r = await route.POST(new Request(url(o.big), { method: 'POST', headers: { 'x-forwarded-for': v.ip, ...(jar() ? { cookie: jar() } : {}), ...(o.headers || {}) }, body: typeof body === 'string' ? body : JSON.stringify(body) })); const sc = r.headers && r.headers['Set-Cookie']; if (sc) v.cookie = sc.split(';')[0]; return r; };
  v.get = async (extra = {}) => { const r = await route.GET(new Request(url(), { headers: { 'x-forwarded-for': v.ip, ...(jar() ? { cookie: jar() } : {}), ...extra } })); const sc = r.headers && r.headers['Set-Cookie']; if (sc) v.cookie = sc.split(';')[0]; return r; };
  return v; };
const printBody = (o = {}) => ({ action: 'print', image: 'data:image/jpeg;base64,' + A5.toString('base64'), trimWmm: 148, trimHmm: 210, bleedMm: 3, marks: true, title: 'Flyer', ...o });
(async () => {
  const cfg = await PR.getConfig();
  // ── reading access ──
  const v1 = visitor(); let r = await v1.get();
  ok('GET: free visitor sees plans, 9 features and the pay info field', r.status === 200 && r.body.ent.plan === 'free' && r.body.plans.length === 4 && r.body.features.length === 9 && 'payInfo' in r.body && r.headers['Cache-Control'] === 'no-store');
  ok('GET gives the visitor a signed device cookie', /^sd_ai=/.test(v1.cookie));
  ok('GET again with that cookie keeps the same device (no new cookie)', !(await v1.get()).headers['Set-Cookie']);
  r = await v1.post({ action: 'status' }); ok('status without a project works', r.status === 200 && r.body.ent.plan === 'free');
  r = await v1.post({ action: 'status', project: { id: 'nope', key: 'x' } }); ok('status with a malformed project id is 400', r.status === 400);
  const pj = await P.createProject('business');
  r = await v1.post({ action: 'status', project: { id: pj.id, key: 'wrong-key-wrong-key' } }); ok('status with a wrong edit key is 403 (a project id alone proves nothing)', r.status === 403);
  r = await v1.post({ action: 'status', project: { id: pj.id, key: pj.key } }); ok('status with the right edit key works', r.status === 200);
  r = await v1.post('{not json'); ok('broken JSON is 400', r.status === 400);
  r = await v1.post({ action: 'bogus' }); ok('unknown action is 400', r.status === 400);
  r = await v1.post({ action: 'status' }, { headers: { origin: 'https://evil.example', host: 'x' } }); ok('cross-site POST is refused', r.status === 403);
  r = await v1.post({ action: 'status', pad: 'x'.repeat(9000) }); ok('a big body on a small action is refused (413)', r.status === 413);

  // ── redeem ──
  const planS = cfg.plans.find((p) => p.id === 'studio'), pass = PR.makePass(planS, {}); await PR.addPasses([pass]);
  const v2 = visitor(); r = await v2.post({ action: 'redeem', code: 'PRM-AAAA-BBBB-CCCC' }); ok('wrong code is 400 with a plain message', r.status === 400 && /not recognised/i.test(r.body.error));
  r = await v2.post({ action: 'redeem', code: pass.code }); ok('right code unlocks the studio tools on this device', r.status === 200 && r.body.ok && ['print', 'social', 'hires', 'brandkit'].every((f) => r.body.ent.features.includes(f)));
  r = await v2.get(); ok('GET now shows the pass', r.body.ent.plan === planS.name && r.body.ent.limits.maxScale === 4 && r.body.ent.expires > Date.now());
  const v3 = visitor(); let last; for (let i = 0; i < 9; i++) last = await v3.post({ action: 'redeem', code: 'PRM-ZZZZ-ZZZZ-' + (1000 + i) }); ok('redeem tries are rate-limited (429 on the 9th)', last.status === 429);
  r = await visitor().post({ action: 'redeem', code: pass.code, project: { id: pj.id, key: 'wrong-key-wrong-key' } }); ok('redeeming onto a site needs its edit key', r.status === 403);
  const vb = visitor(); const passB = PR.makePass(cfg.plans.find((p) => p.id === 'builder'), {}); await PR.addPasses([passB]);
  r = await vb.post({ action: 'redeem', code: passB.code, project: { id: pj.id, key: pj.key } }); ok('redeeming with a site key ties the pass to that site', r.status === 200 && r.body.ent.features.includes('seo') && (await PR.getDb()).byProject[pj.id] === passB.code);
  const other = visitor(); r = await other.post({ action: 'status', project: { id: pj.id, key: pj.key } }); ok("anyone who holds the site's edit key gets that site's pass (not the device's)", r.body.ent.features.includes('seo') && !r.body.ent.features.includes('print'));

  // ── request ──
  const rq = (v, o) => v.post({ action: 'request', plan: 'studio', name: 'Ann Lee', contact: '0700123456', txId: 'MP260101.1234.A12345', ...o });
  const v4 = visitor();
  ok('request: short name, short contact and bad transaction id are 400', (await rq(v4, { name: 'A' })).status === 400 && (await rq(v4, { contact: '12' })).status === 400 && (await rq(v4, { txId: 'abc' })).status === 400 && (await rq(v4, { txId: 'has space!!' })).status === 400);
  const v4b = visitor(); r = await rq(v4b, {}); ok('request: a good one is accepted', r.status === 200 && r.body.ok && /^[0-9a-f]{10}$/.test(r.body.id));
  r = await rq(visitor(), {}); ok('request: the same transaction id twice is refused', r.status === 400 && /already/i.test(r.body.error));
  r = await rq(visitor(), { txId: 'MP260101.9999.B99999', plan: 'nope' }); ok('request: unknown plan is 400', r.status === 400);
  ok('request: nothing is unlocked until the owner approves', !(await v4b.get()).body.ent.features.length);
  const v4c = visitor(); let lim; for (let i = 0; i < 5; i++) lim = await rq(v4c, { txId: 'LIM' + i + 'ABCDEFG' }); ok('request: rate-limited per address (429)', lim.status === 429);

  // ── check ──
  const v5 = visitor(); r = await v5.post({ action: 'check', feature: 'print' }); ok('check: free visitor is told no', r.status === 200 && r.body.ok === false && r.body.limits.brandKits === 0);
  r = await v5.post({ action: 'check', feature: 'bogus' }); ok('check: an unknown feature is 400', r.status === 400);
  r = await v2.post({ action: 'check', feature: 'brandkit' }); ok('check: pass holder is told yes, with limits', r.body.ok === true && r.body.limits.brandKits === 5);
  r = await v2.post({ action: 'check', feature: 'seo' }); ok("check: a studio pass does not open builder features", r.body.ok === false);

  // ── print ──
  r = await v5.post(printBody(), { big: true }); ok('print: without a pass is 402 and says what is needed', r.status === 402 && r.body.needs === 'print');
  r = await v2.post(printBody(), { big: true }); ok('print: with a pass returns a PDF', r.status === 200 && r.headers['Content-Type'] === 'application/pdf' && Buffer.isBuffer(r.body) && r.body.subarray(0, 5).toString() === '%PDF-' && Number(r.headers['X-Print-Dpi']) > 100);
  const f = path.join(os.tmpdir(), 'rt-' + process.pid + '.pdf'); fs.writeFileSync(f, r.body);
  let q = 'ok'; try { execFileSync('qpdf', ['--check', f], { stdio: 'pipe' }); } catch (e) { q = String(e.stdout) + String(e.stderr); } ok('print: qpdf accepts the file', q === 'ok', q === 'ok' ? '' : q.slice(0, 160));
  const info = execFileSync('pdfinfo', ['-box', f]).toString(); ok('print: one page with TrimBox and BleedBox', /Pages:\s+1/.test(info) && /TrimBox/.test(info) && /BleedBox/.test(info));
  execFileSync('pdftoppm', ['-r', '30', '-png', f, f + '.x']); ok('print: the page renders', fs.existsSync(f + '.x-1.png'));
  r = await v2.post(printBody(), {}); ok('print: without ?a=print the big upload is refused', r.status === 413 || r.status === 400);
  ok('print: paper outside 20..1200 mm or bleed outside 0..10 mm is 400', (await v2.post(printBody({ trimWmm: 10 }), { big: true })).status === 400 && (await v2.post(printBody({ trimHmm: 5000 }), { big: true })).status === 400 && (await v2.post(printBody({ bleedMm: 11 }), { big: true })).status === 400 && (await v2.post(printBody({ bleedMm: -1 }), { big: true })).status === 400 && (await v2.post(printBody({ trimWmm: 'x' }), { big: true })).status === 400 && (await v2.post(printBody({ trimWmm: null }), { big: true })).status === 400);
  ok('print: not a JPEG data url is 400', (await v2.post(printBody({ image: 'data:image/png;base64,AAAA' }), { big: true })).status === 400 && (await v2.post(printBody({ image: 'hello' }), { big: true })).status === 400 && (await v2.post(printBody({ image: 5 }), { big: true })).status === 400);
  ok('print: a greyscale, corrupt or tiny JPEG is 400', (await v2.post(printBody({ image: 'data:image/jpeg;base64,' + GREY.toString('base64') }), { big: true })).status === 400 && (await v2.post(printBody({ image: 'data:image/jpeg;base64,' + Buffer.from('not really a jpeg').toString('base64') }), { big: true })).status === 400);
  ok('print: a picture with the wrong shape is refused (it would print stretched)', (await v2.post(printBody({ trimWmm: 297, trimHmm: 210 }), { big: true })).status === 400);
  ok('print: marks off still works', (await v2.post(printBody({ marks: false }), { big: true })).status === 200);
  ok('print: a hostile title cannot break the file', (await v2.post(printBody({ title: '(((\\)))\u0000<>' + 'x'.repeat(500) }), { big: true })).status === 200);
  let rl; const v6 = visitor(); await v6.post({ action: 'redeem', code: (() => { const p = PR.makePass(planS, {}); PR.addPasses([p]); return p.code; })() }); await new Promise((x) => setTimeout(x, 50));
  r = await v6.post({ action: 'check', feature: 'print' }); if (!r.body.ok) { const p2 = PR.makePass(planS, {}); await PR.addPasses([p2]); await v6.post({ action: 'redeem', code: p2.code }); }
  for (let i = 0; i < 22; i++) rl = await v6.post(printBody(), { big: true }); ok('print: rate-limited (429 after 20 in ten minutes)', rl.status === 429);

  // ── owner and switch ──
  const ow = visitor(); let lr = await adminRoute.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': '8.8.8.8' }, body: JSON.stringify({ action: 'login', password: process.env.ADMIN_PASSWORD }) }));
  if (lr.status === 200 && global.__cookies && global.__cookies.get('sys_admin')) { ow.extra = 'sys_admin=' + global.__cookies.get('sys_admin'); r = await ow.get(); ok('the signed-in owner always has every feature', r.body.ent.owner === true && r.body.ent.features.length === 9); r = await ow.post(printBody(), { big: true }); ok('the owner can print without a pass', r.status === 200); global.__cookies = new Map(); } else ok('owner sign-in for the test worked', false, 'status ' + lr.status);
  await PR.saveConfig({ ...cfg, enabled: false }); const off = visitor(); r = await off.get(); ok('switched off: everyone is open and no plans are shown', r.body.ent.owner === true && r.body.plans.length === 0 && r.body.enabled === false);
  r = await off.post(printBody(), { big: true }); ok('switched off: print works for everyone', r.status === 200); r = await off.post({ action: 'check', feature: 'hires' }); ok('switched off: check says yes', r.body.ok === true);
  await PR.saveConfig(cfg);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
