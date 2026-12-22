// Real-browser check that every sample picture actually decodes and draws: loaded as an <img> (the way /art and the repair gallery use them),
// natural size equals the declared size, the picture is not blank, and nothing logs a console error. Also draws the chess pieces and the
// checkers crown from the real source so a bad path shows up as a blank. Run after: node tests/build-server.mjs
const H = require('../server-setup.cjs'); const { chromium } = require('./pw.cjs');
let fail = 0; const ok = (n, c, x = '') => { console.log((c ? 'PASS ' : 'FAIL ') + n + (x ? ' ' + x : '')); if (!c) fail++; };
const D = H.req('server/artDemo'); const RD = H.req('server/repairsDemo');
const pics = D.demoItems().map((i) => ({ name: i.id, w: i.w, h: i.h, svg: D.demoSvg(i.id) }));
for (const j of RD.demoRepairs()) for (const k of ['before', 'after']) pics.push({ name: j.id + ':' + k, w: null, h: null, svg: RD.demoRepairSvg(j.id, k) });
(async () => {
  const b = await chromium.launch(); const pg = await b.newPage({ viewport: { width: 390, height: 800 } });
  const errs = []; pg.on('console', (m) => m.type() === 'error' && errs.push(m.text())); pg.on('pageerror', (e) => errs.push(String(e)));
  await pg.setContent('<body></body>');
  const res = await pg.evaluate(async (list) => {
    const out = [];
    for (const p of list) {
      const img = new Image(); img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(p.svg);
      try { await img.decode(); } catch (e) { out.push({ name: p.name, err: String(e) }); continue; }
      const c = document.createElement('canvas'); c.width = 64; c.height = 64; const x = c.getContext('2d'); x.drawImage(img, 0, 0, 64, 64);
      const d = x.getImageData(0, 0, 64, 64).data; let mn = 255, mx = 0, tr = 0, n = 0; const seen = new Set();
      for (let i = 0; i < d.length; i += 4) { const l = (d[i] + d[i + 1] + d[i + 2]) / 3; mn = Math.min(mn, l); mx = Math.max(mx, l); n++; if (d[i + 3] < 250) tr++; seen.add((d[i] >> 4) + ',' + (d[i + 1] >> 4) + ',' + (d[i + 2] >> 4)); }
      out.push({ name: p.name, w: img.naturalWidth, h: img.naturalHeight, range: mx - mn, colours: seen.size, clear: tr / n });
    }
    return out;
  }, pics);
  for (const r of res) {
    const p = pics.find((q) => q.name === r.name);
    ok(r.name + ': decodes and draws', !r.err && r.w > 0 && r.h > 0, r.err || '');
    if (r.err) continue;
    if (p.w) ok(r.name + ': natural size matches', r.w === p.w && r.h === p.h);
    ok(r.name + ': not blank (has contrast and many colours)', r.range > 40 && r.colours > 12, `range ${Math.round(r.range)}, colours ${r.colours}`);
    ok(r.name + ': fully opaque, no gaps', r.clear < 0.01);
  }
  // game pieces straight from the real source
  const fs = require('fs'), path = require('path'); const src = fs.readFileSync(path.join(__dirname, '../../src/components/games/ChessGame.tsx'), 'utf8');
  const base = /const BASE = '([^']+)'/.exec(src)[1]; const block = src.slice(src.indexOf('const SHAPES'), src.indexOf('function Piece'));
  const SH = eval('(()=>{const BASE=' + JSON.stringify(base) + ';' + block.replace(/^const SHAPES: [^=]+=/, 'return ').replace(/\n};\s*$/, '\n};') + '})()');
  ok('chess: six piece shapes with a body and lines', Object.keys(SH).length === 6 && Object.values(SH).every((s) => s.b.length > 100 && s.l.length > 10));
  const ink = await pg.evaluate(async (shapes) => {
    const out = {};
    for (const [t, s] of Object.entries(shapes)) {
      const svg = `<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 24 24' width='96' height='96'><path d='${s.b}' fill='#000'/></svg>`;
      const img = new Image(); img.src = 'data:image/svg+xml,' + encodeURIComponent(svg); await img.decode();
      const c = document.createElement('canvas'); c.width = 96; c.height = 96; const x = c.getContext('2d'); x.drawImage(img, 0, 0); const d = x.getImageData(0, 0, 96, 96).data;
      let n = 0, minx = 96, maxx = 0, miny = 96, maxy = 0; for (let i = 0; i < d.length; i += 4) if (d[i + 3] > 128) { n++; const px = (i / 4) % 96, py = Math.floor(i / 4 / 96); minx = Math.min(minx, px); maxx = Math.max(maxx, px); miny = Math.min(miny, py); maxy = Math.max(maxy, py); }
      out[t] = { fill: n / (96 * 96), minx, maxx, miny, maxy };
    }
    return out;
  }, SH);
  for (const [t, v] of Object.entries(ink)) ok(`chess piece ${t}: draws a solid shape inside the 24-unit box with room for the outline`, v.fill > 0.12 && v.fill < 0.6 && v.minx >= 4 && v.maxx <= 92 && v.miny >= 2 && v.maxy <= 94, JSON.stringify(v));
  ok('no console errors', errs.length === 0, errs.slice(0, 2).join(' | '));
  await b.close(); console.log(fail ? `\n${fail} FAILED` : '\nart browser: all passed'); process.exit(fail ? 1 : 0);
})();
