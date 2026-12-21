// The assistant stays level with the site: it knows how to install the app, what the offline page is, what to do about a lost reference,
// and does not hijack the neighbouring answers (forgotten phone PIN, finding the reference normally).
const H = require('./server-setup.cjs'); const E = H.req('utils/chatEngine/index');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const ask = async (q, p = '/') => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
(async () => {
  for (const q of ['I lost my tracking code', 'I forgot my reference number', "I can't find my reference", 'lost my tracking number', 'please resend my reference']) {
    const r = await ask(q, '/track'); ok(`"${q}" -> the lost-reference answer`, r.matchedEntryId === 'site-lost-reference' && /WhatsApp/.test(r.reply) && /phone number you used/.test(r.reply), r.matchedEntryId);
  }
  const lost = await ask('I lost my tracking code');
  ok('it never promises a lookup by phone (that would leak other people\'s requests)', !/look(ed)? (it )?up (by|with) (your )?phone/i.test(lost.reply) && /privacy/i.test(lost.reply));
  ok('"lost my phone pin" still gets the phone-lock answer', (await ask('I lost my phone pin')).matchedEntryId === 'forgot-pin');
  ok('"how do I find my request reference" still gets the normal tracking answer', (await ask('how do I find my request reference')).matchedEntryId === 'site-track-estimate');
  for (const q of ['can I install this site as an app', 'how do I add this site to my home screen', 'does the site work offline', 'is there an app']) {
    const r = await ask(q); ok(`"${q}" -> the install answer`, r.matchedEntryId === 'site-installable' && /INSTALL_APP/.test(r.reply) && /Add to Home Screen/.test(r.reply) && /offline page/.test(r.reply), r.matchedEntryId);
  }
  const nw = await ask("what's new"); ok('"what\'s new" answers with a recent-changes list, and the app entry is in the changelog', /Recently added/.test(nw.reply) && require('./server-setup.cjs').req('utils/chatEngine/siteKnowledge').CHANGELOG.some((c) => /Install the site as an app/.test(c.title)), nw.reply.slice(0, 80));
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
