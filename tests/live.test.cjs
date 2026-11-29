// Live updates: the stamp changes on every publish, the cache never hides a change, build id is exposed.
const H = require('./server-setup.cjs');
const { ok } = H;
(async () => {
  const L = H.req('server/liveVersion');
  const a = await L.getSiteVersionCached();
  await L.publishChange('/services');
  const b = await L.getSiteVersionCached();
  ok('live: publishing changes the stamp immediately (no stale cache)', a !== b && b !== '0');
  await L.bumpSiteVersion();
  const c = await L.getSiteVersionCached();
  ok('live: every bump is a new stamp', c !== b);
  ok('live: build id is a string', typeof L.BUILD_ID === 'string');
  console.log(process.exitCode ? 'SOMETHING FAILED' : 'live ok');
})();
