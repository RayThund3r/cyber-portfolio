// The assistant stays level with the multi-page builder round.
const H = require('./server-setup.cjs'); const E = H.req('utils/chatEngine/index'); const K = H.req('utils/chatEngine/siteKnowledge');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const ask = async (q, p = '/builder') => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
(async () => {
  for (const q of ['do you do multi page websites', 'do you have multipage websites', 'can I have separate pages on my site', 'how does try your brand work', 'the live preview is not working', 'what is the editorial layout']) {
    const r = await ask(q); ok(`"${q}" -> the builder answer`, r.matchedEntryId === 'builder-multipage-brand' && /multi-page|Try your brand/.test(r.reply), r.matchedEntryId);
  }
  const r = await ask('do you have multi page sites'); ok('it names the five new designs', ['roastery', 'barber', 'tailor', 'restaurant', 'dental'].every((w) => new RegExp(w, 'i').test(r.reply)));
  ok('"how much is a website" is not stolen', (await ask('how much does a website cost')).matchedEntryId !== 'builder-multipage-brand');
  ok('"how do I hide the admin button" still goes to the admin app answer', (await ask('how do I hide the admin button')).matchedEntryId === 'admin-app-notifications');
  ok('"what is premium" is unaffected', (await ask('what is premium')).matchedEntryId === 'site-premium');
  const c = K.CHANGELOG.find((e) => /Multi-page/.test(e.title)) || {}; ok("what's new lists multi-page sites, Try your brand and the safety additions", /Try your brand/.test(c.detail) && /bots/.test(c.detail) && /ten idle minutes/.test(c.detail));
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
