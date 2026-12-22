// src/lib/art/print.ts: print and cover pieces: Grand Opening flyer, Sound Waves album cover, The Lake Road book cover, Flash Sale story, festival ticket.
import { F, arc, blur, curve, doc, grain, lg, ngon, r2, rg, rng, shadow, squircle, type Pt } from './kit';
import { pines, ridge, starField } from './scenes';

const NAVY_TXT = `font-family='Inter,Helvetica Neue,Helvetica,Arial,sans-serif'`;

/* ------------------------------------------------------------------ Grand Opening flyer (800 x 1100) */
function balloon(id: string, cx: number, cy: number, rx: number, ry: number, c: string, hi: string, str: Pt): { defs: string; body: string } {
  const defs = rg(`${id}g`, [[0, hi], [0.45, c], [1, '#000', 0.35]], 0.36, 0.3, 0.85) + `<radialGradient id='${id}k' cx='.5' cy='.2' r='.9'><stop offset='0' stop-color='${c}'/><stop offset='1' stop-color='#000' stop-opacity='.45'/></radialGradient>`;
  const kx = cx, ky = cy + ry;
  const body =
    `<path d='M${kx} ${ky + 2}C${r2(kx + 10)} ${r2(ky + str[1] * 0.25)} ${r2(kx - 14 + (str[0] - kx) * 0.3)} ${r2(ky + str[1] * 0.55)} ${str[0]} ${r2(ky + str[1])}' fill='none' stroke='#111827' stroke-opacity='.55' stroke-width='1.8'/>` +
    `<path d='M${cx} ${cy - ry}C${r2(cx + rx * 1.28)} ${cy - ry} ${r2(cx + rx * 1.22)} ${r2(cy + ry * 0.72)} ${kx} ${ky}C${r2(cx - rx * 1.22)} ${r2(cy + ry * 0.72)} ${r2(cx - rx * 1.28)} ${cy - ry} ${cx} ${cy - ry}Z' fill='url(#${id}g)'/>` +
    `<path d='M${kx} ${ky - 1}L${kx - 8} ${ky + 11}Q${kx} ${ky + 8} ${kx + 8} ${ky + 11}Z' fill='url(#${id}k)'/>` +
    `<ellipse cx='${r2(cx - rx * 0.42)}' cy='${r2(cy - ry * 0.4)}' rx='${r2(rx * 0.17)}' ry='${r2(ry * 0.3)}' transform='rotate(24 ${r2(cx - rx * 0.42)} ${r2(cy - ry * 0.4)})' fill='#fff' opacity='.6'/>`;
  return { defs, body };
}
export function flyerArt(w = 800, h = 1100): string {
  const R = rng(5);
  const bl = [balloon('b1', 716, 112, 54, 68, '#e11d48', '#ff8a9d', [736, 270]), balloon('b2', 762, 204, 46, 60, '#111827', '#5b6477', [736, 190]), balloon('b3', 668, 226, 44, 58, '#fff7ed', '#ffffff', [736, 130])];
  const defs =
    lg('bg', [[0, '#141c2e'], [1, '#0a0f1d']], 0, 0, 0, 1) + lg('ye', [[0, '#fff08a'], [0.5, '#facc15'], [1, '#e8b007']], 0, 0, 1, 1) + lg('yb', [[0, '#facc15'], [1, '#d99e04']], 0, 0, 1, 1) +
    rg('bd', [[0, '#fff3a6'], [0.7, '#facc15'], [1, '#d99e04']], 0.38, 0.32, 0.8) + shadow('sh', 0, 14, 16, 0.5) + shadow('ss', 0, 10, 10, 0.4) + bl.map((b) => b.defs).join('') + grain('gn', 0.06) +
    `<pattern id='dots' width='18' height='18' patternUnits='userSpaceOnUse'><circle cx='9' cy='9' r='1.4' fill='#fff' opacity='.07'/></pattern>`;
  // confetti, kept away from the text and the badge
  const bad = (x: number, y: number) => (x < 450 && y > 640 && y < 790) || (x < 760 && y > 950) || (Math.hypot(x - 600, y - 770) < 200) || (y < 560 && y > 420 && x < 450 && false);
  let conf = ''; const cols = ['#facc15', '#fff', '#fb7185', '#22d3ee', '#a78bfa'];
  for (let i = 0; i < 80; i++) { const x = 20 + R() * 760, y = 440 + R() * 640; if (bad(x, y)) continue; const c = cols[Math.floor(R() * cols.length)], a = Math.round(R() * 180), s = 6 + R() * 9; conf += R() > 0.35 ? `<rect x='${r2(x)}' y='${r2(y)}' width='${r2(s)}' height='${r2(s * 0.42)}' rx='1.4' fill='${c}' transform='rotate(${a} ${r2(x)} ${r2(y)})' opacity='${r2(0.7 + R() * 0.3)}'/>` : `<path d='M${r2(x)} ${r2(y)}q${r2(s * 0.5)} ${r2(-s * 0.6)} ${r2(s)} 0t${r2(s)} 0' fill='none' stroke='${c}' stroke-width='2.4' stroke-linecap='round' transform='rotate(${a} ${r2(x)} ${r2(y)})'/>`; }
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/><rect width='${w}' height='${h}' fill='url(#dots)'/>` +
    `<g filter='url(#sh)'><path d='M0 0H${w}V372L0 540Z' fill='url(#ye)'/></g><path d='M0 540L${w} 372' stroke='#111827' stroke-opacity='.5' stroke-width='3' transform='translate(0 12)'/>` +
    `<path d='M0 0H${w}V372L0 540Z' fill='none'/>` +
    bl.map((b) => b.body).join('') +
    `<text x='60' y='176' ${NAVY_TXT} font-size='128' font-weight='900' letter-spacing='-3' fill='#111827'>GRAND</text><text x='60' y='296' ${NAVY_TXT} font-size='128' font-weight='900' letter-spacing='-3' textLength='520' lengthAdjust='spacingAndGlyphs' fill='#111827'>OPENING</text>` +
    `<rect x='60' y='330' width='64' height='8' rx='4' fill='#111827'/><text x='60' y='406' ${NAVY_TXT} font-size='36' font-weight='800' letter-spacing='5' fill='#111827'>SATURDAY, 10 AM</text>` +
    conf +
    `<text x='60' y='700' ${NAVY_TXT} font-size='50' font-weight='800' fill='#fff'>First day</text><text x='60' y='762' ${NAVY_TXT} font-size='50' font-weight='800' fill='#fff'>special offers</text>` +
    // burst badge
    `<g filter='url(#ss)'><path d='${ngon(600, 800, 158, 22, -Math.PI / 2, 0.9)}' fill='url(#bd)' stroke='#d99e04' stroke-width='2' stroke-linejoin='round'/></g><circle cx='600' cy='800' r='126' fill='none' stroke='#111827' stroke-width='3' stroke-dasharray='2 9' stroke-linecap='round'/>` +
    `<text x='600' y='806' text-anchor='middle' ${NAVY_TXT} font-size='104' font-weight='900' letter-spacing='-3' fill='#111827'>20%</text><text x='600' y='862' text-anchor='middle' ${NAVY_TXT} font-size='42' font-weight='800' letter-spacing='6' fill='#111827'>OFF</text>` +
    `<rect x='60' y='960' width='680' height='4' rx='2' fill='#facc15'/><text x='60' y='1024' ${NAVY_TXT} font-size='28' fill='#cfd6e4'>Visit us on Main Street, Kampala</text>` +
    `<rect width='${w}' height='${h}' filter='url(#gn)'/>`;
  return doc(w, h, defs, body, { ink: '#d1d5db' });
}

/* ------------------------------------------------------------------ Sound Waves album cover (900 x 900) */
export function albumArt(w = 900, h = 900): string {
  const R = rng(21); const cy = 392;
  const env = (t: number) => Math.pow(Math.sin(Math.PI * t), 0.9);
  const wave = (phase: number, amp: number, n = 40): { top: Pt[]; bot: Pt[] } => {
    const top: Pt[] = [], bot: Pt[] = [];
    for (let i = 0; i <= n; i++) { const t = i / n, x = 70 + t * 760; const a = amp * env(t) * (0.45 + 0.55 * Math.abs(Math.sin(t * 17 + phase) * Math.cos(t * 5.3 + phase * 0.7))) * (0.85 + R() * 0.3); top.push([x, cy - a]); bot.push([x, cy + a]); }
    return { top, bot };
  };
  const mk = (p: { top: Pt[]; bot: Pt[] }) => curve(p.top, false, 0.5) + 'L' + curve([...p.bot].reverse(), false, 0.5).slice(1) + 'Z';
  const w1 = wave(0.4, 230), w2 = wave(1.9, 170), w3 = wave(3.3, 110);
  let rings = ''; for (let i = 0; i < 9; i++) rings += `<circle cx='450' cy='${cy}' r='${r2(110 + i * 48)}' fill='none' stroke='#22d3ee' stroke-opacity='${r2(0.2 - i * 0.02)}' stroke-width='${i % 3 === 0 ? 2.2 : 1.2}'/>`;
  let ticks = ''; for (let i = 0; i < 72; i++) { const a = (i / 72) * Math.PI * 2, r0 = 418, r1 = i % 6 === 0 ? 436 : 428; ticks += `<path d='M${r2(450 + Math.cos(a) * r0)} ${r2(cy + Math.sin(a) * r0)}L${r2(450 + Math.cos(a) * r1)} ${r2(cy + Math.sin(a) * r1)}' stroke='#a5f3fc' stroke-opacity='.35' stroke-width='${i % 6 === 0 ? 2.4 : 1.4}'/>`; }
  const defs =
    lg('bg', [[0, '#0b1224'], [0.6, '#0a3a52'], [1, '#0e7490']], 0, 0, 0.5, 1) + rg('gl', [[0, '#22d3ee', 0.45], [1, '#22d3ee', 0]], 0.5, 0.5, 0.5) + lg('w1', [[0, '#a5f3fc'], [0.5, '#22d3ee'], [1, '#0891b2']], 0, 0, 1, 0) +
    lg('w2', [[0, '#67e8f9', 0.55], [1, '#0e7490', 0.55]], 0, 0, 1, 0) + lg('w3', [[0, '#fff', 0.9], [1, '#a5f3fc', 0.9]], 0, 0, 1, 0) + blur('glow', 10) + grain('gn', 0.06) + lg('ref', [[0, '#22d3ee', 0.2], [1, '#22d3ee', 0]], 0, 0, 0, 1);
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/><circle cx='450' cy='${cy}' r='470' fill='url(#gl)'/>${rings}${ticks}` +
    `<g filter='url(#glow)' opacity='.85'><path d='${mk(w1)}' fill='url(#w1)'/></g>` +
    `<path d='${mk(w2)}' fill='url(#w2)' style='mix-blend-mode:screen'/><path d='${mk(w1)}' fill='url(#w1)' opacity='.9'/><path d='${mk(w3)}' fill='url(#w3)'/>` +
    `<path d='${curve(w1.top, false, 0.5)}' fill='none' stroke='#fff' stroke-opacity='.8' stroke-width='2'/><path d='${curve(w1.bot, false, 0.5)}' fill='none' stroke='#fff' stroke-opacity='.35' stroke-width='1.6'/>` +
    `<path d='M70 ${cy}H830' stroke='#fff' stroke-opacity='.5' stroke-width='1.4'/><circle cx='450' cy='${cy}' r='8' fill='#fff'/><circle cx='450' cy='${cy}' r='20' fill='none' stroke='#fff' stroke-opacity='.5' stroke-width='2'/>` +
    `<text x='90' y='744' ${NAVY_TXT} font-size='108' font-weight='900' letter-spacing='-3' fill='#fff'>Sound</text><text x='90' y='842' ${NAVY_TXT} font-size='108' font-weight='900' letter-spacing='-3' fill='#22d3ee'>Waves</text>` +
    `<g transform='translate(732 806)' fill='none' stroke='#a5f3fc' stroke-width='3' stroke-linecap='round'><path d='M0 0V-34M14 8V-48M28 -6V-30M42 14V-58M56 0V-34'/></g>` +
    `<rect width='${w}' height='${h}' filter='url(#gn)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ The Lake Road book cover (800 x 1200) */
export function bookArt(w = 800, h = 1200): string {
  const hor = 652;
  const lamp = (t: number, side: number) => { const y = hor + (h - hor) * t * t, half = 14 + (340 - 14) * t * t; const x = 400 + side * (half + 14 + 16 * t); const s = 0.22 + t * 1.5; return `<g transform='translate(${r2(x)} ${r2(y)}) scale(${r2(s)})'><path d='M0 0V-70' stroke='#0b2a40' stroke-width='5'/><circle cx='0' cy='-76' r='24' fill='url(#lg)'/><circle cx='0' cy='-76' r='6' fill='#fff7d6'/></g>`; };
  let lamps = ''; for (const t of [0.12, 0.26, 0.45, 0.72]) lamps += lamp(t, -1) + lamp(t, 1);
  let dash = ''; for (const t of [0.05, 0.14, 0.26, 0.42, 0.62]) { const t2 = t + 0.04 + t * 0.12; const y1 = hor + (h - hor) * t * t, y2 = hor + (h - hor) * t2 * t2; const wa = 1 + 7 * t * t, wb = 1 + 7 * t2 * t2; dash += `<path d='M${r2(400 - wa)} ${r2(y1)}L${r2(400 + wa)} ${r2(y1)}L${r2(400 + wb)} ${r2(y2)}L${r2(400 - wb)} ${r2(y2)}Z' fill='#e0f2fe' opacity='.85'/>`; }
  const defs =
    lg('sky', [[0, '#061f33'], [0.45, '#0c4a6e'], [0.8, '#38bdf8'], [1, '#bae6fd']], 0, 0, 0, 1) + rg('moon', [[0, '#fffdf0'], [0.7, '#fef3c7'], [1, '#fde68a']], 0.4, 0.38, 0.7) + rg('mg', [[0, '#fef3c7', 0.55], [0.4, '#7dd3fc', 0.22], [1, '#7dd3fc', 0]], 0.5, 0.5, 0.5) +
    lg('lake', [[0, '#7dd3fc'], [0.12, '#1b78b0'], [0.5, '#0a3a5e'], [1, '#04203a']], 0, 0, 0, 1) + lg('m1', [[0, '#3b82a8'], [1, '#7ec3e6']], 0, 0, 0, 1) + lg('m2', [[0, '#164e73'], [1, '#2a78a6']], 0, 0, 0, 1) +
    lg('road', [[0, '#8fb8d4'], [0.2, '#365f7d'], [1, '#0b2236']], 0, 0, 0, 1) + rg('lg', [[0, '#fff7d6', 0.95], [0.3, '#fde68a', 0.45], [1, '#fde68a', 0]], 0.5, 0.5, 0.5) + blur('b6', 6) + blur('b2', 2) + grain('gn', 0.05) +
    lg('fade', [[0, '#021525', 0], [1, '#021525', 0.92]], 0, 0, 0, 1) + lg('mr', [[0, '#fff7d6', 0.7], [0.5, '#fde68a', 0.25], [1, '#fde68a', 0]], 0, 0, 0, 1) + shadow('ts', 0, 4, 8, 0.55, '#021525');
  const body =
    `<rect width='${w}' height='${h}' fill='url(#sky)'/>${starField(3, 70, w, h, 0, 0.3)}` +
    `<circle cx='400' cy='548' r='250' fill='url(#mg)'/><circle cx='400' cy='548' r='100' fill='url(#moon)'/>` +
    `<g fill='#d9c47a' opacity='.28'><circle cx='368' cy='520' r='19'/><circle cx='428' cy='566' r='14'/><circle cx='380' cy='586' r='10'/></g>` +
    `<path d='${ridge(8, w, 640, 70, 9, hor + 4, 0.55)}' fill='url(#m1)'/><path d='${ridge(14, w, 650, 44, 11, hor + 4, 0.5)}' fill='url(#m2)'/>` +
    `<rect y='${hor}' width='${w}' height='${h - hor}' fill='url(#lake)'/>` +
    // the moon on the water
    `<g filter='url(#b2)'><rect x='346' y='${hor}' width='108' height='${h - hor}' fill='url(#mr)'/></g>${[0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const y = hor + 14 + i * i * 7 + i * 16; return `<path d='M${r2(400 - 60 - i * 8)} ${y}H${r2(400 + 60 + i * 8)}' stroke='#fff7d6' stroke-opacity='${r2(0.5 - i * 0.05)}' stroke-width='${r2(1.4 + i * 0.5)}' stroke-linecap='round'/>`; }).join('')}` +
    // the road runs out to the horizon
    `<path d='M392 ${hor}L408 ${hor}L${400 + 340} ${h}H${400 - 340}Z' fill='url(#road)'/>` +
    `<path d='M392 ${hor}L${400 - 340} ${h}M408 ${hor}L${400 + 340} ${h}' stroke='#e0f2fe' stroke-opacity='.5' stroke-width='3'/>` +
    dash + lamps +
    // shores with pines in the corners, kept off the road
    `<path d='M-20 ${h}V985C60 962 120 972 175 1010L60 ${h}Z' fill='#031422'/><path d='M${w + 20} ${h}V985C740 962 680 972 625 1010L740 ${h}Z' fill='#031422'/>` +
    `<path d='${pines(31, 5, -14, 150, 1030, 300, 0.5)}' fill='#04202f'/><path d='${pines(37, 5, 650, 814, 1030, 310, 0.5)}' fill='#04202f'/>` +
    `<path d='${pines(41, 5, -30, 96, 1120, 250, 0.4)}' fill='#020f1a'/><path d='${pines(47, 5, 704, 830, 1120, 260, 0.4)}' fill='#020f1a'/>` +
    `<rect y='1040' width='${w}' height='${h - 1040}' fill='url(#fade)'/>` +
    // type
    `<g filter='url(#ts)'><text x='400' y='170' text-anchor='middle' ${NAVY_TXT} font-size='30' letter-spacing='14' fill='#e0f2fe'>A NOVEL</text><text x='400' y='296' text-anchor='middle' font-family='Georgia,Times New Roman,serif' font-size='122' font-weight='700' letter-spacing='6' fill='#fff'>LAKE</text><text x='400' y='406' text-anchor='middle' font-family='Georgia,Times New Roman,serif' font-size='122' font-weight='700' letter-spacing='6' fill='#fff'>ROAD</text></g>` +
    `<path d='M300 206H500' stroke='#e0f2fe' stroke-opacity='.6' stroke-width='2'/>` +
    `<text x='400' y='1128' text-anchor='middle' ${NAVY_TXT} font-size='34' letter-spacing='10' fill='#e0f2fe'>AMINA KATO</text>` +
    `<rect width='${w}' height='${h}' filter='url(#gn)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ Flash Sale story (800 x 1400) */
function bag(id: string, x: number, y: number, bw: number, bh: number, c: [string, string], rot: number, label: string): { defs: string; body: string } {
  const defs = lg(`${id}f`, [[0, c[0]], [1, c[1]]], 0, 0, 1, 1) + lg(`${id}s`, [[0, '#000', 0.28], [1, '#000', 0.5]], 0, 0, 1, 0) + lg(`${id}t`, [[0, '#fff', 0.5], [1, '#fff', 0]], 0, 0, 0, 1);
  const g = bw * 0.16, cx = x + bw / 2;
  const body =
    `<g transform='rotate(${rot} ${cx} ${y + bh})'>` +
    `<ellipse cx='${cx}' cy='${y + bh + 8}' rx='${bw * 0.58}' ry='14' fill='#000' opacity='.28'/>` +
    `<path d='M${cx - bw * 0.2} ${y + 36}C${cx - bw * 0.2} ${y - 60} ${cx + bw * 0.2} ${y - 60} ${cx + bw * 0.2} ${y + 36}' fill='none' stroke='#fef3c7' stroke-width='7' stroke-linecap='round'/>` +
    `<path d='M${x} ${y + 16}H${x + bw}L${x + bw - 6} ${y + bh - 6}Q${x + bw - 8} ${y + bh} ${x + bw - 20} ${y + bh}H${x + 20}Q${x + 8} ${y + bh} ${x + 6} ${y + bh - 6}Z' fill='url(#${id}f)'/>` +
    `<path d='M${x + bw - g} ${y + 16}H${x + bw}L${x + bw - 6} ${y + bh - 6}Q${x + bw - 8} ${y + bh} ${x + bw - 20} ${y + bh}H${x + bw - g - 14}Z' fill='url(#${id}s)'/>` +
    `<path d='M${x} ${y + 16}H${x + bw}V${y + 54}H${x}Z' fill='url(#${id}t)'/><path d='M${x} ${y + 16}H${x + bw}' stroke='#fff' stroke-opacity='.45' stroke-width='3'/>` +
    `<circle cx='${cx - g * 0.4}' cy='${y + 30}' r='5' fill='#7c2d12'/><circle cx='${cx + bw * 0.2 - 10}' cy='${y + 30}' r='5' fill='#7c2d12' opacity='0'/>` +
    `<circle cx='${cx - g * 0.4}' cy='${y + bh * 0.52}' r='${bw * 0.22}' fill='#fff7ed' opacity='.95'/><text x='${cx - g * 0.4}' y='${y + bh * 0.52 + bw * 0.09}' text-anchor='middle' ${NAVY_TXT} font-size='${r2(bw * 0.26)}' font-weight='900' fill='${c[1]}'>${label}</text></g>`;
  return { defs, body };
}
export function storyArt(w = 800, h = 1400): string {
  const b1 = bag('g1', 110, 836, 196, 240, ['#fff7ed', '#fdba74'], -9, '%'), b2 = bag('g2', 496, 850, 200, 236, ['#fde68a', '#f59e0b'], 8, '%');
  const R = rng(9); let spk = ''; for (let i = 0; i < 20; i++) { const x = 40 + R() * 720, y = 80 + R() * 1180; if (y > 330 && y < 690) continue; const s = 5 + R() * 9; spk += `<path d='M${r2(x)} ${r2(y - s)}Q${r2(x + s * 0.12)} ${r2(y - s * 0.12)} ${r2(x + s)} ${r2(y)}Q${r2(x + s * 0.12)} ${r2(y + s * 0.12)} ${r2(x)} ${r2(y + s)}Q${r2(x - s * 0.12)} ${r2(y + s * 0.12)} ${r2(x - s)} ${r2(y)}Q${r2(x - s * 0.12)} ${r2(y - s * 0.12)} ${r2(x)} ${r2(y - s)}Z' fill='#fff' opacity='${r2(0.25 + R() * 0.45)}'/>`; }
  const pill = (x: number, v: string, l: string) => `<rect x='${x}' y='660' width='128' height='104' rx='26' fill='#fff' fill-opacity='.95'/><text x='${x + 64}' y='726' text-anchor='middle' ${NAVY_TXT} font-size='58' font-weight='900' fill='#9f1239'>${v}</text><text x='${x + 64}' y='752' text-anchor='middle' ${NAVY_TXT} font-size='14' font-weight='700' letter-spacing='3' fill='#9f1239' opacity='.7'>${l}</text>`;
  const defs =
    lg('bg', [[0, '#9f1239'], [0.55, '#e11d48'], [1, '#fb923c']], 0, 0, 0.3, 1) + rg('hl', [[0, '#fff', 0.28], [1, '#fff', 0]], 0.5, 0.5, 0.5) + lg('bolt', [[0, '#fff7ae'], [0.5, '#fde047'], [1, '#f59e0b']], 0, 0, 1, 1) + blur('bb', 16) + shadow('ds', 0, 14, 14, 0.4, '#4c0519') + grain('gn', 0.05) + b1.defs + b2.defs + lg('bt', [[0, '#fff'], [1, '#ffe4e6']], 0, 0, 0, 1);
  const bolt = `M452 700L268 972H382L330 1182L548 898H430Z`; const bt = 'translate(400 975) scale(.84) translate(-400 -941)';
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/><circle cx='400' cy='900' r='360' fill='url(#hl)'/><circle cx='400' cy='900' r='250' fill='#fff' opacity='.1'/><circle cx='400' cy='900' r='360' fill='none' stroke='#fff' stroke-opacity='.18' stroke-width='2'/>` + spk +
    `<text x='400' y='252' text-anchor='middle' ${NAVY_TXT} font-size='44' font-weight='700' letter-spacing='12' fill='#fff'>THIS WEEKEND</text>` +
    `<text x='400' y='486' text-anchor='middle' ${NAVY_TXT} font-size='272' font-weight='900' letter-spacing='-10' fill='#fff' filter='url(#ds)'>50%</text><text x='400' y='592' text-anchor='middle' ${NAVY_TXT} font-size='92' font-weight='900' letter-spacing='12' fill='#fff'>OFF</text>` +
    pill(140, '02', 'HRS') + pill(336, '14', 'MIN') + pill(532, '38', 'SEC') + '' +
    `<g transform='${bt}'><g filter='url(#bb)' opacity='.6'><path d='${bolt}' fill='#fde047'/></g><g filter='url(#ds)'><path d='${bolt}' fill='url(#bolt)' stroke='#fff7ae' stroke-width='3' stroke-linejoin='round'/></g><path d='M446 724L296 954' stroke='#fff' stroke-opacity='.55' stroke-width='6' stroke-linecap='round'/></g>` +
    b1.body + b2.body +
    `<g filter='url(#ds)'><rect x='190' y='1098' width='420' height='96' rx='48' fill='url(#bt)'/></g><text x='400' y='1160' text-anchor='middle' ${NAVY_TXT} font-size='42' font-weight='800' fill='#be123c'>Shop now</text>` +
    `<g fill='none' stroke='#fff' stroke-width='5' stroke-linecap='round' stroke-linejoin='round'><path d='M372 1300L400 1274L428 1300' opacity='.95'/><path d='M372 1326L400 1300L428 1326' opacity='.5'/></g><text x='400' y='1366' text-anchor='middle' ${NAVY_TXT} font-size='26' letter-spacing='8' fill='#fff' opacity='.9'>SWIPE UP</text>` +
    `<rect width='${w}' height='${h}' filter='url(#gn)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ Festival ticket (1000 x 500) */
export function ticketArt(w = 1000, h = 500): string {
  const R = rng(14); const X0 = 30, Y0 = 30, X1 = 970, Y1 = 470, r = 36, nx = 700, nr = 27;
  const shape = `M${X0 + r} ${Y0}H${nx - nr}A${nr} ${nr} 0 0 0 ${nx + nr} ${Y0}H${X1 - r}A${r} ${r} 0 0 1 ${X1} ${Y0 + r}V${Y1 - r}A${r} ${r} 0 0 1 ${X1 - r} ${Y1}H${nx + nr}A${nr} ${nr} 0 0 0 ${nx - nr} ${Y1}H${X0 + r}A${r} ${r} 0 0 1 ${X0} ${Y1 - r}V${Y0 + r}A${r} ${r} 0 0 1 ${X0 + r} ${Y0}Z`;
  // guilloche: a family of phase-shifted sine curves, like the fine lines on banknotes and tickets
  let gui = ''; for (let i = 0; i < 26; i++) { const pts: Pt[] = []; for (let k = 0; k <= 28; k++) { const x = 40 + (k / 28) * 650; pts.push([x, 250 + Math.sin(k * 0.62 + i * 0.24) * (60 + i * 2.8) * Math.sin(k * 0.11 + 0.6)]); } gui += `<path d='${curve(pts, false, 0.5)}' fill='none' stroke='#5b21b6' stroke-opacity='.17' stroke-width='1.1'/>`; }
  // barcode
  let bars = '', bx = 744; for (let i = 0; i < 46 && bx < 942; i++) { const bw = [2, 2, 3, 5][Math.floor(R() * 4)]; if (i % 2 === 0) bars += `<rect x='${bx}' y='372' width='${bw}' height='58' fill='#1a0b2e'/>`; bx += bw + (i % 2 === 0 ? 2 : 1 + Math.floor(R() * 3)); }
  const defs =
    lg('bg', [[0, '#150d29'], [1, '#0b0716']], 0, 0, 0, 1) + lg('tk', [[0, '#d8a8ff'], [0.55, '#c084fc'], [1, '#a35be6']], 0, 0, 1, 1) + lg('sheen', [[0, '#fff', 0.38], [0.35, '#fff', 0], [1, '#fff', 0]], 0, 0, 1, 1) + shadow('sh', 0, 18, 22, 0.6, '#000') +
    `<linearGradient id='holo' x1='0' y1='0' x2='1' y2='0'><stop offset='0' stop-color='#67e8f9'/><stop offset='.25' stop-color='#a78bfa'/><stop offset='.5' stop-color='#f9a8d4'/><stop offset='.75' stop-color='#fde68a'/><stop offset='1' stop-color='#6ee7b7'/></linearGradient>` +
    `<clipPath id='tcl'><path d='${shape}'/></clipPath>` + grain('gn', 0.05) + lg('edge', [[0, '#fff', 0.6], [0.5, '#fff', 0.05], [1, '#fff', 0.3]], 0, 0, 1, 1);
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/><g filter='url(#sh)'><path d='${shape}' fill='url(#tk)'/></g>` +
    `<g clip-path='url(#tcl)'>${gui}<path d='${shape}' fill='url(#sheen)'/><path d='M${nx} ${Y0 - 4}V${Y1 + 4}' stroke='#1a0b2e' stroke-opacity='.45' stroke-width='3' stroke-dasharray='2 11' stroke-linecap='round'/>` +
    `<rect x='60' y='424' width='580' height='28' rx='14' fill='url(#holo)'/><path d='M60 424L180 452M250 424L370 452M440 424L560 452' stroke='#fff' stroke-opacity='.4' stroke-width='14'/><text x='350' y='444' text-anchor='middle' ${NAVY_TXT} font-size='14' font-weight='800' letter-spacing='9' fill='#1a0b2e' opacity='.75'>ADMIT ONE   ADMIT ONE   ADMIT ONE</text></g>` +
    `<path d='${shape}' fill='none' stroke='url(#edge)' stroke-width='2'/>` +
    `<text x='80' y='130' ${NAVY_TXT} font-size='28' font-weight='700' letter-spacing='10' fill='#1a0b2e'>LIVE IN KAMPALA</text>` +
    `<text x='76' y='262' ${NAVY_TXT} font-size='124' font-weight='900' letter-spacing='-3' fill='#1a0b2e'>AFRO</text><text x='76' y='376' ${NAVY_TXT} font-size='124' font-weight='900' letter-spacing='-3' fill='#fff'>BEATS</text>` +
    `<text x='744' y='124' ${NAVY_TXT} font-size='15' font-weight='700' letter-spacing='5' fill='#1a0b2e' opacity='.7'>GATE</text><text x='744' y='160' ${NAVY_TXT} font-size='34' font-weight='800' fill='#1a0b2e'>GATE 3</text>`.replace(/<text[^>]*>GATE<\/text>/, '') +
    `<text x='744' y='232' ${NAVY_TXT} font-size='72' font-weight='900' letter-spacing='-1' fill='#1a0b2e'>A-42</text><text x='744' y='290' ${NAVY_TXT} font-size='26' font-weight='700' fill='#1a0b2e'>SAT 14 DEC</text><text x='744' y='326' ${NAVY_TXT} font-size='26' font-weight='700' fill='#1a0b2e'>7:30 PM</text>` +
    `<g clip-path='url(#tcl)'>${bars}</g><text x='844' y='452' text-anchor='middle' ${NAVY_TXT} font-size='11.5' letter-spacing='5' fill='#1a0b2e' opacity='.75'>0042 3871 1214</text>` +
    `<rect width='${w}' height='${h}' filter='url(#gn)'/>`;
  return doc(w, h, defs, body);
}
