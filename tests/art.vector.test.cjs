// Vector art: every sample picture (the 14 gallery pieces and the 6 repair before/after pictures) is well-formed, deterministic, safe to serve
// as a standalone image, sized as declared, and the drawing kit's helpers behave. Run after: node tests/build-server.mjs
const H = require('./server-setup.cjs');
const { execFileSync } = require('child_process');
let fail = 0; const ok = (n, c) => { console.log((c ? 'PASS ' : 'FAIL ') + n); if (!c) fail++; };
const D = H.req('server/artDemo'); const K = H.req('lib/art/kit'); const RD = H.req('server/repairsDemo');
const items = D.demoItems();
const pieces = items.map((i) => ({ name: i.id, w: i.w, h: i.h, a: D.demoSvg(i.id), b: D.demoSvg(i.id) }));

// the repair gallery pictures: three sample jobs, a before and an after each
const reps = []; for (const j of RD.demoRepairs()) for (const k of ['before', 'after']) { const v = RD.demoRepairSvg(j.id, k); if (typeof v === 'string' && v.startsWith('<svg')) reps.push({ name: j.id + ':' + k, a: v }); }

const wellFormed = (svg) => { try { execFileSync('python3', ['-I', '-c', 'import sys,xml.dom.minidom as m; m.parseString(sys.stdin.read())'], { input: svg, stdio: ['pipe', 'ignore', 'ignore'] }); return true; } catch { return false; } };
const idsOk = (svg) => { const ids = [...svg.matchAll(/ id='([^']+)'/g)].map((m) => m[1]); if (new Set(ids).size !== ids.length) return false; const refs = [...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]); return refs.every((r) => ids.includes(r)); };
const emoji = /[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{FE0F}]/u;

ok('14 gallery pieces', pieces.length === 14);
for (const p of pieces) {
  ok(p.name + ': well-formed XML', wellFormed(p.a));
  ok(p.name + ': deterministic (same bytes every call)', p.a === p.b);
  ok(p.name + ': root is a standalone svg of the declared size', p.a.startsWith(`<svg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 ${p.w} ${p.h}'`) && p.a.includes(`width='${p.w}'`) && p.a.includes(`height='${p.h}'`));
  ok(p.name + ': no NaN, undefined, Infinity or emoji', !/NaN|undefined|Infinity|\[object/.test(p.a) && !emoji.test(p.a));
  ok(p.name + ': ids are unique and every url(#id) resolves', idsOk(p.a));
  ok(p.name + ': no script, event handler or external reference', !/<script|\son[a-z]+=|href=['"]?https?:|<foreignObject|<image /i.test(p.a));
  ok(p.name + ': stays light enough to serve (under 120 KB)', p.a.length < 120000);
  ok(p.name + ': carries the SAMPLE label', p.a.includes('>SAMPLE<'));
}
ok('every gallery piece is visibly different', new Set(pieces.map((p) => p.a)).size === 14);
for (const r of reps) { ok(r.name + ': well-formed, no NaN/undefined/emoji', wellFormed(r.a) && !/NaN|undefined|Infinity/.test(r.a) && !emoji.test(r.a) && idsOk(r.a)); }
ok('repair gallery: 6 pictures found', reps.length === 6);

// kit helpers
const num = (s) => (s.match(/-?\d+(\.\d+)?/g) || []).map(Number);
const rA = K.rng(5), rB = K.rng(5), rC = K.rng(6); const sa = [rA(), rA(), rA()], sb = [rB(), rB(), rB()];
ok('rng: same seed same sequence, different seed differs, in [0,1)', sa.join() === sb.join() && rC() !== sa[0] && sa.every((v) => v >= 0 && v < 1));
const c = K.curve([[0, 0], [10, 20], [20, 0], [30, 20]], false, 0.5);
ok('curve: starts at the first point, ends at the last, only finite numbers', /^M0 0C/.test(c) && num(c).slice(-2).join() === '30,20' && num(c).every(Number.isFinite));
ok('curve: closed form ends with Z', K.curve([[0, 0], [10, 0], [10, 10]], true, 0.5).endsWith('Z'));
const sq = K.squircle(0, 0, 100, 60, 20); ok('squircle: finite and closed', num(sq).every(Number.isFinite) && sq.endsWith('Z'));
const sq2 = K.squircle(0, 0, 40, 40, 80); ok('squircle: a radius larger than the box never overshoots', num(sq2).every((n) => n >= -0.01 && n <= 40.01));
const ar = K.arc(50, 50, 20, 0, 90); ok('arc: from 0 to 90 degrees starts right of centre and ends below it', /^M70 50A20 20 0 0 1 50 70$/.test(ar));
ok('arc: a sweep over 180 degrees sets the large-arc flag', /A20 20 0 1 1/.test(K.arc(50, 50, 20, 0, 270)));
ok('ngon: a star has twice the points', (K.ngon(0, 0, 10, 5, undefined, 0.5).match(/[ML]/g) || []).length === 10 && (K.ngon(0, 0, 10, 6).match(/[ML]/g) || []).length === 6);
ok('doc: wraps with a viewBox and the label can be switched off', K.doc(10, 20, '', '').includes("viewBox='0 0 10 20'") && !K.doc(10, 20, '', '', { tag: false }).includes('SAMPLE'));
process.exit(fail ? 1 : 0);
