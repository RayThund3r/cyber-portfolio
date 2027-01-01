// src/components/art/studio/EffectsPanel.tsx: a shadow or glow you can tune for the selected item, and the whole-picture finish (vignette, film grain).
'use client';

import type { Doc, Layer } from '@/lib/designStudio/model';
import { FADE_PRESETS, SHADOW_PRESETS, cleanFade, cleanFinish, cleanShadow, finishOf, hasFinish, presetOf, type Fade, type Shadow } from '@/lib/designStudio/effects';
import { cleanPaint, type MaskMode } from '@/lib/designStudio/paintMask';
import { Box, Slide, btn, on } from './studioUi';

export function ShadowBox({ layer, patch }: { layer: Layer; patch: (id: string, p: Partial<Layer>, key?: string) => void }) {
  const cur = layer.fx?.shadow ? cleanShadow(layer.fx.shadow) : null; const active = cur ? presetOf(cur) : layer.shadow ? 'legacy' : 'none';
  const pick = (id: string) => { const p = SHADOW_PRESETS.find((x) => x.id === id)!; patch(layer.id, { shadow: false, fx: p.fx ? { ...layer.fx, shadow: p.fx } : undefined }); };
  const tune = (p: Partial<Shadow>) => { if (!cur) return; patch(layer.id, { shadow: false, fx: { ...layer.fx, shadow: cleanShadow({ ...cur, ...p }) ?? cur } }, 'fx'); };
  return (
    <Box title="Shadow and glow" hint="Pick a look, then fine-tune it. Sizes follow the item, so it still looks right when you resize.">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Shadow looks">
        {SHADOW_PRESETS.map((p) => <button key={p.id} type="button" title={p.hint} aria-pressed={active === p.id} onClick={() => pick(p.id)} className={`${btn} !min-h-9 !px-3 ${active === p.id ? on : ''}`}>{p.name}</button>)}
        {active === 'custom' && <span className={`${btn} !min-h-9 !px-3 ${on} pointer-events-none`}>Custom</span>}
        {active === 'legacy' && <span className={`${btn} !min-h-9 !px-3 pointer-events-none`}>Basic</span>}
      </div>
      {cur && <div className="space-y-2">
        <Slide label="Across" value={cur.x * 100} lo={-50} hi={50} show={`${Math.round(cur.x * 100)}`} set={(n) => tune({ x: n / 100 })} />
        <Slide label="Down" value={cur.y * 100} lo={-50} hi={50} show={`${Math.round(cur.y * 100)}`} set={(n) => tune({ y: n / 100 })} />
        <Slide label="Softness" value={cur.blur * 100} lo={0} hi={60} set={(n) => tune({ blur: n / 100 })} />
        <Slide label="Strength" value={cur.opacity * 100} lo={0} hi={100} show={`${Math.round(cur.opacity * 100)}%`} set={(n) => tune({ opacity: n / 100 })} />
        <div className="flex flex-wrap items-center gap-1.5"><span className="mr-1 text-xs text-zinc-400">Colour</span>
          {['#000000', '#ffffff', '#22d3ee', '#d4af37', '#f43f5e', '#a855f7'].map((c) => <button key={c} type="button" aria-label={`Shadow colour ${c}`} aria-pressed={cur.color === c} onClick={() => tune({ color: c })} className={`h-8 w-8 cursor-pointer rounded-full border ${cur.color === c ? 'border-accent ring-2 ring-accent/50' : 'border-white/20'}`} style={{ background: c }} />)}
          <label className="inline-flex h-8 cursor-pointer items-center gap-1 rounded-full border border-white/20 px-2 text-[11px] text-zinc-300">Other<input type="color" value={cur.color} onChange={(e) => tune({ color: e.target.value })} className="h-5 w-6 cursor-pointer border-0 bg-transparent p-0" aria-label="Pick any shadow colour" /></label></div>
      </div>}
    </Box>
  );
}

export function FinishBox({ doc, set }: { doc: Doc; set: (d: Doc, key?: string) => void }) {
  const f = finishOf(doc); const put = (p: Partial<typeof f>) => { const n = cleanFinish({ ...f, ...p }); set({ ...doc, finish: hasFinish(n) ? n : undefined }, 'finish'); };
  return (
    <Box title="Finish" hint="Touches over the whole picture. They are in your download too.">
      <Slide label="Darker corners (vignette)" value={f.vignette} lo={0} hi={100} show={f.vignette ? `${f.vignette}%` : 'Off'} set={(n) => put({ vignette: n })} />
      <Slide label="Film grain" value={f.grain} lo={0} hi={100} show={f.grain ? `${f.grain}%` : 'Off'} set={(n) => put({ grain: n })} />
      {hasFinish(f) && <button type="button" className={`${btn} w-full`} onClick={() => set({ ...doc, finish: undefined })}>Remove the finish</button>}
    </Box>
  );
}

const sameFade = (a: Fade | undefined, b: Fade | null) => (!a && !b) || (!!a && !!b && a.shape === b.shape && a.angle === b.angle && !!a.invert === !!b.invert);

export function FadeBox({ layer, patch }: { layer: Layer; patch: (id: string, p: Partial<Layer>, key?: string) => void }) {
  const cur = cleanFade(layer.fade);
  const active = FADE_PRESETS.find((p) => sameFade(cur, p.fade))?.id ?? 'custom';
  const pick = (id: string) => { const p = FADE_PRESETS.find((x) => x.id === id)!; patch(layer.id, { fade: p.fade ? { ...p.fade } : undefined }); };
  const tune = (p: Partial<Fade>) => { if (!cur) return; patch(layer.id, { fade: cleanFade({ ...cur, ...p }) ?? cur }, 'fade'); };
  return (
    <Box title="Fade" hint="Melt the item into the page, like a mask you can slide. It follows the item when you move, turn or resize it.">
      <div className="flex flex-wrap gap-1.5" role="group" aria-label="Fade looks">
        {FADE_PRESETS.map((p) => <button key={p.id} type="button" aria-pressed={active === p.id} onClick={() => pick(p.id)} className={`${btn} !min-h-9 !px-3 ${active === p.id ? on : ''}`}>{p.name}</button>)}
        {active === 'custom' && <span className={`${btn} !min-h-9 !px-3 ${on} pointer-events-none`}>Custom</span>}
      </div>
      {cur && <div className="space-y-2">
        {cur.shape === 'linear' && <Slide label="Direction" value={cur.angle} lo={0} hi={359} show={`${cur.angle} deg`} set={(n) => tune({ angle: n })} />}
        <Slide label="Solid until" value={cur.from * 100} lo={0} hi={98} show={`${Math.round(cur.from * 100)}%`} set={(n) => tune({ from: n / 100 })} />
        <Slide label="Gone by" value={cur.to * 100} lo={2} hi={100} show={`${Math.round(cur.to * 100)}%`} set={(n) => tune({ to: n / 100 })} />
        <button type="button" aria-pressed={!!cur.invert} className={`${btn} w-full ${cur.invert ? on : ''}`} onClick={() => tune({ invert: !cur.invert })}>Flip which side fades</button>
      </div>}
    </Box>
  );
}

export interface MaskBrush { mode: MaskMode; size: number; soft: number }
export function MaskBox({ layer, patch, active, setActive, brush, setBrush, undoStroke }: { layer: Layer; patch: (id: string, p: Partial<Layer>, key?: string) => void; active: boolean; setActive: (on: boolean) => void; brush: MaskBrush; setBrush: (b: MaskBrush) => void; undoStroke: () => void }) {
  const pm = cleanPaint(layer.paint); const count = pm?.strokes.length ?? 0;
  return (
    <Box title="Paint a mask" hint="Paint over the item to hide parts of it, then switch to Bring back and paint again to undo a spot. The mask follows the item when you move, turn or resize it.">
      <div className="grid grid-cols-2 gap-2" role="group" aria-label="Mask brush mode">
        <button type="button" aria-pressed={brush.mode === 'hide'} className={`${btn} ${brush.mode === 'hide' ? on : ''}`} onClick={() => setBrush({ ...brush, mode: 'hide' })}>Hide</button>
        <button type="button" aria-pressed={brush.mode === 'show'} className={`${btn} ${brush.mode === 'show' ? on : ''}`} onClick={() => setBrush({ ...brush, mode: 'show' })}>Bring back</button>
      </div>
      <Slide label="Brush size" value={brush.size * 100} lo={1} hi={60} show={`${Math.round(brush.size * 100)}%`} set={(n) => setBrush({ ...brush, size: n / 100 })} />
      <Slide label="Soft edge" value={brush.soft * 100} lo={0} hi={100} show={`${Math.round(brush.soft * 100)}%`} set={(n) => setBrush({ ...brush, soft: n / 100 })} />
      <button type="button" aria-pressed={active} className={`${btn} w-full ${active ? on : ''}`} onClick={() => setActive(!active)}>{active ? 'Painting. Tap to stop' : 'Start painting'}</button>
      {count > 0 && <div className="grid grid-cols-2 gap-2">
        <button type="button" className={btn} onClick={undoStroke}>Undo last stroke</button>
        <button type="button" className={btn} onClick={() => { setActive(false); patch(layer.id, { paint: undefined }); }}>Clear mask ({count})</button>
      </div>}
    </Box>
  );
}
