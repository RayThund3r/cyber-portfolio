// "Try your brand" + gallery thumbnails. Run after: node tests/build-server.mjs
process.env.ADMIN_SESSION_SECRET = process.env.ADMIN_SESSION_SECRET || 'test-secret-0123456789';
const H = require('./server-setup.cjs'); const { ok } = H;
const T = H.req('lib/builder/tryBrand'), TH = H.req('lib/builder/thumb'), P = H.req('server/projects'), { PRESETS } = H.req('lib/builder/templates'), { sanitizeConfig } = H.req('lib/builder/sanitize');
(async () => {
  // ---- cleanBrand: only valid choices survive
  const c = T.cleanBrand({ name: '  Mama <b>"Pima"</b> `x` \\ &  Bakery  ', accent: '#ABCDEF', accent2: 'red', fontPair: 'elegant', radius: 'round', layout: 'split', evil: 1 });
  ok('name is stripped of markup characters and squeezed', c.name === 'Mama b Pima /b x Bakery', c.name);
  ok('hex is lower-cased, bad colour dropped, unknown keys dropped', c.accent === '#abcdef' && c.accent2 === undefined && !('evil' in c));
  ok('valid font, corners and layout kept', c.fontPair === 'elegant' && c.radius === 'round' && c.layout === 'split');
  const bad = T.cleanBrand({ name: 'x'.repeat(500), accent: 'url(javascript:1)', fontPair: '../../etc', radius: 'huge', layout: 'zigzag' });
  ok('junk is dropped, long names are capped at 40', bad.name.length === 40 && !bad.accent && !bad.fontPair && !bad.radius && !bad.layout);
  ok('null / strings / arrays are harmless', [null, undefined, 'x', 5, [], [1]].every((v) => Object.keys(T.cleanBrand(v)).length === 0));
  ok('empty brand is "default"', T.isDefaultBrand({}) && T.isDefaultBrand({ accent: 'nope' }) && !T.isDefaultBrand({ name: 'A' }));
  ok('every swatch is a valid hex pair', T.BRAND_SWATCHES.every((s) => /^#[0-9a-f]{6}$/.test(s.accent) && /^#[0-9a-f]{6}$/.test(s.accent2)));
  // ---- applyBrand
  const bakery = PRESETS.find((p) => p.id === 'pro-bakery').config, classic = PRESETS.find((p) => p.id === 'blank').config;
  const a = T.applyBrand(bakery, { name: 'Pima Cakes', accent: '#7c3aed', accent2: '#ec4899', fontPair: 'tech', radius: 'sharp', layout: 'editorial' });
  ok('brand applies to name, initials, colours, fonts, corners, layout', a.pro.business.name === 'Pima Cakes' && a.pro.business.mono === 'PC' && a.pro.look.accent === '#7c3aed' && a.pro.look.fontPair === 'tech' && a.pro.look.radius === 'sharp' && a.pro.look.layout === 'editorial' && a.brand.name === 'Pima Cakes');
  ok('search title follows the new name and stays within 70 characters', a.pro.seo.title.includes('Pima Cakes') && !a.pro.seo.title.includes('Mama Pima') && a.pro.seo.title.length <= 70);
  ok('the original design is never mutated', bakery.pro.business.name === 'Mama Pima Bakery' && bakery.pro.look.accent === '#b45309');
  ok('an empty brand returns the very same object, classic designs are untouched', T.applyBrand(bakery, {}) === bakery && T.applyBrand(classic, { name: 'X', accent: '#111111' }) === classic);
  ok('products, prices and owner settings are never touched by a brand', JSON.stringify(a.pro.catalog) === JSON.stringify(bakery.pro.catalog) && JSON.stringify(a.pro.owner) === JSON.stringify(bakery.pro.owner));
  ok('a branded design is stable under sanitize', JSON.stringify(sanitizeConfig(a)) === JSON.stringify(a));
  const multi = T.applyBrand(PRESETS.find((p) => p.id === 'pro-roastery').config, { accent: '#0f766e' });
  ok('a brand keeps a multi-page design\'s pages, palette and layout', multi.pro.setup.pages === 'pages' && multi.pro.look.paper === 'sand' && multi.pro.look.layout === 'editorial' && multi.pro.look.accent === '#0f766e');
  // ---- thumbnails: the root cause of the "Pro live preview does not work" report
  const html = '<html><body><div id="app"></div><script src="js/app.js"></script><script>1</script></body></html>';
  ok('Pro thumbnails KEEP their scripts (the page is drawn by them); classic ones drop them', TH.thumbHtml('pro', html) === html && !/<script/i.test(TH.thumbHtml(undefined, html)) && !/<script/i.test(TH.thumbHtml('classic', html)));
  ok('thumbnail sandbox: scripts only for Pro, never same-origin / forms / popups / navigation', TH.thumbSandbox('pro') === 'allow-scripts' && TH.thumbSandbox(undefined) === '' && !/same-origin|forms|popups|top-navigation/.test(TH.thumbSandbox('pro')));
  // ---- server: brand is applied at project creation and cannot smuggle anything else
  const r = await P.createProject('pro-bakery', undefined, { name: 'Zed <script>alert(1)</script> Cakes', accent: '#7c3aed', layout: 'center', price: 1, templateId: 'x' });
  const p = await P.authProject(r.id, r.key);
  ok('project is created with the brand; markup characters are gone from the name', p.config.pro.look.accent === '#7c3aed' && p.config.pro.look.layout === 'center' && !/[<>]/.test(p.config.pro.business.name) && /Zed/.test(p.name) && !/[<>]/.test(p.name));
  const plain = await P.createProject('pro-bakery'); const pp = await P.authProject(plain.id, plain.key);
  ok('without a brand the design is exactly as shown', pp.config.pro.business.name === 'Mama Pima Bakery' && pp.config.pro.look.layout === 'classic' && pp.name === 'My Bakery & Food Shop site');
  const cl = await P.createProject('business', undefined, { name: 'Zed', accent: '#7c3aed' }); const pc = await P.authProject(cl.id, cl.key);
  ok('a classic design ignores a brand and keeps its default project name', pc.config.kind !== 'pro' && /^My /.test(pc.name));
  const price = await P.priceNow('pro-bakery'); ok('a brand never changes the price', price === 255000);
  process.exit(H.fails ? 1 : 0);
})();
