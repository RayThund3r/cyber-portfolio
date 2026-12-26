// Web Push to the owner's admin app: RFC 8291 encryption, VAPID, the SSRF guard on endpoints, devices, prefs, delivery and pruning.
// Run: node tests/build-server.mjs && node tests/push.test.cjs
const H = require('./server-setup.cjs'); const { ok } = H; const crypto = require('crypto');
const W = H.req('server/webpush');
const b64u = (b) => Buffer.from(b).toString('base64url'), unb = (s) => Buffer.from(s, 'base64url');
// the receiver side, written separately from the sender (RFC 8291 section 3.4 / RFC 8188)
function decrypt(body, uaEcdh, authSecret) {
  const salt = body.subarray(0, 16), rs = body.readUInt32BE(16), idlen = body[20], asPub = body.subarray(21, 21 + idlen), rec = body.subarray(21 + idlen);
  const shared = uaEcdh.computeSecret(asPub), uaPub = uaEcdh.getPublicKey();
  const hk = (s, ikm, info, n) => Buffer.from(crypto.hkdfSync('sha256', ikm, s, info, n));
  const prk = hk(authSecret, shared, Buffer.concat([Buffer.from('WebPush: info\0'), uaPub, asPub]), 32);
  const d = crypto.createDecipheriv('aes-128-gcm', hk(salt, prk, Buffer.from('Content-Encoding: aes128gcm\0'), 16), hk(salt, prk, Buffer.from('Content-Encoding: nonce\0'), 12));
  d.setAuthTag(rec.subarray(rec.length - 16)); const pt = Buffer.concat([d.update(rec.subarray(0, rec.length - 16)), d.final()]);
  let i = pt.length - 1; while (i >= 0 && pt[i] === 0) i--; return { text: pt.subarray(0, i).toString(), delim: pt[i], rs };
}
const device = () => { const e = crypto.createECDH('prime256v1'); e.generateKeys(); const auth = crypto.randomBytes(16); return { e, auth, sub: { p256dh: b64u(e.getPublicKey()), auth: b64u(auth) } }; };
(async () => {
  // ── encryption ──
  const asKey = crypto.createECDH('prime256v1'); asKey.setPrivateKey(unb('yfWPiYE-n46HLnH0KqZOF1fJJU3MYrct3AELtAQ-oRw'));
  const vec = W.encryptPayload({ p256dh: 'BCVxsr7N_eNgVRqvHtD0zTZsEc6-VV-JvLexhqUzORcxaOzi6-AYWXvTBHm4bjyPjs7Vd8pZGH6SRpkNtoIAiw4', auth: 'BTBZMqHH6r4Tts7J_aSIgg' }, Buffer.from('When I grow up, I want to be a watermelon'), { salt: unb('DGv6ra1nlYgDCS1FRnbzlw'), ephemeral: asKey });
  ok('RFC 8291 appendix A vector: same salt, record size, key id and ciphertext as the published example', vec.toString('base64url') === 'DGv6ra1nlYgDCS1FRnbzlwAAEABBBP4z9KsN6nGRTbVYI_c7VJSPQTBtkgcy27mlmlMoZIIgDll6e3vCYLocInmYWAmS6TlzAC8wEqKK6PBru3jl7A_yl95bQpu6cVPTpK4Mqgkf1CXztLVBSt2Ks3oZwbuwXPXLWyouBWLVWGNWQexSgSxsj_Qulcy4a-fN');
  const d1 = device(); const rt = decrypt(W.encryptPayload(d1.sub, Buffer.from('héllo — 新しい')), d1.e, d1.auth);
  ok('round trip with an independent receiver (UTF-8 survives, delimiter 0x02, record size 4096)', rt.text === 'héllo — 新しい' && rt.delim === 2 && rt.rs === 4096);
  let thrown = 0; for (const bad of [{ p256dh: 'AAAA', auth: d1.sub.auth }, { p256dh: d1.sub.p256dh, auth: 'AAAA' }]) { try { W.encryptPayload(bad, Buffer.from('x')); } catch { thrown++; } }
  try { W.encryptPayload(d1.sub, Buffer.alloc(4000)); } catch { thrown++; }
  ok('bad keys and oversized payloads are refused', thrown === 3);
  const a = W.encryptPayload(d1.sub, Buffer.from('same')), b = W.encryptPayload(d1.sub, Buffer.from('same')); ok('every message uses a fresh salt and key (two sends never match)', !a.equals(b));
  // ── VAPID ──
  const v = await W.vapid(); ok('VAPID keys are created once and reused (65-byte public key, 32-byte private key)', unb(v.publicKey).length === 65 && unb(v.publicKey)[0] === 4 && unb(v.privateKey).length === 32 && (await W.vapid()).publicKey === v.publicKey);
  const envPair = (() => { const k = crypto.createECDH('prime256v1'); k.generateKeys(); return { pub: b64u(k.getPublicKey()), priv: b64u(k.getPrivateKey()) }; })();
  ok('pairMatches: a real pair matches; a mixed-up pair and junk do not', W.pairMatches(envPair.pub, envPair.priv) && !W.pairMatches(v.publicKey, envPair.priv) && !W.pairMatches('x', 'y') && W.pairMatches(v.publicKey, v.privateKey));
  const jwt = W.vapidJwt('https://fcm.googleapis.com', 'mailto:a@b.co', v); const [h, c, s] = jwt.split('.');
  const pub = crypto.createPublicKey({ format: 'jwk', key: { kty: 'EC', crv: 'P-256', x: b64u(unb(v.publicKey).subarray(1, 33)), y: b64u(unb(v.publicKey).subarray(33)) } });
  const claims = JSON.parse(unb(c).toString());
  ok('VAPID token verifies with the public key; audience, subject and a 12-hour expiry are set', crypto.verify('sha256', Buffer.from(`${h}.${c}`), { key: pub, dsaEncoding: 'ieee-p1363' }, unb(s)) && claims.aud === 'https://fcm.googleapis.com' && claims.sub === 'mailto:a@b.co' && claims.exp - Date.now() / 1000 > 11 * 3600 && claims.exp - Date.now() / 1000 <= 12 * 3600 && JSON.parse(unb(h).toString()).alg === 'ES256');
  // ── endpoint guard ──
  const good = ['https://fcm.googleapis.com/fcm/send/abc', 'https://updates.push.services.mozilla.com/wpush/v2/abc', 'https://wns2-par02p.notify.windows.com/w/?token=x', 'https://web.push.apple.com/QGx'];
  const evil = ['http://fcm.googleapis.com/x', 'https://169.254.169.254/latest', 'https://localhost/x', 'https://fcm.googleapis.com.evil.com/x', 'https://evil.com/fcm.googleapis.com', 'https://user:pw@fcm.googleapis.com/x', 'https://fcm.googleapis.com:8443/x', 'https://notpush.apple.com.evil.io/x', 'ftp://fcm.googleapis.com/x', '', 'javascript:alert(1)', 'https://127.0.0.1/x', 'https://[::1]/x', 'https://x.push.services.mozilla.com.attacker.net/', 12345, null];
  ok('endpoint guard: real push services pass', good.every((u) => !!W.validEndpoint(u)));
  ok('endpoint guard: internal addresses, look-alike hosts, ports, credentials and other schemes are all refused (no SSRF)', evil.every((u) => W.validEndpoint(u) === null), evil.filter((u) => W.validEndpoint(u)).join(','));
  // ── devices ──
  ok('adding a device with a non-push endpoint is refused', (await W.addDevice({ endpoint: 'https://169.254.169.254/x', keys: d1.sub })).status === 400);
  ok('adding a device with bad keys is refused', (await W.addDevice({ endpoint: good[0], keys: { p256dh: 'x', auth: 'y' } })).status === 400);
  const r1 = await W.addDevice({ endpoint: good[0], keys: { p256dh: d1.sub.p256dh, auth: d1.sub.auth }, label: '<b>Ray\'s phone</b>' }); ok('a good device is saved; its label is cleaned', !r1.error && /^[a-f0-9]{10}$/.test(r1.id) && !/[<>']/.test((await W.pushStatus()).devices[0].label));
  await W.addDevice({ endpoint: good[0], keys: d1.sub, label: 'Same phone again' }); ok('subscribing the same device again replaces it (no duplicates)', (await W.pushStatus()).devices.length === 1);
  for (let i = 0; i < 12; i++) { const d = device(); await W.addDevice({ endpoint: `https://fcm.googleapis.com/fcm/send/dev${i}`, keys: d.sub }); }
  const st = await W.pushStatus(); ok(`at most ${W.MAX_DEVICES} devices; the status never reveals endpoints or keys`, st.devices.length === W.MAX_DEVICES && !JSON.stringify(st).includes('p256dh') && !JSON.stringify(st).includes('/fcm/send/') && st.devices.every((d) => d.host === 'fcm.googleapis.com'));
  ok('over the limit gives a clear 409', (await W.addDevice({ endpoint: 'https://fcm.googleapis.com/fcm/send/overflow', keys: device().sub })).status === 409);
  for (const d of (await W.pushStatus()).devices) await W.removeDevice(d.id); ok('removing every device empties the list', (await W.pushStatus()).devices.length === 0);
  // ── delivery (fetch stubbed) ──
  const rec = device(), dead = device(), flaky = device(); const sent = [];
  await W.addDevice({ endpoint: 'https://fcm.googleapis.com/fcm/send/live', keys: rec.sub, label: 'Live' }); await W.addDevice({ endpoint: 'https://fcm.googleapis.com/fcm/send/gone', keys: dead.sub, label: 'Gone' }); await W.addDevice({ endpoint: 'https://fcm.googleapis.com/fcm/send/flaky', keys: flaky.sub, label: 'Flaky' });
  global.fetch = async (u, o) => { sent.push({ u: String(u), o }); if (/gone/.test(String(u))) return { status: 410 }; if (/flaky/.test(String(u))) throw new Error('network down'); return { status: 201 }; };
  let n = await W.pushOwner({ title: 'New request', body: 'Phone repair · SYS-ABC123 · Ann Ouma', url: '/admin?tab=tickets', kind: 'tickets' });
  const live = sent.find((s) => /live/.test(s.u)); const msg = JSON.parse(decrypt(Buffer.from(live.o.body), rec.e, rec.auth).text);
  ok('delivery: reached the one healthy device; the dead one (410) was removed; a network error on one device did not stop the rest', n === 1 && (await W.pushStatus()).devices.map((d) => d.label).sort().join() === 'Flaky,Live');
  ok('privacy by default: the lock-screen text has the title only, no customer details', msg.t === 'New request' && msg.b === '' && msg.u === '/admin?tab=tickets');
  ok('request carries a VAPID authorisation, aes128gcm encoding, a 24-hour TTL and no redirects', /^vapid t=.+, k=/.test(live.o.headers.Authorization) && live.o.headers['Content-Encoding'] === 'aes128gcm' && live.o.headers.TTL === '86400' && live.o.redirect === 'error');
  await W.savePrefs({ details: true }); sent.length = 0; await W.pushOwner({ title: 'New request', body: 'Phone repair · SYS-ABC123', kind: 'tickets' });
  ok('with "show details" switched on the body is included', JSON.parse(decrypt(Buffer.from(sent.find((s) => /live/.test(s.u)).o.body), rec.e, rec.auth).text).b === 'Phone repair · SYS-ABC123');
  sent.length = 0; await W.pushOwner({ title: 'x', url: 'https://evil.com/phish' }); ok('a notification can only ever open an /admin page (off-site links are replaced)', JSON.parse(decrypt(Buffer.from(sent.find((s) => /live/.test(s.u)).o.body), rec.e, rec.auth).text).u === '/admin');
  await W.savePrefs({ tickets: false, money: false, reviews: false }); sent.length = 0; await W.pushOwner({ title: 't', kind: 'tickets' }); await W.pushOwner({ title: 'm', kind: 'money' }); await W.pushOwner({ title: 'r', kind: 'reviews' });
  ok('switched-off kinds send nothing', sent.length === 0);
  await W.pushOwner({ title: 'Sign-in', kind: 'security' }); ok('security alerts always go through', sent.length === 2 && sent.every((s) => s.o.headers.Urgency === 'high'));
  await W.savePrefs({ details: 'yes', tickets: 1 }); ok('prefs only accept real booleans', (await W.pushStatus()).prefs.tickets === false);
  global.fetch = async () => { throw new Error('boom'); }; ok('pushOwner never throws, even when every send fails', (await W.pushOwner({ title: 'x', kind: 'security' })) === 0);
  require('fs').rmSync(H.DATA, { recursive: true, force: true });
})().catch((e) => { console.error(e); process.exit(1); });
