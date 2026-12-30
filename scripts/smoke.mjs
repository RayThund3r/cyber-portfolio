#!/usr/bin/env node
// scripts/smoke.mjs: a quick health check you run against the LIVE site after each deploy.
//
//   node scripts/smoke.mjs https://your-site.example           (or set SMOKE_URL)
//   node scripts/smoke.mjs https://your-site.example --json    (machine-readable result)
//   node scripts/smoke.mjs http://localhost:3000 --timeout 20000
//
// It only READS pages and sends a few deliberately invalid requests (an empty contact form, a fake admin cookie), so it never creates
// orders, messages or sign-ins. It needs Node 18+ and nothing else. Exit code 0 = all good, 1 = something failed, 2 = bad usage.
// What it checks: the public pages answer and look like pages, the 404 page is a real page, the site files (robots, sitemap, manifest,
// security.txt, feed) exist, the security headers are on, the API answers as JSON and is never cached, the admin side refuses strangers,
// the cron endpoint refuses strangers, and bad form input is turned away with a 4xx and not a crash.

const PAGES = ['/', '/services', '/portfolio', '/art', '/art/studio', '/builder', '/software', '/games', '/contact', '/track', '/guides', '/search', '/privacy', '/terms', '/remote', '/files'];
const BAD_BODY = /Application error|Internal Server Error|This page could not be found\.\s*<\/h2>.*digest|__next_error__/is;

/**
 * Runs every check against `base`. Returns { results: [{ name, status: 'pass'|'fail'|'warn', detail }], pass, fail, warn }.
 * `fetchImpl` is injectable so the checks themselves can be tested without a network.
 */
export async function runSmoke(base, { timeout = 15000, fetchImpl = fetch, log = () => {} } = {}) {
  const root = String(base).replace(/\/+$/, '');
  const https = /^https:/i.test(root);
  const results = [];
  const rec = (name, status, detail = '') => { const r = { name, status, detail }; results.push(r); log(r); return r; };
  const check = (name, cond, detail = '', soft = false) => rec(name, cond ? 'pass' : soft ? 'warn' : 'fail', cond ? '' : detail);

  const get = async (path, init = {}) => {
    const ctl = new AbortController(); const timer = setTimeout(() => ctl.abort(), timeout); const t0 = Date.now();
    try {
      const res = await fetchImpl(root + path, { redirect: 'manual', ...init, signal: ctl.signal, headers: { 'user-agent': 'smoke-check/1', ...(init.headers || {}) } });
      const text = init.method === 'HEAD' ? '' : await res.text().catch(() => '');
      return { res, text, ms: Date.now() - t0, status: res.status, h: (k) => res.headers.get(k) || '' };
    } catch (e) {
      return { res: null, text: '', ms: Date.now() - t0, status: 0, h: () => '', error: e && e.name === 'AbortError' ? `no answer in ${timeout / 1000}s` : String((e && e.message) || e) };
    } finally { clearTimeout(timer); }
  };

  // ---- is it even there
  const home = await get('/');
  if (home.status === 0) { rec('site answers', 'fail', home.error); return finish(results); }
  rec('site answers', 'pass');

  // ---- pages
  for (const path of PAGES) {
    const r = path === '/' ? home : await get(path);
    const okType = /text\/html/i.test(r.h('content-type'));
    check(`page ${path}`, r.status === 200 && okType && /<title>[^<]+<\/title>/i.test(r.text) && !BAD_BODY.test(r.text), `status ${r.status}${r.error ? ' ' + r.error : ''}${r.status === 200 && !okType ? ', not HTML' : ''}`);
    if (r.status === 200 && r.ms > 8000) rec(`page ${path} speed`, 'warn', `took ${(r.ms / 1000).toFixed(1)}s`);
  }
  const nf = await get('/__smoke_no_such_page__');
  check('unknown page gives a real 404 page', nf.status === 404 && /text\/html/i.test(nf.h('content-type')) && /<title>/i.test(nf.text), `status ${nf.status}`);

  // ---- site files
  const rb = await get('/robots.txt');
  check('robots.txt lists the sitemap and hides admin and api', rb.status === 200 && /sitemap:/i.test(rb.text) && /disallow:\s*\/admin/i.test(rb.text) && /disallow:\s*\/api\//i.test(rb.text), `status ${rb.status}`);
  const sm = await get('/sitemap.xml');
  check('sitemap.xml is valid XML with pages', sm.status === 200 && /<urlset/i.test(sm.text) && (sm.text.match(/<loc>/g) || []).length >= 5, `status ${sm.status}`);
  check('sitemap has no admin or api addresses', !/<loc>[^<]*\/(?:admin|api)(?:\/|<)/i.test(sm.text), 'an admin or api address is listed');
  const mf = await get('/manifest.webmanifest');
  let man = null; try { man = JSON.parse(mf.text); } catch { /* reported below */ }
  check('manifest.webmanifest is valid and installable', mf.status === 200 && !!man && !!man.name && Array.isArray(man.icons) && man.icons.length > 0 && !!man.start_url, `status ${mf.status}`);
  const st = await get('/.well-known/security.txt');
  check('security.txt has a contact', st.status === 200 && /^contact:\s*\S+/im.test(st.text) && /^expires:/im.test(st.text), `status ${st.status}`);
  if (/^expires:\s*(.+)$/im.test(st.text)) { const d = new Date(RegExp.$1.trim()); check('security.txt has not expired', !Number.isNaN(+d) && +d > Date.now(), 'the Expires date has passed'); }
  const fd = await get('/guides/feed.xml');
  check('guides feed is valid', fd.status === 200 && /<(?:rss|feed)\b/i.test(fd.text), `status ${fd.status}`);

  // ---- security headers on a page
  const hs = (name, test, soft) => check(`header ${name}`, test(home.h(name)), `got "${home.h(name).slice(0, 60)}"`, soft);
  hs('x-content-type-options', (v) => v.toLowerCase() === 'nosniff');
  hs('x-frame-options', (v) => /^(deny|sameorigin)$/i.test(v));
  hs('referrer-policy', (v) => v.length > 0);
  hs('permissions-policy', (v) => /camera=\(\)/.test(v));
  hs('content-security-policy', (v) => /frame-ancestors\s+'none'/.test(v));
  if (https) hs('strict-transport-security', (v) => /max-age=\d{6,}/.test(v)); else rec('header strict-transport-security', 'warn', 'skipped: this address is not https');
  check('the server does not announce its software version', !/\d+\.\d+/.test(home.h('x-powered-by')) && !/\d+\.\d+/.test(home.h('server')), `x-powered-by="${home.h('x-powered-by')}" server="${home.h('server')}"`, true);

  // ---- API behaves like an API
  const hl = await get('/api/health'); let hj = null; try { hj = JSON.parse(hl.text); } catch { /* below */ }
  check('/api/health says ok', hl.status === 200 && !!hj && hj.ok === true, `status ${hl.status}`);
  check('API answers are never cached', /no-store/i.test(hl.h('cache-control')), `cache-control "${hl.h('cache-control')}"`);
  check('API answers cannot run as pages (CSP default-src none)', /default-src\s+'none'/.test(hl.h('content-security-policy')), `got "${hl.h('content-security-policy').slice(0, 60)}"`, true);
  const vr = await get('/api/version'); let vj = null; try { vj = JSON.parse(vr.text); } catch { /* below */ }
  check('/api/version gives a build stamp', vr.status === 200 && !!vj && typeof vj.b === 'string', `status ${vr.status}`);

  // ---- the admin side refuses strangers
  const adminPage = await get('/admin');
  check('/admin shows a sign-in (and no secrets)', [200, 401, 403].includes(adminPage.status) && !/ADMIN_PASSWORD|ADMIN_SESSION_SECRET|CRON_SECRET|UPSTASH|sk-[A-Za-z0-9]{16,}/.test(adminPage.text), `status ${adminPage.status}`);
  for (const p of ['/api/admin/me', '/api/admin/stats', '/api/admin/backup', '/api/admin/config', '/api/admin/repairs']) {
    const r = await get(p);
    check(`${p} refuses a stranger`, r.status === 401 || r.status === 403, `status ${r.status}`);
    check(`${p} leaks nothing to a stranger`, !/"(?:orders|messages|tickets|customers|phone|email)"\s*:\s*\[/.test(r.text), 'looks like data came back');
  }
  const fake = await get('/api/admin/me', { headers: { cookie: '__Host-sys_admin=notarealsession.signature; sys_admin=notarealsession.signature' } });
  check('a made-up admin cookie is refused', fake.status === 401 || fake.status === 403, `status ${fake.status}`);
  check('a made-up admin cookie is not given a new session', !/set-cookie:.*sys_admin=[^;]{20,}/i.test(String(fake.res?.headers?.get('set-cookie') || '')), 'a session cookie was handed out');
  const cr = await get('/api/cron/automation');
  check('the daily job refuses a stranger', cr.status === 401, `status ${cr.status}`);

  // ---- bad input is turned away cleanly
  const post = (p, body, extra = {}) => get(p, { method: 'POST', headers: { 'content-type': 'application/json', ...extra }, body });
  const e1 = await post('/api/contact', '{}');
  check('empty contact form is rejected with a 4xx', e1.status >= 400 && e1.status < 500, `status ${e1.status}`);
  const e2 = await post('/api/contact', '{not json');
  check('broken JSON is rejected with a 4xx, not a crash', e2.status >= 400 && e2.status < 500, `status ${e2.status}`);
  const e3 = await post('/api/contact', JSON.stringify({ name: 'x'.repeat(300000) }));
  check('a huge request is turned away', e3.status === 413 || (e3.status >= 400 && e3.status < 500), `status ${e3.status}`);
  const e4 = await post('/api/pay', '{}');
  check('an empty payment request is rejected with a 4xx', e4.status >= 400 && e4.status < 500, `status ${e4.status}`);
  const e5 = await get('/api/track?code=' + encodeURIComponent('<script>alert(1)</script>'));
  check('a hostile tracking code gets a clean answer (not 5xx, not echoed as HTML)', e5.status < 500 && !/<script>alert\(1\)<\/script>/.test(e5.text), `status ${e5.status}`);

  return finish(results);
}

function finish(results) {
  const count = (s) => results.filter((r) => r.status === s).length;
  return { results, pass: count('pass'), fail: count('fail'), warn: count('warn') };
}

// ---- command line ----
const isMain = typeof process !== 'undefined' && process.argv[1] && import.meta.url === new URL(`file://${process.argv[1].replace(/\\/g, '/')}`).href;
if (isMain) {
  const args = process.argv.slice(2);
  const flag = (n) => args.includes(n);
  const val = (n) => { const i = args.indexOf(n); return i >= 0 ? args[i + 1] : undefined; };
  const url = args.find((a) => /^https?:\/\//i.test(a)) || process.env.SMOKE_URL;
  if (!url || flag('--help') || flag('-h')) {
    console.error('Usage: node scripts/smoke.mjs <https://your-site> [--json] [--timeout ms]\n       (or set SMOKE_URL)');
    process.exit(url ? 0 : 2);
  }
  const json = flag('--json'); const timeout = Number(val('--timeout')) || 15000;
  const mark = { pass: 'PASS', fail: 'FAIL', warn: 'WARN' };
  const out = await runSmoke(url, { timeout, log: json ? () => {} : (r) => { if (r.status !== 'pass') console.log(`${mark[r.status]} ${r.name}${r.detail ? ': ' + r.detail : ''}`); } });
  if (json) console.log(JSON.stringify(out, null, 2));
  else {
    console.log(`\n${url}\n${out.pass} passed, ${out.fail} failed, ${out.warn} warnings (${out.results.length} checks)`);
    console.log(out.fail ? 'NOT OK. Fix the FAIL lines above, then run this again.' : out.warn ? 'OK, with warnings worth a look.' : 'All good.');
  }
  process.exit(out.fail ? 1 : 0);
}
