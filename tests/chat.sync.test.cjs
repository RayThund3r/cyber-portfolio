// The assistant follows the site: owner content and settings changes show up in answers without a reload.
const H = require('./server-setup.cjs'); const { ok } = H;
global.fetch = async () => { throw new Error('offline'); };
const E = H.req('utils/chatEngine/index'), K = H.req('utils/chatEngine/knowledgeBase'), O = H.req('utils/chatEngine/ownerKnowledge'), C = H.req('lib/siteContent'), S = H.req('utils/chatEngine/siteConfig');
const mem = () => ({ interactionCount: 0, lastTopic: 'general', userContext: {}, conversationHistory: [] });
const ask = async (q) => (await E.processChatQuery(q, 'FRIENDLY', mem(), {})).reply;
(async () => {
  const before = await ask('how much is a laptop screen replacement');
  ok('before: no invented price', !/UGX/.test(before));
  const content = { ...C.DEFAULT_CONTENT,
    prices: [{ id: 'p1', group: 'Phones', name: 'iPhone screen replacement', from: 150000, to: 350000, note: 'Original-quality panel.', shown: true }, { id: 'p2', group: 'Laptops', name: 'Laptop screen replacement', from: 180000, to: 0, note: '', shown: true }, { id: 'p3', group: 'Laptops', name: 'Hidden price', from: 1, to: 0, note: '', shown: false }],
    packages: [{ id: 'k1', kind: 'design', name: 'Starter Logo Pack', blurb: 'A logo with two revisions.', from: 120000, turnaround: '3 days', includes: ['3 concepts', 'Source files'], popular: true, shown: true }],
    faqs: [{ id: 'f1', q: 'Do you repair Huawei phones?', a: 'Yes, including older Huawei models.', shown: true }],
    promise: { enabled: true, title: 'My promise', points: ['Free diagnosis', '7 days on every repair'] },
    local: { ...C.DEFAULT_CONTENT.local, areas: 'Ndejje, Makindye, Kampala South', directions: 'Opposite the main stage, blue gate.' },
    remote: { enabled: false, intro: '' } };
  K.setOwnerKnowledge(O.ownerEntries(content));
  let r = await ask('how much is a laptop screen replacement'); ok('owner price is quoted', /180,000/.test(r) && /confirmed after a look/.test(r), r.slice(0, 80));
  r = await ask('iphone screen price'); ok('price range is quoted', /150,000 to UGX 350,000/.test(r));
  r = await ask('what are your prices'); ok('price list is built from owner data', /Original-quality|iPhone screen replacement/.test(r) && !/Hidden price/.test(r));
  r = await ask('do you have packages'); ok('packages come from owner data', /Starter Logo Pack/.test(r));
  r = await ask('what is in the starter logo pack'); ok('one package answers with its contents', /Source files/.test(r));
  r = await ask('do you repair huawei phones'); ok('owner FAQ answers in its own words', /older Huawei models/.test(r));
  r = await ask('do you give a warranty'); ok('owner promise answers the warranty question', /7 days on every repair/.test(r));
  r = await ask('which areas do you serve'); ok('areas are answered', /Makindye, Kampala South/.test(r) && /blue gate/.test(r));
  r = await ask('can you fix my pc remotely'); ok('remote support switched off is respected', /switched off/.test(r));
  // settings overrides
  S.applySiteOverrides({ hours: 'Mon-Sat 8am to 6pm', whatsapp: '+256700111222', email: 'new@example.com', location: 'Wandegeya, Kampala' });
  r = await ask('what time do you open'); ok('new opening hours appear immediately', /Mon-Sat 8am to 6pm/.test(r), r.slice(0, 80));
  r = await ask('your whatsapp number'); ok('new phone number appears immediately', /256700111222/.test(r), r.slice(0, 80));
  r = await ask('where is your shop'); ok('new location appears immediately', /Wandegeya/.test(r), r.slice(0, 80));
  S.applySiteOverrides({});
  r = await ask('what time do you open'); ok('clearing the override restores the default', !/Mon-Sat 8am/.test(r));
  // owner removes everything
  K.setOwnerKnowledge(O.ownerEntries(C.DEFAULT_CONTENT));
  r = await ask('how much is a laptop screen replacement'); ok('removed prices stop being quoted', !/180,000/.test(r));
  r = await ask('can you fix my pc remotely'); ok('remote support back on after the owner re-enables it', /remotely/i.test(r) && !/switched off/.test(r));
})().catch((e) => { console.error('CRASH', e); process.exit(1); });
