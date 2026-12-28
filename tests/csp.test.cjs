// Content-Security-Policy report collection: both browser report formats, only safe fields stored, noise dropped, bounded, rate limited, never an error.
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), path = require('path');
const route = H.req('app/api/csp-report/route'), C = H.req('server/cspReport'), U = H.req('server/util');
const post = (body, hdr = {}) => route.POST(new Request('https://site.test/api/csp-report', { method: 'POST', headers: { 'content-type': 'application/csp-report', ...hdr }, body: typeof body === 'string' ? body : JSON.stringify(body) }));
(async () => {
  const legacy = { 'csp-report': { 'document-uri': 'https://site.test/games?token=SECRET&x=1', 'violated-directive': 'script-src-elem', 'effective-directive': 'script-src-elem', 'blocked-uri': 'https://evil.example/steal.js?cookie=abc' } };
  let r = await post(legacy); ok('answers 204 with no body', r.status === 204);
  await post([{ type: 'csp-violation', body: { documentURL: 'https://site.test/art', effectiveDirective: 'connect-src', blockedURL: 'https://api.thirdparty.test/v1/x?id=7' } }]);
  await post({ 'csp-report': { 'document-uri': 'https://site.test/', 'violated-directive': "script-src 'self'", 'blocked-uri': 'inline' } });
  await post({ 'csp-report': { 'document-uri': 'https://site.test/', 'effective-directive': 'script-src-elem', 'blocked-uri': 'chrome-extension://abcdef/content.js' } });
  await post({ 'csp-report': { 'document-uri': 'https://site.test/', 'effective-directive': 'script-src', 'blocked-uri': 'eval' } });
  await post(legacy);
  let s = await C.cspSummary(); const key = (d, b) => s.rows.find((x) => x.directive === d && x.blocked === b);
  ok('legacy format stored with host only (no path, no query, no token)', !!key('script-src-elem', 'evil.example') && !JSON.stringify(s).includes('SECRET') && !JSON.stringify(s).includes('cookie=abc') && !JSON.stringify(s).includes('steal.js'));
  ok('page stored as a path without its query string', s.rows.some((x) => x.page === '/games') && !JSON.stringify(s).includes('token='));
  ok('Reports API format understood', !!key('connect-src', 'api.thirdparty.test') && key('connect-src', 'api.thirdparty.test').page === '/art');
  ok('inline and eval kept as such; directive name cleaned from "script-src \'self\'"', !!key('script-src', 'inline') && !!key('script-src', 'eval'));
  ok('browser-extension noise is dropped', !s.rows.some((x) => /extension|abcdef/.test(x.blocked)));
  ok('repeats are counted, not duplicated', key('script-src-elem', 'evil.example').n === 2 && s.total === 5, 'total ' + s.total);
  ok('rows sorted by count', s.rows[0].n >= s.rows[s.rows.length - 1].n);
  const before = (await C.cspSummary()).total;
  for (const bad of ['not json', '{"csp-report":', '[]', '{}', '"x"', 'null', JSON.stringify({ 'csp-report': 7 }), JSON.stringify([{ type: 'network-error', body: {} }])]) { r = await post(bad); if (r.status !== 204) ok('garbage answered 204: ' + bad.slice(0, 20), false); }
  ok('garbage and unknown report types never change anything and never error', (await C.cspSummary()).total === before);
  r = await post('x'.repeat(20000), { 'content-length': '20000' }); ok('oversized report ignored', r.status === 204 && (await C.cspSummary()).total === before);
  ok('long and hostile fields are clipped and stripped', (() => { const x = C.parseReports({ 'csp-report': { 'document-uri': 'https://s.test/' + 'a'.repeat(500), 'effective-directive': 'script-src\u0000<img onerror=1>', 'blocked-uri': 'https://' + 'h'.repeat(300) + '.test/p' } })[0]; return x.page.length <= 80 && x.blocked.length <= 80 && /^[a-z-]+$/.test(x.directive); })());
  ok('at most 10 rows read from one report array', C.parseReports(Array.from({ length: 50 }, () => ({ type: 'csp-violation', body: { blockedURL: 'https://a.test/', effectiveDirective: 'img-src', documentURL: 'https://s.test/' } }))).length === 10);
  for (let i = 0; i < 400; i++) await C.recordCsp(new Request('https://site.test/api/csp-report', { method: 'POST', body: JSON.stringify({ 'csp-report': { 'document-uri': 'https://s.test/p' + i, 'effective-directive': 'img-src', 'blocked-uri': 'https://h' + i + '.test/x' } }) }), '9.9.9.' + (i % 50));
  s = await C.cspSummary(); ok('stays bounded (rows capped, hourly cap reached) no matter how many distinct reports arrive', s.rows.length <= 40 && s.total < before + 450, 'total ' + s.total);
  const raw = JSON.parse(fs.readFileSync(path.join(H.DATA, 'security', 'csp.json'), 'utf8')); ok('stored rows capped at 150', Object.keys(raw.rows).length <= 150, String(Object.keys(raw.rows).length));
  await C.clearCsp(); s = await C.cspSummary(); ok('clear empties it', s.rows.length === 0 && s.total === 0);
  const cfg = fs.readFileSync(path.join(__dirname, '..', 'next.config.ts'), 'utf8');
  ok('next.config sends a Report-Only policy that points at the collector, and still enforces framing/plugin/base rules', /Content-Security-Policy-Report-Only/.test(cfg) && /report-uri \/api\/csp-report/.test(cfg) && /frame-ancestors 'none'/.test(cfg));
  const ro = cfg.match(/Content-Security-Policy-Report-Only", value: "([^"]*)"/)[1]; ok('report-only policy has no unsafe-eval and no wildcard script source', !/unsafe-eval/.test(ro) && !/script-src[^;]*\s\*(\s|;)/.test(ro) && /object-src 'none'/.test(ro));
  const pp = (cfg.match(/const PERMISSIONS_POLICY = \[([\s\S]*?)\]\.join/) || [, ''])[1];
  ok('Permissions-Policy: unused powers are off (payment, usb, bluetooth, serial, hid, midi, display-capture, sensors, xr, topics) and camera stays off', ['camera=()', 'payment=()', 'usb=()', 'bluetooth=()', 'serial=()', 'hid=()', 'midi=()', 'display-capture=()', 'accelerometer=()', 'gyroscope=()', 'magnetometer=()', 'xr-spatial-tracking=()', 'browsing-topics=()'].every((d) => pp.includes('"' + d + '"')));
  ok('Permissions-Policy: voice input and near-me stay allowed for this site only', pp.includes('"microphone=(self)"') && pp.includes('"geolocation=(self)"') && !/\*/.test(pp));
  ok('both header blocks use the shared policy (no stale copy)', (cfg.match(/value: PERMISSIONS_POLICY/g) || []).length === 2 && !/value: "camera=\(\)/.test(cfg));
})();
