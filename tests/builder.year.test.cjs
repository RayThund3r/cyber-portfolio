// The copyright year on customer sites rolls over by itself (pure helper + the exact script shipped in every generated site).
const path = require('path'); const B = path.join(__dirname, '.build-server/lib/builder/');
const { rollCopyrightYear, ROLL_YEAR_JS } = require(B + 'year.js'); const { buildSite, SITE_JS } = require(B + 'generate.js'); const { defaultConfig } = require(B + 'schema.js');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const R = rollCopyrightYear;
ok('single year is brought to the current year', R('© 2026 Fresh Cuts. All rights reserved.', 2027) === '© 2027 Fresh Cuts. All rights reserved.');
ok('a range keeps its first year', R('© 2019-2026 Fresh Cuts', 2027) === '© 2019-2027 Fresh Cuts' && R('© 2019 – 2026 Fresh Cuts', 2027) === '© 2019 – 2027 Fresh Cuts');
ok('already current stays untouched', R('© 2027 X', 2027) === '© 2027 X' && R('© 2020-2027 X', 2027) === '© 2020-2027 X');
ok('a future year (typo or planned) is never rewritten', R('© 2030 X', 2027) === '© 2030 X');
ok('(c) and Copyright forms work', R('(c) 2025 X', 2027) === '(c) 2027 X' && R('Copyright 2025 X', 2027) === 'Copyright 2027 X' && R('Copyright © 2025 X', 2027) === 'Copyright © 2027 X');
ok('only the leading year after the symbol is touched', R('© 2026 X, founded in 2015', 2027) === '© 2027 X, founded in 2015' && R('Founded 2015. © 2026 X', 2027) === 'Founded 2015. © 2026 X');
ok('lines without a copyright year are untouched', ['All rights reserved', '', 'Made in Kampala 2026', '© Fresh Cuts'].every((t) => R(t, 2027) === t));
// the shipped browser script must behave exactly like the helper
const jsdom = (text, year) => {
  const els = [{ children: { length: 0 }, textContent: text }, { children: { length: 1 }, textContent: text }];
  const doc = { querySelectorAll: () => els };
  const RealDate = Date; global.Date = class extends RealDate { constructor(...a) { return a.length ? new RealDate(...a) : new RealDate(Date.UTC(year, 5, 1)); } static now() { return new RealDate(Date.UTC(year, 5, 1)).getTime(); } };
  try { new Function('d', ROLL_YEAR_JS)(doc); } finally { global.Date = RealDate; }
  return els.map((e) => e.textContent);
};
for (const [t, y] of [['© 2026 Brand. All rights reserved.', 2027], ['© 2019-2026 Brand', 2028], ['© 2027 Brand', 2027], ['© 2031 Brand', 2027], ['no year here', 2027], ['(c) 2025 Brand', 2027], ['Copyright © 2025 Brand', 2027]]) {
  const got = jsdom(t, y); ok(`script == helper for "${t}" in ${y}`, got[0] === R(t, y) && got[1] === t, got[0]);
}
ok('the script is part of every generated site script', SITE_JS.includes('copyright') && SITE_JS.includes(ROLL_YEAR_JS.trim().slice(0, 40)));
new Function('d', ROLL_YEAR_JS); ok('script is valid JavaScript', true);
const cfg = defaultConfig(); const out = buildSite(cfg, { mode: 'export', assetSrc: (id) => '/a/' + id, inline: true });
const html = typeof out === 'string' ? out : (out.html || out.pages?.[0]?.html || JSON.stringify(out));
ok('new sites start with the current year, not a frozen one', new RegExp('©\\s*' + new Date().getFullYear()).test(html), String((html.match(/©\s*\d{4}/) || [''])[0]));
process.exit(fail ? 1 : 0);
