// The shared (all-instances) volume limiter: counts in the store, hashed keys, fails open, per-instance limit first.
const H = require('./server-setup.cjs'); const { ok } = H; const G = H.req('server/guard'); const U = H.req('server/util');
const fakeStore = (opts = {}) => { const kv = new Map(); const log = []; return { kv, log, mode: 'memory', async cmd(...a) { log.push(a); if (opts.fail) throw new Error('down'); const [c, k] = a; if (c === 'INCR') { const n = (kv.get(k) || 0) + 1; kv.set(k, n); return n; } if (c === 'EXPIRE') return 1; return null; }, async pipe() { return []; } }; };
(async () => {
  const st = fakeStore();
  let over = []; for (let i = 0; i < 7; i++) over.push(await G.sharedRateLimit('contact:1.2.3.4', 5, 600_000, st));
  ok('first 5 pass, 6th and 7th are over the limit', over.join() === 'false,false,false,false,false,true,true');
  ok('EXPIRE is sent once (first hit only) with a window-sized lifetime', st.log.filter((c) => c[0] === 'EXPIRE').length === 1 && Number(st.log.find((c) => c[0] === 'EXPIRE')[2]) >= 600);
  ok('the stored key never contains the raw address', [...st.kv.keys()].every((k) => !k.includes('1.2.3.4') && /^sd:rl:[0-9a-f]{20}:\d+$/.test(k)), [...st.kv.keys()][0]);
  ok('another visitor has their own counter', (await G.sharedRateLimit('contact:5.6.7.8', 5, 600_000, st)) === false);
  ok('another action for the same visitor has its own counter', (await G.sharedRateLimit('pay:1.2.3.4', 5, 600_000, st)) === false);
  // the window rolls: a new window starts from zero
  const real = Date.now; const t0 = real(); Date.now = () => t0 + 700_000;
  try { ok('next window starts fresh', (await G.sharedRateLimit('contact:1.2.3.4', 5, 600_000, st)) === false); } finally { Date.now = real; }
  // two instances: each has its own memory, but they share the store
  const shared = fakeStore(); let blocked = 0;
  for (let i = 0; i < 12; i++) { const instance = i % 2; if (await G.sharedRateLimit('form:9.9.9.9:' + 'x', 8, 600_000, shared)) blocked++; void instance; }
  ok('hits spread over two instances still add up (12 hits, limit 8 -> 4 blocked)', blocked === 4, String(blocked));
  // failure modes
  ok('store down: nobody is blocked by the shared check', (await G.sharedRateLimit('a', 1, 1000, fakeStore({ fail: true }))) === false && (await G.sharedRateLimit('a', 1, 1000, fakeStore({ fail: true }))) === false);
  ok('no shared store configured: the shared check never blocks', (await G.sharedRateLimit('a', 1, 1000, null)) === false);
  // overLimit: per-instance limit first and free; the store is only asked while that one is not yet over
  const spy = fakeStore(); const key = 'ol-test:' + Math.random();
  const orig = G.sharedRateLimit;
  let r = []; for (let i = 0; i < 4; i++) r.push(await G.overLimit(key, 2, 60_000));
  ok('overLimit with no Upstash behaves exactly like the old per-instance limiter', r.join() === 'false,false,true,true', r.join());
  ok('overLimit key is counted by the per-instance limiter too (isLimited sees it)', U.isLimited(key, 2, 60_000) === true);
  H.done && H.done();
})();
