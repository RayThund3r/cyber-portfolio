// tests/security.netguard.test.cjs: the AI-provider address guard (SSRF). Text checks, IP classification, DNS check.
const H = require('./server-setup.cjs');
const G = H.req('server/netGuard'); const P = H.req('server/llmProviders');
let pass = 0, fail = 0; const ok = (n, c) => { if (c) pass++; else { fail++; console.log('FAIL', n); } };
(async () => {
  const priv = ['127.0.0.1', '10.1.2.3', '172.16.0.1', '172.31.255.255', '192.168.1.1', '169.254.169.254', '0.0.0.0', '0.1.2.3', '100.64.0.1', '100.127.1.1', '224.0.0.1', '255.255.255.255', '::', '::1', 'fe80::1', 'fc00::1', 'fd12::1', 'ff02::1', '::ffff:127.0.0.1', '::ffff:7f00:1', '::ffff:10.0.0.1', '[::1]', '2001:db8::1', '999.1.1.1', 'not-an-ip', ''];
  for (const ip of priv) ok('private: ' + ip, G.isPrivateIp(ip));
  const pub = ['8.8.8.8', '1.1.1.1', '172.32.0.1', '172.15.0.1', '100.63.0.1', '100.128.0.1', '93.184.216.34', '::ffff:8.8.8.8', '2606:4700:4700::1111'];
  for (const ip of pub) ok('public: ' + ip, !G.isPrivateIp(ip));
  const badHosts = ['localhost', 'LOCALHOST.', 'x.localhost', 'printer.local', 'db.internal', 'nas.lan', 'router.home.arpa', 'x.corp', 'x.localdomain', 'intranet', 'db', '127.0.0.1', '2130706433', '0x7f000001', '017700000001', '[::1]', '::ffff:7f00:1', '', 'a'.repeat(260) + '.com'];
  for (const h of badHosts) ok('host refused: ' + h.slice(0, 30), G.hostLooksPrivate(h));
  for (const h of ['api.openai.com', 'generativelanguage.googleapis.com', 'api.groq.com', 'my-ai.example.co.uk']) ok('host fine: ' + h, !G.hostLooksPrivate(h));
  // cleanBaseUrl uses the same rules
  const refused = ['http://api.x.com/v1', 'https://localhost/v1', 'https://127.0.0.1/v1', 'https://[::ffff:7f00:1]/v1', 'https://[::]/v1', 'https://0.0.0.0/v1', 'https://100.64.0.1/v1', 'https://x.localhost/v1', 'https://nas.lan/v1', 'https://intranet/v1', 'https://2130706433/v1', 'https://user:pw@api.x.com/v1', 'ftp://api.x.com', 'javascript:alert(1)', ''];
  for (const u of refused) ok('base url refused: ' + u, P.cleanBaseUrl(u) === null);
  ok('base url ok', P.cleanBaseUrl('https://api.groq.com/openai/v1/') === 'https://api.groq.com/openai/v1');
  // DNS: private-looking names never reach the network; a missing name is a clean 400
  let e = null; try { await G.assertPublicHost('localhost'); } catch (x) { e = x; } ok('assertPublicHost localhost -> 400', e && e.status === 400);
  e = null; try { await G.assertPublicUrl('http://api.example.com'); } catch (x) { e = x; } ok('assertPublicUrl needs https', e && e.status === 400);
  e = null; try { await G.assertPublicUrl('https://a:b@api.example.com'); } catch (x) { e = x; } ok('assertPublicUrl refuses credentials', e && e.status === 400);
  e = null; try { await G.assertPublicHost('nope.invalid'); } catch (x) { e = x; } ok('unknown/invalid host -> 400', e && e.status === 400);
  // a public-looking name that resolves to a private address is refused, and a good one passes (DNS stubbed)
  G.setResolver(async (h) => (h === 'rebind.example.com' ? [{ address: '8.8.8.8' }, { address: '169.254.169.254' }] : h === 'good.example.com' ? [{ address: '93.184.216.34' }] : []));
  e = null; try { await G.assertPublicHost('rebind.example.com'); } catch (x) { e = x; } ok('one private answer among public ones -> refused', e && e.status === 400);
  e = null; try { await G.assertPublicHost('good.example.com'); } catch (x) { e = x; } ok('public answer passes', !e);
  e = null; try { await G.assertPublicHost('empty.example.com'); } catch (x) { e = x; } ok('no answers -> refused', e && e.status === 400);
  ok('endpointIsPublic false for rebinding name', (P.resetDnsVerdicts(), (await P.endpointIsPublic('https://rebind.example.com/v1'))) === false);
  ok('endpointIsPublic true for good name', (await P.endpointIsPublic('https://good.example.com/v1')) === true);
  G.setResolver();
  console.log(fail ? `FAILED ${fail} (${pass} ok)` : `all ${pass} passed`); process.exit(fail ? 1 : 0);
})();
