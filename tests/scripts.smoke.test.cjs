// The live-site smoke script (scripts/smoke.mjs), checked against a fake site: a healthy one must pass everything,
// and a deliberately broken one must fail the right checks. Run: node tests/scripts.smoke.test.cjs
const http = require('http'); const path = require('path'); const { pathToFileURL } = require('url');
let fails = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fails++; };
const SEC = { 'x-content-type-options': 'nosniff', 'x-frame-options': 'DENY', 'referrer-policy': 'strict-origin-when-cross-origin', 'permissions-policy': 'camera=(), payment=()', 'content-security-policy': "base-uri 'self'; frame-ancestors 'none'" };
const html = (t) => `<!doctype html><html><head><title>${t}</title></head><body><h1>${t}</h1></body></html>`;
const PAGES = ['/', '/services', '/portfolio', '/art', '/art/studio', '/builder', '/software', '/games', '/contact', '/track', '/guides', '/search', '/privacy', '/terms', '/remote', '/files'];
function site(broken) {
  return http.createServer((q, r) => {
    const u = q.url.split('?')[0]; let body = '';
    q.on('data', (c) => { body += c; if (body.length > 200000 && !broken.noLimit) { r.writeHead(413); r.end('{"error":"too big"}'); q.destroy(); } });
    q.on('end', () => {
      if (r.writableEnded) return;
      const send = (code, type, text, extra = {}) => { r.writeHead(code, { 'content-type': type, ...(broken.noHeaders ? {} : SEC), ...extra }); r.end(text); };
      const json = (code, o, extra = {}) => send(code, 'application/json', JSON.stringify(o), { 'cache-control': broken.cacheApi ? 'public, max-age=600' : 'no-store', 'content-security-policy': "default-src 'none'; frame-ancestors 'none'", ...extra });
      if (PAGES.includes(u)) { if (broken.page === u) return send(500, 'text/html', 'Internal Server Error'); return send(200, 'text/html; charset=utf-8', html('Page ' + u)); }
      if (u === '/__smoke_no_such_page__') return send(broken.soft404 ? 200 : 404, 'text/html', html('Not found'));
      if (u === '/robots.txt') return send(200, 'text/plain', 'User-agent: *\nAllow: /\nDisallow: /api/\nDisallow: /admin\nSitemap: https://x.test/sitemap.xml');
      if (u === '/sitemap.xml') return send(200, 'application/xml', '<urlset>' + PAGES.map((p) => `<loc>https://x.test${p}</loc>`).join('') + (broken.sitemapAdmin ? '<loc>https://x.test/admin</loc>' : '') + '</urlset>');
      if (u === '/manifest.webmanifest') return send(200, 'application/manifest+json', JSON.stringify({ name: 'X', start_url: '/', icons: [{ src: '/i.png' }] }));
      if (u === '/.well-known/security.txt') return send(200, 'text/plain', `Contact: mailto:a@b.test\nExpires: ${broken.expired ? '2020-01-01T00:00:00Z' : '2099-01-01T00:00:00Z'}\n`);
      if (u === '/guides/feed.xml') return send(200, 'application/rss+xml', '<rss version="2.0"></rss>');
      if (u === '/api/health') return json(200, { ok: true });
      if (u === '/api/version') return json(200, { v: '1', b: 'abc' });
      if (u === '/admin') return send(200, 'text/html', html('Sign in') + (broken.leak ? 'ADMIN_PASSWORD=hunter2' : ''));
      if (u.startsWith('/api/admin/')) { if (broken.openAdmin) return json(200, { orders: [{ id: 1 }] }); return json(401, { error: 'Sign in.' }); }
      if (u === '/api/cron/automation') return json(broken.openCron ? 200 : 401, { ok: !!broken.openCron });
      if (q.method === 'POST' && (u === '/api/contact' || u === '/api/pay')) { if (broken.crash) return json(500, { error: 'boom' }); return json(400, { error: 'Missing fields.' }); }
      if (u === '/api/track') return json(404, { error: 'No such ticket.' });
      send(404, 'text/html', html('Not found'));
    });
  }).listen(0);
}
(async () => {
  const { runSmoke } = await import(pathToFileURL(path.join(__dirname, '..', 'scripts', 'smoke.mjs')).href);
  const run = async (broken) => { const s = site(broken); await new Promise((r) => s.once('listening', r)); const out = await runSmoke(`http://127.0.0.1:${s.address().port}`, { timeout: 4000 }); s.close(); return out; };
  const names = (o, st) => o.results.filter((r) => r.status === st).map((r) => r.name);
  const good = await run({});
  ok('a healthy site passes every check', good.fail === 0, names(good, 'fail').join(' | '));
  ok('it runs a real list of checks (50+)', good.results.length >= 50, String(good.results.length));
  ok('the only warning on plain http is the HSTS skip', names(good, 'warn').every((n) => /strict-transport/.test(n)), names(good, 'warn').join(' | '));
  const bad = async (broken, rx, label) => { const o = await run(broken); ok(label, names(o, 'fail').some((n) => rx.test(n)) && o.fail >= 1, names(o, 'fail').join(' | ') || 'nothing failed'); return o; };
  await bad({ page: '/services' }, /page \/services/, 'a page that returns 500 is caught');
  await bad({ soft404: true }, /404/, 'a "soft 404" (missing page answers 200) is caught');
  await bad({ noHeaders: true }, /header x-content-type-options|header x-frame/, 'missing security headers are caught');
  await bad({ openAdmin: true }, /\/api\/admin\/\w+ (refuses|leaks)/, 'an admin API that answers a stranger is caught');
  await bad({ openCron: true }, /daily job/, 'an open cron endpoint is caught');
  await bad({ crash: true }, /broken JSON|empty contact|payment/, 'a form that crashes (5xx) on bad input is caught');
  await bad({ leak: true }, /\/admin shows/, 'a secret name on the admin page is caught');
  await bad({ expired: true }, /security.txt has not expired/, 'an expired security.txt is caught');
  await bad({ sitemapAdmin: true }, /sitemap has no admin/, 'an admin address in the sitemap is caught');
  const c = await run({ cacheApi: true }); ok('a cached API answer is caught', names(c, 'fail').includes('API answers are never cached'));
  const l = await run({ noLimit: true }); ok('a huge request being accepted does not crash the script', Array.isArray(l.results));
  // a dead address fails fast and says why
  const dead = await runSmoke('http://127.0.0.1:1', { timeout: 1500 });
  ok('an address with nothing listening fails once, clearly', dead.fail === 1 && dead.results.length === 1 && dead.results[0].name === 'site answers');
  // the command line
  const { execFile } = require('child_process'); // async: the fake site lives in this process, so it must stay free to answer
  const sp = (a) => new Promise((res) => execFile(process.execPath, [path.join(__dirname, '..', 'scripts', 'smoke.mjs'), ...a], { encoding: 'utf8', timeout: 30000 }, (err, stdout, stderr) => res({ status: err ? (typeof err.code === 'number' ? err.code : 1) : 0, stdout, stderr })));
  { const r = await sp([]); ok('no address: usage message and exit code 2', r.status === 2 && /Usage/.test(r.stderr)); }
  const s2 = site({}); await new Promise((r) => s2.once('listening', r)); const u = `http://127.0.0.1:${s2.address().port}`;
  const cli = await sp([u]); ok('command line: healthy site exits 0 and says All good', cli.status === 0 && /All good|warnings/.test(cli.stdout), cli.stdout.slice(-200));
  const cj = await sp([u, '--json']); let parsed = null; try { parsed = JSON.parse(cj.stdout); } catch { /* below */ }
  ok('command line: --json is valid JSON with counts', !!parsed && typeof parsed.pass === 'number' && Array.isArray(parsed.results));
  s2.close(); const s3 = site({ openCron: true }); await new Promise((r) => s3.once('listening', r));
  const cb = await sp([`http://127.0.0.1:${s3.address().port}`]); ok('command line: a failing site exits 1 and prints the FAIL', cb.status === 1 && /FAIL the daily job/.test(cb.stdout)); s3.close();
  process.exit(fails ? 1 : 0);
})();
