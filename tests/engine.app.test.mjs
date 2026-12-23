// End-to-end tests: the REAL engine (core.js + app.js) running against a minimal DOM. Run: node tests/engine.app.test.mjs
import { createRequire } from 'node:module';
import assert from 'node:assert/strict';
const require = createRequire(import.meta.url);
const { makeEnv } = require('./dom.js'); const Core = require('../engine/core.js');
let pass = 0, failed = 0; const queue = []; const t = (name, fn) => queue.push([name, fn]);

const PASS = 'owner-pass-123';
const base = (over = {}) => ({ v: 1, key: 'k1', updatedAt: 1760000000000, mode: 'shop', cur: 'UGX', theme: 'auto', lang: 'en', sec: ['hero', 'about', 'services', 'catalog', 'gallery', 'testimonials', 'faq', 'book', 'quote', 'contact'],
  b: { name: 'Mama Pima Bakery', tag: 'Fresh daily', about: 'We bake.\n\nWith love.', phone: '0700123456', wa: '0700123456', email: 'hi@pima.ug', addr: 'Ndejje', hours: 'Mon–Sat 8–6', announce: 'Free delivery today', mono: 'MP' },
  hero: { fx: 'fade', auto: true, sec: 5, slides: [{ u: 'https://x.com/a.jpg', t: 'Fresh bread', s: 'Every morning', cta: 'Order now' }, { u: 'https://x.com/b.jpg', t: 'Custom cakes', s: 'For every party', cta: 'See cakes' }] },
  about: { eyebrow: 'Our story', title: 'About us', img: 'https://x.com/c.jpg', stats: [{ v: '10+', l: 'Years' }] },
  sv: { title: 'Services', items: [{ t: 'Wedding cakes', d: 'Tiered', p: 'from UGX 200,000' }, { t: 'Catering', d: 'Events' }] },
  cat: { title: 'Shop', intro: 'Order online', fee: 5000, promos: 'WELCOME10=10%\nSAVE5000=5000', pay: { mtn: '0770111222', mtnn: 'Pima', airtel: '0750111222', cash: true },
    products: [{ id: 'p1', name: 'Bread', category: 'Bakery', price: 4000, stock: 20, description: 'Soft', images: ['https://x.com/p1.jpg'] }, { id: 'p2', name: 'Cake', category: 'Cakes', price: 50000, stock: 2, images: [] }, { id: 'p3', name: 'Cookie', category: 'Bakery', price: 1000, stock: 0 }, { id: 'p4', name: 'Muffin', category: 'Bakery', price: 2500, stock: 9 }] },
  bk: { title: 'Book', slots: '09:00, 10:00, 14:00', ahead: 7, closed: [0], deposit: 'Wedding cakes=50000' },
  gal: { title: 'Gallery', items: [{ u: 'https://x.com/g1.jpg', c: 'One' }, { u: 'https://x.com/g2.jpg', c: 'Two' }, { u: 'https://x.com/g3.jpg' }] }, ts: { title: 'Reviews', items: [{ n: 'Ann', q: 'Great' }] }, faq: { title: 'FAQ', items: [{ q: 'Delivery?', a: 'Yes' }] },
  ct: { title: 'Contact' }, f: {}, adm: { h: Core.hashPass('k1', PASS) }, ep: '', ...over });
function boot(site, opts = {}, pre = {}) {   // `pre` = raw browser-storage entries present BEFORE the page loads (to simulate corruption)
  const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>', opts);
  for (const [k, v] of Object.entries(pre)) e.localStorage.setItem(k, v);
  e.doc.getElementById('site-data').textContent = JSON.stringify(site);
  e.load('core.js'); e.load('app.js'); return e;
}
const sheetText = (e) => { const o = e.$$('.ov'); return o.length ? o[o.length - 1].textContent : ''; };
const until = async (cond, ms = 5000) => { const end = Date.now() + ms; while (Date.now() < end) { if (cond()) return true; await new Promise((r) => setTimeout(r, 15)); } return false; };
const baseV2 = (over = {}) => base({ adm: { h: Core.loginHash(Core.stretch('k1', PASS, 2000)), v: 2, n: 2000 }, ...over });   // small work factor keeps the suite fast
const tab = (e, v) => e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === v));
const db = (e, k = 'orders') => JSON.parse(e.localStorage.getItem('se_k1_db') || '{}')[k] || [];

t('renders every enabled section, nav links, announcement, slider and product grid', (e = boot(base())) => {
  for (const id of ['home', 'about', 'services', 'catalog', 'gallery', 'testimonials', 'faq', 'contact']) assert.ok(e.doc.getElementById(id), 'section ' + id);
  assert.ok(!e.doc.getElementById('book') && !e.doc.getElementById('quote'), 'book/quote hidden in shop mode');
  assert.equal(e.$$('.slide').length, 2); assert.equal(e.$$('#grid .pc').length, 4); assert.ok(e.$('.ann').textContent.includes('Free delivery')); assert.equal(e.$$('.nl a').length, 7);
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('slider: next/prev/dots/pause work and wrap around', (e = boot(base())) => {
  const on = () => e.$$('.slide').findIndex((s) => s.classList.contains('on'));
  assert.equal(on(), 0); e.click(e.$('[data-act=next]')); assert.equal(on(), 1); e.click(e.$('[data-act=next]')); assert.equal(on(), 0); e.click(e.$('[data-act=prev]')); assert.equal(on(), 1);
  e.click(e.$$('[data-act=dot]')[0]); assert.equal(on(), 0); e.click(e.$('[data-act=pause]')); assert.ok(e.$('#pp').innerHTML.includes('M7 4.5')); assert.equal(e.errors.length, 0);
});
t('catalog: category chips, search, sort, sold-out, favourites', async (e = boot(base())) => {
  e.click(e.$$('.chip').find((c) => c.dataset.v === 'Cakes')); assert.equal(e.$$('#grid .pc').length, 1);
  e.click(e.$$('.chip').find((c) => c.dataset.v === 'All')); e.type(e.$('#q'), 'bre'); await e.sleep(200); assert.equal(e.$$('#grid .pc').length, 1); e.type(e.$('#q'), '');
  await e.sleep(200); e.type(e.$('#sort'), 'high'); assert.equal(e.$$('#grid h3')[0].textContent, 'Cake'); assert.ok(e.$$('#grid .tag').length === 1 && e.$$('#grid .tag')[0].textContent === 'Sold out');
  e.click(e.$('[data-act=fav][data-id=p1]')); assert.deepEqual(JSON.parse(e.localStorage.getItem('se_k1_fav')), ['p1']); e.click(e.$('[data-act=favonly]')); assert.equal(e.$$('#grid .pc').length, 1);
  e.type(e.$('#q'), 'zzzz'); await e.sleep(200); assert.ok(e.$('#grid .empty')); assert.equal(e.errors.length, 0);
});
t('product sheet opens, thumbnails switch, related items, Esc closes', (e = boot(base())) => {
  e.click(e.$('.pc[data-id=p1]')); assert.ok(sheetText(e).includes('Bread') && sheetText(e).includes('UGX 4,000')); assert.ok(e.$('.ov .ph'));
  e.click(e.$('.ov [data-act=add]')); assert.equal(e.$('#cartn').textContent, '1'); e.doc.fire('keydown', e.doc.body, { key: 'Escape' }); assert.ok(!e.$('.ov') || !e.$('.ov').classList.contains('open'), 'Esc closes sheet');
});
t('FULL SHOP JOURNEY: add → promo → delivery fee → validate → order → WhatsApp → track', async (e = boot(base())) => {
  e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('.pc[data-id=p4] [data-act=add]')); assert.equal(e.$('#cartn').textContent, '3');
  e.click(e.$('.pc[data-id=p3] [data-act=add]')); assert.equal(e.$('#cartn').textContent, '3', 'sold-out item rejected');
  e.click(e.$('[data-act=cart]')); assert.ok(sheetText(e).includes('Bread') && sheetText(e).includes('UGX 10,500'), 'subtotal 2×4000+2500');
  e.type(e.$('#ck_promo'), 'welcome10'); e.click(e.$('[data-act=promo]')); assert.ok(sheetText(e).includes('−UGX 1,050') && sheetText(e).includes('UGX 9,450'));
  e.click(e.$('[data-act=inc][data-id=p4]')); assert.ok(sheetText(e).includes('UGX 13,000'));
  e.click(e.$('[data-act=dec][data-id=p4]')); e.click(e.$('[data-act=dec][data-id=p4]')); assert.ok(!sheetText(e).includes('Muffin'), 'qty 0 removes row');
  e.type(e.$('#ck_dl'), 'delivery'); assert.ok(sheetText(e).includes('UGX 5,000'), 'delivery fee added');
  e.click(e.$('[data-act=place]')); assert.equal(db(e).length, 0, 'blocked: no name/phone/address'); e.type(e.$('#ck_name'), 'Ann'); e.type(e.$('#ck_phone'), '12'); e.click(e.$('[data-act=place]')); assert.equal(db(e).length, 0, 'bad phone blocked');
  e.type(e.$('#ck_phone'), '0700 555 666'); e.type(e.$('#ck_addr'), 'Ndejje, near the church'); e.type(e.$('#ck_pay'), 'mtn'); e.click(e.$('[data-act=place]'));
  const o = db(e)[0]; assert.ok(o && /^ORD-/.test(o.ref)); assert.equal(o.phone, '256700555666'); assert.equal(o.total, 8000 - 800 + 5000); assert.equal(o.items[0].q, 2); assert.equal(o.st, 'Pending');
  assert.ok(sheetText(e).includes('Order placed') && sheetText(e).includes('0770111222') && sheetText(e).includes(o.ref), 'payment instructions + ref');
  const wa = e.$$('.ov a.wa').pop().href; assert.ok(wa.startsWith('https://wa.me/256700123456?text=') && decodeURIComponent(wa).includes(o.ref) && decodeURIComponent(wa).includes('2 × Bread'));
  assert.equal(JSON.parse(e.localStorage.getItem('se_k1_cart')).length, 0, 'cart cleared'); assert.equal(e.$('#cartn').style.display, 'none');
  e.click(e.$('[data-act=track]')); e.type(e.$('#tr_r'), o.ref); e.type(e.$('#tr_p'), '0000'); e.click(e.$('[data-act=trackgo]')); assert.ok(!e.$('#tr_o').textContent.includes('Bread'), 'wrong phone → no data');
  e.type(e.$('#tr_p'), '0700555666'); e.click(e.$('[data-act=trackgo]')); assert.ok(e.$('#tr_o').textContent.includes('Pending') && e.$('#tr_o').textContent.includes('Bread'));
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('stock limits: cannot add more than available (Cake stock 2)', (e = boot(base())) => {
  for (let i = 0; i < 6; i++) e.click(e.$('.pc[data-id=p2] [data-act=add]')); assert.equal(e.$('#cartn').textContent, '2'); assert.equal(JSON.parse(e.localStorage.getItem('se_k1_cart'))[0].q, 2);
});
t('corrupted localStorage (cart/db/fav garbage) never crashes the site', (e) => {
  const mk = () => makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); e = mk();
  for (const k of ['cart', 'fav', 'db', 'own', 'lg', 'th', 'q']) e.localStorage.setItem('se_k1_' + k, '{{not json');
  e.doc.getElementById('site-data').textContent = JSON.stringify(base()); e.load('core.js'); e.load('app.js'); assert.equal(e.$$('#grid .pc').length, 4);
  const e2 = mk(); e2.localStorage.setItem('se_k1_cart', JSON.stringify([{ id: 'p1', q: 'x' }, null, 5, { id: 'zzz', q: 1 }, { id: 'p1', q: 1e9 }])); e2.localStorage.setItem('se_k1_db', JSON.stringify({ orders: 'nope', bookings: null }));
  e2.doc.getElementById('site-data').textContent = JSON.stringify(base()); e2.load('core.js'); e2.load('app.js'); assert.equal(e2.errors.length, 0, e2.errors.join('|')); assert.equal(e2.$('#cartn').textContent, '20', 'clamped to stock 20');
});
t('storage blocked entirely (private mode): site still works from memory', (e = boot(base(), { storageBlocked: true })) => {
  e.click(e.$('.pc[data-id=p1] [data-act=add]')); assert.equal(e.$('#cartn').textContent, '1'); assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('BOOKING mode: day strip, slots, validation, deposit, double-booking prevented', (e = boot(base({ mode: 'book' }))) => {
  assert.ok(e.doc.getElementById('book') && !e.doc.getElementById('catalog')); assert.ok(e.$$('#days button').length >= 5); assert.ok(!e.$$('#days small').some((s) => s.textContent === 'Sun'), 'closed Sundays hidden');
  e.click(e.$('[data-act=book]')); assert.equal(db(e, 'bookings').length, 0, 'needs name/phone/slot');
  const day = e.$$('#days button')[e.$$('#days button').length - 1]; e.click(day); e.click(e.$$('#slots button').find((b) => !('disabled' in b.attrs)));
  e.type(e.$('#bk_s'), 'Wedding cakes'); e.type(e.$('#bk_n'), 'Bob'); e.type(e.$('#bk_p'), '0700111222'); e.click(e.$('[data-act=book]'));
  const b = db(e, 'bookings')[0]; assert.ok(b && /^BKG-/.test(b.ref) && b.dep === 50000 && b.svc === 'Wedding cakes'); assert.ok(sheetText(e).includes('Deposit') && sheetText(e).includes('UGX 50,000'));
  e.click(e.$$('[data-act=close]').pop()); const taken = e.$$('#slots button').filter((x) => 'disabled' in x.attrs && x.textContent === b.time); assert.equal(taken.length, 1, 'booked slot now disabled'); assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('QUOTE mode + contact form + newsletter + enquiry validation', (e = boot(base({ mode: 'quote' }))) => {
  assert.ok(e.doc.getElementById('quote')); e.click(e.$('[data-act=quote]')); assert.equal(db(e, 'enquiries').length, 0);
  e.type(e.$('#qt_n'), 'Cy'); e.type(e.$('#qt_p'), 'cy@mail.com'); e.type(e.$('#qt_m'), 'Need 50 cupcakes'); e.click(e.$('[data-act=quote]')); assert.equal(db(e, 'enquiries')[0].kind, 'Quote'); e.click(e.$$('[data-act=close]').pop());
  e.type(e.$('#ct_n'), 'Di'); e.type(e.$('#ct_p'), '0700123123'); e.type(e.$('#ct_m'), 'Hello there'); e.click(e.$('[data-act=contact]')); assert.equal(db(e, 'enquiries').length, 2);
  e.type(e.$('#nl'), 'bad'); e.click(e.$('[data-act=news]')); assert.equal(db(e, 'subs').length, 0); e.type(e.$('#nl'), 'ok@x.co'); e.click(e.$('[data-act=news]')); e.click(e.$('[data-act=news]')); assert.deepEqual(db(e, 'subs'), ['ok@x.co']);
});
t('theme + language toggles persist and re-render', (e = boot(base())) => {
  e.click(e.$('[data-act=theme]')); assert.ok(['dark', 'light'].includes(e.doc.documentElement.getAttribute('data-theme'))); e.click(e.$('[data-act=lang]')); assert.ok(e.$('.nl').textContent.includes('Duka'), 'Swahili nav');
  assert.equal(e.doc.documentElement.attrs.lang, 'sw'); assert.equal(JSON.parse(e.localStorage.getItem('se_k1_lg')), 'sw');
});
t('lightbox: open from gallery, next/prev wrap, close', (e = boot(base())) => {
  e.click(e.$$('.mas figure')[0]); assert.ok(e.$('.lb img').attrs.src.includes('g1')); e.click(e.$('[data-act=lbn]')); assert.ok(e.$('.lb img').attrs.src.includes('g2')); e.click(e.$('[data-act=lbp]')); e.click(e.$('[data-act=lbp]')); assert.ok(e.$('.lb img').attrs.src.includes('g3'));
  e.doc.fire('keydown', e.doc.body, { key: 'ArrowRight' }); assert.ok(e.$('.lb img').attrs.src.includes('g1')); e.click(e.$('[data-act=lbx]')); assert.ok(e.$('.lb') === null);
});
t('product WITHOUT pictures: tapping its image area is harmless (no lightbox, no error)', (e = boot(base())) => {
  e.click(e.$('.pc[data-id=p2]')); e.click(e.$('.ov [data-act=plb]')); assert.ok(e.$('.lb') === null); assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('A picture that fails to load is hidden by ONE capturing listener (no inline onerror attribute anywhere — required for a strict CSP)', (e = boot(base())) => {
  const imgs = e.doc.documentElement.all('img'); assert.ok(imgs.length >= 3, 'fixture has pictures'); assert.ok(!e.doc.documentElement.all('*').some((n) => Object.keys(n.attrs).some((k) => /^on/.test(k))), 'no on* attribute anywhere on the page');
  for (const img of imgs) assert.notEqual(img.style.display, 'none'); e.doc.fire('error', imgs[0]); assert.equal(imgs[0].style.display, 'none', 'the broken picture is hidden'); assert.notEqual(imgs[1].style.display, 'none', 'others are untouched');
  const p = e.doc.createElement('p'); e.doc.fire('error', p); e.doc.fire('error', e.doc.body); assert.equal(e.errors.length, 0, 'non-image error events are ignored safely');
});
t('DIALOGS: focus is trapped inside (Tab / Shift+Tab wrap), the page behind is hidden from screen readers, and both are undone on close', (e = boot(base())) => {
  const tabk = (shift) => e.doc.fire('keydown', e.doc.body, { key: 'Tab', shiftKey: !!shift }); const inside = (box) => box.contains(e.doc.activeElement);
  assert.ok(!e.$('#app').hasAttribute('aria-hidden')); e.click(e.$('.pc[data-id=p1]')); const box = e.$$('.ov').pop(); assert.equal(e.$('#app').getAttribute('aria-hidden'), 'true', 'page hidden from screen readers');
  const f = box.all('a[href], button:not([disabled]), input, select, textarea'); assert.ok(f.length >= 3); f[f.length - 1].focus(); tabk(); assert.equal(e.doc.activeElement, f[0], 'Tab on the last control wraps to the first');
  f[0].focus(); tabk(true); assert.equal(e.doc.activeElement, f[f.length - 1], 'Shift+Tab on the first wraps to the last'); e.doc.body.focus(); tabk(); assert.ok(inside(box), 'focus that escaped is pulled back in');
  e.doc.fire('keydown', e.doc.body, { key: 'Escape' }); assert.ok(!e.$('#app').hasAttribute('aria-hidden'), 'restored after closing');
  e.click(e.$$('.mas figure')[0]); const lb = e.$('.lb'); assert.equal(e.$('#app').getAttribute('aria-hidden'), 'true'); assert.ok(inside(lb), 'lightbox takes focus'); const lf = lb.all('button'); lf[lf.length - 1].focus(); tabk(); assert.equal(e.doc.activeElement, lf[0]); e.click(e.$('[data-act=lbx]')); assert.ok(!e.$('#app').hasAttribute('aria-hidden'));
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('ADMIN shows what the owner needs to FULFIL an order: delivery address, payment method, promo code, customer note — and the booking note', (e = boot(base())) => {
  e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); e.type(e.$('#ck_promo'), 'welcome10'); e.click(e.$('[data-act=promo]')); e.type(e.$('#ck_name'), 'Ann Ouma'); e.type(e.$('#ck_phone'), '0700555666'); e.type(e.$('#ck_dl'), 'delivery'); e.type(e.$('#ck_addr'), 'Plot 7, Ndejje Road, near the church'); e.type(e.$('#ck_pay'), 'airtel'); e.type(e.$('#ck_note'), 'Please call when you arrive'); e.click(e.$('[data-act=place]')); e.click(e.$$('[data-act=close]').pop());
  e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); tab(e, 'ord'); const txt = e.$('.am').textContent;
  for (const must of ['Deliver to:', 'Plot 7, Ndejje Road, near the church', 'Airtel Money', 'WELCOME10', 'Please call when you arrive']) assert.ok(txt.includes(must), 'order card is missing: ' + must);
  e.click(e.$('[data-act=rcpt]')); assert.ok(sheetText(e).includes('Plot 7, Ndejje Road') && sheetText(e).includes('Airtel Money'), 'receipt carries them too');
  const b = boot(base({ mode: 'book' })); b.type(b.$('#bk_s'), 'Haircut'); b.click(b.$$('#slots button').find((x) => !('disabled' in x.attrs))); b.type(b.$('#bk_n'), 'Bob Okello'); b.type(b.$('#bk_p'), '0700111222'); b.type(b.$('#bk_m'), 'Allergic to latex gloves'); b.click(b.$('[data-act=book]')); b.click(b.$$('[data-act=close]').pop());
  b.loc.hash = '#admin'; b.type(b.$('#pw'), PASS); b.click(b.$('[data-act=login]')); tab(b, 'bk'); assert.ok(b.$('.am').textContent.includes('Allergic to latex gloves'), 'booking note shown'); assert.equal(e.errors.length + b.errors.length, 0);
});
t('ADMIN: delete an order / a booking (with confirmation) — gone from the list and from storage; Cancel keeps it', async () => {
  let e = boot(base()); e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); e.type(e.$('#ck_name'), 'Ann Ouma'); e.type(e.$('#ck_phone'), '0700555666'); e.click(e.$('[data-act=place]')); e.click(e.$$('[data-act=close]').pop());
  e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); tab(e, 'ord'); assert.equal(db(e).length, 1);
  e.click(e.$('[data-act=odel]')); assert.ok(sheetText(e).includes('Delete this order permanently')); e.click(e.$$('[data-act=close]').pop()); assert.equal(db(e).length, 1, 'Cancel keeps it');
  e.click(e.$('[data-act=odel]')); e.click(e.$('[data-act=yes]')); assert.equal(db(e).length, 0, 'gone from storage'); assert.ok(!e.$('.am').textContent.includes('Ann Ouma'), 'gone from the list');
  e = boot(base({ mode: 'book' })); e.type(e.$('#bk_s'), 'Wedding cakes'); e.click(e.$$('#slots button').find((b) => !('disabled' in b.attrs))); e.type(e.$('#bk_n'), 'Bob'); e.type(e.$('#bk_p'), '0700111222'); e.click(e.$('[data-act=book]')); e.click(e.$$('[data-act=close]').pop());
  e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); tab(e, 'bk'); assert.equal(db(e, 'bookings').length, 1); e.click(e.$('[data-act=bdel]')); assert.ok(sheetText(e).includes('time slot becomes free')); e.click(e.$('[data-act=yes]')); assert.equal(db(e, 'bookings').length, 0);
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('ADMIN: passcode change enforces strength (weak refused with a reason, nothing changes); a strong one works AND upgrades the site to the stretched scheme', async (e = boot(base())) => {
  e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); tab(e, 'sec');
  for (const [weak, why] of [['short1', /at least 10/], ['1234567890', /digits/], ['mamapima-2026', /business name/], ['Password123!x', /common/]]) { e.type(e.$('#pw1'), weak); e.click(e.$('[data-act=pw]')); assert.match(e.$('.toast').textContent, why, weak); }
  assert.equal(JSON.parse(e.localStorage.getItem('se_k1_own') || 'null'), null, 'refused attempts changed nothing');
  e.click(e.$('[data-act=logout]')); e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); assert.ok(!e.$('#pw') && e.$('.am'), 'a legacy site still signs in synchronously with the old passcode');
  tab(e, 'sec'); e.type(e.$('#pw1'), 'tiger-lamp-84!x'); e.type(e.$('#pw2'), 'tiger-lamp-84!y'); e.click(e.$('[data-act=pw]')); assert.match(e.$('.toast').textContent, /do not match/, 'a typo in the confirmation is caught'); e.type(e.$('#pw2'), 'tiger-lamp-84!x'); e.click(e.$('[data-act=pw]')); assert.match(e.$('.toast').textContent, /changed/);
  const adm = JSON.parse(e.localStorage.getItem('se_k1_own')).patch.adm; assert.equal(adm.v, 2, 'upgraded to the stretched scheme'); assert.equal(adm.n, Core.PBKDF2_N); assert.match(adm.h, /^[0-9a-f]{64}$/); assert.equal(adm.h, Core.loginHash(Core.stretch('k1', 'tiger-lamp-84!x')), 'the stored value is the stretched verifier (never the passcode, never the legacy hash)'); assert.notEqual(adm.h, Core.hashPass('k1', 'tiger-lamp-84!x'));
  e.click(e.$('[data-act=logout]')); e.loc.hash = '#admin'; e.type(e.$('#pw'), 'tiger-lamp-84!x'); e.click(e.$('[data-act=login]')); assert.equal(e.$('[data-act=login]').textContent, 'Checking…'); assert.ok(await until(() => e.$('.am')), 'the new strong passcode opens the admin (after the slow check)');
  e.click(e.$('[data-act=logout]')); e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); await e.sleep(900); assert.ok(e.$('#pw') && !e.$('.am'), 'the OLD passcode no longer works');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('OWNER ADMIN LISTS: search by name/phone/item/reference, status chips with counts, "N of M shown", CSV of exactly what is shown, filters survive a refresh, enquiry delete has Undo', async () => {
  const at = Date.now(), mkO = (ref, name, phone, st, item) => ({ ref, at, name, phone, items: [{ q: 1, n: item, p: 1000 }], total: 1000, st, dl: 'pickup', pay: 'mtn' });
  const seed = { orders: [mkO('ORD-1', 'Ann Ouma', '0700111111', 'Pending', 'Bread'), mkO('ORD-2', 'Bob Okello', '0700222222', 'Paid', 'Cake'), mkO('ORD-3', 'Cara Nabirye', '0700333333', 'Pending', 'Cake')], bookings: [], enquiries: [{ ref: 'ENQ-1', at, name: 'Dan Mugisha', contact: '0700444444', kind: 'quote', msg: 'Wedding cake for 80 guests', st: 'New' }, { ref: 'ENQ-2', at: at - 5, name: 'Eve Atim', contact: 'eve@x.ug', kind: 'contact', msg: 'Opening hours?', st: 'Done' }], subs: [], visits: {} };
  const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); e.doc.getElementById('site-data').textContent = JSON.stringify(base()); e.localStorage.setItem('se_k1_db', JSON.stringify(seed)); e.load('core.js'); e.load('app.js');
  e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); tab(e, 'ord');
  const shown = () => e.$$('#alist .cd').map((c) => c.textContent.match(/ORD-\d/)[0]);
  assert.deepEqual(shown().sort(), ['ORD-1', 'ORD-2', 'ORD-3']); assert.match(e.$('#acount').textContent, /3 records/); const chip = (v) => e.$$('#achips .chip').find((c) => c.dataset.v === v);
  assert.match(chip('').textContent, /All\s*3/); assert.match(chip('Pending').textContent, /2/); assert.match(chip('Paid').textContent, /1/); assert.ok(!chip('Delivered'), 'statuses nobody has are not offered as chips');
  e.type(e.$('.aq'), 'cake'); assert.deepEqual(shown().sort(), ['ORD-2', 'ORD-3'], 'search matches an item name'); assert.match(e.$('#acount').textContent, /2 of 3 shown/);
  e.click(chip('Pending')); assert.deepEqual(shown(), ['ORD-3'], 'search and status combine'); e.type(e.$('.aq'), '0700222222'); assert.match(e.$('#alist').textContent, /Nothing matches/, 'an empty result says so'); e.type(e.$('.aq'), 'bob'); assert.match(e.$('#alist').textContent, /Nothing matches/, 'Bob is Paid, so the Pending filter hides him');
  e.type(e.$('.aq'), '0700111111'); e.click(chip('')); assert.deepEqual(shown(), ['ORD-1'], 'search by phone; the All chip clears only the status');
  let saved; e.sb.URL = { createObjectURL: (b) => { saved = b; return 'blob:x'; }, revokeObjectURL() {} }; assert.match(e.$('[data-act=csv]').textContent, /shown/, 'the CSV button says it exports the filtered view'); e.click(e.$('[data-act=csv]')); const csv = await saved.text(); assert.ok(csv.includes('ORD-1') && !csv.includes('ORD-2') && !csv.includes('ORD-3'), 'CSV holds exactly the rows shown');
  e.type(e.$('.aq'), ''); e.click(e.$('[data-act=csv]')); const all = await saved.text(); assert.ok(all.includes('ORD-1') && all.includes('ORD-2') && all.includes('ORD-3'), 'unfiltered CSV holds everything');
  e.type(e.$('.aq'), 'bob'); tab(e, 'dash'); tab(e, 'ord'); assert.equal(e.$('.aq').value, 'bob'); assert.deepEqual(shown(), ['ORD-2'], 'the filter is still there after switching tabs');
  tab(e, 'enq'); assert.equal(e.$$('#alist .cd').length, 2); e.type(e.$('.aq'), 'wedding'); assert.equal(e.$$('#alist .cd').length, 1); e.type(e.$('.aq'), ''); e.click(e.$$('#achips .chip').find((c) => c.dataset.v === 'Done')); assert.equal(e.$$('#alist .cd').length, 1, 'enquiry status filter');
  e.click(e.$$('#achips .chip').find((c) => c.dataset.v === '')); e.click(e.$$('[data-act=edel]')[0]); assert.equal(e.$$('#alist .cd').length, 1, 'enquiry deleted at once'); assert.ok(/Undo/.test(e.$('.toast').textContent)); e.click(e.$('[data-act=undo]')); assert.equal(e.$$('#alist .cd').length, 2, 'Undo restores it'); assert.equal(db(e, 'enquiries').length, 2, 'and storage still has it');
  e.click(e.$$('[data-act=edel]')[0]); e.sb.fire('pagehide'); assert.equal(db(e, 'enquiries').length, 1, 'leaving the page commits the delete');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('SIGN-IN EXPERIENCE: wrong-attempt countdown, pauses that get longer, show/hide, caps-lock hint, live strength meter, older-protection nudge', async () => {
  const attempt = async (e, pw) => { e.loc.hash = '#admin'; e.type(e.$('#pw'), pw); e.click(e.$('[data-act=login]')); await e.sleep(260); return !!e.$('.am'); };
  let e = boot(baseV2()); e.loc.hash = '#admin'; assert.ok(e.$('#lgmsg') && e.$('[data-act=peek]'), 'login has an inline message area and a show/hide button');
  e.type(e.$('#pw'), ''); e.click(e.$('[data-act=login]')); await e.sleep(60); assert.match(e.$('#lgmsg').textContent, /Type your passcode/, 'empty passcode gets a clear message'); assert.equal(e.$('[data-act=login]').textContent, 'Sign in', 'the button is not left saying Checking');
  await attempt(e, 'wrong-passcode-1'); assert.match(e.$('#lgmsg').textContent, /4 tries left/); await attempt(e, 'wrong-passcode-2'); assert.match(e.$('#lgmsg').textContent, /3 tries left/);
  for (let i = 3; i <= 5; i++) await attempt(e, 'wrong-passcode-' + i); assert.match(e.$('#lgmsg').textContent, /Locked for 30 seconds/, 'the 5th wrong passcode starts a pause and says how long');
  let lk = JSON.parse(e.localStorage.getItem('se_k1_lk')); assert.equal(lk.k, 1); lk.t = 1; e.localStorage.setItem('se_k1_lk', JSON.stringify(lk));   // pretend the pause ended
  for (let i = 0; i < 5; i++) await attempt(e, 'wrong-passcode-x' + i); assert.match(e.$('#lgmsg').textContent, /Locked for 2 minutes/, 'a second run of wrong guesses earns a LONGER pause'); assert.equal(JSON.parse(e.localStorage.getItem('se_k1_lk')).k, 2);
  e = boot(baseV2()); e.loc.hash = '#admin'; const pw = e.$('#pw'), peek = e.$('[data-act=peek]'); assert.equal(pw.getAttribute('type'), 'password'); e.click(peek); assert.equal(e.$('#pw').getAttribute('type'), 'text', 'show'); assert.equal(peek.getAttribute('aria-pressed'), 'true'); e.click(peek); assert.equal(e.$('#pw').getAttribute('type'), 'password', 'hide again');
  e.doc.fire('keydown', e.$('#pw'), { key: 'a', getModifierState: (k) => k === 'CapsLock' }); assert.ok(!e.$('#capw').hasAttribute('hidden'), 'caps lock hint shows'); e.doc.fire('keydown', e.$('#pw'), { key: 'a', getModifierState: () => false }); assert.ok(e.$('#capw').hasAttribute('hidden'), 'and goes away');
  e = boot(baseV2()); assert.ok(await attempt(e, PASS)); assert.ok(!/older protection/.test(e.$('.am').textContent), 'a site on the stronger scheme shows no upgrade nudge');
  tab(e, 'sec'); const type = (v) => e.type(e.$('#pw1'), v); type(''); assert.equal(e.$('#pm .pm').dataset.n, '0'); type('short'); assert.equal(e.$('#pm .pm').dataset.n, '1'); assert.match(e.$('#pm').textContent, /Weak.*at least 10/); type('tiger-lamp-84!x'); assert.equal(e.$('#pm .pm').dataset.n, '3'); type('river maple stone lantern 84'); assert.equal(e.$('#pm .pm').dataset.n, '4'); assert.match(e.$('#pm').textContent, /Strong/);
  e = boot(base()); e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); await e.sleep(60); assert.ok(/older protection/.test(e.$('.am').textContent), 'an older-scheme site gets a nudge'); e.click(e.$('[data-act=tosec]')); assert.ok(e.$('#pw2') && /older passcode protection/.test(e.$('.am').textContent), 'the nudge opens the passcode change');
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('STRETCHED SITE (v2): right passcode opens the admin after a visible "Checking…"; wrong, empty, the published hash, and the master key are all refused; lockout still applies', async () => {
  const mk = () => boot(baseV2()); const attempt = async (e, pw) => { e.loc.hash = '#admin'; e.type(e.$('#pw'), pw); e.click(e.$('[data-act=login]')); assert.equal(e.$('[data-act=login]').textContent, 'Checking…'); await e.sleep(250); return !!e.$('.am'); };
  let e = mk(); assert.ok(await attempt(e, PASS), 'right passcode'); assert.ok(e.$('.kp'), 'lands on the dashboard');
  const pub = baseV2().adm.h; for (const [label, pw] of [['wrong', 'wrong-passcode-1'], ['near-miss', PASS + 'x'], ['empty', ''], ['the published hash', pub], ['the master key', Core.stretch('k1', PASS, 2000)], ['the legacy-scheme hash of the right passcode', Core.hashPass('k1', PASS)]]) { e = mk(); assert.ok(!(await attempt(e, pw)), label + ' must be refused'); }
  e = mk(); for (let i = 0; i < 5; i++) await attempt(e, 'wrong-passcode-' + i); await e.sleep(100); e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); await e.sleep(250); assert.ok(!e.$('.am'), 'after 5 wrong attempts even the right passcode is refused for 30 s'); assert.match(e.$('#lgmsg').textContent, /Try again in/);
  assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('STRETCHED SITE: the work factor n is clamped (a tampered n=1 cannot make guessing cheap on a visitor-facing page; a huge n cannot freeze the browser)', async () => {
  const weak = base({ adm: { h: Core.loginHash(Core.stretch('k1', PASS, 1)), v: 2, n: 1 } }); const e = boot(weak); e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); await e.sleep(250); assert.ok(!e.$('.am'), 'n=1 is raised to the minimum (1,000), so a hash made with n=1 no longer verifies');
  const ok1 = boot(base({ adm: { h: Core.loginHash(Core.stretch('k1', PASS, 1000)), v: 2, n: 5 } })); ok1.loc.hash = '#admin'; ok1.type(ok1.$('#pw'), PASS); ok1.click(ok1.$('[data-act=login]')); await ok1.sleep(250); assert.ok(ok1.$('.am'), 'n below the minimum is treated as exactly the minimum');
});
t('BOOKING works at EVERY hour of the day (some, all or none of today\'s slots may have passed): the form offers a bookable slot and a booking can be completed', () => {
  // slots 09:00, 10:00, 14:00; no closed weekdays, so the test means the same on every day of the week (the default fixture closes Sundays)
  const fixture = base({ mode: 'book', bk: { title: 'Book', slots: '09:00, 10:00, 14:00', ahead: 7, closed: [], deposit: 'Wedding cakes=50000' } });
  for (const h of [0, 5, 9, 10, 11, 13, 14, 15, 18, 23]) {
    const at = new Date(); at.setHours(h, 30, 0, 0); const e = boot(fixture, { now: at.getTime() });
    const free = e.$$('#slots button').find((b) => !('disabled' in b.attrs)); assert.ok(free, `${h}:30 — no bookable slot offered (days: ${e.$$('#days button').map((b) => b.dataset.v).join(',')})`);
    if (h === 9) assert.ok(e.$$('#slots button').find((b) => b.textContent === '09:00' && 'disabled' in b.attrs), '09:00 is already past at 09:30 → disabled');
    e.click(free); e.type(e.$('#bk_s'), 'Haircut'); e.type(e.$('#bk_n'), 'Bob Okello'); e.type(e.$('#bk_p'), '0700111222'); e.click(e.$('[data-act=book]'));
    assert.equal(db(e, 'bookings').length, 1, `${h}:30 — booking not saved`); assert.ok(!Core.slotPast(db(e, 'bookings')[0].date, db(e, 'bookings')[0].time, at), `${h}:30 — booked a slot that is already in the past`); assert.equal(e.errors.length, 0, e.errors.join('|'));
  }
});
t('BOOKING: a day with no bookable time left (today, after the last slot) is not offered — the form opens on the first day that has one', () => {
  const e = boot(base({ mode: 'book', bk: { title: 'Book', slots: '00:01', ahead: 7, closed: [], deposit: '' } })); const tomorrow = Core.dateKey(new Date(Date.now() + 864e5)); const keys = e.$$('#days button').map((b) => b.dataset.v);
  assert.ok(!keys.includes(Core.dateKey(new Date())), "today's only slot (00:01) has passed → today is not offered"); assert.equal(keys[0], tomorrow); assert.ok(e.$$('#slots button').some((b) => !('disabled' in b.attrs)), 'the default day has a bookable slot');
  const e2 = boot(base({ mode: 'book', bk: { title: 'Book', slots: '', ahead: 5, closed: [], deposit: '' } })); assert.ok(e2.$$('#days button').length >= 1, 'no slots configured → days still shown (nothing to filter)'); assert.equal(e.errors.length + e2.errors.length, 0);
});
t('OWNER ADMIN: lockout, login, dashboard, product CRUD → public site, order status, CSV, settings, publish, passcode change, backup/restore, reset', async (e = boot(base())) => {
  e.loc.hash = '#admin'; assert.ok(e.$('#pw'), 'login screen');
  for (let i = 0; i < 5; i++) { e.type(e.$('#pw'), 'wrong' + i); e.click(e.$('[data-act=login]')); } e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); assert.ok(e.$('#pw'), 'correct passcode REJECTED during 30s lockout');
  e.localStorage.setItem('se_k1_lk', JSON.stringify({ n: 0, t: 0 })); e.click(e.$('[data-act=login]')); assert.ok(e.$('.kp'), 'dashboard after login');
  e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'prod')); e.click(e.$('[data-act=pnew]')); e.type(e.$('#pf_n'), 'Donut <b>X</b>'); e.type(e.$('#pf_c'), 'Bakery'); e.type(e.$('#pf_p'), '1500'); e.type(e.$('#pf_s'), '12'); e.type(e.$('#pf_i'), 'https://x.com/d.jpg'); e.click(e.$('[data-act=psave]'));
  assert.ok(e.$('.am').textContent.includes('Donut'), 'listed in admin'); e.loc.hash = '#home'; assert.equal(e.$$('#grid .pc').length, 5, 'new product visible on public site'); assert.ok(e.$$('#grid h3').some((h) => h.textContent === 'Donut <b>X</b>'), 'name shown as TEXT, not markup');
  e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); e.type(e.$('#ck_name'), '=cmd|calc'); e.type(e.$('#ck_phone'), '0700999888'); e.click(e.$('[data-act=place]')); e.click(e.$$('[data-act=close]').pop());
  e.loc.hash = '#admin'; e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'ord')); assert.ok(e.$('.am').textContent.includes('=cmd|calc')); e.type(e.$('.am select[data-ch=ostat]'), 'Paid'); assert.equal(db(e)[0].st, 'Paid');
  e.click(e.$('[data-act=rcpt]')); assert.ok(sheetText(e).includes('Total')); e.click(e.$('[data-act=print]')); assert.equal(e.sb.printed, 1); e.click(e.$$('[data-act=close]').pop());
  e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'set')); e.type(e.$('#s_name'), 'Pima & Sons'); e.type(e.$('#s_fee'), '7000'); e.click(e.$('[data-act=sset]')); e.loc.hash = '#home'; assert.ok(e.$('.logo').textContent.includes('Pima'));
  e.loc.hash = '#admin'; e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'set')); let published; e.sb.URL = { createObjectURL: (b) => { published = b; return 'blob:x'; }, revokeObjectURL() {} }; e.click(e.$('[data-act=publish]'));
  const pub = JSON.parse(await published.text()); assert.ok(pub.updatedAt > 1760000000000 && pub.b.name === 'Pima & Sons' && pub.cat.products.length === 5 && !('preview' in pub), 'published file carries edits');
  e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'sec')); e.type(e.$('#pw1'), 'short'); e.click(e.$('[data-act=pw]')); e.type(e.$('#pw1'), 'a-better-passcode'); e.type(e.$('#pw2'), 'a-better-passcode'); e.click(e.$('[data-act=pw]'));
  e.click(e.$('[data-act=logout]')); e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); await e.sleep(900); assert.ok(e.$('#pw') && !e.$('.am'), 'old passcode no longer works'); e.type(e.$('#pw'), 'a-better-passcode'); e.click(e.$('[data-act=login]')); assert.ok(await until(() => !e.$('#pw') && e.$('.am')), 'new passcode works (stretched, so the check takes a moment)');
  e.click(e.$$('.sb [data-act=at]').find((b) => b.dataset.v === 'sec')); e.click(e.$('[data-act=bkx]')); assert.equal(e.errors.length, 0, e.errors.join('|'));
});
t('published site-data.json (newer) overrides embedded content; stale local edits are dropped', async () => {
  const pub = base(); pub.updatedAt = 1770000000000; pub.b.name = 'Published Name'; pub.cat.products = [{ id: 'z1', name: 'Only', price: 100, stock: 5, category: 'X' }];
  const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>', { protocol: 'https:', fetch: async () => ({ ok: true, json: async () => pub }) });
  e.localStorage.setItem('se_k1_own', JSON.stringify({ at: 1765000000000, patch: { b: { name: 'Stale local edit' } } })); e.doc.getElementById('site-data').textContent = JSON.stringify(base()); e.load('core.js'); e.load('app.js');
  await e.sleep(60); assert.ok(e.$('.logo').textContent.includes('Published Name'), 'published wins over older local edit'); assert.equal(e.$$('#grid .pc').length, 1);
  const bad = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>', { protocol: 'https:', fetch: async () => ({ ok: true, json: async () => ({ key: 'OTHER', updatedAt: 9e15 }) }) }); bad.doc.getElementById('site-data').textContent = JSON.stringify(base()); bad.load('core.js'); bad.load('app.js'); await bad.sleep(60); assert.equal(bad.$$('#grid .pc').length, 4, 'foreign/invalid published file ignored');
});
t('order delivery to an https endpoint: sent, retried on failure, dropped after 5 failures', async () => {
  const calls = []; let ok = false; const e = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>', { protocol: 'https:', fetch: async (u, o) => { if (u === 'site-data.json') return { ok: false }; calls.push(JSON.parse(o.body)); return { ok }; } });
  e.doc.getElementById('site-data').textContent = JSON.stringify(base({ ep: 'https://formspree.io/f/abc' })); e.load('core.js'); e.load('app.js');
  e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); e.type(e.$('#ck_name'), 'Ann'); e.type(e.$('#ck_phone'), '0700555666'); e.click(e.$('[data-act=place]')); await e.sleep(30);
  assert.equal(calls[0].kind, 'order'); assert.equal(calls[0].site, 'Mama Pima Bakery'); assert.equal(JSON.parse(e.localStorage.getItem('se_k1_q')).length, 1, 'kept for retry'); ok = true; e.sb.fire('online'); await e.sleep(30); assert.equal(JSON.parse(e.localStorage.getItem('se_k1_q')).length, 0, 'delivered after retry');
  const http = makeEnv('<div id="app"></div><script type="application/json" id="site-data"></script>'); http.doc.getElementById('site-data').textContent = JSON.stringify(base({ ep: 'http://insecure.example/x' })); http.load('core.js'); http.load('app.js'); http.click(http.$('.pc[data-id=p1] [data-act=add]')); http.click(http.$('[data-act=cart]')); http.type(http.$('#ck_name'), 'Ann'); http.type(http.$('#ck_phone'), '0700555666'); http.click(http.$('[data-act=place]')); assert.equal(http.localStorage.getItem('se_k1_q'), null, 'insecure endpoint never used');
});
t('XSS: hostile content in EVERY field stays inert text', (e) => {
  const X = '"><img src=x onerror=alert(1)><script>alert(2)</script>', site = base(); site.b.name = X; site.b.tag = X; site.b.announce = X; site.hero.slides[0].t = X; site.cat.products[0].name = X; site.cat.products[0].description = X; site.cat.products[0].category = X; site.sv.items[0].t = X; site.gal.items[0].c = X; site.faq.items[0].q = X; site.ts.items[0].q = X;
  site.cat.products[0].images = ['javascript:alert(1)', 'https://x.com/a" onerror="alert(3)', '//evil.com/x.png']; site.hero.slides[0].u = 'javascript:alert(1)'; site.hero.slides[0].link = 'javascript:alert(4)';
  e = boot(site); e.click(e.$('.pc[data-id=p1]'));
  const all = e.doc.documentElement.all('*'); const bad = all.filter((n) => /^(script|iframe|object|embed)$/.test(n.tag) && n.parent && n.parent.attrs.id !== undefined || ('onerror' in n.attrs && !/^this\.style\.display='none'$/.test(n.attrs.onerror)) || Object.keys(n.attrs).some((k) => /^on/.test(k) && k !== 'onerror'));
  assert.equal(bad.length, 0, 'unexpected active content: ' + bad.map((n) => n.tag + JSON.stringify(n.attrs).slice(0, 80)).join(' | '));
  assert.ok(!e.doc.documentElement.all('img').some((i) => /javascript:|evil\.com|onerror/.test(i.attrs.src || '')), 'dangerous image URLs dropped');
  assert.ok(!e.doc.documentElement.all('a').some((a) => /^javascript:/i.test(a.attrs.href || '')), 'no javascript: links');
});
t('PERFORMANCE: 3,000 products render and filter fast', async () => {
  const site = base(); site.cat.products = Array.from({ length: 3000 }, (_, i) => ({ id: 'q' + i, name: 'Product ' + i, category: 'Cat' + (i % 12), price: 1000 + i, stock: 10, description: 'lorem '.repeat(20), images: ['https://x.com/' + i + '.jpg'] }));
  let s = Date.now(); const e = boot(site); const bootMs = Date.now() - s; assert.equal(e.$$('#grid .pc').length, 3000);
  s = Date.now(); e.click(e.$$('.chip')[3]); const chipMs = Date.now() - s; s = Date.now(); e.type(e.$('#q'), 'product 29'); await e.sleep(200); const searchMs = Date.now() - s - 200;
  assert.ok(bootMs < 4000 && chipMs < 1500 && searchMs < 1500, `slow: boot ${bootMs} chip ${chipMs} search ${searchMs}`); console.log(`      (boot ${bootMs}ms · chip ${chipMs}ms · search ${searchMs}ms for 3,000 products)`); assert.equal(e.errors.length, 0);
});
t('FUZZ: 6,000 random clicks/inputs/changes across public site + admin never throw', async () => {
  const e = boot(base({ mode: 'shop' })); const words = ['', 'x', '0700123456', '<script>', '=1+1', '9999999999', '-5', 'WELCOME10', 'Ann', '\u0000', 'a'.repeat(3000)];
  const R = (n) => Math.floor(Math.random() * n); let admin = false;
  for (let i = 0; i < 6000; i++) {
    if (i === 3000) { e.localStorage.setItem('se_k1_lk', '{"n":0,"t":0}'); e.loc.hash = '#admin'; if (e.$('#pw')) { e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]')); } admin = true; }
    const acts = e.$$('[data-act]'); const inputs = e.$$('input, textarea, select');
    try { const r = R(10); if (r < 6 && acts.length) { const a = acts[R(acts.length)]; if (!/^(reset|publish|bkx|csv|print|logout|yes)$/.test(a.dataset.act) || R(40) === 0) e.click(a); } else if (inputs.length) { const n = inputs[R(inputs.length)]; if (n.attrs.type !== 'file') e.type(n, words[R(words.length)]); } else if (r === 9) e.doc.fire('keydown', e.doc.body, { key: ['Escape', 'ArrowLeft', 'ArrowRight', 'Enter'][R(4)] }); } catch (x) { assert.fail('iteration ' + i + ' threw: ' + x.stack); }
    if (i % 1500 === 0 && admin) { e.loc.hash = '#home'; e.loc.hash = '#admin'; }
  }
  assert.equal(e.errors.length, 0, 'engine reported errors: ' + e.errors.slice(0, 3).join(' | '));
});
t('CORRUPT BROWSER STORAGE: every key × 26 hostile values (wrong types, junk, __proto__, 100 KB, 5,000-deep nesting) — the site still renders and a visitor can browse, order, and the owner can sign in and use every admin tab', () => {
  const deep = '['.repeat(5000) + ']'.repeat(5000), huge = JSON.stringify('x'.repeat(100000));
  const VALUES = ['"str"', '123', '-1', '1e999', 'true', 'false', 'null', '[]', '{}', '[1,2,3]', '[null]', '["a"]', '[{"id":1}]', '{"a":1}', '{"orders":"x"}', '{"orders":[null,1,"x",{"items":"x","total":"y"}],"bookings":{},"enquiries":5,"subs":"s","visits":[]}', '{"patch":"x"}', '{"patch":{"cat":"x","b":5},"at":"y"}', '{"n":"x","t":"y"}', '{"__proto__":{"polluted":1}}', '{"patch":{"__proto__":{"polluted":1},"constructor":{"prototype":{"polluted":2}}},"at":9e15}', 'not json {{{', '', '\u0000', huge, deep];
  const KEYS = ['db', 'cart', 'fav', 'lg', 'th', 'own', 'lk', 'q'];
  const protoBefore = Object.getOwnPropertyNames(Object.prototype).sort().join(); const failures = []; let cases = 0;
  const run = (site, key, raw, label) => {
    cases++; let step = 'boot';
    try {
      const e = boot(site, {}, { ['se_k1_' + key]: raw }); step = 'render';
      if (!e.$('#app') || !e.$$('section').length) throw new Error('page did not render');
      if (site.mode === 'shop') { step = 'browse'; e.click(e.$('.pc[data-id=p1] [data-act=add]')); e.click(e.$('[data-act=cart]')); step = 'checkout'; e.type(e.$('#ck_name'), 'Ann Ouma'); e.type(e.$('#ck_phone'), '0700555666'); e.click(e.$('[data-act=place]')); const close = e.$$('[data-act=close]'); if (close.length) e.click(close.pop()); }
      else { step = 'booking'; e.type(e.$('#bk_s'), 'Haircut'); const free = e.$$('#slots button').find((b) => !('disabled' in b.attrs)); if (free) { e.click(free); e.type(e.$('#bk_n'), 'Bob'); e.type(e.$('#bk_p'), '0700111222'); e.click(e.$('[data-act=book]')); const c = e.$$('[data-act=close]'); if (c.length) e.click(c.pop()); } }
      step = 'chrome'; const fav = e.$('[data-act=fav]'); if (fav) e.click(fav); const th = e.$('.na [data-act=theme]'); if (th) e.click(th); const lg = e.$('.na [data-act=lang]'); if (lg) e.click(lg);
      step = 'admin'; e.loc.hash = '#admin'; e.type(e.$('#pw'), PASS); e.click(e.$('[data-act=login]'));
      if (e.$('.am')) for (const v of ['dash', 'ord', 'bk', 'prod', 'set', 'sec', 'enq']) { step = 'admin-' + v; const b = e.$$('.sb [data-act=at]').find((x) => x.dataset.v === v); if (b) e.click(b); }
      else if (key !== 'lk') throw new Error('owner could not sign in');   // a corrupted lockout record may legitimately delay sign-in; everything else must not
      if (e.errors.length) throw new Error('page errors: ' + e.errors.slice(0, 2).join(' | ').slice(0, 160));
    } catch (err) { failures.push(`${label} ${key}=${raw.slice(0, 30)}${raw.length > 30 ? '…' : ''} @${step}: ${String(err.message).slice(0, 110)}`); }
  };
  for (const key of KEYS) for (const raw of VALUES) { run(base(), key, raw, 'shop'); if (['db', 'q', 'own'].includes(key)) run(base({ mode: 'book' }), key, raw, 'book'); }
  if (process.env.FUZZ_DUMP) console.error('FUZZ-FAILURES\n' + failures.join('\n'));
  assert.equal(Object.getOwnPropertyNames(Object.prototype).sort().join(), protoBefore, 'Object.prototype was modified'); assert.equal(({}).polluted, undefined);
  assert.equal(failures.length, 0, `${failures.length}/${cases} corrupted-storage cases broke the site:\n   ` + failures.slice(0, 60).join('\n   '));
});

t('a saved light/dark choice is restored on the next visit (and junk in storage is ignored)', () => {
  const e1 = boot(base(), {}, { se_k1_th: JSON.stringify('dark') }); assert.equal(e1.doc.documentElement.getAttribute('data-theme'), 'dark');
  const e2 = boot(base(), {}, { se_k1_th: JSON.stringify('light') }); assert.equal(e2.doc.documentElement.getAttribute('data-theme'), 'light');
  const e3 = boot(base(), {}, { se_k1_th: JSON.stringify({ a: 1 }), se_k1_lg: JSON.stringify(42) }); assert.equal(e3.doc.documentElement.getAttribute('data-theme'), null);
});
(async () => { const only = process.env.ONLY; for (const [name, fn] of queue) { if (only && !name.includes(only)) continue; try { await fn(); pass++; console.log('PASS ', name); } catch (e) { failed++; console.log('FAIL ', name, '\n     ', String(e.stack || e).split('\n').slice(0, 5).join('\n      ')); } } console.log(`\n${pass} passed, ${failed} failed`); process.exit(failed ? 1 : 0); })();
