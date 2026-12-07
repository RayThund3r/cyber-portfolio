// Phone-keyboard and phone-photo realities: curly quotes and photos saved under another extension.
const H = require('./server-setup.cjs');
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index'), R = H.req('lib/attachmentRules');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const mem = () => ({ interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [], sessionId: 't' });
(async () => {
  for (const [q, want] of [['What’s new', /site-whats-new/], ['what’s new on the site', /site-whats-new/]]) {
    const r = await E.processChatQuery(q, 'standard', mem(), { path: '/' });
    ok(`curly apostrophe: ${q}`, want.test(String(r.matchedEntryId || '')) || /Recently added/.test(r.reply));
  }
  const r2 = await E.processChatQuery('I don’t want a website, just a logo', 'standard', mem(), { path: '/' });
  ok('curly apostrophe: negation still understood', /logo/i.test(r2.reply));
  const heic = new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x68, 0x65, 0x69, 0x63, 0, 0, 0, 0]);
  ok('HEIC photo named .jpg is accepted', R.matchesSignature('jpg', heic));
  ok('PNG named .jpg is accepted', R.matchesSignature('jpg', new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2])));
  ok('script named .jpg is refused', !R.matchesSignature('jpg', new TextEncoder().encode('<script>alert(1)</script>')));
  ok('random mp4 brand named .jpg is refused', !R.matchesSignature('jpg', new Uint8Array([0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0])));
  console.log(fail ? 'phone FAILED' : 'phone ok'); process.exit(fail ? 1 : 0);
})();
