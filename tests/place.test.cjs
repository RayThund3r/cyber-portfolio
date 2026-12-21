// The place name follows Admin, Settings everywhere: chat greeting, "where are you", terminal, search text. Nothing is stuck on "Ndejje".
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const SC = H.req('utils/chatEngine/siteConfig'), E = H.req('utils/chatEngine/index'), T = H.req('lib/terminal/commands');
const fs = require('fs'), path = require('path');
const ask = (q, mode) => E.processChatQuery(q, mode, { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: '/' });
const set = (loc) => SC.applySiteOverrides({ location: loc });

(async () => {
  set('');
  ok('built-in place is the fallback when nothing is set', SC.SITE.location === 'Ndejje, Makindye Ssabagabo, Uganda');
  ok('node name from the built-in place', SC.siteNode() === 'Ndejje, UG', SC.siteNode());
  set('Nairobi, Kenya');
  ok('node name follows the setting', SC.siteNode() === 'Nairobi, KE', SC.siteNode());
  ok('based-in and in-place follow it', SC.basedIn() === 'based in Nairobi, Kenya' && SC.inPlace() === ' in Nairobi, Kenya');
  set('Gulu'); ok('a single area with no country still works', SC.siteNode() === 'Gulu' && SC.sitePlace().code === '');
  set('Mbarara, Western Region, Uganda'); ok('area is the first part, country code the last', SC.sitePlace().area === 'Mbarara' && SC.siteNode() === 'Mbarara, UG');
  set('Somewhere, Atlantis'); ok('an unknown country adds no code', SC.siteNode() === 'Somewhere');
  set('Location pinned on the map'); ok('a pin-only owner has no place name to state', SC.sitePlace().pinned && SC.siteNode() === '' && SC.basedIn() === '' && SC.SITE.location === 'the location pinned on the map', SC.SITE.location);

  // the expert greeting you screenshotted
  set('Nairobi, Kenya');
  let r = await ask('Yo', 'EXPERT'); ok('expert greeting follows the setting', /Secure relay active in Nairobi, KE\./.test(r.reply) && !/Ndejje/.test(r.reply), r.reply);
  set('Location pinned on the map'); r = await ask('hello', 'EXPERT'); ok('expert greeting with a pin only has no place', /Secure relay active\. Standing by/.test(r.reply) && !/Ndejje|pinned/.test(r.reply), r.reply);
  set('Nairobi, Kenya');
  for (const q of ['where do you live', 'where are you from']) {
    for (const mode of ['HUMAN', 'EXPERT']) { r = await ask(q, mode); ok(`"${q}" (${mode}) follows the setting`, /Nairobi, Kenya/.test(r.reply) && !/Ndejje/.test(r.reply), r.reply.slice(0, 90)); }
  }
  for (const q of ['where are you based', 'where is your shop', 'who is the owner', 'tell me about this site']) {
    for (const mode of ['HUMAN', 'EXPERT']) { r = await ask(q, mode); ok(`"${q}" (${mode}) has no stuck Ndejje`, !/Ndejje/.test(r.reply), r.reply.slice(0, 90)); }
  }
  r = await ask('where are you based', 'HUMAN'); ok('"where are you based" says the new place', /Nairobi/.test(r.reply));
  set('Location pinned on the map'); r = await ask('where do you live', 'HUMAN'); ok('pin-only: no "based in <label>" nonsense', !/Ndejje|Location pinned/.test(r.reply), r.reply);

  // terminal
  set('Nairobi, Kenya');
  const run = (c) => T.execute(c, { specs: { os: 'X', resolution: '1x1', cores: '4', memory: '8', platform: 'p' }, history: [], uptimeMs: 1000, now: new Date(0), themes: ['cyan'] });
  for (const c of ['about', 'neofetch', 'ping']) { let out = ''; try { out = JSON.stringify(run(c).lines); } catch (e) { out = 'ERR ' + e.message; } ok(`terminal "${c}" has no stuck Ndejje`, !/Ndejje|NDEJJE/.test(out) && !/^ERR/.test(out), out.slice(0, 120)); }
  set('');

  // nothing in the code that talks about the owner's place may hard-code it any more
  const walk = (d) => fs.readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(path.join(d, e.name)) : [path.join(d, e.name)]));
  const ALLOWED = ['siteKnowledge.ts', 'world/local.ts', 'TrainPanel.tsx', 'ContentPanel.tsx', 'SettingsPanel.tsx', 'siteSettings.ts', 'siteConfig.ts', 'spamFilter.ts', 'builtinGuides.ts', 'designStudio/model.ts', 'knowledgeBase.ts', 'safety.ts', 'chatIntelligenceEngine.ts', 'repairShowcaseData.ts'];
  const hits = walk(path.join(__dirname, '..', 'src')).filter((f) => /\.(ts|tsx)$/.test(f) && !ALLOWED.some((a) => f.endsWith(a))).filter((f) => /ndejje/i.test(fs.readFileSync(f, 'utf8'))).map((f) => path.relative(path.join(__dirname, '..'), f));
  ok('no other file hard-codes the owner\'s town', hits.length === 0, hits.join(', '));
  // public pages that used to say "in Kampala" in their own text must follow the Admin place too
  const said = ['src/app/software/page.tsx', 'src/components/track/ReviewForm.tsx'].filter((f) => /(?:here|shop|made|built) in Kampala/i.test(fs.readFileSync(path.join(__dirname, '..', f), 'utf8')));
  ok('software page and review share text do not say "in Kampala" themselves', said.length === 0, said.join(', '));
  ok('a pin-only location publishes no town in the structured data', /delete ld\.address/.test(fs.readFileSync(path.join(__dirname, '..', 'src/app/layout.tsx'), 'utf8')));
  console.log(fail ? 'place FAILED' : 'place ok'); process.exit(fail ? 1 : 0);
})();
