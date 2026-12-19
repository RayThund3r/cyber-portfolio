// src/components/art/studio/PremiumStudio.tsx: the studio's Premium tools, shown inside the Export menu.
//   Print-ready PDF  (built on the server: needs a pass)   Social pack (zip of every common size)   Brand kits (colours, fonts, logo)
// The social pack and brand kits run in the browser and ask the server first ("check"), so they are a convenience gate; the print file is the real lock.
'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import Portal from '@/components/ui/Portal';
import PremiumDialog from '@/components/premium/PremiumDialog';
import { premiumPost } from '@/components/premium/usePremium';
import type { Feature } from '@/lib/premium/plans';
import { FONTS, type Doc } from '@/lib/designStudio/model';
import { PAPER_SIZES, SOCIAL_SIZES, MAX_PIXELS, applyKit, cleanKits, kitFromDoc, paperOf, placeRect, printPlan, type BrandKit } from '@/lib/premium/studioTools';
import { makeZipStore, zipName } from '@/lib/premium/zipStore';

const field = 'w-full min-h-11 rounded-lg border border-white/10 bg-zinc-950 px-3 py-2 text-base text-zinc-100 focus:border-cyan-400 focus:outline-none sm:text-sm';
const btn = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-200 hover:border-cyan-400/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
const solid = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-cyan-400 px-4 text-sm font-semibold text-black hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-40';
const KITS_KEY = 'sys_brand_kits';

export interface PremiumStudioProps {
  doc: Doc;
  render: (scale: number, transparent?: boolean) => Promise<HTMLCanvasElement | null>;
  fileName: (ext?: string) => string;
  apply: (d: Doc) => void;
  addLogo: (f: File) => void;
  say: (m: string) => void;
  onDone: () => void;
}
type Tool = 'print' | 'social' | 'kits' | null;

const canvasOf = (w: number, h: number) => { const c = document.createElement('canvas'); c.width = Math.max(1, Math.round(w)); c.height = Math.max(1, Math.round(h)); return c; };
const toBlob = (c: HTMLCanvasElement, type: string, q: number) => new Promise<Blob | null>((res) => c.toBlob(res, type, q));
const toDataUrl = (b: Blob) => new Promise<string>((res, rej) => { const r = new FileReader(); r.onload = () => res(String(r.result)); r.onerror = () => rej(new Error('read')); r.readAsDataURL(b); });
/** Render the design at (about) the scale wanted, but never beyond what a phone canvas can hold. */
async function renderCapped(render: PremiumStudioProps['render'], doc: Doc, want: number, transparent = false) {
  const k = Math.min(want, Math.sqrt(MAX_PIXELS / (doc.w * doc.h)), 4);
  return { canvas: await render(k, transparent), k };
}

export default function PremiumStudio(props: PremiumStudioProps) {
  const [tool, setTool] = useState<Tool>(null);
  const [upsell, setUpsell] = useState<Feature | null>(null);
  const [limits, setLimits] = useState<{ brandKits: number }>({ brandKits: 0 });
  const [checking, setChecking] = useState<Tool>(null);

  const open = async (t: Exclude<Tool, null>) => {
    const feature: Feature = t === 'print' ? 'print' : t === 'social' ? 'social' : 'brandkit';
    setChecking(t);
    try {
      const r = await premiumPost<{ ok: boolean; limits: { brandKits: number } }>({ action: 'check', feature });
      setLimits(r.limits);
      if (r.ok) setTool(t); else setUpsell(feature);
    } catch (e) { props.say(e instanceof Error ? e.message : 'Could not check your access. Try again.'); }
    finally { setChecking(null); }
  };

  return (
    <div className="space-y-2 border-t border-white/10 pt-3">
      <div className="flex items-center gap-1.5 text-xs text-cyan-300"><Icon name="star" size={13} />Premium tools</div>
      <button type="button" className={`${btn} w-full justify-start`} disabled={!!checking} onClick={() => open('print')}>Print-ready PDF</button>
      <button type="button" className={`${btn} w-full justify-start`} disabled={!!checking} onClick={() => open('social')}>Social pack (all sizes)</button>
      <button type="button" className={`${btn} w-full justify-start`} disabled={!!checking} onClick={() => open('kits')}>Brand kits</button>
      {tool && <Shell title={tool === 'print' ? 'Print-ready PDF' : tool === 'social' ? 'Social pack' : 'Brand kits'} onClose={() => setTool(null)}>
        {tool === 'print' && <PrintTool {...props} onNeed={() => { setTool(null); setUpsell('print'); }} onDone={() => { setTool(null); props.onDone(); }} />}
        {tool === 'social' && <SocialTool {...props} onDone={() => { setTool(null); props.onDone(); }} />}
        {tool === 'kits' && <KitsTool {...props} max={limits.brandKits} onDone={() => { setTool(null); props.onDone(); }} />}
      </Shell>}
      {upsell && <PremiumDialog open scope="studio" focus={upsell} onClose={() => setUpsell(null)} onChanged={() => { const f = upsell; setUpsell(null); if (f) void open(f === 'print' ? 'print' : f === 'social' ? 'social' : 'kits'); }} />}
    </div>
  );
}

function Shell({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const id = useId(); const ref = useRef<HTMLButtonElement>(null);
  const cb = useRef(onClose); cb.current = onClose;
  useEffect(() => { ref.current?.focus(); const k = (e: KeyboardEvent) => { if (e.key === 'Escape') cb.current(); }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k); }, []);
  return (
    <Portal>
      <div className="fixed inset-0 z-[96] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div role="dialog" aria-modal="true" aria-labelledby={id} className="max-h-[94dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-white/10 bg-zinc-900 p-5 text-zinc-100 shadow-2xl sm:rounded-2xl">
          <div className="mb-3 flex items-center justify-between"><h2 id={id} className="text-lg font-bold">{title}</h2><button ref={ref} autoFocus type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10"><Icon name="close" size={18} /></button></div>
          {children}
        </div>
      </div>
    </Portal>
  );
}

/** Puts the rendered design on a w x h canvas. fill = covers (crops), fit = fits inside and the rest takes the design's corner colour. */
function compose(src: HTMLCanvasElement, w: number, h: number, mode: 'fill' | 'fit', clip?: { x: number; y: number; w: number; h: number }) {
  const out = canvasOf(w, h); const x = out.getContext('2d'); if (!x) return out;
  if (mode === 'fit') { const px = src.getContext('2d')?.getImageData(0, 0, 1, 1).data; x.fillStyle = px ? `rgb(${px[0]},${px[1]},${px[2]})` : '#000'; x.fillRect(0, 0, w, h); }
  const area = clip ?? { x: 0, y: 0, w, h };
  const r = placeRect(src.width, src.height, area.w, area.h, mode);
  x.save(); x.beginPath(); x.rect(area.x, area.y, area.w, area.h); x.clip(); x.imageSmoothingQuality = 'high';
  x.drawImage(src, area.x + r.x, area.y + r.y, r.w, r.h); x.restore();
  return out;
}

/** Extends the edge pixels outward to make the bleed (the printer trims it off). */
function stretchBleed(c: HTMLCanvasElement, b: number) {
  if (b <= 0) return; const x = c.getContext('2d'); if (!x) return; const w = c.width, h = c.height, iw = w - 2 * b, ih = h - 2 * b;
  x.drawImage(c, b, b, iw, 1, b, 0, iw, b); x.drawImage(c, b, b + ih - 1, iw, 1, b, b + ih, iw, b);
  x.drawImage(c, b, b, 1, ih, 0, b, b, ih); x.drawImage(c, b + iw - 1, b, 1, ih, b + iw, b, b, ih);
  x.drawImage(c, b, b, 1, 1, 0, 0, b, b); x.drawImage(c, b + iw - 1, b, 1, 1, b + iw, 0, b, b);
  x.drawImage(c, b, b + ih - 1, 1, 1, 0, b + ih, b, b); x.drawImage(c, b + iw - 1, b + ih - 1, 1, 1, b + iw, b + ih, b, b);
}

function save(blob: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); }

/* ───────── print-ready PDF ───────── */
function PrintTool({ doc, render, fileName, say, onNeed, onDone }: PremiumStudioProps & { onNeed: () => void }) {
  const [paper, setPaper] = useState(doc.w >= 1000 && doc.h >= 1400 ? 'a5' : 'a4');
  const [land, setLand] = useState(doc.w > doc.h * 1.05);
  const [bleed, setBleed] = useState(3);
  const [marks, setMarks] = useState(true);
  const [fit, setFit] = useState<'fill' | 'fit'>('fill');
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState('');
  const plan = printPlan({ docW: doc.w, docH: doc.h, paper: paperOf(paper), landscape: land, bleedMm: bleed, fit });
  const hasPhoto = doc.layers.some((l) => l.kind === 'image' && !l.hidden);

  const go = async () => {
    setBusy(true); setErr('');
    try {
      const want = fit === 'fill' ? Math.max(plan.trimWpx / doc.w, plan.trimHpx / doc.h) : Math.min(plan.trimWpx / doc.w, plan.trimHpx / doc.h);
      const { canvas: base } = await renderCapped(render, doc, want);
      if (!base) throw new Error('Could not draw the design.');
      const art = compose(base, plan.artWpx, plan.artHpx, fit, { x: plan.bleedPx, y: plan.bleedPx, w: plan.trimWpx, h: plan.trimHpx });
      stretchBleed(art, plan.bleedPx);
      let blob: Blob | null = null;
      for (const q of [0.92, 0.82, 0.7]) { blob = await toBlob(art, 'image/jpeg', q); if (blob && blob.size <= 9_400_000) break; }
      if (!blob || blob.size > 9_400_000) throw new Error('The picture is too large to send. Choose a smaller paper size.');
      const r = await fetch('/api/premium?a=print', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'print', image: await toDataUrl(blob), trimWmm: plan.trimWmm, trimHmm: plan.trimHmm, bleedMm: plan.bleedMm, marks, title: doc.title }) });
      if (r.status === 402) { onNeed(); return; }
      if (!r.ok) throw new Error((await r.json().catch(() => ({})))?.error || 'The print file could not be made.');
      save(await r.blob(), fileName('pdf').replace(/\.pdf$/, '-print.pdf')); say('Print file saved. Send it to your print shop.'); onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(false); }
  };

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-zinc-400">A PDF with real paper size, bleed and crop marks: the file a print shop asks for.</p>
      <label className="block text-xs text-zinc-300">Paper
        <select className={`${field} mt-1`} value={paper} onChange={(e) => setPaper(e.target.value)}>{PAPER_SIZES.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}</select></label>
      <div className="flex gap-2" role="group" aria-label="Direction">{([[false, 'Upright'], [true, 'Sideways']] as const).map(([v, n]) => <button key={n} type="button" aria-pressed={land === v} onClick={() => setLand(v)} className={`${btn} flex-1 ${land === v ? '!border-cyan-400 !text-cyan-300' : ''}`}>{n}</button>)}</div>
      <label className="block text-xs text-zinc-300">Bleed
        <select className={`${field} mt-1`} value={bleed} onChange={(e) => setBleed(Number(e.target.value))}><option value={0}>None</option><option value={3}>3 mm (most printers)</option><option value={5}>5 mm</option></select></label>
      <div className="flex gap-2" role="group" aria-label="When the shape differs">{([['fill', 'Fill the page'], ['fit', 'Keep everything']] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={fit === v} onClick={() => setFit(v)} className={`${btn} flex-1 !px-2 text-xs ${fit === v ? '!border-cyan-400 !text-cyan-300' : ''}`}>{n}</button>)}</div>
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-3 text-xs text-zinc-300"><span>Crop marks</span><input type="checkbox" className="h-5 w-5 accent-cyan-400" checked={marks} onChange={(e) => setMarks(e.target.checked)} /></label>
      <div className="rounded-lg bg-zinc-950 p-3 text-xs leading-relaxed text-zinc-400">
        <div>Finished size {plan.trimWmm} x {plan.trimHmm} mm{plan.bleedMm ? `, file ${plan.trimWmm + 2 * plan.bleedMm} x ${plan.trimHmm + 2 * plan.bleedMm} mm with bleed` : ''}.</div>
        <div>Print file about {plan.dpi} dpi.</div>
        {plan.shapeDiffers && <div className="mt-1 text-amber-200">{fit === 'fill' ? 'This design has a different shape from the paper, so the edges are cropped.' : 'This design has a different shape from the paper, so there are bars of colour at the sides.'}</div>}
        {plan.designDpi < 150 && <div className="mt-1 text-amber-200">Your design is {doc.w} px wide, about {plan.designDpi} dpi on this paper. Text and shapes are redrawn sharp{hasPhoto ? ', but photos may look soft' : ''}.</div>}
      </div>
      {err && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">{err}</p>}
      <button type="button" className={`${solid} w-full`} disabled={busy} onClick={go}>{busy ? 'Making your PDF…' : 'Make print-ready PDF'}</button>
    </div>
  );
}

/* ───────── social pack ───────── */
function SocialTool({ doc, render, fileName, say, onDone }: PremiumStudioProps) {
  const [on, setOn] = useState<string[]>(SOCIAL_SIZES.map((s) => s.id));
  const [fit, setFit] = useState<'fill' | 'fit'>('fill');
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const go = async () => {
    setErr(''); const picked = SOCIAL_SIZES.filter((s) => on.includes(s.id)); const files: Array<{ name: string; data: Uint8Array }> = [];
    try {
      for (let i = 0; i < picked.length; i++) {
        const s = picked[i]; setBusy(`Making ${i + 1} of ${picked.length}…`);
        const want = fit === 'fill' ? Math.max(s.w / doc.w, s.h / doc.h) : Math.min(s.w / doc.w, s.h / doc.h);
        const { canvas: base } = await renderCapped(render, doc, want, !!doc.transparent);
        if (!base) throw new Error('Could not draw the design.');
        const png = !!doc.transparent; const out = compose(base, s.w, s.h, fit);
        const blob = await toBlob(out, png ? 'image/png' : 'image/jpeg', 0.92); if (!blob) throw new Error('Could not save a picture.');
        files.push({ name: `${zipName(s.id)}-${s.w}x${s.h}.${png ? 'png' : 'jpg'}`, data: new Uint8Array(await blob.arrayBuffer()) });
        await new Promise((r) => setTimeout(r, 0));
      }
      save(new Blob([makeZipStore(files) as BlobPart], { type: 'application/zip' }), fileName('zip').replace(/\.zip$/, '-social.zip')); say(`Social pack saved: ${files.length} pictures.`); onDone();
    } catch (e) { setErr(e instanceof Error ? e.message : 'Something went wrong.'); } finally { setBusy(''); }
  };
  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-zinc-400">Your design in every common social size, in one zip.</p>
      <ul className="space-y-1">{SOCIAL_SIZES.map((s) => <li key={s.id}><label className="flex min-h-11 cursor-pointer items-center gap-3 text-xs text-zinc-300"><input type="checkbox" className="h-5 w-5 accent-cyan-400" checked={on.includes(s.id)} onChange={() => setOn(on.includes(s.id) ? on.filter((x) => x !== s.id) : [...on, s.id])} /><span className="flex-1">{s.name}</span><span className="font-mono text-zinc-500">{s.w} x {s.h}</span></label></li>)}</ul>
      <div className="flex gap-2" role="group" aria-label="When the shape differs">{([['fill', 'Fill (crop edges)'], ['fit', 'Keep everything']] as const).map(([v, n]) => <button key={v} type="button" aria-pressed={fit === v} onClick={() => setFit(v)} className={`${btn} flex-1 !px-2 text-xs ${fit === v ? '!border-cyan-400 !text-cyan-300' : ''}`}>{n}</button>)}</div>
      {err && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200">{err}</p>}
      <button type="button" className={`${solid} w-full`} disabled={!!busy || on.length === 0} onClick={go}>{busy || `Download ${on.length} sizes`}</button>
    </div>
  );
}

/* ───────── brand kits ───────── */
const readKits = (): BrandKit[] => { try { return cleanKits(JSON.parse(localStorage.getItem(KITS_KEY) || '[]'), 20); } catch { return []; } };
const writeKits = (k: BrandKit[]) => { try { localStorage.setItem(KITS_KEY, JSON.stringify(k)); } catch { /* storage full or blocked */ } };
const newId = () => Math.random().toString(36).slice(2, 10);

function KitsTool({ doc, apply, addLogo, say, onDone, max }: PremiumStudioProps & { max: number }) {
  const [kits, setKits] = useState<BrandKit[]>([]); const [sel, setSel] = useState('');
  useEffect(() => { const k = readKits(); setKits(k); setSel(k[0]?.id || ''); }, []);
  const shown = kits.slice(0, Math.max(0, max)); const kit = shown.find((k) => k.id === sel);
  const commit = (next: BrandKit[]) => { setKits(next); writeKits(next); };
  const create = () => { if (shown.length >= max) return; const k: BrandKit = { id: newId(), ...kitFromDoc(doc, `Brand ${shown.length + 1}`) }; commit([...kits, k]); setSel(k.id); };
  const patch = (p: Partial<BrandKit>) => commit(kits.map((k) => (k.id === sel ? { ...k, ...p } : k)));
  const pickLogo = (f: File | undefined) => {
    if (!f || !/^image\/(png|jpeg|webp)$/.test(f.type)) { say('Use a PNG, JPG or WebP logo.'); return; }
    const url = URL.createObjectURL(f); const im = new Image();
    im.onload = () => { URL.revokeObjectURL(url); const k = Math.min(1, 512 / Math.max(im.naturalWidth, im.naturalHeight)); const c = canvasOf(im.naturalWidth * k, im.naturalHeight * k); c.getContext('2d')?.drawImage(im, 0, 0, c.width, c.height); const d = c.toDataURL('image/png'); if (d.length > 390_000) { say('That logo is too detailed. Try a simpler or smaller one.'); return; } patch({ logo: d }); };
    im.onerror = () => { URL.revokeObjectURL(url); say('That picture could not be read.'); }; im.src = url;
  };
  const logoFile = async (d: string) => { const b = await (await fetch(d)).blob(); return new File([b], 'logo.png', { type: b.type }); };

  return (
    <div className="space-y-3 text-sm">
      <p className="text-xs text-zinc-400">Save your colours, fonts and logo once, then put them on any design in one tap. You can keep {max} kits.</p>
      <div className="flex flex-wrap gap-2">{shown.map((k) => <button key={k.id} type="button" aria-pressed={sel === k.id} onClick={() => setSel(k.id)} className={`${btn} !px-3 ${sel === k.id ? '!border-cyan-400 !text-cyan-300' : ''}`}><span className="flex">{[k.bg, k.ink, k.accent].map((c, i) => <span key={i} className="-ml-1 h-4 w-4 rounded-full border border-white/30 first:ml-0" style={{ background: c }} />)}</span>{k.name}</button>)}
        {shown.length < max && <button type="button" className={btn} onClick={create}>New kit from this design</button>}</div>
      {shown.length === 0 && <p className="rounded-lg bg-zinc-950 p-3 text-xs text-zinc-400">No kits yet. Make one from the colours and fonts of the design you have open.</p>}
      {kit && (
        <div className="space-y-3 rounded-lg border border-white/10 p-3">
          <label className="block text-xs text-zinc-300">Name<input className={`${field} mt-1`} maxLength={30} value={kit.name} onChange={(e) => patch({ name: e.target.value })} /></label>
          <div className="grid grid-cols-4 gap-2">{(['bg', 'ink', 'accent', 'soft'] as const).map((r) => <label key={r} className="text-center text-[11px] text-zinc-400">{r === 'bg' ? 'Back' : r === 'ink' ? 'Text' : r === 'accent' ? 'Accent' : 'Soft'}<input type="color" aria-label={`${r} colour`} className="mt-1 h-11 w-full cursor-pointer rounded-lg border border-white/10 bg-transparent" value={kit[r]} onChange={(e) => patch({ [r]: e.target.value } as Partial<BrandKit>)} /></label>)}</div>
          <div className="grid grid-cols-2 gap-2">{(['head', 'body'] as const).map((r) => <label key={r} className="block text-xs text-zinc-300">{r === 'head' ? 'Heading font' : 'Body font'}<select className={`${field} mt-1`} value={kit[r]} onChange={(e) => patch({ [r]: e.target.value } as Partial<BrandKit>)}>{Object.entries(FONTS).map(([id, f]) => <option key={id} value={id}>{f.name}</option>)}</select></label>)}</div>
          <div className="flex items-center gap-3 text-xs text-zinc-300">
            {kit.logo ? <img src={kit.logo} alt="Your logo" className="h-11 w-11 rounded bg-white/10 object-contain" /> : <span className="flex h-11 w-11 items-center justify-center rounded bg-white/5 text-zinc-500">Logo</span>}
            <label className={`${btn} cursor-pointer`}>{kit.logo ? 'Change logo' : 'Add logo'}<input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => { pickLogo(e.target.files?.[0]); e.target.value = ''; }} /></label>
            {kit.logo && <button type="button" className={btn} onClick={async () => { addLogo(await logoFile(kit.logo!)); say('Logo added to your design.'); }}>Put on design</button>}
          </div>
          <div className="flex gap-2"><button type="button" className={`${solid} flex-1`} onClick={() => { apply(applyKit(doc, kit)); say(`${kit.name} applied. You can undo it.`); onDone(); }}>Apply to this design</button>
            <button type="button" className={btn} onClick={() => { if (window.confirm(`Delete the kit "${kit.name}"?`)) { const next = kits.filter((k) => k.id !== kit.id); commit(next); setSel(next[0]?.id || ''); } }}>Delete</button></div>
        </div>
      )}
    </div>
  );
}
