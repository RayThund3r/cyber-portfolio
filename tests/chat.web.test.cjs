// Wikipedia lookup accuracy against a small fake encyclopedia that mimics the real API shapes (search, summary, "did you mean").
const H = require('./server-setup.cjs'); const { ok } = H;
const D = (title, extract, redirects = []) => ({ title, extract, redirects });
const DOCS = [
  D('Mount Everest', "Mount Everest is Earth's highest mountain above sea level, located in the Mahalangur Himal sub-range of the Himalayas. Its elevation of 8,848.86 m (29,031.7 ft) was most recently established in 2020 by the Chinese and Nepali authorities.", ['Everest']),
  D('2022 FIFA World Cup', 'The 2022 FIFA World Cup was the 22nd FIFA World Cup, the quadrennial world championship for national football teams organized by FIFA. It took place in Qatar from 20 November to 18 December 2022. Argentina won the tournament, defeating defending champions France 4-2 on penalties after a 3-3 draw.'),
  D('FIFA World Cup', 'The FIFA World Cup, often called the World Cup, is an international association football competition among the senior men\'s national teams of the members of FIFA.'),
  D('List of FIFA World Cup winners', 'The FIFA World Cup is an international association football competition contested by the senior men\'s national teams.'),
  D('Solar panel', 'A solar panel is a device that converts sunlight into electricity by using photovoltaic cells. PV cells are made of semiconductor materials, such as silicon, that generate a flow of electrons when light strikes them.', ['Solar panels']),
  D('Photovoltaic system', 'A photovoltaic system, also called a PV system or solar power system, is an electric power system designed to supply usable solar power by means of photovoltaics.'),
  D('Blockchain', 'A blockchain is a distributed ledger with growing lists of records (blocks) that are securely linked together via cryptographic hashes. Each block contains a cryptographic hash of the previous block.'),
  D('Random-access memory', 'Random-access memory (RAM; /ræm/) is a form of electronic computer memory that can be read and changed in any order, typically used to store working data and machine code.', ['RAM']),
  D('Read-only memory', 'Read-only memory (ROM) is a type of non-volatile memory used in computers and other electronic devices. Data stored in ROM cannot be electronically modified after the manufacture of the memory device.', ['ROM']),
  D('Python (programming language)', 'Python is a high-level, general-purpose programming language. Its design philosophy emphasizes code readability with the use of significant indentation.', ['Python']),
  D('Python (genus)', 'Python is a genus of nonvenomous snakes in the family Pythonidae found in Africa and Asia.'),
  D('JavaScript', 'JavaScript, often abbreviated as JS, is a programming language and core technology of the World Wide Web, alongside HTML and CSS. As of 2024, 98.9% of websites use JavaScript on the client side.'),
  D('Malaria', 'Malaria is a mosquito-borne infectious disease that affects humans and other animals. Malaria causes symptoms that typically include fever, fatigue, vomiting, and headaches. It is caused by single-celled microorganisms of the Plasmodium group, spread by the bites of infected female Anopheles mosquitoes.'),
  D('Idi Amin', 'Idi Amin Dada Oumee was a Ugandan military officer and politician who served as the third president of Uganda from 1971 to 1979. He ruled as a military dictator.'),
  D('Brazil', 'Brazil, officially the Federative Republic of Brazil, is the largest country in both South America and Latin America. It is the only country in the Americas to have Portuguese as an official language.'),
  D('Portuguese language', 'Portuguese is a Western Romance language of the Indo-European language family, originating from the Iberian Peninsula. It is spoken in Brazil, Portugal and several African countries.'),
  D('Uganda', 'Uganda, officially the Republic of Uganda, is a landlocked country in East Africa. The capital city is Kampala. Uganda gained independence from the United Kingdom on 9 October 1962.'),
  D('History of Uganda', 'The history of Uganda covers the land that is today the Republic of Uganda, from prehistory to the present.'),
  D('Nairobi', 'Nairobi is the capital and largest city of Kenya. The city lies in the south of the country, in the Nairobi Area. Its population was 4.4 million in the 2019 census.'),
  D('Lake Victoria', 'Lake Victoria is one of the African Great Lakes. It is the largest lake in Africa by area, and the world\'s largest tropical lake. It is shared by Tanzania, Uganda and Kenya.'),
  D('Google', 'Google LLC is an American multinational technology corporation focused on search engine technology, online advertising, cloud computing, computer software, quantum computing, e-commerce, consumer electronics, and artificial intelligence.'),
  D('Lionel Messi', 'Lionel Andrés Messi, also known as Leo Messi, is an Argentine professional footballer who plays as a forward for and captains both Major League Soccer club Inter Miami and the Argentina national team.'),
  D('Entropy', 'Entropy is a scientific concept, most commonly associated with states of disorder, randomness, or uncertainty. The term is used in diverse fields such as classical thermodynamics and information theory.'),
  D('Router (computing)', 'A router is a networking device that forwards data packets between computer networks. Routers perform the traffic directing functions on the Internet.', ['Router']),
  D('Internet', 'The Internet is the global system of interconnected computer networks that uses the Internet protocol suite (TCP/IP) to communicate between networks and devices.'),
  D('History of the Internet', 'The history of the Internet originated in the efforts of scientists and engineers to build and interconnect computer networks. The Internet Protocol Suite, the set of rules used to communicate between networks, is the technical foundation of the Internet.'),
  D('Meaning of life', 'The meaning of life, or the answer to the question "What is the meaning of life?", pertains to the significance of living or existence in general.'),
  D('Life', 'Life is a quality that distinguishes matter that has biological processes, such as signaling and self-sustaining processes, from that which does not.'),
  D('Kenya', 'Kenya, officially the Republic of Kenya, is a country located in East Africa. With an estimated population of more than 47.6 million as of mid-2019, Kenya is the 29th-most-populous country in the world.'),
];
const SUGG = { blockchian: 'blockchain', 'lionell messi': 'lionel messi', elon: 'elon musk' };
const words = (t) => String(t).toLowerCase().replace(/[^a-z0-9 ]/g, ' ').split(/\s+/).filter(Boolean);
const searchDocs = (q) => { const qw = words(q).filter((w) => w.length > 1); return DOCS.map((d) => { const tw = words(d.title), ew = words(d.extract); let sc = 0; qw.forEach((w) => { if (tw.includes(w)) sc += 3; if (ew.includes(w)) sc += 1; }); return { d, sc }; }).filter((x) => x.sc > 0).sort((a, b) => b.sc - a.sc).slice(0, 8).map((x) => x.d); };
const log = [];
global.fetch = async (url) => {
  const u = new URL(String(url)); log.push(u.pathname + u.search.slice(0, 80));
  const json = (o) => ({ ok: true, json: async () => o });
  if (u.pathname.includes('/rest_v1/page/summary/')) {
    const t = decodeURIComponent(u.pathname.split('/summary/')[1]).replace(/_/g, ' ');
    const d = DOCS.find((x) => x.title.toLowerCase() === t.toLowerCase() || x.redirects.some((r) => r.toLowerCase() === t.toLowerCase()));
    return d ? json({ title: d.title, extract: d.extract, type: 'standard', content_urls: { desktop: { page: 'https://en.wikipedia.org/wiki/' + d.title.replace(/ /g, '_') } } }) : { ok: false, json: async () => ({}) };
  }
  if (u.searchParams.get('generator') === 'search') {
    const r = searchDocs(u.searchParams.get('gsrsearch')); const pages = {}; r.forEach((d, i) => { pages[i + 1] = { title: d.title, extract: d.extract, index: i + 1, fullurl: 'https://en.wikipedia.org/wiki/' + d.title.replace(/ /g, '_') }; });
    return json(r.length ? { query: { pages } } : {});
  }
  if (u.searchParams.get('list') === 'search') {
    const q = u.searchParams.get('srsearch').toLowerCase();
    return json({ query: { search: searchDocs(q).slice(0, 1).map((d) => ({ title: d.title })), searchinfo: SUGG[q] ? { suggestion: SUGG[q] } : {} } });
  }
  return { ok: false, json: async () => ({}) };
};
const W = H.req('utils/chatEngine/webSearch');
const CASES = [
  ['who won the world cup 2022', /2022 FIFA World Cup/, /Argentina/], ['how tall is mount everest', /Mount Everest/, /8,848/], ['how do solar panels work', /Solar panel/, /sunlight/],
  ['wat is blockchian', /Blockchain/, /ledger/, 'corrected'], ['what causes malaria', /Malaria/, /mosquito/], ['what language do they speak in brazil', /Brazil|Portuguese/, /Portuguese/],
  ['when did uganda gain independence', /Uganda/, /1962/], ['what is a router', /Router/, /network/], ['difference between ram and rom', /Random-access memory vs Read-only memory/, /RAM|memory/],
  ['history of the internet', /History of the Internet/, /Internet/], ['who is lionel messi', /Lionel Messi/, /footballer/], ['python vs javascript', /Python.*vs JavaScript/, /JavaScript/],
  ['what is the meaning of life', /Meaning of life/, /significance/], ['how many people live in nairobi', /Nairobi/, /4\.4 million/], ['where is lake victoria', /Lake Victoria/, /Great Lakes/],
  ['what is entropy', /Entropy/, /disorder|thermodynamics/], ['who was idi amin', /Idi Amin/, /president/], ['what is python', /Python \(programming language\)/, /programming language/],
  ['capital of kenya', /Kenya|Nairobi/, /Nairobi/], ['what is the population of kenya', /Kenya/, /million/],
];
(async () => {
  for (const [q, tRe, xRe, flag] of CASES) {
    const r = await W.searchWeb(q, 'FRIENDLY');
    ok(`web "${q}"`, !!r && tRe.test(r.title) && xRe.test(r.extract), r ? `-> ${r.title}${r.approx ? ' (approx)' : ''}` : '-> nothing');
    if (flag === 'corrected') ok('typo is corrected and said so', r && r.correctedTo === 'blockchain');
  }
  for (const q of ['qwzx vplm', 'what is zorgblatt flimflam']) { const r = await W.searchWeb(q, 'FRIENDLY'); ok(`web nonsense "${q}" returns nothing`, !r || !r.title); }
  // pluggable sources (the owner's own APIs)
  const E = H.req('utils/chatEngine/index'); const mem = () => ({ interactionCount: 0, lastTopic: 'general', userContext: {}, conversationHistory: [] });
  const before = (await E.processChatQuery('exchange rate usd to ugx', 'FRIENDLY', mem(), {})).reply; ok('without a source, live data is refused honestly', /can't check live info/.test(before));
  W.registerLookupSource({ id: 'rates', label: 'Rates API', first: true, handles: (raw) => /exchange rate|usd to ugx/i.test(raw), lookup: async () => ({ title: 'USD to UGX', extract: '1 USD = 3,650 UGX today.', url: 'https://rates.example/usd', confidence: 0.9, volatile: true }) });
  const viaEngine = (await E.processChatQuery('exchange rate usd to ugx', 'FRIENDLY', mem(), {})).reply; ok('registered live source answers and is credited', /3,650 UGX/.test(viaEngine) && /\[Rates API\]\(https:\/\/rates\.example/.test(viaEngine), viaEngine.slice(0, 120));
  W.registerLookupSource({ id: 'boom', label: 'Broken', first: true, handles: () => true, lookup: async () => { throw new Error('api down'); } });
  const still = await W.searchWeb('who is lionel messi', 'FRIENDLY'); ok('a throwing source is skipped, Wikipedia still answers', still && /Lionel Messi/.test(still.title));
  W.registerLookupSource({ id: 'slow', label: 'Slow', first: true, timeoutMs: 50, handles: () => true, lookup: () => new Promise((r) => setTimeout(() => r({ title: 'late', extract: 'late' }), 1000)) });
  const t0 = Date.now(); const quick = await W.searchWeb('who is lionel messi', 'FRIENDLY'); ok('a slow source times out and does not hold the answer up', quick && Date.now() - t0 < 600);
  W.registerLookupSource({ id: 'fallback', label: 'Dictionary API', handles: (raw) => /zorgblatt/.test(raw), lookup: async () => ({ title: 'zorgblatt', extract: 'A made-up word.' }) });
  const fb = await W.searchWeb('what is zorgblatt flimflam', 'FRIENDLY'); ok('a fallback source answers when Wikipedia has nothing', fb && fb.title === 'zorgblatt' && fb.sourceLabel === 'Dictionary API');
  ['rates', 'boom', 'slow', 'fallback'].forEach((id) => W.unregisterLookupSource(id)); ok('sources can be removed', W.listLookupSources().length === 0);
  const V = W.searchVariants(require(H.BUILD + '/utils/chatEngine/webAnswer.js').parseQuestion('how do solar panels work'));
  ok('search variants include singular without "work"', V.includes('solar panel') && V[0] === 'solar panels work', JSON.stringify(V));
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
