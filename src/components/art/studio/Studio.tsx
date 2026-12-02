// src/components/art/studio/Studio.tsx — the beginner design studio. Pick a size, pick a look, change the words and colours, and a
// built-in coach explains in plain language what makes the design better. Everything happens in the browser: nothing is uploaded.
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import {
  BG_STYLES, FONTS, FORMATS, ICONS, LOOKS, PALETTES, applyFix, blankDoc, coach, colorOf, formatOf, newId, paletteOf, startDoc,
  type Doc, type FontKey, type Layer, type Paint, type Role, type Tip,
} from '@/lib/designStudio/model';
import { drawDoc, hitTest, layerBox, measure, type Imgs } from './draw';

type Tab = 'looks' | 'add' | 'edit' | 'layers' | 'colours' | 'coach' | 'learn';
const KEY = 'studio_v1';
const safe = <T,>(f: () => T, d: T): T => { try { return f(); } catch { return d; } };
const clamp = (n: number, a: number, b: number) => Math.max(a, Math.min(b, n));
const btn = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-sm text-zinc-200 transition hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
const primary = 'inline-flex min-h-11 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent-strong px-4 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-40';

const LESSONS: { title: string; body: string; tab: Tab }[] = [
  { title: 'One star per design', body: 'Make your main message much bigger than everything else. People decide in two seconds whether to keep reading, so give the eye one place to land.', tab: 'edit' },
  { title: 'Contrast is everything', body: 'Pale text on a pale background disappears, especially on a phone in sunlight. Put light words on dark colours and dark words on light colours.', tab: 'colours' },
  { title: 'Stay with three colours', body: 'One background, one text colour and one accent for the part you want noticed. A ready-made palette already follows this rule.', tab: 'colours' },
  { title: 'Two fonts at most', body: 'Use one bold font for the headline and one plain font for the details. More than two looks messy.', tab: 'edit' },
  { title: 'Empty space is not wasted space', body: 'Crowded designs look cheap. Space around your words makes them look confident and easy to read.', tab: 'coach' },
  { title: 'Say less', body: 'What, when, where and how to reach you. If a sentence does not help one of those, cut it.', tab: 'coach' },
];

function Thumb({ doc, imgs, className = '' }: { doc: Doc; imgs: Imgs; className?: string }) {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const c = ref.current; const x = c?.getContext('2d'); if (!c || !x) return; const W = 240; c.width = W; c.height = Math.round((W * doc.h) / doc.w); x.setTransform(W / doc.w, 0, 0, W / doc.w, 0, 0); drawDoc(x, doc, imgs); }, [doc, imgs]);
  return <canvas ref={ref} className={`block h-auto w-full ${className}`} aria-hidden="true" />;
}

export default function Studio() {
  const [ready, setReady] = useState(false);
  const [stage, setStage] = useState<'format' | 'look' | 'edit'>('format');
  const [fmt, setFmt] = useState('post');
  const [doc, setDocState] = useState<Doc | null>(null);
  const [sel, setSel] = useState<string | null>(null);
  const [tab, setTab] = useState<Tab>('looks');
  const [, force] = useState(0);
  const [note, setNote] = useState('');
  const [saved, setSaved] = useState<Doc | null>(null);
  const [hint, setHint] = useState(true);
  const docRef = useRef<Doc | null>(null);
  const hist = useRef<{ past: Doc[]; future: Doc[]; key: string; t: number }>({ past: [], future: [], key: '', t: 0 });
  const imgs = useRef<Imgs>(new Map());
  const cv = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  const drag = useRef<{ mode: 'move' | 'size'; id: string; sx: number; sy: number; ox: number; oy: number; ow: number; oh: number; os: number } | null>(null);
  const guides = useRef({ x: false, y: false });
  const toast = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState(0);
  const [menu, setMenu] = useState(false);
  const [exp, setExp] = useState<{ type: 'png' | 'jpeg'; scale: 1 | 2 }>({ type: 'png', scale: 1 });

  const say = (m: string) => { setNote(m); if (toast.current) clearTimeout(toast.current); toast.current = setTimeout(() => setNote(''), 2600); };

  // ---- history ------------------------------------------------------------------------------------------------------
  const live = useCallback((d: Doc) => { docRef.current = d; setDocState(d); }, []);
  const set = useCallback((d: Doc, key = '') => {
    const h = hist.current; const now = Date.now();
    if (docRef.current && !(key && key === h.key && now - h.t < 800)) { h.past.push(docRef.current); if (h.past.length > 60) h.past.shift(); }
    h.key = key; h.t = now; h.future = []; live(d);
  }, [live]);
  const undo = () => { const h = hist.current; const p = h.past.pop(); if (p && docRef.current) { h.future.push(docRef.current); h.key = ''; live(p); } };
  const redo = () => { const h = hist.current; const n = h.future.pop(); if (n && docRef.current) { h.past.push(docRef.current); h.key = ''; live(n); } };

  useEffect(() => {
    setReady(true);
    setSaved(safe(() => { const j = JSON.parse(localStorage.getItem(KEY) || 'null'); return j && Array.isArray(j.layers) && j.w > 0 ? (j as Doc) : null; }, null));
    setHint(safe(() => localStorage.getItem('studio_hint') !== '1', true));
  }, []);
  useEffect(() => { if (!doc || stage !== 'edit') return; const t = setTimeout(() => safe(() => localStorage.setItem(KEY, JSON.stringify(doc)), undefined), 600); return () => clearTimeout(t); }, [doc, stage]);

  // the picture is shown as large as the stage allows (fit), times the zoom the person chose
  useEffect(() => {
    const el = stageRef.current; if (!el || !doc) return;
    const f = () => { const r = el.getBoundingClientRect(); const pad = r.width < 640 ? 24 : 56; setFit(Math.max(0.05, Math.min((r.width - pad) / doc.w, (r.height - pad - 60) / doc.h))); };
    f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect();
  }, [doc?.w, doc?.h, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const pal = doc ? paletteOf(doc.palette) : PALETTES[0];
  const layer = doc?.layers.find((l) => l.id === sel) ?? null;
  const report = useMemo(() => (doc && ready ? coach(doc, measure) : null), [doc, ready]);

  // ---- drawing ----------------------------------------------------------------------------------------------------
  const px = useRef(1);
  const paint = useCallback(() => {
    const c = cv.current; const d = docRef.current; const x = c?.getContext('2d'); if (!c || !d || !x) return;
    if (c.width !== d.w || c.height !== d.h) { c.width = d.w; c.height = d.h; }
    const r = c.getBoundingClientRect(); px.current = r.width ? d.w / r.width : 1;
    drawDoc(x, d, imgs.current, { selected: sel, guideX: guides.current.x, guideY: guides.current.y, px: px.current });
  }, [sel]);
  useEffect(() => { paint(); }, [paint, doc, stage]);
  useEffect(() => { const f = () => paint(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [paint]);

  // ---- editing helpers ----------------------------------------------------------------------------------------------
  const patch = (id: string, p: Partial<Layer>, key = '') => { const d = docRef.current; if (d) set({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) }, key ? `${id}:${key}` : ''); };
  const addLayer = (l: Layer) => { const d = docRef.current; if (!d) return; set({ ...d, layers: [...d.layers, l] }); setSel(l.id); setTab('edit'); };
  const remove = () => { const d = docRef.current; if (!d || !sel) return; set({ ...d, layers: d.layers.filter((l) => l.id !== sel) }); setSel(null); };
  const duplicate = () => { const d = docRef.current; const l = layer; if (!d || !l) return; const n = { ...l, id: newId(), x: l.x + d.w * 0.03, y: l.y + d.w * 0.03 }; if (l.img && imgs.current.get(l.img)) { /* share the same picture */ } set({ ...d, layers: [...d.layers, n] }); setSel(n.id); };
  const order = (dir: 1 | -1) => { const d = docRef.current; if (!d || !sel) return; const i = d.layers.findIndex((l) => l.id === sel); const j = clamp(i + dir, 0, d.layers.length - 1); if (i < 0 || i === j) return; const a = [...d.layers]; [a[i], a[j]] = [a[j], a[i]]; set({ ...d, layers: a }); };
  const align = (how: 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!layer || !doc) return; const b = layerBox(layer); const m = Math.min(doc.w, doc.h) * 0.06;
    patch(layer.id, how === 'left' ? { x: m } : how === 'right' ? { x: doc.w - b.w - m } : how === 'centre' ? { x: (doc.w - b.w) / 2 } : how === 'top' ? { y: m } : how === 'bottom' ? { y: doc.h - b.h - m } : { y: (doc.h - b.h) / 2 });
  };
  const moveLayer = (id: string, dir: 1 | -1) => { const d = docRef.current; if (!d) return; const i = d.layers.findIndex((l) => l.id === id); const j = clamp(i + dir, 0, d.layers.length - 1); if (i < 0 || i === j) return; const a = [...d.layers]; [a[i], a[j]] = [a[j], a[i]]; set({ ...d, layers: a }); };
  const layerName = (l: Layer) => (l.kind === 'text' ? (l.text || 'Text').slice(0, 28) : l.kind === 'image' ? 'Photo' : l.kind === 'icon' ? (ICONS[l.icon ?? '']?.name ?? 'Icon') : l.name || (l.kind === 'ellipse' ? 'Circle' : 'Shape'));
  const min = doc ? Math.min(doc.w, doc.h) : 1000;

  const addText = (kind: 'head' | 'sub' | 'small') => {
    const d = docRef.current; if (!d) return; const m = d.w * 0.08;
    const size = Math.round(min * (kind === 'head' ? 0.1 : kind === 'sub' ? 0.05 : 0.036));
    addLayer({ id: newId(), kind: 'text', x: m, y: d.h * 0.4, w: d.w - m * 2, h: size * 1.2, rot: 0, opacity: 1, fill: { role: 'ink' }, text: kind === 'head' ? 'Your headline' : kind === 'sub' ? 'A supporting line' : 'Small details here', font: kind === 'head' ? 'bold' : 'clean', size, bold: kind !== 'small', align: 'left', lh: 1.15 });
    setTimeout(() => textRef.current?.select(), 60);
  };
  const addShape = (kind: 'rect' | 'round' | 'ellipse' | 'line' | 'pill') => {
    const d = docRef.current; if (!d) return; const s = min * 0.3;
    const base = { id: newId(), rot: 0, opacity: 1, fill: { role: 'accent' } as Paint, x: (d.w - s) / 2, y: (d.h - s) / 2 };
    addLayer(kind === 'ellipse' ? { ...base, kind: 'ellipse', w: s, h: s } : kind === 'line' ? { ...base, kind: 'rect', w: s * 1.6, h: Math.max(6, min * 0.008), y: d.h / 2, x: (d.w - s * 1.6) / 2 } : kind === 'pill' ? { ...base, kind: 'rect', w: s * 1.2, h: s * 0.36, radius: 999, name: 'button' } : { ...base, kind: 'rect', w: s, h: s, radius: kind === 'round' ? s * 0.12 : 0 });
  };

  const addIcon = (key: string) => {
    const d = docRef.current; if (!d) return; const s = min * 0.2;
    addLayer({ id: newId(), kind: 'icon', icon: key, x: (d.w - s) / 2, y: (d.h - s) / 2, w: s, h: s, rot: 0, opacity: 1, fill: { role: 'accent' }, name: ICONS[key]?.name });
  };
  const dupLayer = (id: string) => { const d = docRef.current; const l = d?.layers.find((x) => x.id === id); if (!d || !l) return; const c = { ...l, id: newId(), x: l.x + d.w * 0.03, y: l.y + d.h * 0.03 }; set({ ...d, layers: [...d.layers, c] }); setSel(c.id); };
  const delLayer = (id: string) => { const d = docRef.current; if (!d) return; set({ ...d, layers: d.layers.filter((x) => x.id !== id) }); setSel(null); setTab('add'); };

  const loadPhoto = (file: File) => {
    if (!/^image\/(png|jpe?g|webp|gif)$/.test(file.type)) { say('Use a PNG, JPG or WebP photo.'); return; }
    const url = URL.createObjectURL(file); const im = new Image();
    im.onload = () => {
      const d = docRef.current; URL.revokeObjectURL(url); if (!d) return;
      const k = Math.min(1, 1600 / Math.max(im.naturalWidth, im.naturalHeight)); // keep memory small
      const c = document.createElement('canvas'); c.width = Math.round(im.naturalWidth * k); c.height = Math.round(im.naturalHeight * k);
      c.getContext('2d')?.drawImage(im, 0, 0, c.width, c.height);
      const small = new Image(); const key = newId();
      small.onload = () => {
        imgs.current.set(key, small);
        const cur = docRef.current; if (!cur) return;
        const target = cur.layers.find((l) => l.id === sel && l.kind === 'image');
        if (target) set({ ...cur, layers: cur.layers.map((l) => (l.id === target.id ? { ...l, img: key, hasImg: true } : l)) });
        else { const w = cur.w * 0.7, h = w * (c.height / c.width); addLayer({ id: newId(), kind: 'image', x: (cur.w - w) / 2, y: (cur.h - h) / 2, w, h: Math.min(h, cur.h * 0.8), rot: 0, opacity: 1, fill: { role: 'soft' }, img: key, hasImg: true, name: 'photo' }); }
        say('Photo added. Drag it, or drag the cyan dot to resize.'); force((n) => n + 1);
      };
      small.src = c.toDataURL('image/jpeg', 0.88);
    };
    im.onerror = () => { URL.revokeObjectURL(url); say('That file could not be opened as a picture.'); };
    im.src = url;
  };

  // ---- pointer ------------------------------------------------------------------------------------------------------
  const toDoc = (e: React.PointerEvent | React.MouseEvent) => { const c = cv.current!; const r = c.getBoundingClientRect(); return { x: ((e.clientX - r.left) * c.width) / r.width, y: ((e.clientY - r.top) * c.height) / r.height }; };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = docRef.current; if (!d) return; const p = toDoc(e);
    const cur = d.layers.find((l) => l.id === sel);
    if (cur) { const b = layerBox(cur); if (Math.hypot(p.x - (b.x + b.w), p.y - (b.y + b.h)) < 26 * px.current) { hist.current.past.push(d); hist.current.future = []; hist.current.key = ''; drag.current = { mode: 'size', id: cur.id, sx: p.x, sy: p.y, ox: b.x, oy: b.y, ow: b.w, oh: b.h, os: cur.size ?? 0 }; e.currentTarget.setPointerCapture(e.pointerId); return; } }
    const hit = hitTest(d, p.x, p.y);
    if (!hit) { setSel(null); return; }
    setSel(hit.id); setTab('edit'); hist.current.past.push(d); hist.current.future = []; hist.current.key = '';
    drag.current = { mode: 'move', id: hit.id, sx: p.x, sy: p.y, ox: hit.x, oy: hit.y, ow: hit.w, oh: hit.h, os: hit.size ?? 0 };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = drag.current; const d = docRef.current; if (!g || !d) return; const p = toDoc(e); const dx = p.x - g.sx, dy = p.y - g.sy;
    const l = d.layers.find((x) => x.id === g.id); if (!l) return; let next: Layer;
    if (g.mode === 'move') {
      let nx = g.ox + dx, ny = g.oy + dy; const b = layerBox(l); const snap = 12 * px.current;
      guides.current = { x: Math.abs(nx + b.w / 2 - d.w / 2) < snap, y: Math.abs(ny + b.h / 2 - d.h / 2) < snap };
      if (guides.current.x) nx = d.w / 2 - b.w / 2; if (guides.current.y) ny = d.h / 2 - b.h / 2;
      next = { ...l, x: nx, y: ny };
    } else if (l.kind === 'text') { const f = clamp((g.ow + dx) / Math.max(20, g.ow), 0.2, 6); next = { ...l, w: g.ow * f, size: Math.max(8, Math.round(g.os * f)) }; }
    else next = { ...l, w: Math.max(12, g.ow + dx), h: Math.max(12, g.oh + dy) };
    live({ ...d, layers: d.layers.map((x) => (x.id === g.id ? next : x)) });
  };
  const up = () => { drag.current = null; guides.current = { x: false, y: false }; paint(); };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; if (t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName)) return;
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); }
      else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && sel) { e.preventDefault(); duplicate(); }
      else if (e.key === 'Escape') setSel(null);
      else if (e.key === ']' && sel) order(1);
      else if (e.key === '[' && sel) order(-1);
      else if ((e.key === '+' || e.key === '=') && !e.ctrlKey) setZoom((z) => clamp(+(z + 0.25).toFixed(2), 0.5, 3));
      else if (e.key === '-' && !e.ctrlKey) setZoom((z) => clamp(+(z - 0.25).toFixed(2), 0.5, 3));
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); remove(); }
      else if (sel && e.key.startsWith('Arrow')) { e.preventDefault(); const l = docRef.current?.layers.find((x) => x.id === sel); if (!l) return; const s = e.shiftKey ? 20 : 4; patch(sel, { x: l.x + (e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0), y: l.y + (e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0) }, 'nudge'); }
    };
    window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k);
  }); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- looks, palettes, export ----------------------------------------------------------------------------------
  const applyLook = (id: string) => {
    const d = docRef.current; const next = startDoc(d?.formatId ?? fmt, id);
    if (d) { // keep the words the person already typed
      const old = d.layers.filter((l) => l.kind === 'text'); let i = 0; next.layers = next.layers.map((l) => (l.kind === 'text' && old[i] ? { ...l, text: old[i++].text } : l));
      next.title = d.title === 'My design' || LOOKS.some((x) => x.name === d.title) ? next.title : d.title;
    }
    if (d) set(next); else { hist.current = { past: [], future: [], key: '', t: 0 }; live(next); }
    setSel(null); setStage('edit'); setTab('edit'); say('Look applied. You can undo it any time.');
  };
  const begin = (blank = false) => { hist.current = { past: [], future: [], key: '', t: 0 }; imgs.current = new Map(); live(blank ? blankDoc(fmt) : startDoc(fmt, LOOKS[0].id)); setSel(null); setStage('edit'); setTab(blank ? 'add' : 'looks'); };
  const pickPalette = (id: string) => { const d = docRef.current; if (d) set({ ...d, palette: id }); };
  const render = (scale = 1) => { const d = docRef.current; if (!d) return null; const c = document.createElement('canvas'); c.width = Math.round(d.w * scale); c.height = Math.round(d.h * scale); const x = c.getContext('2d'); if (!x) return null; x.scale(scale, scale); drawDoc(x, d, imgs.current); return c; };
  const fileName = (ext = 'png') => `${(doc?.title || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'design'}.${ext}`;
  const download = () => { const c = render(exp.scale); if (!c) return; const mime = exp.type === 'jpeg' ? 'image/jpeg' : 'image/png'; c.toBlob((b) => { if (!b) { say('Could not create the picture.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(exp.type === 'jpeg' ? 'jpg' : 'png'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); setMenu(false); say('Saved to your device.'); }, mime, 0.92); };
  const share = () => { const c = render(); if (!c) return; c.toBlob(async (b) => { if (!b) return; const f = new File([b], fileName(), { type: 'image/png' }); try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: doc?.title }); else download(); } catch { /* cancelled */ } }, 'image/png'); };
  const fix = (t: Tip) => { const d = docRef.current; if (d) { set(applyFix(d, t, measure)); say('Fixed. Check the coach again.'); } };

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  // ================= step 1: size =================
  if (stage === 'format') return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/art" className="text-sm text-zinc-500 hover:text-accent">Back to the gallery</Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Design studio</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">Make a poster, flyer or social post in minutes. Choose a size, start from a look, and the coach tells you how to make it better. Nothing is uploaded and nothing costs money.</p>
      {saved && <button type="button" className={`${primary} mt-6`} onClick={() => { hist.current = { past: [], future: [], key: '', t: 0 }; live(saved); setFmt(saved.formatId); setStage('edit'); setTab('edit'); }}><Icon name="refresh" size={16} /> Continue my last design</button>}
      <h2 className="mt-10 text-sm font-semibold text-zinc-300">What are you making?</h2>
      <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3">
        {FORMATS.map((f) => { const r = f.w / f.h; const bw = r >= 1 ? 56 : 56 * r, bh = r >= 1 ? 56 / r : 56; return (
          <li key={f.id}><button type="button" onClick={() => { setFmt(f.id); setStage('look'); }} className="flex h-full w-full cursor-pointer flex-col items-start gap-3 rounded-2xl border border-white/10 bg-zinc-900/50 p-4 text-left transition hover:border-accent/60">
            <span className="flex h-16 w-full items-center"><span className="block rounded-md border border-accent/60 bg-accent/10" style={{ width: bw, height: bh }} /></span>
            <span><span className="block text-sm font-semibold text-white">{f.name}</span><span className="block text-xs text-zinc-500">{f.hint}</span></span>
          </button></li>); })}
      </ul>
    </div>
  );

  // ================= step 2: look =================
  if (stage === 'look') return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <button type="button" onClick={() => setStage('format')} className="cursor-pointer text-sm text-zinc-500 hover:text-accent">Change size</button>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white sm:text-3xl">Pick a look to start from</h1>
      <p className="mt-2 text-sm text-zinc-400">{formatOf(fmt).name}. You can change every word, colour and shape afterwards.</p>
      <ul className="mt-6 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {LOOKS.map((l) => (
          <li key={l.id}><button type="button" onClick={() => { hist.current = { past: [], future: [], key: '', t: 0 }; imgs.current = new Map(); live(startDoc(fmt, l.id)); setSel(null); setStage('edit'); setTab('edit'); }} className="group w-full cursor-pointer text-left">
            <span className="block overflow-hidden rounded-xl border border-white/10 transition group-hover:border-accent/60"><Thumb doc={startDoc(fmt, l.id)} imgs={imgs.current} /></span>
            <span className="mt-2 block text-sm font-semibold text-zinc-100">{l.name}</span><span className="block text-xs text-zinc-500">{l.note}</span>
          </button></li>
        ))}
      </ul>
      <button type="button" onClick={() => begin(true)} className={`${btn} mt-8`}>Start from a blank page</button>
    </div>
  );

  // ================= step 3: editor =================
  if (!doc) return null;
  const tabs: { id: Tab; label: string; icon: 'layout' | 'layers' | 'plus' | 'pencil' | 'palette' | 'trophy' | 'lightbulb' }[] = [
    { id: 'looks', label: 'Looks', icon: 'layout' }, { id: 'add', label: 'Add', icon: 'plus' }, { id: 'edit', label: 'Edit', icon: 'pencil' }, { id: 'layers', label: 'Layers', icon: 'layers' },
    { id: 'colours', label: 'Colours', icon: 'palette' }, { id: 'coach', label: 'Coach', icon: 'trophy' }, { id: 'learn', label: 'Learn', icon: 'lightbulb' },
  ];
  const swatch = (p: Paint, label: string) => { const c = colorOf(p, pal); const on = !!layer && JSON.stringify(layer.fill) === JSON.stringify(p); return (
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={on} onClick={() => layer && patch(layer.id, { fill: p })} className={`h-9 w-9 cursor-pointer rounded-full border-2 ${on ? 'border-accent' : 'border-white/20'}`} style={{ background: c }} />); };
  const range = (label: string, value: number, lo: number, hi: number, step: number, on: (n: number) => void, key: string, show?: (n: number) => string) => (
    <label className="block text-xs text-zinc-400"><span className="flex justify-between"><span>{label}</span><span className="text-zinc-500">{show ? show(value) : Math.round(value)}</span></span>
      <input type="range" min={lo} max={hi} step={step} value={value} onChange={(e) => on(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-cyan-400" data-key={key} /></label>);
  const roles: Role[] = ['ink', 'accent', 'soft', 'bg'];

  return (
    <div className="flex min-h-[calc(100dvh-3.5rem)] flex-col bg-zinc-950 pb-20 lg:flex-row lg:pb-0">
      <input ref={fileRef} type="file" accept="image/png,image/jpeg,image/webp,image/gif" className="sr-only" aria-label="Choose a photo" onChange={(e) => { const f = e.target.files?.[0]; if (f) loadPhoto(f); e.target.value = ''; }} />

      {/* canvas column */}
      <section className="flex min-h-0 flex-1 flex-col lg:sticky lg:top-0 lg:h-dvh" aria-label="Your design">
        <div className="flex items-center gap-2 border-b border-white/10 px-3 py-2">
          <button type="button" className="min-h-10 shrink-0 cursor-pointer px-1 text-sm text-zinc-500 hover:text-accent" onClick={() => setStage('format')}>New</button>
          <input value={doc.title} onChange={(e) => set({ ...doc, title: e.target.value.slice(0, 50) }, 'title')} aria-label="Design name" className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-sm font-semibold text-white hover:border-white/10 focus:border-accent focus:outline-none" />
          <button type="button" className={`${btn} !min-h-10 !px-3`} onClick={undo} disabled={!hist.current.past.length} aria-label="Undo"><Icon name="undo" size={16} /></button>
          <button type="button" className={`${btn} !min-h-10 !px-3`} onClick={redo} disabled={!hist.current.future.length} aria-label="Redo"><Icon name="undo" size={16} className="-scale-x-100" /></button>
          <div className="relative">
            <button type="button" className={`${primary} !min-h-10`} onClick={() => setMenu((v) => !v)} aria-expanded={menu} aria-haspopup="dialog"><Icon name="download" size={16} /> <span className="max-sm:sr-only">Export</span></button>
            {menu && <div role="dialog" aria-label="Export options" className="absolute right-0 top-12 z-30 w-64 space-y-3 rounded-2xl border border-white/10 bg-zinc-900 p-4 shadow-2xl shadow-black/60">
              <div><div className="mb-1 text-xs text-zinc-400">File type</div><div className="flex gap-1.5">{([['png', 'PNG, sharp'], ['jpeg', 'JPG, small']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={exp.type === k} onClick={() => setExp({ ...exp, type: k })} className={`${btn} flex-1 !px-2 text-xs ${exp.type === k ? '!border-accent !text-accent' : ''}`}>{n}</button>)}</div></div>
              <div><div className="mb-1 text-xs text-zinc-400">Size</div><div className="flex gap-1.5">{([[1, `${doc.w} x ${doc.h}`], [2, `Big ${doc.w * 2}`]] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={exp.scale === k} onClick={() => setExp({ ...exp, scale: k })} className={`${btn} flex-1 !px-2 text-xs ${exp.scale === k ? '!border-accent !text-accent' : ''}`}>{n}</button>)}</div></div>
              <button type="button" className={`${primary} w-full`} onClick={download}><Icon name="download" size={16} /> Download</button>
              <button type="button" className={`${btn} w-full`} onClick={() => { setMenu(false); share(); }}>Share to WhatsApp or other apps</button>
            </div>}
          </div>
        </div>
        <div ref={stageRef} className="relative flex min-h-[50dvh] flex-1 flex-col lg:min-h-0 bg-[#0a0d11] bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:18px_18px]" onPointerDown={(e) => { if (e.target === e.currentTarget) setSel(null); }}>
          <div className="flex min-h-0 flex-1 overflow-auto p-3 sm:p-6" onClick={() => setMenu(false)}>
            <canvas ref={cv} width={doc.w} height={doc.h} role="img" aria-label={`${doc.title}. Tap a part of the design to edit it.`}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={(e) => { const h = hitTest(doc, toDoc(e).x, toDoc(e).y); if (h?.kind === 'text') { setSel(h.id); setTab('edit'); setTimeout(() => textRef.current?.focus(), 50); } }}
              className="m-auto block shrink-0 touch-none rounded-sm shadow-2xl shadow-black/70 ring-1 ring-white/10" style={fit ? { width: Math.round(doc.w * fit * zoom), height: Math.round(doc.h * fit * zoom) } : { width: 'auto', maxHeight: '44vh', aspectRatio: `${doc.w} / ${doc.h}` }} />
          </div>
          {/* floating controls: zoom, and quick actions for the selected item */}
          <div className="pointer-events-none absolute inset-x-0 bottom-2 flex flex-wrap items-center justify-center gap-2 px-2">
            {layer && <div className="pointer-events-auto flex items-center gap-1 rounded-full border border-white/10 bg-zinc-900/90 p-1 shadow-xl backdrop-blur" role="toolbar" aria-label="Selected item">
              <button type="button" aria-label="Duplicate" title="Duplicate (Ctrl+D)" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-zinc-200 hover:bg-white/10" onClick={duplicate}><Icon name="copy" size={16} /></button>
              <button type="button" aria-label="Bring forward" title="Bring forward (])" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-zinc-200 hover:bg-white/10" onClick={() => order(1)}><Icon name="arrowUp" size={16} /></button>
              <button type="button" aria-label="Send back" title="Send back ([)" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-zinc-200 hover:bg-white/10" onClick={() => order(-1)}><Icon name="arrowUp" size={16} className="rotate-180" /></button>
              <button type="button" aria-label="Delete" title="Delete" className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-full text-rose-300 hover:bg-rose-500/15" onClick={remove}><Icon name="trash" size={16} /></button>
            </div>}
            <div className="pointer-events-auto flex items-center gap-0.5 rounded-full border border-white/10 bg-zinc-900/90 p-1 shadow-xl backdrop-blur" role="group" aria-label="Zoom">
              <button type="button" aria-label="Zoom out" className="h-10 w-10 cursor-pointer rounded-full text-lg text-zinc-200 hover:bg-white/10 disabled:opacity-30" disabled={zoom <= 0.5} onClick={() => setZoom((z) => clamp(+(z - 0.25).toFixed(2), 0.5, 3))}>-</button>
              <button type="button" aria-label="Fit to screen" className="h-10 min-w-12 cursor-pointer rounded-full px-2 text-xs tabular-nums text-zinc-300 hover:bg-white/10" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button type="button" aria-label="Zoom in" className="h-10 w-10 cursor-pointer rounded-full text-lg text-zinc-200 hover:bg-white/10 disabled:opacity-30" disabled={zoom >= 3} onClick={() => setZoom((z) => clamp(+(z + 0.25).toFixed(2), 0.5, 3))}>+</button>
            </div>
          </div>
          {note && <div role="status" className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit max-w-[90%] rounded-full bg-zinc-900 px-4 py-2 text-xs text-zinc-100 ring-1 ring-white/15">{note}</div>}
        </div>
        {hint && <p className="flex items-start gap-3 border-t border-white/10 px-4 py-2.5 text-xs text-zinc-400"><span className="flex-1">Tap anything to edit it. Drag to move. Drag the cyan dot to resize.</span><button type="button" className="min-h-8 shrink-0 cursor-pointer text-accent" onClick={() => { setHint(false); safe(() => localStorage.setItem('studio_hint', '1'), undefined); }}>Got it</button></p>}
      </section>

      {/* panel */}
      <aside className="flex w-full flex-col border-t border-white/10 lg:h-dvh lg:w-[22rem] lg:shrink-0 lg:border-l lg:border-t-0" aria-label="Design tools">
        <div role="tablist" aria-label="Tools" className="flex shrink-0 overflow-x-auto border-b border-white/10">
          {tabs.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex min-h-12 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 px-2 text-[11px] transition ${tab === t.id ? 'border-b-2 border-accent text-accent' : 'border-b-2 border-transparent text-zinc-500 hover:text-zinc-200'}`}>
              <Icon name={t.icon} size={16} />{t.label}{t.id === 'coach' && report && <span className="sr-only"> score {report.score}</span>}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" role="tabpanel">

          {tab === 'looks' && <>
            <p className="text-xs text-zinc-400">Switch look any time. Your words come with you.</p>
            <ul className="grid grid-cols-2 gap-3">
              {LOOKS.map((l) => <li key={l.id}><button type="button" onClick={() => applyLook(l.id)} className="group w-full cursor-pointer text-left"><span className="block overflow-hidden rounded-lg border border-white/10 group-hover:border-accent/60"><Thumb doc={startDoc(doc.formatId, l.id)} imgs={imgs.current} /></span><span className="mt-1 block text-xs font-medium text-zinc-200">{l.name}</span></button></li>)}
            </ul>
          </>}

          {tab === 'add' && <>
            <h3 className="text-xs font-semibold text-zinc-300">Text</h3>
            <div className="grid grid-cols-1 gap-2">
              <button type="button" className={btn} onClick={() => addText('head')}><span className="text-base font-black">Headline</span></button>
              <button type="button" className={btn} onClick={() => addText('sub')}><span className="font-semibold">Supporting line</span></button>
              <button type="button" className={btn} onClick={() => addText('small')}><span className="text-xs">Small details</span></button>
            </div>
            <h3 className="text-xs font-semibold text-zinc-300">Shapes</h3>
            <div className="grid grid-cols-3 gap-2">
              {([['rect', 'Square'], ['round', 'Rounded'], ['ellipse', 'Circle'], ['pill', 'Button'], ['line', 'Line']] as const).map(([k, n]) => <button key={k} type="button" className={`${btn} !px-2 text-xs`} onClick={() => addShape(k)}>{n}</button>)}
            </div>
            <h3 className="text-xs font-semibold text-zinc-300">Icons</h3>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(ICONS).map(([k, ic]) => <button key={k} type="button" aria-label={`Add ${ic.name}`} title={ic.name} className={`${btn} !px-0`} onClick={() => addIcon(k)}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill={ic.fill ? 'currentColor' : 'none'} stroke={ic.fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ic.d} /></svg></button>)}
            </div>
            <h3 className="text-xs font-semibold text-zinc-300">Photo</h3>
            <button type="button" className={`${btn} w-full`} onClick={() => fileRef.current?.click()}><Icon name="plus" size={16} /> {layer?.kind === 'image' ? 'Replace the selected photo' : 'Add a photo from your device'}</button>
            <p className="text-xs text-zinc-500">Photos stay on your device. Use your own pictures or ones you have permission to use.</p>
          </>}

          {tab === 'edit' && !layer && <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-400">Tap any word or shape on the design to edit it.<br /><button type="button" className="mt-3 cursor-pointer text-accent" onClick={() => setTab('add')}>Or add something new</button></div>}

          {tab === 'edit' && layer && <>
            {layer.kind === 'text' && <>
              <label className="block text-xs text-zinc-400">Words
                <textarea ref={textRef} value={layer.text ?? ''} rows={3} maxLength={400} onChange={(e) => patch(layer.id, { text: e.target.value }, 'text')} className="mt-1 w-full resize-y rounded-xl border border-white/10 bg-zinc-900 p-3 text-sm text-white focus:border-accent focus:outline-none" /></label>
              <div><div className="mb-1 text-xs text-zinc-400">Font</div>
                <div className="grid grid-cols-5 gap-1.5">{(Object.keys(FONTS) as FontKey[]).map((k) => <button key={k} type="button" aria-pressed={layer.font === k} onClick={() => patch(layer.id, { font: k })} className={`min-h-11 cursor-pointer rounded-lg border text-[11px] ${layer.font === k ? 'border-accent text-accent' : 'border-white/10 text-zinc-300'}`} style={{ fontFamily: FONTS[k].css, fontWeight: FONTS[k].weight }}>{FONTS[k].name}</button>)}</div></div>
              {range('Size', layer.size ?? 40, 12, Math.round(min * 0.4), 1, (n) => patch(layer.id, { size: n }, 'size'), 'size')}
              <div className="flex gap-1.5">
                {(['left', 'center', 'right'] as const).map((a) => <button key={a} type="button" aria-pressed={layer.align === a} onClick={() => patch(layer.id, { align: a })} className={`${btn} flex-1 !px-2 text-xs capitalize ${layer.align === a ? '!border-accent !text-accent' : ''}`}>{a}</button>)}
                <button type="button" aria-pressed={!!layer.caps} onClick={() => patch(layer.id, { caps: !layer.caps })} className={`${btn} !px-3 text-xs ${layer.caps ? '!border-accent !text-accent' : ''}`}>AA</button>
              </div>
              <div className="flex gap-1.5">
                <button type="button" aria-pressed={!!layer.shadow} onClick={() => patch(layer.id, { shadow: !layer.shadow })} className={`${btn} flex-1 !px-2 text-xs ${layer.shadow ? '!border-accent !text-accent' : ''}`}>Shadow</button>
                <button type="button" aria-pressed={!!layer.outline} onClick={() => patch(layer.id, { outline: layer.outline ? 0 : 0.06 })} className={`${btn} flex-1 !px-2 text-xs ${layer.outline ? '!border-accent !text-accent' : ''}`}>Outline</button>
              </div>
              {range('Space between letters', (layer.spacing ?? 0) * 100, -5, 30, 1, (n) => patch(layer.id, { spacing: n / 100 }, 'sp'), 'sp')}
              {range('Space between lines', (layer.lh ?? 1.15) * 100, 80, 200, 1, (n) => patch(layer.id, { lh: n / 100 }, 'lh'), 'lh')}
            </>}
            {layer.kind === 'image' && <button type="button" className={`${btn} w-full`} onClick={() => fileRef.current?.click()}>{layer.hasImg && layer.img && imgs.current.has(layer.img) ? 'Replace photo' : 'Add a photo'}</button>}
            {(layer.kind === 'rect' || layer.kind === 'ellipse' || layer.kind === 'image') && <>
              {range('Width', layer.w, 10, doc.w * 1.5, 1, (n) => patch(layer.id, { w: n }, 'w'), 'w')}
              {range('Height', layer.h, 4, doc.h * 1.5, 1, (n) => patch(layer.id, { h: n }, 'h'), 'h')}
              {layer.kind !== 'ellipse' && range('Rounded corners', layer.radius ?? 0, 0, Math.min(layer.w, layer.h) / 2, 1, (n) => patch(layer.id, { radius: n }, 'r'), 'r')}
            </>}
            {layer.kind === 'icon' && <>{range('Size', layer.w, 20, doc.w, 1, (n) => patch(layer.id, { w: n, h: n }, 'w'), 'w')}</>}
            {layer.kind !== 'image' && <div><div className="mb-1 text-xs text-zinc-400">Colour</div>
              <div className="flex flex-wrap items-center gap-2">
                {roles.map((r) => swatch({ role: r }, r === 'ink' ? 'Text colour' : r === 'accent' ? 'Accent colour' : r === 'soft' ? 'Soft colour' : 'Background colour'))}
                {swatch({ hex: '#ffffff' }, 'White')}{swatch({ hex: '#0a0a0a' }, 'Black')}
                <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-white/20" title="Pick any colour" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
                  <span className="sr-only">Pick any colour</span><input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={colorOf(layer.fill, pal).slice(0, 7)} onChange={(e) => patch(layer.id, { fill: { hex: e.target.value } }, 'hex')} /></label>
              </div></div>}
            {range('Opacity', layer.opacity * 100, 5, 100, 1, (n) => patch(layer.id, { opacity: n / 100 }, 'op'), 'op', (n) => `${Math.round(n)}%`)}
            {range('Turn', layer.rot, -180, 180, 1, (n) => patch(layer.id, { rot: n }, 'rot'), 'rot', (n) => `${Math.round(n)} degrees`)}
            <div><div className="mb-1 text-xs text-zinc-400">Line it up</div>
              <div className="grid grid-cols-3 gap-1.5">{([['left', 'Left'], ['centre', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']] as const).map(([k, n]) => <button key={k} type="button" className={`${btn} !min-h-10 !px-2 text-xs`} onClick={() => align(k)}>{n}</button>)}</div></div>
            <div className="grid grid-cols-2 gap-2">

              <button type="button" className={btn} onClick={() => order(1)}>Bring forward</button><button type="button" className={btn} onClick={() => order(-1)}>Send back</button>
              <button type="button" className={btn} onClick={duplicate}><Icon name="copy" size={15} /> Duplicate</button><button type="button" className={`${btn} !text-red-300`} onClick={remove}><Icon name="trash" size={15} /> Delete</button>
            </div>
          </>}

          {tab === 'layers' && <>
            <p className="text-xs text-zinc-400">Everything on your design, top first. Tap one to edit it.</p>
            {doc.layers.length === 0 && <div className="rounded-xl border border-dashed border-white/10 p-5 text-center text-sm text-zinc-400">Nothing here yet. <button type="button" className="cursor-pointer text-accent" onClick={() => setTab('add')}>Add something</button></div>}
            <ul className="space-y-1.5">
              {[...doc.layers].reverse().map((l) => (
                <li key={l.id} className={`flex items-center gap-1 rounded-xl border p-1 ${sel === l.id ? 'border-accent bg-accent/10' : 'border-white/10'}`}>
                  <button type="button" onClick={() => { setSel(l.id); setTab('edit'); }} className={`min-h-11 min-w-0 flex-1 cursor-pointer truncate rounded-lg px-2 text-left text-sm ${l.hidden ? 'text-zinc-500 line-through' : 'text-zinc-100'}`}>{layerName(l)}<span className="ml-2 text-[10px] text-zinc-500">{l.kind}</span></button>
                  <button type="button" aria-label={l.hidden ? 'Show' : 'Hide'} aria-pressed={!!l.hidden} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10" onClick={() => patch(l.id, { hidden: !l.hidden })}><Icon name={l.hidden ? 'eyeOff' : 'eye'} size={16} /></button>
                  <button type="button" aria-label="Move up" className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10" onClick={() => moveLayer(l.id, 1)}><Icon name="arrowUp" size={14} /></button>
                  <button type="button" aria-label="Move down" className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10" onClick={() => moveLayer(l.id, -1)}><Icon name="arrowUp" size={14} className="rotate-180" /></button>
                </li>))}
            </ul>
          </>}

          {tab === 'colours' && <>
            <p className="text-xs text-zinc-400">Pick a palette. Everything on the design changes together, and the colours always go well with each other.</p>
            <div className="text-xs text-zinc-400">Background</div>
            <div className="flex flex-wrap gap-1.5">{BG_STYLES.map((b) => <button key={b.id} type="button" aria-pressed={(doc.bgStyle ?? 'solid') === b.id} onClick={() => { const d = docRef.current; if (d) set({ ...d, bgStyle: b.id }); }} className={`${btn} !min-h-9 !px-3 text-xs ${(doc.bgStyle ?? 'solid') === b.id ? '!border-accent !text-accent' : ''}`}>{b.name}</button>)}</div>
            <ul className="grid grid-cols-2 gap-3">
              {PALETTES.map((p) => <li key={p.id}><button type="button" aria-pressed={doc.palette === p.id} onClick={() => pickPalette(p.id)} className={`w-full cursor-pointer rounded-xl border p-2 text-left ${doc.palette === p.id ? 'border-accent' : 'border-white/10 hover:border-white/30'}`}>
                <span className="flex h-10 overflow-hidden rounded-lg">{[p.bg, p.soft, p.accent, p.ink].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
                <span className="mt-1.5 block text-xs text-zinc-200">{p.name}</span></button></li>)}
            </ul>
          </>}

          {tab === 'coach' && report && <>
            <div className="flex items-center gap-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
              <svg width="64" height="64" viewBox="0 0 36 36" role="img" aria-label={`Score ${report.score} out of 100`}><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgba(255,255,255,.1)" strokeWidth="3.5" /><circle cx="18" cy="18" r="15.5" fill="none" stroke="rgb(var(--accent-rgb))" strokeWidth="3.5" strokeLinecap="round" strokeDasharray={`${(report.score / 100) * 97.4} 97.4`} transform="rotate(-90 18 18)" /><text x="18" y="21.5" textAnchor="middle" fontSize="10" fontWeight="700" fill="#fff">{report.score}</text></svg>
              <div><div className="text-sm font-semibold text-white">{report.score >= 90 ? 'Looks professional' : report.score >= 70 ? 'Nearly there' : 'A few things to fix'}</div><div className="text-xs text-zinc-400">{report.tips.filter((t) => !t.ok).length ? `${report.tips.filter((t) => !t.ok).length} to improve` : 'Everything checks out'}</div></div>
            </div>
            <ul className="space-y-2">
              {report.tips.map((t) => <li key={t.id} className={`rounded-xl border p-3 ${t.ok ? 'border-white/10' : 'border-amber-400/30 bg-amber-400/[0.04]'}`}>
                <div className="flex items-start gap-2"><Icon name={t.ok ? 'check' : 'bolt'} size={15} className={`mt-0.5 shrink-0 ${t.ok ? 'text-emerald-400' : 'text-amber-300'}`} /><div className="min-w-0"><div className="text-sm font-medium text-zinc-100">{t.title}</div><p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{t.detail}</p>
                  {!t.ok && <div className="mt-2 flex flex-wrap gap-2">{t.fix && <button type="button" className={`${primary} !min-h-9 !px-3 text-xs`} onClick={() => fix(t)}>Fix it for me</button>}{t.layer && <button type="button" className={`${btn} !min-h-9 !px-3 text-xs`} onClick={() => { setSel(t.layer!); setTab('edit'); }}>Show me</button>}</div>}</div></div></li>)}
            </ul>
          </>}

          {tab === 'learn' && <>
            <p className="text-xs text-zinc-400">Six rules that do most of the work. Each one is checked by the coach.</p>
            <ul className="space-y-2">{LESSONS.map((l, i) => <li key={l.title} className="rounded-xl border border-white/10 p-3"><div className="text-sm font-semibold text-zinc-100">{i + 1}. {l.title}</div><p className="mt-1 text-xs leading-relaxed text-zinc-400">{l.body}</p><button type="button" className="mt-2 min-h-8 cursor-pointer text-xs text-accent" onClick={() => setTab(l.tab)}>Try it on your design</button></li>)}</ul>
            <Link href="/guides/colour-and-fonts-for-beginners" className="block text-xs text-accent hover:underline">Read the full guide on colour and fonts</Link>
          </>}

          <div className="space-y-2 border-t border-white/10 pt-4">
            {typeof navigator !== 'undefined' && 'share' in navigator && <button type="button" className={`${btn} w-full`} onClick={share}><Icon name="external" size={15} /> Share the picture</button>}
            <Link href={`/contact?type=design&ref=${encodeURIComponent(`Studio design: ${doc.title}`.slice(0, 80))}`} className={`${btn} w-full text-center`}>Want a pro to polish it?</Link>
          </div>
        </div>
      </aside>
    </div>
  );
}
