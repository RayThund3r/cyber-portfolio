// src/lib/designStudio/svg.ts — turns a design into a real vector SVG (editable in Illustrator, Figma, Inkscape and Canva),
// and builds a one-page PDF around a picture for printing. Pure functions: no DOM, so they can be tested in Node.
import { cleanPaint, svgMaskBody } from './paintMask';
import { cleanFade, cleanShadow, fadeGeometry, fadeStops, finishOf, vignetteAlpha } from './effects';
import { iconOf, colorOf, fontOf, fontsUrl, paletteOf, wrapText, textHeight, type Doc, type Layer, type Measure } from './model';

const esc = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const n = (v: number) => Math.round(v * 100) / 100;

export function docToSvg(doc: Doc, imgs: Record<string, string>, measure: Measure): string {
  const pal = paletteOf(doc.palette); const defs: string[] = []; const out: string[] = []; let gid = 0;
  const box = (l: Layer) => (l.kind === 'text' ? { x: l.x, y: l.y, w: l.w, h: textHeight(l, wrapText(l, measure).length) } : { x: l.x, y: l.y, w: l.w, h: l.h });
  const grad = (l: Layer, b: { x: number; y: number; w: number; h: number }) => {
    const a = colorOf(l.fill, pal); if (!l.fill2) return a;
    const r = ((l.angle ?? 45) * Math.PI) / 180; const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const len = Math.abs(b.w * Math.cos(r)) + Math.abs(b.h * Math.sin(r)); const id = `g${++gid}`;
    defs.push(`<linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="${n(cx - (Math.cos(r) * len) / 2)}" y1="${n(cy - (Math.sin(r) * len) / 2)}" x2="${n(cx + (Math.cos(r) * len) / 2)}" y2="${n(cy + (Math.sin(r) * len) / 2)}"><stop offset="0" stop-color="${a}"/><stop offset="1" stop-color="${colorOf(l.fill2, pal)}"/></linearGradient>`);
    return `url(#${id})`;
  };
  const poly = (l: Layer, sides = l.sides ?? 5, star = !!l.star) => { const nn = Math.max(3, Math.min(12, Math.round(sides))); const cx = l.x + l.w / 2, cy = l.y + l.h / 2; const steps = star ? nn * 2 : nn; const p: string[] = [];
    for (let i = 0; i < steps; i++) { const a = -Math.PI / 2 + (i * 2 * Math.PI) / steps; const k = star && i % 2 ? 0.45 : 1; p.push(`${n(cx + Math.cos(a) * (l.w / 2) * k)},${n(cy + Math.sin(a) * (l.h / 2) * k)}`); } return p.join(' '); };
  const dash = (l: Layer, w: number) => (l.dash === 'dashed' ? ` stroke-dasharray="${n(w * 3)} ${n(w * 2)}"` : l.dash === 'dotted' ? ` stroke-dasharray="0.1 ${n(w * 2)}" stroke-linecap="round"` : '');

  const bg = doc.bgColor || pal.bg; const u = Math.min(doc.w, doc.h);
  if (!doc.transparent) {
    out.push(`<rect width="${doc.w}" height="${doc.h}" fill="${bg}"/>`);
    const st = doc.bgStyle ?? 'solid';
    if (st === 'gradient') { defs.push(`<linearGradient id="bgg" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="${n(doc.w * 0.4)}" y2="${doc.h}"><stop offset="0" stop-color="${bg}"/><stop offset="1" stop-color="${pal.soft}"/></linearGradient>`); out.push(`<rect width="${doc.w}" height="${doc.h}" fill="url(#bgg)"/>`); }
    else if (st === 'dots') { const s = u * 0.05; defs.push(`<pattern id="bgp" width="${n(s)}" height="${n(s)}" patternUnits="userSpaceOnUse"><circle cx="${n(s / 2)}" cy="${n(s / 2)}" r="${n(u * 0.006)}" fill="${pal.accent}" fill-opacity="0.16"/></pattern>`); out.push(`<rect width="${doc.w}" height="${doc.h}" fill="url(#bgp)"/>`); }
    else if (st === 'grid') { const s = u * 0.08; defs.push(`<pattern id="bgp" width="${n(s)}" height="${n(s)}" patternUnits="userSpaceOnUse"><path d="M${n(s)} 0H0V${n(s)}" fill="none" stroke="${pal.accent}" stroke-opacity="0.16" stroke-width="${n(Math.max(1, u * 0.002))}"/></pattern>`); out.push(`<rect width="${doc.w}" height="${doc.h}" fill="url(#bgp)"/>`); }
    else if (st === 'stripes') { const s = u * 0.09; defs.push(`<pattern id="bgp" width="${n(s)}" height="${n(s)}" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><rect width="${n(s * 0.35)}" height="${n(s)}" fill="${pal.accent}" fill-opacity="0.16"/></pattern>`); out.push(`<rect width="${doc.w}" height="${doc.h}" fill="url(#bgp)"/>`); }
  }

  for (const l of doc.layers) {
    if (l.hidden) continue; const b = box(l); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; const m = Math.min(b.w, b.h) || 1;
    const tf: string[] = []; if (l.rot) tf.push(`rotate(${n(l.rot)} ${n(cx)} ${n(cy)})`);
    if ((l.flipX || l.flipY) && l.kind !== 'text') tf.push(`translate(${n(cx)} ${n(cy)}) scale(${l.flipX ? -1 : 1} ${l.flipY ? -1 : 1}) translate(${n(-cx)} ${n(-cy)})`);
    const st: string[] = []; if (l.blend && l.blend !== 'source-over') st.push(`mix-blend-mode:${l.blend}`);
    const f = l.filters; if (f) { const p: string[] = []; if (f.bright != null && f.bright !== 100) p.push(`brightness(${f.bright}%)`); if (f.contrast != null && f.contrast !== 100) p.push(`contrast(${f.contrast}%)`); if (f.sat != null && f.sat !== 100) p.push(`saturate(${f.sat}%)`); if (f.gray) p.push(`grayscale(${f.gray}%)`); if (f.sepia) p.push(`sepia(${f.sepia}%)`); if (f.hue) p.push(`hue-rotate(${f.hue}deg)`); if (f.blur) p.push(`blur(${f.blur}px)`); if (p.length) st.push(`filter:${p.join(' ')}`); }
    let fid = ''; const fx = l.fx?.shadow ? cleanShadow(l.fx.shadow) : null;
    if (fx) { const ref = l.kind === 'text' ? (l.size ?? 40) : l.kind === 'draw' ? Math.max(m, (l.strokeW ?? 8) * 3) : m; fid = `s${++gid}`; defs.push(`<filter id="${fid}" x="-40%" y="-40%" width="180%" height="190%"><feDropShadow dx="${n(fx.x * ref)}" dy="${n(fx.y * ref)}" stdDeviation="${n((fx.blur * ref) / 2)}" flood-color="${fx.color}" flood-opacity="${fx.opacity}"/></filter>`); }
    else if (l.shadow) { fid = `s${++gid}`; defs.push(`<filter id="${fid}" x="-20%" y="-20%" width="140%" height="150%"><feDropShadow dx="0" dy="${n(Math.max(3, m * 0.035))}" stdDeviation="${n(Math.max(6, m * 0.08) / 2)}" flood-color="#000" flood-opacity="0.42"/></filter>`); }
    const attrs = `${tf.length ? ` transform="${tf.join(' ')}"` : ''}${l.opacity < 1 ? ` opacity="${n(l.opacity)}"` : ''}${st.length ? ` style="${st.join(';')}"` : ''}${fid ? ` filter="url(#${fid})"` : ''}`;
    const sw = l.strokeW ?? 0; const sk = l.stroke && sw > 0 ? ` stroke="${colorOf(l.stroke, pal)}" stroke-width="${n(sw)}" stroke-linejoin="round"${dash(l, sw)}` : '';
    let el = '';
    if (l.kind === 'rect') el = `<rect x="${n(l.x)}" y="${n(l.y)}" width="${n(l.w)}" height="${n(l.h)}" rx="${n(Math.min(l.radius ?? 0, l.w / 2, l.h / 2))}" fill="${grad(l, b)}"${sk}/>`;
    else if (l.kind === 'ellipse') el = `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(l.w / 2)}" ry="${n(l.h / 2)}" fill="${grad(l, b)}"${sk}/>`;
    else if (l.kind === 'poly') el = `<polygon points="${poly(l)}" fill="${grad(l, b)}"${sk}/>`;
    else if (l.kind === 'icon') { const ic = iconOf(l.icon); const k = Math.min(l.w, l.h) / 24; const col = grad(l, { x: 0, y: 0, w: 24, h: 24 });
      el = `<path transform="translate(${n(l.x + (l.w - 24 * k) / 2)} ${n(l.y + (l.h - 24 * k) / 2)}) scale(${n(k)})" d="${ic.d}" ${ic.fill ? `fill="${col}"` : `fill="none" stroke="${col}" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"`}/>`; }
    else if (l.kind === 'draw') {
      const p = l.pts ?? []; const P = (i: number) => [l.x + p[i] * l.w, l.y + p[i + 1] * l.h]; let d = ''; if (p.length >= 4) { const [x0, y0] = P(0); d = `M${n(x0)} ${n(y0)}`;
        if (l.smooth === false) for (let i = 2; i < p.length; i += 2) { const [x, y] = P(i); d += `L${n(x)} ${n(y)}`; }
        else { for (let i = 2; i < p.length - 2; i += 2) { const [x1, y1] = P(i), [x2, y2] = P(i + 2); d += `Q${n(x1)} ${n(y1)} ${n((x1 + x2) / 2)} ${n((y1 + y2) / 2)}`; } const [xe, ye] = P(p.length - 2); d += `L${n(xe)} ${n(ye)}`; }
        if (l.closed) d += 'Z'; }
      if (d) el = l.filled && l.closed ? `<path d="${d}" fill="${grad(l, b)}"${sk}/>` : `<path d="${d}" fill="none" stroke="${grad(l, b)}" stroke-width="${n(Math.max(1, sw || 8))}" stroke-linecap="round" stroke-linejoin="round"${dash(l, Math.max(1, sw || 8))}/>`;
    } else if (l.kind === 'image') {
      const src = l.img ? imgs[l.img] : ''; const id = `c${++gid}`;
      const clip = l.mask === 'circle' ? `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(l.w / 2)}" ry="${n(l.h / 2)}"/>` : l.mask ? `<polygon points="${poly(l, l.mask === 'hexagon' ? 6 : l.mask === 'diamond' ? 4 : l.mask === 'triangle' ? 3 : 5, l.mask === 'star')}"/>` : `<rect x="${n(l.x)}" y="${n(l.y)}" width="${n(l.w)}" height="${n(l.h)}" rx="${n(Math.min(l.radius ?? 0, l.w / 2, l.h / 2))}"/>`;
      defs.push(`<clipPath id="${id}">${clip}</clipPath>`);
      if (src) { const z = Math.max(1, l.imgZoom ?? 1); const w = l.w * z, h = l.h * z; el = `<g clip-path="url(#${id})"><image href="${src}" x="${n(l.x + (l.w - w) / 2 + (l.imgX ?? 0) * ((w - l.w) / 2))}" y="${n(l.y + (l.h - h) / 2 + (l.imgY ?? 0) * ((h - l.h) / 2))}" width="${n(w)}" height="${n(h)}" preserveAspectRatio="xMidYMid slice"/></g>`; }
    } else if (l.kind === 'text') {
      const size = l.size ?? 40; const f2 = fontOf(l.font); const lh = size * (l.lh ?? 1.15); const anchor = l.align === 'center' ? 'middle' : l.align === 'right' ? 'end' : 'start'; const ax = l.align === 'center' ? l.x + l.w / 2 : l.align === 'right' ? l.x + l.w : l.x;
      const common = `font-family="${esc(f2.css)}" font-size="${size}" font-weight="${l.bold === false ? f2.reg : f2.weight}"${l.italic ? ' font-style="italic"' : ''}${l.spacing ? ` letter-spacing="${n(l.spacing * size)}"` : ''}${l.underline ? ' text-decoration="underline"' : ''}`;
      const stroke = l.outline ? ` stroke="${l.stroke ? colorOf(l.stroke, pal) : pal.bg}" stroke-width="${n(size * l.outline * 2)}" stroke-linejoin="round" paint-order="stroke"` : '';
      if (l.curve) {
        const text = wrapText(l, measure).join(' '); const total = measure(text, l); const theta = (Math.abs(l.curve) / 100) * Math.PI * 1.7; const R = total / Math.max(0.05, theta); const up = l.curve > 0; const x0 = l.x + l.w / 2; const id = `t${++gid}`;
        const top = up ? l.y + size + R : l.y + (l.h || size * 1.2) - size - R + size;
        const dd = up ? `M${n(x0 - Math.sin(theta / 2) * R)} ${n(top - Math.cos(theta / 2) * R)} A${n(R)} ${n(R)} 0 ${theta > Math.PI ? 1 : 0} 1 ${n(x0 + Math.sin(theta / 2) * R)} ${n(top - Math.cos(theta / 2) * R)}` : `M${n(x0 - Math.sin(theta / 2) * R)} ${n(top + Math.cos(theta / 2) * R)} A${n(R)} ${n(R)} 0 ${theta > Math.PI ? 1 : 0} 0 ${n(x0 + Math.sin(theta / 2) * R)} ${n(top + Math.cos(theta / 2) * R)}`;
        defs.push(`<path id="${id}" d="${dd}"/>`); el = `<text ${common} fill="${grad(l, b)}"${stroke}><textPath href="#${id}" startOffset="50%" text-anchor="middle">${esc(text)}</textPath></text>`;
      } else {
        const lines = wrapText(l, measure); const first = size * ((l.lh ?? 1.15) - 1) * 0.25;
        el = `<text ${common} fill="${grad(l, b)}" text-anchor="${anchor}" dominant-baseline="hanging"${stroke}>${lines.map((ln, i) => `<tspan x="${n(ax)}" y="${n(l.y + i * lh + first)}">${esc(ln) || ' '}</tspan>`).join('')}</text>`;
      }
    }
    if (el) {
      const fd = cleanFade(l.fade); const pm = cleanPaint(l.paint);
      if (!fd && !pm) out.push(`<g${attrs}>${el}</g>`);
      else {
        // fade mask: opacity and blend mode live on an outer group (a mask makes its own group, and a blend mode inside it could not see what is behind)
        let gi = '';
        if (fd) {
          const gm = fadeGeometry(l, fd); gi = `fd${++gid}`; const stops = fadeStops(fd).map(([o, a]) => `<stop offset="${n(o)}" stop-color="#fff" stop-opacity="${n(a)}"/>`).join('');
          defs.push(gm.kind === 'linear' ? `<linearGradient id="${gi}g" gradientUnits="userSpaceOnUse" x1="${n(gm.x0)}" y1="${n(gm.y0)}" x2="${n(gm.x1)}" y2="${n(gm.y1)}">${stops}</linearGradient>` : `<radialGradient id="${gi}g" gradientUnits="userSpaceOnUse" cx="${n(gm.cx)}" cy="${n(gm.cy)}" r="${n(gm.r)}">${stops}</radialGradient>`);
          defs.push(`<mask id="${gi}" maskUnits="userSpaceOnUse" x="0" y="0" width="${doc.w}" height="${doc.h}"><rect width="${doc.w}" height="${doc.h}" fill="url(#${gi}g)"/></mask>`);
        }
        const outer = `${l.opacity < 1 ? ` opacity="${n(l.opacity)}"` : ''}${l.blend && l.blend !== 'source-over' ? ` style="mix-blend-mode:${l.blend}"` : ''}`;
        const inner = `${tf.length ? ` transform="${tf.join(' ')}"` : ''}${fid ? ` filter="url(#${fid})"` : ''}${f && st.some((x) => x.startsWith('filter')) ? ` style="${st.filter((x) => x.startsWith('filter')).join(';')}"` : ''}`;
        let body = `<g${inner}>${el}</g>`;
        if (pm) { const pid = `pm${++gid}`; const mk = svgMaskBody(b, l, pm, pid, doc.w, doc.h, n); defs.push(mk.defs + mk.mask); body = `<g mask="url(#${pid})">${body}</g>`; }
        out.push(fd ? `<g mask="url(#${gi})"${outer}>${body}</g>` : `<g${outer}>${body}</g>`);
      }
    }
  }
  const fin = finishOf(doc); if (fin.vignette > 0) { defs.push(`<radialGradient id="vig" cx="50%" cy="50%" r="71%"><stop offset="45%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="${vignetteAlpha(fin.vignette)}"/></radialGradient>`); out.push(`<rect width="${doc.w}" height="${doc.h}" fill="url(#vig)"/>`); }
  const fonts = fontsUrl(doc.layers.filter((l) => l.kind === 'text').map((l) => l.font || 'clean'));
  return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink" width="${doc.w}" height="${doc.h}" viewBox="0 0 ${doc.w} ${doc.h}">\n${fonts ? `<style>@import url('${fonts}');</style>\n` : ''}<defs>${defs.join('')}</defs>\n${out.join('\n')}\n</svg>\n`;
}

/** A one-page PDF holding a JPEG, sized in points (1 point = 1/72 inch). Good enough to print a poster or flyer. */
export function jpegToPdf(jpeg: Uint8Array, pxW: number, pxH: number, pageW: number, pageH: number): Uint8Array {
  const enc = new TextEncoder(); const chunks: Uint8Array[] = []; const offs: number[] = []; let len = 0;
  const push = (b: Uint8Array | string) => { const u = typeof b === 'string' ? enc.encode(b) : b; chunks.push(u); len += u.length; };
  const obj = (i: number, body: string | Uint8Array[]) => { offs[i] = len; push(`${i} 0 obj\n`); if (typeof body === 'string') push(body); else body.forEach((x) => push(x)); push('\nendobj\n'); };
  const pw = n(pageW), ph = n(pageH); const content = `q ${pw} 0 0 ${ph} 0 0 cm /Im0 Do Q`;
  push('%PDF-1.4\n%\xE2\xE3\xCF\xD3\n');
  obj(1, '<< /Type /Catalog /Pages 2 0 R >>'); obj(2, '<< /Type /Pages /Kids [3 0 R] /Count 1 >>');
  obj(3, `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${pw} ${ph}] /Resources << /XObject << /Im0 4 0 R >> >> /Contents 5 0 R >>`);
  obj(4, [enc.encode(`<< /Type /XObject /Subtype /Image /Width ${pxW} /Height ${pxH} /ColorSpace /DeviceRGB /BitsPerComponent 8 /Filter /DCTDecode /Length ${jpeg.length} >>\nstream\n`), jpeg, enc.encode('\nendstream')]);
  obj(5, `<< /Length ${content.length} >>\nstream\n${content}\nendstream`);
  const xref = len; push(`xref\n0 6\n0000000000 65535 f \n${[1, 2, 3, 4, 5].map((i) => `${String(offs[i]).padStart(10, '0')} 00000 n \n`).join('')}trailer\n<< /Size 6 /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF`);
  const out = new Uint8Array(len); let p = 0; for (const c of chunks) { out.set(c, p); p += c.length; } return out;
}
