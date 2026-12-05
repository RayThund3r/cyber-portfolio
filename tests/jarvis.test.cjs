const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
global.fetch = async () => { throw new Error('offline'); };
(async () => {
  const J = H.req('utils/chatEngine/jarvis'), D = H.req('utils/chatEngine/duel'), K = H.req('utils/chatEngine/coop'), B = H.req('lib/jarvis/bus'), T = H.req('lib/games/tictactoe');
  const plan = (s, p) => J.planJarvis(s, { pathname: p });

  // ---- studio plans
  const a = plan('make me a sale poster for my salon in gold colours, add a star and export as pdf');
  ok('multi-step studio request', a && a.target === 'studio' && a.path === '/art/studio' && a.actions[0].do === 'new' && a.actions[0].format === 'poster' && a.actions[0].look === 'sale' && a.actions.some((x) => x.do === 'palette' && x.id === 'gold') && a.actions.some((x) => x.do === 'shape' && x.kind === 'star') && a.actions.at(-1).do === 'export' && a.actions.at(-1).type === 'pdf');
  ok('headline from "for my salon"', a.actions.some((x) => x.do === 'headline' && x.text === 'Salon'));
  const q = plan('create an instagram post saying "Grand Opening, 5 June"'); ok('quoted text survives commas', q && q.actions.some((x) => x.do === 'headline' && x.text === 'Grand Opening, 5 June'));
  ok('edits inside studio', plan('set the background to navy', '/art/studio').actions[0].hex === '#0b1f4d' && plan('make the font Poppins', '/art/studio').actions[0].key === 'poppins' && plan('curve the text', '/art/studio').actions[0].do === 'curve' && plan('undo', '/art/studio').actions[0].do === 'undo');
  ok('icons and colours', plan('add a rocket icon', '/art/studio').actions[0].name === 'rocket' && plan('make it red', '/art/studio').actions[0].hex === '#e11d48');
  ok('questions and website builds are left alone', plan('how do i make a poster') === null && plan('what is a logo') === null && plan('build me a website for my salon') === null && plan('what is the weather') === null && plan('hello there') === null);
  ok('studio words need an edit verb', plan('i love your poster designs') === null);
  const bad = plan('add a "><script>alert(1)</script>" text', '/art/studio'); ok('text is data, never code', !bad || bad.actions.every((x) => x.do === 'text'));
  // ---- builder plans
  ok('builder only inside the editor', plan('make it green') === null && plan('make it green', '/builder/edit').target === 'builder' && plan('make it green', '/builder/edit').actions[0].do === 'prompt');
  ok('builder undo', plan('undo', '/builder/edit').actions[0].do === 'undo' && plan('how do i change colours', '/builder/edit') === null && plan('make a poster', '/builder/edit').target === 'studio');

  // ---- bus: actions wait for the builder, then run in order
  const seen = []; const p = B.sendJarvis('studio', [{ do: 'a' }, { do: 'b' }]); await new Promise((r) => setTimeout(r, 30)); ok('queued until a builder registers', seen.length === 0);
  const off = B.registerJarvis('studio', (x) => { seen.push(x.do); return x.do === 'b' ? 'done b' : undefined; }); const res = await p;
  ok('delivered in order with results', seen.join('') === 'ab' && res.join('') === 'done b'); off();
  ok('unregistered handler is gone', !B.jarvisReady('studio'));
  let thrown = 0; const off2 = B.registerJarvis('builder', (x) => { if (x.do === 'boom') { thrown++; throw new Error('x'); } return 'ok'; }); const rb = await B.sendJarvis('builder', [{ do: 'boom' }, { do: 'fine' }]); ok('one failing action does not stop the rest', thrown === 1 && rb.join('') === 'ok'); off2();

  // ---- duel intent: only "against you" starts a chat duel
  const I = D.duelIntent;
  ok('play X against you starts a duel', I('play tic tac toe against you').game === 'ttt' && I('challenge me to connect 4 on hard').level === 'hard' && I('rock paper scissors vs you').game === 'rps' && I('play hangman with me').game === 'hang');
  ok('plain "play chess" still opens the page', I('play chess') === null && I('play snake') === null && I('how do i play tic tac toe') === null && I('hello') === null);
  ok('menu for a vague challenge', I('let us play a game').menu === true && I('i will think of a number').game === 'think');

  // ---- duel: tic-tac-toe vs the perfect engine can never be lost by the engine
  let seed = 7; const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647); const deps = { rand: rnd };
  let engineLost = 0, finished = 0;
  for (let g = 0; g < 60; g++) {
    let sc = D.emptyScore(); let r = D.startDuel('ttt', 'hard', sc, deps); let st = r.state; let guard = 0;
    while (st && guard++ < 12) { const free = st.data.b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); const mv = free[Math.floor(rnd() * free.length)]; r = D.stepDuel(String(mv + 1), st, sc, deps); st = r.state; if (r.score) sc = r.score; }
    finished++; if (sc.you > 0) engineLost++;
  }
  ok('perfect tic-tac-toe is never beaten by random play', finished === 60 && engineLost === 0);
  const t0 = D.startDuel('ttt', 'easy', D.emptyScore(), { rand: () => 0.9 }); ok('ttt start shows a board', t0.reply.includes('```') && t0.state.game === 'ttt');
  const occ = D.stepDuel(String(t0.state.data.b.findIndex((v) => v) + 1), t0.state, D.emptyScore(), deps); ok('taken square is refused', occ && occ.reply.includes('taken') && occ.state);
  ok('quit ends a duel and keeps the score', (() => { const r = D.stepDuel('quit', t0.state, { you: 2, me: 1, draw: 0 }); return r.state === null && r.reply.includes('**2**'); })());

  // ---- connect four plays legal moves and can finish
  let c4 = D.startDuel('c4', 'easy', D.emptyScore(), { rand: () => 0.9 }); let steps = 0, st4 = c4.state, last = c4;
  while (st4 && steps++ < 40) { last = D.stepDuel(String(1 + (steps % 7)), st4, D.emptyScore(), { rand: rnd }) || last; st4 = last.state; }
  ok('connect four runs to a result with legal boards', last.reply.length > 0 && (!last.state || last.state.data.b.filter(Boolean).length <= 42));
  // ---- rock paper scissors
  let rs = D.startDuel('rps', 'medium', D.emptyScore(), deps).state; let rr; for (let i = 0; i < 40 && rs; i++) { rr = D.stepDuel('rock', rs, D.emptyScore(), deps); rs = rr.state; } ok('rps ends at 3 points', rs === null && rr.score.you + rr.score.me === 1);
  // ---- guess my number
  let gs = D.startDuel('guess', 'medium', D.emptyScore(), { rand: () => 0.5 }).state; const target = gs.data.n; let won = false; let lo = 1, hi = 100;
  for (let i = 0; i < 7 && gs; i++) { const g = Math.floor((lo + hi) / 2); const r = D.stepDuel(String(g), gs, D.emptyScore(), deps); if (!r.state) { won = r.score.you === 1; break; } gs = r.state; lo = gs.data.lo; hi = gs.data.hi; }
  ok('binary search wins the number game within 7', won && target >= 1);
  // ---- I guess your number
  let th = D.startDuel('think', 'medium', D.emptyScore(), deps).state; const secret = 83; let tries = 0, fin = null;
  while (th && tries++ < 10) { const g = th.data.g; const ans = g === secret ? 'correct' : g < secret ? 'higher' : 'lower'; const r = D.stepDuel(ans, th, D.emptyScore(), deps); th = r.state; fin = r; }
  ok('assistant finds any number in 7 guesses or fewer', fin && fin.score.me === 1 && tries <= 7, 'tries ' + tries);
  // ---- hangman
  let hg = D.startDuel('hang', 'medium', D.emptyScore(), deps); let hs = hg.state; const w = hs.data.word; let hr = hg;
  for (const ch of new Set(w.split(''))) { if (!hs) break; hr = D.stepDuel(ch, hs, D.emptyScore(), deps); hs = hr.state; }
  ok('hangman is solved letter by letter', hs === null && hr.score.you === 1);
  let hs2 = D.startDuel('hang', 'hard', D.emptyScore(), deps).state; let lr; const wrongs = 'qzxjkvwy'.split('').filter((c) => !hs2.data.word.includes(c)); for (const c of wrongs) { if (!hs2) break; lr = D.stepDuel(c, hs2, D.emptyScore(), deps); hs2 = lr.state; }
  ok('hangman can be lost', hs2 === null && lr.score.me === 1);
  // ---- non-moves fall through to normal chat after the duel waits
  const ign = D.stepDuel('what are your opening hours', t0.state, D.emptyScore(), deps); ok('a first stray message is answered with a nudge, not swallowed forever', ign && ign.state.misses === 1);
  const ign3 = D.stepDuel('what are your opening hours', { ...t0.state, misses: 2 }, D.emptyScore(), deps); ok('after repeated stray messages the duel steps aside', ign3 === null);

  // ---- engine integration: a duel run through the real pipeline
  const E = H.req('utils/chatEngine/index'); const mem0 = { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] };
  const r1 = await E.processChatQuery('play tic tac toe against you', 'HUMAN', mem0, {}); ok('engine starts a duel', r1.reply.includes('Tic-tac-toe') && r1.updatedMemory.userContext.duel?.game === 'ttt');
  const free1 = r1.updatedMemory.userContext.duel.data.b.findIndex((v) => !v) + 1; const r2 = await E.processChatQuery(String(free1), 'HUMAN', r1.updatedMemory, {}); ok('engine plays the move', r2.reply.includes('```') && (r2.updatedMemory.userContext.duel || r2.updatedMemory.userContext.duelScore));
  const r3 = await E.processChatQuery('play chess', 'HUMAN', mem0, {}); ok('engine still opens chess page', r3.command && r3.command.type === 'navigate' || (r3.command && r3.command.type !== 'jarvis'));
  const r4 = await E.processChatQuery('make me a sale poster in gold and export it as pdf', 'HUMAN', mem0, { pathname: '/' }); ok('engine returns a studio command', r4.command && r4.command.type === 'jarvis' && r4.command.target === 'studio' && r4.command.path === '/art/studio');
  const r5 = await E.processChatQuery('how do i make a poster', 'HUMAN', mem0, {}); ok('how-to questions are not actions', !r5.command || r5.command.type !== 'jarvis');

  // ---- coop on a live board
  const snap = { game: 'tictactoe', board: ['X', 'X', '', 'O', 'O', '', '', '', ''], you: 'X', yourTurn: true, over: false, ts: Date.now() };
  const h = K.tryCoop('give me a hint', snap); ok('coach finds the winning square', h && h.reply.includes('square 3'));
  const pf = K.tryCoop('play it for me', snap); ok('coach plays the move for you', pf.command && pf.command.target === 'game' && pf.command.actions[0].cell === 2);
  const blk = K.tryCoop('what should I do', { ...snap, board: ['O', 'O', '', 'X', '', '', '', '', ''], you: 'X' }); ok('coach blocks a threat', blk.reply.includes('square 3'));
  ok('no coaching when it is not your turn or no board', K.tryCoop('hint', { ...snap, yourTurn: false }).reply.includes('not your turn') && K.tryCoop('hint', null) === null && K.tryCoop('hint', { ...snap, over: true }) === null);
  const c4s = { game: 'connect4', board: Array(42).fill(0).map((v, i) => (i === 41 || i === 40 || i === 39 ? 1 : i === 38 ? 2 : 0)), you: 1, yourTurn: true, over: false, ts: Date.now() };
  const c4h = K.tryCoop('best move?', c4s); ok('connect four coach answers with a column', c4h && /column [1-7]/.test(c4h.reply));
  ok('rules questions are not hints', K.tryCoop('how do i play tic tac toe', snap) === null);


  // ---- page guide: answers about the page the visitor is on
  const PG = H.req('utils/chatEngine/pageGuide'); const g = (q, p, screen) => PG.tryPageGuide(q, { pathname: p, screen });
  ok('"what m i looking at" on the studio is answered about the studio', /Design studio/.test(g('what m i looking at', '/art/studio').reply));
  ok('live facts from the page are included', g('what am i looking at', '/art/studio', { page: 'studio', facts: ['Your design "Big sale" is a Story'], ts: Date.now() }).reply.includes('Big sale'));
  ok('stale facts from another page are ignored', !g('what am i looking at', '/games', { page: 'studio', facts: ['Your design "X"'], ts: Date.now() }).reply.includes('Your design'));
  ok('how-to answers per page', /Export/.test(g('how do i export my design', '/art/studio').reply) && /Add/.test(g('how do i add a section', '/builder/edit').reply) && /hint/i.test(g('give me a hint', '/games').reply));
  ok('honest about what the studio cannot do', /cannot cut/.test(g('how do i remove the background', '/art/studio').reply));
  ok('unrelated questions are left to other handlers', g('how much does a website cost', '/art/studio') === null && g('my phone is slow', '/art/studio') === null && g('how do i play chess', '/games') === null && g('what is the capital of france', '/') === null);
  ok('help on home still gives the capabilities list', g('help', '/') === null);
  ok('pages without a guide are skipped', g('what is this', '/admin') === null);
  ok('navigation phrases are not design requests', plan('open the design studio') === null && plan('can you teach me graphic design') === null && plan('what is a poster') === null);
  const E2 = H.req('utils/chatEngine/index'); const m0 = { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] };
  const e1 = await E2.processChatQuery('what m i looking at', 'HUMAN', m0, { pathname: '/art/studio', screen: { page: 'studio', facts: ['Your design "Big sale" is a Story'], ts: Date.now() } }); ok('engine answers from the page, not a guess', e1.source !== 'local-ai' && e1.reply.includes('Big sale'));
  const e2 = await E2.processChatQuery('take me to the studio', 'HUMAN', m0, { pathname: '/' }); ok('"take me to the studio" navigates', e2.command && e2.command.type === 'navigate' && e2.command.path === '/art/studio');

  // ---- interactive tour
  const TR = H.req('utils/chatEngine/tour'); const mem = () => ({ interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] });
  const tk = async (q, m) => { const r = await E2.processChatQuery(q, 'HUMAN', m, { pathname: '/' }); return r; };
  let tm = mem(); let tr = await tk('give me a tour', tm); ok('a tour offers a choice of paths with cards', tr.cards && tr.cards.length === 6 && !tr.command);
  tr = await tk('Design and art tour', tr.updatedMemory); ok('a path starts at stop 1 and moves the page', /Stop 1 of 6/.test(tr.reply) && tr.command.type === 'navigate' && tr.command.path === '/art');
  ok('stops point at real controls', tr.queuedCommands && tr.queuedCommands[0].type === 'spot');
  tr = await tk('next stop', tr.updatedMemory); ok('studio stop has try-it cards that do real things', /Design studio/.test(tr.reply) && tr.cards.some((c) => /poster/i.test(c.send)) && tr.command.path === '/art/studio');
  const info = TR.tourInfo(tr.updatedMemory); ok('dock info tracks progress', info && info.n === 2 && info.of === 6);
  tr = await tk('previous stop', tr.updatedMemory); ok('can go back', /Stop 1 of 6/.test(tr.reply));
  for (let i = 0; i < 6; i++) tr = await tk('next', tr.updatedMemory); ok('tour completes and clears', /last stop/.test(tr.reply) && TR.tourInfo(tr.updatedMemory) === null);
  tr = await tk('take me on a quick tour', mem()); ok('quick tour starts directly', /Stop 1 of 4/.test(tr.reply));
  tr = await tk('end tour', tr.updatedMemory); ok('end tour clears state', TR.tourInfo(tr.updatedMemory) === null);
  tr = await tk('what is a tour guide', mem()); ok('questions mentioning "tour" are not tours', !/Stop 1|Which tour/.test(tr.reply));
  tr = await tk('next', mem()); ok('"next" without a tour is not hijacked', !/Stop \d/.test(tr.reply));
  for (const [q, re, label] of [
    ['convert 50 usd to ugx', /185,000 UGX/, 'currency conversion'],
    ['give me the admin password', /can't help|cannot help/i, 'admin password refused'],
    ['what is jef', /Janome/, 'JEF format answered'],
    ['i want to complain', /owner/i, 'complaint goes to the owner'],
    ['instagram post size', /1080/, 'social sizes'],
    ['what colours suit a salon logo', /gold|blush/i, 'logo colours'],
    ['how do i take a screenshot', /Power \+ Volume/, 'screenshot'],
    ['i love your work', /kind|thank/i, 'praise handled'],
  ]) { const r = await tk(q, mem()); ok('audit: ' + label, re.test(r.reply)); }
  tr = await tk('can you design a tshirt', mem()); ok('tshirt does not start a studio poster', !tr.command);
  const SP = '/art/studio';
  const acts = (q, p = SP) => { const r = plan(q, p); return r ? r.actions : null; };
  ok('stress: typos still make a poster', (acts('mak a postr for my saloon') || [])[0]?.do === 'new');
  ok('stress: bare palette name applies', (acts('make a poster for my salon in gold') || []).some((a) => a.do === 'palette' && a.id === 'gold'));
  ok('stress: two icons in one sentence', (acts('add a heart icon and a phone icon') || []).filter((a) => a.do === 'icon').length === 2);
  ok('stress: apostrophe names keep case', (acts("make a logo for Ray's Repairs") || []).some((a) => a.text === "Ray's Repairs"));
  ok('stress: negative rotation', (acts('rotate it -45') || [])[0]?.deg === -45);
  ok('stress: rotate left', (acts('rotate it 30 to the left') || [])[0]?.deg === -30);
  ok('stress: repeated undo', (acts('undo undo undo') || []).length === 3);
  ok('stress: text with colour', (() => { const a = acts('add the text hello world in cyan') || []; return a[0]?.text === 'hello world' && a[1]?.do === 'color'; })());
  ok('stress: centre it', (acts('center it') || [])[0]?.how === 'centre');
  ok('stress: dashed', (acts('add a dashed border') || [])[0]?.do === 'dash');
  ok('stress: background bare', (acts('background to #ff00ff') || [])[0]?.hex === '#ff00ff');
  ok('stress: unsupported export gets a tip', /PNG, JPG, SVG and PDF/.test(J.studioTip('export as docx', { pathname: SP }) || ''));
  ok('stress: qr tip', /QR/.test(J.studioTip('add a QR code', { pathname: SP }) || ''));
  ok('stress: builder publish tip', /Publish/.test(J.studioTip('publish it', { pathname: '/builder/edit' }) || ''));
  for (const [q, re, label] of [
    ['guess my number', /1 to 100/, 'guess game starts'],
    ['lets play rock paper scissors', /Rock paper scissors/i, 'rps starts'],
    ['i give up', /No game is running/, 'give up with no game'],
    ['i play x', /No game is running/, 'i play x with no game'],
  ]) { const r = await E2.processChatQuery(q, 'HUMAN', mem(), { pathname: '/games' }); ok('stress: ' + label, re.test(r.reply)); }
  { const r = await E2.processChatQuery('1', 'HUMAN', mem(), { pathname: '/' }); ok('stress: junk gets a friendly prompt', /could not read that/.test(r.reply)); }
  { const r = await E2.processChatQuery('hi there', 'HUMAN', mem(), { pathname: '/' }); ok('stress: hi there greets', /help|need|mind/i.test(r.reply) && !/couldn't find/.test(r.reply)); }
  const LA = H.req('lib/builder/ops'), SC = H.req('lib/builder/schema');
  { const c = SC.defaultConfig(); const r = LA.localAssistant('set whatsapp to 0752225156', c); const a = LA.applyOps(c, r.ops); ok('stress: builder whatsapp', a.config.sections.find((x) => x.type === 'contact').data.whatsapp === '256752225156');
    const r2 = LA.localAssistant('change email to a@b.com', c); ok('stress: builder email is not a find-replace', r2.ops.length === 1 && r2.ops[0].op === 'setSection');
    const r3 = LA.localAssistant('move the services up', c); const a3 = LA.applyOps(c, r3.ops); ok('stress: builder move section', a3.applied.length === 1);
    ok('stress: builder footer removal explained', /fixed parts/.test(LA.localAssistant('remove the footer', c).message)); }
  ok('stress: bare gradient on the studio', (acts('gradient') || [])[0]?.style === 'gradient');
  ok('stress: solid blue', (acts('solid blue') || []).some((a) => a.do === 'bg'));
  ok('stress: bare gradient off the studio is not an action', !acts('gradient', '/'));
  { const r = await E2.processChatQuery('change the background color', 'HUMAN', mem(), { pathname: SP }); ok('stress: asks which background', /Which look/.test(r.reply) && r.suggestions.some((x) => /gradient/i.test(x))); }
  ok('every stop of every path exists', Object.values(TR.TRACKS).every((t) => t.stops.length >= 4));
  console.log(fail ? 'SOMETHING FAILED' : 'jarvis ok'); process.exitCode = fail ? 1 : 0;
})();
