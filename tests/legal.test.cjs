// Privacy notice, Terms, security.txt and the guides feed: pure text builders, the owner's policy words, the Admin editor wiring, no hard-coded owner/town.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const fs = require('fs'), path = require('path');
const L = H.req('lib/legal'), C = H.req('lib/legalCtx'), S = H.req('lib/securityTxt'), R = H.req('lib/rss'), SC = H.req('lib/siteContent'), SS = H.req('lib/siteSettings');
const E = H.req('utils/chatEngine/index'), K = H.req('utils/chatEngine/siteKnowledge');
const read = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
const text = (secs) => secs.map((s) => s.title + '\n' + s.paras.join('\n')).join('\n');
const ctx = (o = {}) => ({ name: 'Acme Repairs', email: 'hello@acme.test', place: 'Gulu, Uganda', marketplace: false, ...o });
const pol = (o = {}) => ({ warranty: '', refunds: '', other: '', updated: '', ...o });

(async () => {
  // ---- privacy
  const P = L.privacySections(ctx()), pt = text(P);
  ok('privacy has no placeholder or template wording', !/replace with|TEMPLATE —|lorem|TODO|TBD|xxx/i.test(pt));
  ok('privacy section ids are unique', new Set(P.map((s) => s.id)).size === P.length);
  ok('privacy covers the real data flows', ['cloud', 'Wikipedia', 'sd_ai', 'on your device', 'offline', 'Do Not Track', 'Data Protection and Privacy Act', 'Premium', 'Resend', 'Vercel'].every((w) => new RegExp(w, 'i').test(pt)), '');
  ok('privacy names the owner and place it is given', /Acme Repairs/.test(pt) && /Gulu, Uganda/.test(pt) && /hello@acme\.test/.test(pt));
  ok('privacy never hard-codes the town or a person', !/Ndejje|Ssabagabo|Kampala|raytbolt|Ray\b/i.test(text(L.privacySections(ctx({ name: '', place: '', email: '' })))));
  ok('privacy with nothing set still reads well', !/undefined|null|\[object/.test(text(L.privacySections(ctx({ name: '', place: '', email: '' })))) && /contact page/.test(text(L.privacySections(ctx({ name: '', place: '', email: '' })))));
  ok('privacy summary is a short list', L.privacySummary().length >= 3 && L.privacySummary().every((x) => x.length < 220));
  ok('privacy summary says nothing is sold', /sell|advertis/i.test(L.privacySummary().join(' ')));

  // ---- terms
  const T0 = L.termsSections(ctx(), pol()), t0 = text(T0);
  ok('terms ids unique and the closing section exists', new Set(T0.map((s) => s.id)).size === T0.length && T0[T0.length - 1].id === 'changes');
  ok('terms have no placeholder wording', !/replace with|TEMPLATE —|lorem|TODO|TBD/i.test(t0));
  ok('without owner words warranty and refunds are "stated in the quote", with no invented number', /quote/i.test(T0.find((s) => s.id === 'warranty').paras.join(' ')) && !/\b\d+\s*(days?|months?|weeks?)\b/i.test(T0.find((s) => s.id === 'warranty').paras.join(' ') + T0.find((s) => s.id === 'refunds').paras.join(' ')));
  ok('mobile-money PIN warning is present', /never share your mobile-money PIN/i.test(t0));
  ok('software section only when the shop is on', !T0.some((s) => s.id === 'software') && L.termsSections(ctx({ marketplace: true }), pol()).some((s) => s.id === 'software'));
  const T1 = L.termsSections(ctx(), pol({ warranty: '30 days on parts.\n\nNot water damage.', refunds: 'Within 7 days, unused.', other: 'Unclaimed devices after 60 days.' }));
  ok('owner warranty words replace the fallback, one paragraph per line', T1.find((s) => s.id === 'warranty').paras.join('|') === '30 days on parts.|Not water damage.');
  ok('owner refund words replace the fallback', T1.find((s) => s.id === 'refunds').paras.join('') === 'Within 7 days, unused.');
  ok('"Other terms" appears only when written', T1.some((s) => s.id === 'more') && !T0.some((s) => s.id === 'more'));
  ok('terms never hard-code the town', !/Ndejje|Ssabagabo|Kampala|raytbolt/i.test(text(L.termsSections(ctx({ name: '', place: '', email: '' }), pol()))));

  // ---- dates
  ok('shownDate prefers the later owner date', L.shownDate('2026-12-20', '2027-01-05') === '2027-01-05' && L.shownDate('2026-12-20', '2026-01-01') === '2026-12-20' && L.shownDate('2026-12-20', '') === '2026-12-20');
  ok('longDate formats and survives junk', L.longDate('2026-12-20') === '20 December 2026' && L.longDate('nonsense') === 'nonsense' && L.longDate('2027-01-05') === '5 January 2027');

  // ---- content normalising
  const N = SC.normalizeContent({ policies: { warranty: 'a<b>c\r\n\r\n  d   e  \u0000f', refunds: 'x'.repeat(5000), other: 'y'.repeat(5000), updated: '2026-13-45x' } });
  ok('paragraphs strips markup and control characters and keeps lines', N.policies.warranty === 'abc\nd e f', JSON.stringify(N.policies.warranty));
  ok('policy lengths are capped', N.policies.refunds.length === 1200 && N.policies.other.length === 2000);
  ok('a bad date is dropped, a good one kept', N.policies.updated === '' && SC.normalizeContent({ policies: { updated: '2026-12-21' } }).policies.updated === '2026-12-21');
  ok('missing or malformed policies normalise to empty', ['warranty', 'refunds', 'other', 'updated'].every((k) => SC.normalizeContent({}).policies[k] === '' && SC.normalizeContent({ policies: 5 }).policies[k] === ''));
  ok('owner warranty words reach the assistant facts, capped', /WARRANTY \(owner's own words/.test(SC.contentFacts(SC.normalizeContent({ policies: { warranty: 'Thirty days on parts.' } }))) && !/WARRANTY/.test(SC.contentFacts(SC.normalizeContent({}))));

  // ---- ctx from settings
  const st = SS.normalizeSettings({ business: { name: ' My Shop ', email: 'o@x.test', address: 'Plot 5, Kigo Rd, Ndejje, Kampala' }, features: { marketplace: true } });
  const c1 = C.legalCtx(st, 'built@in.test');
  ok('ctx uses the owner name, email and shop flag', c1.name === 'My Shop' && c1.email === 'o@x.test' && c1.marketplace === true);
  ok('ctx never exposes the street, only the public area', !/Plot|Kigo|Rd/.test(c1.place) && /Ndejje/.test(c1.place), c1.place);
  ok('ctx follows a map pin instead of the address', C.legalCtx(SS.normalizeSettings({ business: { address: 'Plot 5, Kigo Rd, Ndejje', publicLocation: 'Gulu, Uganda' } }), 'b@x.test').place === 'Gulu, Uganda');
  ok('a bad owner email falls back to the built-in one', C.legalCtx(SS.normalizeSettings({ business: { email: 'not an email' } }), 'built@in.test').email === 'built@in.test');
  ok('ctx with no settings is safe', C.legalCtx(null, 'b@x.test').email === 'b@x.test' && C.legalCtx(undefined, 'b@x.test').marketplace === false);

  // ---- security.txt
  const now = new Date('2026-12-21T10:00:00Z'), sec = S.securityTxt({ siteUrl: 'https://site.test/', email: 'o@x.test', now });
  ok('security.txt has Contact, Expires, Canonical', /^Contact: mailto:o@x\.test$/m.test(sec) && /^Expires: 2027-06-19T10:00:00Z$/m.test(sec) && /^Canonical: https:\/\/site\.test\/\.well-known\/security\.txt$/m.test(sec), sec);
  ok('security.txt expiry is under a year', new Date(/Expires: (.+)/.exec(sec)[1]) - now < 366 * 86400000);
  ok('security.txt falls back to the contact page without a valid email', /^Contact: https:\/\/site\.test\/contact$/m.test(S.securityTxt({ siteUrl: 'https://site.test', email: 'bad', now })) && !/mailto/.test(S.securityTxt({ siteUrl: 'https://site.test', email: '', now })));
  ok('security.txt rejects a header-injecting email', !/\n.*Evil/.test(S.securityTxt({ siteUrl: 'https://s.test', email: 'a@b.test\nEvil: 1', now })));

  // ---- RSS
  const items = Array.from({ length: 60 }, (_, i) => ({ id: 'g' + i, title: i === 0 ? 'A & B <script>"x"' : 'T' + i, summary: 'S\u0001' + i, date: i === 1 ? 'junk' : '2026-12-0' + ((i % 9) + 1) }));
  const xml = R.guidesFeed({ siteUrl: 'https://site.test/', title: 'Shop <b>', description: 'd', items, now });
  ok('feed is capped at 40 items', (xml.match(/<item>/g) || []).length === 40);
  ok('feed escapes markup and drops control characters', !/<script>/.test(xml) && /A &amp; B &lt;script&gt;&quot;x&quot;/.test(xml) && !/\u0001/.test(xml) && /Shop &lt;b&gt;/.test(xml));
  ok('feed links point at the guide pages and the feed itself', /<link>https:\/\/site\.test\/guides\/g0<\/link>/.test(xml) && /atom:link href="https:\/\/site\.test\/guides\/feed\.xml"/.test(xml));
  ok('a junk date gives no pubDate, a good one does', (xml.match(/<pubDate>/g) || []).length === 39);
  ok('an empty feed is still valid xml', /<channel>[\s\S]*<\/channel>/.test(R.guidesFeed({ siteUrl: 'https://s.test', title: 't', description: 'd', items: [] })));

  // ---- wiring
  const page = read('src/app/privacy/page.tsx') + read('src/app/terms/page.tsx') + read('src/components/site/LegalPage.tsx') + read('src/lib/legal.ts') + read('src/lib/legalCtx.ts');
  ok('no page or lib file hard-codes the town', !/Ndejje|Ssabagabo/.test(page));
  ok('pages read the owner settings on every request', /dynamic = 'force-dynamic'/.test(read('src/app/privacy/page.tsx')) && /dynamic = 'force-dynamic'/.test(read('src/app/terms/page.tsx')) && /getSiteSettings/.test(read('src/app/privacy/page.tsx')));
  ok('sitemap, footer and chat map list /terms', /'\/terms'/.test(read('src/app/sitemap.ts')) && /\/terms/.test(read('src/components/layout/SiteFooter.tsx')) && /\/terms/.test(read('src/utils/chatEngine/siteMap.ts')));
  ok('guides page advertises the feed', /feed\.xml/.test(read('src/app/guides/page.tsx')));
  ok('Admin has a Policies tab that stamps the date on edit', /id: 'policies'/.test(read('src/components/admin/ContentPanel.tsx')) && /updated: new Date\(\)\.toISOString\(\)\.slice\(0, 10\)/.test(read('src/components/admin/ContentPanel.tsx')));
  ok('route files stay thin', /securityTxt\(/.test(read('src/app/.well-known/security.txt/route.ts')) && /guidesFeed\(/.test(read('src/app/guides/feed.xml/route.ts')));

  // ---- guide share cards
  const O = H.req('lib/ogCard');
  const long = 'Why your phone battery drains overnight and what to check before paying for a replacement battery at any shop in town';
  const gc = O.guideCard({ title: long, summary: 'S '.repeat(200) }, 'Acme Repairs');
  ok('card title is clamped to whole words with an ellipsis', gc.title.length <= 90 && gc.title.endsWith('…') && !/\s…$/.test(gc.title), gc.title);
  ok('card summary is capped and long titles get smaller type', gc.summary.length <= 150 && gc.titleSize < O.guideCard({ title: 'Short', summary: '' }, '').titleSize);
  ok('card strips markup and control characters', O.guideCard({ title: '**Bold** <b>x</b>\u0000 `code`', summary: '# Head > quote' }, '').title === 'Bold bx/b code' || !/[<>*`#]/.test(O.guideCard({ title: '**Bold** <b>x</b>\u0000 `code`', summary: '# Head > quote' }, '').title));
  ok('card never comes back empty, and uses the body when there is no summary', O.guideCard(null, '').title === 'Guide' && O.guideCard({ title: 't', summary: '', body: 'Body text here' }, '').summary === 'Body text here');
  ok('card kicker uses the owner brand, or just GUIDE', O.guideCard({ title: 't', summary: '' }, 'Acme Repairs').kicker === 'Acme Repairs  /  GUIDE' && O.guideCard({ title: 't', summary: '' }, '').kicker === 'GUIDE');
  ok('the guide image route exists and uses the card builder', /guideCard\(/.test(read('src/app/guides/[slug]/opengraph-image.tsx')) && !/Ndejje/.test(read('src/app/guides/[slug]/opengraph-image.tsx')));

  // ---- assistant
  const ask = (q) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: '/' });
  for (const q of ['where are your terms and conditions', 'do you have terms of service', 'what is your refund policy', 'how do I report a security problem']) { const r = await ask(q); ok(`assistant answers "${q}" with the Terms or security pages`, /\/terms|security\.txt/.test(r.reply) || (r.command && r.command.path === '/terms'), r.reply.slice(0, 90)); }
  ok('what is new mentions the legal pages', K.CHANGELOG.some((c) => /Privacy and Terms/.test(c.title)) && K.CHANGELOG[0].date >= '2026-12-21');
  ok('the knowledge entry is registered', K.SITE_KNOWLEDGE ? K.SITE_KNOWLEDGE.some((e) => e.id === 'site-legal-pages') : /site-legal-pages/.test(read('src/utils/chatEngine/siteKnowledge.ts')));

  console.log(fail ? `\n${fail} FAILED` : '\nlegal: all passed'); process.exit(fail ? 1 : 0);
})();
