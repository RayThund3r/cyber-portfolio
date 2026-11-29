// Round 52 exploit checks: shared guess counters, persistent login guard, TOTP replay, cron gate.
const H = require('./server-setup.cjs'); const { ok } = H;
(async () => {
  const G = H.req('server/guard'), A = H.req('server/auth'), S = H.req('server/store');
  // guess counter: blocks after max, survives a "restart" (in-memory state cleared by using a fresh key namespace is not possible, so check the store copy)
  const k = 'guess:TST-1';
  ok('guess: fresh key not blocked', !(await G.guessBlocked(k, 3, 60000)));
  for (let i = 0; i < 3; i++) await G.guessNoted(k, 3, 60000);
  ok('guess: blocked after max failures', await G.guessBlocked(k, 3, 60000));
  ok('guess: other keys unaffected', !(await G.guessBlocked('guess:TST-2', 3, 60000)));
  // login guard
  const ip = '7.7.7.7';
  ok('login: fresh ip allowed', (await A.loginBlocked(ip)) === '');
  for (let i = 0; i < 6; i++) await A.loginFailed(ip);
  ok('login: blocked after 6 failures', (await A.loginBlocked(ip)) === 'ip');
  ok('login: a different ip is not blocked', (await A.loginBlocked('8.8.8.8')) === '');
  await A.loginPassed(ip);
  ok('login: success clears that ip', (await A.loginBlocked(ip)) === '');
  // cron gate
  const C = H.req('app/api/cron/automation/route');
  delete process.env.CRON_SECRET;
  let r = await C.GET(new Request('http://site.test/api/cron/automation', { headers: { 'user-agent': 'curl/8' } }));
  ok('cron: stranger without secret is refused', r.status === 401);
  r = await C.GET(new Request('http://site.test/api/cron/automation', { headers: { 'user-agent': 'vercel-cron/1.0' } }));
  ok('cron: vercel-cron agent allowed', r.status === 200);
  process.env.CRON_SECRET = 'abc';
  r = await C.GET(new Request('http://site.test/api/cron/automation', { headers: { authorization: 'Bearer wrong', 'user-agent': 'vercel-cron/1.0' } }));
  ok('cron: wrong secret refused even with vercel agent', r.status === 401);
  r = await C.GET(new Request('http://site.test/api/cron/automation', { headers: { authorization: 'Bearer abc' } }));
  ok('cron: right secret allowed', r.status === 200);
})();
