// Regression tests for bugs found by the hostile-input suite (round 92): slot ownership on cancel/delete/replay, and invisible characters in stored text.
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const H = require('./server-setup.cjs'); const { ok } = H;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'slots-')); process.env.DATA_DIR = DATA; process.env.CLOUD_SITE_HOURLY_LIMIT = '1000000000';
const route = H.req('app/api/site/route'); const C = H.req('server/cloud'); const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const SHOP = 'slotshop001', TOKEN = sha('slot-token'); let n = 0;
const post = async (body) => { const r = await route.POST(new Request('http://x/api/site', { method: 'POST', headers: { 'x-forwarded-for': '10.9.' + ((n >> 8) & 255) + '.' + (n++ & 255) }, body: JSON.stringify({ id: SHOP, ...body }) })); return { status: r.status, body: r.body }; };
const D = new Date(Date.now() + 5 * 864e5).toISOString().slice(0, 10);
const mk = (name, phone) => ({ action: 'submit', kind: 'booking', data: { name, phone, svc: 'Cut', date: D, time: '10:00' } });
const owner = (extra) => post({ action: 'owner.update', token: TOKEN, kind: 'booking', ...extra });
(async () => {
  await C.registerSite({ id: SHOP, projectId: 'PRJ-SLOT', name: 'Slot Shop', ownerEmail: '', verifier: sha('v:' + TOKEN), scheme: { v: 1 } });
  const a = await post(mk('Ann', '0700000001')); ok('first customer gets the slot', a.status === 200 && !!a.body.ref);
  ok('a second customer is refused while it is taken', (await post(mk('Bob', '0700000002'))).status === 409);
  ok('owner cancels the first booking', (await owner({ ref: a.body.ref, status: 'Cancelled' })).status === 200);
  const b = await post(mk('Bob', '0700000002')); ok('the freed slot can be taken by a new customer', b.status === 200 && b.body.ref !== a.body.ref);
  // cancelling the OLD booking again (or deleting it) must not free the slot the new customer now holds
  await owner({ ref: a.body.ref, status: 'Cancelled' });
  ok('cancelling the old booking a second time does NOT free the new customer\'s slot (no double booking)', (await post(mk('Cy', '0700000003'))).status === 409);
  await post({ action: 'owner.delete', token: TOKEN, kind: 'booking', ref: a.body.ref });
  ok('deleting the old booking does NOT free the new customer\'s slot either', (await post(mk('Di', '0700000004'))).status === 409);
  // replaying the original booking (same reference) must not bring a cancelled booking back
  const rp = await post({ action: 'submit', kind: 'booking', data: { ...mk('Ann', '0700000001').data, ref: a.body.ref } });
  ok('replaying a deleted booking reference does not steal the held slot', rp.status === 409 || (rp.status === 200 && (await post(mk('Ed', '0700000005'))).status === 409));
  const c = await post(mk('Fay', '0700000006') && { ...mk('Fay', '0700000006'), data: { ...mk('Fay', '0700000006').data, time: '11:00' } });
  await owner({ ref: c.body.ref, status: 'Cancelled' });
  const rep = await post({ action: 'submit', kind: 'booking', data: { name: 'Fay', phone: '0700000006', svc: 'Cut', date: D, time: '11:00', ref: c.body.ref } });
  const list = (await post({ action: 'owner.list', token: TOKEN })).body;
  ok('a replay of a cancelled booking does not un-cancel it', rep.status === 200 && list.bookings.find((x) => x.ref === c.body.ref).st === 'Cancelled', 'status ' + rep.status);
  // invisible / bidirectional characters never reach storage
  const inv = await post({ action: 'submit', kind: 'enquiry', data: { name: 'Zed‮evil​', contact: '0700000007', msg: 'hi⁦there﻿' } });
  const l2 = (await post({ action: 'owner.list', token: TOKEN })).body; const e = l2.enquiries.find((x) => x.ref === inv.body.ref);
  ok('bidi / zero-width characters are stripped from stored names and messages', inv.status === 200 && e && !/[​‎‏‪-‮⁠⁦-⁩﻿]/.test(JSON.stringify(e)), JSON.stringify(e || {}).slice(0, 100));
  const objAct = await post({ action: { toString: 1, valueOf: 1 } });
  ok('an action field that is an object gets a 4xx, never a 500', objAct.status >= 400 && objAct.status < 500, 'status ' + objAct.status);
})().catch((e) => { console.log('FAIL crashed: ' + e.stack); process.exit(1); });
