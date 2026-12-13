// Admin search (Ctrl+K): ranking of requests by reference / phone / name / email / words, the deep link, and that the pieces are wired in.
const fs = require('fs'), path = require('path'); const root = path.join(__dirname, '..');
const { searchTickets, scoreTicket, ticketLink, openFromSearch } = require(path.join(__dirname, '.build-server/lib/admin/palette.js'));
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const rd = (p) => fs.readFileSync(path.join(root, p), 'utf8');
const T = [
  { id: 'SYS-AB12CD', kind: 'repair', name: 'Grace Nakato', email: 'grace@mail.ug', phone: '0752225156', details: 'iPhone 11 cracked screen and battery drains fast', status: 'NEW', createdAt: '2026-12-01T08:00:00Z' },
  { id: 'SYS-XY98ZW', kind: 'design', name: 'John Okello', email: 'john.okello@example.com', phone: '+256 701 334 455', details: 'Logo for my bakery, blue and gold', status: 'QUOTED', createdAt: '2026-12-05T08:00:00Z' },
  { id: 'SYS-AB99QQ', kind: 'repair', name: 'Abel Ssemakula', email: '', phone: '256772000111', details: 'Laptop will not boot', status: 'IN_PROGRESS', createdAt: '2026-12-09T08:00:00Z' },
  { id: 'SYS-K7M2PA', kind: 'template', name: 'Grace Akello', email: 'gakello@example.com', phone: '0701334455', details: 'Salon website, Luganda and English', status: 'NEW', createdAt: '2026-12-10T08:00:00Z' },
];
const ids = (q, n = 6) => searchTickets(T, q, n).map((t) => t.id);

ok('a full reference finds exactly that request first', ids('SYS-AB12CD')[0] === 'SYS-AB12CD' && scoreTicket(T[0], 'SYS-AB12CD') === 100);
ok('the reference works in lower case, with spaces, and without the SYS- prefix', ids('sys-ab12cd')[0] === 'SYS-AB12CD' && ids('ab12cd')[0] === 'SYS-AB12CD' && ids('SYS AB12CD')[0] === 'SYS-AB12CD');
ok('a partial reference lists every match, best first', JSON.stringify(ids('SYS-AB')) === JSON.stringify(['SYS-AB99QQ', 'SYS-AB12CD']), ids('SYS-AB').join());
ok('a phone number matches however it was written (0752..., +256752..., 256752...)', ids('0752225156')[0] === 'SYS-AB12CD' && ids('+256 752 225 156')[0] === 'SYS-AB12CD' && ids('256752225156')[0] === 'SYS-AB12CD');
ok('the last digits of a phone find it', ids('225156')[0] === 'SYS-AB12CD' && ids('0772000111')[0] === 'SYS-AB99QQ');
ok('the same number stored two ways matches both customers', JSON.stringify(ids('0701334455').sort()) === JSON.stringify(['SYS-K7M2PA', 'SYS-XY98ZW']));
ok('too-short number fragments match nothing', ids('07').length === 0 && ids('75').length === 0);
ok('a name finds the request (first name, last name, part of a name)', ids('grace').includes('SYS-AB12CD') && ids('grace').includes('SYS-K7M2PA') && ids('nakato')[0] === 'SYS-AB12CD' && ids('okel').includes('SYS-XY98ZW'));
ok('a name that starts with the text ranks above one that only contains it', ids('abel')[0] === 'SYS-AB99QQ');
ok('an email or part of one matches', ids('john.okello')[0] === 'SYS-XY98ZW' && ids('gakello@')[0] === 'SYS-K7M2PA');
ok('words from what the customer wrote match', ids('bakery')[0] === 'SYS-XY98ZW' && ids('cracked')[0] === 'SYS-AB12CD' && ids('luganda')[0] === 'SYS-K7M2PA');
ok('several words must all appear', ids('iphone battery')[0] === 'SYS-AB12CD' && ids('iphone bakery').length === 0);
ok('equal matches show the newest first', JSON.stringify(ids('grace')) === JSON.stringify(['SYS-K7M2PA', 'SYS-AB12CD']), ids('grace').join());
ok('a one-character or empty search shows nothing', ids('').length === 0 && ids('a').length === 0 && ids('   ').length === 0);
ok('nonsense matches nothing', ids('zzzzqqq').length === 0);
ok('the limit is respected', ids('s', 6).length === 0 && searchTickets(T, 'sys', 2).length === 2 && searchTickets(T, 'sys', 0).length === 0);
ok('missing fields never crash it', searchTickets([{ id: 'SYS-1' }, { id: 'SYS-2', name: null, phone: undefined, details: 5 }], 'sys').length === 2 && searchTickets([], 'abc').length === 0 && scoreTicket({ id: '' }, 'abc') === 0);
ok('regex characters in the search are plain text', ids('.*').length === 0 && ids('(').length === 0 && ids('[a-z]+').length === 0);
ok('it stays fast with a lot of requests', (() => { const big = Array.from({ length: 5000 }, (_, i) => ({ id: 'SYS-' + String(i).padStart(6, '0'), name: 'Customer ' + i, phone: '07' + String(10000000 + i), details: 'repair number ' + i, createdAt: '2026-01-01' })); const t0 = Date.now(); const r = searchTickets(big, 'customer 4999'); return Date.now() - t0 < 200 && r.length >= 1; })());
ok('the deep link', ticketLink('SYS-AB12CD') === '/admin?tab=tickets&open=SYS-AB12CD' && openFromSearch('?tab=tickets&open=sys-ab12cd') === 'SYS-AB12CD');
ok('the deep link only accepts reference-shaped values', openFromSearch('?open=') === null && openFromSearch('?open=<script>') === null && openFromSearch('?open=a%20b') === null && openFromSearch('?open=' + 'x'.repeat(40)) === null && openFromSearch('?tab=tickets') === null && openFromSearch('') === null);
ok('a reference with odd characters is encoded in the link', ticketLink('A&B=1') === '/admin?tab=tickets&open=A%26B%3D1');

// wiring
const shell = rd('src/components/admin/AdminShell.tsx'), page = rd('src/app/admin/page.tsx');
ok('the palette loads the requests when it opens and searches them', /deskApi<[^>]*>\('tickets'\)/.test(shell) && /searchTickets\(tix, q, 6\)/.test(shell));
ok('matching requests are listed before pages and actions', /return \[\.\.\.found, \.\.\.items\.map/.test(shell));
ok('ghost (privacy) mode hides names and phones in the results', /ghost \? `Open request \$\{t\.id\}`/.test(shell) && /ghost \? `\$\{String\(t\.kind/.test(shell));
ok('the palette result opens the request through the deep link, on or off the desk page', /ticketLink\(t\.id\)/.test(shell) && /dispatchEvent\(new Event\('admin:tab'\)\)/.test(shell) && /router\.push\(url\)/.test(shell));
ok('the desk page expands the request named in the address and tidies the address afterwards', /openFromSearch\(window\.location\.search\)/.test(page) && /setOpenId\(open\)/.test(page) && /sp\.delete\('open'\)/.test(page));
ok('the search boxes say what they can find', /reference, name or phone/.test(shell) && /Jump to a page, request or action/.test(shell));

// other small additions in this round
const track = rd('src/app/track/page.tsx');
ok('the track page helps someone who lost their reference (WhatsApp, or the contact page when there is no number)', /Lost your reference\?/.test(track) && /I lost the reference for my request/.test(track) && /href="\/contact"/.test(track));
ok('it does not offer a lookup that would reveal other people\'s requests (still reference + phone/email)', /placeholder="e\.g\. SYS-AB12CD"/.test(track) && !/\/api\/track\?/.test(track));
const ev = rd('src/components/admin/EventsPanel.tsx');
ok('the events approval card warns about moon-based dates, per event and once for the list', /date approx\./.test(ev) && /follow the moon/.test(ev) && /pending\.some\(\(e\) => e\.approx\)/.test(ev));
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
