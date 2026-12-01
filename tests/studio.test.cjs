// Design studio (no DOM): every look fits every size, the coach scores sensibly and its fixes work; built-in guides are well formed.
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const M = H.req('lib/designStudio/model'); const G = H.req('lib/builtinGuides');
const meas = (t, l) => t.length * (l.size ?? 40) * 0.5;
let off = 0, low = 0, n = 0;
for (const f of M.FORMATS) for (const l of M.LOOKS) {
  const d = M.startDoc(f.id, l.id); n++;
  if (d.layers.some((x) => x.kind === 'text' && (x.x < -1 || x.x + x.w > d.w + 1))) off++;
  if (M.coach(d, meas).score < 70) low++;
}
ok(`all ${n} look/size combinations stay on the canvas`, off === 0, `off=${off}`);
ok('every shipped look scores at least 70 with the coach', low === 0, `low=${low}`);
const d = M.startDoc('post', 'sale');
const bad = { ...d, layers: d.layers.map((l) => (l.kind === 'text' ? { ...l, fill: { hex: '#2b0f2f' } } : l)) };
const r = M.coach(bad, meas); const t = r.tips.find((x) => x.id === 'contrast');
ok('coach flags text that blends into the background', t && !t.ok);
const fixed = M.applyFix(bad, t, meas);
ok('one-tap contrast fix makes it readable', M.coach(fixed, meas).tips.find((x) => x.id === 'contrast').ok);
ok('contrast maths: black on white is 21', Math.abs(M.contrast('#000000', '#ffffff') - 21) < 0.01);
ok('empty design gets guidance, not a score', M.coach(M.blankDoc('post'), meas).score === 0);
ok('a built-in guide list exists and ids are unique', G.BUILTIN_GUIDES.length >= 8 && new Set(G.BUILTIN_GUIDES.map((g) => g.id)).size === G.BUILTIN_GUIDES.length);
ok('every guide has a summary and real body', G.BUILTIN_GUIDES.every((g) => g.summary.length > 30 && g.body.length > 800 && g.category));
ok('an owner guide with the same id replaces the built-in one', G.allGuides([{ id: G.BUILTIN_GUIDES[0].id, title: 'Mine', summary: '', body: 'x', date: '2030-01-01', published: true }]).filter((g) => g.id === G.BUILTIN_GUIDES[0].id).length === 1);
ok('unpublished owner guides stay hidden', !G.allGuides([{ id: 'zzz', title: 'Hidden', summary: '', body: 'x', date: '', published: false }]).some((g) => g.id === 'zzz'));
ok('no emoji in guides', !/\p{Extended_Pictographic}/u.test(JSON.stringify(G.BUILTIN_GUIDES)));
console.log(fail ? `\n${fail} FAILED` : '\nall passed'); process.exit(fail ? 1 : 0);
