// tests/security.hostcookie.test.cjs: the admin session cookie is "__Host-sys_admin" in production (and the old name still works).
const PASSWORD = 'correct-horse-battery-91'; process.env.ADMIN_PASSWORD = PASSWORD; delete process.env.ADMIN_TOTP_SECRET; delete process.env.ADMIN_ALLOWED_IPS;
const H = require('./server-setup.cjs'); const { ok } = H; const A = H.req('server/auth'); const route = H.req('app/api/admin/route');
const login = (ip) => route.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': ip }, body: JSON.stringify({ action: 'login', password: PASSWORD }) }));
(async () => {
  // development / tests: plain name (http cannot carry Secure cookies)
  global.__cookies = new Map(); global.__cookieOpts = {};
  ok('dev name is sys_admin', A.sessionCookieName() === 'sys_admin');
  await login('10.5.0.1'); ok('dev login sets sys_admin', global.__cookies.has('sys_admin') && (await A.isAdmin()) === true);
  const devValue = global.__cookies.get('sys_admin');
  // production
  const prev = process.env.NODE_ENV; process.env.NODE_ENV = 'production';
  try {
    ok('prod name is __Host-sys_admin', A.sessionCookieName() === '__Host-sys_admin');
    global.__cookies = new Map(); global.__cookieOpts = {};
    await login('10.5.0.2');
    const o = global.__cookieOpts['__Host-sys_admin'] || {};
    ok('prod login sets the __Host- cookie', global.__cookies.has('__Host-sys_admin') && (await A.isAdmin()) === true);
    ok('it is Secure, HttpOnly, SameSite=Strict, Path=/ and has no Domain (all required for the __Host- prefix)', o.secure === true && o.httpOnly === true && o.sameSite === 'strict' && o.path === '/' && o.domain === undefined);
    ok('the legacy cookie is retired on sign-in', !global.__cookies.has('sys_admin'));
    const hostValue = global.__cookies.get('__Host-sys_admin');
    // route-style reading
    const req = (cookie) => new Request('http://x/api/admin/me', { headers: { cookie, 'x-forwarded-for': '10.5.0.3' } });
    ok('adminSession reads the __Host- cookie', !!(await A.adminSession(req('__Host-sys_admin=' + hostValue))));
    ok('adminSession still accepts a valid OLD cookie (nobody is signed out by the upgrade)', !!(await A.adminSession(req('sys_admin=' + devValue))));
    ok('a tampered __Host- cookie is refused', !(await A.adminSession(req('__Host-sys_admin=' + hostValue.slice(0, -2) + 'xx'))));
    ok('a junk cookie next to a good one does not lock the owner out', !!(await A.adminSession(req('sys_admin=junk; __Host-sys_admin=' + hostValue))));
    ok('no cookie, no session', !(await A.adminSession(req('other=1'))));
    // sign out: the __Host- cookie is expired with a Secure Set-Cookie (a bare delete would be ignored by browsers)
    await A.destroySession();
    const c = global.__cookieOpts['__Host-sys_admin'] || {};
    ok('sign-out expires the __Host- cookie with Secure + Path=/ + Max-Age=0', c.maxAge === 0 && c.secure === true && c.path === '/' && (await A.isAdmin()) === false);
    // sign out everywhere kills both names
    global.__cookies = new Map([['sys_admin', devValue]]); ok('(old cookie works before the epoch moves)', (await A.isAdmin()) === true);
    await A.logoutEverywhere(); ok('log out all devices also kills an old-name cookie', (await A.isAdmin()) === false && !(await A.adminSession(req('sys_admin=' + devValue))));
  } finally { process.env.NODE_ENV = prev; }
  H.done && H.done();
})();
