// src/lib/art/product.ts: product and campaign pieces: the spice tin packaging scene and the launch-day social post.
import { F, blur, curve, doc, grain, lg, ngon, r2, rg, rng, shadow, squircle, type Pt } from './kit';

/* ------------------------------------------------------------------ a tin on a table (cylinder with real elliptical perspective) */
interface Tin { x: number; top: number; rx: number; ry: number; h: number; body: [string, string]; label: [string, string]; lid: string; name: string; sub: string; accent: string; icon: 'chili' | 'leaf' | 'seed' }
function chili(cx: number, cy: number, s: number, fill: string, stem: string): string {
  return `<g transform='translate(${cx} ${cy}) scale(${s})'><path d='M-18 -52C4 -66 30 -44 30 -8C30 34 8 66 -22 78C-8 56 -12 24 -22 -2C-30 -22 -32 -42 -18 -52Z' fill='${fill}'/><path d='M-14 -46C0 -54 18 -40 22 -18' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='4' stroke-linecap='round'/><path d='M-18 -52C-26 -62 -22 -74 -10 -78C-14 -68 -8 -62 4 -62C0 -56 -8 -50 -18 -52Z' fill='${stem}'/><path d='M-10 -78Q-4 -90 8 -92' fill='none' stroke='${stem}' stroke-width='5' stroke-linecap='round'/></g>`;
}
function tin(t: Tin, id: string): { defs: string; body: string } {
  const { x, top, rx, ry, h } = t; const bot = top + h; const L = x - rx, Rr = x + rx; const lblTop = top + h * 0.2, lblBot = top + h * 0.82;
  const defs =
    lg(`${id}b`, [[0, '#000', 0.55], [0.12, '#000', 0.2], [0.3, '#fff', 0.22], [0.42, '#fff', 0.06], [0.7, '#000', 0.12], [1, '#000', 0.6]], 0, 0, 1, 0) +
    lg(`${id}bc`, [[0, t.body[0]], [1, t.body[1]]], 0, 0, 1, 0) + lg(`${id}lc`, [[0, t.label[0]], [1, t.label[1]]], 0, 0, 0, 1) +
    lg(`${id}lid`, [[0, '#fff', 0.55], [0.5, '#fff', 0.08], [1, '#000', 0.35]], 0, 0, 1, 1) + blur(`${id}bl`, 3);
  const band = (y0: number, y1: number) => `M${L} ${y0}A${rx} ${ry} 0 0 0 ${Rr} ${y0}V${y1}A${rx} ${ry} 0 0 1 ${L} ${y1}Z`; // a horizontal slice of the cylinder, curved top and bottom
  const body =
    `<ellipse cx='${x + 14}' cy='${bot + ry * 0.6}' rx='${rx * 1.18}' ry='${ry * 0.95}' fill='#000' opacity='.5' filter='url(#${id}bl)'/>` +
    `<path d='${band(top, bot)}' fill='url(#${id}bc)'/>` +
    `<path d='${band(lblTop, lblBot)}' fill='url(#${id}lc)'/>` +
    // label detail clipped to the label
    `<clipPath id='${id}lcp'><path d='${band(lblTop, lblBot)}'/></clipPath><g clip-path='url(#${id}lcp)'>` +
    `<path d='M${L} ${lblTop + 22}A${rx} ${ry} 0 0 0 ${Rr} ${lblTop + 22}' fill='none' stroke='${t.accent}' stroke-width='3'/><path d='M${L} ${lblBot - 22}A${rx} ${ry} 0 0 0 ${Rr} ${lblBot - 22}' fill='none' stroke='${t.accent}' stroke-width='3'/>` +
    `<circle cx='${x}' cy='${top + h * 0.47}' r='${rx * 0.52}' fill='#fff7ea'/><circle cx='${x}' cy='${top + h * 0.47}' r='${rx * 0.52}' fill='none' stroke='${t.accent}' stroke-width='3'/>` +
    (t.icon === 'chili' ? chili(x, top + h * 0.47, rx * 0.0085, '#d62828', '#2f7d32') : t.icon === 'leaf' ? `<g transform='translate(${x} ${top + h * 0.47}) scale(${rx * 0.011})'><path d='M0 -40C30 -30 36 6 0 42C-36 6 -30 -30 0 -40Z' fill='#ca8a04'/><path d='M0 -34V38' stroke='#fff7ea' stroke-width='3'/></g>` : `<g transform='translate(${x} ${top + h * 0.47})' fill='#9a3412'>${[0, 1, 2, 3, 4, 5].map((i) => `<ellipse cx='${r2(Math.cos(i * 1.05) * rx * 0.24)}' cy='${r2(Math.sin(i * 1.05) * rx * 0.24)}' rx='${r2(rx * 0.1)}' ry='${r2(rx * 0.05)}' transform='rotate(${i * 60} ${r2(Math.cos(i * 1.05) * rx * 0.24)} ${r2(Math.sin(i * 1.05) * rx * 0.24)})'/>`).join('')}</g>`) +
    `<text x='${x}' y='${top + h * 0.7}' text-anchor='middle' ${F} font-size='${r2(rx * 0.26)}' font-weight='900' letter-spacing='3' fill='#2a1408'>${t.name}</text>` +
    `<text x='${x}' y='${top + h * 0.7 + rx * 0.14}' text-anchor='middle' ${F} font-size='${r2(rx * 0.085)}' font-weight='600' letter-spacing='4' fill='#2a1408' opacity='.7'>${t.sub}</text></g>` +
    `<path d='${band(top, bot)}' fill='url(#${id}b)'/>` +
    // lid: a short band, the flat top with a rim, and a shine
    `<path d='M${L - 5} ${top - 24}A${rx + 5} ${ry + 2} 0 0 0 ${Rr + 5} ${top - 24}V${top + 4}A${rx + 5} ${ry + 2} 0 0 1 ${L - 5} ${top + 4}Z' fill='${t.lid}'/>` +
    `<path d='M${L - 5} ${top - 24}A${rx + 5} ${ry + 2} 0 0 0 ${Rr + 5} ${top - 24}V${top + 4}A${rx + 5} ${ry + 2} 0 0 1 ${L - 5} ${top + 4}Z' fill='url(#${id}b)'/>` +
    `<ellipse cx='${x}' cy='${top - 24}' rx='${rx + 5}' ry='${ry + 2}' fill='${t.lid}'/><ellipse cx='${x}' cy='${top - 24}' rx='${rx + 5}' ry='${ry + 2}' fill='url(#${id}lid)'/>` +
    `<ellipse cx='${x}' cy='${top - 24}' rx='${rx - 12}' ry='${ry - 6}' fill='none' stroke='#000' stroke-opacity='.22' stroke-width='3'/><ellipse cx='${x}' cy='${top - 25}' rx='${rx - 12}' ry='${ry - 6}' fill='none' stroke='#fff' stroke-opacity='.3' stroke-width='1.4'/>` +
    `<ellipse cx='${x}' cy='${top - 24}' rx='${rx * 0.22}' ry='${ry * 0.3}' fill='#000' opacity='.18'/>` +
    `<path d='M${x - rx * 0.62} ${top + h * 0.13}V${bot - h * 0.1}' stroke='#fff' stroke-opacity='.45' stroke-width='${r2(rx * 0.05)}' stroke-linecap='round' filter='url(#${id}bl)'/>`;
  return { defs, body };
}

export function spiceTinArt(w = 1000, h = 700): string {
  const R = rng(42);
  const tins: Tin[] = [
    { x: 250, top: 214, rx: 88, ry: 22, h: 262, body: ['#8a2d0c', '#a8410f'], label: ['#f6a35c', '#ee7d2c'], lid: '#6b1d08', name: 'PAPRIKA', sub: 'SMOKED  ·  SWEET', accent: '#8a2d0c', icon: 'seed' },
    { x: 740, top: 232, rx: 84, ry: 21, h: 246, body: ['#7c5a06', '#a67c0c'], label: ['#fde68a', '#f6c744'], lid: '#6b4d05', name: 'TURMERIC', sub: 'GROUND  ·  GOLDEN', accent: '#7c5a06', icon: 'leaf' },
    { x: 500, top: 160, rx: 124, ry: 31, h: 338, body: ['#8b1a0e', '#b3260f'], label: ['#fb923c', '#f26b1d'], lid: '#5e0f06', name: 'CHILI', sub: 'HAND GROUND', accent: '#8b1a0e', icon: 'chili' },
  ];
  const parts = tins.map((t, i) => tin(t, `t${i}`));
  // spice scattered on the table in front: a soft mound plus dust and whole pods
  let dust = ''; for (let i = 0; i < 130; i++) { const a = R() * 6.283, d = Math.pow(R(), 0.8) * 120; dust += `<circle cx='${r2(500 + Math.cos(a) * d * 1.9)}' cy='${r2(612 + Math.sin(a) * d * 0.28)}' r='${r2(0.8 + R() * 2.2)}' fill='${R() > 0.4 ? '#c1121f' : '#e85d04'}' opacity='${r2(0.5 + R() * 0.5)}'/>`; }
  const defs = parts.map((p) => p.defs).join('') + lg('tbl', [[0, '#3b2210'], [0.3, '#2b180a'], [1, '#150b04']], 0, 0, 0, 1) + lg('wall', [[0, '#1f1008'], [1, '#2a1408']], 0, 0, 0, 1) + rg('spot', [[0, '#ffb26b', 0.55], [1, '#ffb26b', 0]], 0.5, 0.45, 0.5) +
    blur('mb', 6) + `<pattern id='wood' width='1000' height='34' patternUnits='userSpaceOnUse'><rect width='1000' height='34' fill='none'/><path d='M0 8Q250 4 500 9T1000 7M0 22Q250 26 500 21T1000 24' fill='none' stroke='#000' stroke-opacity='.18' stroke-width='1.4'/></pattern>` + grain('tg', 0.07);
  const mound = `<ellipse cx='500' cy='606' rx='190' ry='30' fill='#000' opacity='.35' filter='url(#mb)'/><path d='M330 608C380 540 440 520 500 518C560 520 620 540 670 608C620 624 380 624 330 608Z' fill='#b0150f'/><path d='M360 590C400 548 450 534 500 532C560 536 600 556 630 590C570 602 430 602 360 590Z' fill='#d62a12'/><path d='M420 560C450 544 480 540 510 542' fill='none' stroke='#ff9a70' stroke-opacity='.6' stroke-width='5' stroke-linecap='round'/>`;
  const body =
    `<rect width='${w}' height='${h}' fill='url(#wall)'/><rect width='${w}' height='${h}' fill='url(#spot)'/>` +
    `<rect y='470' width='${w}' height='${h - 470}' fill='url(#tbl)'/><rect y='470' width='${w}' height='${h - 470}' fill='url(#wood)' transform='translate(0 0)'/><path d='M0 470H${w}' stroke='#ffb26b' stroke-opacity='.22'/>` +
    parts[0].body + parts[1].body + parts[2].body + mound + dust +
    chili(150, 598, 0.55, '#c1121f', '#2f7d32').replace('<g ', "<g transform-origin='0 0' ") + chili(842, 606, 0.5, '#e85d04', '#2f7d32') +
    `<rect width='${w}' height='${h}' filter='url(#tg)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ Launch Day social post: a rocket (900 x 1125) */
const spark = (x: number, y: number, s: number, c = '#fff', o = 1) => `<path d='M${x} ${y - s}Q${x + s * 0.12} ${y - s * 0.12} ${x + s} ${y}Q${x + s * 0.12} ${y + s * 0.12} ${x} ${y + s}Q${x - s * 0.12} ${y + s * 0.12} ${x - s} ${y}Q${x - s * 0.12} ${y - s * 0.12} ${x} ${y - s}Z' fill='${c}' opacity='${o}'/>`;
export function launchPostArt(w = 900, h = 1125): string {
  const R = rng(7);
  const defs =
    lg('lbg', [[0, '#3b1c8f'], [0.5, '#8b2fc9'], [1, '#f472b6']], 0, 0, 0.5, 1) + rg('lglow', [[0, '#fff', 0.35], [1, '#fff', 0]], 0.5, 0.5, 0.5) +
    lg('rb', [[0, '#cbd2e6'], [0.22, '#ffffff'], [0.55, '#eef0fa'], [1, '#aeb6d3']], 0, 0, 1, 0) + lg('rn', [[0, '#ff5d73'], [1, '#c81e4d']], 0, 0, 1, 0) + lg('rf', [[0, '#e11d48'], [0.5, '#ff5d73'], [1, '#be123c']], 0, 0, 1, 0) +
    rg('flame', [[0, '#fff'], [0.25, '#fff7ae'], [0.6, '#ffb347'], [1, '#ff5d73', 0]], 0.5, 0.2, 0.7) + lg('flameo', [[0, '#ffb347', 0.95], [1, '#ff5d73', 0]], 0, 0, 0, 1) + rg('win', [[0, '#a5f3fc'], [0.6, '#22a6c9'], [1, '#0b4a6f']], 0.35, 0.3, 0.75) +
    blur('sb', 14) + blur('sb2', 5) + shadow('rsh', 18, 22, 14, 0.35, '#2a0a4a') + grain('lg', 0.05) + lg('card', [[0, '#fff'], [1, '#fdf2f8']], 0, 0, 0, 1) + shadow('csh', 0, 18, 20, 0.28, '#3b0764');
  // smoke: clusters of soft circles low on the page
  const puff = (x: number, y: number, r: number) => `<g fill='#fff'><circle cx='${x}' cy='${y}' r='${r}'/><circle cx='${x - r * 0.9}' cy='${y + r * 0.2}' r='${r * 0.72}'/><circle cx='${x + r * 0.95}' cy='${y + r * 0.15}' r='${r * 0.78}'/><circle cx='${x + r * 0.2}' cy='${y - r * 0.5}' r='${r * 0.7}'/></g>`;
  const stars = Array.from({ length: 34 }, () => spark(24 + R() * (w - 48), 24 + R() * 540, 4 + R() * 9, '#fff', 0.35 + R() * 0.5)).join('');
  // rocket drawn upright around (0,0), then tilted
  const rocket = `<g transform='translate(470 330) rotate(18)'>
    <g filter='url(#sb2)' opacity='.95'><path d='M-34 180C-22 250 -8 300 0 360C8 300 22 250 34 180Z' fill='url(#flameo)'/></g>
    <path d='M-22 176C-14 230 -6 262 0 300C6 262 14 230 22 176Z' fill='url(#flame)'/>
    <path d='M-70 70C-118 100 -128 160 -122 214C-100 196 -84 186 -62 176Z' fill='url(#rf)'/><path d='M70 70C118 100 128 160 122 214C100 196 84 186 62 176Z' fill='url(#rf)'/><path d='M-8 150C-8 190 -6 214 0 232C6 214 8 190 8 150Z' fill='#9f1239'/>
    <g filter='url(#rsh)'><path d='M0 -230C58 -170 86 -78 78 40C76 120 60 178 40 196H-40C-60 178 -76 120 -78 40C-86 -78 -58 -170 0 -230Z' fill='url(#rb)'/></g>
    <path d='M0 -230C26 -202 46 -170 58 -134C26 -146 -26 -146 -58 -134C-46 -170 -26 -202 0 -230Z' fill='url(#rn)'/>
    <path d='M-60 -126C-26 -112 26 -112 60 -126' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='3'/>
    <path d='M-72 98H72M-70 118H70' stroke='#ff5d73' stroke-width='8'/><path d='M-40 196H40V212C40 222 28 230 0 230C-28 230 -40 222 -40 212Z' fill='#6b7280'/><path d='M-40 196H40' stroke='#fff' stroke-opacity='.4' stroke-width='3'/>
    <circle cx='0' cy='-26' r='42' fill='#d4d9ec'/><circle cx='0' cy='-26' r='34' fill='url(#win)'/><path d='M-20 -42Q-4 -54 16 -48' fill='none' stroke='#fff' stroke-opacity='.75' stroke-width='5' stroke-linecap='round'/><circle cx='0' cy='-26' r='34' fill='none' stroke='#9aa3c5' stroke-width='3'/>
    <path d='M-52 -100C-44 -30 -42 60 -48 150' stroke='#fff' stroke-opacity='.6' stroke-width='9' fill='none' stroke-linecap='round' filter='url(#sb2)'/></g>`;
  const body =
    `<rect width='${w}' height='${h}' fill='url(#lbg)'/>` + stars +
    `<circle cx='720' cy='260' r='230' fill='url(#lglow)'/><circle cx='150' cy='900' r='280' fill='#fff' opacity='.1'/>` +
    // speed lines
    `<g stroke='#fff' stroke-linecap='round' opacity='.35'>${Array.from({ length: 12 }, (_, i) => { const x = 220 + R() * 520, y = 120 + R() * 200; return `<path d='M${r2(x)} ${r2(y)}l${r2(-22 - i)} ${r2(70 + R() * 70)}' stroke-width='${r2(2 + R() * 3)}'/>`; }).join('')}</g>` +
    `<g opacity='.95' filter='url(#sb2)'>${puff(470, 600, 76)}${puff(360, 624, 58)}${puff(590, 622, 62)}${puff(250, 650, 44)}${puff(700, 650, 46)}</g><g opacity='.7'>${puff(430, 640, 46)}${puff(520, 646, 38)}</g>` +
    rocket +
    `<g filter='url(#csh)'><path d='${squircle(80, 700, 740, 330, 40)}' fill='url(#card)'/></g>` +
    `<text x='132' y='782' ${F} font-size='27' font-weight='700' letter-spacing='7' fill='#a21caf'>NEW TODAY</text>` +
    `<text x='132' y='872' ${F} font-size='76' font-weight='900' letter-spacing='-2' fill='#1a0b2e'>Big news</text><text x='132' y='950' ${F} font-size='76' font-weight='900' letter-spacing='-2' fill='#1a0b2e'>is here.</text>` +
    `<g><rect x='560' y='900' width='210' height='62' rx='31' fill='#1a0b2e'/><text x='665' y='940' text-anchor='middle' ${F} font-size='24' font-weight='700' fill='#fff'>Learn more</text></g>` +
    `<rect width='${w}' height='${h}' filter='url(#lg)'/>`;
  return doc(w, h, defs, body);
}
