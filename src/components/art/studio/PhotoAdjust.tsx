// src/components/art/studio/PhotoAdjust.tsx: Photopea-style photo controls: looks, levels with a histogram, a tone curve you can bend (mouse, finger or
// arrow keys), warmth and tint, invert, posterize and black-and-white. The maths lives in lib/designStudio/adjust.ts (tested); this is only the controls.
'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import type { Layer } from '@/lib/designStudio/model';
import { ADJUST_PRESETS, autoLevels, cleanAdjust, curveLut, histogram, isIdentity, type Adjust } from '@/lib/designStudio/adjust';
import { samplePixels } from './adjustCanvas';
import { Box, Slide, btn, on } from './studioUi';

const SIZE = 256;
const ID: [number, number][] = [[0, 0], [255, 255]];

function Curve({ pts, set, hist }: { pts: [number, number][]; set: (p: [number, number][], final: boolean) => void; hist: number[] | null }) {
  const ref = useRef<SVGSVGElement>(null); const drag = useRef<number | null>(null);
  const at = (e: { clientX: number; clientY: number }) => { const r = ref.current!.getBoundingClientRect(); return { x: ((e.clientX - r.left) / r.width) * 255, y: 255 - ((e.clientY - r.top) / r.height) * 255 }; };
  const lut = useMemo(() => curveLut(pts), [pts]);
  const path = useMemo(() => { let d = ''; for (let x = 0; x < 256; x += 4) d += `${d ? 'L' : 'M'}${x} ${255 - lut[x]}`; return `${d}L255 ${255 - lut[255]}`; }, [lut]);
  const move = (i: number, x: number, y: number, remove = false) => {
    const n = pts.map((p) => [...p] as [number, number]); const last = n.length - 1; const yy = Math.max(0, Math.min(255, Math.round(y)));
    if (i === 0 || i === last) n[i][1] = yy; else if (remove) n.splice(i, 1); else { const lo = n[i - 1][0] + 1, hi = n[i + 1][0] - 1; n[i] = [Math.max(lo, Math.min(hi, Math.round(x))), yy]; }
    set(n, false); return n;
  };
  const down = (e: React.PointerEvent<SVGSVGElement>) => {
    const p = at(e); let hit = -1, best = 20; pts.forEach(([x, y], i) => { const d = Math.hypot(x - p.x, y - p.y); if (d < best) { best = d; hit = i; } });
    if (hit < 0) { if (pts.length >= 8) return; const n = [...pts, [Math.round(p.x), Math.round(p.y)] as [number, number]].sort((a, b) => a[0] - b[0]); hit = n.findIndex((q) => q[0] === Math.round(p.x)); set(n, false); }
    drag.current = hit; (e.currentTarget as SVGSVGElement).setPointerCapture(e.pointerId); e.preventDefault();
  };
  const mv = (e: React.PointerEvent<SVGSVGElement>) => { const i = drag.current; if (i == null) return; const p = at(e); move(i, p.x, p.y, i > 0 && i < pts.length - 1 && (p.y < -60 || p.y > 315)); if (i > 0 && i < pts.length - 1 && (p.y < -60 || p.y > 315)) drag.current = null; };
  const up = () => { if (drag.current != null) { drag.current = null; set(pts, true); } };
  const key = (i: number) => (e: React.KeyboardEvent) => {
    if (e.ctrlKey || e.metaKey || e.altKey) return; // let undo and redo through
    const d = e.shiftKey ? 16 : 4; const [x, y] = pts[i]; let nx = x, ny = y;
    if (e.key === 'ArrowUp') ny = y + d; else if (e.key === 'ArrowDown') ny = y - d; else if (e.key === 'ArrowLeft') nx = x - d; else if (e.key === 'ArrowRight') nx = x + d;
    else if ((e.key === 'Delete' || e.key === 'Backspace') && i > 0 && i < pts.length - 1) { e.preventDefault(); e.stopPropagation(); set(pts.filter((_, k) => k !== i), true); return; } else return;
    e.preventDefault(); e.stopPropagation(); const n = move(i, nx, ny); set(n, true);
  };
  const maxH = hist ? Math.max(1, ...hist.slice(1, 255)) : 1;
  return (
    <svg ref={ref} viewBox={`-6 -6 ${SIZE + 12} ${SIZE + 12}`} role="group" aria-label="Tone curve. Drag a point, tap the line to add one. Arrow keys nudge the focused point." className="aspect-square w-full max-w-[260px] touch-none select-none rounded-lg border border-white/10 bg-black/30"
      onPointerDown={down} onPointerMove={mv} onPointerUp={up} onPointerCancel={up}>
      {[64, 128, 192].map((v) => <g key={v}><line x1={v} x2={v} y1={0} y2={255} stroke="rgba(255,255,255,.07)" /><line y1={v} y2={v} x1={0} x2={255} stroke="rgba(255,255,255,.07)" /></g>)}
      {hist && <path d={`M0 255${hist.map((v, i) => `L${i} ${255 - Math.sqrt(v / maxH) * 200}`).join('')}L255 255Z`} fill="rgba(255,255,255,.12)" />}
      <line x1={0} y1={255} x2={255} y2={0} stroke="rgba(255,255,255,.18)" strokeDasharray="4 4" />
      <path d={path} fill="none" stroke="#22d3ee" strokeWidth={2.5} strokeLinejoin="round" />
      {pts.map(([x, y], i) => <circle key={i} cx={x} cy={255 - y} r={7} tabIndex={0} role="slider" aria-label={`Curve point ${i + 1}`} aria-valuemin={0} aria-valuemax={255} aria-valuenow={y} onKeyDown={key(i)} className="cursor-grab fill-white stroke-cyan-400 outline-none focus-visible:stroke-white focus-visible:[stroke-width:3]" strokeWidth={2} />)}
    </svg>
  );
}

export default function PhotoAdjust({ layer, im, patch }: { layer: Layer; im: HTMLImageElement | undefined; patch: (id: string, p: Partial<Layer>, key?: string) => void }) {
  const a = layer.adjust ?? {}; const c = cleanAdjust(a);
  const px = useMemo(() => (im ? samplePixels(im) : null), [im]);
  const hg = useMemo(() => (px ? histogram(px) : null), [px]);
  const [pts, setPts] = useState<[number, number][]>(c.curve ?? ID);
  const last = useRef(layer.id);
  useEffect(() => { if (last.current !== layer.id) { last.current = layer.id; setPts((cleanAdjust(layer.adjust ?? {}).curve ?? ID)); } }, [layer.id, layer.adjust]);
  useEffect(() => { if (!layer.adjust?.curve && pts.length > 2) setPts(ID); }, [layer.adjust, pts.length]); // reset from outside (look chosen, reset pressed)
  const put = (p: Partial<Adjust>, key = 'adj') => { const next = cleanAdjust({ ...a, ...p }); patch(layer.id, { adjust: Object.keys(next).length ? next : undefined }, key); };
  const lo = c.inLo ?? 0, hi = c.inHi ?? 255, gm = c.gamma ?? 1;
  const hasAny = !isIdentity(a);
  const cv = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const x = cv.current?.getContext('2d'); if (!x || !cv.current) return; x.clearRect(0, 0, 256, 56); if (hg) { x.fillStyle = 'rgba(255,255,255,.35)'; for (let i = 0; i < 256; i++) { const h = Math.sqrt(hg.l[i] / hg.max) * 54; x.fillRect(i, 56 - h, 1, h); } }
    x.fillStyle = 'rgba(0,0,0,.55)'; x.fillRect(0, 0, lo, 56); x.fillRect(hi, 0, 256 - hi, 56); x.fillStyle = '#22d3ee'; x.fillRect(lo, 0, 1, 56); x.fillRect(hi, 0, 1, 56); }, [hg, lo, hi]);
  return (
    <Box title="Photo adjustments" hint="These change the picture itself, so they look the same in every browser and in your download.">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Photo looks">
        {ADJUST_PRESETS.map((p) => <button key={p.id} type="button" title={p.hint} className={`${btn} !min-h-9 !px-3`} onClick={() => { patch(layer.id, { adjust: p.id === 'none' ? undefined : cleanAdjust(p.adj) }); setPts(cleanAdjust(p.adj).curve ?? ID); }}>{p.name}</button>)}
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-zinc-400"><span>Levels</span>
          <button type="button" className={`${btn} !min-h-8 !px-2.5`} disabled={!px} onClick={() => { if (!px) return; const r = autoLevels(px); put({ inLo: r.inLo, inHi: r.inHi, gamma: undefined }); }}>Auto</button></div>
        <canvas ref={cv} width={256} height={56} aria-label="Brightness histogram of the photo" role="img" className="mb-1 h-14 w-full rounded-md border border-white/10 bg-black/30" />
        <div className="space-y-1">
          <Slide label="Black point" value={lo} lo={0} hi={254} set={(n) => put({ inLo: Math.min(n, hi - 1), inHi: hi })} />
          <Slide label="Midtones" value={gm * 100} lo={30} hi={300} show={gm.toFixed(2)} set={(n) => put({ gamma: n / 100 })} />
          <Slide label="White point" value={hi} lo={1} hi={255} set={(n) => put({ inHi: Math.max(n, lo + 1), inLo: lo })} />
        </div>
      </div>
      <div>
        <div className="mb-1 flex items-center justify-between text-xs text-zinc-400"><span>Curve</span>
          <button type="button" className={`${btn} !min-h-8 !px-2.5`} disabled={!c.curve} onClick={() => { setPts(ID); put({ curve: undefined }); }}>Flatten</button></div>
        <Curve pts={pts} hist={hg ? hg.l : null} set={(p, fin) => { setPts(p); put({ curve: p }, 'curve'); }} />
        <p className="mt-1 text-[11px] text-zinc-500">Drag up to brighten, down to darken. Tap the line to add a point. Drag a point off the box to remove it.</p>
      </div>
      <div className="space-y-1">
        <Slide label="Warmth" value={c.temp ?? 0} lo={-100} hi={100} show={`${c.temp ?? 0}`} set={(n) => put({ temp: n })} />
        <Slide label="Tint (green to pink)" value={c.tint ?? 0} lo={-100} hi={100} show={`${c.tint ?? 0}`} set={(n) => put({ tint: n })} />
        <Slide label="Flatten colours (posterize)" value={c.posterize ?? 0} lo={0} hi={16} show={c.posterize ? `${c.posterize} tones` : 'Off'} set={(n) => put({ posterize: n < 2 ? 0 : n })} />
        <Slide label="Black and white (threshold)" value={c.threshold ?? 0} lo={0} hi={255} show={c.threshold ? `${c.threshold}` : 'Off'} set={(n) => put({ threshold: n })} />
      </div>
      <div className="space-y-1">
        <Slide label="Pixelate" value={c.pixelate ?? 0} lo={0} hi={100} show={c.pixelate ? `${c.pixelate}%` : 'Off'} set={(n) => put({ pixelate: n })} />
        <Slide label="Sharpen" value={c.sharpen ?? 0} lo={0} hi={100} show={c.sharpen ? `${c.sharpen}%` : 'Off'} set={(n) => put({ sharpen: n })} />
        <Slide label="Grain (noise)" value={c.noise ?? 0} lo={0} hi={100} show={c.noise ? `${c.noise}%` : 'Off'} set={(n) => put({ noise: n })} />
        <div className="flex flex-wrap items-center gap-2 pt-1">
          <button type="button" aria-pressed={!!c.duotone} className={`${btn} !min-h-9 ${c.duotone ? on : ''}`} onClick={() => put({ duotone: c.duotone ? undefined : ['#0b1020', '#22d3ee'] }, '')}>Two-colour (duotone)</button>
          {c.duotone && <>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-white/20 px-2.5 text-[11px] text-zinc-300">Shadows<input type="color" value={c.duotone[0]} onChange={(e) => put({ duotone: [e.target.value, c.duotone![1]] }, 'duo')} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" /></label>
            <label className="inline-flex h-9 cursor-pointer items-center gap-1 rounded-full border border-white/20 px-2.5 text-[11px] text-zinc-300">Lights<input type="color" value={c.duotone[1]} onChange={(e) => put({ duotone: [c.duotone![0], e.target.value] }, 'duo')} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" /></label>
          </>}
        </div>
      </div>
      <div className="flex gap-1.5">
        <button type="button" aria-pressed={!!c.invert} className={`${btn} flex-1 ${c.invert ? on : ''}`} onClick={() => put({ invert: !c.invert }, '')}>Invert colours</button>
        <button type="button" className={`${btn} flex-1`} disabled={!hasAny} onClick={() => { setPts(ID); patch(layer.id, { adjust: undefined }); }}>Reset all</button>
      </div>
    </Box>
  );
}
