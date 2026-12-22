// src/lib/art/brand.ts: identity pieces for the sample gallery: the Harbor Coffee logo sheet, a full brand board and a barbershop roundel.
import { F, arc, curve, doc, grain, lg, r2, rg, shadow, squircle, type Pt } from './kit';
import { harborMark } from './repairArt';

/* ------------------------------------------------------------------ Harbor Coffee logo sheet (900 x 700) */
function paperCup(x: number, y: number, s: number, idp: string): string {
  // a takeaway cup: tapered body, lid with a lip, a card sleeve carrying the mark
  const top = 0, bot = 150, wt = 64, wb = 46; const g = `${idp}cup`;
  return `<g transform='translate(${x} ${y}) scale(${s})'>
    <defs>${lg(g, [[0, '#d9d6cf'], [0.3, '#ffffff'], [0.7, '#f0eee9'], [1, '#b9b5ac']], 0, 0, 1, 0)}${lg(g + 's', [[0, '#7a4a28'], [0.3, '#b9774a'], [0.7, '#a2653b'], [1, '#6b3f21']], 0, 0, 1, 0)}${lg(g + 'l', [[0, '#2f3340'], [0.5, '#5b6275'], [1, '#2a2e3a']], 0, 0, 1, 0)}</defs>
    <ellipse cx='0' cy='${bot + 6}' rx='${wb + 18}' ry='9' fill='#000' opacity='.35'/>
    <path d='M${-wt} ${top + 16}L${-wb} ${bot}Q0 ${bot + 9} ${wb} ${bot}L${wt} ${top + 16}Z' fill='url(#${g})'/>
    <path d='M${-wt + 5} ${top + 62}L${-wb - 3.4} ${top + 112}Q0 ${top + 121} ${wb + 3.4} ${top + 112}L${wt - 5} ${top + 62}Q0 ${top + 70} ${-wt + 5} ${top + 62}Z' fill='url(#${g}s)'/>
    <g transform='translate(0 ${top + 90}) scale(.13)' opacity='.95'>${harborMark('#f5f5f4', '#f5f5f4', '#f5f5f4').replace("id='hm'", `id='${idp}hm'`).replace('url(#hm)', `url(#${idp}hm)`)}</g>
    <path d='M${-wt - 6} ${top + 16}H${wt + 6}Q${wt + 8} ${top + 8} ${wt} ${top + 4}H${-wt}Q${-wt - 8} ${top + 8} ${-wt - 6} ${top + 16}Z' fill='url(#${g}l)'/>
    <ellipse cx='0' cy='${top + 4}' rx='${wt - 8}' ry='5' fill='#3b4152'/>
    <path d='M${-wt + 6} ${top + 22}L${-wb + 5} ${bot - 6}' stroke='#fff' stroke-opacity='.5' stroke-width='2.4' stroke-linecap='round'/></g>`;
}

export function harborLogoSheet(w = 900, h = 700): string {
  const defs = rg('hbg', [[0, '#0f4a44'], [0.7, '#0b2e2b'], [1, '#06201d']], 0.5, 0.32, 0.85) + lg('hring', [[0, '#5eead4'], [1, '#14b8a6']], 0, 0, 1, 1) + shadow('hsh', 0, 10, 12, 0.4) + grain('hgr', 0.05);
  const tile = (x: number, y: number, size: number, bg: string, ring: string, ink: string, acc: string, k: string) => `<g transform='translate(${x} ${y})'><rect width='${size}' height='${size}' rx='${size * 0.24}' fill='${bg}'/><g transform='translate(${size / 2} ${size / 2}) scale(${size * 0.0031})'>${harborMark(ring, ink, acc).replace("id='hm'", `id='${k}'`).replace('url(#hm)', `url(#${k})`)}</g></g>`;
  const body =
    `<rect width='${w}' height='${h}' fill='url(#hbg)'/>` +
    `<g fill='none' stroke='#fff' stroke-opacity='.06'><circle cx='450' cy='232' r='176'/><circle cx='450' cy='232' r='92'/><path d='M450 30V430M240 232H660'/></g>` +
    `<g transform='translate(450 232) scale(1.04)' filter='url(#hsh)'>${harborMark('url(#hring)', '#f5f5f4', '#2dd4bf').replace("id='hm'", "id='hmain'").replace('url(#hm)', 'url(#hmain)')}</g>` +
    `<text x='450' y='450' text-anchor='middle' ${F} font-size='72' font-weight='800' letter-spacing='16' fill='#f5f5f4'>HARBOR</text>` +
    `<text x='450' y='488' text-anchor='middle' ${F} font-size='17' font-weight='500' letter-spacing='10' fill='#99f6e4'>COFFEE ROASTERS</text>` +
    `<path d='M60 540H840' stroke='#fff' stroke-opacity='.12'/>` +
    tile(60, 566, 84, '#f5f5f4', '#0b2e2b', '#0b2e2b', '#14b8a6', 'ta') + tile(160, 566, 84, '#fbbf24', '#451a03', '#451a03', '#92400e', 'tb') + tile(260, 566, 84, '#0b2e2b', '#2dd4bf', '#f5f5f4', '#2dd4bf', 'tc') +
    `<g transform='translate(396 566)'><rect width='84' height='84' rx='42' fill='#14b8a6'/><g transform='translate(42 42) scale(.26)'>${harborMark('#f5f5f4', '#f5f5f4', '#f5f5f4').replace("id='hm'", "id='ts'").replace('url(#hm)', 'url(#ts)')}</g></g>` +
    `<text x='60' y='676' ${F} font-size='12' letter-spacing='3' fill='#fff' opacity='.5'>LIGHT  /  AMBER  /  DARK  /  STICKER</text>` +
    paperCup(742, 540, 0.88, 'pc') +
    `<rect width='${w}' height='${h}' filter='url(#hgr)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ Brand identity board (900 x 900) */
const P = { ink: '#1e1b4b', deep: '#5b21b6', mid: '#7c3aed', soft: '#a78bfa', sun: '#fbbf24', mist: '#f4f1ff' };
/** Three overlapping circles that multiply into darker lenses: the board's mark. Centered on (0,0). */
const orbMark = (r: number): string => {
  const d = r * 0.58; const pts = [0, 120, 240].map((a) => [Math.cos(((a - 90) * Math.PI) / 180) * d, Math.sin(((a - 90) * Math.PI) / 180) * d]);
  return pts.map((p, i) => `<circle cx='${r2(p[0])}' cy='${r2(p[1])}' r='${r}' fill='${[P.soft, P.sun, '#f472b6'][i]}' style='mix-blend-mode:multiply'/>`).join('');
};
export function brandBoard(w = 900, h = 900): string {
  const defs = `<pattern id='bp' width='36' height='36' patternUnits='userSpaceOnUse' patternTransform='rotate(20)'><rect width='36' height='36' fill='${P.deep}'/><circle cx='9' cy='9' r='7' fill='${P.soft}'/><circle cx='27' cy='27' r='7' fill='${P.sun}'/><path d='M27 9h7M2 27h7' stroke='#f4f1ff' stroke-width='2.4' stroke-linecap='round'/></pattern>` +
    lg('bt', [[0, '#6d28d9'], [1, '#4c1d95']], 0, 0, 1, 1) + lg('bn', [[0, '#27235c'], [1, '#14123a']], 0, 0, 1, 1) + shadow('bsh', 0, 14, 12, 0.3, '#1e1b4b') + shadow('bsh2', 0, 6, 6, 0.2, '#1e1b4b') + grain('bgr', 0.04);
  const swatch = (x: number, y: number, c: string, name: string, hex: string, dark: boolean) => `<g><rect x='${x}' y='${y}' width='185' height='185' rx='22' fill='${c}'${c === '#ffffff' ? " stroke='#ddd6fe'" : ''}/><text x='${x + 18}' y='${y + 150}' ${F} font-size='18' font-weight='700' fill='${dark ? '#fff' : P.ink}'>${name}</text><text x='${x + 18}' y='${y + 170}' ${F} font-size='13' letter-spacing='1.5' fill='${dark ? '#fff' : P.ink}' opacity='.7'>${hex}</text></g>`;
  // simple geometric icons in a 2 x 3 grid, each drawn on a 56px cell
  const ic = (cx: number, cy: number, d: string) => `<g transform='translate(${cx - 14} ${cy - 14})' fill='none' stroke='${P.ink}' stroke-width='2.8' stroke-linecap='round' stroke-linejoin='round'>${d}</g>`;
  const icons =
    ic(722, 522, `<circle cx='14' cy='12' r='6'/><path d='M3 26c1-6 6-9 11-9s10 3 11 9'/>`) + ic(802, 522, `<rect x='3' y='5' width='22' height='18' rx='4'/><path d='M3 11h22M10 3v5M18 3v5'/>`) +
    ic(722, 582, `<path d='M14 3l3.4 7.2 7.6 1-5.6 5.4 1.5 7.8L14 20.6 7.1 24.4l1.5-7.8L3 11.2l7.6-1z'/>`) + ic(802, 582, `<path d='M4 14c0-6 4-10 10-10s10 4 10 10-4 10-10 10H7l-3 3z'/><path d='M10 14h8'/>`) +
    ic(722, 642, `<path d='M14 3v22M3 14h22'/><circle cx='14' cy='14' r='10'/>`) + ic(802, 642, `<path d='M3 22l7-9 5 6 4-5 6 8z'/><circle cx='20' cy='7' r='3'/>`);
  const body =
    `<rect width='${w}' height='${h}' fill='${P.mist}'/>` +
    // logo tile
    `<g filter='url(#bsh)'><rect x='50' y='50' width='390' height='390' rx='34' fill='url(#bt)'/></g>` +
    `<g transform='translate(245 222)'><circle r='150' fill='#f4f1ff'/><circle r='150' fill='none' stroke='#fff' stroke-opacity='.5' stroke-width='6'/><g>${orbMark(74)}</g></g>` +
    `<text x='80' y='410' ${F} font-size='20' font-weight='800' letter-spacing='7' fill='#fff'>ORBIT</text><text x='410' y='410' text-anchor='end' ${F} font-size='13' letter-spacing='3' fill='#ddd6fe'>PRIMARY MARK</text>` +
    // swatches
    swatch(465, 50, P.deep, 'Deep violet', '#5B21B6', true) + swatch(665, 50, P.soft, 'Soft violet', '#A78BFA', false) + swatch(465, 255, P.sun, 'Sun', '#FBBF24', false) + swatch(665, 255, P.ink, 'Night', '#1E1B4B', true) +
    // type
    `<g filter='url(#bsh2)'><rect x='50' y='470' width='390' height='200' rx='28' fill='#fff'/></g>` +
    `<text x='82' y='590' ${F} font-size='128' font-weight='800' letter-spacing='-6' fill='${P.ink}'>Aa</text>` +
    `<text x='270' y='528' ${F} font-size='17' font-weight='800' fill='${P.ink}'>Headline</text><text x='270' y='550' ${F} font-size='13' fill='#6b7280'>Heavy sans, tight</text>` +
    `<text x='270' y='584' ${F} font-size='17' font-weight='400' fill='${P.deep}'>Body copy</text><text x='270' y='606' ${F} font-size='13' fill='#6b7280'>Clean and light</text>` +
    `<path d='M270 626h150' stroke='#ddd6fe' stroke-width='2'/><text x='270' y='650' ${F} font-size='11' letter-spacing='2.4' fill='#9ca3af'>ABCDEFGHIJKLM 0123</text>` +
    // pattern
    `<rect x='465' y='470' width='190' height='200' rx='28' fill='url(#bp)'/>` +
    // icons
    `<g filter='url(#bsh2)'><rect x='675' y='470' width='175' height='200' rx='28' fill='#fff'/></g>${icons}` +
    // banner + business card
    `<rect x='50' y='700' width='800' height='150' rx='30' fill='url(#bn)'/>` +
    `<text x='86' y='768' ${F} font-size='36' font-weight='800' fill='#fff'>Made to be remembered.</text><text x='86' y='804' ${F} font-size='16' fill='#c4b5fd'>A mark, a palette and a voice, working together.</text>` +
    `<g transform='translate(632 690) rotate(-7 100 62)' filter='url(#bsh)'><rect width='200' height='122' rx='10' fill='#fff'/><rect width='200' height='122' rx='10' fill='none' stroke='#ede9fe'/><g transform='translate(36 36) scale(.2)'>${orbMark(78)}</g><text x='66' y='42' ${F} font-size='13' font-weight='800' letter-spacing='3' fill='${P.ink}'>ORBIT</text><path d='M18 80h118M18 92h84' stroke='#c4b5fd' stroke-width='3' stroke-linecap='round'/><rect x='168' y='98' width='16' height='10' rx='3' fill='${P.sun}'/></g>` +
    `<rect width='${w}' height='${h}' filter='url(#bgr)' opacity='.5'/>`;
  return doc(w, h, defs, body, { ink: '#1e1b4b' });
}

/* ------------------------------------------------------------------ Fade and Co. barbershop roundel (900 x 900) */
export function barberLogo(w = 900, h = 900): string {
  const cx = 450, cy = 450;
  const scissors = (rot: number, flip: boolean) => `<g transform='rotate(${rot})${flip ? ' scale(-1 1)' : ''}'>
    <path d='M-5 -6C-12 -60 -8 -132 0 -176C8 -132 12 -60 5 -6Z' fill='#f1e7d0'/><path d='M0 -170C-3 -120 -4 -60 -3 -8' stroke='#9a8a66' stroke-width='1.4' fill='none' opacity='.6'/>
    <path d='M-4 2C-18 36 -40 62 -52 82' stroke='#f1e7d0' stroke-width='10' fill='none' stroke-linecap='round'/><ellipse cx='-62' cy='104' rx='25' ry='21' transform='rotate(-30 -62 104)' fill='none' stroke='#f1e7d0' stroke-width='9'/></g>`;
  const teeth = Array.from({ length: 21 }, (_, i) => `<rect x='${-100 + i * 10}' y='18' width='6.4' height='${i % 5 === 0 ? 24 : 18}' rx='2' />`).join('');
  const defs =
    rg('bbg', [[0, '#2a1019'], [1, '#12060a']], 0.5, 0.4, 0.8) + lg('bring', [[0, '#fff7e6'], [1, '#e8d9b4']], 0, 0, 1, 1) +
    `<pattern id='bst' width='44' height='44' patternUnits='userSpaceOnUse' patternTransform='rotate(-35)'><rect width='44' height='44' fill='#f43f5e'/><rect y='0' width='44' height='14.7' fill='#fff7e6'/><rect y='29.4' width='44' height='14.7' fill='#1d4ed8'/></pattern>` +
    `<path id='barcTop' d='${arc(cx, cy, 196, 180, 360)}'/><path id='barcBot' d='${arc(cx, cy, 246, 180, 0)}'/>` +
    shadow('bshd', 0, 12, 14, 0.5) + grain('bgr2', 0.06);
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bbg)'/>` +
    `<g filter='url(#bshd)'><circle cx='${cx}' cy='${cy}' r='360' fill='url(#bring)'/></g>` +
    `<circle cx='${cx}' cy='${cy}' r='338' fill='url(#bst)'/><circle cx='${cx}' cy='${cy}' r='292' fill='#fff7e6'/><circle cx='${cx}' cy='${cy}' r='280' fill='none' stroke='#14080c' stroke-width='3'/>` +
    `<circle cx='${cx}' cy='${cy}' r='262' fill='#14080c'/><circle cx='${cx}' cy='${cy}' r='254' fill='none' stroke='#f43f5e' stroke-width='2' stroke-dasharray='3 7'/>` +
    `<text ${F} font-size='54' font-weight='900' letter-spacing='9' fill='#fff7e6' text-anchor='middle'><textPath href='#barcTop' startOffset='50%'>FADE &amp; CO.</textPath></text>` +
    `<text ${F} font-size='30' font-weight='700' letter-spacing='12' fill='#f43f5e' text-anchor='middle'><textPath href='#barcBot' startOffset='50%'>BARBERSHOP</textPath></text>` +
    `<g transform='translate(${cx} ${cy - 34}) scale(.84)'>${scissors(-24, false)}${scissors(24, true)}<circle r='13' fill='#14080c' stroke='#f1e7d0' stroke-width='5'/></g>` +
    `<g transform='translate(${cx} ${cy + 118})'><rect x='-108' y='0' width='216' height='26' rx='9' fill='#f1e7d0'/><g fill='#f1e7d0'>${teeth}</g></g>` +
    `<g fill='#f43f5e'><path d='M${cx - 252} ${cy + 18}l16 -9 16 9-16 9z'/><path d='M${cx + 220} ${cy + 18}l16 -9 16 9-16 9z'/></g>` +
    `<text x='${cx}' y='${cy + 188}' text-anchor='middle' ${F} font-size='19' font-weight='600' letter-spacing='9' fill='#f1e7d0'>EST. 2018</text>` +
    `<rect width='${w}' height='${h}' filter='url(#bgr2)'/>`;
  return doc(w, h, defs, body);
}
