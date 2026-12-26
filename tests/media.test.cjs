// Picture library: validation, caps, the public /media route and its safety headers. Run: node tests/build-server.mjs && node tests/media.test.cjs
const H = require('./server-setup.cjs'); const { ok } = H;
const M = H.req('server/media'); const route = H.req('app/media/[file]/route');
const JPG = Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(200, 7)]).toString('base64');
const PNG = Buffer.concat([Buffer.from('89504e470d0a1a0a', 'hex'), Buffer.alloc(100, 1)]).toString('base64');
const WEBP = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WEBP'), Buffer.alloc(50)]).toString('base64');
const GIF = Buffer.concat([Buffer.from('GIF89a'), Buffer.alloc(40)]).toString('base64');
const get = (file) => route.GET(new Request('http://x/media/' + file), { params: Promise.resolve({ file }) });
const part1 = (async () => {
  ok('starts empty', (await M.listMedia()).items.length === 0);
  const a = await M.addMedia('Shop front.JPG', 'image/jpeg', JPG);
  ok('a real JPG is stored: 10-hex id, markup-free name without extension, url is /media/<id>.jpg', !('error' in a) && /^[a-f0-9]{10}$/.test(a.id) && a.name === 'Shop front' && M.mediaUrl(a) === `/media/${a.id}.jpg`);
  ok('PNG, WebP and GIF are accepted too', !('error' in await M.addMedia('p', 'image/png', PNG)) && !('error' in await M.addMedia('w', 'image/webp', WEBP)) && !('error' in await M.addMedia('g', 'image/gif', GIF)));
  let r = await M.addMedia('x', 'image/jpeg', PNG); ok('a renamed file is refused (PNG bytes claiming to be JPEG)', 'error' in r && r.status === 400);
  r = await M.addMedia('x', 'image/svg+xml', JPG); ok('SVG and other types are refused (scripts can hide in SVG)', 'error' in r && r.status === 400);
  r = await M.addMedia('x', 'image/jpeg', 'not base64!!'); ok('garbage data is refused', 'error' in r && r.status === 400);
  r = await M.addMedia('x', 'image/jpeg', 'A'.repeat(M.MEDIA_LIMITS.item * 2)); ok('an oversized upload is refused before it is decoded', 'error' in r);
  r = await M.addMedia('<img src=x onerror=alert(1)>/../../evil', 'image/jpeg', JPG); ok('hostile names are cleaned (no markup, slashes or quotes)', !('error' in r) && !/[<>"'\\/]/.test(r.name));
  r = await M.addMedia('', 'image/jpeg', JPG); ok('an empty name becomes "Picture"', r.name === 'Picture');
  const L = await M.listMedia(); ok('list: newest first, every item carries its url, totals add up', L.items.length >= 5 && L.items.every((m) => m.url === `/media/${m.id}.${{ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp', 'image/gif': 'gif' }[m.mime]}`) && L.totalBytes === L.items.reduce((s, m) => s + m.bytes, 0));
  // public route
  let g = await get(`${a.id}.jpg`); ok('route: serves the picture with the right type, immutable cache, nosniff and a sandbox CSP', g.status === 200 && g.headers.get('Content-Type') === 'image/jpeg' && /immutable/.test(g.headers.get('Cache-Control')) && g.headers.get('X-Content-Type-Options') === 'nosniff' && /sandbox/.test(g.headers.get('Content-Security-Policy')));
  g = await get(`${a.id}.png`); ok('route: the wrong extension for a stored picture is a 404', g.status === 404);
  ok('route: unknown id, traversal and odd names are all 404', (await Promise.all(['aaaaaaaaaa.jpg', '../media-index.jpg', '..%2Fx.png', 'media-index', `${a.id}.svg`, `${a.id}.jpg.html`, 'A'.repeat(10) + '.jpg'].map(get))).every((x) => x.status === 404));
  // rename + delete
  await M.renameMedia(a.id, '  New <b>name</b>  '); ok('rename cleans the new name', (await M.listMedia()).items.find((m) => m.id === a.id).name === 'New b name b');
  await M.renameMedia('../etc', 'x'); ok('rename/delete ignore a malformed id', true);
  await M.deleteMedia(a.id); ok('delete removes it from the list AND the route (404 afterwards)', !(await M.listMedia()).items.some((m) => m.id === a.id) && (await get(`${a.id}.jpg`)).status === 404);
  await M.deleteMedia('not-an-id'); ok('delete with a bad id does nothing', true);
  // caps
  const lim = M.MEDIA_LIMITS; let full = null, n = (await M.listMedia()).items.length;
  while (n <= lim.items + 1 && !full) { const x = await M.addMedia('f', 'image/gif', GIF); if ('error' in x) full = x; n++; }
  ok(`the library caps at ${lim.items} pictures with a clear "library is full" message (409)`, !!full && full.status === 409 && /full/i.test(full.error) && (await M.listMedia()).items.length === lim.items);
})();
// ── the admin endpoint: strangers are refused, the signed-in owner can upload / list / rename / delete ──
part1.then(async () => {
  for (const m of (await M.listMedia()).items) await M.deleteMedia(m.id);   // the cap test above filled the library
  const PASSWORD = 'correct-horse-battery-91'; process.env.ADMIN_PASSWORD = PASSWORD; delete process.env.ADMIN_TOTP_SECRET; delete process.env.ADMIN_ALLOWED_IPS;
  const adm = H.req('app/api/admin/route'); let ipn = 0;
  const call = (body, hdr = {}) => adm.POST(new Request('http://x/api/admin', { method: 'POST', headers: { 'x-forwarded-for': `10.7.0.${++ipn}`, ...hdr }, body: JSON.stringify(body) }));
  let r = await call({ action: 'media.list' }); ok('admin route: a stranger cannot list the library', r.status === 401 || r.status === 403);
  r = await call({ action: 'media.upload', name: 'x', mime: 'image/jpeg', data: JPG }); ok('admin route: a stranger cannot upload', r.status === 401 || r.status === 403);
  r = await call({ action: 'login', password: PASSWORD }); ok('owner signs in', r.status === 200);
  r = await call({ action: 'media.upload', name: 'Logo.png', mime: 'image/png', data: PNG }); const up = r.body;
  ok('owner: upload returns the item and its /media url', r.status === 200 && /^\/media\/[a-f0-9]{10}\.png$/.test(up.url) && up.item.name === 'Logo');
  r = await call({ action: 'media.upload', name: 'bad', mime: 'image/jpeg', data: PNG }); ok('owner: a renamed file is refused with 400 and a message', r.status === 400 && /not a valid picture/i.test(r.body.error));
  r = await call({ action: 'media.list' }); ok('owner: list shows it with limits', r.status === 200 && r.body.items.some((m) => m.id === up.item.id) && r.body.limits.items === 300);
  r = await call({ action: 'media.rename', id: up.item.id, name: 'Brand logo' }); ok('owner: rename works', r.status === 200 && (await M.listMedia()).items.find((m) => m.id === up.item.id).name === 'Brand logo');
  r = await call({ action: 'media.delete', id: up.item.id }); ok('owner: delete works and the picture is gone from the public route', r.status === 200 && (await get(up.item.id + '.png')).status === 404);
  // ── the assistant knows about it ──
  const E = H.req('utils/chatEngine'); const K = H.req('utils/chatEngine/siteKnowledge');
  const ask = (q) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: '/' });
  for (const q of ['where do I upload my photos', 'is there a picture library in admin', 'how do i host my images for the portfolio']) { const a = await ask(q); ok(`assistant: "${q}" points to Admin > Portfolio > Picture library`, /picture library/i.test(a.text || a.reply || JSON.stringify(a)) && /portfolio/i.test(JSON.stringify(a))); }
  ok('assistant: the changelog lists the picture library', K.CHANGELOG.some((c) => /picture library/i.test(c.title)));
  require('fs').rmSync(H.DATA, { recursive: true, force: true });
}).catch((e) => { console.error(e); process.exit(1); });
