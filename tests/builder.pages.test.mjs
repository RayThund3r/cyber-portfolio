// Multi-page Pro sites, layout styles, page palettes, the spam guard and the owner idle lock. Run after: node tests/build-lib.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const B = (n) => require('./.build/' + n + '.js'); const { makeEnv } = require('./dom.js');
const { sanitizeConfig } = B('sanitize'), { buildSite } = B('generate'), { defaultConfig } = B('schema'), P = B('pro'), { PRESETS } = B('templates');
const queue = []; const t = (n, f) => queue.push([n, f]);
const mkPro = (mode = 'shop', patch) => { const c = defaultConfig(); c.kind = 'pro'; c.pro = P.defaultPro(mode); if (patch) patch(c.pro); return sanitizeConfig(c); };
const site = (cfg, mode = 'view') => { const h = buildSite(cfg, { mode, assetSrc: (i) => 'assets/img-' + i + '.jpg' }).html; return JSON.parse(h.match(/<script type="application\/json" id="site-data">([\s\S]*?)<\/script>/)[1]); };
const HTML = '<div id="app"></div><script type="application/json" id="site-data"></script>';
const boot = (cfg, mode = 'view') => { const e = makeEnv(HTML); e.sb.parent = { postMessage() {} }; const { files } = buildSite(cfg, { mode: 'export', assetSrc: (i) => i }); const data = mode === 'view' ? JSON.stringify(site(cfg, 'view')) : files.find((f) => f.name === 'site-data.json').text; e.doc.getElementById('site-data').textContent = data; require('node:vm').runInContext(files.find((f) => f.name === 'js/core.js').text, e.ctx); require('node:vm').runInContext(files.find((f) => f.name === 'js/app.js').text, e.ctx); return e; };
const lum = (h) => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }).reduce((a, v, i) => a + v * [0.2126, 0.7152, 0.0722][i], 0); };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const NEW = ['pro-roastery', 'pro-barber', 'pro-atelier', 'pro-sahara', 'pro-dental'];

t('new fields default to the old behaviour, and an older saved site (no such keys) still sanitises to it', () => {
  const c = mkPro('shop'); assert.equal(c.pro.setup.pages, 'single'); assert.equal(c.pro.look.layout, 'classic'); assert.equal(c.pro.look.paper, 'default'); assert.equal(c.pro.look.night, 'default');
  const old = JSON.parse(JSON.stringify(c)); delete old.pro.setup.pages; delete old.pro.look.layout; delete old.pro.look.paper; delete old.pro.look.night;
  const s = sanitizeConfig(old); assert.equal(s.pro.setup.pages, 'single'); assert.equal(s.pro.look.layout, 'classic'); const d = site(s); assert.equal(d.pg, 0); assert.equal(d.lo, 'classic');
});
t('junk values for the new fields fall back safely', () => {
  const c = mkPro('shop'); c.pro.setup.pages = '<script>'; c.pro.look.layout = 'zigzag'; c.pro.look.paper = 'red;}body{display:none'; c.pro.look.night = {}; const s = sanitizeConfig(c);
  assert.equal(s.pro.setup.pages, 'single'); assert.equal(s.pro.look.layout, 'classic'); assert.equal(s.pro.look.paper, 'default'); assert.equal(s.pro.look.night, 'default');
  const v = P.proVars(s.pro); assert.ok(!/display:none|script/.test(v));
});
t('every page palette is readable: body text 7:1, secondary text 4.5:1, on the page AND on cards', () => {
  for (const [group, name] of [[P.PAPERS, 'paper'], [P.NIGHTS, 'night']]) for (const [k, v] of Object.entries(group)) {
    assert.ok(ratio(v.tx, v.bg) >= 7, name + ' ' + k + ' text/bg ' + ratio(v.tx, v.bg).toFixed(2)); assert.ok(ratio(v.mut, v.bg) >= 4.5, name + ' ' + k + ' muted/bg'); assert.ok(ratio(v.tx, v.card) >= 7, name + ' ' + k + ' text/card'); assert.ok(ratio(v.mut, v.card) >= 4.5, name + ' ' + k + ' muted/card');
  }
});
t('the accent used as TEXT stays readable on whatever page colour is chosen (every palette x a spread of brand colours)', () => {
  for (const accent of ['#c9a24b', '#1f3a5f', '#f59e0b', '#ef4444', '#0f766e', '#facc15', '#111111', '#ffffff']) for (const [pk, pv] of Object.entries(P.PAPERS)) for (const [nk, nv] of Object.entries(P.NIGHTS)) {
    const css = P.proVars({ look: { accent, accent2: accent, fontPair: 'modern', radius: 'soft', paper: pk, night: nk } });
    const l = /--actl:(#[0-9a-f]{6})/.exec(css)[1], d = /--actd:(#[0-9a-f]{6})/.exec(css)[1];
    assert.ok(ratio(l, pv.bg) >= 4.5, accent + ' on ' + pk + ' ' + ratio(l, pv.bg).toFixed(2)); assert.ok(ratio(d, nv.bg) >= 4.5, accent + ' on ' + nk + ' ' + ratio(d, nv.bg).toFixed(2));
  }
});
t('default palettes emit no overrides; chosen ones override light AND dark (including "auto")', () => {
  const base = { look: { accent: '#2563eb', accent2: '#0ea5e9', fontPair: 'modern', radius: 'soft', paper: 'default', night: 'default' } }; const plain = P.proVars(base); assert.ok(!/--bg:/.test(plain) && !/data-theme=dark/.test(plain));
  const css = P.proVars({ look: { ...base.look, paper: 'sand', night: 'espresso' } }); assert.ok(css.includes('--bg:#f3ece1') && css.includes(':root[data-theme=dark]{--bg:#14100c') && css.includes('prefers-color-scheme:dark'));
});
t('five new multi-page designs exist, each with its own layout, palette and fonts', () => {
  const seen = { layouts: new Set(), papers: new Set(), fonts: new Set() };
  for (const id of NEW) { const d = PRESETS.find((p) => p.id === id); assert.ok(d, id); const c = sanitizeConfig(d.config); assert.equal(c.kind, 'pro'); assert.equal(c.pro.setup.pages, 'pages', id); seen.layouts.add(c.pro.look.layout); seen.papers.add(c.pro.look.paper + '/' + c.pro.look.night); seen.fonts.add(c.pro.look.fontPair); assert.ok(c.pro.hero.slides.length >= 2 && c.pro.services.items.length >= 3 && c.pro.reviews.items.length >= 2 && c.pro.faq.items.length >= 2, id + ' is fully written'); }
  assert.ok(seen.layouts.size >= 4, 'layouts differ: ' + [...seen.layouts]); assert.ok(seen.papers.size === 5, 'palettes differ'); assert.ok(seen.fonts.size >= 4, 'fonts differ');
});
t('multi-page engine: pages, routes, hero only on Home, next link, titles, unknown routes, section links', () => {
  for (const id of NEW) {
    const cfg = sanitizeConfig(PRESETS.find((p) => p.id === id).config); const e = boot(cfg); const nav = () => e.$$('.nl a').map((a) => a.getAttribute('href'));
    assert.ok(nav().length >= 4 && nav().every((h) => /^#\/[a-z]+$/.test(h)), id + ' nav ' + nav()); assert.ok(e.$('main[data-page=home] .sl'), id + ' hero on home'); assert.ok(e.$('#about'), id + ' about on home'); assert.ok(!e.$('#contact') && !e.$('#gallery'), id + ' other pages not drawn');
    assert.ok(e.$('.nl a[aria-current=page]').getAttribute('href') === '#/home'); assert.ok(e.$('.pgn a').getAttribute('href') !== '#/home', 'next link');
    e.loc.hash = '#/gallery'; assert.ok(e.$('main[data-page=gallery] #gallery') && !e.$('.sl') && !e.$('#about'), id + ' gallery page'); assert.ok(e.doc.title.startsWith('Gallery'), id + ' title ' + e.doc.title);
    e.loc.hash = '#/contact'; assert.ok(e.$('#contact') && e.$('#faq') && !e.$('.pgn'), id + ' contact page has no next link (last page)');
    e.loc.hash = '#/nope'; assert.ok(e.$('main[data-page=home]'), id + ' unknown route -> home');
    e.loc.hash = '#contact'; assert.ok(e.$('main[data-page=contact]'), id + ' a plain section link opens the page that holds it');
    e.loc.hash = '#home'; assert.ok(e.$('main[data-page=home]'));
    assert.equal(e.errors.length, 0, id + ' ' + e.errors.join('|'));
  }
});
t('multi-page: no section is ever lost or shown twice across pages (every visible section appears on exactly one page)', () => {
  for (const mode of ['shop', 'book', 'quote', 'none']) {
    const cfg = mkPro(mode, (p) => { p.setup.pages = 'pages'; }); const s = site(cfg); const want = s.sec.filter((x) => x !== 'hero' && !((x === 'catalog' && mode !== 'shop') || (x === 'book' && mode !== 'book') || (x === 'quote' && mode !== 'quote')));
    const e = boot(cfg); const found = []; for (const href of e.$$('.nl a').map((a) => a.getAttribute('href'))) { e.loc.hash = href; for (const id of want) if (e.$('main #' + id)) found.push(id); }
    assert.deepEqual([...found].sort(), [...want].sort(), mode + ' sections ' + found + ' vs ' + want); assert.equal(e.errors.length, 0);
  }
});
t('one-page sites are unchanged: same anchors, every section on one page, no page routes', () => {
  const e = boot(mkPro('shop')); assert.ok(e.$$('.nl a').every((a) => /^#[a-z]+$/.test(a.getAttribute('href')))); assert.ok(e.$('#about') && e.$('#catalog') && e.$('#contact') && e.$('.sl')); assert.ok(!e.$('main[data-page]') && !e.$('.pgn'));
});
t('a site with only one page of content falls back to one page (no lonely single-link nav)', () => {
  const cfg = mkPro('none', (p) => { p.setup.pages = 'pages'; p.setup.order = [{ id: 'about', show: true }]; }); const e = boot(cfg); assert.ok(!e.$('main[data-page]'), 'single page'); assert.ok(e.$('#about'));
});
t('layout style is applied as a body class, and an unknown value falls back to classic', () => {
  for (const lo of ['classic', 'split', 'editorial', 'center']) { const e = boot(mkPro('shop', (p) => { p.look.layout = lo; })); assert.ok(e.body.className.includes('lo-' + lo), lo + ' -> ' + e.body.className); }
  const raw = site(mkPro('shop')); raw.lo = 'evil"><x'; const e = makeEnv(HTML); e.sb.parent = { postMessage() {} }; const out = buildSite(mkPro('shop'), { mode: 'export', assetSrc: (i) => i }); e.doc.getElementById('site-data').textContent = JSON.stringify(raw);
  require('node:vm').runInContext(out.files.find((f) => f.name === 'js/core.js').text, e.ctx); require('node:vm').runInContext(out.files.find((f) => f.name === 'js/app.js').text, e.ctx); assert.ok(e.body.className.includes('lo-classic') && !e.body.className.includes('evil'));
});
t('spam guard: every form carries a hidden trap field; a filled trap or an instant submit is dropped, a human-speed one is accepted', () => {
  const cfg = mkPro('book', (p) => { p.booking.slots = '09:00, 10:00'; p.business.wa = '0700123456'; p.features.cloud = false; });
  const mk = () => { const e = boot(cfg, 'export'); return e; }; const key = (e) => 'se_' + cfg.pro.key + '_db'; const count = (e) => { const raw = e.localStorage.getItem(key(e)); return raw ? JSON.parse(raw).enquiries.length : 0; };
  let e = mk(); assert.ok(e.$$('.hpx').length >= 1, 'trap fields present'); assert.ok(e.$$('.fm').every((f) => f.querySelector('.hpx')));
  e.type(e.$('#ct_n'), 'Ann Bee'); e.type(e.$('#ct_p'), '0700123456'); e.type(e.$('#ct_m'), 'Hello there'); e.doc.fire('click', e.$('[data-act=contact]')); assert.equal(count(e), 0, 'instant submit is dropped');
  e = mk(); e.type(e.$('#ct_n'), 'Ann Bee'); e.type(e.$('#ct_p'), '0700123456'); e.type(e.$('#ct_m'), 'Hello there'); e.$$('.hpx')[0].value = 'http://spam'; e.click(e.$('[data-act=contact]')); assert.equal(count(e), 0, 'filled trap is dropped');
  e = mk(); e.type(e.$('#ct_n'), 'Ann Bee'); e.type(e.$('#ct_p'), '0700123456'); e.type(e.$('#ct_m'), 'Hello there'); e.click(e.$('[data-act=contact]')); assert.equal(count(e), 1, 'a real, human-speed message goes through');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('owner admin signs itself out after 10 idle minutes, and activity pushes that back', () => {
  const cfg = mkPro('shop'); const e = makeEnv(HTML); e.sb.parent = { postMessage() {} }; const timers = []; e.sb.setTimeout = (f, ms) => { timers.push({ f, ms }); return timers.length; }; e.sb.clearTimeout = (id) => { if (timers[id - 1]) timers[id - 1].dead = true; };
  const { files } = buildSite(cfg, { mode: 'export', assetSrc: (i) => i }); e.doc.getElementById('site-data').textContent = JSON.stringify(site(cfg, 'view')); const vm = require('node:vm');
  vm.runInContext(files.find((f) => f.name === 'js/core.js').text, e.ctx); vm.runInContext(files.find((f) => f.name === 'js/app.js').text, e.ctx);
  e.loc.hash = '#admin'; e.type(e.$('#pw'), 'demo'); e.click(e.$('[data-act=login]')); for (const x of timers.filter((x) => x.ms === 30 && !x.dead)) x.f(); assert.ok(!e.$('#pw') && e.$('.kp'), 'signed in');
  const idle = () => timers.filter((x) => x.ms === 600000 && !x.dead); assert.equal(idle().length, 1, 'one idle timer armed'); e.doc.fire('pointerdown', e.body); assert.equal(idle().length, 1, 'activity re-arms it, never stacks a second');
  idle()[0].f(); assert.ok(e.$('#pw'), 'back at the login screen'); assert.ok(/idle/.test((e.$('.toast') || { textContent: '' }).textContent), 'tells the owner why');
});
(async () => { let f = 0; for (const [n, fn] of queue) { try { await fn(); console.log('PASS ', n); } catch (err) { f++; console.log('FAIL ', n, '\n     ', (err.stack || err.message).split('\n').slice(0, 3).join('\n      ')); } } console.log(`${queue.length - f} passed, ${f} failed`); process.exit(f ? 1 : 0); })();
