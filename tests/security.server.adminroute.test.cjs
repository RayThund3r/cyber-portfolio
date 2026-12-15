// The admin LOGIN ROUTE end to end (not just the auth module): password, origin check, IP allowlist, TOTP + replay, lockout, trusted address.
// Run: node tests/build-server.mjs && node tests/server.adminroute.test.cjs
const crypto = require('crypto'); const PASSWORD = 'correct-horse-battery-91'; process.env.ADMIN_PASSWORD = PASSWORD; delete process.env.ADMIN_TOTP_SECRET; delete process.env.ADMIN_ALLOWED_IPS; delete process.env.ADMIN_SESSION_SECRET;
const H = require('./server-setup.cjs'); const { ok } = H; const route = H.req('app/api/admin/route'); const A = H.req('server/auth');
const login = (body, ip, headers = {}) => route.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': ip, ...headers }, body: typeof body === 'string' ? body : JSON.stringify({ action: 'login', ...body }) }));
const b32 = (s) => { const A32 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'; let bits = ''; for (const c of s) bits += A32.indexOf(c).toString(2).padStart(5, '0'); const o = []; for (let i = 0; i + 8 <= bits.length; i += 8) o.push(parseInt(bits.slice(i, i + 8), 2)); return Buffer.from(o); };
const totp = (secret, offset = 0) => { const ctr = Math.floor(Date.now() / 30000) + offset; const b = Buffer.alloc(8); b.writeBigUInt64BE(BigInt(ctr)); const h = crypto.createHmac('sha1', b32(secret)).update(b).digest(); const o = h[19] & 15; return String(((h.readUInt32BE(o) & 0x7fffffff) % 1e6)).padStart(6, '0'); };
(async () => {
  process.env.ADMIN_PASSWORD = ''; let r = await login({ password: 'x' }, '10.0.0.1'); ok('not configured (no ADMIN_PASSWORD) → 503 with a clear message, never a crash', r.status === 503 && /not configured/i.test(r.body.error)); process.env.ADMIN_PASSWORD = PASSWORD;
  r = await login({ password: 'wrong-password-1' }, '10.0.0.2'); ok('wrong password → 401, no session cookie', r.status === 401 && /Wrong password/.test(r.body.error) && !(global.__cookies && global.__cookies.size));
  r = await login({ password: PASSWORD }, '10.0.0.3'); ok('CORRECT password → 200, session cookie set, isAdmin() true (the path that crashed with a missing import)', r.status === 200 && r.headers['Cache-Control'] === 'no-store' && global.__cookies.has('sys_admin') && (await A.isAdmin()) === true);
  global.__cookies = new Map(); ok('without the cookie the same visitor is not admin', (await A.isAdmin()) === false);
  r = await login({ password: PASSWORD }, '10.0.0.4', { origin: 'https://evil.example', 'x-forwarded-host': 'site.example' }); ok('cross-site Origin → 403 (CSRF), even with the right password', r.status === 403);
  r = await login({ password: PASSWORD }, '10.0.0.4', { origin: 'https://site.example', 'x-forwarded-host': 'site.example' }); ok('same-site Origin is accepted', r.status === 200); global.__cookies = new Map();
  r = await login('{not json', '10.0.0.5'); ok('invalid JSON → 400', r.status === 400);
  // ── IP allowlist: the REAL (proxy-added) address decides, a spoofed first entry does not ──
  process.env.ADMIN_ALLOWED_IPS = '198.51.100.1';
  r = await login({ password: PASSWORD }, '198.51.100.1, 203.0.113.99'); ok('ALLOWLIST: attacker prepends the allowed address to X-Forwarded-For → still 404 (the old first-entry logic would have admitted them)', r.status === 404);
  r = await login({ password: PASSWORD }, '203.0.113.99, 198.51.100.1'); ok('…while a request really coming from the allowed address gets in', r.status === 200); delete process.env.ADMIN_ALLOWED_IPS; global.__cookies = new Map();
  // ── TOTP ──
  const SECRET = 'JBSWY3DPEHPK3PXP'; process.env.ADMIN_TOTP_SECRET = SECRET;
  r = await login({ password: PASSWORD }, '10.0.1.1'); ok('TOTP on: password alone is not enough → 401 "Wrong password or code" (never says which part failed)', r.status === 401 && /Wrong password or code/.test(r.body.error));
  r = await login({ password: PASSWORD, code: '000000' }, '10.0.1.1'); ok('…a wrong code is refused', r.status === 401);
  r = await login({ password: 'wrong-password-1', code: totp(SECRET) }, '10.0.1.1'); ok('…and a right code with the wrong password is refused too', r.status === 401);
  const code = totp(SECRET, 1); r = await login({ password: PASSWORD, code }, '10.0.1.2'); ok('password + current code → 200', r.status === 200 && (await A.isAdmin()) === true); global.__cookies = new Map();
  r = await login({ password: PASSWORD, code }, '10.0.1.3'); ok('REPLAYING the same code (e.g. shoulder-surfed or intercepted) is refused', r.status === 401);
  delete process.env.ADMIN_TOTP_SECRET;
  // ── lockout + trusted address ──
  let locked = false, tries = 0; for (let i = 0; i < 45 && !locked; i++) { tries++; const x = await login({ password: 'wrong-password-' + i }, `10.9.${i}.1`); if (x.status === 429) locked = true; }
  ok('after repeated failures from many addresses the admin sign-in locks (429) — a distributed guesser is stopped too', locked, `(locked after ${tries} attempts)`);
  r = await login({ password: PASSWORD }, '10.9.99.1'); ok('while locked, even the CORRECT password from a stranger is refused', r.status === 429);
  r = await login({ password: PASSWORD }, '10.0.0.3'); ok('…but the admin from an address that has signed in before still gets in (cannot be locked out by an attacker)', r.status === 200 && (await A.isAdmin()) === true);
  r = await login({ password: 'wrong-password-1' }, '10.0.0.3'); ok('…and a wrong password from that trusted address is still just a 401', r.status === 401);
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
