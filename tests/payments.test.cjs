// Money paths: a transaction ID can be claimed once across the whole site, made-up IDs are never trusted, simultaneous submissions
// cannot both record, and reference numbers cannot be walked through with one known contact.
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
global.fetch = async () => { throw new Error('offline'); };
(async () => {
  const S = H.req('server/store'), PG = H.req('server/payguard'), route = H.req('app/api/pay/route');
  let ipn = 0; const pay = async (body, ip) => { const r = await route.POST(new Request('http://localhost/api/pay', { method: 'POST', headers: { 'content-type': 'application/json', host: 'localhost', 'x-forwarded-for': ip || `9.9.${Math.floor(++ipn / 250)}.${ipn % 250}` }, body: JSON.stringify(body) })); return { s: r.status, b: r.body }; };
  ok('fake: repeated character', PG.fakeLookingTx('AAAAAAAA'));
  ok('fake: two characters only', PG.fakeLookingTx('ABABABAB'));
  ok('fake: sequence', PG.fakeLookingTx('123456789'));
  ok('fake: placeholder word', PG.fakeLookingTx('MYTESTPAY99'));
  ok('fake: too short', PG.fakeLookingTx('AB12'));
  ok('real looking id passes', !PG.fakeLookingTx('MP240612.1432.K91827') && !PG.fakeLookingTx('8F3K2LQ9ZT'));

  const mk = async (name, phone, dep) => S.createTicket({ kind: 'repair', name, email: name.toLowerCase() + '@example.com', phone, details: 'screen', slot: '', depositUGX: dep });
  const A = await mk('Alice', '0752111111', 20000), B = await mk('Bob', '0752222222', 20000), C = await mk('Carol', '0752333333', 20000);
  const a1 = await pay({ ticket: A.id, contact: 'alice@example.com', network: 'MTN', txId: 'MP9X8Y7Z6W' }); ok('first submission recorded', a1.s === 200);
  const b1 = await pay({ ticket: B.id, contact: 'bob@example.com', network: 'MTN', txId: 'mp9x8y7z6w' }); ok('same ID on another ticket is refused', b1.s === 409, JSON.stringify(b1.b).slice(0, 80));
  const a2 = await pay({ ticket: A.id, contact: 'alice@example.com', network: 'MTN', txId: 'MP9X8Y7Z6W' }); ok('same ID twice on one ticket is refused', a2.s === 409);
  const [c1, c2] = await Promise.all([pay({ ticket: C.id, contact: 'carol@example.com', network: 'AIRTEL', txId: 'RACE12345X' }), pay({ ticket: C.id, contact: 'carol@example.com', network: 'AIRTEL', txId: 'RACE12345X' })]);
  ok('simultaneous identical submissions record once', [c1.s, c2.s].filter((x) => x === 200).length === 1, `${c1.s}/${c2.s}`);
  const stored = await S.findTicket(C.id); ok('only one payment stored', stored.payments.length === 1);
  const wrong = await pay({ ticket: B.id, contact: 'nobody@example.com', network: 'MTN', txId: 'ZZ99XX88YY' }); ok('wrong contact looks like not found', wrong.s === 404);
  let blocked = 0; for (let i = 0; i < 30; i++) { const r = await pay({ ticket: 'RP-' + (10000 + i), contact: 'victim@example.com', network: 'MTN', txId: 'ABCD1234EF' }); if (r.s === 429) blocked++; }
  ok('walking references with one contact gets blocked', blocked > 0, 'blocked ' + blocked);
  const M = H.req('server/market');
  const prod = { id: 'PRD-TEST01', name: 'Test Tool', priceUGX: 15000, linkDays: 30 };
  const o1 = await M.createOrder(prod, { name: 'Dan', email: 'dan@example.com', phone: '' });
  const noTx = await M.decideOrder(o1.id, 'paid'); ok('order without a transaction ID cannot be confirmed', noTx && noTx.status === 'pending');
  await M.submitPayment(o1.id, 'MTN', 'DANPAY12345', 0);
  const c1x = await M.decideOrder(o1.id, 'paid'); ok('order with an ID can be confirmed', c1x.status === 'paid');
  const at1 = c1x.paidAt; await new Promise((r) => setTimeout(r, 15));
  const c2x = await M.decideOrder(o1.id, 'paid'); ok('confirming twice keeps the first paid time', c2x.paidAt === at1);
  const o2 = await M.createOrder(prod, { name: 'Eve', email: 'eve@example.com', phone: '' });
  const dupe = await M.submitPayment(o2.id, 'MTN', 'DANPAY12345', 0); ok('same ID on a second order is refused', !!dupe.error);
  ok('ticket claim blocks a software order ID', await PG.txUsedElsewhere('MP9X8Y7Z6W', { order: o2.id }));
  ok('order claim blocks a ticket ID', await PG.txUsedElsewhere('DANPAY12345', { ticket: A.id }));
  const cur = await S.getSiteSettings(); await S.saveSiteSettings({ ...cur, maintenance: { ...cur.maintenance, enabled: true } });
  const paused = await pay({ ticket: A.id, contact: 'alice@example.com', network: 'MTN', txId: 'PAUSED12345' }); ok('payments pause during lockdown', paused.s === 503);
  await S.saveSiteSettings({ ...cur, maintenance: { ...cur.maintenance, enabled: false } });
  { const G = H.req('lib/builder/generate'), SC2 = H.req('lib/builder/schema'); const out = G.buildSite(SC2.defaultConfig(), { mode: 'preview', assetSrc: () => '' }).html;
    ok('builder page never uses document.write in its fallback loader (it blanked the whole canvas)', !/d\.write\(/.test(out) && /createElement\('script'\)/.test(out)); }
  { const AR = H.req('server/art'); const png = 'data:image/png;base64,' + Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]).toString('base64'); const fake = 'data:image/png;base64,' + Buffer.from('<script>alert(1)</script>').toString('base64');
    ok('art upload: a real PNG header is accepted', !!AR.parseImage(png, 1000)); ok('art upload: a renamed script is refused', AR.parseImage(fake, 1000) === null); }
  console.log(fail ? 'SOMETHING FAILED' : 'payments ok'); process.exitCode = fail ? 1 : 0;
})();
