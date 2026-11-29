// Stress: the assistant never throws, never returns nothing, never leaks "undefined", and stays fast, whatever it is sent.
const H = require('./server-setup.cjs'); const { ok } = H;
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index');
const base = require('./chat.queries.json').map((x) => x[0]);
let seed = 7; const rnd = () => (seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296;
const typo = (s) => { const a = s.split(''); const i = Math.floor(rnd() * a.length); const k = rnd(); if (k < 0.34 && i < a.length - 1) [a[i], a[i + 1]] = [a[i + 1], a[i]]; else if (k < 0.67) a.splice(i, 1); else a.splice(i, 0, a[i]); return a.join(''); };
const junk = ['', ' ', '?', '???', '😂😂😂', '👍', '....', 'a', 'x'.repeat(5000), 'hello '.repeat(400), '<script>alert(1)</script>', '{{7*7}}', '${process.env.X}', "' OR 1=1 --", '../../etc/passwd', 'ni hao', 'bonjour comment ça va', 'habari yako', 'oli otya', '\u0000\u0001\u0002', 'WHAT IS YOUR PRICE', 'pRiCeS', 'h e l l o', '1234567890', 'ok', 'lol', 'hmm', 'yes', 'no', 'why', 'how', 'what', 'where', 'then this one?', 'and this?', 'what about that'];
const all = [...base, ...base.map(typo), ...base.map(typo), ...base.map((q) => q.toUpperCase()), ...base.map((q) => q + ' please'), ...base.map((q) => 'hey, ' + q), ...junk];
(async () => {
  let bad = 0, slow = 0, dead = 0; const mem = { interactionCount: 0, lastTopic: 'general', userContext: {}, conversationHistory: [] };
  for (const q of all) {
    const t0 = Date.now();
    try { const r = await E.processChatQuery(q, 'FRIENDLY', mem, { pathname: '/' }); const s = String(r.reply || '');
      if (!s.trim() || /undefined|\[object|NaN\b/.test(s)) { bad++; console.log('BAD REPLY', JSON.stringify(q).slice(0, 60), '->', s.slice(0, 60)); }
      if (/^I tried looking that up but couldn't find|I don't have a good answer for that yet/.test(s) && !/Did you mean|suggest/.test(s) && base.includes(q)) dead++;
    } catch (e) { bad++; console.log('THROW', JSON.stringify(q).slice(0, 60), e.message); }
    if (Date.now() - t0 > 1500) { slow++; console.log('SLOW', q.slice(0, 40), Date.now() - t0); }
  }
  ok(`${all.length} inputs: no crash, no empty or broken reply`, bad === 0);
  ok('no input takes over 1.5 s', slow === 0);
  console.log(`info: ${dead} of ${base.length} clean queries ended in a dead-end (offline, so general knowledge cannot be fetched)`);
})();
