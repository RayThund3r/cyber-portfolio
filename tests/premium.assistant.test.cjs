// The assistant stays level with Premium: it explains it, answers the specific tools, and neighbouring answers are unaffected.
const H = require('./server-setup.cjs'); const E = H.req('utils/chatEngine/index'); const K = H.req('utils/chatEngine/siteKnowledge');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const ask = async (q, p = '/') => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
(async () => {
  for (const q of ['what is premium', 'how do I go premium', 'what does the premium pass include', 'can I go back to an older version of my website', 'do you have a print ready pdf', 'can I get a social media pack', 'how do I redeem a code', 'what is the seo pack', 'premium price']) {
    const r = await ask(q, '/builder'); ok(`"${q}" -> the Premium answer`, r.matchedEntryId === 'site-premium' && /Premium/.test(r.reply), r.matchedEntryId);
  }
  const r = await ask('what is premium');
  ok('it names both the builder and the studio tools', /SEO pack/.test(r.reply) && /Deploy kit/.test(r.reply) && /Version history/.test(r.reply) && /Print-ready PDF/.test(r.reply) && /Social pack/.test(r.reply) && /Brand kits/.test(r.reply));
  ok('it says payment is by mobile money and the owner approves it', /mobile money/.test(r.reply) && /approve/.test(r.reply));
  ok('it states the 3 devices and 3 websites limit', /3 devices/.test(r.reply) && /3 websites/.test(r.reply));
  ok('it does not invent a price (the owner sets them)', !/UGX\s*\d/.test(r.reply));
  ok('"how do I pay" and the shortcut answer are unaffected', (await ask('how do I pay')).matchedEntryId === 'site-payments' && (await ask('can I pay with ussd')).matchedEntryId === 'site-ussd-pay');
  ok('"do you take visa" is still the other-payments answer', (await ask('do you take visa')).matchedEntryId === 'site-other-payments');
  ok('"what are your repair prices" is unaffected', (await ask('what are your repair prices')).matchedEntryId === 'site-packages');
  ok('"build me a website" still goes to the builder answer, not Premium', (await ask('can you build me a website')).matchedEntryId !== 'site-premium');
  for (const q of ['how much is a website', 'how much does a website cost', 'cost of a website', 'how much is a logo', 'how much is a printed flyer', 'how much is a print', 'is there a free plan', 'how much is the builder', 'how much is a domain', 'how much is an ai key', 'what are crop marks', 'pro features', 'upgrade my website', 'can I save my logo', 'how do I publish my website'.replace('publish', 'host')])
    ok(`"${q}" still goes where it went before (not stolen by Premium)`, (await ask(q)).matchedEntryId !== 'site-premium');
  const c = K.CHANGELOG.find((e) => /Premium/.test(e.title)) || {}; ok("what's new lists Premium", /Premium/.test(c.title) && /Print-ready/.test(c.detail) && /Version history/.test(c.detail));
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
