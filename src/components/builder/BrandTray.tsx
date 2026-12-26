// src/components/builder/BrandTray.tsx: "Try your brand" for Pro designs: business name, colour, fonts, corners and layout, applied to the live preview at once.
'use client';
import { useState } from 'react';
import { FONT_PAIRS } from '@/lib/builder/schema';
import { BRAND_LAYOUTS, BRAND_RADII, BRAND_SWATCHES, isDefaultBrand, type Brand } from '@/lib/builder/tryBrand';

const chip = 'min-h-10 rounded-lg border px-3 text-xs font-mono cursor-pointer transition';

export default function BrandTray({ brand, onChange, defaultName }: { brand: Brand; onChange: (b: Brand) => void; defaultName: string }) {
  const [open, setOpen] = useState(false);
  const set = (patch: Brand) => onChange({ ...brand, ...patch });
  return (
    <div className="border-b border-zinc-800 bg-zinc-950">
      <div className="flex items-center gap-2 px-3 py-1.5">
        <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={`${chip} ${open || !isDefaultBrand(brand) ? 'border-accent text-accent' : 'border-zinc-700 text-zinc-200 hover:border-zinc-500'}`}>
          Try your brand
        </button>
        <span className="min-w-0 truncate text-[11px] text-zinc-500">{isDefaultBrand(brand) ? 'See this site with your name and colours before you buy.' : 'Your choices carry into the site you start or buy.'}</span>
        {!isDefaultBrand(brand) && <button type="button" onClick={() => onChange({})} className="ml-auto min-h-10 shrink-0 px-2 text-[11px] font-mono text-zinc-400 underline cursor-pointer">Reset</button>}
      </div>
      {open && (
        <div className="grid gap-3 px-3 pb-3 sm:grid-cols-2 lg:grid-cols-5">
          <label className="block text-[11px] text-zinc-400">Your business name
            <input value={brand.name || ''} maxLength={40} placeholder={defaultName} onChange={(e) => set({ name: e.target.value })} className="mt-1 min-h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none focus:border-accent" />
          </label>
          <div className="text-[11px] text-zinc-400">Colour
            <div className="mt-1 flex flex-wrap gap-1.5" role="group" aria-label="Colour">
              {BRAND_SWATCHES.map((s) => (
                <button key={s.id} type="button" aria-label={s.label} aria-pressed={brand.accent === s.accent} title={s.label} onClick={() => set({ accent: s.accent, accent2: s.accent2 })}
                  className={`h-10 w-10 cursor-pointer rounded-full border-2 transition ${brand.accent === s.accent ? 'border-white' : 'border-zinc-700 hover:border-zinc-400'}`} style={{ background: `linear-gradient(135deg, ${s.accent} 55%, ${s.accent2} 55%)` }} />
              ))}
            </div>
          </div>
          <label className="block text-[11px] text-zinc-400">Fonts
            <select value={brand.fontPair || ''} onChange={(e) => set({ fontPair: e.target.value || undefined })} className="mt-1 min-h-10 w-full rounded-lg border border-zinc-700 bg-zinc-900 px-2 text-sm text-zinc-100">
              <option value="">As designed</option>
              {FONT_PAIRS.map((f) => <option key={f.id} value={f.id}>{f.label}</option>)}
            </select>
          </label>
          <div className="text-[11px] text-zinc-400">Layout
            <div className="mt-1 grid grid-cols-2 gap-1.5" role="group" aria-label="Layout">
              {BRAND_LAYOUTS.map((l) => <button key={l.id} type="button" aria-pressed={brand.layout === l.id} onClick={() => set({ layout: brand.layout === l.id ? undefined : l.id })} className={`${chip} ${brand.layout === l.id ? 'border-accent text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}>{l.label}</button>)}
            </div>
          </div>
          <div className="text-[11px] text-zinc-400">Corners
            <div className="mt-1 flex gap-1.5" role="group" aria-label="Corners">
              {BRAND_RADII.map((r) => <button key={r.id} type="button" aria-pressed={brand.radius === r.id} onClick={() => set({ radius: brand.radius === r.id ? undefined : r.id })} className={`${chip} flex-1 ${brand.radius === r.id ? 'border-accent text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}>{r.label}</button>)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
