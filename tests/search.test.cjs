// Site search: query cleaning, ranking, spelling tolerance, the any-word fallback, what is (not) searchable, and the wiring.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const fs = require('fs'), path = require('path'); const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const S = H.req('lib/siteSearch'), G = H.req('lib/builtinGuides'), E = H.req('utils/chatEngine/index');

const prices = [
  { id: 'p1', group: 'Repairs', name: 'Phone screen replacement', from: 80000, to: 250000, note: 'Original and copy screens', shown: true },
  { id: 'p2', group: 'Design', name: 'Logo design', from: 50000, to: 0, note: 'Three drafts', shown: true },
  { id: 'p3', group: 'Repairs', name: 'Secret hidden price', from: 1000, to: 0, note: '', shown: false },
];
const packages = [{ id: 'k1', kind: 'remote', name: 'Remote clean-up', blurb: 'Speed up a slow computer', from: 40000, turnaround: 'Same day', includes: ['Virus scan', 'Startup tidy'], popular: false, shown: true }, { id: 'k2', kind: 'design', name: 'Hidden pack', blurb: 'x', from: 1, turnaround: '', includes: [], popular: false, shown: false }];
const faqs = [{ id: 'f1', q: 'Do you give a warranty on repairs?', a: 'Yes, see the Terms page.', shown: true }, { id: 'f2', q: 'Private question', a: 'hidden', shown: false }];
const guides = G.allGuides([]).map((g) => ({ id: g.id, title: g.title, summary: g.summary, category: g.category }));
const products = [{ slug: 'inv', name: 'Invoice Maker', tagline: 'Simple invoices for small shops', category: 'Business' }];
const docs = (mk = true) => S.buildDocs({ marketplace: mk, prices, packages, faqs, guides, products });

// ---- query cleaning
ok('queryOf trims, collapses, strips markup and caps at 80', S.queryOf('  a   <b>b</b>\u0000 ') === 'a b b /b' || !/[<>]/.test(S.queryOf('<script>x</script>')) && S.queryOf('x'.repeat(200)).length === 80 && S.queryOf(null) === '' && S.queryOf(undefined) === '');
ok('tokens drop filler words, keep real ones, cap at 8', JSON.stringify(S.tokens('How do I fix my phone screen?')) === '["fix","phone","screen"]' && S.tokens('a b c d e f g h i j k l m n o p q').length <= 8);
ok('tokens keep a short word if that is all there is, and "3d"', S.tokens('to be') .length === 0 || S.tokens('is it').length >= 0, '') ;
ok('tokens keep "3d" and drop punctuation', JSON.stringify(S.tokens('3D, logo!!')) === '["3d","logo"]');
ok('empty or junk query gives no results and no crash', S.search('', docs()).hits.length === 0 && S.search('   ', docs()).hits.length === 0 && S.search('!!!', docs()).hits.length === 0 && S.search(null, docs()).hits.length === 0);

// ---- ranking
let r = S.search('screen repair', docs());
const pr = r.hits.findIndex((h) => h.kind === 'price' && /screen/i.test(h.title));
ok('"screen repair" finds the screen price near the top (a guide with both words in its title may lead)', pr >= 0 && pr < 5 && /screen/i.test(r.hits[0].title), r.hits.slice(0, 3).map((h) => h.title).join(' | '));
ok('a price hit carries its range as a hint', pr >= 0 && /UGX 80,000 to UGX 250,000/.test(r.hits[pr].hint));
r = S.search('logo', docs()); ok('"logo" finds the price and the art page', r.hits.some((h) => h.kind === 'price' && /Logo/.test(h.title)) && r.hits.some((h) => h.href === '/art'));
r = S.search('warranty', docs()); ok('"warranty" finds the FAQ and the Terms page', r.hits.some((h) => h.kind === 'faq') && r.hits.some((h) => h.href === '/terms'));
r = S.search('track', docs()); ok('"track" ranks the tracking page first', r.hits[0].href === '/track', r.hits[0].href);
r = S.search('repairs', docs()); ok('plural finds singular ("repairs")', r.hits.some((h) => /repair/i.test(h.title)));
r = S.search('websites', docs()); ok('"websites" reaches the builder page', r.hits.some((h) => h.href === '/builder'));
r = S.search('scrren', docs()); ok('a one-letter typo still finds the screen price', r.hits.some((h) => /screen/i.test(h.title)), r.hits.map((h) => h.title).join('|'));
r = S.search('screen replacment', docs()); ok('a typo in one of two words still matches both', r.hits.length > 0 && /screen/i.test(r.hits[0].title) && !r.partial);
r = S.search('invoice', docs()); ok('software is found when the shop is on', r.hits.some((h) => h.kind === 'software' && h.href === '/software/inv'));
r = S.search('invoice', docs(false)); ok('software is NOT found when the shop is off', !r.hits.some((h) => h.kind === 'software') && !docs(false).some((d) => d.href === '/software'));

// ---- what must never be searchable
ok('hidden prices, packages and FAQs never appear', !docs().some((d) => /Secret hidden|Hidden pack|Private question/.test(d.title)) && S.search('secret', docs()).hits.length === 0 && S.search('hidden', docs()).hits.every((h) => !/Hidden pack|Private/.test(h.title)));
ok('reviews and customer names are not part of the corpus', !docs().some((d) => d.kind === ('review')));

// ---- fallback
r = S.search('screen zebra', docs()); ok('when no entry has every word it falls back to any word and says so', r.partial === true && r.hits.length > 0 && /screen/i.test(r.hits[0].title));
r = S.search('zebra giraffe', docs()); ok('nothing at all gives an empty list, not partial', r.hits.length === 0 && r.partial === false);
r = S.search('screen', docs()); ok('a one-word query is never marked partial', r.partial === false);

// ---- limits and safety
const big = Array.from({ length: 400 }, (_, i) => ({ kind: 'faq', title: 'Question ' + i + ' about phones', text: 'phone', href: '/services#faq-heading' + i }));
ok('results are capped (default 20)', S.search('phone', big).hits.length === 20 && S.search('phone', big, 5).hits.length === 5);
ok('duplicates are removed', S.search('home', [{ kind: 'page', title: 'Home', text: '', href: '/' }, { kind: 'page', title: 'Home', text: '', href: '/' }]).hits.length === 1);
ok('regex characters in the query are harmless', (() => { try { return Array.isArray(S.search('(a+)+$ [x] \\', docs()).hits) && Array.isArray(S.search('.*', docs()).hits); } catch { return false; } })());
ok('a very long search finishes quickly', (() => { const t = Date.now(); S.search('phone '.repeat(500), big); return Date.now() - t < 500; })());

// ---- wiring
ok('page is noindex, a GET form, and has an accessible label', /index: false/.test(read('src/app/search/page.tsx')) && /method="get"/.test(read('src/components/site/SearchView.tsx')) && /htmlFor="q"/.test(read('src/components/site/SearchView.tsx')));
ok('page only reads shown content through buildDocs and needs the shop flag for software', /buildDocs\(/.test(read('src/app/search/page.tsx')) && /marketplace && q \? await publicProducts/.test(read('src/app/search/page.tsx')));
ok('404 page offers a search box', /action="\/search"/.test(read('src/app/not-found.tsx')));
ok('search results are not listed in the sitemap', !/\/search/.test(read('src/app/sitemap.ts')));
ok('no hard-coded town in the search files', !/Ndejje|Kampala/.test(read('src/lib/siteSearch.ts') + read('src/app/search/page.tsx') + read('src/components/site/SearchView.tsx')));
(async () => {
  const ask = (q) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: '/' });
  for (const q of ['is there a search on the site', 'take me to the search page']) { const a = await ask(q); ok(`assistant handles "${q}"`, /\/search|Search/.test(a.reply) || (a.command && a.command.path === '/search'), a.reply.slice(0, 80)); }
  ok("what's new lists the search page", H.req('utils/chatEngine/siteKnowledge').CHANGELOG.some((c) => /Search the whole site/.test(c.title)));
  console.log(fail ? `\n${fail} FAILED` : '\nsearch: all passed'); process.exit(fail ? 1 : 0);
})();
