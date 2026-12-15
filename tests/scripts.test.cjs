// Operator tools against REAL server-written data: the admin shop list / kill switch / purge, and the two command-line scripts
// (scripts/cloud-admin.mjs, scripts/backup-data.mjs) which must agree with the server's own file layout.
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), path = require('path'), os = require('os'); const { spawnSync } = require('child_process');
const C = H.req('server/cloud'), shopsRoute = H.req('app/api/admin/shops/route');
const root = path.join(__dirname, '..'); const run = (script, args) => spawnSync('node', [path.join(root, 'scripts', script), ...args], { encoding: 'utf8', env: { ...process.env, DATA_DIR: '' } });
const V = (c) => c.repeat(64);
(async () => {
  await C.registerSite({ id: 'shopaaaaaa', projectId: 'PRJ-A', name: 'Mama Pima Bakery', ownerEmail: 'a@x.ug', verifier: V('a'), scheme: { v: 2, n: 200000 } });
  await C.registerSite({ id: 'shopbbbbbb', projectId: 'PRJ-B', name: 'Okello Salon', ownerEmail: '', verifier: V('b') });
  const site = await C.getSite('shopaaaaaa');
  for (let i = 0; i < 3; i++) { const r = await C.submit(site, 'order', { name: 'Ann Ouma', phone: '070011122' + i, items: [{ id: 'p', n: 'Bread', p: 5000, q: 1 }] }); if (i === 0 && r.status !== 200) console.log('submit says', r.status, JSON.stringify(r.body)); }
  await C.submit(site, 'enquiry', { name: 'Dan', contact: '0700333444', msg: 'Hello there, do you do weddings?', kind: 'contact' });
  let rows = await C.listShops();
  ok('listShops: both shops, with scheme and usage', rows.length === 2 && rows.find((r) => r.id === 'shopaaaaaa').v === 2 && rows.find((r) => r.id === 'shopbbbbbb').v === 1 && rows[0].id === 'shopaaaaaa', JSON.stringify(rows.map((r) => [r.id, r.orders, r.enquiries])));
  ok('listShops counts records without reading them', rows[0].orders + rows[0].enquiries >= 1);
  ok('disable / enable flips the kill switch', (await C.setShopDisabled('shopaaaaaa', true)) && (await C.getSite('shopaaaaaa')).disabled === true && (await C.setShopDisabled('shopaaaaaa', false)) && !(await C.getSite('shopaaaaaa')).disabled);
  ok('unknown or malformed ids are refused', !(await C.setShopDisabled('nope', true)) && !(await C.setShopDisabled('../../etc', true)) && !(await C.purgeShop('zzzzzzzzzz', true)) && !(await C.purgeShop({}, true)));
  // the command-line scripts read the same folder
  let r = run('cloud-admin.mjs', ['list', '--data', H.DATA]); ok('cloud-admin list sees the shops the server wrote', r.status === 0 && /shopaaaaaa/.test(r.stdout) && /Okello Salon/.test(r.stdout), r.stdout.slice(0, 120) + r.stderr.slice(0, 120));
  r = run('cloud-admin.mjs', ['disable', 'shopbbbbbb', '--data', H.DATA]); ok('cloud-admin disable is seen by the server', r.status === 0 && (await C.getSite('shopbbbbbb')).disabled === true);
  r = run('cloud-admin.mjs', ['enable', 'shopbbbbbb', '--data', H.DATA]); ok('cloud-admin enable', r.status === 0 && !(await C.getSite('shopbbbbbb')).disabled);
  r = run('cloud-admin.mjs', ['purge', 'shopaaaaaa', '--data', H.DATA]); ok('purge without --yes refuses and deletes nothing', r.status !== 0 && (await C.listShops()).find((x) => x.id === 'shopaaaaaa').orders > 0);
  // backup + restore round trip
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bk-')); const bk = () => run('backup-data.mjs', ['--data', H.DATA, '--out', out, '--keep', '2']);
  r = bk(); const first = fs.readdirSync(out).filter((n) => /^data-backup-.*\.tgz$/.test(n)); ok('backup writes a dated .tgz', r.status === 0 && first.length === 1, r.stderr.slice(0, 160));
  const list = spawnSync('tar', ['tzf', path.join(out, first[0])], { encoding: 'utf8' }).stdout; ok('the backup holds the cloud inbox files', /cloud\/sites\/shopaaaaaa\.json/.test(list) && /cloud\/data\/shopaaaaaa\/order\//.test(list));
  for (let i = 0; i < 3; i++) { const f = path.join(out, `data-backup-2020-01-0${i + 1}-00-00-00.tgz`); fs.copyFileSync(path.join(out, first[0]), f); fs.utimesSync(f, new Date(2020, 0, i + 1), new Date(2020, 0, i + 1)); }
  r = bk(); ok('keeps only the newest N backups', fs.readdirSync(out).filter((n) => /\.tgz$/.test(n)).length === 2, String(fs.readdirSync(out).length));
  r = run('backup-data.mjs', ['--data', path.join(os.tmpdir(), 'no-such-folder-xyz'), '--out', out]); ok('a wrong data folder is an error, not an empty backup', r.status !== 0 && /not found/i.test(r.stderr));
  const newest = fs.readdirSync(out).filter((n) => /\.tgz$/.test(n)).map((n) => ({ n, t: fs.statSync(path.join(out, n)).mtimeMs })).sort((a, b) => b.t - a.t)[0].n;
  // purge for real, then restore from the backup into a fresh folder and read it with the server code's own layout
  r = run('cloud-admin.mjs', ['purge', 'shopaaaaaa', '--data', H.DATA, '--yes']); ok('purge --yes removes the records but keeps the registration', r.status === 0 && /purged shopaaaaaa: \d+ records removed/.test(r.stdout) && (await C.getSite('shopaaaaaa')) && (await C.listShops()).find((x) => x.id === 'shopaaaaaa').orders === 0);
  const restored = fs.mkdtempSync(path.join(os.tmpdir(), 'rs-')); spawnSync('tar', ['xzf', path.join(out, newest), '-C', restored]); ok('restoring the backup brings every record back', fs.readdirSync(path.join(restored, 'cloud', 'data', 'shopaaaaaa', 'order')).length === 3);
  r = run('cloud-admin.mjs', ['delete', 'shopaaaaaa', '--data', H.DATA, '--yes']); ok('delete --yes removes the registration too', r.status === 0 && /deleted shopaaaaaa/.test(r.stdout) && !(await C.getSite('shopaaaaaa')), r.stdout + r.stderr + ' site=' + JSON.stringify(await C.getSite('shopaaaaaa')));
  // admin route
  const call = (method, body) => (method === 'GET' ? shopsRoute.GET : shopsRoute.POST)(new Request('https://site.test/api/admin/shops', { method, headers: { 'content-type': 'application/json', 'x-admin': '1' }, body: body ? JSON.stringify(body) : undefined }));
  const g = await call('GET'); ok('admin route refuses a caller who is not signed in as the owner', g.status === 401 || g.status === 403 || g.status === 503, String(g.status));
  ok('purgeShop through the server code: removes everything and the registration', (await C.setShopDisabled('shopbbbbbb', false)) && (await C.purgeShop('shopbbbbbb', true)) && !(await C.getSite('shopbbbbbb')) && (await C.listShops()).length === 0);
})();
