// One command for every automated check:  node tests/run-all.mjs        (add --stress to include two 15 s / 60-user load tests)
import { spawnSync, spawn } from 'node:child_process';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const run = (label, args, env = {}) => {
  const t = Date.now(); const r = spawnSync('node', args, { cwd: root, encoding: 'utf8', env: { ...process.env, ...env }, maxBuffer: 64 * 1024 * 1024 });
  const out = (r.stdout || '') + (r.stderr || ''); const pass = (out.match(/^PASS /gm) || []).length, fail = (out.match(/^FAIL |CRASH/gm) || []).length;
  const summary = out.split('\n').reverse().find((l) => /\d+ (core tests )?passed/.test(l));
  console.log(`${r.status === 0 ? '✅' : '❌'} ${label.padEnd(38)} ${summary ? summary.trim().padEnd(26) : `${pass} checks`.padEnd(26)} ${((Date.now() - t) / 1000).toFixed(1)}s`);
  if (r.status !== 0) console.log(out.split('\n').filter((l) => /FAIL|CRASH|Error/.test(l)).slice(0, 8).map((l) => '     ' + l).join('\n'));
  return r.status === 0;
};
console.log('Building…');
let ok = [run('compile engine → generator', ['scripts/build-engine.mjs']), run('transpile builder library', ['tests/build-lib.mjs']), run('transpile server code', ['tests/build-server.mjs'])].every(Boolean);
if (!ok) process.exit(1);
console.log('\nTests:');
const results = [
  run('engine core (property tests)', ['tests/engine.core.test.mjs']),
  run('builder preview frames', ['tests/builder.frames.test.mjs']),
  run('engine end-to-end (DOM)', ['--max-old-space-size=900', 'tests/engine.app.test.mjs']),
  run('engine ⇄ cloud inbox (real server code)', ['--max-old-space-size=900', 'tests/engine.cloud.test.mjs']),
  run('builder / Pro pipeline', ['--max-old-space-size=900', 'tests/builder.pro.test.mjs']),
  run('builder / multi-page, palettes, spam guard', ['tests/builder.pages.test.mjs']),
  run('server: storage / tickets / fuzz', ['tests/server.storage.test.cjs']),
  run('security: slots / replay / invisible text', ['tests/security.slots.test.cjs']),
  run('security: hostile requests (fuzz)', ['tests/security.server.fuzz.test.cjs']),
  run('security: concurrent chaos', ['tests/security.server.chaos.test.cjs']),
  run('security: body size limits', ['tests/security.server.limits.test.cjs']),
  run('security: admin route / lock-out', ['tests/security.server.adminroute.test.cjs']),
  run('admin: picture library', ['tests/media.test.cjs']),
  run('builder: try your brand + thumbnails', ['tests/brand.test.cjs']),
  run('assistant: builder round', ['tests/builder.assistant.test.cjs']),
  run('admin: installable app, push and hidden entry', ['tests/adminapp.test.cjs']),
  run('admin: web push (crypto, devices, delivery)', ['tests/push.test.cjs']),
  run('security: operator scripts', ['tests/security.server.ops.test.cjs']),
  run('security: builder fuzz (links, config, pages)', ['tests/security.builder.fuzz.test.mjs']),
  run('server: legacy migration', ['tests/server.migrate.test.cjs']),
  run('server: Pro order → payment → zip', ['tests/server.pro.test.cjs']),
  run('server: ai providers', ['tests/server.providers.test.cjs']),
  run('security: ai address guard (ssrf)', ['tests/security.netguard.test.cjs']),
  run('security: __Host- admin cookie', ['tests/security.hostcookie.test.cjs']),
  run('security: shared rate limiter', ['tests/security.sharedlimit.test.cjs']),
  run('builder layouts', ['tests/builder.layouts.test.cjs']),
  run('builder: copyright year rolls over', ['tests/builder.year.test.cjs']),
  run('server: launch pad', ['tests/server.launch.test.cjs']),
  run('server: assistant knowledge', ['tests/server.chatkb.test.cjs']),
  run('server: voice text', ['tests/server.voice.test.cjs']),
  run('server: file reading', ['tests/server.files.test.cjs']),
  run('server: chat hand-off text', ['tests/server.handoff.test.cjs']),
  run('server: site settings', ['tests/server.settings.test.cjs']),
  run('server: site content', ['tests/server.content.test.cjs']),
  run('privacy: public location scrub + pin', ['tests/privacy.test.cjs']),
  run('design studio + guides', ['tests/studio.test.cjs']),
  run('studio designer tools: guides, border, colour management', ['tests/studio.tools.test.cjs']),
  run('studio page commands, describe-a-design, assistant knowledge', ['tests/studio.page.test.cjs']),
  run('studio effects, photo adjustments, history, guide lock', ['tests/studio.fx.test.cjs']),
  run('studio layers: fade masks, blend modes, photo effects, assistant commands', ['tests/studio.layers.test.cjs']),
  run('studio masks and brushes: painted masks, brush presets, svg, assistant', ['tests/studio.mask.test.cjs']),
  run('visual: palette contrast, reading floor, focus ring, reduced motion', ['tests/visual.contrast.test.cjs']),
  run('live-site smoke script (against a fake site)', ['tests/scripts.smoke.test.cjs']),
  run('marketplace, devices, studio extras', ['tests/market.test.cjs']),
  run('assistant: builders and games', ['tests/jarvis.test.cjs']),
  run('payments: one claim per transaction', ['tests/payments.test.cjs']),
  run('operator tools: shops, backup, scripts', ['tests/scripts.test.cjs']),
  run('security: CSP report collector + headers', ['tests/csp.test.cjs']),
  run('admin: merged pages, old addresses, links, tabs', ['tests/admin.merge.test.cjs']),
  run('pay: network charges, cash-out cover, USSD builder', ['tests/pay.test.cjs']),
  run('assistant: pay shortcut and mobile-money charges', ['tests/pay.assistant.test.cjs']),
  run('installable app: offline page, worker, install helper', ['tests/pwa.test.cjs']),
  run('admin search: requests by reference, phone, name', ['tests/admin.palette.test.cjs']),
  run('assistant: install, offline, lost reference', ['tests/assistant.gaps.test.cjs']),
  run('environment variables are documented', ['tests/env.docs.test.cjs']),
  run('events: US and Uganda calendar + approval', ['tests/events.test.cjs']),
  run('events: year-end, New Year and moon dates', ['tests/events.newyear.test.cjs']),
  run('admin: new year checkup + model notes', ['tests/admin.newyear.test.cjs']),
  run('phone: curly quotes and photo types', ['tests/phone.test.cjs']),
  run('dialogue2: multi-turn follow-ups and KB answers', ['tests/dialogue2.test.cjs']),
  run('3D games: logic and catalogue', ['tests/games3d.test.cjs']),
  run('image: on-device picture analysis', ['tests/image.test.cjs']),
  run('customer reviews', ['tests/reviews.test.cjs']),
  run('server: saved admin login', ['tests/server.creds.test.cjs']),
  run('server: live version stamp', ['tests/server.live.test.cjs']),
  run('spam filter', ['tests/spam.test.cjs']),
  run('art gallery', ['tests/art.test.cjs']),
  run('vector art', ['tests/art.vector.test.cjs']),
  run('shop features', ['tests/shop.test.cjs']),
  run('premium: libraries', ['tests/premium.lib.test.cjs']),
  run('premium: passes, history and exports', ['tests/premium.server.test.cjs']),
  run('premium: public API and print PDF', ['tests/premium.route.test.cjs']),
  run('premium: owner API', ['tests/premium.admin.test.cjs']),
  run('premium: assistant', ['tests/premium.assistant.test.cjs']),
  run('festive effects: scenes, calendar and notice wiring', ['tests/fx.scenes.test.cjs']),
  run('festive effects: assistant', ['tests/fx.assistant.test.cjs']),
  run('place: follows the Admin location everywhere', ['tests/place.test.cjs']),
  run('legal: privacy, terms, security.txt, guides feed, policies', ['tests/legal.test.cjs']),
  run('search: ranking, spelling, what is searchable', ['tests/search.test.cjs']),
  run('automation', ['tests/automation.test.cjs']),
  run('assistant: wikipedia accuracy', ['tests/chat.web.test.cjs']),
  run('assistant: wikipedia stress (249 questions)', ['tests/chat.web2.test.cjs']),
  run('assistant: follows site changes', ['tests/chat.sync.test.cjs']),
  run('assistant: knows its own site', ['tests/chat.self.test.cjs']),
  run('assistant: stress and junk input', ['tests/chat.fuzz.test.cjs']),
  run('server: security round 52', ['tests/security2.test.cjs']),
  run('live updates', ['tests/live.test.cjs']),
  run('no emoji in the interface', ['tests/noemoji.test.cjs']),
  run('file context for the AI', ['tests/filecontext.test.cjs']),
  run('server: world knowledge', ['tests/server.world.test.cjs']),
  run('server: web answers', ['tests/server.webanswer.test.cjs']),
  run('server: stress', ['tests/server.stress.test.cjs']),
  run('server: attack battery', ['tests/server.attack.test.cjs']),
  run('server: restore after wipe', ['tests/server.restore.test.cjs']),
  run('server: cloud inbox', ['tests/server.cloud.test.cjs']),
  run('server: AI route', ['tests/server.ai.test.cjs']),
];
ok = results.every(Boolean);
if (process.argv.includes('--stress')) {
  console.log('\nStress (local harness):');
  const h = spawn('node', ['tests/http-harness.cjs', '8799'], { cwd: root, stdio: 'ignore' });
  await new Promise((r) => setTimeout(r, 2000));
  ok = run('load test: builder, 60 users × 15 s', ['scripts/stress.mjs', 'http://localhost:8799', '--users', '60', '--seconds', '15']) && ok;
  ok = run('load test: cloud inbox, 60 users × 15 s', ['scripts/stress.mjs', 'http://localhost:8799', '--cloud', '--users', '60', '--seconds', '15']) && ok;
  h.kill();
}
console.log(ok ? '\nALL GREEN ✅' : '\nSOMETHING FAILED ❌'); process.exit(ok ? 0 : 1);
