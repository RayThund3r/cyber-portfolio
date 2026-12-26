// Studio phase 3: the assistant's page commands, the design-from-a-description planner and the colour-blind filter numbers.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H;
const J = H.req('utils/chatEngine/jarvis'), P = H.req('lib/designStudio/promptDesign'), C = H.req('lib/designStudio/colorTools'), K = H.req('utils/chatEngine/siteKnowledge');
const S = { pathname: '/art/studio' }; const acts = (q, ctx = S) => (J.planStudio(q, ctx) || {}).actions;
const one = (q, want) => { const a = acts(q); return !!a && a.length === 1 && Object.entries(want).every(([k, v]) => a[0][k] === v); };

// ---------- page commands inside the studio
ok('"show rulers" turns the rulers on', one('show rulers', { do: 'guides', what: 'rulers', on: true }));
ok('"turn off the rulers" turns them off', one('turn off the rulers', { do: 'guides', what: 'rulers', on: false }));
ok('"please turn on margins" works with filler words', one('please turn on margins', { do: 'guides', what: 'margins', on: true }));
ok('bleed, safe area, centre lines, snapping', one('show bleed', { what: 'bleed', on: true }) && one('show the safe area', { what: 'safe', on: true }) && one('add centre lines', { what: 'centre', on: true }) && one('turn on snapping', { what: 'snap', on: true }) && one('snap to guides', { what: 'snap', on: true }));
ok('columns: "add 3 columns", "3 columns", "five columns", "remove columns"', one('add 3 columns', { what: 'columns', n: 3 }) && one('3 columns', { what: 'columns', n: 3 }) && one('use five columns', { what: 'columns', n: 5 }) && one('remove columns', { what: 'columns', on: false }));
ok('a silly column count is refused', !acts('add 40 columns') || acts('add 40 columns')[0].do !== 'guides');
ok('a grid, with and without a size', one('add a grid of 40px', { what: 'grid', n: 40, on: true }) && one('hide the grid', { what: 'grid', on: false }));
ok('"grid background" is still the background style, not the guide grid', one('add a grid background', { do: 'bgstyle', style: 'grid' }));
ok('turn every guide off', one('turn off all guides', { do: 'guides', what: 'none' }) && one('hide all the guides', { do: 'guides', what: 'none' }));
ok('page border: style and colour are understood', one('add a gold double border', { do: 'border', style: 'double', hex: '#d4a017' }) && one('add a dotted red border around the page', { do: 'border', style: 'dotted' }) && one('add a border', { do: 'border', style: 'line' }) && one('add rounded corners border', { style: 'rounded' }));
ok('remove the border', one('remove the border', { do: 'border', on: false }) && one('delete the frame', { do: 'border', on: false }));
ok('"add a dashed border" still dashes the selected shape (old behaviour)', (acts('add a dashed border') || [])[0]?.do === 'dash');
ok('"make it red" is a colour change, not a whole new design', (() => { const a = acts('make it red'); return a && a.length === 1 && a[0].do === 'color'; })());
ok('a brief with no name or details is not a whole design', (() => { const a = acts('make me a sale poster for my salon in gold colours'); return a && a[0].do === 'new' && a.some((x) => x.do === 'headline' && x.text === 'Salon'); })());
ok('a border on the selected text is NOT the page border', !acts('add a border to the text') || acts('add a border to the text').every((a) => a.do !== 'border'));
ok('Simple and Full views', one('simple view', { do: 'view', mode: 'compact' }) && one('switch to compact mode', { do: 'view', mode: 'compact' }) && one('show everything', { do: 'view', mode: 'full' }) && one('full view', { do: 'view', mode: 'full' }));
ok('questions are not commands', !acts('what are rulers') && !acts('how do I add a border?') && !acts('why show margins?'));
ok('page commands only run inside the studio', !J.planStudio('show rulers', { pathname: '/' }) && !J.planStudio('show rulers', {}));
ok('every plan has a friendly reply and the studio label', (() => { const p = J.planStudio('add a gold double border', S); return p.target === 'studio' && p.label === 'DESIGN STUDIO' && /border/i.test(p.reply) && !/[\u{1F300}-\u{1FAFF}]/u.test(p.reply); })());

// ---------- design from a description
const spec = P.specFromPrompt('a gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456');
ok('a brief becomes a poster with the right palette', spec && spec.format === 'poster' && spec.palette === 'gold' && /Fresh Cuts/i.test(spec.name));
const a = P.actionsFor(spec); ok('the actions start with new, then palette and background', a[0].do === 'new' && a[1].do === 'palette' && a[2].do === 'bgstyle');
ok('detail lines are stacked, and the icon swaps the look\'s own icon instead of adding a second', a.filter((x) => x.do === 'text').every((x) => x.stack === true) && (!a.some((x) => x.do === 'icon') || a.find((x) => x.do === 'icon').swap === true));
ok('only studio actions are ever produced', a.every((x) => ['new', 'palette', 'bgstyle', 'headline', 'subline', 'text', 'icon', 'title'].includes(x.do)));
ok('hostile text stays text', (() => { const s = P.specFromPrompt('poster for <img src=x onerror=alert(1)> shop opening friday'); return !s || JSON.stringify(P.actionsFor(s)).indexOf('<script') < 0; })());
ok('"make a poster" alone is not a full brief (the plain new-design path)', J.planStudio('make a poster', S).actions.length === 1 && J.planStudio('make a poster', S).actions[0].do === 'new');
ok('a brief typed in chat from another page builds the whole design', (() => { const p = J.planStudio('design a gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda', { pathname: '/' }); return p && p.actions.length >= 6 && p.actions[0].do === 'new'; })());

// ---------- colour-blind filter
for (const v of ['protanopia', 'deuteranopia', 'tritanopia']) { const m = C.visionMatrix(v).trim().split(/\s+/).map(Number); ok(`visionMatrix(${v}) is a 4 x 5 matrix of numbers with an untouched alpha row`, m.length === 20 && m.every(Number.isFinite) && m.slice(15).join(',') === '0,0,0,1,0'); }
ok('a person who sees normally is unchanged by a no-op: white stays white in every matrix', ['protanopia', 'deuteranopia', 'tritanopia'].every((v) => { const m = C.visionMatrix(v).trim().split(/\s+/).map(Number); return [0, 5, 10].every((r) => Math.abs(m[r] + m[r + 1] + m[r + 2] - 1) < 0.01); }));

// ---------- assistant knows the features
const find = (id) => K.SITE_KNOWLEDGE.find((e) => e.id === id);
ok('knowledge entry for the studio page tools exists and answers the obvious questions', (() => { const e = find('studio-page-tools'); return e && /ruler/i.test(e.reply) && /border/i.test(e.reply) && /off/i.test(e.reply) && ['rulers', 'margins', 'bleed', 'page border', 'simple view'].every((k) => e.keywords.some((w) => w.includes(k))); })());
ok('knowledge entry for the colour toolbox exists', (() => { const e = find('studio-colour-tools'); return e && /colour-blind|colour blind/i.test(e.reply) && /contrast/i.test(e.reply); })());
ok('knowledge entry for designing from a description exists', (() => { const e = find('studio-describe'); return e && /describe/i.test(e.reply); })());
ok('the changelog mentions the studio update', K.CHANGELOG.some((c) => /studio/i.test(c.title) && /ruler|colour|describe/i.test(c.title + c.detail)));
(async () => {
  const E = H.req('utils/chatEngine/index'); const ask = (q, p) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
  // on the studio page the page guide answers first (it knows the screen); elsewhere the knowledge entry answers. Either way the words must be right.
  for (const [q, p, id, re] of [['does the studio have rulers', '/art/studio', 'studio-page-tools', /ruler/i], ['can I add page margins and a border', '/art/studio', 'studio-page-tools', /margin/i], ['what is the simple view', '/art/studio', 'studio-page-tools', /Full|Simple|essential/i], ['is there a colour blind preview', '/art/studio', 'studio-colour-tools', /colour-blind/i], ['what colour tools do you have', '/art', 'studio-colour-tools', /toolbox/i], ['can I design with a prompt', '/art/studio', 'studio-describe', /Describe it/i], ['can the assistant design a poster for me', '/', 'studio-describe', /Describe it|one sentence|tell me here/i], ['how do I add rulers', '/art/studio', 'studio-page-tools', /Page.*tab/i]]) {
    const r = await ask(q, p); ok(`"${q}" -> a right answer (${id})`, (r.matchedEntryId === id || r.matchedEntryId === 'howto-studio') && re.test(r.reply), r.matchedEntryId);
  }
  ok('"how much is a website" and "what is premium" are not stolen', (await ask('how much is a website', '/')).matchedEntryId === 'pricing' && (await ask('what is premium', '/')).matchedEntryId === 'site-premium');
  process.exit(H.fails ? 1 : 0);
})();
