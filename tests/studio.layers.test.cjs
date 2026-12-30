// Art studio, Photopea-style layer features: fade masks, the extra blend modes, photo pixelate / sharpen / grain / duotone, SVG mask output,
// history names and the assistant commands. Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H;
const E = H.req('lib/designStudio/effects'), A = H.req('lib/designStudio/adjust'), M = H.req('lib/designStudio/model'), Hs = H.req('lib/designStudio/history'), SV = H.req('lib/designStudio/svg');
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
(async () => {
  // ---------- fade: cleaning
  ok('junk is no fade', [null, undefined, 'x', 5, [], {}, { shape: 'cone' }].every((v) => E.cleanFade(v) === undefined));
  const f = E.cleanFade({ shape: 'linear', angle: -90, from: 9, to: -3, invert: 'yes' });
  ok('cleanFade clamps, wraps the angle and keeps to > from', f.shape === 'linear' && f.angle === 270 && f.from === 0.98 && f.to === 1 && f.invert === undefined);
  ok('cleanFade is idempotent', JSON.stringify(E.cleanFade(f)) === JSON.stringify(f) && JSON.stringify(E.cleanFade(E.cleanFade({ shape: 'radial', angle: 400, from: 0.2, to: 0.7, invert: true }))) === JSON.stringify(E.cleanFade({ shape: 'radial', angle: 40, from: 0.2, to: 0.7, invert: true })));
  ok('seven fade looks, none first, every one survives cleaning', E.FADE_PRESETS.length === 7 && E.FADE_PRESETS[0].id === 'none' && E.FADE_PRESETS[0].fade === null && E.FADE_PRESETS.filter((p) => p.fade).every((p) => JSON.stringify(E.cleanFade(p.fade)) === JSON.stringify(p.fade)));
  ok('hasFade follows cleanFade', !E.hasFade({}) && !E.hasFade({ fade: { shape: 'bad' } }) && E.hasFade({ fade: E.FADE_PRESETS[1].fade }));
  // ---------- fade: geometry follows the layer
  const box = { x: 100, y: 200, w: 400, h: 100, rot: 0 }; // centre is (300, 250)
  const g0 = E.fadeGeometry(box, { shape: 'linear', angle: 0, from: 0.4, to: 1 });
  ok('a fade to the right runs left edge to right edge through the centre', g0.kind === 'linear' && near(g0.x0, 100) && near(g0.x1, 500) && near(g0.y0, 250) && near(g0.y1, 250));
  const g90 = E.fadeGeometry(box, { shape: 'linear', angle: 90, from: 0.4, to: 1 });
  ok('a fade downward runs top edge to bottom edge', near(g90.y0, 200) && near(g90.y1, 300) && near(g90.x0, 300) && near(g90.x1, 300));
  const gr = E.fadeGeometry({ ...box, rot: 90 }, { shape: 'linear', angle: 0, from: 0.4, to: 1 });
  ok('turning the layer 90 degrees turns the fade with it', near(gr.x0, 300, 1e-6) && near(gr.x1, 300, 1e-6) && near(gr.y1 - gr.y0, 400));
  const rd = E.fadeGeometry(box, { shape: 'radial', angle: 0, from: 0.5, to: 1 });
  ok('a radial fade is centred and reaches the corners', rd.kind === 'radial' && near(rd.cx, 300) && near(rd.cy, 250) && near(rd.r, Math.hypot(400, 100) / 2));
  ok('a tiny or zero-size layer never gives a zero-length gradient', E.fadeGeometry({ x: 0, y: 0, w: 0, h: 0, rot: 0 }, { shape: 'linear', angle: 0, from: 0.1, to: 1 }).x1 > 0 && E.fadeGeometry({ x: 0, y: 0, w: 0, h: 0 }, { shape: 'radial', angle: 0, from: 0.1, to: 1 }).r >= 1);
  const st = E.fadeStops({ shape: 'linear', angle: 0, from: 0.4, to: 0.9 }), si = E.fadeStops({ shape: 'linear', angle: 0, from: 0.4, to: 0.9, invert: true });
  ok('fade stops: solid then gone, flipped for invert', JSON.stringify(st) === '[[0,1],[0.4,1],[0.9,0],[1,0]]' && JSON.stringify(si) === '[[0,0],[0.4,0],[0.9,1],[1,1]]');
  // ---------- blends
  ok('sixteen blend modes, Normal first, all unique', M.BLENDS.length === 16 && M.BLENDS[0].id === 'source-over' && new Set(M.BLENDS.map((b) => b.id)).size === 16);
  ok('the new modes are all there', ['color-dodge', 'color-burn', 'hard-light', 'exclusion', 'hue', 'saturation', 'color', 'luminosity'].every((id) => M.BLENDS.some((b) => b.id === id)));
  ok('every blend has a plain name', M.BLENDS.every((b) => b.name && !/-/.test(b.name)));
  // ---------- photo effects
  const px = (n, v) => { const d = new Uint8ClampedArray(n * 4); for (let i = 0; i < n; i++) { d[i * 4] = d[i * 4 + 1] = d[i * 4 + 2] = v; d[i * 4 + 3] = 255; } return d; };
  const c = A.cleanAdjust({ pixelate: 500, sharpen: -3, noise: 'x', duotone: ['red', '#112233'] });
  ok('cleanAdjust: effects clamp and bad duotone is dropped', c.pixelate === 100 && c.sharpen === undefined && c.noise === undefined && c.duotone === undefined);
  ok('a good duotone is kept (lower-cased)', JSON.stringify(A.cleanAdjust({ duotone: ['#0B1D3A', '#F6C453'] }).duotone) === '["#0b1d3a","#f6c453"]');
  ok('effects count as a change', !A.isIdentity({ pixelate: 20 }) && !A.isIdentity({ sharpen: 20 }) && !A.isIdentity({ noise: 20 }) && !A.isIdentity({ duotone: ['#000000', '#ffffff'] }) && A.isIdentity({ pixelate: 0, sharpen: 0, noise: 0 }));
  const dm = px(4, 0); dm.set([255, 255, 255, 255], 4);
  A.applyAdjust(dm, { duotone: ['#ff0000', '#0000ff'] }, 4, 1);
  ok('duotone maps black to the shadow colour and white to the light colour', dm[0] === 255 && dm[1] === 0 && dm[2] === 0 && dm[4] === 0 && dm[5] === 0 && dm[6] === 255 && dm[3] === 255 && dm[7] === 255);
  const flat = px(25, 100); A.applyAdjust(flat, { sharpen: 80 }, 5, 5);
  ok('sharpen leaves a flat area flat', flat.every((v, i) => (i % 4 === 3 ? v === 255 : v === 100)));
  const edge = px(25, 50); for (let y = 0; y < 5; y++) for (let x = 3; x < 5; x++) { const i = (y * 5 + x) * 4; edge[i] = edge[i + 1] = edge[i + 2] = 200; }
  A.applyAdjust(edge, { sharpen: 80 }, 5, 5); const ei = (2 * 5 + 2) * 4, ej = (2 * 5 + 3) * 4;
  ok('sharpen pushes a dark edge darker and a light edge lighter', edge[ei] < 50 && edge[ej] > 200);
  const n1 = px(64, 128), n2 = px(64, 128); A.applyAdjust(n1, { noise: 60 }, 8, 8); A.applyAdjust(n2, { noise: 60 }, 8, 8);
  ok('grain varies the pixels but is the same every time', Buffer.compare(Buffer.from(n1), Buffer.from(n2)) === 0 && new Set([...n1].filter((_, i) => i % 4 === 0)).size > 4 && n1.every((v, i) => (i % 4 === 3 ? v === 255 : true)));
  const pz = new Uint8ClampedArray(16 * 16 * 4); for (let i = 0; i < 256; i++) { pz[i * 4] = i; pz[i * 4 + 1] = 255 - i; pz[i * 4 + 2] = (i * 7) % 256; pz[i * 4 + 3] = 255; }
  A.applyAdjust(pz, { pixelate: 100 }, 16, 16);
  ok('pixelate makes neighbouring pixels share a colour and keeps the picture opaque', pz[0] === pz[4] && pz[1] === pz[5] && pz.every((v, i) => (i % 4 === 3 ? v === 255 : true)));
  ok('applying effects without a size is safe (no crash, no NaN)', (() => { const d = px(9, 90); A.applyAdjust(d, { sharpen: 50, pixelate: 50, noise: 20 }); return d.every((v) => Number.isFinite(v)); })());
  ok('four new one-tap photo looks', ['crisp', 'duo', 'pixel', 'grainy'].every((id) => A.ADJUST_PRESETS.some((p) => p.id === id && JSON.stringify(A.cleanAdjust(p.adj)) === JSON.stringify(p.adj))));
  // ---------- SVG
  const meas = (t, l) => t.length * (l.size || 40) * 0.5;
  const base = { id: 'a', kind: 'rect', x: 100, y: 100, w: 400, h: 200, rot: 0, opacity: 0.8, fill: { hex: '#22d3ee' } };
  const doc = { w: 1080, h: 1080, formatId: 'post', palette: 'mono', bgStyle: 'solid', title: 't', layers: [base, { ...base, id: 'b', y: 500, fade: { shape: 'linear', angle: 0, from: 0.4, to: 1 }, blend: 'multiply' }, { ...base, id: 'c', y: 800, fade: { shape: 'radial', angle: 0, from: 0.5, to: 1, invert: true } }] };
  const svg = SV.docToSvg(doc, {}, meas);
  ok('a faded layer exports as a masked vector (linear and radial)', /<mask id="fd\d*"/.test(svg) && svg.includes('<linearGradient') && svg.includes('<radialGradient') && (svg.match(/mask="url\(#fd/g) || []).length === 2);
  ok('the blend and opacity ride on the masked group', /mask="url\(#fd[^"]*\)"[^>]*mix-blend-mode:multiply/.test(svg) || /mix-blend-mode:multiply[^>]*mask="url\(#fd/.test(svg));
  ok('an unfaded layer exports with no mask', SV.docToSvg({ ...doc, layers: [base] }, {}, meas).indexOf('<mask') === -1);
  ok('no NaN or undefined leaks into the file', !/NaN|undefined/.test(svg));
  ok('a junk fade is ignored on export', !SV.docToSvg({ ...doc, layers: [{ ...base, fade: { shape: 'wave' } }] }, {}, meas).includes('<mask'));
  // ---------- history
  const l0 = { ...base, name: 'Box' }; const sameDoc = (l) => ({ ...doc, layers: [l] });
  ok('history names a fade change', /fade/i.test(Hs.describeChange(sameDoc(l0), sameDoc({ ...l0, fade: E.FADE_PRESETS[1].fade }))));
  // ---------- assistant commands
  const J = H.req('utils/chatEngine/jarvis'); const plan = (q) => J.planPage(q);
  const act = (q) => { const p = plan(q); return p ? p.actions[0] : null; };
  ok('"fade it to the right" -> fade right', JSON.stringify(act('fade it to the right')) === '{"do":"fade","preset":"right"}');
  ok('fade left, up, down', act('fade this to the left').preset === 'left' && act('fade it upward').preset === 'up' && act('fade it down').preset === 'down');
  ok('soft edges and spotlight', act('give it soft edges').preset === 'edges' && act('make it a spotlight').preset === 'spot');
  ok('"remove the fade" turns it off', act('remove the fade').preset === 'none');
  ok('"set multiply" and "use colour dodge blend" pick blends', act('set multiply').mode === 'multiply' && act('use colour dodge blend').mode === 'color-dodge' && act('change the blend mode to luminosity').mode === 'luminosity');
  ok('photo effects: pixelate, sharpen, duotone, grain', act('pixelate the photo').preset === 'pixel' && act('sharpen the photo').preset === 'crisp' && act('make the photo duotone').preset === 'duo' && act('add grain to the photo').preset === 'grainy');
  ok('the old photo looks still work', act('make the photo warmer').preset === 'warm' && act('invert the photo').preset === 'invert');
  ok('questions and plain words are not commands', plan('how do I fade a picture?') === null && plan('what does multiply do?') === null && plan('the weather is hot today') === null);
  ok('"make it red" is still a colour change, not a blend or fade', (() => { const p = plan('make it red'); return !p || (p.actions[0].do !== 'fade' && p.actions[0].do !== 'blend'); })());
  ok('film grain on the whole picture still means Finish, not a photo effect', (act('add film grain') || {}).do === 'finish');
  process.exit(H.fails ? 1 : 0);
})();
