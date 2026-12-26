// src/components/art/studio/ColourManager.tsx: the studio's colour toolbox. Plain-language, every part folded away until opened:
// a mixer, colours that go together, shades, a contrast checker that can fix itself, a colour-blind preview, a palette lifted from a photo,
// and "swap this colour everywhere". The maths lives in lib/designStudio/colorTools.ts (tested); this file is only the screen.
'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { colorOf, type Doc, type Layer, type Palette } from '@/lib/designStudio/model';
import {
  HARMONIES, VISIONS, bestText, colourName, contrast, docColours, extractPalette, fixContrast, grade, harmony, hexToHsl, hexToRgb, hslToHex, looksSame, normHex, pushRecent, ramp, replaceColour,
  rgbToHex, type Harmony, type Vision,
} from '@/lib/designStudio/colorTools';

const btn = 'inline-flex min-h-9 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-zinc-200 transition hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
const safe = <T,>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };

interface Props {
  doc: Doc; pal: Palette; layer: Layer | null; imgs: Map<string, HTMLImageElement>;
  /** put a colour on the selected item (or the background when nothing is selected) */
  apply: (hex: string) => void; setDoc: (d: Doc) => void; say: (m: string) => void;
  brand: string[]; saveBrand: (hex: string) => void;
  vision: Vision | null; setVision: (v: Vision | null) => void;
  /** the Simple view: the mixer and the contrast check only */
  simple?: boolean;
}

function Dot({ hex, label, on, pick }: { hex: string; label?: string; on?: boolean; pick: (h: string) => void }) {
  return <button type="button" title={label ?? hex} aria-label={`${label ?? colourName(hex)} ${hex}`} aria-pressed={on} onClick={() => pick(hex)} className={`h-9 w-9 shrink-0 cursor-pointer rounded-full border-2 ${on ? 'border-accent' : 'border-white/20'}`} style={{ background: hex }} />;
}
function Part({ title, hint, children, open }: { title: string; hint?: string; children: React.ReactNode; open?: boolean }) {
  return <details open={open} className="group rounded-xl border border-white/10 [&_summary::-webkit-details-marker]:hidden">
    <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-2 px-3 text-xs font-semibold text-zinc-200"><span>{title}{hint && <span className="ml-2 font-normal text-zinc-500">{hint}</span>}</span><Icon name="arrowUp" size={14} className="rotate-180 transition group-open:rotate-0" /></summary>
    <div className="space-y-3 border-t border-white/10 p-3">{children}</div></details>;
}

export default function ColourManager({ doc, pal, layer, imgs, apply, setDoc, say, brand, saveBrand, vision, setVision, simple }: Props) {
  const startHex = (layer ? normHex(colorOf(layer.fill, pal)) : null) ?? normHex(pal.accent) ?? '#22d3ee';
  const [base, setBase] = useState(startHex); const [hexText, setHexText] = useState(startHex);
  const [kind, setKind] = useState<Harmony>('complementary');
  const [recent, setRecent] = useState<string[]>(() => safe(() => JSON.parse(localStorage.getItem('studio_recent') || '[]') as string[], []));
  const [photoCols, setPhotoCols] = useState<string[]>([]);
  const [from, setFrom] = useState<string | null>(null); const [to, setTo] = useState('#ffffff');
  // follow the selection, so the toolbox always starts from the colour you are looking at
  useEffect(() => { const h = (layer ? normHex(colorOf(layer.fill, pal)) : null); if (h) { setBase(h); setHexText(h); } }, [layer?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  const choose = (h: string) => { const n = normHex(h); if (!n) return; setBase(n); setHexText(n); };
  const use = (h: string) => { const n = normHex(h); if (!n) return; apply(n); const r = pushRecent(recent, n); setRecent(r); safe(() => localStorage.setItem('studio_recent', JSON.stringify(r)), undefined); };
  const [hh, ss, ll] = hexToHsl(base); const rgb = hexToRgb(base);
  const target = layer ? 'the selected item' : 'the background';

  // contrast: the text colour against the background it sits on
  const fg = layer && layer.kind === 'text' ? normHex(colorOf(layer.fill, pal)) ?? pal.ink : base; const bg = normHex(doc.bgColor || pal.bg) ?? '#000000';
  const ratio = contrast(fg, bg); const gr = grade(ratio);
  const cols = useMemo(() => docColours(doc), [doc]);
  const blind = useMemo(() => { if (!vision) return []; const out: string[] = []; const a = cols.slice(0, 8); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if (looksSame(a[i].hex, a[j].hex, vision)) out.push(`${colourName(a[i].hex)} and ${colourName(a[j].hex)}`); return out.slice(0, 4); }, [cols, vision]);

  const fromPhoto = () => {
    const l = layer?.kind === 'image' ? layer : doc.layers.find((x) => x.kind === 'image'); const im = l?.img ? imgs.get(l.img) : undefined;
    if (!im) { say('Add a photo first, then I can lift its colours.'); return; }
    try { const c = document.createElement('canvas'); const s = 64 / Math.max(im.naturalWidth || 64, im.naturalHeight || 64); c.width = Math.max(1, Math.round((im.naturalWidth || 64) * s)); c.height = Math.max(1, Math.round((im.naturalHeight || 64) * s)); const x = c.getContext('2d'); if (!x) return; x.drawImage(im, 0, 0, c.width, c.height); setPhotoCols(extractPalette(x.getImageData(0, 0, c.width, c.height).data, 6)); }
    catch { say('That photo cannot be read for colours.'); }
  };
  const swap = () => { if (!from) return; const r = replaceColour(doc, from, to); if (!r.changed) { say('Nothing to change.'); return; } setDoc(r.doc); say(`Changed ${r.changed} ${r.changed === 1 ? 'item' : 'items'}.`); setFrom(null); };

  return (
    <div className="space-y-3" aria-label="Colour toolbox">
      <div className="flex items-center gap-3 rounded-xl border border-white/10 p-3">
        <span className="h-12 w-12 shrink-0 rounded-xl border border-white/20" style={{ background: base }} aria-hidden />
        <div className="min-w-0 flex-1"><div className="truncate text-sm font-semibold capitalize text-white">{colourName(base)}</div>
          <div className="text-xs tabular-nums text-zinc-500">{base} &middot; {rgb.join(', ')}</div></div>
        <button type="button" className={btn} onClick={() => use(base)}>Use on {layer ? 'item' : 'background'}</button>
      </div>

      <Part title="Mix a colour" open>
        <label className="block text-xs text-zinc-400">Hex code
          <input value={hexText} onChange={(e) => { setHexText(e.target.value); const n = normHex(e.target.value); if (n) setBase(n); }} onBlur={() => setHexText(base)} spellCheck={false} autoCapitalize="none" aria-label="Hex colour code" className="mt-1 h-11 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-white" /></label>
        {([['Shade of colour', hh, 0, 360, (n: number) => hslToHex(n, ss, ll)], ['Strength', ss, 0, 100, (n: number) => hslToHex(hh, n, ll)], ['Lightness', ll, 0, 100, (n: number) => hslToHex(hh, ss, n)]] as [string, number, number, number, (n: number) => string][]).map(([nm, v, lo, hi, f]) => (
          <label key={nm} className="block text-xs text-zinc-400"><span className="flex justify-between"><span>{nm}</span><span className="text-zinc-500">{Math.round(v)}</span></span>
            <input type="range" min={lo} max={hi} step={1} value={Math.round(v)} onChange={(e) => choose(f(Number(e.target.value)))} className="mt-1 h-8 w-full cursor-pointer accent-cyan-400" /></label>))}
        <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => { saveBrand(base); say('Saved to your colours.'); }}><Icon name="plus" size={14} /> Save to my colours</button>
          <button type="button" className={btn} onClick={() => { void navigator.clipboard?.writeText(base).then(() => say('Copied.'), () => say(base)); }}><Icon name="copy" size={14} /> Copy code</button>
        </div>
        {recent.length > 0 && <div><div className="mb-1 text-xs text-zinc-500">Recent</div><div className="flex flex-wrap gap-1.5">{recent.map((h) => <Dot key={h} hex={h} on={h === base} pick={choose} />)}</div></div>}
        {brand.length > 0 && <div><div className="mb-1 text-xs text-zinc-500">My colours</div><div className="flex flex-wrap gap-1.5">{brand.map((h) => <Dot key={h} hex={h} on={h === base} pick={choose} />)}</div></div>}
      </Part>

      {!simple && <>
      <Part title="Colours that go together" hint="harmonies">
        <div className="flex flex-wrap gap-1.5">{HARMONIES.map((h) => <button key={h.id} type="button" aria-pressed={kind === h.id} title={h.hint} onClick={() => setKind(h.id)} className={`${btn} ${kind === h.id ? '!border-accent !text-accent' : ''}`}>{h.name}</button>)}</div>
        <p className="text-xs text-zinc-500">{HARMONIES.find((h) => h.id === kind)?.hint}</p>
        <div className="flex flex-wrap gap-1.5">{harmony(base, kind).map((h, i) => <Dot key={h + i} hex={h} on={h === base} pick={choose} />)}</div>
        <button type="button" className={btn} onClick={() => { harmony(base, kind).slice(0, 6).forEach((h) => saveBrand(h)); say('Saved these to your colours.'); }}>Save all to my colours</button>
      </Part>

      <Part title="Lighter and darker" hint="shades">
        <div className="flex flex-wrap gap-1.5">{ramp(base, 9).map((h, i) => <Dot key={h + i} hex={h} on={h === base} pick={choose} />)}</div>
        <p className="text-xs text-zinc-500">Tap one to mix from it, then press Use.</p>
      </Part>

      </>}

      <Part title="Can people read it?" hint="contrast">
        <div className="rounded-xl p-3 text-center" style={{ background: bg, color: fg }}><div className="text-xl font-bold">Sample text</div><div className="text-xs">{layer && layer.kind === 'text' ? 'Your selected text on the background' : 'The chosen colour on the background'}</div></div>
        <div className="flex items-center justify-between text-xs"><span className="text-zinc-300">Contrast {ratio.toFixed(1)} to 1</span><span className={`rounded-full px-2.5 py-1 font-semibold ${gr === 'Too low' ? 'bg-rose-500/20 text-rose-300' : gr === 'Large text only' ? 'bg-amber-500/20 text-amber-300' : 'bg-emerald-500/20 text-emerald-300'}`}>{gr}</span></div>
        {gr !== 'AA' && gr !== 'AAA' && layer && <div className="flex flex-wrap gap-2">
          <button type="button" className={btn} onClick={() => { apply(fixContrast(fg, bg)); }}>Fix the text colour</button>
          <button type="button" className={btn} onClick={() => { apply(bestText(bg)); }}>Use {bestText(bg) === '#ffffff' ? 'white' : 'black'}</button></div>}
        <p className="text-xs text-zinc-500">{layer ? '4.5 or more is easy to read. Large headlines only need 3.' : 'Select a text item to check and fix its colour. 4.5 or more is easy to read.'}</p>
      </Part>

      {!simple && <>
      <Part title="How colour-blind people see it" hint="preview">
        <div className="flex flex-wrap gap-1.5"><button type="button" aria-pressed={!vision} onClick={() => setVision(null)} className={`${btn} ${!vision ? '!border-accent !text-accent' : ''}`}>Normal</button>
          {VISIONS.map((v) => <button key={v.id} type="button" aria-pressed={vision === v.id} title={v.hint} onClick={() => setVision(v.id)} className={`${btn} ${vision === v.id ? '!border-accent !text-accent' : ''}`}>{v.name}</button>)}</div>
        {vision && <p className="text-xs text-zinc-400">{VISIONS.find((v) => v.id === vision)?.hint}. The picture above now shows it this way. Nothing is changed in your design.</p>}
        {vision && (blind.length ? <p role="status" className="rounded-lg bg-amber-500/10 p-2 text-xs text-amber-200">These pairs look the same: {blind.join('; ')}. Make one lighter or darker.</p> : <p className="text-xs text-emerald-300">Your main colours still look different from each other.</p>)}
      </Part>

      <Part title="Colours from a photo">
        <button type="button" className={btn} onClick={fromPhoto}>Lift colours from my photo</button>
        {photoCols.length > 0 && <div className="flex flex-wrap gap-1.5">{photoCols.map((h) => <Dot key={h} hex={h} on={h === base} pick={choose} />)}</div>}
        {photoCols.length > 0 && <button type="button" className={btn} onClick={() => { photoCols.forEach((h) => saveBrand(h)); say('Saved to your colours.'); }}>Save them to my colours</button>}
      </Part>

      <Part title="Colours in this design" hint={`${cols.length}`}>
        {cols.length === 0 ? <p className="text-xs text-zinc-500">Nothing yet.</p> : <>
          <div className="flex flex-wrap gap-1.5">{cols.map((c) => <button key={c.hex} type="button" aria-pressed={from === c.hex} aria-label={`${colourName(c.hex)} ${c.hex}, used ${c.uses} ${c.uses === 1 ? 'time' : 'times'}`} onClick={() => { setFrom(c.hex); choose(c.hex); }} className={`relative h-10 w-10 cursor-pointer rounded-full border-2 ${from === c.hex ? 'border-accent' : 'border-white/20'}`} style={{ background: c.hex }}><span className="absolute -bottom-1 -right-1 rounded-full bg-zinc-900 px-1 text-[10px] text-zinc-300 ring-1 ring-white/15">{c.uses}</span></button>)}</div>
          {from ? <div className="flex flex-wrap items-center gap-2 text-xs text-zinc-300"><span>Change every</span><span className="h-5 w-5 rounded-full border border-white/20" style={{ background: from }} /><span>to</span>
            <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-white/20" style={{ background: to }}><span className="sr-only">New colour</span><input type="color" value={to} onChange={(e) => setTo(rgbToHex(hexToRgb(e.target.value)))} className="absolute inset-0 h-full w-full cursor-pointer opacity-0" /></label>
            <button type="button" className={btn} onClick={() => setTo(base)}>Use the mixer colour</button><button type="button" className={btn} onClick={swap}>Change them</button></div>
            : <p className="text-xs text-zinc-500">Tap a colour to swap it everywhere at once.</p>}</>}
      </Part>
      </>}
    </div>
  );
}
