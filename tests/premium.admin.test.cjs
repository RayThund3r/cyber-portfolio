// Premium: the owner API (/api/admin/premium): sign-in required, plans, passes, approvals, tying a pass to a site. Run after: node tests/build-server.mjs
process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'test-secret-0123456789'; process.env.ADMIN_PASSWORD = 'correct-horse-battery-1';
const H = require('./server-setup.cjs'); const { ok } = H;
const route = H.req('app/api/admin/premium/route'), loginRoute = H.req('app/api/admin/route'), PR = H.req('server/premium'), P = H.req('server/projects'), pub = H.req('app/api/premium/route');
(async () => {
  const call = async (method, body, o = {}) => { const h = { 'x-forwarded-for': '6.6.6.6', ...(o.cookie === false ? {} : { cookie: 'sys_admin=' + SESSION }), ...(o.noheader ? {} : method === 'POST' ? { 'x-admin': '1' } : {}), ...(o.headers || {}) }; const r = await route[method](new Request('http://x/api/admin/premium', { method, headers: h, body: method === 'POST' ? JSON.stringify(body) : undefined })); return { status: r.status, body: await r.json() }; };
  let SESSION = '';
  let r = await call('GET', null, { cookie: false }); ok('GET without a session is 401', r.status === 401);
  r = await call('POST', { action: 'createPass', plan: 'studio' }, { cookie: false }); ok('POST without a session is 401', r.status === 401);
  const lr = await loginRoute.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': '6.6.6.7' }, body: JSON.stringify({ action: 'login', password: process.env.ADMIN_PASSWORD }) })); SESSION = global.__cookies.get('sys_admin'); ok('test sign-in worked', lr.status === 200 && !!SESSION);
  r = await call('POST', { action: 'createPass', plan: 'studio' }, { noheader: true }); ok('POST without the x-admin header is 403', r.status === 403);
  r = await call('POST', { action: 'createPass', plan: 'studio' }, { headers: { origin: 'https://evil.example', host: 'x' } }); ok('POST from another site is 403', r.status === 403);
  r = await call('GET'); ok('GET shows config, passes, requests, stats, features', r.status === 200 && r.body.config.plans.length === 4 && Array.isArray(r.body.passes) && Array.isArray(r.body.requests) && r.body.stats.passes === 0 && r.body.features.length === 9);

  // config
  r = await call('POST', { action: 'saveConfig', config: { enabled: true, plans: [{ id: 'one', name: '<b>One</b>', price: 'UGX 1,000', days: 7, features: ['print', 'bogus'] }], maxDevicesPerPass: 2, maxProjectsPerPass: 1, payInfo: 'Pay <script>x</script> here' } });
  ok('saveConfig stores a clean config', r.status === 200 && r.body.config.plans.length === 1 && !/[<>]/.test(r.body.config.plans[0].name) && r.body.config.plans[0].features.join() === 'print' && r.body.config.maxDevicesPerPass === 2 && !/[<>]/.test(r.body.config.payInfo));
  r = await call('POST', { action: 'saveConfig', config: 'garbage' }); ok('garbage config falls back to defaults, never crashes', r.status === 200 && r.body.config.plans.length === 4);
  r = await call('POST', { action: 'saveConfig', config: { enabled: true, plans: [], payInfo: 'x' } }); ok('an empty plan list is allowed (sell nothing yet)', r.status === 200 && Array.isArray(r.body.config.plans));
  await call('POST', { action: 'saveConfig', config: PR.getConfig ? await PR.getConfig() : {} });
  await call('POST', { action: 'saveConfig', config: { enabled: true, maxDevicesPerPass: 3, maxProjectsPerPass: 3, payInfo: 'MTN 0700000000', plans: [{ id: 'studio', name: 'Studio Pro', price: 'UGX 25,000', days: 30, features: ['print', 'social', 'hires', 'brandkit'] }, { id: 'builder', name: 'Builder Pro', price: 'UGX 40,000', days: 30, features: ['seo', 'deploy', 'history', 'bigassets', 'aiplus'] }] } });

  // passes
  r = await call('POST', { action: 'createPass', plan: 'studio', count: 3 }); ok('createPass: 3 codes from a plan', r.status === 200 && r.body.codes.length === 3 && r.body.codes.every((c) => /^PRM-/.test(c)) && new Set(r.body.codes).size === 3);
  const codes = r.body.codes;
  r = await call('POST', { action: 'createPass', plan: 'studio', count: 500 }); ok('createPass: at most 50 at once', r.status === 200 && r.body.codes.length === 50);
  r = await call('POST', { action: 'createPass', features: ['seo', 'print'], days: 14, label: 'Gift for Ann', note: 'launch' }); ok('createPass: a custom pass', r.status === 200 && r.body.codes.length === 1);
  const custom = r.body.codes[0]; let g = await call('GET'); const cp = g.body.passes.find((x) => x.code === custom); ok('custom pass has exactly those features and days', cp && cp.features.sort().join() === 'print,seo' && cp.days === 14 && cp.label === 'Gift for Ann' && cp.plan === 'custom');
  ok('createPass with no plan and no features is 400', (await call('POST', { action: 'createPass' })).status === 400 && (await call('POST', { action: 'createPass', features: [] })).status === 400);
  ok('createPass with only unknown features is 400', (await call('POST', { action: 'createPass', features: ['nope', 'x'] })).status === 400);
  ok('createPass with an unknown plan and no features is 400', (await call('POST', { action: 'createPass', plan: 'ghost' })).status === 400);
  r = await call('POST', { action: 'createPass', features: ['seo'], days: -5 }); g = await call('GET'); ok('a negative or silly number of days is clamped', r.status === 200 && g.body.passes.find((x) => x.code === r.body.codes[0]).days >= 1);
  ok('unknown action is 400', (await call('POST', { action: 'explode' })).status === 400 && (await call('POST', {})).status === 400);

  // requests
  const dev = { id: 'devpay000000001', fresh: false, cookie: '' };
  const rq = await PR.createRequest(dev, { plan: 'builder', name: 'Bo', contact: '0700000001', txId: 'TXADMIN01' }); g = await call('GET');
  ok('GET lists the pending request and counts it', g.body.requests.some((q) => q.id === rq.id && q.status === 'pending') && g.body.stats.pending >= 1);
  r = await call('POST', { action: 'approve', id: rq.id }); ok('approve returns the new code and the contact to message', r.status === 200 && /^PRM-/.test(r.body.code) && r.body.contact === '0700000001');
  ok('the paying device now has the plan', PR.has(await PR.entitlementsFor(dev), 'seo'));
  ok('approving again is 404', (await call('POST', { action: 'approve', id: rq.id })).status === 404 && (await call('POST', { action: 'approve', id: 'nope' })).status === 404 && (await call('POST', { action: 'approve' })).status === 404);
  const rq2 = await PR.createRequest({ id: 'devpay000000002', fresh: false, cookie: '' }, { plan: 'studio', name: 'Cy', contact: '0700000002', txId: 'TXADMIN02' }); r = await call('POST', { action: 'reject', id: rq2.id }); g = await call('GET');
  ok('reject marks it rejected and unlocks nothing', r.status === 200 && g.body.requests.find((q) => q.id === rq2.id).status === 'rejected' && !PR.has(await PR.entitlementsFor({ id: 'devpay000000002', fresh: false, cookie: '' }), 'print'));
  ok('approving a rejected request is 404', (await call('POST', { action: 'approve', id: rq2.id })).status === 404);
  // a request for a plan the owner deleted afterwards
  const rq3 = await PR.createRequest({ id: 'devpay000000003', fresh: false, cookie: '' }, { plan: 'builder', name: 'Di', contact: '0700000003', txId: 'TXADMIN03' });
  const cfgNow = await PR.getConfig(); await call('POST', { action: 'saveConfig', config: { ...cfgNow, plans: cfgNow.plans.filter((p) => p.id !== 'builder') } });
  ok('a request whose plan was removed cannot be approved (clear 404, no crash)', (await call('POST', { action: 'approve', id: rq3.id })).status === 404);
  await call('POST', { action: 'saveConfig', config: cfgNow });

  // revoke / extend / delete (through the visitor side, to prove the effect)
  const dv = { id: 'devredeem0000001', fresh: false, cookie: '' }; await PR.redeem(codes[0], dv);
  ok('redeemed pass works', PR.has(await PR.entitlementsFor(dv), 'print'));
  ok('revoke: stops it at once', (await call('POST', { action: 'revoke', code: codes[0] })).status === 200 && !PR.has(await PR.entitlementsFor(dv), 'print'));
  ok('extend: brings it back', (await call('POST', { action: 'extend', code: codes[0], days: 5 })).status === 200 && PR.has(await PR.entitlementsFor(dv), 'print'));
  ok('delete: gone for good', (await call('POST', { action: 'delete', code: codes[0] })).status === 200 && !PR.has(await PR.entitlementsFor(dv), 'print') && !(await call('GET')).body.passes.some((x) => x.code === codes[0]));
  ok('revoke / extend / delete of an unknown code do not crash', (await call('POST', { action: 'revoke', code: 'PRM-AAAA-AAAA-AAAA' })).status === 200 && (await call('POST', { action: 'extend', code: '' })).status === 200 && (await call('POST', { action: 'delete', code: {} })).status === 200);

  // attach to a site
  const pj = await P.createProject('business'); r = await call('POST', { action: 'attach', code: codes[1], project: pj.id.toLowerCase() });
  ok('attach ties a pass to a website (id is case-insensitive) and starts the clock', r.status === 200 && PR.has(await PR.projectEnt(pj.id), 'print') && (await PR.getDb()).passes[codes[1]].expires > Date.now());
  ok('attach: a malformed id is 400, an unknown site is 404, an unknown pass is 404', (await call('POST', { action: 'attach', code: codes[1], project: '../x' })).status === 400 && (await call('POST', { action: 'attach', code: codes[1], project: 'PRJ-ZZZZZZ' })).status === 404 && (await call('POST', { action: 'attach', code: 'PRM-AAAA-AAAA-AAAA', project: pj.id })).status === 404);
  await call('POST', { action: 'revoke', code: codes[1] }); ok('attach: a cancelled pass cannot be tied', (await call('POST', { action: 'attach', code: codes[1], project: pj.id })).status === 404);
  g = await call('GET'); ok('stats are consistent', g.body.stats.passes === g.body.passes.length || g.body.passes.length === 300);
  ok('passes in the list are newest first', g.body.passes.every((p, i, a) => i === 0 || a[i - 1].created >= p.created));
  // nothing the owner can type reaches a visitor as markup
  await call('POST', { action: 'createPass', features: ['seo'], label: '<img src=x onerror=1>', note: '<script>1</script>' }); g = await call('GET'); ok('labels and notes are stored without markup', g.body.passes.every((p) => !/[<>]/.test(p.label + p.note)));
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
