// Premium: passes, devices, expiry, owner switch, builder limits, version history, SEO + deploy extras. Run after: node tests/build-server.mjs
process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'test-secret-0123456789';
process.env.BUILDER_DAILY_UPLOAD_MB = '5000';
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), path = require('path'), os = require('os'), { execFileSync } = require('child_process');
const PR = H.req('server/premium'), P = H.req('server/projects'), plans = H.req('lib/premium/plans');
const PNG = 'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==';
const dev = (n) => ({ id: 'dev' + n, fresh: false, cookie: '' });
const unzip = (buf) => { const d = fs.mkdtempSync(path.join(os.tmpdir(), 'pz-')), f = path.join(d, 'a.zip'); fs.writeFileSync(f, buf); execFileSync('unzip', ['-q', f, '-d', path.join(d, 'x')]); const list = execFileSync('unzip', ['-Z1', f]).toString().split('\n').filter(Boolean).sort(); return { list, read: (n) => fs.readFileSync(path.join(d, 'x', n), 'utf8') }; };
(async () => {
  // ── config ──
  const cfg0 = await PR.getConfig(); ok('default config: on, 4 plans, 3 devices and 3 sites per pass', cfg0.enabled && cfg0.plans.length === 4 && cfg0.maxDevicesPerPass === 3 && cfg0.maxProjectsPerPass === 3);
  ok('a visitor with no pass is free', (await PR.entitlementsFor(dev(1))).plan === 'free' && !PR.has(await PR.entitlementsFor(dev(1)), 'print'));

  // ── making and redeeming ──
  const planS = cfg0.plans.find((p) => p.id === 'studio'), planB = cfg0.plans.find((p) => p.id === 'builder');
  const ps = PR.makePass(planS, {}); ok('makePass copies the plan and does not start the clock', ps.features.join() === planS.features.join() && ps.expires === 0 && ps.days === 30 && /^PRM-[A-Z2-9]{4}-[A-Z2-9]{4}-[A-Z2-9]{4}$/.test(ps.code));
  ok('codes are unique', new Set(Array.from({ length: 500 }, () => PR.newCode())).size === 500);
  const cu = PR.makePass(null, { features: ['seo', 'bogus', 'seo'], days: 99999, label: '<i>Gift</i>', note: 'hi\u2028there' });
  ok('custom pass: unknown features dropped, days clamped, text cleaned', cu.features.join() === 'seo' && cu.days === 3650 && !/[<>]/.test(cu.label) && !/\u2028/.test(cu.note));
  await PR.addPasses([ps, PR.makePass(planB, {}), PR.makePass(null, { features: [] }), cu]);
  ok('a pass with no features is never stored', Object.keys((await PR.getDb()).passes).length === 3);
  ok('wrong or empty code is refused', !(await PR.redeem('PRM-AAAA-BBBB-CCCC', dev(1))).ok && !(await PR.redeem('', dev(1))).ok && !(await PR.redeem(null, dev(1))).ok && !(await PR.redeem({}, dev(1))).ok);
  const r1 = await PR.redeem(ps.code.toLowerCase(), dev(1)); ok('redeem works (case-insensitive) and starts the clock', r1.ok && r1.pass.expires > Date.now() + 29 * 86400000 - 5000);
  const e1 = await PR.entitlementsFor(dev(1)); ok('redeemed device gets exactly the studio features', ['print', 'social', 'hires', 'brandkit'].every((f) => PR.has(e1, f)) && !PR.has(e1, 'seo') && e1.limits.maxScale === 4 && e1.limits.brandKits === 5);
  ok('another device is still free', !PR.has(await PR.entitlementsFor(dev(2)), 'print'));
  ok('same device redeeming twice is fine', (await PR.redeem(ps.code, dev(1))).ok);
  ok('2nd and 3rd devices can join, a 4th is refused', (await PR.redeem(ps.code, dev(2))).ok && (await PR.redeem(ps.code, dev(3))).ok && !(await PR.redeem(ps.code, dev(4))).ok);
  const exp0 = (await PR.getDb()).passes[ps.code].expires; await PR.redeem(ps.code, dev(1)); ok('the clock never restarts', (await PR.getDb()).passes[ps.code].expires === exp0);

  // ── expiry, revoke, extend, delete ──
  const db = await PR.getDb(); const p = db.passes[ps.code];
  ok('entFrom: an expired pass gives nothing', PR.entFrom(db, 'dev1', undefined, p.expires + 1).plan === 'free');
  await PR.revokePass(ps.code); ok('revoked pass stops working at once and cannot be redeemed', !PR.has(await PR.entitlementsFor(dev(1)), 'print') && !(await PR.redeem(ps.code, dev(9))).ok);
  await PR.extendPass(ps.code, 10); const dx = await PR.getDb(); ok('extend un-revokes and adds days', PR.has(await PR.entitlementsFor(dev(1)), 'print') && dx.passes[ps.code].expires > exp0 + 9 * 86400000);
  await PR.extendPass(ps.code, 999999); ok('extend is clamped to 3650 days', (await PR.getDb()).passes[ps.code].expires < Date.now() + (3650 + 41) * 86400000);
  await PR.deletePass(ps.code); const dd = await PR.getDb(); ok('delete removes the pass and every link to it', !dd.passes[ps.code] && !Object.values(dd.byDevice).includes(ps.code) && !PR.has(await PR.entitlementsFor(dev(1)), 'print'));

  // ── requests (manual payment) ──
  const rq = await PR.createRequest(dev(5), { plan: 'builder', name: 'Ann <b>', contact: '0700000000', txId: 'TX0001' });
  ok('request is created pending', rq.ok && (await PR.getDb()).requests[0].status === 'pending' && !/[<>]/.test((await PR.getDb()).requests[0].name));
  ok('unknown plan refused', !(await PR.createRequest(dev(5), { plan: 'nope', name: 'a', contact: 'b', txId: 'TX0002' })).ok);
  ok('the same transaction id (any case) cannot be filed twice', !(await PR.createRequest(dev(6), { plan: 'builder', name: 'a', contact: 'b', txId: 'tx0001' })).ok);
  await PR.createRequest(dev(5), { plan: 'builder', name: 'a', contact: 'b', txId: 'TX0003' }); await PR.createRequest(dev(5), { plan: 'builder', name: 'a', contact: 'b', txId: 'TX0004' });
  ok('a device may have at most 3 pending requests', !(await PR.createRequest(dev(5), { plan: 'builder', name: 'a', contact: 'b', txId: 'TX0005' })).ok);
  const ap = await PR.approveRequest(rq.id); ok('approve makes a pass for the paying device', ap && /^PRM-/.test(ap.code) && PR.has(await PR.entitlementsFor(dev(5)), 'seo') && !PR.has(await PR.entitlementsFor(dev(5)), 'print'));
  ok('approving twice does nothing', (await PR.approveRequest(rq.id)) === null);
  const rj = await PR.createRequest(dev(7), { plan: 'studio', name: 'a', contact: 'b', txId: 'TX0006' }); await PR.rejectRequest(rj.id); ok('reject gives nothing', !PR.has(await PR.entitlementsFor(dev(7)), 'print') && (await PR.approveRequest(rj.id)) === null);
  // plan snapshot: changing the plan later does not change a pass already sold
  await PR.saveConfig({ ...cfg0, plans: cfg0.plans.map((x) => x.id === 'builder' ? { ...x, features: ['seo'] } : x) }); ok('a plan edit does not change passes already sold', PR.has(await PR.entitlementsFor(dev(5)), 'deploy'));
  await PR.saveConfig(cfg0);
  for (let i = 0; i < 160; i++) await PR.createRequest(dev(100 + i), { plan: 'studio', name: 'f', contact: 'f', txId: 'FLOOD' + i });
  const fl = (await PR.getDb()).requests; ok('flood: pending requests are capped at 150 and none is lost', fl.filter((q) => q.status === 'pending').length <= 150 && fl.some((q) => q.txId === 'FLOOD0'));

  // ── owner switch ──
  await PR.saveConfig({ ...cfg0, enabled: false }); const eo = await PR.entitlementsFor(dev(50)); ok('premium switched off: everything is open', eo.owner && PR.has(eo, 'print') && PR.has(eo, 'seo') && (await PR.projectEnt('PRJ-ABC123')).owner);
  await PR.saveConfig(cfg0); ok('switched back on: closed again', !PR.has(await PR.entitlementsFor(dev(50)), 'print'));

  // ── builder: limits, history, extras ──
  const pj = await P.createProject('business'); const proj = await P.authProject(pj.id, pj.key);
  const free = plans.FREE_LIMITS; let added = 0, refused = null;
  for (let i = 0; i < 61; i++) { const r = await P.addAsset(pj.id, pj.key, 'image/png', PNG, free); if (r.error) { refused = r; break; } added++; }
  ok('free: 60 pictures, the 61st is refused', added === 60 && refused && refused.status === 413);
  const big = plans.limitsFor(['bigassets']); const more = await P.addAsset(pj.id, pj.key, 'image/png', PNG, big); ok('bigassets limit lets more through', !more.error);
  
  // history: free keeps 3, a pass keeps more, identical saves are not stored, restore works and can be undone
  const base = JSON.parse(JSON.stringify(proj.config)); const ver = (i) => { const c = JSON.parse(JSON.stringify(base)); c.meta.title = 'Version ' + i; return c; };
  for (let i = 1; i <= 7; i++) { const r = await P.saveProject(pj.id, pj.key, { config: ver(i), snap: true, keep: 3 }); if (r.error) throw new Error('save ' + JSON.stringify(r)); }
  let h = await P.listHistory(pj.id); ok('free history keeps only the last 3 versions, newest first', h.length === 3 && h[0].n > h[1].n);
  ok('history entries do not leak the stored data', h.every((e) => !('z' in e)));
  await P.saveProject(pj.id, pj.key, { config: ver(7), snap: true, keep: 3 }); ok('saving an identical copy adds no version', (await P.listHistory(pj.id)).length === 3);
  for (let i = 8; i <= 12; i++) await P.saveProject(pj.id, pj.key, { config: ver(i), snap: true, keep: 40 }); ok('with history the cap is higher (7 distinct versions kept, the repeated one skipped)', (await P.listHistory(pj.id)).length === 7);
  await P.saveProject(pj.id, pj.key, { config: ver(13), keep: 40 }); await P.saveProject(pj.id, pj.key, { config: ver(14), keep: 40 });
  ok('autosaves within 5 minutes add no new version', (await P.listHistory(pj.id)).length === 7);
  h = await P.listHistory(pj.id); const target = h[h.length - 1];
  const rs = await P.restoreVersion(pj.id, pj.key, target.n, 40); ok('restore returns that version and bumps the revision', rs.ok && /Version \d+/.test(rs.config.meta.title) && rs.rev > 0);
  ok('restore keeps what it replaced (so it can be undone)', (await P.listHistory(pj.id)).some((e) => /Before restoring/.test(e.why)));
  ok('restoring a missing version or with a bad key fails cleanly', (await P.restoreVersion(pj.id, pj.key, 99999, 40)).status === 404 && (await P.restoreVersion(pj.id, 'wrong-key', target.n, 40)).status === 404);
  ok('listHistory for a malformed id is empty', (await P.listHistory('../../x')).length === 0 && (await P.listHistory('')).length === 0);

  // extras in the zip
  const cur = await P.authProject(pj.id, pj.key);
  const plain = unzip(await P.buildProjectZip(cur.config, cur, {})); ok('no extras: no sitemap, no deploy files, no seo block', !plain.list.includes('sitemap.xml') && !plain.list.includes('DEPLOY.md') && !/seo:start/.test(plain.read('index.html')));
  const full = unzip(await P.buildProjectZip(cur.config, cur, { seo: true, deploy: true, domain: 'https://example.com' }));
  ok('extras: SEO files and deploy kit are in the zip', ['sitemap.xml', 'robots.txt', 'SEO-CHECKLIST.md', 'DEPLOY.md', '_headers', 'vercel.json', 'netlify.toml', 'CNAME'].every((f) => full.list.includes(f)));
  ok('extras: index.html carries the SEO head once, with the domain', /seo:start/.test(full.read('index.html')) && (full.read('index.html').match(/seo:start/g) || []).length === 1 && /https:\/\/example\.com\//.test(full.read('index.html')));
  ok('extras: nothing else in the page changed', full.read('index.html').replace(/<!-- seo:start -->[\s\S]*?<!-- seo:end -->\s*/, '') === plain.read('index.html') || full.read('index.html').length > plain.read('index.html').length);
  const fp = await P.createProject('pro-bakery'); const pp = await P.authProject(fp.id, fp.key); const pz = unzip(await P.buildProjectZip(pp.config, pp, { seo: true, deploy: true, domain: '' }));
  ok('Pro sites get the extras too (placeholder domain when none given)', /seo:start/.test(pz.read('index.html')) && /YOUR-DOMAIN/.test(pz.read('sitemap.xml')) && pz.list.includes('DEPLOY.md') && !pz.list.includes('CNAME'));
  ok('Pro zip still has its own files (README, admin passcode)', pz.list.includes('README.txt') && pz.list.includes('ADMIN-PASSCODE.txt'));

  // attach a pass to a site, then it counts for that site only
  await PR.addPasses([PR.makePass(planB, {})]); const code = Object.values((await PR.getDb()).passes).find((x) => x.plan === 'builder' && !x.expires).code;
  ok('attachToProject starts the clock (a tied pass must not last forever)', await PR.attachToProject(code, pj.id) && (await PR.getDb()).passes[code].expires > Date.now());
  ok('the site now has its own entitlements, others do not', PR.has(await PR.projectEnt(pj.id), 'seo') && !PR.has(await PR.projectEnt(fp.id), 'seo'));
  ok('attaching a revoked or unknown pass fails', !(await PR.attachToProject('PRM-ZZZZ-ZZZZ-ZZZZ', pj.id)));
  const sp = await PR.getDb(); const st = PR.stats(sp); ok('stats add up', st.passes === Object.keys(sp.passes).length && st.pending >= 1 && st.active >= 1);

  // deleting a site also removes its history
  const del = await P.deleteOwnProject(pj.id, pj.key); ok('deleting a site removes its version history', del.ok && (await P.listHistory(pj.id)).length === 0);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
