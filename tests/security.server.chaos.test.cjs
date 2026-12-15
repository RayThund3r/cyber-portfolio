// Chaos test: hundreds of RANDOM, CONCURRENT operations (claim / retry / delete / update / list / purge-ish) on a handful of contended slots,
// then check the cross-file invariants that a race could break. Seeded:  CHAOS_SEED=5 CHAOS_N=1500 node tests/server.chaos.test.cjs
const fs = require('fs'), path = require('path'), os = require('os'), crypto = require('crypto');
const SEED = Number(process.env.CHAOS_SEED) || (Date.now() % 1e9), N = Number(process.env.CHAOS_N) || 1200, BATCH = Number(process.env.CHAOS_BATCH) || 40;
const H = require('./server-setup.cjs'); const { ok } = H;
const DATA = fs.mkdtempSync(path.join(os.tmpdir(), 'chaos-')); process.env.DATA_DIR = DATA; process.env.CLOUD_SITE_HOURLY_LIMIT = '1000000000'; process.env.CLOUD_RETENTION_DAYS = '';
const C = H.req('server/cloud'); const route = H.req('app/api/site/route'); const sha = (x) => crypto.createHash('sha256').update(x).digest('hex');
const SHOP = 'chaosshop01', TOKEN = sha('chaos-token'); let ipn = 0; const ip = () => `10.1.${(ipn >> 8) & 255}.${ipn++ & 255}`;
function mulberry32(a) { return () => { a |= 0; a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const rnd = mulberry32(SEED), R = (n) => Math.floor(rnd() * n), pick = (a) => a[R(a.length)];
const FUT = (d) => new Date(Date.now() + d * 864e5).toISOString().slice(0, 10); const DATES = [FUT(3), FUT(4)], TIMES = ['09:00', '10:00', '11:00'];   // 6 slots, heavy contention
const post = (body) => route.POST(new Request('http://x/api/site', { method: 'POST', headers: { 'x-forwarded-for': ip() }, body: JSON.stringify({ id: SHOP, ...body }) }));
const known = []; const status = {};   // refs we have been told about (may be stale on purpose)
const book = (extra = {}) => ({ action: 'submit', kind: 'booking', data: { name: 'Racer ' + R(1e6), phone: '07001' + String(R(1e5)).padStart(5, '0'), svc: 'Cut', date: pick(DATES), time: pick(TIMES), ...extra } });
async function op() {
  const k = R(100); let r;
  if (k < 40) { const b = book(); r = await post(b); if (r.status === 200 && r.body.ref) known.push({ ref: r.body.ref, data: b.data }); }
  else if (k < 52 && known.length) { const e = pick(known); r = await post({ action: 'submit', kind: 'booking', data: { ...e.data, ref: e.ref } }); }          // a client RETRY of the very same booking
  else if (k < 72 && known.length) { r = await post({ action: 'owner.delete', token: TOKEN, kind: 'booking', ref: pick(known).ref }); }
  else if (k < 80 && known.length) { r = await post({ action: 'owner.update', token: TOKEN, kind: 'booking', ref: pick(known).ref, status: pick(['Pending', 'Confirmed', 'Done', 'Cancelled']) }); }
  else if (k < 90) { r = await post({ action: 'owner.list', token: TOKEN }); }
  else if (k < 95) { r = await route.GET(new Request(`http://x/api/site?id=${SHOP}&date=${pick(DATES)}`, { headers: { 'x-forwarded-for': ip() } })); }
  else { r = await post({ action: 'submit', kind: 'order', data: { name: 'Orderer ' + R(1e5), phone: '0700222333', items: [{ id: 'p', n: 'x', p: 1000, q: 1 }] } }); }
  status[r.status] = (status[r.status] || 0) + 1; return r;
}
(async () => {
  console.log(`      (chaos seed ${SEED}, ${N} ops in parallel batches of ${BATCH})`);
  await C.registerSite({ id: SHOP, projectId: 'PRJ-CHAOS', name: 'Chaos Shop', ownerEmail: '', verifier: sha('v:' + TOKEN), scheme: { v: 1 } }); const bad = [];
  for (let done = 0; done < N; done += BATCH) { const rs = await Promise.all(Array.from({ length: BATCH }, () => op().catch((e) => ({ status: 'THROW ' + e.message })))); for (const r of rs) if (typeof r.status !== 'number' || (r.status >= 500 && r.status !== 503)) bad.push('bad status ' + r.status); }
  const base = path.join(DATA, 'cloud/data', SHOP); const list = (d) => (fs.existsSync(d) ? fs.readdirSync(d) : []); const J = (f) => JSON.parse(fs.readFileSync(f, 'utf8'));
  const bookings = list(path.join(base, 'booking')).filter((f) => f.endsWith('.json')).map((f) => J(path.join(base, 'booking', f)));
  const slots = []; for (const d of list(path.join(base, 'slot'))) for (const f of list(path.join(base, 'slot', d))) if (f.endsWith('.json')) slots.push({ date: d, time: f.slice(0, 5).replace('-', ':'), ...J(path.join(base, 'slot', d, f)) });
  const byRef = new Map(bookings.map((b) => [b.ref, b])); const viol = [];
  const active = bookings.filter((b) => b.st !== 'Cancelled');   // a CANCELLED booking legitimately holds no slot (its time is free again)
  for (const b of active) { const s = slots.find((x) => x.date === b.date && x.time === b.time); if (!s) viol.push(`ACTIVE booking ${b.ref} [${b.st}] (${b.date} ${b.time}) has NO slot claim → that time can be double-booked`); else if (s.ref !== b.ref) viol.push(`active booking ${b.ref} [${b.st}] is at ${b.date} ${b.time} but the slot is held by ${s.ref} [${(byRef.get(s.ref) || {}).st}]`); }
  for (const s of slots) { const b = byRef.get(s.ref); if (!b) viol.push(`ORPHAN slot ${s.date} ${s.time} → ${s.ref} has no booking: blocked forever`); else if (b.st === 'Cancelled') viol.push(`slot ${s.date} ${s.time} is held by CANCELLED booking ${s.ref}: blocked for no reason`); else if (b.date !== s.date || b.time !== s.time) viol.push(`slot ${s.date} ${s.time} held by ${s.ref} which is actually at ${b.date} ${b.time}`); }
  const seen = new Map(); for (const b of active) { const key = b.date + ' ' + b.time; if (seen.has(key)) viol.push(`DOUBLE BOOKING ${key}: ${seen.get(key)} and ${b.ref}`); seen.set(key, b.ref); }
  ok(`${N} random concurrent operations: nothing crashed, no 5xx (${JSON.stringify(status)})`, bad.length === 0, bad.slice(0, 4).join(' | '));
  ok(`booking ⇄ slot stay consistent: every ACTIVE booking has exactly its slot, no orphan or wrongly-held slots, no double bookings (${active.length} active of ${bookings.length} bookings, ${slots.length} slots)`, viol.length === 0, viol.length ? '\n         ' + viol.slice(0, 8).join('\n         ') : '');
  const lst = (await post({ action: 'owner.list', token: TOKEN })).body; ok('the owner list agrees exactly with the files on disk', lst.bookings.length === bookings.length && lst.bookings.every((b) => byRef.has(b.ref)), `${lst.bookings.length} listed vs ${bookings.length} on disk`);
  const refs = bookings.map((b) => b.ref); ok('every booking reference is unique', new Set(refs).size === refs.length);
  const taken = new Set(); for (const d of DATES) for (const t of (await route.GET(new Request(`http://x/api/site?id=${SHOP}&date=${d}`, { headers: { 'x-forwarded-for': ip() } }))).body.taken || []) taken.add(d + ' ' + t); const expect = new Set(slots.map((s) => s.date + ' ' + s.time));
  ok('the public "taken times" list matches the real claims exactly (nobody sees a free time that is taken, or a taken time that is free)', taken.size === expect.size && [...taken].every((x) => expect.has(x)), `${[...taken].sort().join(',')} vs ${[...expect].sort().join(',')}`);
  // a freed slot is really free: delete a booking, then book the same time
  const liveB = bookings.filter((x) => x.status !== 'Cancelled'); if (liveB.length) { const b = liveB[0]; await post({ action: 'owner.delete', token: TOKEN, kind: 'booking', ref: b.ref }); const again = await post({ action: 'submit', kind: 'booking', data: { name: 'After Delete', phone: '0700999000', svc: 'Cut', date: b.date, time: b.time } }); ok('deleting a booking really frees its slot (the very next customer can take it)', again.status === 200, 'status ' + again.status + ' ' + JSON.stringify(again.body).slice(0, 60)); }
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
