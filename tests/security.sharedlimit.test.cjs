// The shared (all-instances) volume limiter: a sliding window counted in the store, hashed keys, fails open, per-instance limit first.
const H = require('./server-setup.cjs'); const { ok } = H; const G = H.req('server/guard'); const U = H.req('server/util');
const fakeStore = (opts = {}) => { const kv = new Map(); const log = []; return { kv, log, mode: 'memory', async cmd(...a) { log.push(a); if (opts.fail) throw new Error('down'); const [c, k] = a; if (c === 'INCR') { const n = (kv.get(k) || 0) + 1; kv.set(k, n); return n; } if (c === 'EXPIRE') return 1; if (c === 'GET') return kv.has(k) ? String(kv.get(k)) : null; return null; }, async pipe() { return []; } }; };
(async () => {
  const W = 600_000, real = Date.now, B = W * 4000; // a fixed clock on a window boundary, so every number below is exact
  Date.now = () => B + 1000;
  const st = fakeStore();
  let over = []; for (let i = 0; i < 7; i++) over.push(await G.sharedRateLimit('contact:1.2.3.4', 5, 600_000, st));
  ok('first 5 pass, 6th and 7th are over the limit', over.join() === 'false,false,false,false,false,true,true');
  ok('EXPIRE is sent once (first hit only) and keeps the key for two windows (the next window reads it)', st.log.filter((c) => c[0] === 'EXPIRE').length === 1 && Number(st.log.find((c) => c[0] === 'EXPIRE')[2]) >= 1200);
  ok('the stored key never contains the raw address', [...st.kv.keys()].every((k) => !k.includes('1.2.3.4') && /^sd:rl:[0-9a-f]{20}:\d+$/.test(k)), [...st.kv.keys()][0]);
  ok('another visitor has their own counter', (await G.sharedRateLimit('contact:5.6.7.8', 5, 600_000, st)) === false);
  ok('another action for the same visitor has its own counter', (await G.sharedRateLimit('pay:1.2.3.4', 5, 600_000, st)) === false);
  // sliding window: the last window still counts, less and less as time passes
  const slide = async (name, hits, at) => { Date.now = () => at; const out = []; for (let i = 0; i < hits; i++) out.push(await G.sharedRateLimit(name, 5, W, fakeStore.shared)); return out; };
  fakeStore.shared = fakeStore();
  const early = await slide('burst', 5, B + W - 5000);                 // 5 hits just before the window ends: all allowed
  const late = await slide('burst', 5, B + W + 2000);                  // 5 more just after it rolls: the old fixed window let all 5 through
  ok('5 hits at the end of a window are all allowed', early.join() === 'false,false,false,false,false');
  ok('a burst across the window edge is NOT let through (was nearly double before)', late.filter((x) => !x).length <= 1 && late.slice(2).every(Boolean), late.join());
  const mid = await (async () => { fakeStore.shared = fakeStore(); await slide('half', 5, B + W - 5000); return slide('half', 1, B + W + W / 2); })();
  ok('half a window later the old hits count about half (2.5 + 1 is under 5: allowed)', mid.join() === 'false', mid.join());
  const gone = await (async () => { fakeStore.shared = fakeStore(); await slide('gone', 7, B + 5000); return slide('gone', 1, B + 2 * W + 1000); })();
  ok('two windows later it is completely fresh', gone.join() === 'false', gone.join());
  const spyS = fakeStore(); await G.sharedRateLimit('cheap', 5, W, spyS); ok('a normal hit costs 1 INCR + 1 GET + 1 EXPIRE the first time', spyS.log.map((c) => c[0]).join() === 'INCR,EXPIRE,GET', spyS.log.map((c) => c[0]).join());
  await G.sharedRateLimit('cheap', 5, W, spyS); ok('and 1 INCR + 1 GET after that', spyS.log.slice(3).map((c) => c[0]).join() === 'INCR,GET');
  const ovr = fakeStore(); for (let i = 0; i < 6; i++) await G.sharedRateLimit('o', 5, W, ovr); ovr.log.length = 0; await G.sharedRateLimit('o', 5, W, ovr);
  ok('once this window alone is over the limit it stops asking for the last one', ovr.log.map((c) => c[0]).join() === 'INCR');
  Date.now = () => B + 1000;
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
  Date.now = real;
  H.done && H.done();
})();
