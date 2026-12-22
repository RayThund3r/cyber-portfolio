// src/lib/art/ui.ts: interface pieces: the Pay App screen (inside a real phone frame) and the Sales Dashboard.
import { F, arc, blur, curve, doc, grain, lg, r2, rg, rng, shadow, squircle, type Pt } from './kit';
import { phoneFrame } from './devices';

/** A smooth line through `vals` inside a box, plus the closed area under it. */
function series(vals: number[], x: number, y: number, w: number, h: number, lo?: number, hi?: number): { line: string; area: string; pts: Pt[] } {
  const mn = lo ?? Math.min(...vals), mx = hi ?? Math.max(...vals); const pts: Pt[] = vals.map((v, i) => [x + (w * i) / (vals.length - 1), y + h - ((v - mn) / (mx - mn || 1)) * h]);
  const line = curve(pts, false, 0.5);
  return { line, area: `${line}V${y + h}H${x}Z`, pts };
}
const icon = (k: string, x: number, y: number, s: number, c: string, sw = 2) => {
  const a = `fill='none' stroke='${c}' stroke-width='${sw}' stroke-linecap='round' stroke-linejoin='round'`;
  const g: Record<string, string> = {
    grid: `<rect x='-8' y='-8' width='6.5' height='6.5' rx='1.6'/><rect x='1.5' y='-8' width='6.5' height='6.5' rx='1.6'/><rect x='-8' y='1.5' width='6.5' height='6.5' rx='1.6'/><rect x='1.5' y='1.5' width='6.5' height='6.5' rx='1.6'/>`,
    bag: `<path d='M-7 -3H7L6 8H-6Z'/><path d='M-3.5 -3V-5.5A3.5 3.5 0 0 1 3.5 -5.5V-3'/>`,
    users: `<circle cx='-2' cy='-3' r='3.4'/><path d='M-8.5 8C-8.5 3 -5 1.6 -2 1.6C1 1.6 4.5 3 4.5 8'/><path d='M4 -5.8A3.2 3.2 0 0 1 4 0.4M7.5 7.2C7.5 4.6 6.4 3 5 2.2'/>`,
    chart: `<path d='M-8 8V-8M-8 8H8'/><path d='M-4 3L0 -2L3 1L7 -5'/>`,
    gear: `<circle r='2.8'/><path d='M0 -8V-5.4M0 5.4V8M-8 0H-5.4M5.4 0H8M-5.6 -5.6L-3.8 -3.8M3.8 3.8L5.6 5.6M-5.6 5.6L-3.8 3.8M3.8 -3.8L5.6 -5.6'/>`,
    up: `<path d='M-6 4L0 -4L6 4'/>`, down: `<path d='M-6 -4L0 4L6 -4'/>`, send: `<path d='M-7 0H7M2 -5L7 0L2 5'/>`, recv: `<path d='M7 0H-7M-2 -5L-7 0L-2 5'/>`, plus: `<path d='M0 -6V6M-6 0H6'/>`,
    cart: `<path d='M-8 -6H-5L-3 3H5L7 -3H-4'/><circle cx='-2' cy='7' r='1.2'/><circle cx='4.5' cy='7' r='1.2'/>`, music: `<path d='M-3 6V-6L6 -8V4'/><circle cx='-5' cy='6' r='2'/><circle cx='4' cy='4' r='2'/>`, food: `<path d='M-5 -8V0A2 2 0 0 0 -1 0V-8M-3 0V8M5 8V-8C2 -6 2 0 5 1'/>`,
  };
  return `<g transform='translate(${x} ${y}) scale(${s / 20})' ${a}>${g[k] ?? ''}</g>`;
};

/* ------------------------------------------------------------------ Pay App Screen (700 x 1000) */
export function payAppArt(w = 700, h = 1000): string {
  const PW = 440, PX = (w - PW) / 2, PY = 44;
  const phone = phoneFrame('p', PX, PY, PW, (sx, sy, sw, sh) => {
    const pad = 28, x0 = sx + pad, ix = sw - pad * 2;
    const s = series([60, 72, 66, 84, 78, 96, 90, 118, 108, 132], x0, sy + 392, ix, 74);
    const rows: [string, string, string, string, string][] = [['cart', 'Market Fresh', 'Today, 09:41', '-12,300', '#f59e0b'], ['recv', 'Grace N.', 'Yesterday', '+80,000', '#34d399'], ['music', 'Streaming', 'Mon', '-9,900', '#a78bfa']];
    return (
      `<rect x='${sx}' y='${sy}' width='${sw}' height='${sh}' fill='url(#pbg)'/><circle cx='${sx + sw * 0.85}' cy='${sy + 150}' r='170' fill='url(#pglow)'/>` +
      // status bar
      `<text x='${x0 + 4}' y='${sy + 42}' ${F} font-size='15' font-weight='700' fill='#e6fff5'>9:41</text>` +
      `<g fill='#e6fff5'><rect x='${sx + sw - 92}' y='${sy + 31}' width='4' height='7' rx='1'/><rect x='${sx + sw - 85}' y='${sy + 28}' width='4' height='10' rx='1'/><rect x='${sx + sw - 78}' y='${sy + 25}' width='4' height='13' rx='1'/></g><rect x='${sx + sw - 62}' y='${sy + 26}' width='28' height='13' rx='4' fill='none' stroke='#e6fff5' stroke-opacity='.8'/><rect x='${sx + sw - 60}' y='${sy + 28}' width='19' height='9' rx='2.4' fill='#e6fff5'/>` +
      // header
      `<circle cx='${x0 + 20}' cy='${sy + 94}' r='20' fill='url(#pav)'/><text x='${x0 + 20}' y='${sy + 100}' text-anchor='middle' ${F} font-size='17' font-weight='800' fill='#052e22'>A</text>` +
      `<text x='${x0 + 52}' y='${sy + 90}' ${F} font-size='14' fill='#8be0bc'>Good morning</text><text x='${x0 + 52}' y='${sy + 110}' ${F} font-size='18' font-weight='700' fill='#fff'>Amina</text>` +
      `<circle cx='${sx + sw - pad - 18}' cy='${sy + 94}' r='19' fill='#fff' fill-opacity='.08'/>${icon('gear', sx + sw - pad - 18, sy + 94, 20, '#bff3dc', 1.8)}` +
      // balance
      `<text x='${x0}' y='${sy + 184}' ${F} font-size='15' fill='#8be0bc'>Balance</text><text x='${x0}' y='${sy + 250}' ${F} font-size='64' font-weight='800' letter-spacing='-2' fill='#fff'>127,500</text>` +
      `<rect x='${x0}' y='${sy + 268}' width='176' height='30' rx='15' fill='#34d399' fill-opacity='.16'/><path d='M${x0 + 16} ${sy + 287}L${x0 + 24} ${sy + 278}L${x0 + 32} ${sy + 287}' fill='none' stroke='#34d399' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/><text x='${x0 + 42}' y='${sy + 288}' ${F} font-size='14' font-weight='700' fill='#34d399'>UGX, up 4.2% this week</text>` +
      // chart
      `<path d='${s.area}' fill='url(#parea)'/><path d='${s.line}' fill='none' stroke='#34d399' stroke-width='3.4' stroke-linecap='round' stroke-linejoin='round'/>` +
      `<circle cx='${r2(s.pts[9][0])}' cy='${r2(s.pts[9][1])}' r='11' fill='#34d399' opacity='.22'/><circle cx='${r2(s.pts[9][0])}' cy='${r2(s.pts[9][1])}' r='5.2' fill='#052e22' stroke='#34d399' stroke-width='3'/>` +
      // actions
      `<rect x='${x0}' y='${sy + 494}' width='${r2(ix / 2 - 7)}' height='54' rx='27' fill='#34d399'/>${icon('send', x0 + 36, sy + 521, 20, '#052e22', 2.4)}<text x='${x0 + 62}' y='${sy + 528}' ${F} font-size='17' font-weight='800' fill='#052e22'>Send</text>` +
      `<rect x='${r2(x0 + ix / 2 + 7)}' y='${sy + 494}' width='${r2(ix / 2 - 7)}' height='54' rx='27' fill='none' stroke='#34d399' stroke-width='2'/>${icon('recv', r2(x0 + ix / 2 + 43), sy + 521, 20, '#34d399', 2.4)}<text x='${r2(x0 + ix / 2 + 69)}' y='${sy + 528}' ${F} font-size='17' font-weight='700' fill='#34d399'>Request</text>` +
      // list
      `<text x='${x0}' y='${sy + 596}' ${F} font-size='16' font-weight='700' fill='#fff'>Recent</text><text x='${sx + sw - pad}' y='${sy + 596}' text-anchor='end' ${F} font-size='14' fill='#34d399'>See all</text>` +
      rows.map((r, i) => { const y = sy + 626 + i * 66; return `<rect x='${x0}' y='${y}' width='${ix}' height='56' rx='18' fill='#fff' fill-opacity='.06'/><circle cx='${x0 + 32}' cy='${y + 28}' r='19' fill='${r[4]}' fill-opacity='.18'/>${icon(r[0], x0 + 32, y + 28, 20, r[4], 2)}<text x='${x0 + 62}' y='${y + 25}' ${F} font-size='15' font-weight='700' fill='#fff'>${r[1]}</text><text x='${x0 + 62}' y='${y + 43}' ${F} font-size='12.5' fill='#8be0bc' fill-opacity='.8'>${r[2]}</text><text x='${x0 + ix - 16}' y='${y + 34}' text-anchor='end' ${F} font-size='16' font-weight='800' fill='${r[3][0] === '+' ? '#34d399' : '#fff'}'>${r[3]}</text>`; }).join('') +
      // tab bar
      `<rect x='${x0}' y='${sy + sh - 74}' width='${ix}' height='56' rx='28' fill='#000' fill-opacity='.35'/>` +
      [['grid', 0], ['chart', 1], ['users', 2], ['bag', 3]].map(([k, i]) => `${icon(k as string, r2(x0 + ix * ((Number(i) + 0.5) / 4)), sy + sh - 46, 22, Number(i) === 0 ? '#34d399' : '#7fb9a2', 2)}`).join('') +
      `<circle cx='${r2(x0 + ix * 0.125)}' cy='${sy + sh - 28}' r='2.4' fill='#34d399'/><rect x='${sx + sw / 2 - 58}' y='${sy + sh - 14}' width='116' height='5' rx='2.5' fill='#fff' fill-opacity='.7'/>`
    );
  });
  const defs =
    phone.defs + lg('bg', [[0, '#04281d'], [0.55, '#0a4a39'], [1, '#052e22']], 0, 0, 0.6, 1) + rg('bgl', [[0, '#34d399', 0.35], [1, '#34d399', 0]], 0.5, 0.5, 0.5) +
    lg('pbg', [[0, '#0d3b2d'], [0.5, '#08241b'], [1, '#050f0c']], 0, 0, 0, 1) + rg('pglow', [[0, '#34d399', 0.28], [1, '#34d399', 0]], 0.5, 0.5, 0.5) + lg('parea', [[0, '#34d399', 0.35], [1, '#34d399', 0]], 0, 0, 0, 1) + lg('pav', [[0, '#a7f3d0'], [1, '#34d399']], 0, 0, 1, 1) + grain('pg', 0.05);
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/><circle cx='${w / 2}' cy='430' r='400' fill='url(#bgl)'/>` +
    `<g fill='none' stroke='#34d399' stroke-opacity='.1'><circle cx='${w / 2}' cy='500' r='330'/><circle cx='${w / 2}' cy='500' r='420'/><circle cx='${w / 2}' cy='500' r='520'/></g>` +
    phone.body + `<rect width='${w}' height='${h}' filter='url(#pg)'/>`;
  return doc(w, h, defs, body);
}

/* ------------------------------------------------------------------ Sales Dashboard (1000 x 700) */
export function dashboardArt(w = 1000, h = 700): string {
  const R = rng(11); const card = (x: number, y: number, cw: number, ch: number) => `<rect x='${x}' y='${y}' width='${cw}' height='${ch}' rx='20' fill='url(#dc)' stroke='#2b4c86' stroke-opacity='.45'/>`;
  const spark = (vals: number[], x: number, y: number, sw: number, sh: number, c: string, id: string) => { const s = series(vals, x, y, sw, sh); return `<defs>${lg(id, [[0, c, 0.32], [1, c, 0]], 0, 0, 0, 1)}</defs><path d='${s.area}' fill='url(#${id})'/><path d='${s.line}' fill='none' stroke='${c}' stroke-width='2.4' stroke-linecap='round' stroke-linejoin='round'/>`; };
  const kpis: [string, string, string, string, string, number[]][] = [['Revenue', '8.4M', '+12.4%', '#60a5fa', 'k1', [4, 6, 5, 8, 7, 10, 9, 13]], ['Orders', '312', '+8.1%', '#34d399', 'k2', [6, 5, 8, 7, 9, 8, 11, 12]], ['Customers', '1,284', '+3.6%', '#a78bfa', 'k3', [5, 6, 6, 7, 6, 8, 9, 9]]];
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const cx = 296, cy = 322, cw = 410, ch = 148;
  const main = series([22, 30, 26, 38, 34, 46, 42, 58, 52, 66, 60, 78], cx, cy, cw, ch, 0, 90), prev = series([18, 22, 24, 26, 25, 31, 33, 36, 38, 41, 43, 46], cx, cy, cw, ch, 0, 90);
  const dn = (cxx: number, cyy: number, r: number, parts: [number, string][]) => { let a = -90; return parts.map(([p, c]) => { const a1 = a + p * 3.6 - 3; const d = `<path d='${arc(cxx, cyy, r, a, a1)}' fill='none' stroke='${c}' stroke-width='16' stroke-linecap='round'/>`; a += p * 3.6; return d; }).join(''); };
  const orders: [string, string, string, string][] = [['#4821', 'Grace N.', 'Paid', '184,000'], ['#4820', 'Brian K.', 'Pending', '96,500'], ['#4819', 'Sarah M.', 'Paid', '250,000']];
  const defs =
    lg('bg', [[0, '#0a1530'], [1, '#07101f']], 0, 0, 0, 1) + lg('dc', [[0, '#13284f'], [1, '#0e2044']], 0, 0, 0, 1) + lg('ma', [[0, '#60a5fa', 0.42], [1, '#60a5fa', 0]], 0, 0, 0, 1) + lg('bar', [[0, '#60a5fa'], [1, '#2b4c86']], 0, 0, 0, 1) + grain('dg', 0.04) + shadow('dsh', 0, 8, 12, 0.35);
  let bars = ''; for (let i = 0; i < 12; i++) { const bh = 34 + Math.round(R() * 70); bars += `<rect x='${r2(768 + i * 16)}' y='${r2(444 - bh)}' width='9' height='${bh}' rx='4.5' fill='${i === 9 ? 'url(#bar)' : '#24437d'}'/>`; }
  const body =
    `<rect width='${w}' height='${h}' fill='url(#bg)'/>` +
    // sidebar
    `<rect x='24' y='24' width='212' height='${h - 48}' rx='26' fill='#0e2044' stroke='#2b4c86' stroke-opacity='.45'/>` +
    `<path d='${squircle(48, 46, 38, 38, 12)}' fill='#60a5fa'/><path d='M62 52L55 66h6l-1.6 10L70 62h-6.5L66 52Z' fill='#0b1730'/><text x='96' y='71' ${F} font-size='20' font-weight='800' fill='#fff'>Kasa</text>` +
    ([['grid', 'Overview'], ['bag', 'Orders'], ['users', 'Customers'], ['chart', 'Reports'], ['gear', 'Settings']] as [string, string][]).map(([k, t], i) => { const y = 124 + i * 54; return `${i === 0 ? `<rect x='40' y='${y - 22}' width='180' height='44' rx='14' fill='#60a5fa'/>` : ''}${icon(k, 66, y, 22, i === 0 ? '#0b1730' : '#8db4f0', 2)}<text x='92' y='${y + 6}' ${F} font-size='16' font-weight='${i === 0 ? 800 : 600}' fill='${i === 0 ? '#0b1730' : '#9dbcf0'}'>${t}</text>`; }).join('') +
    `<rect x='40' y='${h - 138}' width='180' height='82' rx='18' fill='#16305c'/><text x='58' y='${h - 106}' ${F} font-size='14' font-weight='700' fill='#fff'>Monthly goal</text><rect x='58' y='${h - 90}' width='144' height='8' rx='4' fill='#0b1730'/><rect x='58' y='${h - 90}' width='104' height='8' rx='4' fill='#60a5fa'/><text x='58' y='${h - 68}' ${F} font-size='12.5' fill='#9dbcf0'>72% of 10M reached</text>` +
    // header
    `<text x='272' y='66' ${F} font-size='30' font-weight='800' letter-spacing='-.5' fill='#fff'>Overview</text><text x='272' y='90' ${F} font-size='14' fill='#8db4f0'>Last 12 months, all shops</text>` +
    `<rect x='704' y='42' width='170' height='42' rx='21' fill='#0e2044' stroke='#2b4c86' stroke-opacity='.6'/><circle cx='728' cy='63' r='6.5' fill='none' stroke='#8db4f0' stroke-width='2'/><path d='M733 68L738 73' stroke='#8db4f0' stroke-width='2' stroke-linecap='round'/><text x='748' y='68' ${F} font-size='14' fill='#8db4f0'>Search</text><circle cx='906' cy='63' r='21' fill='url(#av)'/><text x='906' y='69' text-anchor='middle' ${F} font-size='16' font-weight='800' fill='#0b1730'>A</text>` +
    `<defs>${lg('av', [[0, '#bfdbfe'], [1, '#60a5fa']], 0, 0, 1, 1)}</defs>` +
    // KPIs
    kpis.map((k, i) => { const x = 272 + i * 232; return `${card(x, 112, 216, 124)}<text x='${x + 20}' y='${112 + 34}' ${F} font-size='14' fill='#8db4f0'>${k[0]}</text><text x='${x + 20}' y='${112 + 82}' ${F} font-size='38' font-weight='800' letter-spacing='-1' fill='#fff'>${k[1]}</text><rect x='${x + 20}' y='${112 + 94}' width='62' height='20' rx='10' fill='${k[3]}' fill-opacity='.18'/><text x='${x + 51}' y='${112 + 108}' text-anchor='middle' ${F} font-size='12' font-weight='800' fill='${k[3]}'>${k[2]}</text>${spark(k[5], x + 132, 112 + 46, 66, 38, k[3], k[4])}`; }).join('') +
    // main chart
    card(272, 252, 458, 250) + `<text x='294' y='288' ${F} font-size='17' font-weight='700' fill='#fff'>Sales</text>` +
    `<g font-size='12.5' ${F}><circle cx='602' cy='283' r='4.5' fill='#60a5fa'/><text x='612' y='288' fill='#9dbcf0'>This year</text><circle cx='676' cy='283' r='4.5' fill='#3b5b94'/><text x='686' y='288' fill='#9dbcf0'>2025</text></g>` +
    [0, 1, 2, 3].map((i) => `<path d='M${cx} ${r2(cy + (ch / 3) * i)}H${cx + cw}' stroke='#2b4c86' stroke-opacity='.45' stroke-dasharray='3 5'/>`).join('') +
    `<path d='${prev.line}' fill='none' stroke='#3b5b94' stroke-width='2.2' stroke-dasharray='5 6' stroke-linecap='round'/><path d='${main.area}' fill='url(#ma)'/><path d='${main.line}' fill='none' stroke='#60a5fa' stroke-width='3.2' stroke-linecap='round' stroke-linejoin='round'/>` +
    `<line x1='${r2(main.pts[9][0])}' y1='${cy - 6}' x2='${r2(main.pts[9][0])}' y2='${cy + ch}' stroke='#60a5fa' stroke-opacity='.35'/><circle cx='${r2(main.pts[9][0])}' cy='${r2(main.pts[9][1])}' r='9' fill='#60a5fa' opacity='.25'/><circle cx='${r2(main.pts[9][0])}' cy='${r2(main.pts[9][1])}' r='4.6' fill='#0b1730' stroke='#60a5fa' stroke-width='2.6'/>` +
    `<g filter='url(#dsh)'><rect x='${r2(main.pts[9][0] - 40)}' y='${r2(main.pts[9][1] - 46)}' width='80' height='32' rx='10' fill='#fff'/></g><text x='${r2(main.pts[9][0])}' y='${r2(main.pts[9][1] - 25)}' text-anchor='middle' ${F} font-size='14' font-weight='800' fill='#0b1730'>3.2M</text>` +
    months.map((m, i) => i % 1 === 0 ? `<text x='${r2(cx + (cw * i) / 11)}' y='${cy + ch + 22}' text-anchor='middle' ${F} font-size='11.5' fill='#7f9fd6'>${m}</text>` : '').join('') +
    // bars card
    card(746, 252, 230, 250) + `<text x='766' y='288' ${F} font-size='17' font-weight='700' fill='#fff'>Per month</text><text x='766' y='308' ${F} font-size='12.5' fill='#8db4f0'>Orders placed</text>` + bars +
    `<path d='M740 446H944' stroke='#2b4c86' stroke-opacity='.6'/><text x='766' y='474' ${F} font-size='12.5' fill='#7f9fd6'>Best month:</text><text x='842' y='474' ${F} font-size='12.5' font-weight='800' fill='#fff'>October</text>` +
    // donut + table
    card(272, 518, 214, 150) + `<text x='292' y='550' ${F} font-size='16' font-weight='700' fill='#fff'>Channels</text>${dn(356, 614, 34, [[46, '#60a5fa'], [30, '#34d399'], [20, '#fbbf24']])}<text x='356' y='620' text-anchor='middle' ${F} font-size='16' font-weight='800' fill='#fff'>312</text>` +
    `<g ${F} font-size='12.5' fill='#9dbcf0'><circle cx='410' cy='586' r='4' fill='#60a5fa'/><text x='420' y='590'>Shop</text><circle cx='410' cy='608' r='4' fill='#34d399'/><text x='420' y='612'>Chat</text><circle cx='410' cy='630' r='4' fill='#fbbf24'/><text x='420' y='634'>Web</text></g>` +
    card(502, 518, 474, 150) + `<text x='524' y='550' ${F} font-size='16' font-weight='700' fill='#fff'>Latest orders</text>` +
    orders.map((o, i) => { const y = 568 + i * 34; return `<path d='M524 ${y}H954' stroke='#2b4c86' stroke-opacity='.35'/><text x='524' y='${y + 22}' ${F} font-size='13.5' fill='#7f9fd6'>${o[0]}</text><text x='590' y='${y + 22}' ${F} font-size='14' font-weight='700' fill='#fff'>${o[1]}</text><rect x='716' y='${y + 7}' width='64' height='20' rx='10' fill='${o[2] === 'Paid' ? '#34d399' : '#fbbf24'}' fill-opacity='.18'/><text x='748' y='${y + 21}' text-anchor='middle' ${F} font-size='11.5' font-weight='800' fill='${o[2] === 'Paid' ? '#34d399' : '#fbbf24'}'>${o[2]}</text><text x='954' y='${y + 22}' text-anchor='end' ${F} font-size='14' font-weight='800' fill='#fff'>${o[3]}</text>`; }).join('') +
    `<rect width='${w}' height='${h}' filter='url(#dg)'/>`;
  return doc(w, h, defs, body);
}
