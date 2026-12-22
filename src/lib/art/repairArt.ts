// src/lib/art/repairArt.ts: the hand-drawn before/after pictures for the sample repair jobs (phone screen, laptop, logo). Layered vectors: metal
// frames with light along the edges, glass with reflections, real crack geometry, soft shadows. Deterministic (seeded), so tests can compare them.
import { F, arc, blur, curve, doc, grain, lg, r2, rg, rng, shadow, squircle, type Pt } from './kit';

const W = 800, H = 600;

/** Backdrop shared by the jobs: a dim workbench with a soft pool of light and a faint horizon line. */
const stage = (id: string, tint = '#1a1f2b') => ({
  defs: rg(`${id}bg`, [[0, tint], [0.6, '#0e1117'], [1, '#07080b']], 0.5, 0.42, 0.75) + lg(`${id}fl`, [[0, '#ffffff', 0.07], [1, '#ffffff', 0]], 0, 0, 0, 1),
  body: `<rect width='${W}' height='${H}' fill='url(#${id}bg)'/><rect y='486' width='${W}' height='${H - 486}' fill='url(#${id}fl)'/><path d='M0 486H${W}' stroke='#fff' stroke-opacity='.06'/>`,
});

/* ------------------------------------------------------------------ phone */
const PX = 288, PY = 38, PW = 224, PH = 484; // body box

function phoneShell(id: string, screenInner: string, glassOn: boolean): { defs: string; body: string } {
  const sx = PX + 11, sy = PY + 11, sw = PW - 22, sh = PH - 22; // screen box
  const defs =
    lg(`${id}fr`, [[0, '#6b7385'], [0.18, '#2c3240'], [0.5, '#1b1f29'], [0.82, '#2c3240'], [1, '#596072']], 0, 0, 1, 1) +
    lg(`${id}rim`, [[0, '#ffffff', 0.55], [0.5, '#ffffff', 0.08], [1, '#ffffff', 0.35]], 0, 0, 1, 1) +
    lg(`${id}btn`, [[0, '#4b5263'], [0.5, '#232833'], [1, '#434a5a']], 0, 0, 1, 0) +
    lg(`${id}gl`, [[0, '#ffffff', 0.16], [0.34, '#ffffff', 0.05], [0.35, '#ffffff', 0], [1, '#ffffff', 0]], 0, 0, 1, 1) +
    rg(`${id}lens`, [[0, '#5a6ad6'], [0.4, '#1a1f46'], [1, '#05060c']], 0.4, 0.35, 0.65) +
    shadow(`${id}sh`, 0, 22, 20, 0.6) +
    `<clipPath id='${id}cl'><path d='${squircle(sx, sy, sw, sh, 36)}'/></clipPath>`;
  const sidebtn = (x: number, y: number, h: number, left: boolean) => `<rect x='${left ? x - 3.5 : x}' y='${y}' width='3.5' height='${h}' rx='1.6' fill='url(#${id}btn)'/>`;
  const body =
    // contact shadow + body
    `<ellipse cx='${PX + PW / 2}' cy='${PY + PH + 14}' rx='${PW * 0.55}' ry='11' fill='#000' opacity='.5' filter='url(#${id}sd)'/>` +
    sidebtn(PX, 138, 34, true) + sidebtn(PX, 190, 56, true) + sidebtn(PX, 256, 56, true) + sidebtn(PX + PW, 200, 82, false) +
    `<path d='${squircle(PX, PY, PW, PH, 46)}' fill='url(#${id}fr)' filter='url(#${id}sh)'/>` +
    `<path d='${squircle(PX + 0.75, PY + 0.75, PW - 1.5, PH - 1.5, 45)}' fill='none' stroke='url(#${id}rim)' stroke-width='1.5'/>` +
    `<path d='${squircle(PX + 5, PY + 5, PW - 10, PH - 10, 41)}' fill='#04050a'/>` +
    `<g clip-path='url(#${id}cl)'>${screenInner}</g>` +
    (glassOn ? `<path d='${squircle(sx, sy, sw, sh, 36)}' fill='url(#${id}gl)'/>` : '') +
    // earpiece + camera
    `<rect x='${PX + PW / 2 - 24}' y='${PY + 18}' width='48' height='4.5' rx='2.25' fill='#0b0d13'/>` +
    `<circle cx='${PX + PW / 2 + 40}' cy='${PY + 20.5}' r='6.6' fill='#06070c'/><circle cx='${PX + PW / 2 + 40}' cy='${PY + 20.5}' r='4.4' fill='url(#${id}lens)'/><circle cx='${PX + PW / 2 + 38.6}' cy='${PY + 19}' r='1.1' fill='#fff' opacity='.7'/>`;
  return { defs: defs + blur(`${id}sd`, 9), body };
}

/** Cracks spreading from an impact point: jagged radial lines, rings that join them, tiny splinters and a few dark bleeds in the panel underneath. */
function cracks(cx: number, cy: number, seed: number): string {
  const R = rng(seed); const arms = 11; const lines: string[] = [], lights: string[] = [], fine: string[] = [];
  const ends: Pt[][] = []; // each arm's points, for the rings
  for (let a = 0; a < arms; a++) {
    const ang = (a / arms) * Math.PI * 2 + (R() - 0.5) * 0.35; const len = 150 + R() * 210; const pts: Pt[] = [[cx, cy]]; let x = cx, y = cy, an = ang;
    const steps = 7 + Math.floor(R() * 4);
    for (let s = 1; s <= steps; s++) { an += (R() - 0.5) * 0.28; const step = (len / steps) * (0.75 + R() * 0.5); x += Math.cos(an) * step; y += Math.sin(an) * step; pts.push([x, y]); }
    ends.push(pts);
    const d = 'M' + pts.map((p) => `${r2(p[0])} ${r2(p[1])}`).join('L'); lines.push(d);
    // a side branch from the middle
    if (R() > 0.35) { const k = 2 + Math.floor(R() * 3), b = pts[k]; const ba = an + (R() > 0.5 ? 1 : -1) * (0.5 + R() * 0.5); const bl = 40 + R() * 70; fine.push(`M${r2(b[0])} ${r2(b[1])}L${r2(b[0] + Math.cos(ba) * bl * 0.5)} ${r2(b[1] + Math.sin(ba) * bl * 0.5)}L${r2(b[0] + Math.cos(ba + 0.2) * bl)} ${r2(b[1] + Math.sin(ba + 0.2) * bl)}`); }
  }
  // rings: join neighbouring arms at 3 distances with short jagged chords
  for (const k of [2, 3, 5]) for (let a = 0; a < arms; a++) { if (R() < 0.3) continue; const p = ends[a][Math.min(k, ends[a].length - 1)], q = ends[(a + 1) % arms][Math.min(k, ends[(a + 1) % arms].length - 1)]; const mx = (p[0] + q[0]) / 2 + (R() - 0.5) * 8, my = (p[1] + q[1]) / 2 + (R() - 0.5) * 8; fine.push(`M${r2(p[0])} ${r2(p[1])}L${r2(mx)} ${r2(my)}L${r2(q[0])} ${r2(q[1])}`); }
  for (const d of lines) lights.push(d);
  // pulverised centre
  let dust = ''; for (let i = 0; i < 34; i++) { const a = R() * 6.283, d = Math.pow(R(), 1.6) * 34; dust += `<circle cx='${r2(cx + Math.cos(a) * d)}' cy='${r2(cy + Math.sin(a) * d)}' r='${r2(0.6 + R() * 1.8)}' fill='#e5e7eb' opacity='${r2(0.25 + R() * 0.5)}'/>`; }
  return (
    `<g fill='none' stroke-linejoin='round' stroke-linecap='round'>` +
    `<g stroke='#000' stroke-opacity='.65' stroke-width='3.2' transform='translate(1.2 1.6)'>${lines.map((d) => `<path d='${d}'/>`).join('')}</g>` +
    `<g stroke='#e8edf5' stroke-opacity='.85' stroke-width='1.3'>${lights.map((d) => `<path d='${d}'/>`).join('')}</g>` +
    `<g stroke='#000' stroke-opacity='.55' stroke-width='1.6' transform='translate(.8 1)'>${fine.map((d) => `<path d='${d}'/>`).join('')}</g>` +
    `<g stroke='#dbe3f0' stroke-opacity='.7' stroke-width='.7'>${fine.map((d) => `<path d='${d}'/>`).join('')}</g></g>` +
    `<circle cx='${cx}' cy='${cy}' r='9' fill='#c9d1de' opacity='.55'/><circle cx='${cx}' cy='${cy}' r='3.6' fill='#fff' opacity='.9'/>${dust}`
  );
}

export function phoneArt(fixed: boolean): string {
  const id = fixed ? 'pf' : 'pb'; const st = stage(id, fixed ? '#16303a' : '#241c24');
  const sx = PX + 11, sy = PY + 11, sw = PW - 22, sh = PH - 22; const cx = sx + sw / 2;
  let screen: string; let extra = '';
  if (fixed) {
    extra = lg(`${id}wp`, [[0, '#0b3a4a'], [0.55, '#1b2a6b'], [1, '#3b1d6e']], 0, 0, 0.6, 1) + rg(`${id}glow`, [[0, '#22d3ee', 0.55], [1, '#22d3ee', 0]], 0.5, 0.5, 0.5);
    const wave = (y: number, amp: number, o: number, c: string) => `<path d='${curve([[sx - 20, y], [sx + sw * 0.25, y - amp], [sx + sw * 0.55, y + amp * 0.7], [sx + sw + 20, y - amp * 0.4]])}V${sy + sh + 10}H${sx - 20}Z' fill='${c}' opacity='${o}'/>`;
    screen =
      `<rect x='${sx}' y='${sy}' width='${sw}' height='${sh}' fill='url(#${id}wp)'/><circle cx='${cx + 30}' cy='${sy + 330}' r='170' fill='url(#${id}glow)'/>` +
      wave(sy + 300, 34, 0.5, '#0e7490') + wave(sy + 350, 28, 0.55, '#0f4c81') + wave(sy + 400, 22, 0.7, '#1e1b4b') +
      // status bar
      `<text x='${sx + 26}' y='${sy + 34}' ${F} font-size='13' font-weight='600' fill='#fff'>9:41</text>` +
      `<g fill='#fff'><rect x='${sx + sw - 74}' y='${sy + 27}' width='3' height='5' rx='1'/><rect x='${sx + sw - 69}' y='${sy + 24}' width='3' height='8' rx='1'/><rect x='${sx + sw - 64}' y='${sy + 21}' width='3' height='11' rx='1'/><rect x='${sx + sw - 59}' y='${sy + 18}' width='3' height='14' rx='1' opacity='.4'/></g>` +
      `<g stroke='#fff' stroke-width='1.8' fill='none' stroke-linecap='round'><path d='${arc(sx + sw - 42, sy + 33, 9, 225, 315)}'/><path d='${arc(sx + sw - 42, sy + 33, 5.5, 225, 315)}'/></g><circle cx='${sx + sw - 42}' cy='${sy + 31}' r='1.4' fill='#fff'/>` +
      `<rect x='${sx + sw - 30}' y='${sy + 22}' width='18' height='10' rx='3' fill='none' stroke='#fff' stroke-opacity='.8'/><rect x='${sx + sw - 28}' y='${sy + 24}' width='12' height='6' rx='1.5' fill='#fff'/>` +
      // clock + date
      `<text x='${cx}' y='${sy + 110}' text-anchor='middle' ${F} font-size='20' font-weight='500' fill='#cffafe'>Tue 21 December</text>` +
      `<text x='${cx}' y='${sy + 196}' text-anchor='middle' ${F} font-size='88' font-weight='300' fill='#fff' letter-spacing='-2'>9:41</text>` +
      // quick buttons + home bar
      `<circle cx='${sx + 44}' cy='${sy + sh - 62}' r='23' fill='#0b1220' opacity='.55'/><path d='M${sx + 40} ${sy + sh - 74}h8l-1.4 9h5l-9 14 1.6-10h-4.8z' fill='#fff' opacity='.92'/>` +
      `<circle cx='${sx + sw - 44}' cy='${sy + sh - 62}' r='23' fill='#0b1220' opacity='.55'/><rect x='${sx + sw - 55}' y='${sy + sh - 71}' width='22' height='16' rx='4' fill='none' stroke='#fff' stroke-width='1.8'/><circle cx='${sx + sw - 44}' cy='${sy + sh - 63}' r='4' fill='none' stroke='#fff' stroke-width='1.8'/>` +
      `<rect x='${cx - 52}' y='${sy + sh - 18}' width='104' height='4.5' rx='2.25' fill='#fff' opacity='.85'/>`;
  } else {
    extra = rg(`${id}bleed`, [[0, '#2b0a3a', 0.95], [0.6, '#12041c', 0.7], [1, '#000', 0]], 0.5, 0.5, 0.5) + lg(`${id}lcd`, [[0, '#f0f', 0.0], [0.5, '#f0f', 0.55], [1, '#f0f', 0]], 0, 0, 1, 0);
    const cxk = sx + sw * 0.54, cyk = sy + sh * 0.4;
    screen =
      `<rect x='${sx}' y='${sy}' width='${sw}' height='${sh}' fill='#06070b'/>` +
      // ink bleed, coloured LCD lines, dead patch
      `<ellipse cx='${cxk + 18}' cy='${cyk + 60}' rx='88' ry='120' fill='url(#${id}bleed)'/>` +
      `<g opacity='.85'><rect x='${cxk - 62}' y='${sy}' width='2.2' height='${sh}' fill='#ff2bd6'/><rect x='${cxk - 50}' y='${sy}' width='1.4' height='${sh}' fill='#27f3b0'/><rect x='${cxk + 42}' y='${sy + 40}' width='2' height='${sh - 90}' fill='#3b82f6'/><rect x='${cxk + 52}' y='${sy + 40}' width='1.2' height='${sh - 90}' fill='#fde047'/></g>` +
      cracks(cxk, cyk, 4127);
  }
  const shell = phoneShell(id, screen, true);
  const grad = fixed ? `<rect width='${W}' height='${H}' fill='url(#${id}halo)'/>` : '';
  return doc(W, H, st.defs + extra + shell.defs + (fixed ? rg(`${id}halo`, [[0, '#22d3ee', 0.16], [1, '#22d3ee', 0]], 0.5, 0.46, 0.42) : ''), st.body + grad + shell.body);
}

/* ------------------------------------------------------------------ laptop */
/** Interpolates a point on the keyboard deck, which is drawn in simple perspective: u across (0..1), v from the hinge (0) to the front edge (1). */
const deck = (u: number, v: number): Pt => {
  const yT = 334, yB = 456, xlT = 196, xrT = 604, xlB = 104, xrB = 696; const y = yT + (yB - yT) * v;
  const xl = xlT + (xlB - xlT) * v, xr = xrT + (xrB - xrT) * v; return [xl + (xr - xl) * u, y];
};
const quad = (u0: number, v0: number, u1: number, v1: number, inset = 0): string => {
  const a = deck(u0, v0), b = deck(u1, v0), c = deck(u1, v1), d = deck(u0, v1); const k = inset;
  return `M${r2(a[0] + k)} ${r2(a[1] + k * 0.6)}L${r2(b[0] - k)} ${r2(b[1] + k * 0.6)}L${r2(c[0] - k)} ${r2(c[1] - k * 0.6)}L${r2(d[0] + k)} ${r2(d[1] - k * 0.6)}Z`;
};
const fan = (cx: number, cy: number, r: number, fill: string, op = 1) => {
  let d = ''; for (let i = 0; i < 7; i++) { const a = (i * 2 * Math.PI) / 7; const c = Math.cos(a), s = Math.sin(a); d += `<path d='M${r2(cx)} ${r2(cy)}C${r2(cx + c * r * 0.3 - s * r * 0.45)} ${r2(cy + s * r * 0.3 + c * r * 0.45)} ${r2(cx + c * r * 0.95 - s * r * 0.5)} ${r2(cy + s * r * 0.95 + c * r * 0.5)} ${r2(cx + c * r)} ${r2(cy + s * r)}C${r2(cx + c * r * 0.6 + s * r * 0.15)} ${r2(cy + s * r * 0.6 - c * r * 0.15)} ${r2(cx + c * r * 0.3)} ${r2(cy + s * r * 0.3)} ${r2(cx)} ${r2(cy)}Z'/>`; }
  return `<g fill='${fill}' opacity='${op}'>${d}</g><circle cx='${cx}' cy='${cy}' r='${r2(r * 0.16)}' fill='${fill}'/><circle cx='${cx}' cy='${cy}' r='${r2(r * 1.04)}' fill='none' stroke='${fill}' stroke-opacity='.5' stroke-width='1.2'/>`;
};

export function laptopArt(clean: boolean): string {
  const id = clean ? 'lf' : 'lb'; const st = stage(id, clean ? '#12303a' : '#33191a');
  const LX = 170, LY = 44, LW = 460, LH = 274; const sx = LX + 14, sy = LY + 14, sw = LW - 28, sh = LH - 28; const cx = sx + sw / 2;
  const defs =
    lg(`${id}lid`, [[0, '#596072'], [0.12, '#2a303d'], [0.6, '#1a1e28'], [1, '#2c3240']], 0, 0, 0, 1) +
    lg(`${id}deck`, [[0, '#343b4a'], [1, '#232834']], 0, 0, 0, 1) + lg(`${id}lip`, [[0, '#4a5163'], [1, '#1c2029']], 0, 0, 0, 1) +
    lg(`${id}key`, [[0, '#14171e'], [1, '#0c0e13']], 0, 0, 0, 1) + lg(`${id}hinge`, [[0, '#0a0b0f'], [0.5, '#3a4152'], [1, '#0a0b0f']], 0, 0, 1, 0) +
    lg(`${id}gl`, [[0, '#ffffff', 0.12], [0.4, '#ffffff', 0.03], [0.41, '#ffffff', 0], [1, '#ffffff', 0]], 0, 0, 1, 1) +
    shadow(`${id}sh`, 0, 18, 16, 0.55) + blur(`${id}sd`, 10) + blur(`${id}hz`, 3.5) + blur(`${id}dust`, 1.6) +
    `<clipPath id='${id}sc'><path d='${squircle(sx, sy, sw, sh, 9)}'/></clipPath>`;
  let screen: string, extra = '';
  if (clean) {
    extra = lg(`${id}wp`, [[0, '#0c4a6e'], [0.6, '#1e3a8a'], [1, '#312e81']], 0, 0, 1, 1) + lg(`${id}area`, [[0, '#22d3ee', 0.5], [1, '#22d3ee', 0]], 0, 0, 0, 1);
    const gx = sx + 36, gy = sy + 72, gw = 240, gh = 96;
    const series: Pt[] = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map((i) => [gx + (gw * i) / 10, gy + gh * (0.62 - 0.22 * Math.sin(i * 0.9) - 0.05 * Math.cos(i * 2.1) - i * 0.012)]);
    const line = curve(series);
    screen =
      `<rect x='${sx}' y='${sy}' width='${sw}' height='${sh}' fill='url(#${id}wp)'/><circle cx='${sx + sw - 60}' cy='${sy + 40}' r='120' fill='#38bdf8' opacity='.15'/>` +
      `<rect x='${sx}' y='${sy + sh - 26}' width='${sw}' height='26' fill='#0b1226' opacity='.7'/><g fill='#cffafe' opacity='.9'><rect x='${sx + 14}' y='${sy + sh - 18}' width='12' height='12' rx='3'/><rect x='${sx + 36}' y='${sy + sh - 17}' width='10' height='10' rx='2.5' opacity='.6'/><rect x='${sx + 54}' y='${sy + sh - 17}' width='10' height='10' rx='2.5' opacity='.6'/></g><text x='${sx + sw - 14}' y='${sy + sh - 9}' text-anchor='end' ${F} font-size='10' fill='#e0f2fe'>9:41</text>` +
      // window
      `<rect x='${sx + 22}' y='${sy + 24}' width='${sw - 44}' height='${sh - 62}' rx='9' fill='#0a1020' opacity='.9' stroke='#fff' stroke-opacity='.12'/><circle cx='${sx + 38}' cy='${sy + 38}' r='4' fill='#fb7185'/><circle cx='${sx + 52}' cy='${sy + 38}' r='4' fill='#fbbf24'/><circle cx='${sx + 66}' cy='${sy + 38}' r='4' fill='#34d399'/><text x='${sx + 86}' y='${sy + 42}' ${F} font-size='11' fill='#94a3b8'>Performance</text>` +
      `<path d='${line}V${gy + gh}H${gx}Z' fill='url(#${id}area)'/><path d='${line}' fill='none' stroke='#22d3ee' stroke-width='2.4' stroke-linecap='round'/>` +
      [0, 1, 2].map((i) => `<path d='M${gx} ${gy + (gh * i) / 2}H${gx + gw}' stroke='#fff' stroke-opacity='.08'/>`).join('') +
      `<text x='${gx}' y='${gy - 10}' ${F} font-size='11' fill='#94a3b8'>CPU load</text>` +
      // temperature ring
      `<circle cx='${sx + sw - 84}' cy='${sy + 112}' r='44' fill='none' stroke='#1e293b' stroke-width='9'/><path d='${arc(sx + sw - 84, sy + 112, 44, -90, 70)}' fill='none' stroke='#34d399' stroke-width='9' stroke-linecap='round'/>` +
      `<text x='${sx + sw - 84}' y='${sy + 118}' text-anchor='middle' ${F} font-size='22' font-weight='700' fill='#ecfdf5'>42°C</text><text x='${sx + sw - 84}' y='${sy + 176}' text-anchor='middle' ${F} font-size='11' fill='#6ee7b7'>Cool and quiet</text>` +
      fan(sx + 60, sy + sh - 62, 0.0001, '#000', 0);
  } else {
    extra = lg(`${id}wp`, [[0, '#3b0a0a'], [1, '#1c0606']], 0, 0, 0, 1) + lg(`${id}gauge`, [[0, '#f59e0b'], [1, '#ef4444']], 0, 0, 1, 0);
    const gcx = cx - 78, gcy = sy + 150, gr = 74; const ang = -180 + 0.92 * 180; // needle near the red end
    const nx = gcx + Math.cos((ang * Math.PI) / 180) * (gr - 14), ny = gcy + Math.sin((ang * Math.PI) / 180) * (gr - 14);
    screen =
      `<rect x='${sx}' y='${sy}' width='${sw}' height='${sh}' fill='url(#${id}wp)'/><rect x='${sx}' y='${sy}' width='${sw}' height='26' fill='#450a0a'/><text x='${sx + 14}' y='${sy + 17}' ${F} font-size='11' font-weight='700' fill='#fecaca'>THERMAL WARNING</text><circle cx='${sx + sw - 18}' cy='${sy + 13}' r='4.5' fill='#ef4444'/>` +
      `<path d='${arc(gcx, gcy, gr, 180, 360)}' fill='none' stroke='#2a0c0c' stroke-width='14' stroke-linecap='round'/><path d='${arc(gcx, gcy, gr, 180, 345)}' fill='none' stroke='url(#${id}gauge)' stroke-width='14' stroke-linecap='round'/>` +
      Array.from({ length: 11 }, (_, i) => { const a = (180 + i * 18) * Math.PI / 180; return `<path d='M${r2(gcx + Math.cos(a) * (gr + 14))} ${r2(gcy + Math.sin(a) * (gr + 14))}L${r2(gcx + Math.cos(a) * (gr + 20))} ${r2(gcy + Math.sin(a) * (gr + 20))}' stroke='#fff' stroke-opacity='.35' stroke-width='1.4'/>`; }).join('') +
      `<path d='M${gcx} ${gcy}L${r2(nx)} ${r2(ny)}' stroke='#fff' stroke-width='3' stroke-linecap='round'/><circle cx='${gcx}' cy='${gcy}' r='7' fill='#fff'/><circle cx='${gcx}' cy='${gcy}' r='3' fill='#7f1d1d'/>` +
      `<text x='${gcx}' y='${gcy + 46}' text-anchor='middle' ${F} font-size='34' font-weight='700' fill='#fff'>98°C</text>` +
      `<text x='${cx + 96}' y='${sy + 96}' ${F} font-size='13' font-weight='700' fill='#fca5a5'>Fan blocked</text><text x='${cx + 96}' y='${sy + 114}' ${F} font-size='11' fill='#f87171'>Running at 100%</text>` +
      fan(cx + 140, sy + 168, 30, '#7f1d1d', 0.9) + `<path d='M${cx + 96} ${sy + 214}h90' stroke='#ef4444' stroke-width='4' stroke-linecap='round' opacity='.7'/><path d='M${cx + 96} ${sy + 214}h26' stroke='#fff' stroke-width='4' stroke-linecap='round' opacity='.9'/>` +
      `<text x='${sx + 14}' y='${sy + sh - 12}' ${F} font-size='10' fill='#fca5a5' opacity='.8'>Performance reduced to protect the processor</text>`;
  }
  // keyboard
  const rows = [14, 14, 13, 12, 10]; let keys = '';
  rows.forEach((n, ri) => { const v0 = 0.08 + ri * 0.115, v1 = v0 + 0.095; const span = (0.94 - 0.06); const w = span / n; for (let k = 0; k < n; k++) { const u0 = 0.06 + k * w + 0.004, u1 = u0 + w - 0.008; keys += `<path d='${quad(u0, v0, u1, v1, 0.6)}' fill='url(#${id}key)'/>`; } });
  const space = `<path d='${quad(0.3, 0.08 + 4 * 0.115, 0.7, 0.08 + 4 * 0.115 + 0.095, 0.6)}' fill='url(#${id}key)'/>`;
  const glowKeys = clean ? `<path d='${quad(0.06, 0.08, 0.94, 0.08 + 4 * 0.115 + 0.095)}' fill='none' stroke='#22d3ee' stroke-opacity='.35' stroke-width='5' filter='url(#${id}hz)'/>` : '';
  // vents under the hinge
  let vents = ''; for (let i = 0; i < 18; i++) { const u = 0.2 + i * 0.0355; const a = deck(u, 0.015), b = deck(u, 0.065); vents += `<path d='M${r2(a[0])} ${r2(a[1])}L${r2(b[0])} ${r2(b[1])}' stroke='#05060a' stroke-width='2.2' stroke-linecap='round'/>`; }
  const R = rng(91); let dust = '';
  if (!clean) {
    // lint and fibres caught in the vent slots: soft grey lumps plus a few hair-fine strands
    for (let i = 0; i < 22; i++) { const u = 0.2 + R() * 0.6, p = deck(u, 0.025 + R() * 0.03); dust += `<ellipse cx='${r2(p[0])}' cy='${r2(p[1])}' rx='${r2(2.5 + R() * 5)}' ry='${r2(1.6 + R() * 2.2)}' fill='${R() > 0.5 ? '#8b8f98' : '#a8a29a'}' opacity='${r2(0.5 + R() * 0.4)}'/>`; }
    dust = `<g filter='url(#${id}dust)'>${dust}</g>`;
    for (let i = 0; i < 9; i++) { const u = 0.22 + R() * 0.56, a = deck(u, 0.02), b: Pt = [a[0] + (R() - 0.5) * 26, a[1] + 5 + R() * 6]; dust += `<path d='M${r2(a[0])} ${r2(a[1])}Q${r2((a[0] + b[0]) / 2 + (R() - 0.5) * 10)} ${r2((a[1] + b[1]) / 2)} ${r2(b[0])} ${r2(b[1])}' fill='none' stroke='#b8bcc4' stroke-opacity='.7' stroke-width='.8'/>`; }
  }
  const heat = clean ? '' : [0, 1, 2, 3, 4].map((i) => { const x0 = 230 + i * 85; const pts: Pt[] = [[x0, 330], [x0 + 12, 300], [x0 - 10, 270], [x0 + 10, 240], [x0 - 6, 212]]; return `<path d='${curve(pts)}' fill='none' stroke='#fb923c' stroke-opacity='${r2(0.34 - i * 0.02)}' stroke-width='9' stroke-linecap='round' filter='url(#${id}hz)'/>`; }).join('');
  const glow = clean ? `<ellipse cx='400' cy='392' rx='300' ry='26' fill='#22d3ee' opacity='.18' filter='url(#${id}sd)'/>` : `<ellipse cx='400' cy='336' rx='230' ry='16' fill='#f97316' opacity='.32' filter='url(#${id}sd)'/>`;
  const trackpad = `<path d='${quad(0.36, 0.78, 0.64, 0.98, 0.6)}' fill='#2b303d' stroke='#000' stroke-opacity='.35'/><path d='${quad(0.36, 0.78, 0.64, 0.98, 0.6)}' fill='none' stroke='#fff' stroke-opacity='.1'/>`;
  const body =
    st.body + `<ellipse cx='400' cy='474' rx='340' ry='13' fill='#000' opacity='.55' filter='url(#${id}sd)'/>` + glow + heat +
    // lid
    `<path d='${squircle(LX, LY, LW, LH, 20)}' fill='url(#${id}lid)' filter='url(#${id}sh)'/><path d='${squircle(LX + .75, LY + .75, LW - 1.5, LH - 1.5, 19)}' fill='none' stroke='#fff' stroke-opacity='.22' stroke-width='1.5'/>` +
    `<path d='${squircle(LX + 7, LY + 7, LW - 14, LH - 14, 14)}' fill='#04050a'/><g clip-path='url(#${id}sc)'>${screen}</g><path d='${squircle(sx, sy, sw, sh, 9)}' fill='url(#${id}gl)'/>` +
    `<circle cx='${cx}' cy='${LY + 10.5}' r='2.4' fill='#0d1018'/><circle cx='${cx}' cy='${LY + 10.5}' r='1.1' fill='#3b82f6' opacity='.7'/>` +
    // hinge + deck
    `<rect x='${LX + 22}' y='${LY + LH - 2}' width='${LW - 44}' height='11' rx='3' fill='url(#${id}hinge)'/>` +
    `<path d='M${deck(0, 0).join(' ')}L${deck(1, 0).join(' ')}L${deck(1, 1).join(' ')}Q${r2(deck(1, 1)[0] + 2)} ${r2(deck(1, 1)[1] + 7)} ${r2(deck(1, 1)[0] - 10)} ${r2(deck(1, 1)[1] + 8)}L${r2(deck(0, 1)[0] + 10)} ${r2(deck(0, 1)[1] + 8)}Q${r2(deck(0, 1)[0] - 2)} ${r2(deck(0, 1)[1] + 7)} ${deck(0, 1).join(' ')}Z' fill='url(#${id}deck)'/>` +
    `<path d='M${deck(0, 1).join(' ')}L${deck(1, 1).join(' ')}L${r2(deck(1, 1)[0] - 10)} ${r2(deck(1, 1)[1] + 9)}L${r2(deck(0, 1)[0] + 10)} ${r2(deck(0, 1)[1] + 9)}Z' fill='url(#${id}lip)'/>` +
    `<path d='M${deck(0, 0).join(' ')}L${deck(1, 0).join(' ')}' stroke='#fff' stroke-opacity='.18'/>` +
    vents + dust + `<path d='${quad(0.045, 0.075, 0.955, 0.08 + 4 * 0.115 + 0.105)}' fill='#0a0c11'/>` + glowKeys + keys + space + trackpad;
  return doc(W, H, st.defs + extra + defs, body);
}

/* ------------------------------------------------------------------ logo */
/** The finished Harbor mark: ring, cup, steam that turns into a wave, and water. Drawn around (0,0) so it can be placed, scaled and reused. */
export const harborMark = (ring: string, ink: string, accent: string): string =>
  `<circle r='122' fill='none' stroke='${ring}' stroke-width='14'/>` +
  `<clipPath id='hm'><circle r='108'/></clipPath>` +
  `<g clip-path='url(#hm)' fill='none' stroke-linecap='round' stroke-linejoin='round'>` +
  `<path d='${curve([[-120, 84], [-92, 72], [-64, 84], [-36, 72], [-8, 84], [20, 72], [48, 84], [76, 72], [104, 84], [132, 72]], false, 0.8)}' stroke='${accent}' stroke-width='9'/>` +
  `<path d='${curve([[-120, 104], [-92, 92], [-64, 104], [-36, 92], [-8, 104], [20, 92], [48, 104], [76, 92], [104, 104], [132, 92]], false, 0.8)}' stroke='${accent}' stroke-opacity='.5' stroke-width='9'/></g>` +
  `<path d='M-56 -14H56C56 30 30 58 0 58C-30 58 -56 30 -56 -14Z' fill='${ink}'/>` +
  `<path d='M56 -4C96 -6 98 34 50 36' fill='none' stroke='${ink}' stroke-width='11' stroke-linecap='round'/>` +
  `<rect x='-64' y='-24' width='128' height='11' rx='5.5' fill='${ink}'/>` +
  `<g fill='none' stroke='${ink}' stroke-width='9' stroke-linecap='round'><path d='${curve([[-22, -38], [-32, -56], [-14, -70], [-24, -92]], false, 0.9)}'/><path d='${curve([[16, -38], [6, -56], [26, -70], [14, -92]], false, 0.9)}'/></g>`;

export function logoArt(polished: boolean): string {
  const id = polished ? 'gf' : 'gb';
  if (polished) {
    const defs = rg(`${id}bg`, [[0, '#0f4a44'], [0.65, '#0b2e2b'], [1, '#071b19']], 0.5, 0.38, 0.8) + lg(`${id}ring`, [[0, '#5eead4'], [1, '#14b8a6']], 0, 0, 1, 1) + shadow(`${id}sh`, 0, 10, 12, 0.4);
    const tile = (x: number, y: number, bg: string, ring: string, ink: string, acc: string) => `<g transform='translate(${x} ${y})'><rect width='56' height='56' rx='14' fill='${bg}'/><g transform='translate(28 28) scale(.17)'>${harborMark(ring, ink, acc).replace("id='hm'", `id='hm${x}'`).replace('url(#hm)', `url(#hm${x})`)}</g></g>`;
    const guides = `<g fill='none' stroke='#fff' stroke-opacity='.07' stroke-width='1'><circle cx='400' cy='218' r='166'/><path d='M400 30V410M210 218H590'/><circle cx='400' cy='218' r='86'/></g>`;
    const body =
      `<rect width='800' height='600' fill='url(#${id}bg)'/>${guides}` +
      `<g transform='translate(400 218)' filter='url(#${id}sh)'>${harborMark(`url(#${id}ring)`, '#f5f5f4', '#2dd4bf')}</g>` +
      `<text x='400' y='452' text-anchor='middle' ${F} font-size='74' font-weight='800' letter-spacing='16' fill='#f5f5f4'>HARBOR</text>` +
      `<path d='M290 478H510' stroke='#2dd4bf' stroke-width='2'/>` +
      `<text x='400' y='512' text-anchor='middle' ${F} font-size='17' font-weight='500' letter-spacing='9' fill='#99f6e4'>COFFEE ROASTERS</text>` +
      tile(40, 484, '#f5f5f4', '#0b2e2b', '#0b2e2b', '#14b8a6') + tile(104, 484, '#fbbf24', '#451a03', '#451a03', '#92400e') + tile(168, 484, '#0b2e2b', '#2dd4bf', '#f5f5f4', '#2dd4bf');
    return doc(800, 600, defs, body);
  }
  // the rough first draft: lumpy hand-drawn blob, clip-art cup, default serif type, cheap bevel and a jaggy edge
  const R = rng(17); const blob: Pt[] = Array.from({ length: 12 }, (_, i) => { const a = (i / 12) * Math.PI * 2; const rr = 1 + (R() - 0.5) * 0.28; return [400 + Math.cos(a) * 156 * rr, 214 + Math.sin(a) * 108 * rr] as Pt; });
  const defs = lg(`${id}bev`, [[0, '#bfdbfe'], [1, '#60a5fa']], 0, 0, 0, 1) + lg(`${id}paper`, [[0, '#f1efe9'], [1, '#e2dfd7']], 0, 0, 0, 1) + blur(`${id}b`, 0.8) + grain(`${id}gr`, 0.12);
  const body =
    `<rect width='800' height='600' fill='url(#${id}paper)'/><rect width='800' height='600' filter='url(#${id}gr)'/>` +
    `<g transform='rotate(-3 400 300)'>` +
    `<path d='${curve(blob, true, 0.7)}' fill='url(#${id}bev)' stroke='#1e3a8a' stroke-width='5' stroke-linejoin='bevel'/>` +
    `<path d='${curve(blob.map(([x, y]) => [400 + (x - 400) * 0.88, 206 + (y - 214) * 0.84] as Pt), true, 0.7)}' fill='none' stroke='#fff' stroke-opacity='.55' stroke-width='3'/>` +
    // clip-art cup, slightly off-centre and the wrong size
    `<g transform='translate(432 214) rotate(6)' shape-rendering='crispEdges'><path d='M-40 -18H40L32 40H-32Z' fill='#fff' stroke='#1e3a8a' stroke-width='3'/><path d='M40 -8Q64 -6 58 18Q54 30 36 28' fill='none' stroke='#1e3a8a' stroke-width='5'/><path d='M-18 -30Q-26 -44 -16 -56M2 -30Q-6 -44 4 -56' fill='none' stroke='#1e3a8a' stroke-width='3'/></g>` +
    `<text x='404' y='338' text-anchor='middle' font-family='Times New Roman,Times,serif' font-size='50' font-weight='700' fill='#9ca3af' transform='translate(4 4)'>Harbor coffee</text>` +
    `<text x='404' y='338' text-anchor='middle' font-family='Times New Roman,Times,serif' font-size='50' font-weight='700' fill='#1e3a8a' stroke='#fff' stroke-width='1.2' paint-order='stroke'>Harbor coffee</text>` +
    `<text x='420' y='392' text-anchor='middle' font-family='Brush Script MT,Comic Sans MS,cursive' font-style='italic' font-size='26' fill='#dc2626'>best coffee in town!!</text>` +
    `<path d='M300 404Q420 418 536 400' fill='none' stroke='#dc2626' stroke-width='3'/>` +
    `</g>` +
    // pixelated thumbnail in the corner: what it looks like small
    `<g transform='translate(40 486)'><rect width='86' height='62' fill='#fff' stroke='#9ca3af'/><g shape-rendering='crispEdges' opacity='.9'><rect x='10' y='8' width='66' height='34' fill='#93c5fd'/><rect x='24' y='20' width='38' height='8' fill='#1e3a8a'/><rect x='10' y='46' width='66' height='6' fill='#fca5a5'/></g></g>`;
  return doc(800, 600, defs, body, { ink: '#6b7280' });
}
