// Festive effects: every effect name is drawable, scenes stay capped / finite / finish, and the events calendar maps to them.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const S = H.req('lib/events/fxScenes'), C = H.req('lib/events/calendar'), CF = H.req('lib/events/config'), FX = H.req('lib/events/fx');
const fs = require('fs'), path = require('path');

const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
function stubCtx() {
  const st = { calls: 0, bad: 0, maxPath: 0, arcs: 0 };
  const target = {};
  const ctx = new Proxy(target, {
    get(t, k) {
      if (k === 'stats') return st;
      if (k in t) return t[k];
      return (...a) => { st.calls++; for (const v of a) if (typeof v === 'number' && !Number.isFinite(v)) st.bad++; if (k === 'arc' || k === 'ellipse') st.arcs++; };
    },
    set(t, k, v) { if (typeof v === 'number' && !Number.isFinite(v)) st.bad++; t[k] = v; return true; },
  });
  return ctx;
}
const run = (fx, o, frames = 4200, fadeAt = 300) => {
  const sc = S.makeScene(fx, { w: 390, h: 800, small: true, accent: '#22d3ee', rnd: seeded(7), ...o });
  const ctx = stubCtx(); let doneAt = -1;
  for (let i = 0; i < frames; i++) {
    const fading = i > fadeAt; sc.step(1, i * 16.7, fading); sc.draw(ctx);
    if (fading && doneAt < 0 && sc.done()) doneAt = i;
  }
  return { sc, ctx, doneAt };
};

ok('nine scene effects', S.SCENE_FX.length === 9);
ok('isSceneFx knows them and rejects others', S.SCENE_FX.every((f) => S.isSceneFx(f)) && !S.isSceneFx('snow') && !S.isSceneFx('none'));
const LEGACY = ['confetti', 'snow', 'hearts', 'lanterns', 'stars', 'leaves', 'rain', 'matrix', 'barrel'];
ok('every effect name is either a scene or a built-in one', FX.FX_NAMES.every((f) => S.isSceneFx(f) || LEGACY.includes(f)));
ok('every scene is listed in FX_NAMES', S.SCENE_FX.every((f) => FX.FX_NAMES.includes(f)));
const src = fs.readFileSync(path.join(__dirname, '..', 'src/components/site/FxLayer.tsx'), 'utf8');
ok('FxLayer hands scenes to makeScene', /isSceneFx\(fx\)/.test(src) && /makeScene\(/.test(src));
ok('FxLayer fades scenes out smoothly and hard-stops', /opacity/.test(src) && /ms \+ 1500/.test(src));
ok('FxLayer still honours reduced motion and hidden tabs', /prefers-reduced-motion/.test(src) && (src.match(/document\.hidden/g) || []).length >= 2);

for (const fx of S.SCENE_FX) {
  const { ctx, doneAt } = run(fx);
  ok(`${fx}: draws something`, ctx.stats.calls > 50, String(ctx.stats.calls));
  ok(`${fx}: no NaN or Infinity anywhere`, ctx.stats.bad === 0, String(ctx.stats.bad));
  ok(`${fx}: finishes after it is told to fade`, doneAt > 300 && doneAt < 4100, String(doneAt));
  const a = run(fx, { rnd: seeded(99) }), b = run(fx, { rnd: seeded(99) });
  ok(`${fx}: same seed gives the same picture`, a.ctx.stats.calls === b.ctx.stats.calls);
  const big = run(fx, { small: false, w: 1280, h: 720 });
  ok(`${fx}: works at laptop size`, big.ctx.stats.bad === 0 && big.ctx.stats.calls > 50);
}

// caps: phones draw fewer particles than laptops, and neither grows without bound
for (const fx of ['petals', 'eggs', 'bats', 'gears', 'flag', 'fireworks']) {
  const small = run(fx, { small: true }, 600, 9999).ctx.stats.calls, big = run(fx, { small: false, w: 1280, h: 720 }, 600, 9999).ctx.stats.calls;
  ok(`${fx}: phones get a lighter load than laptops`, small < big, `${small} < ${big}`);
}
// slow effects must already be on screen at the first paint (gears rise from the bottom, bats fly in from the sides)
for (const fx of ['gears', 'bats']) { const r = run(fx, {}, 1, 9999); ok(`${fx}: something is visible on the very first frame`, r.ctx.stats.calls > 3, String(r.ctx.stats.calls)); }
// never at 0 size or with a degenerate screen
for (const fx of S.SCENE_FX) {
  let threw = false; try { run(fx, { w: 1, h: 1 }, 60, 30); } catch { threw = true; }
  ok(`${fx}: survives a 1px screen`, !threw);
}
// a long gap between frames (tab came back) must not teleport things into NaN
{ const sc = S.makeScene('fireworks', { w: 390, h: 800, small: true, accent: '#22d3ee', rnd: seeded(3) }); const ctx = stubCtx(); sc.step(3, 50, false); sc.step(3, 100, false); sc.draw(ctx); ok('a big frame gap is clamped by the caller and survives', ctx.stats.bad === 0); }

// calendar mapping
const fx = (id) => C.EVENTS.find((e) => e.id === id)?.fx;
const MAP = { 'new-year': 'fireworks', 'us-july4': 'fireworks', christmas: 'lights', easter: 'eggs', halloween: 'bats', 'ug-womens': 'petals', 'ug-mothers': 'petals', 'ug-labour': 'gears', 'us-labor': 'gears', 'repair-day': 'gears', 'pi-day': 'pi', 'may-4': 'warp', 'ug-independence': 'flag' };
for (const [id, want] of Object.entries(MAP)) ok(`${id} plays ${want}`, fx(id) === want, String(fx(id)));
ok('every built-in event uses a known effect', C.EVENTS.every((e) => e.fx === 'none' || FX.FX_NAMES.includes(e.fx)));
ok('solemn events still never carry effects', C.EVENTS.filter((e) => e.tone === 'solemn').every((e) => e.fx === 'none'));
ok('at least 14 different effects are used by the calendar', new Set(C.EVENTS.map((e) => e.fx).filter((f) => f !== 'none')).size >= 14);

// owner events: the new effects are selectable, junk is not, solemn is stripped
const mk = (f, tone) => CF.sanitizeEventsCfg({ custom: [{ name: 'Match night', from: '2026-12-20', fx: f, tone }] }).custom[0];
for (const f of S.SCENE_FX) ok(`owner event keeps the ${f} effect`, mk(f).fx === f);
ok('owner event rejects an unknown effect', mk('exploding-cats').fx === 'none');
ok('owner event cannot use matrix or barrel (kept for easter eggs)', mk('matrix').fx === 'none' && mk('barrel').fx === 'none');
ok('events config: "keep celebrating" defaults on and is kept when switched off', CF.sanitizeEventsCfg({}).ambient === true && CF.sanitizeEventsCfg({ ambient: false }).ambient === false && CF.sanitizeEventsCfg({ ambient: 'no' }).ambient === true && CF.DEFAULT_EVENTS_CFG.ambient === true);
const rib = fs.readFileSync(path.join(__dirname, '..', 'src/components/site/EventRibbon.tsx'), 'utf8');
ok('the ribbon leads with the effect: long opening show, capped returns, strip folds into a pill', /OPENING_MS = 9000/.test(rib) && /AMBIENT_MAX = 5/.test(rib) && /AMBIENT_EVERY_MS = 100_000/.test(rib) && /COLLAPSE_AFTER_MS = 10_000/.test(rib) && /sys_fx_seen/.test(rib) && /sys_event_pill/.test(rib));
ok('the ribbon never plays for reduced motion or save-data, and solemn days stay quiet', /prefers-reduced-motion/.test(rib) && /saveData/.test(rib) && /ev\.tone === 'solemn'/.test(rib));
const panel = fs.readFileSync(path.join(__dirname, '..', 'src/components/admin/EventsPanel.tsx'), 'utf8');
ok('admin offers the keep-celebrating switch', /cfg\.ambient/.test(panel) && /Keep celebrating through the day/.test(panel));
ok('admin picker offers every owner-selectable effect', S.SCENE_FX.every((f) => panel.includes(`'${f}'`)));

// chat system notice: a mode change is a notice line, never a bubble that sticks to the greeting
const rd = (f) => fs.readFileSync(path.join(__dirname, '..', f), 'utf8');
ok('Message type has the notice flag', /notice\?: boolean/.test(rd('src/utils/chatEngine/types.ts')));
const ctl = rd('src/components/chat/useChatController.ts');
ok('both mode changes are announced as notices', (ctl.match(/\{ notice: true \}/g) || []).length >= 1 && /SYS_MODE: \[EXPERT\]/.test(ctl) && /Friendly mode on/.test(ctl));
const lst = rd('src/components/chat/MessageList.tsx');
ok('a notice never counts as the latest bot reply and breaks grouping on both sides', /!m\.notice/.test(lst) && /prev\.notice/.test(lst) && /next\.notice|m\.notice/.test(lst));
ok('voice mode ignores notices', /!m\.notice/.test(rd('src/components/chat/VoiceMode.tsx')));
ok('exported transcripts label a notice as System, not Assistant', /'System'/.test(rd('src/components/chat/chatUtils.ts')));
const bub = rd('src/components/chat/MessageBubble.tsx');
ok('the bubble renders a notice as a status line before any bubble or action', /if \(msg\.notice\) return <NoticeLine/.test(bub) && /role="status"/.test(bub) && /sr-only/.test(bub) && /prefers-reduced-motion/.test(bub));

console.log(fail ? 'fx.scenes FAILED' : 'fx.scenes ok'); process.exit(fail ? 1 : 0);
