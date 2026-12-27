// src/components/art/studio/Rulers.tsx: the two rulers drawn around the canvas. Ticks come from the tested rulerTicks(). Press a ruler and drag to pull out a
// guide line (it keeps following your finger or mouse); press a guide's mark on the ruler to pick that line up again.
'use client';

import type { Doc } from '@/lib/designStudio/model';
import { pxToUnit, rulerTicks, type PageGuides } from '@/lib/designStudio/guides';

export const RULER = 22;

export default function Rulers({ doc, g, scale, onStart }: { doc: Doc; g: PageGuides; /** screen pixels per document pixel */ scale: number; onStart: (axis: 'x' | 'y', at: number, grab: number | null) => void }) {
  const per = pxToUnit(1, doc, g.unit); const W = Math.round(doc.w * scale), H = Math.round(doc.h * scale);
  const tx = rulerTicks(doc.w, per, scale, 56), ty = rulerTicks(doc.h, per, scale, 56);
  const tap = (axis: 'x' | 'y') => (e: React.PointerEvent<HTMLDivElement>) => {
    const r = e.currentTarget.getBoundingClientRect(); const at = ((axis === 'x' ? e.clientX - r.left : e.clientY - r.top) / scale); if (!(at >= 0 && at <= (axis === 'x' ? doc.w : doc.h))) return;
    e.preventDefault(); const near = g.lock ? undefined : (axis === 'x' ? g.gx : g.gy).find((v) => Math.abs(v - at) * scale <= 9); onStart(axis, near ?? Math.round(at * 10) / 10, near ?? null);
  };
  const tick = 'stroke-zinc-500'; const txt = 'fill-zinc-400 text-[9px]';
  return (<>
    <div className="absolute left-0 top-0 flex items-center justify-center bg-zinc-900 text-[9px] text-zinc-500 ring-1 ring-white/10" style={{ width: RULER, height: RULER }} aria-hidden>{g.unit}</div>
    <div role="presentation" title="Drag down to pull out a guide line" onPointerDown={tap('x')} className="absolute top-0 cursor-copy touch-none select-none bg-zinc-900 ring-1 ring-white/10" style={{ left: RULER, width: W, height: RULER }}>
      <svg width={W} height={RULER} aria-hidden className="block">{tx.map((t, i) => <g key={i}><line x1={t.pos * scale} x2={t.pos * scale} y1={t.major ? 8 : 15} y2={RULER} className={tick} strokeWidth={1} />{t.label && <text x={t.pos * scale + 3} y={9} className={txt}>{t.label}</text>}</g>)}
        {g.gx.map((x, i) => <line key={'g' + i} x1={x * scale} x2={x * scale} y1={0} y2={RULER} stroke="#22d3ee" strokeWidth={2} />)}</svg></div>
    <div role="presentation" title="Drag across to pull out a guide line" onPointerDown={tap('y')} className="absolute left-0 cursor-copy touch-none select-none bg-zinc-900 ring-1 ring-white/10" style={{ top: RULER, width: RULER, height: H }}>
      <svg width={RULER} height={H} aria-hidden className="block">{ty.map((t, i) => <g key={i}><line y1={t.pos * scale} y2={t.pos * scale} x1={t.major ? 8 : 15} x2={RULER} className={tick} strokeWidth={1} />{t.label && <text transform={`translate(9 ${t.pos * scale + 3}) rotate(-90)`} textAnchor="end" className={txt}>{t.label}</text>}</g>)}
        {g.gy.map((y, i) => <line key={'g' + i} y1={y * scale} y2={y * scale} x1={0} x2={RULER} stroke="#22d3ee" strokeWidth={2} />)}</svg></div>
  </>);
}
