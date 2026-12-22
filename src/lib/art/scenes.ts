// src/lib/art/scenes.ts: landscape and street-scene helpers plus two finished pictures (the Night Market poster and Hills at Dusk).
// Everything is seeded, so a picture is identical on every load.
import { F, blur, curve, doc, grain, lg, r2, rg, rng, type Pt } from './kit';

/** A ridge line (mountains or hills) as a closed path down to `bottom`, smooth through random peaks. */
export function ridge(seed: number, w: number, base: number, amp: number, steps: number, bottom: number, sharp = 0.5): string {
  const R = rng(seed); const pts: Pt[] = [];
  for (let i = 0; i <= steps; i++) { const t = i / steps; const wave = Math.sin(t * Math.PI * (1.4 + R() * 0.4) + R() * 6) * 0.55 + (R() - 0.5) * 0.9; pts.push([-20 + t * (w + 40), base - wave * amp]); }
  return curve(pts, false, sharp) + `V${bottom}H-20Z`;
}

/** Pine trees: tiered silhouettes with a short trunk. One path for a whole forest, so it stays light. */
export function pines(seed: number, n: number, x0: number, x1: number, baseY: number, size: number, jitter = 0.35): string {
  const R = rng(seed); let d = '';
  for (let i = 0; i < n; i++) {
    const x = x0 + ((x1 - x0) * (i + R() * 0.8)) / n; const s = size * (1 - jitter / 2 + R() * jitter); const T = 4 + (R() > 0.5 ? 1 : 0);
    const top = baseY - s, trunk = s * 0.1, body = s - trunk; const half = (t: number) => s * (0.07 + 0.075 * (t + 1)); const yAt = (t: number) => top + ((t + 1) * body * 0.96) / T;
    let right = `M${r2(x)} ${r2(top)}`, left = '';
    for (let t = 0; t < T; t++) { const y = yAt(t), hw = half(t); right += `L${r2(x + hw)} ${r2(y)}L${r2(x + hw * 0.5)} ${r2(y - body * 0.015)}`; left = `L${r2(x - hw * 0.5)} ${r2(y - body * 0.015)}L${r2(x - hw)} ${r2(y)}` + left; }
    right += `L${r2(x + s * 0.035)} ${r2(baseY - trunk)}V${r2(baseY)}H${r2(x - s * 0.035)}V${r2(baseY - trunk)}` + left + 'Z';
    d += right;
  }
  return d;
}

export const starField = (seed: number, n: number, w: number, h: number, minY = 0, maxY = 0.5): string => {
  const R = rng(seed); let s = '';
  for (let i = 0; i < n; i++) { const x = R() * w, y = minY * h + R() * (maxY - minY) * h, r = 0.6 + R() * 1.7; s += `<circle cx='${r2(x)}' cy='${r2(y)}' r='${r2(r)}' fill='#fff' opacity='${r2(0.35 + R() * 0.65)}'/>`; }
  return s;
};

const bird = (x: number, y: number, s: number, c: string) => `<path d='M${r2(x - s)} ${r2(y)}Q${r2(x - s * 0.5)} ${r2(y - s * 0.55)} ${r2(x)} ${r2(y)}Q${r2(x + s * 0.5)} ${r2(y - s * 0.55)} ${r2(x + s)} ${r2(y)}' fill='none' stroke='${c}' stroke-width='${r2(Math.max(1.4, s * 0.12))}' stroke-linecap='round'/>`;

/* ----------------------------------------------------------------- Hills at Dusk (1000 x 700) */
export function hillsArt(w = 1000, h = 700): string {
  const defs =
    lg('sky', [[0, '#1a1646'], [0.35, '#5b2c8f'], [0.62, '#e0527a'], [0.82, '#fb923c'], [1, '#fde68a']], 0, 0, 0, 1) +
    rg('sun', [[0, '#fffbe6'], [0.35, '#fde68a'], [1, '#fbbf24', 0]], 0.5, 0.5, 0.5) + rg('halo', [[0, '#fde68a', 0.6], [0.4, '#fb923c', 0.25], [1, '#fb923c', 0]], 0.5, 0.5, 0.5) +
    lg('lake', [[0, '#f59e5b'], [0.45, '#8f3f86'], [1, '#2a1b5c']], 0, 0, 0, 1) +
    lg('m1', [[0, '#9b4f8f'], [1, '#e0527a']], 0, 0, 0, 1) + lg('m2', [[0, '#6b2f86'], [1, '#a94a8a']], 0, 0, 0, 1) + lg('m3', [[0, '#3f2575'], [1, '#6a3590']], 0, 0, 0, 1) +
    lg('m4', [[0, '#241a4f'], [1, '#3b2a73']], 0, 0, 0, 1) + lg('mist', [[0, '#fdba74', 0], [0.5, '#fdba74', 0.38], [1, '#fdba74', 0]], 0, 0, 0, 1) +
    blur('bl', 14) + blur('bl2', 2.2) + grain('gr', 0.07);
  const hy = 470; // water line
  const sunX = 690, sunY = 380;
  // reflection streaks of the sun on the water
  const R = rng(5); let streaks = '';
  for (let i = 0; i < 26; i++) { const y = hy + 8 + i * 8.5; const ww = (150 - i * 3.2) * (0.5 + R() * 0.6); streaks += `<rect x='${r2(sunX - ww / 2 + (R() - 0.5) * 22)}' y='${r2(y)}' width='${r2(ww)}' height='${r2(1.6 + i * 0.12)}' rx='1' fill='#fde68a' opacity='${r2(0.7 - i * 0.022)}'/>`; }
  const body =
    `<rect width='${w}' height='${h}' fill='url(#sky)'/>` + starField(11, 90, w, h, 0, 0.42) +
    `<circle cx='${sunX}' cy='${sunY}' r='260' fill='url(#halo)'/><circle cx='${sunX}' cy='${sunY}' r='92' fill='url(#sun)'/>` +
    // distant clouds
    [[180, 150, 150], [430, 110, 110], [820, 190, 130]].map(([x, y, ww]) => `<g fill='#fda4af' opacity='.4'><ellipse cx='${x}' cy='${y}' rx='${ww}' ry='9'/><ellipse cx='${x + 30}' cy='${y - 10}' rx='${ww * 0.6}' ry='7'/></g>`).join('') +
    bird(250, 210, 14, '#2a1b5c') + bird(285, 232, 10, '#2a1b5c') + bird(330, 200, 12, '#2a1b5c') + bird(560, 170, 9, '#2a1b5c') +
    `<path d='${ridge(21, w, 400, 60, 9, hy + 2, 0.6)}' fill='url(#m1)'/>` +
    `<rect x='0' y='${hy - 60}' width='${w}' height='70' fill='url(#mist)' filter='url(#bl)'/>` +
    `<path d='${ridge(32, w, 430, 70, 8, hy + 2, 0.55)}' fill='url(#m2)'/>` +
    `<rect x='0' y='${hy - 40}' width='${w}' height='60' fill='url(#mist)' filter='url(#bl)' opacity='.8'/>` +
    `<path d='${ridge(43, w, 458, 55, 7, hy + 2, 0.55)}' fill='url(#m3)'/>` +
    `<path d='${pines(7, 60, 0, w, 472, 34, 0.5)}' fill='#33216a' opacity='.92'/>` +
    // lake
    `<rect y='${hy}' width='${w}' height='${h - hy}' fill='url(#lake)'/>` +
    `<g filter='url(#bl2)'>${streaks}</g>` +
    // soft reflected ridge
    `<g transform='translate(0 ${hy * 2}) scale(1 -1)' opacity='.22'><path d='${ridge(43, w, 458, 55, 7, hy + 2, 0.55)}' fill='#241a4f'/></g>` +
    // near bank, forest and shoreline
    `<path d='${ridge(54, w, 640, 26, 6, h + 4, 0.6)}' fill='url(#m4)'/>` +
    `<path d='${pines(3, 9, 0, w * 0.27, 668, 190, 0.5)}' fill='#150f35'/><path d='${pines(9, 8, w * 0.76, w, 672, 168, 0.5)}' fill='#150f35'/><path d='${pines(4, 5, w * 0.27, w * 0.34, 676, 96, 0.4)}' fill='#150f35'/>` +
    `<path d='${ridge(77, w, 672, 14, 5, h + 4, 0.6)}' fill='#0d0a26'/>` +
    `<rect width='${w}' height='${h}' filter='url(#gr)'/>`;
  return doc(w, h, defs, body);
}

/* ----------------------------------------------------------------- Night Market poster (800 x 1100) */
const swatchColors = ['#fbbf24', '#f472b6', '#22d3ee', '#fb923c', '#a78bfa'];
export function nightMarketArt(w = 800, h = 1100): string {
  const R = rng(1331);
  const defs =
    lg('sk', [[0, '#12062a'], [0.34, '#3b0f5e'], [0.62, '#b3306a'], [0.8, '#ff6b5e'], [1, '#ffb347']], 0, 0, 0, 1) +
    rg('mo', [[0, '#fff7d6'], [0.7, '#ffe08a'], [1, '#ffc457']], 0.38, 0.34, 0.75) + rg('moh', [[0, '#ffd37a', 0.55], [1, '#ffd37a', 0]], 0.5, 0.5, 0.5) +
    rg('bulb', [[0, '#fff', 1], [0.3, '#fff', 0.55], [1, '#fff', 0]], 0.5, 0.5, 0.5) +
    lg('gnd', [[0, '#1d0a30'], [1, '#0b0414']], 0, 0, 0, 1) + lg('glow', [[0, '#ffb347', 0.55], [1, '#ffb347', 0]], 0, 0, 0, 1) +
    blur('b3', 3) + blur('b8', 9) + grain('gr', 0.06);
  // string lights: three sagging cables
  const cables: Array<[number, number, number, number]> = [[-20, 70, 820, 40, ] as unknown as [number, number, number, number], [-20, 150, 820, 120], [-20, 230, 820, 205]];
  let strings = '', bulbs = '';
  cables.forEach(([x0, y0, x1, y1], ci) => {
    const sag = 62 + ci * 8; const cx = 400, cy = (y0 + y1) / 2 + sag;
    strings += `<path d='M${x0} ${y0}Q${cx} ${cy + sag} ${x1} ${y1}' fill='none' stroke='#0b0414' stroke-width='2.2'/>`;
    for (let i = 1; i < 22; i++) { const t = i / 22; const x = (1 - t) * (1 - t) * x0 + 2 * (1 - t) * t * cx + t * t * x1, y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * (cy + sag) + t * t * y1; const c = swatchColors[(i + ci) % swatchColors.length];
      bulbs += `<circle cx='${r2(x)}' cy='${r2(y + 9)}' r='16' fill='${c}' opacity='.5' filter='url(#b3)'/><path d='M${r2(x - 2)} ${r2(y)}h4l2.2 7a4 4 0 1 1-8.4 0z' fill='${c}'/><circle cx='${r2(x - 0.8)}' cy='${r2(y + 8.5)}' r='1.3' fill='#fff' opacity='.9'/>`; }
  });
  // stalls: awnings with scalloped edges, posts, warm light, goods
  const stall = (x: number, y: number, sw: number, c1: string, c2: string, k: number) => {
    const n = 7, step = sw / n; let aw = '', scal = '';
    const sp = 1.1, mid = x + sw / 2; const bx = (xx: number) => mid + (xx - mid) * sp;
    for (let i = 0; i < n; i++) aw += `<path d='M${r2(x + i * step + step * 0.12)} ${y}H${r2(x + (i + 1) * step - step * 0.12)}L${r2(bx(x + (i + 1) * step))} ${y + 44}H${r2(bx(x + i * step))}Z' fill='${i % 2 ? c2 : c1}'/>`;
    for (let i = 0; i < n; i++) scal += `<path d='M${r2(bx(x + i * step))} ${y + 44}a${r2((step * sp) / 2)} 12 0 0 0 ${r2(step * sp)} 0z' fill='${i % 2 ? c2 : c1}'/>`;
    aw += `<path d='M${r2(x + step * 0.12)} ${y}H${r2(x + sw - step * 0.12)}' stroke='#fff' stroke-opacity='.35' stroke-width='3'/>`;
    let goods = ''; for (let i = 0; i < 6; i++) goods += `<circle cx='${r2(x + 16 + i * ((sw - 32) / 5))}' cy='${y + 86 + (i % 2) * 2}' r='${r2(7 + R() * 4)}' fill='${swatchColors[(i + k) % 5]}' opacity='.92'/>`;
    return `<g><rect x='${x + 6}' y='${y + 40}' width='${sw - 12}' height='${96}' fill='#ffb347' opacity='.32' filter='url(#b8)'/><rect x='${x + 8}' y='${y + 44}' width='${sw - 16}' height='${88}' fill='#2a0f33'/><rect x='${x + 8}' y='${y + 44}' width='${sw - 16}' height='${88}' fill='url(#glow)' opacity='.8'/><path d='M${x + 8} ${y + 112}h${sw - 16}v20h${-(sw - 16)}z' fill='#120618'/>${goods}<rect x='${x + 2}' y='${y + 44}' width='5' height='${92}' fill='#0b0414'/><rect x='${x + sw - 7}' y='${y + 44}' width='5' height='${92}' fill='#0b0414'/>${aw}${scal}</g>`;
  };
  // crowd: heads + shoulders in silhouette
  let crowd = ''; for (let i = 0; i < 26; i++) { const x = 20 + i * 30 + (R() - 0.5) * 10, hh = 52 + R() * 26, y = 884; crowd += `<g fill='#08030f'><circle cx='${r2(x)}' cy='${r2(y - hh)}' r='${r2(9 + R() * 3)}'/><path d='M${r2(x - 18)} ${y + 20}Q${r2(x - 19)} ${r2(y - hh + 18)} ${r2(x)} ${r2(y - hh + 17)}Q${r2(x + 19)} ${r2(y - hh + 18)} ${r2(x + 18)} ${y + 20}Z'/></g>`; }
  // lanterns hanging from the strings
  let lanterns = ''; [[120, 190, '#ff5d73'], [310, 232, '#fbbf24'], [520, 226, '#ff5d73'], [700, 188, '#fb923c']].forEach(([x, y, c], i) => { lanterns += `<g transform='translate(${x} ${y})'><path d='M0 -${28 + i * 3}V0' stroke='#0b0414' stroke-width='2'/><ellipse cy='38' rx='34' ry='34' fill='${c}' opacity='.35' filter='url(#b8)'/><path d='M-14 0h28q12 4 12 22t-12 22h-28q-12-4-12-22t12-22z' fill='${c}'/><path d='M-14 0q-8 22 0 44M0 0q-6 22 0 44M14 0q8 22 0 44' fill='none' stroke='#0b0414' stroke-opacity='.35' stroke-width='1.6'/><rect x='-10' y='-4' width='20' height='6' rx='2' fill='#0b0414'/><rect x='-10' y='42' width='20' height='6' rx='2' fill='#0b0414'/></g>`; });
  const body =
    `<rect width='${w}' height='${h}' fill='url(#sk)'/>` + starField(2, 70, w, h, 0.04, 0.46) +
    `<circle cx='400' cy='470' r='330' fill='url(#moh)'/><circle cx='400' cy='470' r='190' fill='url(#mo)'/>` +
    `<g fill='#e0b45a' opacity='.35'><circle cx='345' cy='420' r='26'/><circle cx='452' cy='500' r='34'/><circle cx='420' cy='398' r='12'/><circle cx='352' cy='520' r='16'/><circle cx='470' cy='430' r='10'/></g>` +
    // distant skyline of roofs
    `<path d='M-10 760V700l40-28 40 28v20l50-30 50 30v16l44-26 44 26v-6l60-40 60 40v14l50-34 50 34v-8l56-38 56 38v30z' fill='#3a0f4f' opacity='.85'/>` +
    strings + bulbs + lanterns +
    stall(40, 690, 200, '#ff5d73', '#fff1e6', 0) + stall(292, 700, 216, '#22d3ee', '#fff1e6', 2) + stall(560, 690, 200, '#fbbf24', '#7c2d12', 4) +
    `<rect y='832' width='${w}' height='${h - 832}' fill='url(#gnd)'/>` +
    `<g opacity='.35' filter='url(#b3)'>${[90, 190, 400, 600, 680].map((x, i) => `<rect x='${x - 7}' y='838' width='14' height='${60 + i * 8}' fill='${swatchColors[i]}'/>`).join('')}</g>` + crowd +
    `<rect y='832' width='${w}' height='${h - 832}' fill='url(#gnd)' opacity='.15'/>` +
    // type
    `<rect x='60' y='930' width='680' height='7' fill='#ffd37a'/>` +
    `<text x='60' y='1034' ${F} font-size='100' font-weight='900' textLength='680' lengthAdjust='spacingAndGlyphs' fill='#fff7e6'>NIGHT <tspan fill='#ffd37a'>MARKET</tspan></text>` +
    `<text x='60' y='1068' ${F} font-size='23' font-weight='600' letter-spacing='7' fill='#ffd9c2'>FRIDAY 8PM  /  FREE ENTRY</text>` +
    `<rect width='${w}' height='${h}' filter='url(#gr)'/>`;
  return doc(w, h, defs, body);
}
