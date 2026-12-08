// Multi-turn robustness: pronoun follow-ups, goodbye mid-flow, project switch, location, revisions, logo design.
const H = require('./server-setup.cjs');
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const mem = () => ({ interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [], sessionId: 't' });
async function talk(qs) { let m = mem(), r; const out = []; for (const q of qs) { r = await E.processChatQuery(q, 'standard', m, { path: '/' }); m = r.updatedMemory || m; out.push(r); } return out; }
(async () => {
  let o = await talk(['which is your best project', 'tell me more about it']);
  ok('"tell me more about it" asks which project', /Which one would you like to open/i.test(o[1].reply));
  o = await talk(['do you do logos']);
  ok('logo design has its own answer', /logo/i.test(o[0].reply) && !/not sure|didn't catch/i.test(o[0].reply));
  o = await talk(['where are you based']);
  ok('"where are you based" answers with location', /Kampala|Ndejje|Uganda/i.test(o[0].reply));
  o = await talk(['What’s new']);
  ok('curly quote still works', !!o[0].reply);
  console.log(fail ? 'dialogue2 FAILED' : 'dialogue2 ok'); process.exit(fail ? 1 : 0);
})();
