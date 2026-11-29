// The assistant knows its own site: pages, owner, tech, team, legitimacy, the page you are on, follow-ups. And does not hijack other questions.
const H = require('./server-setup.cjs'); const { ok } = H;
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index'), M = H.req('utils/chatEngine/siteMap');
const fresh = () => ({ interactionCount: 0, lastTopic: 'general', userContext: {}, conversationHistory: [] });
const ask = async (q, mem = fresh(), pathname) => E.processChatQuery(q, 'FRIENDLY', mem, { pathname });
const N = M.SITE_PAGES.length;
const SELF = {
  'self-pages': ['how many pages does this site have', 'how many pages does this website have?', 'how many pages are on this website', 'how many pages do you have', 'what pages does this site have', 'list all the pages', 'site map', 'how many sections does this site have', 'how many pages', 'which pages are there', 'how many pages does your site have?'],
  'self-owner': ['who built this site', 'who made this website', 'who owns this site', 'who runs this', 'who is behind this website', 'who created your site', 'who designed this website', 'who are you people', 'who developed this site', 'who is the owner of this business'],
  'self-tech': ['what is this site made with', 'what is this website built with', 'what tech stack does this site use', 'is this site wordpress', 'where is this site hosted', 'what framework is this website built in', 'what language is this site coded in'],
  'self-team': ['how many people work here', 'how many staff do you have', 'who works here', 'how big is your team', 'how many employees does this company have', 'is this a one man business'],
  'self-legit': ['is this a real company', 'is this site legit', 'can i trust you', 'are you registered', 'is this a scam', 'are you a real business', 'is this website genuine'],
  'self-services': ['how many services do you offer', 'how many services do you provide', 'how many services are there'],
  'self-updated': ['when was this site last updated', 'is this website up to date', 'how old is this site'],
  'self-free': ['is this site free', 'do i need an account', 'do i have to pay to use this website'],
  'self-lang': ['what currency do you use', 'what language is this site in'],
  'self-here': ['what is this page', 'which page am i on', 'where am i', 'what can i do on this page', 'what am i looking at'],
};
(async () => {
  for (const [id, qs] of Object.entries(SELF)) for (const q of qs) { const r = await ask(q, fresh(), '/portfolio'); ok(`"${q}" -> ${id}`, r.matchedEntryId === id, `got ${r.source}/${r.matchedEntryId}: ${r.reply.slice(0, 50)}`); }
  let r = await ask('how many pages does this site have'); ok(`the count is the real one (${N})`, new RegExp(`\\*\\*${N} main pages\\*\\*`).test(r.reply) && !/ 2 pages/.test(r.reply));
  ok('every page in the map is listed in the answer', M.SITE_PAGES.every((p) => r.reply.includes(p.path)));
  // the exact conversation from the screenshot
  const mem = fresh(); const a = await ask('how many pages does this site have', mem, '/portfolio'); mem.conversationHistory.push({ role: 'user', text: 'how many pages does this site have' }, { role: 'assistant', text: a.reply });
  const b = await ask('then this one?', mem, '/portfolio'); ok('"then this one?" is understood as the page they are on', b.matchedEntryId === 'self-here' && /Portfolio/.test(b.reply), b.reply.slice(0, 80));
  const mem2 = fresh(); mem2.conversationHistory.push({ role: 'user', text: 'how many pages does this site have' }); const b2 = await ask('then this one?', mem2); ok('with no page known it asks what is meant instead of a dead end', b2.matchedEntryId === 'self-clarify');
  r = await ask('what is this page', fresh(), '/art'); ok('page awareness follows the path', /Art/.test(r.reply) && /gallery/.test(r.reply)); r = await ask('what is this page', fresh(), '/projects/3'); ok('unknown path is handled gracefully', r.reply.length > 20);
  // must NOT be hijacked: advice about the visitor's own site, general knowledge, repair talk
  for (const q of ['how many pages should my business website have', 'how many pages do i need for my salon website', 'who invented the telephone', 'who wrote hamlet', 'what tech is inside an iphone', 'my laptop is slow', 'is this phone real or fake', 'how many people live in kenya', 'who built the pyramids', 'what language do they speak in brazil']) {
    const x = await ask(q, fresh(), '/'); ok(`not hijacked: "${q}"`, !(x.matchedEntryId || '').startsWith('self-'), `${x.matchedEntryId}`);
  }
  ok('own-site advice still works', /5 pages|pages/.test((await ask('how many pages should my business website have')).reply));
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
