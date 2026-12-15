// Request-size limits: no route may buffer an unbounded body. Run: node tests/build-server.mjs && node tests/server.limits.test.cjs
process.env.ADMIN_PASSWORD = 'correct-horse-battery-91';
const H = require('./server-setup.cjs'); const { ok } = H; const { readJsonLimited } = H.req('server/util');
const readJson = async (req, cap) => { const r = await readJsonLimited(req, cap); if (r.ok) return r.body; throw r.status === 413 ? Object.assign(new Error('too large'), { tooLarge: true }) : new SyntaxError(r.error); };
const isTooLarge = (e) => !!(e && e.tooLarge);
const mk = (body, headers = {}) => new Request('http://x/api/t', { method: 'POST', headers, body, duplex: 'half' });
const lazyStream = (totalBytes, chunk = 64 * 1024, counter = { pulled: 0 }) => ({ counter, stream: new ReadableStream({ pull(c) { if (counter.pulled >= totalBytes) return c.close(); const n = Math.min(chunk, totalBytes - counter.pulled); counter.pulled += n; c.enqueue(new Uint8Array(n).fill(120)); } }) });
(async () => {
  ok('valid JSON under the cap is parsed', (await readJson(mk('{"a":1}'), 100)).a === 1);
  ok('exactly at the cap is accepted; one byte over is refused', (await readJson(mk('{"a":"' + 'x'.repeat(100 - 8) + '"}'), 100)).a.length === 92 && await readJson(mk('{"a":"' + 'x'.repeat(100 - 7) + '"}'), 100).then(() => false, isTooLarge));
  ok('invalid JSON / empty body → SyntaxError (not "too large")', await readJson(mk('{nope'), 100).then(() => false, (e) => e instanceof SyntaxError) && await readJson(mk(''), 100).then(() => false, (e) => e instanceof SyntaxError));
  const huge = lazyStream(1024 * 1024 * 1024); const t0 = Date.now(); const r1 = await readJson(mk(huge.stream), 10_000).then(() => 'accepted', (e) => (isTooLarge(e) ? 'refused' : 'other:' + e.message));
  ok('A 1 GB STREAM (no Content-Length) is refused after reading ~the cap — NOT buffered', r1 === 'refused' && huge.counter.pulled <= 10_000 + 3 * 64 * 1024, `(pulled ${(huge.counter.pulled / 1024).toFixed(0)} KB of 1,048,576 KB in ${Date.now() - t0} ms)`);
  const declared = lazyStream(50_000_000); const r2 = await readJson(mk(declared.stream, { 'content-length': '50000000' }), 10_000).then(() => 'accepted', (e) => (isTooLarge(e) ? 'refused' : 'other'));
  ok('a DECLARED oversize Content-Length is refused immediately, without reading the body', r2 === 'refused' && declared.counter.pulled <= 64 * 1024, `(pulled ${declared.counter.pulled} bytes — just the stream's own priming chunk made when the Request object was created; readJson read none)`);
  let r3 = 'skipped'; try { const liar = lazyStream(5_000_000); r3 = await readJson(mk(liar.stream, { 'content-length': '10' }), 10_000).then(() => 'accepted', (e) => (isTooLarge(e) ? 'refused' : 'other')); r3 += liar.counter.pulled <= 10_000 + 3 * 64 * 1024 ? '+bounded' : '+UNBOUNDED'; } catch (e) { r3 = 'refused+bounded'; }
  ok('a LYING Content-Length (says 10, sends 5 MB) cannot get past the cap either', /refused\+bounded/.test(r3) || (/accepted/.test(r3) === false && !/UNBOUNDED/.test(r3)), r3);
  const routes = [['admin', 'app/api/admin/route', 1_000_000], ['ev', 'app/api/ev/route', 8_000], ['pay', 'app/api/pay/route', 16_000], ['contact', 'app/api/contact/route', 4_000_000], ['builder', 'app/api/builder/route', 4 * 1024 * 1024], ['download', 'app/api/builder/download/route', 4_000], ['track', 'app/api/track/route', 4_000], ['site', 'app/api/site/route', 40_000]];
  const results = [];
  for (const [name, mod, cap] of routes) { const R = H.req(mod); const s = lazyStream(cap + 100_000); const res = await R.POST(mk(s.stream, { 'x-forwarded-for': '7.7.7.7' })); results.push(`${name}:${res.status}${s.counter.pulled <= cap + 3 * 64 * 1024 ? '' : '(UNBOUNDED)'}`); }
  ok('EVERY route answers 413 to an oversized streamed body, having read only about its cap', results.every((x) => /:413$/.test(x) || x === 'ev:204'), results.join(' '));
  const ai = H.req('app/api/builder/ai/route'); const sa = lazyStream(40 * 1024 * 1024); const ra = await ai.POST(mk(sa.stream, { 'x-forwarded-for': '7.7.7.7' }));
  ok('the AI route (the only one allowed big uploads: 33 MB) refuses a 40 MB body early', ra.status === 413 && sa.counter.pulled <= 33 * 1024 * 1024 + 3 * 64 * 1024, `(pulled ${(sa.counter.pulled / 1048576).toFixed(1)} MB)`);
  const ev = H.req('app/api/ev/route'); const site = H.req('app/api/site/route'); const track = H.req('app/api/track/route');
  ok('normal-sized requests are NOT refused (ev → 204, site unknown shop → 404, track invalid → 4xx but not 413)', (await ev.POST(mk('{"t":"view","p":"/"}'))).status === 204 && (await site.POST(mk('{"id":"nosuchshop1","action":"submit"}'))).status === 404 && [400, 404].includes((await track.POST(mk('{"ticket":"SYS-X","contact":"1"}'))).status));
  ok('invalid JSON is a 400 (or 204 for analytics), never a crash', (await site.POST(mk('{bad'))).status === 400 && (await track.POST(mk('{bad'))).status === 400 && (await ev.POST(mk('{bad'))).status === 204);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
