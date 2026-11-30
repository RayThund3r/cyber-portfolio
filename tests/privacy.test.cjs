// Location privacy: the real address must never be part of what is sent to visitors.
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const S = H.req('lib/siteSettings');
const base = (over = {}, feat = {}) => S.normalizeSettings({ business: { address: 'Plot 5, Kigo Road, Ndejje, Kampala', ...over }, features: feat });
const json = (x) => JSON.stringify(x);
let p = S.publicSettings(base());
ok('road and plot are removed', !/Kigo|Plot|Road/i.test(json(p)) && p.business.address === 'Ndejje, Kampala', p.business.address);
p = S.publicSettings(base({ publicLocation: 'Our workshop | 0.3476, 32.5825' }));
ok('pin label replaces the address', p.business.address === 'Our workshop' && p.business.mapQuery === '0.3476,32.5825' && !/Kigo/.test(json(p)));
p = S.publicSettings(base({ publicLocation: '0.3476, 32.5825' }));
ok('coordinates-only pin gets a neutral label', p.business.address === 'Location pinned on the map' && S.isCoords(p.business.mapQuery));
p = S.publicSettings(base({}, { exactAddress: true }));
ok('exact address only when the owner opts in', /Kigo/.test(p.business.address));
ok('public copy never carries the typed pin text', S.publicSettings(base({ publicLocation: 'Somewhere' })).business.publicLocation === '');
ok('settings survive normalise', S.normalizeSettings({ business: { publicLocation: 'x'.repeat(500) } }).business.publicLocation.length === 120);
const orig = base(); S.publicSettings(orig);
ok('original settings are not mutated', /Kigo/.test(orig.business.address) && orig.features.exactAddress === false);
if (fail) { console.log(fail + ' failed'); process.exit(1); }
console.log('all passed');
