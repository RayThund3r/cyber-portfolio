// src/components/art/studio/PagePanel.tsx: the "Page" tab: rulers, margins, bleed, safe area, columns, grid, centre lines, your own guide lines and a
// decorative page border. Everything starts OFF. Guides are for editing only and never appear in a download; the border is real layers.
'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import { colorOf, newId, type Doc, type Palette, type Paint } from '@/lib/designStudio/model';
import {
  BORDER_STYLES, UNITS, buildBorderLayers, defaultGuides, fmtUnit, guidesOf, isBorder, pxToUnit, unitToPx, withoutBorder, type BorderStyle, type PageGuides,
} from '@/lib/designStudio/guides';

const btn = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-zinc-200 transition hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
const on = '!border-accent !text-accent';

function Switch({ label, hint, value, set }: { label: string; hint?: string; value: boolean; set: (v: boolean) => void }) {
  return <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-xs text-zinc-200"><span><span className="block">{label}</span>{hint && <span className="block text-[11px] text-zinc-500">{hint}</span>}</span>
    <input type="checkbox" role="switch" className="h-5 w-5 shrink-0 accent-cyan-400" checked={value} onChange={(e) => set(e.target.checked)} /></label>;
}
function Slide({ label, value, lo, hi, step, show, set }: { label: string; value: number; lo: number; hi: number; step: number; show?: string; set: (n: number) => void }) {
  return <label className="block text-xs text-zinc-400"><span className="flex justify-between"><span>{label}</span><span className="text-zinc-500">{show ?? value}</span></span>
    <input type="range" min={lo} max={hi} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-cyan-400" /></label>;
}
function Box({ title, children }: { title: string; children: React.ReactNode }) { return <div className="space-y-2 rounded-xl border border-white/10 p-3"><div className="text-xs font-semibold text-zinc-300">{title}</div>{children}</div>; }

export default function PagePanel({ doc, pal, set, say, showAll }: { doc: Doc; pal: Palette; set: (d: Doc, key?: string) => void; say: (m: string) => void; showAll: boolean }) {
  const g = guidesOf(doc); const hasBorder = doc.layers.some(isBorder);
  const [bs, setBs] = useState<BorderStyle>('line'); const [bw, setBw] = useState(0.8); const [bi, setBi] = useState(4);
  const [bp, setBp] = useState<Paint>({ role: 'accent' });
  const setG = (p: Partial<PageGuides>) => set({ ...doc, guides: { ...g, ...p } }, 'guides');
  const u = g.unit; const mm = (n: number) => fmtUnit(pxToUnit(n, doc, u), u);
  const addLine = (axis: 'x' | 'y') => { const at = Math.round((axis === 'x' ? doc.w : doc.h) / 2); const list = axis === 'x' ? g.gx : g.gy; if (list.length >= 20) { say('That is plenty of guide lines.'); return; } setG(axis === 'x' ? { gx: [...new Set([...g.gx, at])].sort((a, b) => a - b) } : { gy: [...new Set([...g.gy, at])].sort((a, b) => a - b) }); };
  const moveLine = (axis: 'x' | 'y', i: number, v: string) => { const n = unitToPx(Number(v), doc, u); if (!Number.isFinite(n)) return; const max = axis === 'x' ? doc.w : doc.h; const list = (axis === 'x' ? g.gx : g.gy).slice(); list[i] = Math.max(0, Math.min(max, Math.round(n * 10) / 10)); setG(axis === 'x' ? { gx: list } : { gy: list }); };
  const dropLine = (axis: 'x' | 'y', i: number) => setG(axis === 'x' ? { gx: g.gx.filter((_, k) => k !== i) } : { gy: g.gy.filter((_, k) => k !== i) });
  const addBorder = () => { const layers = buildBorderLayers(doc, { style: bs, width: bw, inset: bi, paint: bp }, newId).map((l) => ({ ...l, locked: true })); set({ ...doc, layers: [...withoutBorder(doc.layers), ...layers] }); say(hasBorder ? 'Border changed.' : 'Border added. It is locked so it never gets in the way.'); };
  const border = [{ role: 'accent' }, { role: 'ink' }, { role: 'soft' }, { hex: '#ffffff' }, { hex: '#0a0a0a' }, { hex: '#d4af37' }] as Paint[];
  const same = (a: Paint, b: Paint) => JSON.stringify(a) === JSON.stringify(b);

  return (
    <div className="space-y-3">
      <p className="text-xs text-zinc-400">Helpers for laying things out neatly. They are all off until you switch them on, and none of them appear in your download.</p>

      <Box title="Rulers and units">
        <Switch label="Show rulers" hint="Along the top and left. Press a ruler and drag to pull out a guide line." value={g.rulers} set={(v) => setG({ rulers: v })} />
        <div className="flex gap-1.5" role="group" aria-label="Units">{UNITS.map((x) => <button key={x.id} type="button" aria-pressed={u === x.id} onClick={() => setG({ unit: x.id })} className={`${btn} flex-1 ${u === x.id ? on : ''}`}>{x.name}</button>)}</div>
        {u !== 'px' && <p className="text-[11px] text-zinc-500">{doc.formatId === 'poster' || doc.formatId === 'flyer' ? 'Sized as A4 paper.' : doc.formatId === 'card' ? 'Sized as a business card.' : 'Measured at 96 pixels to the inch.'}</p>}
      </Box>

      <Box title="Margins">
        <Switch label="Show margins" value={g.showMargin} set={(v) => setG({ showMargin: v, margin: v && g.margin === 0 ? 5 : g.margin })} />
        {(g.showMargin || g.margin > 0) && <Slide label="Margin" value={g.margin} lo={0} hi={20} step={0.5} show={`${g.margin}% (${mm((Math.min(doc.w, doc.h) * g.margin) / 100)} ${u})`} set={(n) => setG({ margin: n })} />}
      </Box>

      <Box title="Print guides">
        <Switch label="Bleed and trim" hint="Printers cut here. Keep backgrounds running to the edge." value={g.showBleed} set={(v) => setG({ showBleed: v })} />
        {g.showBleed && <Slide label="Bleed" value={g.bleed} lo={1} hi={10} step={0.5} show={`${g.bleed} mm`} set={(n) => setG({ bleed: n })} />}
        <Switch label="Safe area" hint="Keep words inside it so apps do not crop them." value={g.safe} set={(v) => setG({ safe: v })} />
        <Switch label="Centre lines" value={g.centre} set={(v) => setG({ centre: v })} />
      </Box>

      <Box title="Columns and grid">
        <Slide label="Columns" value={g.columns} lo={0} hi={12} step={1} show={g.columns < 2 ? 'Off' : String(g.columns)} set={(n) => setG({ columns: n })} />
        {g.columns > 1 && <Slide label="Gap between columns" value={g.gutter} lo={0} hi={8} step={0.5} show={`${g.gutter}%`} set={(n) => setG({ gutter: n })} />}
        <Slide label="Grid squares" value={g.grid} lo={0} hi={200} step={5} show={g.grid ? `${g.grid} px` : 'Off'} set={(n) => setG({ grid: n })} />
      </Box>

      <Box title="Snapping">
        <Switch label="Snap to guides" hint="Items click into the margins, columns, grid and guide lines. Hold Alt to move freely." value={g.snap} set={(v) => setG({ snap: v })} />
        <Switch label="Lock guide lines" hint="Stops a guide line being picked up by accident while you move things. Rulers can still pull out new ones." value={g.lock} set={(v) => setG({ lock: v })} />
      </Box>

      <Box title="Guide lines">
        <div className="flex gap-2"><button type="button" className={`${btn} flex-1`} onClick={() => addLine('x')}><Icon name="plus" size={14} /> Up and down</button><button type="button" className={`${btn} flex-1`} onClick={() => addLine('y')}><Icon name="plus" size={14} /> Across</button></div>
        {([['x', g.gx, 'Left to right'], ['y', g.gy, 'Top to bottom']] as const).map(([axis, list, nm]) => list.length > 0 && <ul key={axis} className="space-y-1.5" aria-label={`${nm} guides`}>{list.map((v, i) => (
          <li key={`${axis}${i}`} className="flex items-center gap-2 text-xs text-zinc-400"><span className="w-24 shrink-0">{nm}</span>
            <input aria-label={`${nm} guide ${i + 1} (${u})`} inputMode="decimal" defaultValue={mm(v)} key={`${axis}${i}${v}${u}`} onBlur={(e) => moveLine(axis, i, e.target.value)} onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); }} className="h-10 min-w-0 flex-1 rounded-lg border border-white/10 bg-zinc-900 px-2 text-sm text-white" />
            <span className="w-6 text-zinc-500">{u}</span>
            <button type="button" aria-label={`Remove ${nm} guide ${i + 1}`} className="flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15" onClick={() => dropLine(axis, i)}><Icon name="trash" size={14} /></button></li>))}</ul>)}
        {(g.gx.length > 0 || g.gy.length > 0) && <button type="button" className={btn} onClick={() => setG({ gx: [], gy: [] })}>Remove all guide lines</button>}
      </Box>

      <Box title="Page border">
        <div className="grid grid-cols-3 gap-1.5" role="group" aria-label="Border style">{BORDER_STYLES.map((b) => <button key={b.id} type="button" aria-pressed={bs === b.id} onClick={() => setBs(b.id)} className={`${btn} ${bs === b.id ? on : ''}`}>{b.name}</button>)}</div>
        <Slide label="Thickness" value={bw} lo={0.2} hi={3} step={0.1} show={`${bw.toFixed(1)}%`} set={setBw} />
        <Slide label="Distance from the edge" value={bi} lo={0} hi={15} step={0.5} show={`${bi}%`} set={setBi} />
        <div><div className="mb-1 text-xs text-zinc-400">Colour</div><div className="flex flex-wrap gap-2">{border.map((p, i) => { const c = colorOf(p, pal); return <button key={i} type="button" aria-label={`Border colour ${c}`} aria-pressed={same(bp, p)} onClick={() => setBp(p)} className={`h-9 w-9 cursor-pointer rounded-full border-2 ${same(bp, p) ? 'border-accent' : 'border-white/20'}`} style={{ background: c }} />; })}</div></div>
        <div className="flex gap-2"><button type="button" className={`${btn} flex-1 !bg-accent-strong !text-black`} onClick={addBorder}>{hasBorder ? 'Change border' : 'Add border'}</button>
          {hasBorder && <button type="button" className={btn} onClick={() => { set({ ...doc, layers: withoutBorder(doc.layers) }); say('Border removed.'); }}>Remove</button>}</div>
        {showAll && <p className="text-[11px] text-zinc-500">The border is made of ordinary shapes, named border, and locked. Unlock them in Layers to edit one by hand.</p>}
      </Box>

      <button type="button" className={`${btn} w-full`} onClick={() => { set({ ...doc, guides: defaultGuides() }); say('All guides are off.'); }}>Switch every guide off</button>
    </div>
  );
}
