// The assistant knows the festive effects: explains them, plays them on request, and neighbouring answers are unaffected.
const H = require('./server-setup.cjs'); const E = H.req('utils/chatEngine/index'); const K = H.req('utils/chatEngine/siteKnowledge');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const ask = async (q, p = '/') => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
(async () => {
  for (const [q, fx] of [['fireworks', 'fireworks'], ['xmas', 'lights'], ['eggs', 'eggs'], ['release the bats', 'bats'], ['send flowers', 'petals'], ['steampunk', 'gears'], ['hyperspace', 'warp'], ['pi', 'pi'], ['digits of pi', 'pi'], ['for uganda', 'flag']]) {
    const r = await ask(q); ok(`"${q}" plays the ${fx} effect`, r.command && r.command.type === 'fx' && r.command.fx === fx, JSON.stringify(r.command));
  }
  for (const q of ['why is there confetti on the site', 'what effects does the site have', 'are there holiday animations', 'what are the effects on the site']) {
    const r = await ask(q); ok(`"${q}" -> the effects answer`, r.matchedEntryId === 'site-festive-effects' && /fireworks/.test(r.reply) && /Independence/.test(r.reply), r.matchedEntryId);
  }
  const r = await ask('why is there confetti on the site');
  ok('it says reduced motion switches them off and solemn days get none', /reduce motion/.test(r.reply) && /remembrance/.test(r.reply));
  ok('it uses no emoji', !/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}]/u.test(r.reply));
  ok('existing eggs still work', (await ask('let it snow')).command?.fx === 'snow' && (await ask('barrel roll')).command?.fx === 'barrel' && (await ask('party')).command?.fx === 'confetti');
  ok('"what is coming up" is unaffected', (await ask('what is coming up')).matchedEntryId !== 'site-festive-effects');
  ok('"what is pi in math" is not hijacked', (await ask('how much does a phone screen repair cost')).command?.fx !== 'pi');
  ok('"how much is a website" is not hijacked', (await ask('how much is a website')).matchedEntryId !== 'site-festive-effects');
  const c = K.CHANGELOG.find((x) => /Festive effects/.test(x.title)) || K.CHANGELOG[0]; ok("what's new lists the effects", /Festive effects/.test(c.title) && /fireworks/.test(c.detail) && /Friendly and Expert/.test(c.detail));
  console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
})();
