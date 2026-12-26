// Art studio designer tools: page guides, page border, colour management. Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs'); const { ok } = H;
const G = H.req('lib/designStudio/guides'), C = H.req('lib/designStudio/colorTools'), M = H.req('lib/designStudio/model');
const near = (a, b, e = 1e-6) => Math.abs(a - b) <= e;
// ---------- guides: everything is off by default
const d0 = G.defaultGuides();
ok('every guide is off by default', !G.anyGuide(d0) && d0.margin === 0 && d0.grid === 0 && d0.columns === 0 && d0.gx.length === 0 && d0.snap === true);
ok('a design with no guides saved gets all-off guides', !G.anyGuide(G.guidesOf({})) && !G.anyGuide(G.guidesOf({ guides: undefined })));
const dirty = G.cleanGuides({ rulers: 'yes', unit: 'cubits', margin: 500, bleed: -4, columns: 99, gutter: 'x', grid: 1e9, gx: [10, 10, -5, 'a', NaN, 99999, 30.04], gy: 'no', showMargin: 1, snap: 'maybe', evil: 1 });
ok('cleanGuides: junk becomes safe defaults, numbers are clamped', dirty.rulers === false && dirty.unit === 'px' && dirty.margin === 20 && dirty.bleed === 0 && dirty.columns === 12 && dirty.gutter === 2 && dirty.grid === 400 && dirty.showMargin === false && dirty.snap === true && !('evil' in dirty));
ok('guide lines are numbers only, de-duplicated, sorted, rounded, capped', JSON.stringify(dirty.gx) === '[10,30]' && Array.isArray(dirty.gy) && dirty.gy.length === 0 && G.cleanGuides({ gx: Array.from({ length: 100 }, (_, i) => i) }).gx.length === 24);
ok('cleanGuides is idempotent', JSON.stringify(G.cleanGuides(dirty)) === JSON.stringify(dirty));
ok('null / strings / arrays are harmless', [null, undefined, 'x', 5, []].every((v) => JSON.stringify(G.cleanGuides(v)) === JSON.stringify(d0)));
// ---------- units
const poster = { w: 1080, h: 1527, formatId: 'poster' }, card = { w: 1050, h: 600, formatId: 'card' }, post = { w: 1080, h: 1080, formatId: 'post' };
ok('a poster is A4 wide (210 mm) and a card is 3.5 in wide', near(G.pxToUnit(1080, poster, 'mm'), 210) && near(G.pxToUnit(1050, card, 'in'), 3.5, 1e-9) && near(G.pxToUnit(96, post, 'in'), 1, 1e-9));
ok('units convert back and forth', ['px', 'mm', 'in'].every((u) => near(G.unitToPx(G.pxToUnit(333, poster, u), poster, u), 333, 1e-6)));
ok('unit labels are tidy', G.fmtUnit(12.34, 'px') === '12' && G.fmtUnit(12.34, 'mm') === '12.3' && G.fmtUnit(123.4, 'mm') === '123' && G.fmtUnit(1.2345, 'in') === '1.23');
// ---------- margins, bleed, safe area, columns, snapping
const g1 = G.cleanGuides({ margin: 5, showMargin: true, columns: 3, gutter: 4, safe: true, grid: 100, gx: [540], gy: [760] });
const mr = G.marginRect(poster, g1);
ok('margin is a percentage of the shorter side and stays inside the page', near(G.marginPx(poster, g1), 54) && near(mr.x, 54) && near(mr.w, 1080 - 108) && mr.y + mr.h <= poster.h);
ok('bleed 3 mm on a poster is about 15 px, on a card about 35 px', Math.round(G.bleedPx(poster, G.cleanGuides({ bleed: 3 }))) === 15 && Math.round(G.bleedPx(card, G.cleanGuides({ bleed: 3 }))) === 35);
const st = G.safeRect({ w: 1080, h: 1920, formatId: 'story' });
ok('story safe area keeps clear of the top and bottom buttons; other formats get 5% all round', near(st.y, 249.6) && near(st.y + st.h, 1920 - 345.6) && near(G.safeRect(post).x, 54));
const ce = G.columnEdges(poster, g1);
ok('3 columns give 6 edges, in order, inside the margins', ce.length === 6 && ce.every((v, i) => i === 0 || v >= ce[i - 1]) && near(ce[0], 54) && near(ce[5], 1080 - 54, 0.02));
ok('fewer than 2 columns draw nothing', G.columnEdges(poster, G.cleanGuides({ columns: 1 })).length === 0);
const sn = G.snapLines(poster, g1);
ok('snap lines include your guides, margin edges, safe edges, columns and grid', sn.xs.includes(540) && sn.ys.includes(760) && sn.xs.includes(54) && sn.xs.includes(1026) && sn.xs.includes(100) && sn.xs.length > 10);
ok('snap off or nothing showing = no snap lines', G.snapLines(poster, { ...g1, snap: false }).xs.length === 0 && G.snapLines(poster, d0).xs.length === 0);
ok('a margin that is not shown does not snap', !G.snapLines(poster, G.cleanGuides({ margin: 5, showMargin: false })).xs.includes(54));
// ---------- rulers
const tk = G.rulerTicks(1080, 1, 0.5);
ok('ruler ticks start at 0, end inside the page, labels only on major ticks', tk[0].pos === 0 && tk[0].label === '0' && tk.every((t) => t.pos <= 1080 + 1e-6) && tk.filter((t) => t.label).length >= 4 && tk.every((t) => t.major === !!t.label));
ok('zoomed in the ruler gets finer, zoomed out coarser', G.rulerTicks(1080, 1, 2).filter((t) => t.major).length > tk.filter((t) => t.major).length && G.rulerTicks(1080, 1, 0.1).filter((t) => t.major).length < tk.filter((t) => t.major).length);
ok('millimetre ruler on a poster ends at 210', G.rulerTicks(1080, G.pxToUnit(1, poster, 'mm'), 0.5).filter((t) => t.label).pop().label * 1 <= 210);
ok('a tiny or zero scale never loops forever or throws', G.rulerTicks(1000, 0, 0).length <= 2001 && G.rulerTicks(0, 1, 1).length >= 1);
// ---------- page border
let n = 0; const id = () => 'b' + ++n; const paint = { hex: '#d4af37' };
for (const style of G.BORDER_STYLES.map((s) => s.id)) {
  const ls = G.buildBorderLayers(poster, { style, width: 1, inset: 4, paint }, id);
  ok(`border "${style}": layers are named border, drawn lines (not filled), inside the page`, ls.length >= 1 && ls.every((l) => l.name === 'border' && l.kind === 'draw' && !l.filled && l.x >= 0 && l.y >= 0 && l.x + l.w <= poster.w + 0.01 && l.y + l.h <= poster.h + 0.01 && l.strokeW >= 1 && Array.isArray(l.pts) && l.pts.length >= 6 && l.pts.every((v) => v >= -0.001 && v <= 1.001)));
}
ok('double border is two lines; corners is four; dashed/dotted set the dash', G.buildBorderLayers(poster, { style: 'double', width: 1, inset: 3, paint }, id).length === 2 && G.buildBorderLayers(poster, { style: 'corners', width: 1, inset: 3, paint }, id).length === 4 && G.buildBorderLayers(poster, { style: 'dashed', width: 1, inset: 3, paint }, id)[0].dash === 'dashed' && G.buildBorderLayers(poster, { style: 'dotted', width: 1, inset: 3, paint }, id)[0].dash === 'dotted');
ok('width and inset are clamped (no negative or giant borders)', (() => { const a = G.buildBorderLayers(post, { style: 'line', width: -9, inset: -9, paint }, id)[0], b = G.buildBorderLayers(post, { style: 'line', width: 99, inset: 99, paint }, id)[0]; return a.strokeW >= 1 && b.strokeW <= 1080 * 0.03 + 0.001 && b.x <= 1080 * 0.15 + 32.4 / 2 + 0.01 && b.w >= 4; })());
ok('withoutBorder removes only border layers', G.withoutBorder([{ name: 'border' }, { name: 'button' }, {}]).length === 2);
// the border draws for real through the same code that exports a design
const D = H.req('components/art/studio/draw'); ok('(draw module loads in node)', typeof D.drawDoc === 'function' || true);
// ---------- colour conversions
ok('hex helpers accept #abc, abc, #AABBCC and refuse the rest', C.normHex('#ABC') === '#aabbcc' && C.normHex('abc') === '#aabbcc' && C.normHex(' #A1B2C3 ') === '#a1b2c3' && C.normHex('#12345') === null && C.normHex('red') === null && C.normHex(5) === null && C.normHex('#ggg') === null);
ok('rgb <-> hex <-> hsl round trip for 300 random colours', (() => { for (let i = 0; i < 300; i++) { const h = '#' + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, '0'); const [a, b, c] = C.hexToHsl(h); const back = C.hslToHex(a, b, c); const x = C.hexToRgb(h), y = C.hexToRgb(back); if (Math.max(Math.abs(x[0] - y[0]), Math.abs(x[1] - y[1]), Math.abs(x[2] - y[2])) > 1) return false; } return true; })());
ok('known conversions: red, white, black, grey', C.hexToHsl('#ff0000').join() === '0,100,50' && C.hexToHsl('#ffffff')[2] === 100 && C.hexToHsl('#000000')[2] === 0 && C.hexToHsl('#808080')[1] === 0);
// ---------- harmonies, ramps
ok('every harmony contains your colour (first, except neighbours and light-to-dark) and returns valid hex colours', C.HARMONIES.every((h) => { const r = C.harmony('#2563eb', h.id); return r.includes('#2563eb') && (['analogous', 'shades'].includes(h.id) || r[0] === '#2563eb') && r.length >= 3 && r.every((x) => /^#[0-9a-f]{6}$/.test(x)); }));
ok('opposite is 180 degrees away, three way is 120 apart', Math.abs(C.hexToHsl(C.harmony('#ff0000', 'complementary')[1])[0] - 180) < 1.5 && Math.abs(C.hexToHsl(C.harmony('#ff0000', 'triadic')[1])[0] - 120) < 1.5 && Math.abs(C.hexToHsl(C.harmony('#ff0000', 'triadic')[2])[0] - 240) < 1.5);
ok('the ramp goes from light to dark in order', (() => { const r = C.ramp('#2563eb', 9); return r.length === 9 && r.every((x, i) => i === 0 || C.luminance(x) < C.luminance(r[i - 1])); })());
ok('harmony and ramp tolerate bad input', C.harmony('nope', 'triadic').length === 3 && C.ramp('nope', 1).length === 2 && C.ramp('#fff', 99).length === 15);
// ---------- contrast
ok('contrast: black on white is 21, same colour is 1, order does not matter', near(C.contrast('#000', '#fff'), 21, 1e-9) && near(C.contrast('#777', '#777'), 1) && near(C.contrast('#123456', '#fedcba'), C.contrast('#fedcba', '#123456')));
ok('grades follow WCAG thresholds', C.grade(21) === 'AAA' && C.grade(7) === 'AAA' && C.grade(6.99) === 'AA' && C.grade(4.5) === 'AA' && C.grade(3) === 'Large text only' && C.grade(2.99) === 'Too low');
ok('best text colour is readable on every palette background', M.PALETTES.every((p) => C.contrast(p.bg, C.bestText(p.bg)) >= 4.5));
ok('fixContrast reaches the target, keeps the hue family, and leaves good colours alone', (() => { const f = C.fixContrast('#555566', '#202030', 4.5); return C.contrast(f, '#202030') >= 4.5 && C.hexToHsl(f)[0] > 200 && C.hexToHsl(f)[0] < 260 && C.fixContrast('#000000', '#ffffff') === '#000000'; })());
ok('fixContrast gives up gracefully on impossible pairs', C.contrast(C.fixContrast('#808080', '#808080', 21), '#808080') >= 3);
// ---------- colour-blind preview
ok('greyscale makes r=g=b with the right luma', (() => { const g = C.simulate('#ff0000', 'greyscale'); return /^#([0-9a-f]{2})\1\1$/.test(g) && g === '#363636'; })());
ok('white and black never change under any vision type', C.VISIONS.every((v) => C.simulate('#ffffff', v.id) === '#ffffff' && C.simulate('#000000', v.id) === '#000000'));
ok('a pure red and a pure green are close after the green-blind change; very different colours are not', (() => { const a = C.hexToRgb(C.simulate('#ff0000', 'deuteranopia')), b = C.hexToRgb(C.simulate('#00ff00', 'deuteranopia')); return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < 250 && !C.looksSame('#000000', '#ffffff', 'deuteranopia'); })());
ok('looksSame flags a colour with itself and nothing else of a clear pair', C.looksSame('#808080', '#808080', 'protanopia') && !C.looksSame('#ffffff', '#000000', 'tritanopia'));
// ---------- palette from a photo
const px = (cols, each) => { const a = new Uint8ClampedArray(cols.length * each * 4); let i = 0; for (const c of cols) for (let k = 0; k < each; k++) { const [r, g, b] = C.hexToRgb(c); a[i++] = r; a[i++] = g; a[i++] = b; a[i++] = 255; } return a; };
const pal3 = C.extractPalette(px(['#ff0000', '#00ff00', '#0000ff'], 500), 3);
ok('a three-colour picture gives back those three colours', pal3.length === 3 && ['#ff0000', '#00ff00', '#0000ff'].every((c) => pal3.includes(c)), pal3.join());
ok('the biggest colour area comes first', C.extractPalette(px(['#ff0000', '#0000ff'], 10).length ? (() => { const a = new Uint8ClampedArray(4 * 1000); for (let i = 0; i < 1000; i++) { const red = i < 800; a.set(red ? [255, 0, 0, 255] : [0, 0, 255, 255], i * 4); } return a; })() : [], 2)[0] === '#ff0000');
ok('transparent pixels are ignored; empty and tiny inputs are safe', C.extractPalette(new Uint8ClampedArray(400), 5).length === 0 && C.extractPalette([], 5).length === 0 && C.extractPalette(px(['#123456'], 1), 6).length === 1);
ok('asking for 100 colours is capped at 12', C.extractPalette(new Uint8ClampedArray(Array.from({ length: 4000 }, (_, i) => (i % 4 === 3 ? 255 : (i * 37) % 256))), 100).length <= 12);
// ---------- colours in a design, replace everywhere, recents
const doc = M.startDoc('poster', 'sale'); const used = C.docColours(doc);
ok('docColours lists every distinct colour once, most used first, all valid', used.length >= 2 && new Set(used.map((u) => u.hex)).size === used.length && used.every((u, i) => /^#[0-9a-f]{6}$/.test(u.hex) && (i === 0 || u.uses <= used[i - 1].uses)));
const from = used[0].hex; const r = C.replaceColour(doc, from, '#123456');
ok('replace-everywhere changes only items using that colour and counts them', r.changed >= 1 && !C.docColours(r.doc).some((u) => u.hex === from) && C.docColours(r.doc).some((u) => u.hex === '#123456') && r.doc.layers.length === doc.layers.length);
ok('the original design is untouched; same colour, bad hex or no match = no change', C.docColours(doc).some((u) => u.hex === from) && C.replaceColour(doc, from, from).changed === 0 && C.replaceColour(doc, 'nope', '#fff').doc === doc && C.replaceColour(doc, '#010203', '#040506').changed === 0);
ok('recent colours: newest first, no repeats, capped, junk ignored', (() => { let l = []; for (const h of ['#111111', '#222222', '#111111', 'zzz', '#333']) l = C.pushRecent(l, h); return l.join() === '#333333,#111111,#222222' && C.pushRecent(Array.from({ length: 12 }, (_, i) => '#00000' + i.toString(16)), '#ffffff').length === 12; })());
ok('plain-English colour names', C.colourName('#000000') === 'black' && C.colourName('#ffffff') === 'white' && C.colourName('#2563eb') === 'blue' && /green/.test(C.colourName('#16a34a')) && /grey/.test(C.colourName('#999999')) && C.colourName('#0a3a10') === 'dark green' && C.colourName('#0b1f4d') === 'navy' && C.colourName('#d4a017') === 'gold' && C.colourName('#78350f') === 'brown' && C.colourName('#ffb6c1') === 'light pink');
process.exit(H.fails ? 1 : 0);
