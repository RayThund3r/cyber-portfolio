// The assistant stays level with the pay shortcut: it explains it, knows about the charges, and the neighbouring answers still work.
const H = require('./server-setup.cjs'); const E = H.req('utils/chatEngine/index'); const K = H.req('utils/chatEngine/siteKnowledge');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const ask = async (q, p = '/') => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
(async () => {
  for (const q of ['can I pay with ussd', 'is there a pay shortcut', 'what are the withdrawal charges', 'mtn charges', 'what is the cash out fee', 'auto pay', 'how much does mobile money charge', 'dial code to pay']) {
    const r = await ask(q, '/track'); ok(`"${q}" -> the pay shortcut answer`, r.matchedEntryId === 'site-ussd-pay' && /Pay with a shortcut/.test(r.reply), r.matchedEntryId);
  }
  const r = await ask('can I pay with ussd');
  ok('it says the customer enters their own PIN and the site never sees it', /your own PIN/.test(r.reply) && /never see/i.test(r.reply));
  ok('it says the charges are approximate', /approximate/i.test(r.reply));
  ok('"how do I pay" still gets the general payments answer, now mentioning the shortcut', (await ask('how do I pay')).matchedEntryId === 'site-payments' && /shortcut/i.test((await ask('how do I pay')).reply));
  ok('"I forgot my phone pin" still gets the phone-lock safety answer', (await ask('I forgot my phone pin')).matchedEntryId !== 'site-ussd-pay');
  ok('"what are your repair prices" is unaffected', (await ask('what are your repair prices')).matchedEntryId === 'site-packages');
  ok('"what\'s new" lists the shortcut and the art page', (() => { const c = K.CHANGELOG.find((x) => /shortcut/i.test(x.title)) || {}; return /shortcut/i.test(c.title || '') && /Start a project/.test(c.detail) && /builder/.test(c.detail); })());
  for (const q of ['can I pay cash', 'do you accept paypal', 'can I pay by bank transfer', 'other payment methods', 'do you take visa', 'payment options', 'I want to pay from abroad']) {
    const r = await ask(q, '/track'); ok(`"${q}" -> the other-ways-to-pay answer`, r.matchedEntryId === 'site-other-payments' && /Other ways to pay/.test(r.reply), r.matchedEntryId);
  }
  const op = await ask('do you take visa');
  ok('it never claims card payments are taken on the site', /never takes card details/.test(op.reply) && !/we accept (visa|cards)/i.test(op.reply));
  ok('"how do I pay" and the shortcut answer are unaffected', (await ask('how do I pay')).matchedEntryId === 'site-payments' && (await ask('can I pay with ussd')).matchedEntryId === 'site-ussd-pay');
  const egg = await ask('any easter eggs');
  ok('the easter-egg hint stays a hint (it names no magic word)', !/cmyk|bleed|momo|ussd|bolt/i.test(egg.reply));
  // the typed words exist in the component
  const fs = require('fs'), src = fs.readFileSync(require('path').join(__dirname, '..', 'src/components/site/EasterEggs.tsx'), 'utf8');
  ok('the new magic words are wired in', ['cmyk', 'bleed', 'momo', 'ussd', 'bolt'].every((w) => new RegExp(`\\b${w}:\\s*\\{`).test(src)));
  ok('no magic word is longer than the 8-letter typing buffer', [...src.matchAll(/^\s{2}([a-z]+): \{ fx:/gm)].every((m) => m[1].length <= 8));
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
