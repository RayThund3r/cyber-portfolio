// Art studio: hand-painted masks (paintMask.ts), brush presets (brushes.ts), their SVG output and the assistant commands.
// Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H;
const P = H.req('lib/designStudio/paintMask'), B = H.req('lib/designStudio/brushes'), SV = H.req('lib/designStudio/svg'), E = H.req('lib/designStudio/effects'), Hs = H.req('lib/designStudio/history');
const SVG = { docToSvg: (d, i) => SV.docToSvg(d, i || {}, (t) => String(t).length * 10) };
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
(async () => {
  // ---------- cleaning
  ok('junk is no mask', [null, undefined, 'x', 5, [], {}, { strokes: 'no' }, { strokes: [] }, { strokes: [null, 3, { pts: 'x' }, { pts: [1] }] }].every((v) => P.cleanPaint(v) === undefined));
  const c = P.cleanPaint({ strokes: [{ mode: 'weird', size: 9, soft: -2, pts: [0.1, 0.2, 7, -9, 'a', 1, NaN, 0.3, 0.5, 0.5] }] });
  ok('mode falls back to hide, size and softness clamp, points clamp to -0.5..1.5 and bad numbers are dropped', c.strokes[0].mode === 'hide' && c.strokes[0].size === 0.8 && c.strokes[0].soft === 0 && c.strokes[0].pts.join() === '0.1,0.2,1.5,-0.5,0.5,0.5', JSON.stringify(c));
  ok('show mode is kept', P.cleanPaint({ strokes: [{ mode: 'show', size: 0.1, soft: 0.5, pts: [0, 0] }] }).strokes[0].mode === 'show');
  ok('cleanPaint is idempotent', (() => { const a = P.cleanPaint({ strokes: [{ mode: 'show', size: 0.123456, soft: 0.5, pts: [0.11111, 0.22222, 0.3, 0.4] }] }); return JSON.stringify(P.cleanPaint(a)) === JSON.stringify(a); })());
  const many = { strokes: Array.from({ length: P.MAX_STROKES + 30 }, (_, i) => ({ mode: 'hide', size: 0.1, soft: 0.2, pts: [i / 1000, 0.5] })) };
  ok('at most MAX_STROKES strokes are kept (the newest ones)', P.cleanPaint(many).strokes.length === P.MAX_STROKES && P.cleanPaint(many).strokes.at(-1).pts[0] === (P.MAX_STROKES + 29) / 1000);
  ok('a stroke keeps at most MAX_COORDS numbers', P.cleanPaint({ strokes: [{ pts: Array.from({ length: 5000 }, (_, i) => (i % 7) / 7) }] }).strokes[0].pts.length <= P.MAX_COORDS);
  // ---------- simplify
  const dense = []; for (let i = 0; i <= 1000; i++) dense.push(i / 1000, 0.5);
  const sp = P.simplify(dense);
  ok('simplify thins a long drag, keeps both ends and never exceeds the cap', sp.length < dense.length / 3 && sp[0] === 0 && sp[1] === 0.5 && sp.at(-2) === 1 && sp.length <= P.MAX_COORDS, String(sp.length));
  ok('simplify leaves a short stroke alone', JSON.stringify(P.simplify([0.1, 0.1, 0.2, 0.2])) === '[0.1,0.1,0.2,0.2]');
  const wild = []; for (let i = 0; i < 3000; i++) wild.push(Math.random(), Math.random());
  ok('simplify of a wild scribble still respects the cap and keeps the last point', (() => { const o = P.simplify(wild, 0.0001); return o.length <= P.MAX_COORDS && o.at(-2) === wild.at(-2) && o.at(-1) === wild.at(-1); })());
  // ---------- coordinates follow the item
  const box = { x: 100, y: 50, w: 200, h: 100 };
  ok('centre of the item is 0.5, 0.5 and corners are 0,0 and 1,1 when nothing is turned', P.toLocal(box, {}, 200, 100).join() === '0.5,0.5' && P.toLocal(box, {}, 100, 50).join() === '0,0' && P.toLocal(box, {}, 300, 150).join() === '1,1');
  const cases = [{}, { rot: 30 }, { rot: -115 }, { flipX: true }, { flipY: true }, { rot: 70, flipX: true, flipY: true }];
  ok('toPage undoes toLocal for rotation and flips', cases.every((pl) => { const [u, v] = P.toLocal(box, pl, 222, 77); const [x, y] = P.toPage(box, pl, u, v); return near(x, 222, 0.5) && near(y, 77, 0.5); }));
  ok('a quarter turn moves the right edge to the bottom', (() => { const [x, y] = P.toPage({ x: 0, y: 0, w: 100, h: 100 }, { rot: 90 }, 1, 0.5); return near(x, 50, 1e-6) && near(y, 100, 1e-6); })());
  ok('flipX mirrors left and right', (() => { const [x] = P.toPage(box, { flipX: true }, 0, 0.5); return near(x, 300); })());
  ok('the brush radius follows the shorter side', near(P.radiusOf(box, { size: 0.2 }), 10) && near(P.radiusOf({ x: 0, y: 0, w: 50, h: 400 }, { size: 0.2 }), 5));
  // ---------- stamps
  const st = P.stamps([0, 0, 100, 0], 10);
  ok('stamps are evenly spaced along a line, first stamp at the start', st.length / 2 === 11 && st[0] === 0 && near(st[2], 10) && near(st.at(-2), 100), String(st.length / 2));
  ok('a single tap is one stamp', P.stamps([5, 6], 10).join() === '5,6' && P.stamps([], 10).length === 0);
  ok('spacing carries over corners, so a bend does not bunch stamps', (() => { const s = P.stamps([0, 0, 15, 0, 15, 15], 10); const d = []; for (let i = 2; i < s.length; i += 2) d.push(Math.hypot(s[i] - s[i - 2], s[i + 1] - s[i - 1])); return d.every((x) => x > 9.9 && x < 10.1) || d.every((x) => x > 6); })());
  ok('hardness is 1 minus softness, capped below 1', near(P.hardness({ soft: 0.4 }), 0.6) && P.hardness({ soft: 0 }) === 0.95 && P.hardness({ soft: 1 }) === 0);
  // ---------- stroke list helpers
  let pm = P.withStroke(undefined, { mode: 'hide', size: 0.1, soft: 0.3, pts: [0.1, 0.1, 0.5, 0.5] });
  pm = P.withStroke(pm, { mode: 'show', size: 0.1, soft: 0.3, pts: [0.2, 0.2] });
  ok('withStroke appends and keeps order', pm.strokes.length === 2 && pm.strokes[0].mode === 'hide' && pm.strokes[1].mode === 'show');
  ok('withoutLast removes the newest stroke and becomes undefined at the end', P.withoutLast(pm).strokes.length === 1 && P.withoutLast(P.withoutLast(pm)) === undefined && P.withoutLast(undefined) === undefined);
  ok('hasPaint is true only with real strokes', P.hasPaint({ paint: pm }) && !P.hasPaint({}) && !P.hasPaint({ paint: { strokes: [] } }));
  // ---------- svg
  const mkDoc = (layers) => ({ w: 1000, h: 800, formatId: 'x', palette: 'gold', bgStyle: 'solid', title: 't', layers });
  const base = { id: 'a', kind: 'rect', x: 100, y: 100, w: 400, h: 300, rot: 0, opacity: 1, fill: { hex: '#ff0000' } };
  const none = SVG.docToSvg(mkDoc([base]), {});
  ok('no mask, no <mask> in the svg', !/<mask/.test(none));
  const withM = SVG.docToSvg(mkDoc([{ ...base, paint: pm }]), {});
  ok('a painted mask becomes a <mask> with a white sheet, a black hide stroke and a white show stroke', /<mask id="pm\d+"/.test(withM) && /<rect[^>]*fill="#fff"/.test(withM) && /stroke="#000"/.test(withM) && /fill="#fff"\/>|stroke="#fff"/.test(withM), withM.slice(withM.indexOf('<defs>'), withM.indexOf('<defs>') + 600));
  ok('the layer group is wrapped in that mask', /<g mask="url\(#pm\d+\)">/.test(withM));
  ok('a soft stroke gets a blur filter, a hard one does not', /feGaussianBlur/.test(withM) && !/feGaussianBlur/.test(SVG.docToSvg(mkDoc([{ ...base, paint: { strokes: [{ mode: 'hide', size: 0.1, soft: 0, pts: [0.1, 0.1, 0.5, 0.5] }] } }]), {})));
  ok('the svg is well formed XML (every <mask> closes)', (withM.match(/<mask /g) || []).length === (withM.match(/<\/mask>/g) || []).length);
  const both = SVG.docToSvg(mkDoc([{ ...base, paint: pm, fade: { shape: 'linear', angle: 0, from: 0.3, to: 1 }, opacity: 0.5 }]), {});
  ok('a fade and a painted mask stack: fade on the outer group (with opacity), paint inside', /<g mask="url\(#fd\d+\)" opacity="0\.5"><g mask="url\(#pm\d+\)">/.test(both), both.slice(both.indexOf('</defs>'), both.indexOf('</defs>') + 300));
  const fadeOnly = SVG.docToSvg(mkDoc([{ ...base, fade: { shape: 'linear', angle: 0, from: 0.3, to: 1 } }]), {});
  ok('a fade on its own is output exactly as before', /<g mask="url\(#fd\d+\)"><g>/.test(fadeOnly) && !/pm\d/.test(fadeOnly));
  ok('a rotated item puts the mask strokes in page coordinates', (() => { const s = SVG.docToSvg(mkDoc([{ ...base, rot: 90, paint: { strokes: [{ mode: 'hide', size: 0.1, soft: 0, pts: [1, 0.5] }] } }]), {}); const m = /<circle cx="([\d.-]+)" cy="([\d.-]+)"/.exec(s); return m && near(+m[1], 300, 0.6) && near(+m[2], 450, 0.6); })());
  // ---------- brushes
  ok('six brush presets, pen first, unique ids, sensible sizes', B.BRUSH_PRESETS.length === 6 && B.BRUSH_PRESETS[0].id === 'pen' && new Set(B.BRUSH_PRESETS.map((p) => p.id)).size === 6 && B.BRUSH_PRESETS.every((p) => p.size > 0.003 && p.size < 0.08 && p.opacity > 0 && p.opacity <= 1));
  ok('an unknown brush falls back to the pen', B.brushPreset('nope').id === 'pen' && B.brushPreset(undefined).id === 'pen' && B.brushPreset('marker').id === 'marker');
  ok('pen adds nothing special', (() => { const p = B.brushProps(B.brushPreset('pen'), '#112233'); return p.opacity === 1 && !p.blend && !p.dash && !p.fx; })());
  ok('highlighter is see-through and multiplies', (() => { const p = B.brushProps(B.brushPreset('highlighter'), '#ffee00'); return p.opacity === 0.5 && p.blend === 'multiply'; })());
  ok('neon glows in the brush colour', (() => { const p = B.brushProps(B.brushPreset('neon'), '#ff00aa'); return p.fx && p.fx.shadow.color === '#ff00aa' && p.fx.shadow.opacity === 1 && p.fx.shadow.blur > 0.2; })());
  ok('neon with a bad colour still glows (cyan fallback)', B.brushProps(B.brushPreset('neon'), 'not a colour').fx.shadow.color === '#22d3ee');
  ok('dotted and dashed set the line style', B.brushProps(B.brushPreset('dotted'), '#000000').dash === 'dotted' && B.brushProps(B.brushPreset('dashed'), '#000000').dash === 'dashed');
  ok('every preset survives the shadow cleaner', B.BRUSH_PRESETS.every((p) => { const o = B.brushProps(p, '#123456'); return !o.fx || E.cleanShadow(o.fx.shadow).blur === o.fx.shadow.blur; }));
  // a thin line gets a visible glow: the svg sizes a drawn line's shadow from its width
  const line = { id: 'l', kind: 'draw', x: 100, y: 100, w: 400, h: 2, rot: 0, opacity: 1, fill: { hex: '#22d3ee' }, pts: [0, 0.5, 1, 0.5], strokeW: 10, fx: { shadow: { x: 0, y: 0, blur: 0.45, color: '#22d3ee', opacity: 1 } } };
  ok('a glow on a thin line is sized from the line width (std deviation well above 1)', (() => { const s = SVG.docToSvg(mkDoc([line]), {}); const m = /stdDeviation="([\d.]+)"/.exec(s); return m && +m[1] > 3; })());
  // ---------- history
  ok('history names a mask edit', /mask/i.test(Hs.describeChange({ layers: [{ id: 'a', kind: 'rect', x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1, fill: { hex: '#000' } }], w: 10, h: 10 }, { layers: [{ id: 'a', kind: 'rect', x: 0, y: 0, w: 1, h: 1, rot: 0, opacity: 1, fill: { hex: '#000' }, paint: pm }], w: 10, h: 10 })));
  // ---------- assistant
  const J = H.req('utils/chatEngine/jarvis'); const plan = (q) => J.planPage(q); const act = (q) => { const p = plan(q); return p && p.actions[0]; };
  ok('"paint a mask" starts painting', (act('paint a mask on this photo') || {}).what === 'start' && (act('let me hand paint a mask') || {}).do === 'mask');
  ok('"clear the mask" and "remove the painted mask" clear it', (act('clear the mask') || {}).what === 'clear' && (act('remove the painted mask') || {}).what === 'clear');
  ok('"undo the last mask stroke" undoes one stroke', (act('undo the last mask stroke') || {}).what === 'undo');
  ok('"draw with the highlighter" picks that brush', (act('draw with the highlighter') || {}).preset === 'highlighter' && (act('use the neon brush') || {}).preset === 'neon' && (act('switch to the dotted line') || {}).preset === 'dotted');
  ok('questions are not commands', plan('what is a layer mask?') === null && plan('how do I use a marker?') === null);
  ok('"fade it to the right" is still a fade, not a mask', (act('fade it to the right') || {}).do === 'fade');
  process.exit(H.fails ? 1 : 0);
})();
