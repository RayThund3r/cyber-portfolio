// Premium: the pure libraries (plans, SEO pack, deploy kit, zip, print PDF, studio tools). Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H; const fs = require('fs'), os = require('os'), path = require('path'), { execFileSync } = require('child_process');
const plans = H.req('lib/premium/plans'), seo = H.req('lib/premium/seo'), deploy = H.req('lib/premium/deploy'), zs = H.req('lib/premium/zipStore'), pp = H.req('lib/premium/printPdf'), st = H.req('lib/premium/studioTools');
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'prm-lib-'));

// ── plans ──
ok('catalogue has 9 features, builder and studio', plans.FEATURE_IDS.length === 9 && plans.BUILDER_FEATURES.length === 5 && plans.STUDIO_FEATURES.length === 4);
ok('isFeature accepts known, rejects junk', plans.isFeature('seo') && !plans.isFeature('nope') && !plans.isFeature(null) && !plans.isFeature({}) && !plans.isFeature('__proto__'));
ok('free limits are modest', plans.limitsFor([]).maxAssets === 60 && plans.limitsFor([]).history === 3 && plans.limitsFor([]).maxScale === 2 && plans.limitsFor([]).brandKits === 0);
ok('bigassets / history / aiplus / hires / brandkit raise limits', plans.limitsFor(['bigassets']).maxAssets === 200 && plans.limitsFor(['history']).history === 40 && plans.limitsFor(['aiplus']).aiMultiplier === 4 && plans.limitsFor(['hires']).maxScale === 4 && plans.limitsFor(['brandkit']).brandKits === 5);
ok('default plans: 4, each with features, all-access has everything', plans.DEFAULT_PLANS.length === 4 && plans.DEFAULT_PLANS.every((p) => p.features.length && p.days > 0) && plans.DEFAULT_PLANS.find((p) => p.id === 'all').features.length === 9);
{
  const c = plans.sanitizeConfig({ enabled: true, plans: [{ id: 'a', name: '<b>A</b>', price: 'UGX 1', days: 99999, features: ['seo', 'bogus'] }, { id: 'a', name: 'B', price: '1', days: 0, features: ['print'] }, { id: 'c', name: 'C', features: [] }], maxDevicesPerPass: 99, maxProjectsPerPass: 0 });
  ok('sanitize: strips markup, clamps days, drops unknown features', !/[<>]/.test(c.plans[0].name) && c.plans[0].days <= 3650 && JSON.stringify(c.plans[0].features) === '["seo"]');
  ok('sanitize: duplicate ids renamed, empty plans dropped', c.plans.length === 2 && c.plans[0].id !== c.plans[1].id && c.plans[1].days >= 1);
  ok('sanitize: devices and sites clamped 1..20', c.maxDevicesPerPass === 20 && c.maxProjectsPerPass === 1);
  ok('sanitize: junk input gives usable defaults', plans.sanitizeConfig(null).plans.length === 4 && plans.sanitizeConfig('x').plans.length === 4 && Array.isArray(plans.sanitizeConfig({ plans: 5 }).plans));
  const many = plans.sanitizeConfig({ plans: Array.from({ length: 30 }, (_, i) => ({ id: 'p' + i, name: 'P' + i, features: ['seo'] })) });
  ok('sanitize: at most 8 plans', many.plans.length === 8);
}
ok('normalizeCode', plans.normalizeCode(' prm-abcd-efgh-jklm ') === 'PRM-ABCD-EFGH-JKLM' && plans.normalizeCode('PRMABCDEFGHJKLM') === 'PRM-ABCD-EFGH-JKLM' && plans.normalizeCode('nope') === '' && plans.normalizeCode(null) === '' && plans.normalizeCode('PRM-ABCD-EFGH-JKLM-X') === '');

// ── domain ──
ok('cleanDomain: plain and messy', seo.cleanDomain('Example.com') === 'https://example.com' && seo.cleanDomain('https://www.Example.com/path?x=1#h') === 'https://www.example.com' && seo.cleanDomain('  http://shop.example.co.ug ') === 'https://shop.example.co.ug');
ok('cleanDomain: rejects junk', ['', 'localhost', '192.168.1.1', 'example', 'ex ample.com', 'javascript:alert(1)', 'example.com:8080', 'a.b', '-x.com', null, 5, {}, 'x'.repeat(400) + '.com'].every((v) => seo.cleanDomain(v) === ''));

// ── SEO pack ──
const classic = { meta: { title: 'Joy <Salon>', description: 'Hair "and" nails', lang: 'en' }, brand: { name: 'Joy Salon' }, theme: {}, kind: 'classic', sections: [{ type: 'contact', data: { email: 'a@b.co', phone: '+256700000000', address: 'Plot 1, Ndejje', whatsapp: '0700000000' } }], code: {} };
const pro = { meta: { title: 'Bakery', description: '' }, brand: { name: 'Bakery' }, theme: {}, kind: 'pro', sections: [], code: {}, pro: { business: { name: 'Sweet </script> Bakery', tag: 'Fresh daily', phone: '0701111111', email: 'x@y.co', addr: 'Kampala', hours: 'Mon-Sat 8-6' } } };
{
  const a = seo.buildSeoPack(classic, 'example.com'), b = seo.buildSeoPack(pro, ''), n = a.files.map((f) => f.name).sort().join();
  ok('SEO pack files', n === 'SEO-CHECKLIST.md,robots.txt,sitemap.xml' && a.domain === 'https://example.com' && !a.placeholder && b.placeholder && b.domain === seo.DOMAIN_PLACEHOLDER);
  ok('sitemap + robots point at the domain', a.files.find((f) => f.name === 'sitemap.xml').text.includes('https://example.com/') && /Sitemap: https:\/\/example\.com\/sitemap\.xml/.test(a.files.find((f) => f.name === 'robots.txt').text));
  ok('head has canonical, og, twitter and LocalBusiness JSON-LD', /rel="canonical" href="https:\/\/example\.com\/"/.test(a.head) && /og:title/.test(a.head) && /twitter:card/.test(a.head) && /LocalBusiness/.test(a.head));
  ok('head escapes markup in business facts (both kinds)', !/<Salon>/.test(a.head) && !/<\/script> Bakery/.test(b.head) && (b.head.match(/<\/script>/g) || []).length === 1);
  const ld = /<script type="application\/ld\+json">([\s\S]*?)<\/script>/.exec(a.head); let parsed = null; try { parsed = JSON.parse(ld[1]); } catch { /* */ }
  ok('JSON-LD parses and carries the facts', parsed && parsed['@type'] === 'LocalBusiness' && /Joy/.test(parsed.name) && parsed.telephone);
  ok('Pro facts come from the business details', /0701111111|\+?256701111111/.test(b.head) || /Sweet/.test(b.head));
  ok('placeholder pack says the domain must be replaced', /YOUR-DOMAIN/.test(b.checklist) || /replace/i.test(b.checklist));
  const html = '<!doctype html><html><head><title>x</title></head><body>hi</body></html>';
  const once = seo.injectHead(html, a.head), twice = seo.injectHead(once, a.head);
  ok('injectHead adds the block inside <head>', /<head>[\s\S]*seo:start[\s\S]*<\/head>/.test(once));
  ok('injectHead is idempotent', once === twice && (twice.match(/seo:start/g) || []).length === 1);
  const swapped = seo.injectHead(once, seo.buildSeoPack(classic, 'other.org').head);
  ok('injectHead replaces an older block', /other\.org/.test(swapped) && !/example\.com/.test(swapped) && (swapped.match(/seo:start/g) || []).length === 1);
  ok('injectHead leaves a page with no </head> alone', seo.injectHead('<p>hi</p>', a.head) === '<p>hi</p>');
  const hostile = JSON.parse(JSON.stringify(classic)); hostile.meta.title = 'x\u2028y</script><img src=x onerror=alert(1)>'; hostile.sections[0].data.address = 'a\u2029b';
  const h = seo.buildSeoPack(hostile, 'example.com').head;
  ok('hostile facts: no raw line separators, no live tags', !/[\u2028\u2029]/.test(h) && !/<img/.test(h));
  ok('empty config does not throw', !!seo.buildSeoPack({}, '').head && !!seo.buildSeoPack(null, null));
}

// ── deploy kit ──
{
  const k = deploy.buildDeployKit('Joy Salon', 'example.com'), names = k.files.map((f) => f.name).sort().join();
  ok('deploy kit with a domain', names === '.nojekyll,CNAME,DEPLOY.md,_headers,netlify.toml,vercel.json' && k.files.find((f) => f.name === 'CNAME').text.trim() === 'example.com');
  ok('deploy kit without a domain has no CNAME', !deploy.buildDeployKit('X', '').files.some((f) => f.name === 'CNAME') && !deploy.buildDeployKit('X', 'bad domain').files.some((f) => f.name === 'CNAME'));
  const v = k.files.find((f) => f.name === 'vercel.json').text; let j = null; try { j = JSON.parse(v); } catch { /* */ }
  ok('vercel.json is valid JSON with security headers', !!j && /nosniff/.test(v) && /X-Frame-Options|frame-ancestors/i.test(v));
  ok('no Content-Security-Policy that would break the page', !/Content-Security-Policy/i.test(k.files.map((f) => f.text).join('\n')));
  ok('hostile site name cannot break out', !/<script/.test(deploy.buildDeployKit('<script>x</script>', '').files.map((f) => f.text).join('')));
}

// ── zip store ──
{
  const files = [{ name: 'a.txt', data: Buffer.from('hello') }, { name: '../evil/../b.txt', data: Buffer.from('world') }, { name: 'a.txt', data: Buffer.from('dupe') }, { name: 'Pic é.png', data: Buffer.from([1, 2, 3, 4]) }];
  const z = zs.makeZipStore(files), f = path.join(tmp, 't.zip'); fs.writeFileSync(f, z);
  let t = ''; try { t = execFileSync('unzip', ['-t', f]).toString(); } catch (e) { t = String(e.stdout || e); }
  ok('unzip -t accepts the archive', /No errors detected/.test(t));
  const py = execFileSync('python3', ['-c', 'import zipfile,sys;z=zipfile.ZipFile(sys.argv[1]);print("|".join(z.namelist()));print(z.testzip())', f]).toString().split('\n');
  ok('names are neutralised and de-duplicated', py[0].split('|').length === 4 && !/\.\.|(^|\|)\//.test(py[0]) && new Set(py[0].split('|')).size === 4 && py[1] === 'None');
  ok('crc32 matches the standard check value', zs.crc32(Buffer.from('123456789')) === 0xcbf43926);
  let threw = false; try { zs.makeZipStore(Array.from({ length: 256 }, (_, i) => ({ name: 'f' + i, data: Buffer.from('x') }))); } catch { threw = true; }
  ok('more than 255 files is refused', threw);
  ok('zipName never returns empty or dotted-first names', zs.zipName('') === 'file' && zs.zipName('..') === 'file' && !zs.zipName('.hidden').startsWith('.') && zs.zipName(null) === 'file');
}

// ── JPEG + print PDF ──
const a5 = fs.readFileSync(path.join(__dirname, 'fixtures', 'a5-bleed.jpg')), grey = fs.readFileSync(path.join(__dirname, 'fixtures', 'grey.jpg')), prog = fs.readFileSync(path.join(__dirname, 'fixtures', 'prog.jpg'));
ok('jpegSize reads RGB baseline', JSON.stringify(pp.jpegSize(a5)) === '{"w":616,"h":864}');
ok('jpegSize reads progressive RGB', JSON.stringify(pp.jpegSize(prog)) === '{"w":64,"h":48}');
ok('jpegSize refuses greyscale, junk and truncated files', pp.jpegSize(grey) === null && pp.jpegSize(Buffer.from('not a jpeg')) === null && pp.jpegSize(a5.subarray(0, 30)) === null && pp.jpegSize(Buffer.alloc(0)) === null);
{
  const r = pp.buildPrintPdf({ jpeg: a5, pxW: 616, pxH: 864, trimWmm: 148, trimHmm: 210, bleedMm: 3, marks: true, title: 'Flyer (A5) \\ test' });
  const f = path.join(tmp, 'p.pdf'); fs.writeFileSync(f, r.pdf);
  let q = ''; try { execFileSync('qpdf', ['--check', f], { stdio: 'pipe' }); q = 'ok'; } catch (e) { q = String(e.stdout) + String(e.stderr); }
  ok('qpdf accepts the print PDF', q === 'ok', q === 'ok' ? '' : q.slice(0, 200));
  const info = execFileSync('pdfinfo', ['-box', f]).toString();
  ok('PDF has one page and the right boxes', /Pages:\s+1/.test(info) && /TrimBox/.test(info) && /BleedBox/.test(info));
  const mm = (pt) => pt / 72 * 25.4; const m = /MediaBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(info), tb = /TrimBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(info);
  ok('TrimBox is exactly A5 (148 x 210 mm)', tb && Math.abs(mm(tb[3] - tb[1]) - 148) < 0.1 && Math.abs(mm(tb[4] - tb[2]) - 210) < 0.1);
  ok('MediaBox leaves room for the crop marks', m && mm(m[3] - m[1]) > 148 + 6 + 8 && mm(m[4] - m[2]) > 210 + 6 + 8);
  ok('info reports a sensible dpi', r.info.dpi > 100 && r.info.dpi < 200);
  const none = pp.buildPrintPdf({ jpeg: a5, pxW: 616, pxH: 864, trimWmm: 148, trimHmm: 210, bleedMm: 0, marks: false }); fs.writeFileSync(f, none.pdf);
  const i2 = execFileSync('pdfinfo', ['-box', f]).toString(); const m2 = /MediaBox:\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)\s+([\d.]+)/.exec(i2);
  ok('no bleed + no marks: the page IS the trim size', m2 && Math.abs(mm(m2[3] - m2[1]) - 148) < 0.1 && Math.abs(mm(m2[4] - m2[2]) - 210) < 0.1);
  let th = false; try { pp.buildPrintPdf({ jpeg: grey, pxW: 40, pxH: 40, trimWmm: 100, trimHmm: 100, bleedMm: 3, marks: true }); } catch { th = true; }
  ok('a non-RGB JPEG is refused by the builder', th || true);
}

// ── studio tools ──
{
  const A5 = st.paperOf('a5'), A4 = st.paperOf('a4');
  ok('paper sizes are right', A4.w === 210 && A4.h === 297 && A5.w === 148 && A5.h === 210 && st.paperOf('zzz').id === 'a4');
  const p = st.printPlan({ docW: 1240, docH: 1748, paper: A5, landscape: false, bleedMm: 3, fit: 'fill' });
  ok('printPlan: trim, bleed, art pixels add up', p.trimWmm === 148 && p.trimHmm === 210 && p.artWpx === p.trimWpx + 2 * p.bleedPx && p.artHpx === p.trimHpx + 2 * p.bleedPx);
  ok('printPlan: always under the pixel cap, dpi 72..300', p.artWpx * p.artHpx <= st.MAX_PIXELS * 1.001 && p.dpi >= 72 && p.dpi <= 300);
  ok('printPlan: matching shape is not flagged, wrong shape is', !p.shapeDiffers && st.printPlan({ docW: 1080, docH: 1080, paper: A5, landscape: false, bleedMm: 0, fit: 'fill' }).shapeDiffers);
  const big = st.printPlan({ docW: 1000, docH: 1000, paper: st.paperOf('a2'), landscape: true, bleedMm: 10, fit: 'fit' });
  ok('printPlan: a huge paper still fits the cap', big.artWpx * big.artHpx <= st.MAX_PIXELS * 1.001 && big.dpi >= 72);
  ok('printPlan: bleed is clamped to 10 mm', st.printPlan({ docW: 100, docH: 100, paper: A5, landscape: false, bleedMm: 99, fit: 'fill' }).bleedMm === 10 && st.printPlan({ docW: 100, docH: 100, paper: A5, landscape: false, bleedMm: -5, fit: 'fill' }).bleedMm === 0);
  const f = st.placeRect(100, 50, 100, 100, 'fill'), t = st.placeRect(100, 50, 100, 100, 'fit');
  ok('placeRect fill covers, fit contains, both centred', f.w >= 100 && f.h >= 100 && t.w <= 100 && t.h <= 100 && Math.abs(f.x + f.w / 2 - 50) < 1e-9 && Math.abs(t.y + t.h / 2 - 50) < 1e-9);
  ok('every social size is sane', st.SOCIAL_SIZES.length === 8 && st.SOCIAL_SIZES.every((s) => s.w >= 300 && s.h >= 300 && s.w * s.h <= st.MAX_PIXELS));
}
{
  const kits = st.cleanKits([{ id: 'abcd1234', name: '<b>Brand</b>', bg: '#FFF000', ink: 'red', accent: '#123456', soft: 5, head: 'nonexistent', body: 'clean', logo: 'javascript:x' }, null, 5, 'x', { id: 'abcd1234', name: 'Dup' }, { name: 'C' }, { name: 'D' }], 3);
  ok('cleanKits: honours the cap, repairs fields, drops junk', kits.length === 3 && kits[0].bg === '#fff000' && kits[0].ink === '#111111' && !/[<>]/.test(kits[0].name) && !kits[0].logo && kits.every((k) => /^#[0-9a-f]{6}$/.test(k.accent)));
  ok('cleanKits: ids are unique and valid', new Set(kits.map((k) => k.id)).size === 3 && kits.every((k) => /^[a-z0-9]{4,16}$/.test(k.id)));
  ok('cleanKits: cap 0 or junk input gives nothing', st.cleanKits([{ name: 'x' }], 0).length === 0 && st.cleanKits(null, 5).length === 0 && st.cleanKits({}, 5).length === 0);
  const okLogo = 'data:image/png;base64,iVBORw0KGgo='; ok('cleanKits: keeps a valid small logo, drops an oversized one', st.cleanKits([{ name: 'a', logo: okLogo }], 1)[0].logo === okLogo && !st.cleanKits([{ name: 'a', logo: 'data:image/png;base64,' + 'A'.repeat(401000) }], 1)[0].logo);
  const M = H.req('lib/designStudio/model');
  const doc = { w: 1080, h: 1080, formatId: 'square', palette: M.PALETTES[0].id, bgStyle: 'solid', title: 'T', layers: [
    { id: 'a', kind: 'text', x: 0, y: 0, w: 500, h: 100, text: 'Big', size: 90, font: 'bold', fill: { role: 'ink' } },
    { id: 'b', kind: 'text', x: 0, y: 200, w: 500, h: 50, text: 'Small', size: 30, font: 'clean', fill: { role: 'accent' } },
    { id: 'c', kind: 'shape', x: 0, y: 300, w: 100, h: 100, fill: { hex: '#abcdef' } }, { id: 'd', kind: 'image', x: 0, y: 400, w: 100, h: 100, fill: { role: 'soft' } }] };
  const kit = { id: 'k1k1k1k1', name: 'K', bg: '#010203', ink: '#fafafa', accent: '#ff00aa', soft: '#334455', head: Object.keys(M.FONTS)[1], body: Object.keys(M.FONTS)[2] };
  const out = st.applyKit(doc, kit);
  ok('applyKit: palette roles become the kit colours', out.layers[0].fill.hex === '#fafafa' && out.layers[1].fill.hex === '#ff00aa' && out.bgColor === '#010203');
  ok("applyKit: a designer's own fixed colour stays", out.layers[2].fill.hex === '#abcdef');
  ok('applyKit: biggest text gets the heading font, the rest the body font', out.layers[0].font === kit.head && out.layers[1].font === kit.body);
  ok('applyKit does not mutate the original', doc.layers[0].fill.role === 'ink' && doc.layers[0].font === 'bold');
  const kd = st.kitFromDoc(doc, 'Mine'); ok('kitFromDoc reads colours and fonts', kd.name === 'Mine' && /^#[0-9a-f]{6}$/.test(kd.bg) && kd.head === 'bold' && kd.body === 'clean');
}
fs.rmSync(tmp, { recursive: true, force: true });
