const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
(async () => {
  process.env.DATA_DIR = require('fs').mkdtempSync(require('path').join(require('os').tmpdir(), 'rv-'));
  const S = H.req('server/store'), R = H.req('server/reviews');
  const t = await S.createTicket({ kind: 'repair', name: 'Amina Nakato', email: '', phone: '0700123456', details: 'screen replacement' });
  let r = await R.submitReview(t.id, '0700123456', 5, 'Fast and honest, thank you');
  ok('cannot review before the job is done', !r.ok);
  await S.mutateTicket(t.id, (x) => { x.status = 'COMPLETED'; });
  r = await R.submitReview(t.id, '0799999999', 5, 'Fast and honest, thank you'); ok('wrong phone refused', !r.ok);
  r = await R.submitReview(t.id, '0700123456', 5, 'hi'); ok('too short refused', !r.ok);
  r = await R.submitReview(t.id, '0700 123 456', 9, 'Fast and honest, thank you'); ok('owner can review, rating capped, pending by default', r.ok && r.status === 'pending');
  r = await R.submitReview(t.id, '0700123456', 5, 'Fast and honest, thank you'); ok('only one review per request', !r.ok);
  ok('shows in inbox with first name only', (await R.listInbox())[0].name === 'Amina' && (await R.listInbox())[0].rating === 5);
  await R.decideReview(t.id, true);
  const c = await S.getSiteContent(); ok('approving publishes it on the site', c.reviews.some((x) => x.text.startsWith('Fast') && x.shown));
  console.log(fail ? 'SOMETHING FAILED' : 'reviews ok'); process.exitCode = fail ? 1 : 0;
})();
