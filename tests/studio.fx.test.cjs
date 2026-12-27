// Art studio, next phase: layer effects, photo adjustments (levels / curves), finish (vignette, grain), history names, text case, guide lock.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H;
const E = H.req('lib/designStudio/effects'), A = H.req('lib/designStudio/adjust'), Hs = H.req('lib/designStudio/history'), G = H.req('lib/designStudio/guides'), M = H.req('lib/designStudio/model');
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
// ---------- shadows
ok('six shadow presets, none first', E.SHADOW_PRESETS.length === 6 && E.SHADOW_PRESETS[0].id === 'none' && E.SHADOW_PRESETS[0].fx === null);
const dirty = E.cleanShadow({ x: 9, y: -9, blur: 'a', color: 'red', opacity: 5 });
ok('cleanShadow clamps and defaults junk', dirty.x === 0.5 && dirty.y === -0.5 && dirty.blur === 0.08 && dirty.color === '#000000' && dirty.opacity === 1);
ok('cleanShadow of nothing is null', E.cleanShadow(null) === null && E.cleanShadow('x') === null && E.cleanShadow(5) === null);
ok('cleanShadow is idempotent', JSON.stringify(E.cleanShadow(dirty)) === JSON.stringify(dirty));
const legacyT = E.shadowFor({ kind: 'text', shadow: true }, 100, 2), legacyS = E.shadowFor({ kind: 'rect', shadow: true }, 400, 2);
ok('the old on/off shadow looks exactly as before (text)', legacyT.color === 'rgba(0,0,0,0.45)' && near(legacyT.blur, 100 * 0.18 * 2) && near(legacyT.oy, 100 * 0.06 * 2) && legacyT.ox === 0);
ok('the old on/off shadow looks exactly as before (shape)', legacyS.color === 'rgba(0,0,0,0.42)' && near(legacyS.blur, Math.max(6, 400 * 0.08) * 2) && near(legacyS.oy, Math.max(3, 400 * 0.035) * 2));
ok('no shadow flag, no fx = nothing', E.shadowFor({ kind: 'rect' }, 100, 1) === null);
const tuned = E.shadowFor({ kind: 'rect', shadow: true, fx: { shadow: { x: 0.1, y: 0.2, blur: 0.3, color: '#ff0000', opacity: 0.5 } } }, 200, 2);
ok('a tuned shadow wins over the old flag and scales with size and zoom', tuned.color === 'rgba(255,0,0,0.5)' && near(tuned.ox, 40) && near(tuned.oy, 80) && near(tuned.blur, 120));
ok('the same effect on a bigger item is bigger', E.shadowFor({ kind: 'rect', fx: { shadow: E.SHADOW_PRESETS[1].fx } }, 400, 1).blur === 2 * E.shadowFor({ kind: 'rect', fx: { shadow: E.SHADOW_PRESETS[1].fx } }, 200, 1).blur);
ok('presetOf finds the preset a shadow matches, else custom', E.presetOf(E.SHADOW_PRESETS[3].fx) === 'lift' && E.presetOf(null) === 'none' && E.presetOf({ x: 0.3, y: 0.3, blur: 0.3, color: '#123456', opacity: 0.5 }) === 'custom');
ok('every preset survives cleaning unchanged', E.SHADOW_PRESETS.filter((p) => p.fx).every((p) => E.presetOf(E.cleanShadow(p.fx)) === p.id));
// ---------- finish (vignette and grain)
ok('no finish by default and junk is safe', !E.hasFinish(E.finishOf({})) && !E.hasFinish(E.finishOf({ finish: 'x' })) && JSON.stringify(E.finishOf({ finish: { vignette: 900, grain: -4 } })) === '{"vignette":100,"grain":0}');
ok('finish strengths turn into sensible alphas', near(E.vignetteAlpha(100), 0.75) && E.vignetteAlpha(0) === 0 && E.grainAlpha(100) > 0 && E.grainAlpha(100) < 0.6);
const t1 = E.grainTile(64, 7), t2 = E.grainTile(64, 7), t3 = E.grainTile(64, 8);
ok('the grain tile is the right size, opaque, grey, and the same every time (screen = download)', t1.length === 64 * 64 * 4 && t1.every((v, i) => (i % 4 === 3 ? v === 255 : true)) && Buffer.compare(Buffer.from(t1), Buffer.from(t2)) === 0 && Buffer.compare(Buffer.from(t1), Buffer.from(t3)) !== 0);
ok('grain pixels are grey (r = g = b) and vary', (() => { let same = true, vary = false; for (let i = 0; i < t1.length; i += 4) { if (t1[i] !== t1[i + 1] || t1[i] !== t1[i + 2]) same = false; if (t1[i] !== t1[0]) vary = true; } return same && vary; })());
// ---------- adjust: identity and cleaning
ok('an empty adjustment is the identity', A.isIdentity({}) && A.isIdentity(null) && A.isIdentity(undefined) && A.isIdentity({ gamma: 1, inLo: 0, inHi: 255, temp: 0 }));
ok('values that mean no change are dropped', Object.keys(A.cleanAdjust({ gamma: 1, outLo: 0, outHi: 255, temp: 0, tint: 0, posterize: 1, threshold: 0 })).length === 0);
const ca = A.cleanAdjust({ inLo: 300, inHi: -5, gamma: 99, temp: 500, posterize: 99, threshold: 999, invert: 'yes', curve: 'x' });
ok('cleanAdjust clamps everything and ignores junk', ca.inLo < ca.inHi && ca.inLo >= 0 && ca.inHi <= 255 && ca.gamma === 3 && ca.temp === 100 && ca.posterize === 16 && ca.threshold === 255 && ca.invert === undefined && ca.curve === undefined);
ok('levels always keep black below white', (() => { const c = A.cleanAdjust({ inLo: 200, inHi: 100 }); return c.inLo < c.inHi; })());
ok('cleanAdjust is idempotent', JSON.stringify(A.cleanAdjust(ca)) === JSON.stringify(ca) && [null, 'x', 4, []].every((v) => Object.keys(A.cleanAdjust(v)).length === 0));
ok('a curve is sorted, de-duplicated, capped at 8 points; a plain diagonal is dropped, and a middle point you just added is kept', (() => { const c = A.cleanAdjust({ curve: [[200, 210], [0, 0], [100, 80], [100, 90], [255, 255]] }); const flat = A.cleanAdjust({ curve: [[0, 0], [255, 255]] }); const many = A.cleanAdjust({ curve: Array.from({ length: 20 }, (_, i) => [i * 12, 255 - i * 12]) }); return c.curve.length === 4 && c.curve[0][0] === 0 && c.curve.every((p, i, a) => i === 0 || p[0] > a[i - 1][0]) && flat.curve === undefined && A.cleanAdjust({ curve: [[0, 0], [128, 128], [255, 255]] }).curve.length === 3 && A.isIdentity({ curve: [[0, 0], [128, 128], [255, 255]] }) && !A.isIdentity({ curve: [[0, 0], [128, 100], [255, 255]] }) && many.curve.length <= 8; })());
// ---------- adjust: the maths
const px = (r, g, b) => new Uint8ClampedArray([r, g, b, 255]);
const run = (adj, r, g, b) => { const d = px(r, g, b); A.applyAdjust(d, adj); return [d[0], d[1], d[2], d[3]]; };
ok('the identity changes nothing', JSON.stringify(run({}, 12, 99, 250)) === '[12,99,250,255]');
ok('invert flips every channel and leaves alpha alone', JSON.stringify(run({ invert: true }, 0, 100, 255)) === '[255,155,0,255]');
ok('levels stretch the range: black point and white point', (() => { const a = run({ inLo: 50, inHi: 200 }, 50, 125, 200); return a[0] === 0 && a[2] === 255 && a[1] > 120 && a[1] < 135; })());
ok('levels clip below the black point and above the white point', (() => { const a = run({ inLo: 50, inHi: 200 }, 10, 10, 240); return a[0] === 0 && a[2] === 255; })());
ok('gamma above 1 brightens the midtones, below 1 darkens them, ends stay put', (() => { const up = run({ gamma: 2 }, 128, 128, 128)[0], dn = run({ gamma: 0.5 }, 128, 128, 128)[0], e = run({ gamma: 2 }, 0, 255, 0); return up > 128 && dn < 128 && e[0] === 0 && e[1] === 255; })());
ok('output levels lift the blacks and drop the whites (faded look)', (() => { const a = run({ outLo: 40, outHi: 220 }, 0, 128, 255); return a[0] === 40 && a[2] === 220; })());
ok('warmth adds red and removes blue; coolness does the opposite', (() => { const w = run({ temp: 60 }, 128, 128, 128), c = run({ temp: -60 }, 128, 128, 128); return w[0] > 128 && w[2] < 128 && c[0] < 128 && c[2] > 128; })());
ok('tint moves green against pink', (() => { const p = run({ tint: 60 }, 128, 128, 128), g = run({ tint: -60 }, 128, 128, 128); return p[1] < 128 && g[1] > 128; })());
ok('posterize 2 leaves only black and white per channel; 4 leaves 4 levels', (() => { const l2 = new Set(), l4 = new Set(); for (let v = 0; v < 256; v++) { l2.add(run({ posterize: 2 }, v, v, v)[0]); l4.add(run({ posterize: 4 }, v, v, v)[0]); } return l2.size === 2 && l4.size === 4; })());
ok('threshold makes pure black and white by brightness', JSON.stringify(run({ threshold: 128 }, 250, 250, 250)) === '[255,255,255,255]' && JSON.stringify(run({ threshold: 128 }, 20, 20, 20)) === '[0,0,0,255]' && run({ threshold: 128 }, 255, 0, 0)[0] === 0);
ok('adjusting never touches alpha', (() => { const d = new Uint8ClampedArray([10, 20, 30, 77]); A.applyAdjust(d, { invert: true, temp: 50, gamma: 2 }); return d[3] === 77; })());
ok('invert twice (in one pass with a flat curve) is stable; applying invert to invert returns the original', (() => { const d = px(33, 66, 199); A.applyAdjust(d, { invert: true }); A.applyAdjust(d, { invert: true }); return d[0] === 33 && d[1] === 66 && d[2] === 199; })());
// ---------- curves
const lut = A.curveLut([[0, 0], [255, 255]]);
ok('a straight curve is the identity', lut.length === 256 && [0, 1, 64, 128, 200, 255].every((i) => lut[i] === i));
const s = A.curveLut([[0, 0], [64, 40], [192, 215], [255, 255]]);
ok('an S-curve pulls shadows down and lifts highlights, ends fixed', s[0] === 0 && s[255] === 255 && s[64] === 40 && s[192] === 215 && s[100] < 100 + 1 && s[220] >= 220);
ok('a curve through monotone points never goes backwards (no solarising)', (() => { for (const pts of [[[0, 0], [64, 40], [192, 215], [255, 255]], [[0, 255], [255, 0]], [[0, 30], [100, 31], [200, 220], [255, 255]], [[0, 0], [10, 250], [20, 255], [255, 255]]]) { const l = A.curveLut(pts); const inc = pts.every((p, i) => i === 0 || p[1] >= pts[i - 1][1]), dec = pts.every((p, i) => i === 0 || p[1] <= pts[i - 1][1]); if (inc) for (let i = 1; i < 256; i++) if (l[i] < l[i - 1]) return false; if (dec) for (let i = 1; i < 256; i++) if (l[i] > l[i - 1]) return false; } return true; })());
ok('a curve never overshoots 0 to 255', (() => { const l = A.curveLut([[0, 0], [5, 250], [255, 255]]); return l.every((v) => v >= 0 && v <= 255); })());
ok('a curve applies to the picture', run({ curve: [[0, 0], [255, 128]] }, 255, 255, 255)[0] === 128);
ok('fewer than two points falls back to a straight line', A.curveLut([]).every((v, i) => v === i) && A.curveLut([[10, 10]]).every((v, i) => v === i));
// ---------- histogram and auto levels
const flat = []; for (let i = 0; i < 1000; i++) flat.push(100, 100, 100, 255);
const hg = A.histogram(new Uint8ClampedArray(flat));
ok('histogram counts the brightness of each pixel and ignores see-through pixels', hg.l[100] === 1000 && hg.max >= 1 && A.histogram(new Uint8ClampedArray([5, 5, 5, 0])).l.every((v) => v === 0));
const dull = []; for (let v = 60; v <= 180; v++) for (let k = 0; k < 20; k++) dull.push(v, v, v, 255);
const al = A.autoLevels(new Uint8ClampedArray(dull));
ok('auto levels finds the real black and white of a dull picture', al.inLo >= 58 && al.inLo <= 70 && al.inHi >= 170 && al.inHi <= 182);
ok('auto levels leaves a picture alone when it has no usable range', JSON.stringify(A.autoLevels(new Uint8ClampedArray(flat))) === '{"inLo":0,"inHi":255}' && JSON.stringify(A.autoLevels(new Uint8ClampedArray([]))) === '{"inLo":0,"inHi":255}');
ok('applying the auto levels stretches the dull picture to the full range', (() => { const a = run(al, 60, 60, 60), b = run(al, 180, 180, 180); return a[0] <= 4 && b[0] >= 250; })());
ok('every preset is valid and survives cleaning; Original is the identity', A.ADJUST_PRESETS.length >= 8 && A.ADJUST_PRESETS[0].id === 'none' && A.isIdentity(A.ADJUST_PRESETS[0].adj) && A.ADJUST_PRESETS.slice(1).every((p) => !A.isIdentity(p.adj) && JSON.stringify(A.cleanAdjust(p.adj)) === JSON.stringify(p.adj)));
ok('lookup tables are 256 long per channel', (() => { const t = A.buildLuts({ gamma: 1.5, temp: 20 }); return t.r.length === 256 && t.g.length === 256 && t.b.length === 256; })());
// ---------- history names
const mk = (over) => ({ id: 'l1', kind: 'rect', x: 0, y: 0, w: 100, h: 100, opacity: 1, fill: 'accent', ...over });
const doc = (layers, o = {}) => ({ w: 1000, h: 1000, palette: 'x', bgStyle: 'solid', layers, ...o });
const d1 = doc([mk({})]);
ok('describeChange: add / delete / move / resize / turn / edit text', Hs.describeChange(doc([]), d1) === 'Added the box' && Hs.describeChange(d1, doc([])) === 'Deleted the box' && Hs.describeChange(d1, doc([mk({ x: 5 })])) === 'Moved the box' && Hs.describeChange(d1, doc([mk({ w: 200 })])) === 'Resized the box' && Hs.describeChange(d1, doc([mk({ rot: 10 })])) === 'Turned the box');
const t0 = doc([mk({ kind: 'text', text: 'Hello world' })]);
ok('describeChange names a text layer by its words', Hs.describeChange(doc([]), t0) === 'Added "Hello world"' && Hs.describeChange(t0, doc([mk({ kind: 'text', text: 'Bye' })])) === 'Edited "Bye"');
ok('describeChange: colour, fade, hide, lock, style, shadow, adjust', Hs.describeChange(d1, doc([mk({ fill: 'ink' })])).startsWith('Changed the colour') && Hs.describeChange(d1, doc([mk({ opacity: 0.5 })])).startsWith('Faded') && Hs.describeChange(d1, doc([mk({ hidden: true })])).startsWith('Hid') && Hs.describeChange(doc([mk({ hidden: true })]), d1).startsWith('Showed') && Hs.describeChange(d1, doc([mk({ locked: true })])).startsWith('Locked') && Hs.describeChange(t0, doc([mk({ kind: 'text', text: 'Hello world', bold: true })])).startsWith('Styled') && Hs.describeChange(d1, doc([mk({ fx: { shadow: E.SHADOW_PRESETS[1].fx } })])).includes('shadow') && Hs.describeChange(d1, doc([mk({ adjust: { invert: true } })])).startsWith('Adjusted'));
ok('describeChange: page-level changes', Hs.describeChange(d1, doc([mk({})], { guides: { rulers: true } })) === 'Changed the page guides' && Hs.describeChange(d1, doc([mk({})], { finish: { vignette: 20 } })) === 'Changed the finish' && Hs.describeChange(d1, doc([mk({})], { w: 500 })) === 'Resized the canvas' && Hs.describeChange(d1, doc([mk({})], { palette: 'y' })) === 'Changed the palette');
ok('describeChange: many items, reorder, replace, no previous', Hs.describeChange(doc([mk({ id: 'a' }), mk({ id: 'b' })]), doc([mk({ id: 'a', x: 9 }), mk({ id: 'b', x: 9 })])) === 'Changed 2 items' && Hs.describeChange(doc([mk({ id: 'a' }), mk({ id: 'b' })]), doc([mk({ id: 'b' }), mk({ id: 'a' })])) === 'Reordered the layers' && Hs.describeChange(doc([mk({ id: 'a' })]), doc([mk({ id: 'z' })])) === 'Replaced the design' && Hs.describeChange(undefined, d1) === 'Start');
ok('describeChange names the page border sensibly', Hs.describeChange(doc([]), doc([mk({ kind: 'draw', name: 'border' })])) === 'Added the page border');
ok('describeChange never throws on odd input', [[{ layers: [] }, { layers: [] }], [doc([mk({ text: 'x'.repeat(500), kind: 'text' })]), doc([])]].every(([a, b]) => typeof Hs.describeChange(a, b) === 'string'));
const steps = Hs.historySteps([doc([]), d1], doc([mk({ x: 4 })]));
ok('history steps run newest first with how far back each one is', steps.length === 3 && steps[0].label === 'Moved the box' && steps[0].back === 0 && steps[1].label === 'Added the box' && steps[1].back === 1 && steps[2].label === 'Start' && steps[2].back === 2);
ok('history is capped', Hs.historySteps(Array.from({ length: 80 }, () => d1), d1, 30).length <= 30 && Hs.historySteps([], d1).length === 1);
// ---------- text case
ok('upper / lower', Hs.changeCase('Hello World', 'upper') === 'HELLO WORLD' && Hs.changeCase('Hello World', 'lower') === 'hello world');
ok('title case capitalises each word, even after a hyphen or a quote', Hs.changeCase('the QUICK brown-fox', 'title') === 'The Quick Brown-Fox' && Hs.changeCase('say "hello there"', 'title') === 'Say "Hello There"');
ok('sentence case capitalises the start of each sentence', Hs.changeCase('HELLO there. how ARE you? fine!', 'sentence') === 'Hello there. How are you? Fine!');
ok('accented letters are handled and empty is empty', Hs.changeCase('\u00e9cole normale', 'title') === '\u00c9cole Normale' && Hs.changeCase('', 'title') === '');
// ---------- long words fit their box
const wd = (w, size) => w.length * size * 0.6;
ok('fitWordsSize leaves a size alone when every word fits', Hs.fitWordsSize(['Hello', 'World'], 1000, 100, wd) === 100);
ok('fitWordsSize shrinks until the longest word fits', (() => { const s = Hs.fitWordsSize(['Fresh', 'Cuts', 'Barbershop'], 940, 205, wd); return s < 205 && wd('Barbershop', s) <= 940 && s >= 12; })());
ok('fitWordsSize never goes below the floor and survives junk', Hs.fitWordsSize(['Supercalifragilistic'], 40, 30, wd) === 12 && Hs.fitWordsSize([], 100, 50, wd) === 50 && Hs.fitWordsSize(['a'], 0, 50, wd) === 50 && Hs.fitWordsSize(['abc'], NaN, 50, wd) === 50);
ok('fitWordsSize is stable (fitting twice changes nothing)', (() => { const a = Hs.fitWordsSize(['Barbershop'], 600, 200, wd); return Hs.fitWordsSize(['Barbershop'], 600, a, wd) === a; })());
ok('fitLabel: a label that fits changes nothing; the pill widens when the words do not; the words shrink only when the page is too narrow', (() => {
  const w = (s) => (size) => 13 * size * 0.6; const pill = { x: 80, w: 324 }, text = { x: 120, w: 216, size: 49 };
  const fits = Hs.fitLabel({ x: 80, w: 900 }, text, 1080, w(), 86); const grown = Hs.fitLabel(pill, text, 1080, w(), 86); const narrow = Hs.fitLabel(pill, text, 500, w(), 40);
  return fits.pillW === 900 && fits.size === 49 && grown.pillW > 324 && grown.pillW <= 1080 - 86 - 80 && grown.size === 49 && grown.textW >= 13 * 49 * 0.6 && narrow.size < 49 && narrow.pillW <= 500 - 40 - 80;
})());
// ---------- guide lock
ok('guides are not locked by default; the flag is cleaned', G.defaultGuides().lock === false && G.cleanGuides({ lock: 'yes' }).lock === false && G.cleanGuides({ lock: true }).lock === true);
ok('a locked state survives cleaning and old saves load unlocked', G.guidesOf({ guides: { lock: true } }).lock === true && G.guidesOf({ guides: { rulers: true } }).lock === false);
// ---------- dragging guide lines
const pg = { w: 1000, h: 800 }; const g0 = G.cleanGuides({ gx: [100, 500], gy: [300] });
ok('guideAt finds the nearest line within reach, on either axis', JSON.stringify(G.guideAt(g0, { x: 104, y: 50 }, 10)) === '{"axis":"x","at":100}' && JSON.stringify(G.guideAt(g0, { x: 700, y: 296 }, 10)) === '{"axis":"y","at":300}' && G.guideAt(g0, { x: 300, y: 600 }, 10) === null);
ok('guideAt picks the closer of two lines', JSON.stringify(G.guideAt(G.cleanGuides({ gx: [100, 110] }), { x: 108, y: 0 }, 10)) === '{"axis":"x","at":110}');
ok('guideAt ignores a page with no guides', G.guideAt(G.defaultGuides(), { x: 5, y: 5 }, 50) === null);
const m1 = G.moveGuide(pg, g0, 'x', 100, 250.04);
ok('moving a line replaces it and keeps the list sorted and clean', JSON.stringify(m1.gx) === '[250,500]' && JSON.stringify(m1.gy) === '[300]');
ok('a new line (from = null) is added', JSON.stringify(G.moveGuide(pg, g0, 'y', null, 650).gy) === '[300,650]');
ok('dropping a line off the page (or null) removes it', JSON.stringify(G.moveGuide(pg, g0, 'x', 100, -3).gx) === '[500]' && JSON.stringify(G.moveGuide(pg, g0, 'x', 500, 1001).gx) === '[100]' && JSON.stringify(G.moveGuide(pg, g0, 'y', 300, null).gy) === '[]');
ok('dropping a line on top of another merges them', JSON.stringify(G.moveGuide(pg, g0, 'x', 100, 500).gx) === '[500]');
ok('a line dragged in many steps ends where it was dropped', (() => { let g = g0, at = 100; for (const v of [120, 180.33, 260, 333.3]) { g = G.moveGuide(pg, g, 'x', at, v); at = Math.round(v * 10) / 10; } return JSON.stringify(g.gx) === '[333.3,500]'; })());
ok('moveGuide keeps every other setting', (() => { const g = G.cleanGuides({ rulers: true, unit: 'mm', margin: 5, gx: [10] }); const n = G.moveGuide(pg, g, 'x', 10, 20); return n.rulers === true && n.unit === 'mm' && n.margin === 5; })());
ok('a line only snaps to the middle when close', G.snapGuide(497, 1000, 6) === 500 && G.snapGuide(480, 1000, 6) === 480);
ok('moveGuide survives junk', (() => { try { G.moveGuide(pg, g0, 'x', NaN, NaN); G.moveGuide(pg, g0, 'y', 99999, Infinity); return true; } catch { return false; } })());
// ---------- the model accepts the new fields
ok('Layer fx, Layer adjust and Doc finish are plain data that round-trips through JSON', (() => { const l = mk({ fx: { shadow: E.SHADOW_PRESETS[2].fx }, adjust: { gamma: 1.2 } }); return JSON.stringify(JSON.parse(JSON.stringify(l))) === JSON.stringify(l); })());
// ---------- the assistant
const J = H.req('utils/chatEngine/jarvis'), K = H.req('utils/chatEngine/siteKnowledge'); const S = { pathname: '/art/studio' };
const act = (q, ctx = S) => { const pl = J.planStudio(q, ctx); return pl && pl.actions && pl.actions[0]; };
const is = (a, o) => !!a && Object.entries(o).every(([k, v]) => a[k] === v);
ok('assistant: shadows and glows', is(act('add a neon glow'), { do: 'fx', preset: 'neon' }) && is(act('give it a drop shadow'), { do: 'fx', preset: 'soft' }) && is(act('add a hard shadow'), { do: 'fx', preset: 'hard' }) && is(act('add a glow'), { do: 'fx', preset: 'glow' }) && is(act('make it float with a lifted shadow'), { do: 'fx', preset: 'lift' }));
ok('assistant: removing a shadow', is(act('remove the shadow'), { do: 'fx', preset: 'none' }) && is(act('turn off the glow'), { do: 'fx', preset: 'none' }));
ok('assistant: vignette and grain, with and without an amount', is(act('add a vignette'), { do: 'finish', what: 'vignette', n: 45 }) && is(act('add a vignette of 70%'), { do: 'finish', what: 'vignette', n: 70 }) && is(act('remove the vignette'), { do: 'finish', what: 'vignette', n: 0 }) && is(act('add film grain'), { do: 'finish', what: 'grain', n: 40 }) && is(act('remove the grain'), { do: 'finish', what: 'grain', n: 0 }) && is(act('give it darker corners'), { do: 'finish', what: 'vignette' }));
ok('assistant: text case', is(act('make it title case'), { do: 'case', how: 'title' }) && is(act('make the text lowercase'), { do: 'case', how: 'lower' }) && is(act('use sentence case'), { do: 'case', how: 'sentence' }) && is(act('capitalise each word'), { do: 'case', how: 'title' }));
ok('assistant: photo looks', is(act('invert the photo'), { do: 'photo', what: 'preset', preset: 'invert' }) && is(act('auto levels on the photo'), { do: 'photo', what: 'auto' }) && is(act('make the photo warmer'), { do: 'photo', what: 'preset', preset: 'warm' }) && is(act('give the picture a moody look'), { do: 'photo', what: 'preset', preset: 'moody' }) && is(act('reset the photo adjustments'), { do: 'photo', what: 'reset' }) && is(act('make the image brighter'), { do: 'photo', what: 'preset', preset: 'bright' }));
ok('assistant: lock and unlock the guides', is(act('lock the guides'), { do: 'guides', what: 'lock', on: true }) && is(act('unlock the guide lines'), { do: 'guides', what: 'lock', on: false }));
ok('assistant: these only run inside the studio, and questions are left alone', J.planStudio('add a neon glow', { pathname: '/' }) === null || !(J.planStudio('add a neon glow', { pathname: '/' }) || {}).actions?.some((a) => a.do === 'fx') );
ok('assistant: a question about a vignette is not a command', !J.planStudio('what is a vignette?', S) || !J.planStudio('what is a vignette?', S).actions.some((a) => a.do === 'finish'));
ok('assistant: earlier commands still work', is(act('show rulers'), { do: 'guides', what: 'rulers' }) && is(act('add a gold double border'), { do: 'border', style: 'double' }) && is(act('turn off all guides'), { do: 'guides', what: 'none' }));
ok('assistant: "make it red" is still a colour change, not a whole new design', (() => { const pl = J.planStudio('make it red', S); return !pl || (pl.actions.length === 1 && pl.actions[0].do === 'color'); })());
ok('assistant: every reply is friendly and names the studio', ['add a neon glow', 'add a vignette', 'invert the photo', 'make it title case', 'lock the guides'].every((q) => { const pl = J.planStudio(q, S); return pl.label === 'DESIGN STUDIO' && pl.reply.length > 10 && !/undefined|\[object/.test(pl.reply); }));
ok('knowledge: the effects entry exists with a changelog line', K.SITE_KNOWLEDGE.some((e) => e.id === 'studio-effects-photo') && K.CHANGELOG.some((c) => /shadow|curves|history/i.test(c.title)));
(async () => {
  const E = H.req('utils/chatEngine/index'); const ask = (q, p) => E.processChatQuery(q, 'HUMAN', { interactionCount: 0, lastTopic: 'GREETINGS', userContext: {}, conversationHistory: [] }, { pathname: p });
  for (const [q, p, re] of [['does the studio have levels and curves like photopea', '/', /curve/i], ['can I add a drop shadow or neon glow', '/art/studio', /shadow|glow/i], ['how do I add a vignette', '/art/studio', /vignette/i], ['is there a history panel', '/art/studio', /History/i], ['can I drag guide lines', '/art/studio', /drag/i], ['how do I invert a photo', '/', /invert/i]]) {
    const r = await ask(q, p); ok(`"${q}" -> a right answer`, re.test(r.reply), r.matchedEntryId);
  }
  ok('"how much is a website" is still not stolen', (await ask('how much is a website', '/')).matchedEntryId === 'pricing');
  process.exit(H.fails ? 1 : 0);
})();
