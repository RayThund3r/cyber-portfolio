// Exports every Pro template exactly as a customer would receive it, into <outDir>/<template-id>/ — with locally generated placeholder
// pictures instead of Unsplash (no network needed). Used by the real-browser tests.
//   node tests/build-lib.mjs && node tests/browser/gen-sites.cjs /tmp/sites [cloudUrl]
const fs = require('fs'), path = require('path'); const sharp = require('./pw.cjs').sharp();
const B = (n) => require('../.build/' + n + '.js');
const { PRESETS } = B('templates'), { sanitizeConfig } = B('sanitize'), { buildSite } = B('generate'), { safeJson } = B('pro'), L = B('sha256');
const PASS = 'browser-test-pass-9'; const out = process.argv[2] || '/tmp/sites'; const cloudUrl = process.argv[3] || '';
const walk = (v, f) => (typeof v === 'string' ? f(v) : Array.isArray(v) ? v.map((x) => walk(x, f)) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, walk(x, f)])) : v);
async function placeholder(file, n, w, h, label) {
  const hue = (n * 47) % 360, h2 = (hue + 40) % 360;
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${hue},55%,45%)"/><stop offset="1" stop-color="hsl(${h2},60%,30%)"/></linearGradient></defs><rect width="100%" height="100%" fill="url(#g)"/><circle cx="${w * 0.72}" cy="${h * 0.3}" r="${Math.min(w, h) * 0.18}" fill="rgba(255,255,255,.14)"/><text x="50%" y="52%" font-family="Arial" font-size="${Math.round(Math.min(w, h) / 9)}" fill="rgba(255,255,255,.75)" text-anchor="middle">${label}</text></svg>`;
  await sharp(Buffer.from(svg)).jpeg({ quality: 72 }).toFile(file);
}
(async () => {
  const sites = [];
  for (const p of PRESETS.filter((x) => x.config.kind === 'pro')) {
    const cfg = sanitizeConfig(p.config); const k = L.stretch(cfg.pro.key, PASS);   // the real thing: PBKDF2, 200,000 iterations
    cfg.pro.owner.adminHash = L.loginHash(k); cfg.pro.owner.cloudVerifier = L.cloudVerifier(L.cloudTokenFrom(k)); cfg.pro.owner.hv = '2';
    const b = buildSite(cfg, { mode: 'export', assetSrc: (i) => i, cloudUrl: cloudUrl || undefined });
    const dir = path.join(out, p.id); fs.rmSync(dir, { recursive: true, force: true }); fs.mkdirSync(path.join(dir, 'img'), { recursive: true });
    const site = JSON.parse(b.files.find((f) => f.name === 'site-data.json').text); const imgs = new Map();
    const swapped = walk(site, (v) => { if (!/^https:\/\/images\.unsplash\.com\//.test(v)) return v; if (!imgs.has(v)) imgs.set(v, { n: imgs.size + 1, wide: /[?&]w=1[0-9]{3}/.test(v) }); return `img/${imgs.get(v).n}.jpg`; });
    for (const [, m] of imgs) await placeholder(path.join(dir, 'img', `${m.n}.jpg`), m.n, m.wide ? 1600 : 800, m.wide ? 900 : 1000, m.wide ? 'Hero' : 'Photo ' + m.n);
    let html = b.files.find((f) => f.name === 'index.html').text.replace(/(<script type="application\/json" id="site-data">)[\s\S]*?(<\/script>)/, (_, a, c) => a + safeJson(swapped) + c);
    html = html.replace(/<link rel="stylesheet" href="https:\/\/fonts\.googleapis\.com[^>]*>/g, '').replace(/<link rel="preconnect"[^>]*>/g, '');   // no network
    for (const f of b.files) { if (f.name === 'index.html') fs.writeFileSync(path.join(dir, f.name), html); else if (f.name === 'site-data.json') fs.writeFileSync(path.join(dir, f.name), JSON.stringify(swapped, null, 1)); else { fs.mkdirSync(path.dirname(path.join(dir, f.name)), { recursive: true }); fs.writeFileSync(path.join(dir, f.name), f.text); } }
    sites.push({ id: p.id, key: cfg.pro.key, mode: cfg.pro.setup.mode, name: cfg.pro.business.name, products: cfg.pro.catalog.products.length, token: L.cloudTokenFrom(k), scheme: { v: 2, n: L.PBKDF2_N } });
  }
  fs.writeFileSync(path.join(out, 'index.json'), JSON.stringify({ pass: PASS, sites }, null, 1)); console.log(`exported ${sites.length} Pro sites → ${out}`);
})().catch((e) => { console.error(e); process.exit(1); });
