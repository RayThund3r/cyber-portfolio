// src/components/art/studio/Studio.tsx — the beginner design studio. Pick a size, pick a look, change the words and colours, and a
// built-in coach explains in plain language what makes the design better. Everything happens in the browser: nothing is uploaded.
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { ask } from '@/lib/dialog';
import { deleteFile, duplicateFile, listFiles, loadFile, migrateLegacy, newFileId, parseProject, renameFile, saveFile, type FileMeta } from '@/lib/studioFiles';
import {
  BG_STYLES, BLENDS, FONTS, FONT_CATS, FORMATS, ICONS, LOOKS, PALETTES, applyFix, blankDoc, coach, colorOf, fontOf, formatOf, newId, paletteOf, startDoc,
  type Doc, type FontCat, type FontKey, type Layer, type Paint, type Role, type Tip,
} from '@/lib/designStudio/model';
import { drawDoc, ensureFonts, handlePoints, hitTest, layerBox, measure, MASKS, type Handle, type Imgs } from './draw';
import { docToSvg, jpegToPdf } from '@/lib/designStudio/svg';
import { registerJarvis, type JarvisAction } from '@/lib/jarvis/bus';
import PremiumStudio from './PremiumStudio';
import PagePanel from './PagePanel';
import ColourManager from './ColourManager';
import Rulers, { RULER } from './Rulers';
import { BORDER_STYLES, anyGuide, buildBorderLayers, fmtUnit, guideAt, guidesOf, isBorder, marginRect, moveGuide, pxToUnit, snapGuide, snapLines, withoutBorder, type BorderStyle } from '@/lib/designStudio/guides';
import { changeCase, fitLabel, fitWordsSize, type TextCase } from '@/lib/designStudio/history';
import { FadeBox, MaskBox, ShadowBox, FinishBox, type MaskBrush } from './EffectsPanel';
import { toLocal, withStroke, withoutLast } from '@/lib/designStudio/paintMask';
import { BRUSH_PRESETS, brushPreset, brushProps } from '@/lib/designStudio/brushes';
import PhotoAdjust from './PhotoAdjust';
import { samplePixels } from './adjustCanvas';
import { ADJUST_PRESETS, autoLevels, cleanAdjust } from '@/lib/designStudio/adjust';
import { FADE_PRESETS, SHADOW_PRESETS, cleanFinish, finishOf, hasFinish } from '@/lib/designStudio/effects';
import HistoryList from './HistoryList';
import { normHex, visionMatrix, type Vision } from '@/lib/designStudio/colorTools';
import { actionsFor, describeSpec, specFromPrompt } from '@/lib/designStudio/promptDesign';
import PremiumDialog from '@/components/premium/PremiumDialog';
import { premiumPost } from '@/components/premium/usePremium';
import { MAX_PIXELS } from '@/lib/premium/studioTools';
import { publishScreen } from '@/lib/jarvis/screen';

type Tab = 'looks' | 'add' | 'edit' | 'layers' | 'colours' | 'page' | 'coach' | 'learn';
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
  const [guideLive, setGuideAt] = useState<{ axis: 'x' | 'y'; at: number } | null>(null);
  const [note, setNote] = useState('');
  const [files, setFiles] = useState<FileMeta[]>([]);
  const [renaming, setRenaming] = useState<{ id: string; value: string } | null>(null);
  const fileId = useRef<string | null>(null);
  const refreshFiles = useCallback(() => { void listFiles().then(setFiles); }, []);
  const [hint, setHint] = useState(true);
  const docRef = useRef<Doc | null>(null);
  const hist = useRef<{ past: Doc[]; future: Doc[]; key: string; t: number }>({ past: [], future: [], key: '', t: 0 });
  const imgs = useRef<Imgs>(new Map());
  const cv = useRef<HTMLCanvasElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);
  const textRef = useRef<HTMLTextAreaElement>(null);
  type Drag = { mode: 'move'; id: string; sx: number; sy: number; ox: number; oy: number; others: { id: string; ox: number; oy: number }[] } | { mode: 'marquee'; add: boolean } | { mode: 'mask' } | { mode: 'size'; id: string; h: Handle; l0: Layer; b0: { x: number; y: number; w: number; h: number } } | { mode: 'rot'; id: string } | { mode: 'brush' };
  const drag = useRef<Drag | null>(null);
  const guides = useRef<{ x: number | null; y: number | null }>({ x: null, y: null });
  const toast = useRef<ReturnType<typeof setTimeout> | null>(null);
  const stageRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [tool, setTool] = useState<'select' | 'brush' | 'pen' | 'mask'>('select');
  const [extra, setExtra] = useState<string[]>([]);
  const marquee = useRef<{ x0: number; y0: number; x1: number; y1: number } | null>(null);
  const penRef = useRef<number[]>([]);
  const [penN, setPenN] = useState(0);
  const [brand, setBrand] = useState<string[]>(() => { try { return JSON.parse(localStorage.getItem('studio_brand') || '[]'); } catch { return []; } });
  const [brush, setBrush] = useState({ size: 0.012, paint: { role: 'accent' } as Paint, preset: 'pen' });
  const [showGrid, setShowGrid] = useState(false);
  // Simple shows the essentials; Full shows everything. The choice is remembered on this device.
  const [view, setViewState] = useState<'compact' | 'full'>('full');
  const [vision, setVision] = useState<Vision | null>(null);
  const [promptText, setPromptText] = useState('');
  const [busyPrompt, setBusyPrompt] = useState(false);
  const full = view === 'full';
  const saveBrand = (hex: string) => { const n = normHex(hex); if (!n) return; setBrand((prev) => { const next = [n, ...prev.filter((x) => x !== n)].slice(0, 24); safe(() => localStorage.setItem('studio_brand', JSON.stringify(next)), undefined); return next; }); };
  const setView = (v: 'compact' | 'full') => { setViewState(v); safe(() => localStorage.setItem('studio_view', v), undefined); };
  const [fontCat, setFontCat] = useState<FontCat>('basic');
  const [, fontTick] = useState(0);
  const strokeRef = useRef<{ pts: number[] } | null>(null);
  // hand-painted mask: the brush, and the stroke being dragged (with the design as it was before, so the whole stroke is one undo step)
  const [mkBrush, setMkBrush] = useState<MaskBrush>({ mode: 'hide', size: 0.12, soft: 0.4 });
  const maskRef = useRef<{ id: string; before: Doc; pts: number[] } | null>(null);
  const [fit, setFit] = useState(0);
  const [menu, setMenu] = useState(false);
  const [exp, setExp] = useState<{ type: 'png' | 'jpeg' | 'svg' | 'pdf'; scale: 1 | 2 | 4 }>({ type: 'png', scale: 1 });

  const [hiresAsk, setHiresAsk] = useState(false);
  const say = (m: string) => { setNote(m); if (toast.current) clearTimeout(toast.current); toast.current = setTimeout(() => setNote(''), 2600); };

  // ---- history ------------------------------------------------------------------------------------------------------
  const live = useCallback((d: Doc) => { docRef.current = d; setDocState(d); }, []);
  const set = useCallback((d: Doc, key = '') => {
    const h = hist.current; const now = Date.now();
    if (docRef.current && !(key && key === h.key && now - h.t < 800)) { h.past.push(docRef.current); if (h.past.length > 60) h.past.shift(); }
    h.key = key; h.t = now; h.future = []; live(d);
  }, [live]);
  const undo = () => { const h = hist.current; const p = h.past.pop(); if (p && docRef.current) { h.future.push(docRef.current); h.key = ''; live(p); } };
  const jumpBack = (n: number) => { for (let i = 0; i < n; i++) undo(); };
  const redo = () => { const h = hist.current; const n = h.future.pop(); if (n && docRef.current) { h.past.push(docRef.current); h.key = ''; live(n); } };

  useEffect(() => {
    setReady(true);
    void migrateLegacy().then(() => { refreshFiles(); const o = new URLSearchParams(window.location.search).get('open'); if (o) { window.history.replaceState(null, '', window.location.pathname); void openFile(o); } });
    setHint(safe(() => localStorage.getItem('studio_hint') !== '1', true));
    setViewState(safe(() => (localStorage.getItem('studio_view') === 'compact' ? 'compact' : 'full'), 'full'));
  }, []);
  // every change is saved to "My designs" a moment after the last edit, photos included
  useEffect(() => { if (stage !== 'edit') { if (stage === 'format') refreshFiles(); fileId.current = null; } }, [stage, refreshFiles]);
  useEffect(() => {
    if (!doc || stage !== 'edit') return;
    const t = setTimeout(async () => {
      const id = fileId.current ?? (fileId.current = newFileId()); const sc = 320 / doc.w; const c = document.createElement('canvas'); c.width = 320; c.height = Math.max(1, Math.round(doc.h * sc)); const x = c.getContext('2d');
      let thumb = ''; if (x) { x.scale(sc, sc); drawDoc(x, doc, imgs.current); thumb = c.toDataURL('image/jpeg', 0.72); }
      const im: Record<string, string> = {}; imgs.current.forEach((v, k) => { if (v.src.startsWith('data:')) im[k] = v.src; });
      await saveFile({ id, title: doc.title, w: doc.w, h: doc.h, formatId: doc.formatId, at: Date.now(), thumb }, { id, doc, imgs: im });
    }, 900);
    return () => clearTimeout(t);
  }, [doc, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const openFile = async (id: string) => {
    const r = await loadFile(id); if (!r) { say('That design could not be opened.'); return; }
    const m = new Map<string, HTMLImageElement>(); await Promise.all(Object.entries(r.imgs).map(([k, src]) => new Promise<void>((res) => { const i = new Image(); i.onload = () => { m.set(k, i); res(); }; i.onerror = () => res(); i.src = src; })));
    hist.current = { past: [], future: [], key: '', t: 0 }; imgs.current = m; fileId.current = id; live(r.doc); setFmt(r.doc.formatId); setSel(null); setStage('edit'); setTab('edit');
  };
  const removeFile = async (f: FileMeta) => { if (!await ask(`Delete "${f.title}"?`, { danger: true, confirmLabel: 'Delete' })) return; await deleteFile(f.id); refreshFiles(); };
  const importProject = (file: File) => { const rd = new FileReader(); rd.onload = async () => { const d = parseProject(String(rd.result)); if (!d) { say('That is not a design file from this studio.'); return; } const id = newFileId(); await saveFile({ id, title: d.title, w: d.w, h: d.h, formatId: d.formatId || 'post', at: Date.now(), thumb: '' }, { id, doc: d, imgs: {} }); refreshFiles(); void openFile(id); }; rd.readAsText(file); };

  // the picture is shown as large as the stage allows (fit), times the zoom the person chose
  useEffect(() => {
    const el = stageRef.current; if (!el || !doc) return;
    const f = () => { const r = el.getBoundingClientRect(); const pad = r.width < 640 ? 24 : 56; setFit(Math.max(0.05, Math.min((r.width - pad) / doc.w, (r.height - pad - 60) / doc.h))); };
    f(); const ro = new ResizeObserver(f); ro.observe(el); return () => ro.disconnect();
  }, [doc?.w, doc?.h, stage]); // eslint-disable-line react-hooks/exhaustive-deps
  const pal = doc ? paletteOf(doc.palette) : PALETTES[0];
  const gd = doc ? guidesOf(doc) : guidesOf({});
  const layer = doc?.layers.find((l) => l.id === sel) ?? null;
  const report = useMemo(() => (doc && ready ? coach(doc, measure) : null), [doc, ready]);

  // ---- drawing ----------------------------------------------------------------------------------------------------
  const px = useRef(1);
  const paint = useCallback(() => {
    const c = cv.current; const d = docRef.current; const x = c?.getContext('2d'); if (!c || !d || !x) return;
    const r = c.getBoundingClientRect(); const dpr = Math.min(3, window.devicePixelRatio || 1);
    const bw = Math.max(2, Math.round((r.width || d.w) * dpr)), bh = Math.max(2, Math.round(bw * (d.h / d.w)));
    if (c.width !== bw || c.height !== bh) { c.width = bw; c.height = bh; }
    px.current = r.width ? d.w / r.width : 1;
    x.setTransform(bw / d.w, 0, 0, bw / d.w, 0, 0);
    const sp = strokeRef.current; const pc = colorOf(brush.paint, paletteOf(d.palette));
    drawDoc(x, d, imgs.current, { selected: sel, extra, marquee: marquee.current, pen: penRef.current.length ? { pts: penRef.current, closing: false } : null, guideX: guides.current.x, guideY: guides.current.y, px: px.current, grid: showGrid, guidesOn: (() => { const gd = guidesOf(d); return anyGuide(gd) ? gd : null; })(), stroke: sp ? { pts: sp.pts, w: Math.max(2, Math.min(d.w, d.h) * brush.size), color: pc } : null });
  }, [sel, extra, showGrid, brush]);
  useEffect(() => { paint(); }, [paint, doc, stage, fit, zoom]);
  useEffect(() => { const f = () => paint(); window.addEventListener('resize', f); return () => window.removeEventListener('resize', f); }, [paint]);
  // web fonts load on demand; once they arrive the text is measured and painted again with the real letters
  useEffect(() => { if (!doc) return; const keys = doc.layers.filter((l) => l.kind === 'text').map((l) => l.font || 'clean'); void ensureFonts(keys).then(() => fontTick((n) => n + 1)); }, [doc?.layers.map((l) => l.font).join(',')]); // eslint-disable-line react-hooks/exhaustive-deps

  // ---- editing helpers ----------------------------------------------------------------------------------------------
  const patch = (id: string, p: Partial<Layer>, key = '') => { const d = docRef.current; if (d) set({ ...d, layers: d.layers.map((l) => (l.id === id ? { ...l, ...p } : l)) }, key ? `${id}:${key}` : ''); };
  const addLayer = (l: Layer) => { const d = docRef.current; if (!d) return; set({ ...d, layers: [...d.layers, l] }); setSel(l.id); setTab('edit'); };
  const remove = () => { const d = docRef.current; if (!d || !sel) return; set({ ...d, layers: d.layers.filter((l) => l.id !== sel) }); setSel(null); };
  const duplicate = () => { const d = docRef.current; const l = layer; if (!d || !l) return; const n = { ...l, id: newId(), x: l.x + d.w * 0.03, y: l.y + d.w * 0.03 }; if (l.img && imgs.current.get(l.img)) { /* share the same picture */ } set({ ...d, layers: [...d.layers, n] }); setSel(n.id); };
  const order = (dir: 1 | -1) => { const d = docRef.current; if (!d || !sel) return; const i = d.layers.findIndex((l) => l.id === sel); const j = clamp(i + dir, 0, d.layers.length - 1); if (i < 0 || i === j) return; const a = [...d.layers]; [a[i], a[j]] = [a[j], a[i]]; set({ ...d, layers: a }); };
  const align = (how: 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom') => {
    if (!layer || !doc) return; const b = layerBox(layer); const m = Math.min(doc.w, doc.h) * 0.06;
    const g = guidesOf(doc); const mr = g.showMargin && g.margin > 0 ? marginRect(doc, g) : null; // line up to your page margin when it is switched on
    const L = mr ? mr.x : m, R = mr ? mr.x + mr.w : doc.w - m, T = mr ? mr.y : m, B = mr ? mr.y + mr.h : doc.h - m;
    patch(layer.id, how === 'left' ? { x: L } : how === 'right' ? { x: R - b.w } : how === 'centre' ? { x: (doc.w - b.w) / 2 } : how === 'top' ? { y: T } : how === 'bottom' ? { y: B - b.h } : { y: (doc.h - b.h) / 2 });
  };
  const groupIds = () => [sel, ...extra].filter(Boolean) as string[];
  const removeGroup = () => { const d = docRef.current; if (!d) return; const g = new Set(groupIds()); if (!g.size) return; set({ ...d, layers: d.layers.filter((l) => !g.has(l.id)) }); setSel(null); setExtra([]); };
  const duplicateGroup = () => { const d = docRef.current; if (!d) return; const g = new Set(groupIds()); const off = d.w * 0.03; const copies = d.layers.filter((l) => g.has(l.id)).map((l) => ({ ...l, id: newId(), x: l.x + off, y: l.y + off })); if (!copies.length) return; set({ ...d, layers: [...d.layers, ...copies] }); setSel(copies[0].id); setExtra(copies.slice(1).map((c) => c.id)); };
  const nudgeGroup = (dx: number, dy: number) => { const d = docRef.current; if (!d) return; const g = new Set(groupIds()); set({ ...d, layers: d.layers.map((l) => (g.has(l.id) ? { ...l, x: l.x + dx, y: l.y + dy } : l)) }, 'nudge'); };
  const groupSet = (p: Partial<Layer>) => { const d = docRef.current; if (!d) return; const g = new Set(groupIds()); set({ ...d, layers: d.layers.map((l) => (g.has(l.id) ? { ...l, ...p } : l)) }); };
  const groupAlign = (how: 'left' | 'centre' | 'right' | 'top' | 'middle' | 'bottom', toEachOther: boolean) => {
    const d = docRef.current; if (!d) return; const g = new Set(groupIds()); const ls = d.layers.filter((l) => g.has(l.id)); if (!ls.length) return;
    const bs = ls.map((l) => ({ l, b: layerBox(l) })); const m = Math.min(d.w, d.h) * 0.06;
    const gg = guidesOf(d); const mr = gg.showMargin && gg.margin > 0 ? marginRect(d, gg) : null; const pL = mr ? mr.x : m, pR = mr ? mr.x + mr.w : d.w - m, pT = mr ? mr.y : m, pB = mr ? mr.y + mr.h : d.h - m;
    const X0 = toEachOther ? Math.min(...bs.map((o) => o.b.x)) : pL, X1 = toEachOther ? Math.max(...bs.map((o) => o.b.x + o.b.w)) : pR;
    const Y0 = toEachOther ? Math.min(...bs.map((o) => o.b.y)) : pT, Y1 = toEachOther ? Math.max(...bs.map((o) => o.b.y + o.b.h)) : pB;
    const cx = toEachOther ? (X0 + X1) / 2 : d.w / 2, cy = toEachOther ? (Y0 + Y1) / 2 : d.h / 2;
    const mv = new Map<string, { dx: number; dy: number }>();
    for (const { l, b } of bs) mv.set(l.id, { dx: how === 'left' ? X0 - b.x : how === 'right' ? X1 - (b.x + b.w) : how === 'centre' ? cx - (b.x + b.w / 2) : 0, dy: how === 'top' ? Y0 - b.y : how === 'bottom' ? Y1 - (b.y + b.h) : how === 'middle' ? cy - (b.y + b.h / 2) : 0 });
    set({ ...d, layers: d.layers.map((l) => { const o = mv.get(l.id); return o ? { ...l, x: l.x + o.dx, y: l.y + o.dy } : l; }) });
  };
  const distribute = (axis: 'x' | 'y') => {
    const d = docRef.current; if (!d) return; const g = new Set(groupIds()); const bs = d.layers.filter((l) => g.has(l.id)).map((l) => ({ l, b: layerBox(l) })); if (bs.length < 3) return;
    const k = axis === 'x' ? 'x' : 'y', sz = axis === 'x' ? 'w' : 'h'; bs.sort((p, q) => p.b[k] - q.b[k]);
    const start = bs[0].b[k], end = bs[bs.length - 1].b[k] + bs[bs.length - 1].b[sz]; const total = bs.reduce((a, o) => a + o.b[sz], 0); const gap = (end - start - total) / (bs.length - 1);
    let pos = start; const mv = new Map<string, number>(); for (const o of bs) { mv.set(o.l.id, pos - o.b[k]); pos += o.b[sz] + gap; }
    set({ ...d, layers: d.layers.map((l) => { const o = mv.get(l.id); return o === undefined ? l : { ...l, [axis]: l[axis] + o }; }) });
  };
  const moveLayer = (id: string, dir: 1 | -1) => { const d = docRef.current; if (!d) return; const i = d.layers.findIndex((l) => l.id === id); const j = clamp(i + dir, 0, d.layers.length - 1); if (i < 0 || i === j) return; const a = [...d.layers]; [a[i], a[j]] = [a[j], a[i]]; set({ ...d, layers: a }); };
  const layerName = (l: Layer) => (isBorder(l) ? 'Page border' : l.kind === 'text' ? (l.text || 'Text').slice(0, 28) : l.kind === 'image' ? 'Photo' : l.kind === 'icon' ? (ICONS[l.icon ?? '']?.name ?? 'Icon') : l.kind === 'draw' ? 'Drawing' : l.kind === 'poly' ? (l.star ? 'Star' : 'Shape') : l.name || (l.kind === 'ellipse' ? 'Circle' : 'Shape'));
  const min = doc ? Math.min(doc.w, doc.h) : 1000;

  const addText = (kind: 'head' | 'sub' | 'small') => {
    const d = docRef.current; if (!d) return; const m = d.w * 0.08;
    const size = Math.round(min * (kind === 'head' ? 0.1 : kind === 'sub' ? 0.05 : 0.036));
    addLayer({ id: newId(), kind: 'text', x: m, y: d.h * 0.4, w: d.w - m * 2, h: size * 1.2, rot: 0, opacity: 1, fill: { role: 'ink' }, text: kind === 'head' ? 'Your headline' : kind === 'sub' ? 'A supporting line' : 'Small details here', font: kind === 'head' ? 'bold' : 'clean', size, bold: kind !== 'small', align: 'left', lh: 1.15 });
    setTimeout(() => textRef.current?.select(), 60);
  };
  const addShape = (kind: 'rect' | 'round' | 'ellipse' | 'line' | 'pill' | 'triangle' | 'diamond' | 'pentagon' | 'hexagon' | 'star' | 'burst') => {
    const d = docRef.current; if (!d) return; const s = min * 0.3;
    const base = { id: newId(), rot: 0, opacity: 1, fill: { role: 'accent' } as Paint, x: (d.w - s) / 2, y: (d.h - s) / 2 };
    const poly = (sides: number, star = false, rot = 0): Layer => ({ ...base, kind: 'poly', w: s, h: s, sides, star, rot });
    addLayer(kind === 'ellipse' ? { ...base, kind: 'ellipse', w: s, h: s } : kind === 'line' ? { ...base, kind: 'rect', w: s * 1.6, h: Math.max(6, min * 0.008), y: d.h / 2, x: (d.w - s * 1.6) / 2 } : kind === 'pill' ? { ...base, kind: 'rect', w: s * 1.2, h: s * 0.36, radius: 999, name: 'button' }
      : kind === 'triangle' ? poly(3) : kind === 'diamond' ? poly(4) : kind === 'pentagon' ? poly(5) : kind === 'hexagon' ? poly(6) : kind === 'star' ? poly(5, true) : kind === 'burst' ? poly(10, true)
      : { ...base, kind: 'rect', w: s, h: s, radius: kind === 'round' ? s * 0.12 : 0 });
  };

  // the corner (or the middle) where an icon covers the least: used when the assistant adds one, so it never lands on the headline
  const freeSpot = (d: Doc, s: number) => {
    const m = Math.min(d.w, d.h) * 0.06; const boxes = d.layers.filter((l) => !l.hidden && !isBorder(l) && !(l.w >= d.w * 0.95 && l.h >= d.h * 0.95)).map(layerBox);
    const cands = [{ x: d.w - s - m, y: m }, { x: m, y: m }, { x: d.w - s - m, y: d.h - s - m }, { x: m, y: d.h - s - m }, { x: (d.w - s) / 2, y: (d.h - s) / 2 }];
    const hit = (c: { x: number; y: number }) => boxes.reduce((t, q) => t + Math.max(0, Math.min(c.x + s, q.x + q.w) - Math.max(c.x, q.x)) * Math.max(0, Math.min(c.y + s, q.y + q.h) - Math.max(c.y, q.y)), 0);
    return cands.map((c) => ({ c, o: hit(c) })).sort((p, q) => p.o - q.o)[0].c;
  };
  const addIcon = (key: string, auto = false) => {
    const d = docRef.current; if (!d) return; const s = min * (auto ? 0.16 : 0.2); const at = auto ? freeSpot(d, s) : { x: (d.w - s) / 2, y: (d.h - s) / 2 };
    addLayer({ id: newId(), kind: 'icon', icon: key, x: at.x, y: at.y, w: s, h: s, rot: 0, opacity: 1, fill: { role: 'accent' }, name: ICONS[key]?.name });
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

  // ---- dragging guide lines: from the rulers (new line) or on the canvas (existing line). Mouse and touch. One history step per drag. ----
  const beginGuideDrag = (axis: 'x' | 'y', from: number | null, startAt: number) => {
    const d0 = docRef.current; const c = cv.current; if (!d0 || !c) return; const before = d0; const size = axis === 'x' ? d0.w : d0.h;
    let cur: number | null = from; let end: Doc = d0;
    const apply = (v: number | null) => {
      const d = docRef.current ?? d0; const to = v == null ? null : Math.round(snapGuide(v, size, 6 * px.current) * 10) / 10;
      const g = moveGuide(d, guidesOf(d), axis, cur, to); cur = to != null && to >= 0 && to <= size ? to : null; end = { ...d, guides: g }; live(end); setGuideAt(cur == null ? null : { axis, at: cur });
    };
    const val = (ev: { clientX: number; clientY: number }) => { const r = c.getBoundingClientRect(); const v = axis === 'x' ? ((ev.clientX - r.left) * d0.w) / r.width : ((ev.clientY - r.top) * d0.h) / r.height; return v < 0 || v > size ? null : v; };
    if (from == null) apply(startAt);
    const mv = (ev: PointerEvent) => { ev.preventDefault(); apply(val(ev)); };
    const stop = () => {
      window.removeEventListener('pointermove', mv); window.removeEventListener('pointerup', stop); window.removeEventListener('pointercancel', stop); setGuideAt(null);
      if (JSON.stringify(guidesOf(end)) === JSON.stringify(guidesOf(before))) { live(before); return; }
      live(before); set(end); if (cur == null) say('Guide line removed.');
    };
    window.addEventListener('pointermove', mv, { passive: false }); window.addEventListener('pointerup', stop); window.addEventListener('pointercancel', stop);
  };

  // ---- pointer ------------------------------------------------------------------------------------------------------
  const toDoc = (e: React.PointerEvent | React.MouseEvent) => { const c = cv.current!; const d = docRef.current!; const r = c.getBoundingClientRect(); return { x: ((e.clientX - r.left) * d.w) / r.width, y: ((e.clientY - r.top) * d.h) / r.height }; };
  const snapTo = (vals: number[], cands: number[], tol: number) => { let best: { d: number; at: number } | null = null; for (const v of vals) for (const c of cands) { const d = c - v; if (Math.abs(d) <= tol && (!best || Math.abs(d) < Math.abs(best.d))) best = { d, at: c }; } return best; };
  const finishPen = (close: boolean) => {
    const d = docRef.current; const p = penRef.current; penRef.current = []; setPenN(0);
    if (!d || p.length < 4) { paint(); return; }
    let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity; for (let i = 0; i < p.length; i += 2) { x0 = Math.min(x0, p[i]); x1 = Math.max(x1, p[i]); y0 = Math.min(y0, p[i + 1]); y1 = Math.max(y1, p[i + 1]); }
    const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0); const norm: number[] = []; for (let i = 0; i < p.length; i += 2) norm.push((p[i] - x0) / bw, (p[i + 1] - y0) / bh);
    const l: Layer = { id: newId(), kind: 'draw', x: x0, y: y0, w: bw, h: bh, rot: 0, opacity: 1, fill: brush.paint, pts: norm, strokeW: Math.max(2, Math.min(d.w, d.h) * brush.size), smooth: false, closed: close, filled: close, name: close ? 'shape' : 'line' };
    set({ ...d, layers: [...d.layers, l] }); setSel(l.id); setExtra([]); setTool('select'); setTab('edit');
  };
  const hitBounds = (d: Doc, r: { x0: number; y0: number; x1: number; y1: number }) => { const ax = Math.min(r.x0, r.x1), bx = Math.max(r.x0, r.x1), ay = Math.min(r.y0, r.y1), by = Math.max(r.y0, r.y1); return d.layers.filter((l) => { if (l.hidden || l.locked) return false; const b = layerBox(l); return b.x < bx && b.x + b.w > ax && b.y < by && b.y + b.h > ay; }); };
  const applyMask = () => { const m = maskRef.current; if (!m) return; const st = { mode: mkBrush.mode, size: mkBrush.size, soft: mkBrush.soft, pts: m.pts }; live({ ...m.before, layers: m.before.layers.map((l) => (l.id === m.id ? { ...l, paint: withStroke(l.paint, st) } : l)) }); };
  const undoMaskStroke = () => { const d = docRef.current; if (!d || !sel) return; const l = d.layers.find((x) => x.id === sel); if (l) patch(l.id, { paint: withoutLast(l.paint) }); };
  const down = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const d = docRef.current; if (!d) return; const p = toDoc(e);
    if (tool === 'pen') {
      const pts = penRef.current; if (pts.length >= 6 && Math.hypot(p.x - pts[0], p.y - pts[1]) < 14 * px.current) { finishPen(true); return; }
      pts.push(p.x, p.y); setPenN(pts.length / 2); paint(); return;
    }
    if (tool === 'mask') {
      const ml = d.layers.find((x) => x.id === sel && !x.locked && !x.hidden); if (!ml) { say('Tap an item first, then paint its mask.'); return; }
      const [u, v] = toLocal(layerBox(ml), ml, p.x, p.y); maskRef.current = { id: ml.id, before: d, pts: [u, v] }; drag.current = { mode: 'mask' }; e.currentTarget.setPointerCapture(e.pointerId); applyMask(); return;
    }
    if (tool === 'brush') { strokeRef.current = { pts: [p.x, p.y] }; drag.current = { mode: 'brush' }; e.currentTarget.setPointerCapture(e.pointerId); paint(); return; }
    const cur = d.layers.find((l) => l.id === sel);
    if (cur && !cur.locked && !cur.hidden && extra.length === 0) {
      const hp = handlePoints(cur, px.current).find((h) => Math.hypot(p.x - h.x, p.y - h.y) < 16 * px.current);
      if (hp) { hist.current.past.push(d); hist.current.future = []; hist.current.key = ''; const b0 = layerBox(cur); drag.current = hp.id === 'rot' ? { mode: 'rot', id: cur.id } : { mode: 'size', id: cur.id, h: hp.id, l0: cur, b0 }; e.currentTarget.setPointerCapture(e.pointerId); return; }
    }
    { const g0 = guidesOf(d); if (!g0.lock && (g0.gx.length || g0.gy.length)) { const gh = guideAt(g0, p, 11 * px.current); if (gh) { e.preventDefault(); beginGuideDrag(gh.axis, gh.at, gh.at); return; } } }
    const hit = hitTest(d, p.x, p.y);
    if (!hit) { // empty space: start a selection box
      if (!e.shiftKey) { setSel(null); setExtra([]); }
      marquee.current = { x0: p.x, y0: p.y, x1: p.x, y1: p.y }; drag.current = { mode: 'marquee', add: e.shiftKey }; e.currentTarget.setPointerCapture(e.pointerId); return;
    }
    const inGroup = hit.id === sel || extra.includes(hit.id);
    if (e.shiftKey) { // add to or take away from the selection
      if (inGroup) { if (hit.id === sel) { const [n, ...rest] = extra; setSel(n ?? null); setExtra(rest); } else setExtra(extra.filter((x) => x !== hit.id)); }
      else if (!sel) setSel(hit.id); else setExtra([...extra, hit.id]);
      return;
    }
    if (!inGroup) { setSel(hit.id); setExtra([]); }
    setTab('edit'); hist.current.past.push(d); hist.current.future = []; hist.current.key = '';
    const group = inGroup ? [sel, ...extra].filter(Boolean) as string[] : [hit.id];
    drag.current = { mode: 'move', id: hit.id, sx: p.x, sy: p.y, ox: hit.x, oy: hit.y, others: group.filter((id) => id !== hit.id).map((id) => { const o = d.layers.find((l) => l.id === id)!; return { id, ox: o.x, oy: o.y }; }) };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const move = (e: React.PointerEvent<HTMLCanvasElement>) => {
    const g = drag.current; const d = docRef.current;
    if (!g && d && e.pointerType === 'mouse') { const g0 = guidesOf(d); const gh = !g0.lock && (g0.gx.length || g0.gy.length) ? guideAt(g0, toDoc(e), 11 * px.current) : null; const cs = e.currentTarget.style; const want = gh ? (gh.axis === 'x' ? 'col-resize' : 'row-resize') : ''; if (cs.cursor !== want) cs.cursor = want; }
    if (!g || !d) return; const p = toDoc(e);
    if (g.mode === 'marquee') { const m = marquee.current; if (m) { m.x1 = p.x; m.y1 = p.y; paint(); } return; }
    if (g.mode === 'mask') { const m = maskRef.current; if (!m) return; const ml = m.before.layers.find((x) => x.id === m.id); if (!ml) return; const [u, v] = toLocal(layerBox(ml), ml, p.x, p.y); const n = m.pts.length; if (Math.hypot(u - m.pts[n - 2], v - m.pts[n - 1]) > 0.004) { m.pts.push(u, v); applyMask(); } return; }
    if (g.mode === 'brush') { const s = strokeRef.current; if (!s) return; const n = s.pts.length; if (Math.hypot(p.x - s.pts[n - 2], p.y - s.pts[n - 1]) > px.current * 1.5) { s.pts.push(p.x, p.y); paint(); } return; }
    const l = d.layers.find((x) => x.id === g.id); if (!l) return; let next: Layer;
    if (g.mode === 'move') {
      let nx = g.ox + (p.x - g.sx), ny = g.oy + (p.y - g.sy); const b = layerBox(l); const tol = 9 * px.current;
      const others = d.layers.filter((o) => o.id !== l.id && !o.hidden).map((o) => ({ o, b: layerBox(o) }));
      const xs = [0, d.w / 2, d.w, ...others.flatMap(({ b: q }) => [q.x, q.x + q.w / 2, q.x + q.w])], ys = [0, d.h / 2, d.h, ...others.flatMap(({ b: q }) => [q.y, q.y + q.h / 2, q.y + q.h])];
      { const sl = snapLines(d, guidesOf(d)); xs.push(...sl.xs); ys.push(...sl.ys); }
      const sx = e.altKey ? null : snapTo([nx, nx + b.w / 2, nx + b.w], xs, tol), sy = e.altKey ? null : snapTo([ny, ny + b.h / 2, ny + b.h], ys, tol);
      guides.current = { x: sx ? sx.at : null, y: sy ? sy.at : null }; if (sx) nx += sx.d; if (sy) ny += sy.d;
      next = { ...l, x: nx, y: ny };
      if (g.others.length) { const dx = nx - g.ox, dy = ny - g.oy; const byId = new Map(g.others.map((o) => [o.id, o])); live({ ...d, layers: d.layers.map((x) => { if (x.id === g.id) return next; const o = byId.get(x.id); return o ? { ...x, x: o.ox + dx, y: o.oy + dy } : x; }) }); return; }
    } else if (g.mode === 'rot') {
      const b = layerBox(l); const cx = b.x + b.w / 2, cy = b.y + b.h / 2; let a = (Math.atan2(p.y - cy, p.x - cx) * 180) / Math.PI + 90; if (a > 180) a -= 360; if (!e.altKey) { const r = Math.round(a / 15) * 15; if (Math.abs(a - r) < 4) a = r; }
      next = { ...l, rot: Math.round(a * 10) / 10 };
    } else { // resize from a corner: the opposite corner stays where it is, even when the layer is tilted
      const { l0, b0 } = g; const th = ((l0.rot || 0) * Math.PI) / 180; const cos = Math.cos(th), sin = Math.sin(th); const c0 = { x: b0.x + b0.w / 2, y: b0.y + b0.h / 2 };
      const dx = p.x - c0.x, dy = p.y - c0.y; const pl = { x: dx * cos + dy * sin, y: -dx * sin + dy * cos };
      const sgnX = g.h === 'ne' || g.h === 'se' ? 1 : -1, sgnY = g.h === 'sw' || g.h === 'se' ? 1 : -1; const an = { x: (-sgnX * b0.w) / 2, y: (-sgnY * b0.h) / 2 };
      const lock = l0.kind === 'text' || l0.kind === 'image' || l0.kind === 'icon' || l0.kind === 'draw' || e.shiftKey;
      let nw = Math.max(12, Math.abs(pl.x - an.x)), nh = Math.max(12, Math.abs(pl.y - an.y));
      if (lock) { const f = Math.max(nw / b0.w, nh / b0.h); nw = Math.max(12, b0.w * f); nh = Math.max(12, b0.h * f); }
      const cl = { x: an.x + sgnX * nw / 2, y: an.y + sgnY * nh / 2 }; const cx = c0.x + cl.x * cos - cl.y * sin, cy = c0.y + cl.x * sin + cl.y * cos;
      if (l0.kind === 'text') { const f = nw / b0.w; next = { ...l0, w: nw, size: Math.max(8, Math.round((l0.size ?? 40) * f)), x: cx - nw / 2, y: cy - (b0.h * f) / 2 }; }
      else if (l0.kind === 'draw') { const f = nw / b0.w; next = { ...l0, w: nw, h: nh, x: cx - nw / 2, y: cy - nh / 2, strokeW: Math.max(1, (l0.strokeW ?? 8) * f) }; }
      else next = { ...l0, w: nw, h: nh, x: cx - nw / 2, y: cy - nh / 2 };
    }
    live({ ...d, layers: d.layers.map((x) => (x.id === g.id ? next : x)) });
  };
  const up = () => {
    const g = drag.current; drag.current = null; guides.current = { x: null, y: null };
    if (g?.mode === 'marquee') { const m = marquee.current; marquee.current = null; const d = docRef.current; if (m && d && Math.hypot(m.x1 - m.x0, m.y1 - m.y0) > 4 * px.current) { const ids = hitBounds(d, m).map((l) => l.id); const have = new Set([sel, ...extra].filter(Boolean) as string[]); const all = g.add ? [...have, ...ids.filter((i) => !have.has(i))] : ids; setSel(all[0] ?? null); setExtra(all.slice(1)); if (all.length) setTab('edit'); } }
    if (g?.mode === 'mask') { const m = maskRef.current; maskRef.current = null; const cur = docRef.current; if (m && cur) { live(m.before); set(cur); } }
    if (g?.mode === 'brush') { const s = strokeRef.current; strokeRef.current = null; const d = docRef.current; if (s && d) addStroke(s.pts, d); }
    paint();
  };
  const addStroke = (pts: number[], d: Doc) => {
    const w = Math.max(2, Math.min(d.w, d.h) * brush.size); let x0 = Infinity, y0 = Infinity, x1 = -Infinity, y1 = -Infinity;
    for (let i = 0; i < pts.length; i += 2) { x0 = Math.min(x0, pts[i]); x1 = Math.max(x1, pts[i]); y0 = Math.min(y0, pts[i + 1]); y1 = Math.max(y1, pts[i + 1]); }
    const bw = Math.max(1, x1 - x0), bh = Math.max(1, y1 - y0); const norm: number[] = [];
    for (let i = 0; i < pts.length; i += 2) norm.push((pts[i] - x0) / bw, (pts[i + 1] - y0) / bh);
    const l: Layer = { id: newId(), kind: 'draw', x: x0, y: y0, w: bw, h: bh, rot: 0, opacity: 1, fill: brush.paint, pts: norm, strokeW: w, name: 'drawing', ...brushProps(brushPreset(brush.preset), colorOf(brush.paint, paletteOf(d.palette))) };
    set({ ...d, layers: [...d.layers, l] }); // the picture stays in draw mode so several strokes can follow each other
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement | null; const inField = !!t && /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName);
      // Undo and redo still work when a switch, slider or colour box has focus (only text boxes keep their own undo)
      const textBox = !!t && (t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || (t.tagName === 'INPUT' && !/^(checkbox|radio|range|button|color|file)$/i.test((t as HTMLInputElement).type)));
      if (!textBox && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (!textBox && (e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
      if (inField || t?.closest('[role="slider"]')) return; // arrow keys on a slider or curve point belong to that control, not to the selected item
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd' && sel) { e.preventDefault(); if (extra.length) duplicateGroup(); else duplicate(); }
      else if (e.key === 'Escape') { if (tool === 'pen' && penRef.current.length) { penRef.current = []; setPenN(0); paint(); } else { setSel(null); setExtra([]); } }
      else if (e.key === ']' && sel) order(1);
      else if (e.key === '[' && sel) order(-1);
      else if ((e.key === '+' || e.key === '=') && !e.ctrlKey) setZoom((z) => clamp(+(z + 0.25).toFixed(2), 0.5, 3));
      else if (e.key === '-' && !e.ctrlKey) setZoom((z) => clamp(+(z - 0.25).toFixed(2), 0.5, 3));
      else if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { e.preventDefault(); if (extra.length) removeGroup(); else remove(); }
      else if (e.key === 'Enter' && tool === 'pen') { e.preventDefault(); finishPen(false); }
      else if (sel && extra.length && e.key.startsWith('Arrow')) { e.preventDefault(); const s = e.shiftKey ? 20 : 4; nudgeGroup(e.key === 'ArrowRight' ? s : e.key === 'ArrowLeft' ? -s : 0, e.key === 'ArrowDown' ? s : e.key === 'ArrowUp' ? -s : 0); }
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
  const render = async (scale = 1, transparent = false) => {
    const d = docRef.current; if (!d) return null; await ensureFonts(d.layers.filter((l) => l.kind === 'text').map((l) => l.font || 'clean'));
    const c = document.createElement('canvas'); c.width = Math.round(d.w * scale); c.height = Math.round(d.h * scale); const x = c.getContext('2d'); if (!x) return null; x.scale(scale, scale);
    drawDoc(x, transparent ? { ...d, transparent: true } : d, imgs.current); return c;
  };
  const fileName = (ext = 'png') => `${(doc?.title || 'design').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 40) || 'design'}.${ext}`;
  const extOf = () => (exp.type === 'jpeg' ? 'jpg' : exp.type);
  const blobOf = async (): Promise<Blob | null> => {
    const d = docRef.current; if (!d) return null;
    if (exp.type === 'svg') { await ensureFonts(d.layers.filter((l) => l.kind === 'text').map((l) => l.font || 'clean')); const im: Record<string, string> = {}; imgs.current.forEach((v, k) => { if (v.src.startsWith('data:')) im[k] = v.src; }); return new Blob([docToSvg(d, im, measure)], { type: 'image/svg+xml' }); }
    if (exp.type === 'pdf') { const c = await render(2, false); if (!c) return null; const jb = await new Promise<Blob | null>((res) => c.toBlob(res, 'image/jpeg', 0.95)); if (!jb) return null; const bytes = new Uint8Array(await jb.arrayBuffer()); const k = 72 / 150 / 2; return new Blob([jpegToPdf(bytes, c.width, c.height, c.width * k * 2, c.height * k * 2) as BlobPart], { type: 'application/pdf' }); }
    const c = await render(Math.min(exp.scale, Math.sqrt(MAX_PIXELS / (d.w * d.h))), exp.type === 'png' && !!d.transparent); if (!c) return null; return new Promise<Blob | null>((res) => c.toBlob(res, exp.type === 'jpeg' ? 'image/jpeg' : 'image/png', 0.93));
  };
  const download = async () => { const b = await blobOf(); if (!b) { say('Could not create the picture.'); return; } const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = fileName(extOf()); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); setMenu(false); say('Saved to your device.'); };
  const share = async () => { const b = await blobOf(); if (!b) return; const f = new File([b], fileName(extOf()), { type: b.type }); try { if (navigator.canShare?.({ files: [f] })) await navigator.share({ files: [f], title: doc?.title }); else void download(); } catch { /* cancelled */ } };
  const copyPic = async () => { const b = await blobOf(); if (!b) return; try { await navigator.clipboard.write([new ClipboardItem({ [b.type]: b })]); say('Copied. Paste it into a chat or document.'); setMenu(false); } catch { say('Your browser would not allow copying. Use Download instead.'); } };
  const saveProject = () => { const d = docRef.current; if (!d) return; const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify({ ...d, _v: 2 })], { type: 'application/json' })); a.download = fileName('design.json'); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); say('Project file saved. Photos are not inside it.'); };
  const fix = (t: Tip) => { const d = docRef.current; if (d) { set(applyFix(d, t, measure)); say('Fixed. Check the coach again.'); } };

  // ---- the assistant's hands: it can drive this studio from the chat (see lib/jarvis) ---------------------------------------
  const selRef = useRef<string | null>(null); selRef.current = sel;
  const jarvisRun = async (a: JarvisAction): Promise<string | void> => {
    const str = (v: unknown, n = 200) => (typeof v === 'string' ? v.slice(0, n) : '');
    if (a.do === 'new') {
      const fid = FORMATS.some((f) => f.id === a.format) ? String(a.format) : 'post'; const lid = LOOKS.some((l) => l.id === a.look) ? String(a.look) : LOOKS[0].id;
      hist.current = { past: [], future: [], key: '', t: 0 }; imgs.current = new Map(); fileId.current = null; setFmt(fid); live(startDoc(fid, lid)); setSel(null); setExtra([]); setStage('edit'); setTab('edit'); return;
    }
    if (!docRef.current) { if (a.do === 'undo' || a.do === 'redo') return 'There is nothing open in the studio yet.'; begin(false); }
    const d = docRef.current; if (!d) return;
    const cur = () => { const dd = docRef.current!; return dd.layers.find((l) => l.id === selRef.current) ?? [...dd.layers].reverse().find((l) => !l.locked && !l.hidden); };
    const texts = () => docRef.current!.layers.filter((l) => l.kind === 'text');
    switch (a.do) {
      case 'undo': undo(); return; case 'redo': redo(); return;
      case 'text': { const size = a.size === 'big' ? 'head' : a.size === 'small' ? 'small' : 'sub'; const t = str(a.text, 400); const before = docRef.current!.layers.length; addText(size); await new Promise((r) => setTimeout(r, 40)); const dd = docRef.current!; if (dd.layers.length > before) {
        const l = dd.layers[dd.layers.length - 1]; let y = l.y;
        // "stack" puts a detail line under the lowest line of text already on the design, so several details never land on top of each other
        if (a.stack) { const others = dd.layers.slice(0, -1).filter((x) => !x.hidden && !isBorder(x) && (x.kind === 'text' || ((x.kind === 'rect' || x.kind === 'ellipse') && x.h < dd.h * 0.4 && x.w < dd.w * 0.95))); const bottom = others.reduce((m, x) => { const b = layerBox(x); return Math.max(m, b.y + b.h); }, 0); y = Math.max(0, Math.min(bottom + dd.h * 0.025, dd.h * 0.93 - l.h)); }
        set({ ...dd, layers: dd.layers.map((x) => (x.id === l.id ? { ...x, text: t, y } : x)) });
      } return; }
      case 'headline': { const t = str(a.text, 200); const h = texts()[0]; if (h) patch(h.id, { text: t }); else { addText('head'); await new Promise((r) => setTimeout(r, 40)); const dd = docRef.current!; const l = dd.layers[dd.layers.length - 1]; if (l) set({ ...dd, layers: dd.layers.map((x) => (x.id === l.id ? { ...x, text: t } : x)) }); } return; }
      case 'subline': { const t = str(a.text, 300); const h = texts()[1]; if (h) patch(h.id, { text: t }); else return 'This design has no supporting line to change. Tell me to add some words.'; return; }
      case 'title': set({ ...d, title: str(a.text, 50) }, 'title'); return;
      case 'shape': { const ok = ['rect', 'round', 'ellipse', 'line', 'pill', 'triangle', 'diamond', 'pentagon', 'hexagon', 'star', 'burst']; if (ok.includes(String(a.kind))) addShape(a.kind as Parameters<typeof addShape>[0]); return; }
      case 'icon': { const k = String(a.name); if (!ICONS[k]) return; if (a.swap) { const ex = d.layers.find((l) => l.kind === 'icon' && !isBorder(l)); if (ex) { patch(ex.id, { icon: k, name: ICONS[k]?.name }); return; } addIcon(k, true); return; } addIcon(k); return; }
      case 'bg': { const h = str(a.hex, 9); if (/^#[0-9a-f]{6}$/i.test(h)) set({ ...d, bgColor: h, transparent: false }); return; }
      case 'bgstyle': { const sId = BG_STYLES.find((b) => b.id === a.style)?.id; if (sId) set({ ...d, bgStyle: sId as Doc['bgStyle'] }); return; }
      case 'transparent': set({ ...d, transparent: !!a.on }); return;
      case 'palette': if (PALETTES.some((p) => p.id === a.id)) pickPalette(String(a.id)); return;
      case 'look': if (LOOKS.some((l) => l.id === a.id)) applyLook(String(a.id)); return;
      case 'font': { if (!FONTS[String(a.key)]) return; const key = String(a.key); const c = cur(); const all = !!a.all || !c || c.kind !== 'text'; set({ ...d, layers: d.layers.map((l) => (l.kind === 'text' && (all || l.id === c!.id) ? { ...l, font: key } : l)) }); void ensureFonts([key]); return; }
      case 'color': { const h = str(a.hex, 9); const c = cur(); if (!c || !/^#[0-9a-f]{6}$/i.test(h)) return 'Tell me which item to colour: tap it on the design, then ask again.'; patch(c.id, { fill: { hex: h } }); return; }
      case 'curve': { const c = cur(); const t = c?.kind === 'text' ? c : texts()[0]; if (!t) return 'There is no text to curve yet.'; patch(t.id, { curve: Math.max(-100, Math.min(100, Number(a.n) || 0)) }); return; }
      case 'size': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; const k = a.dir === 1 ? 1.2 : 1 / 1.2; if (c.kind === 'text') patch(c.id, { size: Math.round(Math.max(12, Math.min(min * 0.4, (c.size ?? 40) * k))) }); else { const nw = c.w * k, nh = c.h * k; patch(c.id, { w: nw, h: nh, x: c.x - (nw - c.w) / 2, y: c.y - (nh - c.h) / 2 }); } return; }
      case 'style': { const c = cur(); if (!c || c.kind !== 'text') return 'Select some text first.'; const w = String(a.what); if (w === 'bold') patch(c.id, { bold: !c.bold }); else if (w === 'italic') patch(c.id, { italic: !c.italic }); else if (w === 'underline') patch(c.id, { underline: !c.underline }); else if (w === 'caps') patch(c.id, { caps: !c.caps }); else if (w === 'shadow') patch(c.id, { shadow: !c.shadow }); else if (w === 'outline') patch(c.id, { outline: c.outline ? 0 : 0.06 }); return; }
      case 'align': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; const b = layerBox(c); const m = Math.min(d.w, d.h) * 0.06; const how = String(a.how); patch(c.id, how === 'left' ? { x: m } : how === 'right' ? { x: d.w - b.w - m } : how === 'centre' ? { x: (d.w - b.w) / 2 } : how === 'top' ? { y: m } : how === 'bottom' ? { y: d.h - b.h - m } : { y: (d.h - b.h) / 2 }); return; }
      case 'order': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; setSel(c.id); selRef.current = c.id; const i = d.layers.findIndex((l) => l.id === c.id); const j = clamp(i + (a.dir === 1 ? 1 : -1), 0, d.layers.length - 1); if (i !== j) { const arr = [...d.layers]; [arr[i], arr[j]] = [arr[j], arr[i]]; set({ ...d, layers: arr }); } return; }
      case 'flip': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; patch(c.id, a.axis === 'y' ? { flipY: !c.flipY } : { flipX: !c.flipX }); return; }
      case 'rotate': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; patch(c.id, { rot: Math.max(-180, Math.min(180, Number(a.deg) || 0)) }); return; }
      case 'delete': { const c = cur(); if (!c) return 'Nothing to delete.'; set({ ...d, layers: d.layers.filter((l) => l.id !== c.id) }); setSel(null); return; }
      case 'duplicate': { const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; dupLayer(c.id); return; }
      case 'dash': { const c = cur(); if (!c || !(c.kind === 'draw' || c.kind === 'rect' || c.kind === 'ellipse' || c.kind === 'poly')) return 'Tap a shape or line first, then ask again.'; const v = a.style === 'dotted' ? 'dotted' : a.style === 'solid' ? 'solid' : 'dashed'; patch(c.id, { dash: v }); return; }
      case 'clear': set({ ...d, layers: [] }); setSel(null); return;
      case 'guides': {
        const what = str(a.what, 20); const g0 = guidesOf(d); const v = a.on !== false;
        const map: Record<string, Partial<typeof g0>> = { rulers: { rulers: v }, margins: v ? { showMargin: true, margin: g0.margin || 5 } : { showMargin: false }, bleed: { showBleed: v }, safe: { safe: v }, centre: { centre: v }, snap: { snap: v }, lock: { lock: v }, columns: v ? { columns: Math.max(2, Math.min(12, Number(a.n) || 3)) } : { columns: 0 }, grid: v ? { grid: Math.max(5, Math.min(200, Number(a.n) || 50)) } : { grid: 0 } };
        if (what === 'none') { set({ ...d, guides: guidesOf({}) }); return 'All guides are off.'; }
        if (!map[what]) return; set({ ...d, guides: { ...g0, ...map[what] } }, 'guides'); setView('full'); setTab('page'); return;
      }
      case 'border': {
        if (a.on === false) { set({ ...d, layers: withoutBorder(d.layers) }); return 'Border removed.'; }
        const st = BORDER_STYLES.some((b) => b.id === a.style) ? (a.style as BorderStyle) : 'line'; const hex = normHex(a.hex); const paint: Paint = hex ? { hex } : { role: 'accent' };
        set({ ...d, layers: [...withoutBorder(d.layers), ...buildBorderLayers(d, { style: st, width: 0.8, inset: 4, paint }, newId).map((l) => ({ ...l, locked: true }))] }); return;
      }
      case 'fx': {
        const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; const pr = SHADOW_PRESETS.find((x) => x.id === String(a.preset)); if (!pr) return;
        patch(c.id, { shadow: false, fx: pr.fx ? { ...c.fx, shadow: pr.fx } : undefined }); setSel(c.id); selRef.current = c.id; return;
      }
      case 'fade': {
        const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; const pr = FADE_PRESETS.find((x) => x.id === String(a.preset)); if (!pr) return;
        patch(c.id, { fade: pr.fade ? { ...pr.fade } : undefined }); setSel(c.id); selRef.current = c.id; return;
      }
      case 'brush': {
        const bp = BRUSH_PRESETS.find((x) => x.id === String(a.preset)); if (!bp) return;
        setBrush((b) => ({ ...b, preset: bp.id, size: bp.size })); setSel(null); setExtra([]); setView('full'); setTab('add'); setTool('brush'); return;
      }
      case 'mask': {
        const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; setSel(c.id); selRef.current = c.id;
        if (a.what === 'clear') { patch(c.id, { paint: undefined }); setTool('select'); return; }
        if (a.what === 'undo') { patch(c.id, { paint: withoutLast(c.paint) }); return; }
        setView('full'); setTab('edit'); setTool('mask'); return;
      }
      case 'blend': {
        const c = cur(); if (!c) return 'Tap an item on the design first, then ask again.'; const m = BLENDS.find((x) => x.id === String(a.mode)); if (!m) return;
        patch(c.id, { blend: m.id }); setSel(c.id); selRef.current = c.id; return;
      }
      case 'finish': {
        const f0 = finishOf(d); const n = Math.max(0, Math.min(100, Math.round(Number(a.n) || 0))); const nf = cleanFinish(a.what === 'grain' ? { ...f0, grain: n } : { ...f0, vignette: n });
        set({ ...d, finish: hasFinish(nf) ? nf : undefined }, 'finish'); return;
      }
      case 'case': {
        const c = cur(); if (!c || c.kind !== 'text') return 'Select some text first, then ask again.'; const how = String(a.how);
        if (how === 'upper' || how === 'lower' || how === 'title' || how === 'sentence') patch(c.id, { text: changeCase(c.text ?? '', how as TextCase) }); return;
      }
      case 'photo': {
        const c = cur(); const img = c?.kind === 'image' ? c : [...d.layers].reverse().find((l) => l.kind === 'image' && !l.hidden); if (!img) return 'Add a photo first, then ask again.';
        setSel(img.id); selRef.current = img.id; setView('full');
        if (a.what === 'reset') { patch(img.id, { adjust: undefined }); return; }
        if (a.what === 'auto') { const im = img.img ? imgs.current.get(img.img) : undefined; const px0 = im ? samplePixels(im) : null; if (!px0) return 'I could not read that photo to set the levels.'; const r = autoLevels(px0); patch(img.id, { adjust: cleanAdjust({ ...img.adjust, inLo: r.inLo, inHi: r.inHi }) }); return; }
        const pr = ADJUST_PRESETS.find((x) => x.id === String(a.preset)); if (!pr) return; patch(img.id, { adjust: pr.id === 'none' ? undefined : cleanAdjust(pr.adj) }); return;
      }
      case 'view': setView(a.mode === 'compact' ? 'compact' : 'full'); return;
      case 'export': { const t = a.type; if (t === 'png' || t === 'jpeg' || t === 'svg' || t === 'pdf') { setExp((e) => ({ ...e, type: t })); await new Promise((r) => setTimeout(r, 150)); await downloadRef.current(); } return; }
    }
  };
  const jarvisRef = useRef(jarvisRun); jarvisRef.current = jarvisRun;
  // "Describe your design": the same planner the assistant uses, run here with the studio's own actions
  const designFromPrompt = async (raw: string) => {
    if (busyPrompt) return; const spec = specFromPrompt(raw);
    if (!spec) { say('Say what it is for, like: a poster for my barbershop opening on Friday.'); return; }
    if (stage === 'edit' && hist.current.past.length > 0 && !await ask('Start a new design from your description? The one you are working on stays in My designs.', { confirmLabel: 'Design it' })) return;
    setBusyPrompt(true);
    try {
      for (const a of actionsFor(spec)) { await jarvisRef.current(a as JarvisAction); await new Promise((r) => setTimeout(r, 0)); }
      // the words are new, so make sure no long word runs past its box (measured with the real fonts once they have loaded)
      const d1 = docRef.current; if (d1) { await ensureFonts(d1.layers.filter((l) => l.kind === 'text').map((l) => l.font || 'clean')); const d2 = docRef.current ?? d1;
        // a label on a pill ("GRAND OPENING"): make the pill and words wide enough for one line
        let layers = d2.layers; const m0 = Math.min(d2.w, d2.h) * 0.08;
        for (const pill of d2.layers.filter((l) => l.kind === 'rect' && l.name === 'tag')) {
          const t = layers.find((l) => l.kind === 'text' && !!l.text && !l.curve && l.x >= pill.x && l.x <= pill.x + pill.w && l.y >= pill.y - 4 && l.y <= pill.y + pill.h); if (!t) continue;
          const word = (x: number) => measure(t.caps ? t.text!.toUpperCase() : t.text!, { ...t, size: x }); const r = fitLabel(pill, { x: t.x, w: t.w, size: t.size ?? 40 }, d2.w, word, m0);
          layers = layers.map((l) => (l.id === pill.id ? { ...l, w: r.pillW } : l.id === t.id ? { ...l, w: r.textW, size: r.size } : l));
        }
        live({ ...d2, layers: layers.map((l) => { if (l.kind !== 'text' || l.curve || !l.text) return l; const sz = fitWordsSize((l.caps ? l.text.toUpperCase() : l.text).split(/\s+/).filter(Boolean), l.w, l.size ?? 40, (w, size) => measure(w, { ...l, size })); return sz === (l.size ?? 40) ? l : { ...l, size: sz }; }) }); }
      setPromptText(''); say(`Done: ${describeSpec(spec)}.`);
    }
    finally { setBusyPrompt(false); }
  };
  const downloadRef = useRef(download); downloadRef.current = download;
  useEffect(() => registerJarvis('studio', (a) => jarvisRef.current(a)), []);
  // Tell the assistant what is on screen, so "what am I looking at?" is answered about THIS design.
  useEffect(() => {
    if (stage !== 'edit' || !doc) { publishScreen({ page: 'studio', facts: [stage === 'format' ? 'You are choosing a size for a new design (or opening one of your saved designs).' : 'You are choosing a starting look for your design.'] }); return; }
    const texts = doc.layers.filter((l) => l.kind === 'text' && l.text).map((l) => `"${String(l.text).replace(/\s+/g, ' ').slice(0, 40)}"`);
    const kinds = (k: string) => doc.layers.filter((l) => l.kind === k).length;
    const bits = [`${kinds('text')} text`, `${kinds('image')} photo`, `${kinds('rect') + kinds('ellipse') + kinds('poly')} shape`, `${kinds('icon')} icon`, `${kinds('draw')} drawing`].filter((b) => !b.startsWith('0 '));
    const f = FORMATS.find((x) => x.id === doc.formatId);
    publishScreen({ page: 'studio', facts: [
      `Your design "${doc.title}" is a ${f?.name ?? 'custom'} (${Math.round(doc.w)} x ${Math.round(doc.h)}) with ${doc.layers.length} item${doc.layers.length === 1 ? '' : 's'}${bits.length ? ': ' + bits.join(', ') : ''}.`,
      ...(texts.length ? [`Words on it: ${texts.slice(0, 5).join(', ')}.`] : []),
      `Colours: ${doc.palette} palette${doc.transparent ? ', transparent background' : ''}.`,
      layer ? `Selected: ${layer.kind === 'text' ? 'the text "' + String(layer.text || '').slice(0, 30) + '"' : 'a ' + layer.kind}.` : 'Nothing is selected: tap an item to edit it.',
    ] });
  }, [stage, doc, layer]);
  useEffect(() => () => publishScreen(null), []);

  if (!ready) return <div className="min-h-[60vh]" aria-busy="true" />;

  // ================= step 1: size =================
  if (stage === 'format') return (
    <div className="mx-auto w-full max-w-4xl px-4 py-10 sm:px-6 sm:py-14">
      <Link href="/art" className="text-sm text-zinc-500 hover:text-accent">Back to the gallery</Link>
      <h1 className="mt-4 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Design studio</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">Make a poster, flyer or social post in minutes. Choose a size, start from a look, and the coach tells you how to make it better. Nothing is uploaded and nothing costs money.</p>
      <form className="mt-6 rounded-2xl border border-accent/30 bg-accent/5 p-4" onSubmit={(e) => { e.preventDefault(); void designFromPrompt(promptText); }} aria-labelledby="describe">
        <h2 id="describe" className="text-sm font-semibold text-white">Describe it and I will design it</h2>
        <p className="mt-1 text-xs text-zinc-400">Say what it is for, the name, the date and place, and a colour if you like. You can change everything afterwards.</p>
        <div className="mt-3 flex flex-col gap-2 sm:flex-row"><textarea value={promptText} onChange={(e) => setPromptText(e.target.value.slice(0, 400))} rows={2} aria-label="Describe your design" placeholder="A gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm in Ntinda" className="min-h-12 flex-1 resize-y rounded-xl border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-600" />
          <button type="submit" disabled={busyPrompt || promptText.trim().length < 6} className={`${primary} sm:self-end`}><Icon name="spark" size={16} /> {busyPrompt ? 'Designing' : 'Design it'}</button></div>
      </form>
      <section aria-labelledby="mine" className="mt-8">
        <div className="flex items-center justify-between gap-3"><h2 id="mine" className="text-sm font-semibold text-zinc-300">My designs {files.length > 0 && <span className="text-zinc-500">({files.length})</span>}</h2>
          <label className="inline-flex min-h-10 cursor-pointer items-center gap-2 rounded-xl border border-white/10 px-3 text-xs text-zinc-300 hover:border-accent/50"><Icon name="upload" size={14} /> Open a project file<input type="file" accept="application/json,.json" className="sr-only" onChange={(e) => { const f = e.target.files?.[0]; if (f) importProject(f); e.target.value = ''; }} /></label></div>
        {files.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">Your designs are saved on this device automatically. Make your first one below.</p> : (
          <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
            {files.map((f) => (
              <li key={f.id} className="group overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/50">
                <button type="button" onClick={() => void openFile(f.id)} aria-label={`Open ${f.title}`} className="flex aspect-[4/3] w-full cursor-pointer items-center justify-center bg-[#0a0d11] p-2">{f.thumb ? <img src={f.thumb} alt="" className="max-h-full max-w-full rounded-sm shadow-lg shadow-black/50" /> : <Icon name="layout" size={28} className="text-zinc-600" />}</button>
                <div className="p-3">
                  {renaming?.id === f.id
                    ? <form onSubmit={async (e) => { e.preventDefault(); await renameFile(f.id, renaming.value); setRenaming(null); refreshFiles(); }}><input autoFocus aria-label="Design name" value={renaming.value} maxLength={60} onChange={(e) => setRenaming({ id: f.id, value: e.target.value })} onBlur={() => setRenaming(null)} className="h-9 w-full rounded-lg border border-accent bg-zinc-950 px-2 text-sm text-white focus:outline-none" /></form>
                    : <div className="truncate text-sm font-semibold text-white">{f.title}</div>}
                  <div className="mt-0.5 text-[11px] text-zinc-500">{f.w} x {f.h} · {new Date(f.at).toLocaleDateString()}</div>
                  <div className="mt-2 flex gap-1">
                    <button type="button" className="flex h-9 flex-1 cursor-pointer items-center justify-center rounded-lg text-xs text-zinc-300 hover:bg-white/10" onClick={() => void openFile(f.id)}>Open</button>
                    <button type="button" aria-label="Rename" title="Rename" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10" onMouseDown={(e) => e.preventDefault()} onClick={() => setRenaming({ id: f.id, value: f.title })}><Icon name="pencil" size={14} /></button>
                    <button type="button" aria-label="Make a copy" title="Make a copy" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10" onClick={async () => { await duplicateFile(f.id); refreshFiles(); }}><Icon name="copy" size={14} /></button>
                    <button type="button" aria-label="Delete" title="Delete" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15" onClick={() => void removeFile(f)}><Icon name="trash" size={14} /></button>
                  </div>
                </div>
              </li>))}
          </ul>)}
      </section>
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
  const tabs: { id: Tab; label: string; icon: 'layout' | 'layers' | 'plus' | 'pencil' | 'palette' | 'trophy' | 'lightbulb' | 'grid' }[] = [
    { id: 'looks', label: 'Looks', icon: 'layout' }, { id: 'add', label: 'Add', icon: 'plus' }, { id: 'edit', label: 'Edit', icon: 'pencil' }, { id: 'layers', label: 'Layers', icon: 'layers' },
    { id: 'colours', label: 'Colours', icon: 'palette' }, { id: 'page', label: 'Page', icon: 'grid' }, { id: 'coach', label: 'Coach', icon: 'trophy' }, { id: 'learn', label: 'Learn', icon: 'lightbulb' },
  ];
  // Simple view keeps the four tabs most people use; Full shows all of them
  const shownTabs = full ? tabs : tabs.filter((t) => t.id === 'looks' || t.id === 'add' || t.id === 'edit' || t.id === 'colours');
  const swatch = (p: Paint, label: string) => { const c = colorOf(p, pal); const on = !!layer && JSON.stringify(layer.fill) === JSON.stringify(p); return (
    <button key={label} type="button" title={label} aria-label={label} aria-pressed={on} onClick={() => layer && patch(layer.id, { fill: p })} className={`h-9 w-9 cursor-pointer rounded-full border-2 ${on ? 'border-accent' : 'border-white/20'}`} style={{ background: c }} />); };
  type Field = 'fill' | 'fill2' | 'stroke';
  const colourRow = (field: Field, label: string) => {
    if (!layer) return null; const cur = layer[field]; const pick = (p: Paint) => patch(layer.id, { [field]: p } as Partial<Layer>, field === 'fill' ? '' : field);
    const dot = (p: Paint, name: string) => { const on = !!cur && JSON.stringify(cur) === JSON.stringify(p); return <button key={name} type="button" title={name} aria-label={`${label}: ${name}`} aria-pressed={on} onClick={() => pick(p)} className={`h-9 w-9 cursor-pointer rounded-full border-2 ${on ? 'border-accent' : 'border-white/20'}`} style={{ background: colorOf(p, pal) }} />; };
    const eye = typeof window !== 'undefined' && 'EyeDropper' in window;
    return (<div><div className="mb-1 text-xs text-zinc-400">{label}</div><div className="flex flex-wrap items-center gap-2">
      {roles.map((r) => dot({ role: r }, r === 'ink' ? 'Text colour' : r === 'accent' ? 'Accent colour' : r === 'soft' ? 'Soft colour' : 'Background colour'))}
      {dot({ hex: '#ffffff' }, 'White')}{dot({ hex: '#0a0a0a' }, 'Black')}
      <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-white/20" title="Pick any colour" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}>
        <span className="sr-only">Pick any colour</span><input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={colorOf(cur ?? { role: 'ink' }, pal).slice(0, 7)} onChange={(e) => pick({ hex: e.target.value })} /></label>
      {eye && <button type="button" className="flex h-9 cursor-pointer items-center rounded-full border border-white/20 px-3 text-xs text-zinc-300 hover:border-accent/60" onClick={async () => { try { const r = await new (window as unknown as { EyeDropper: new () => { open: () => Promise<{ sRGBHex: string }> } }).EyeDropper().open(); pick({ hex: r.sRGBHex }); } catch { /* cancelled */ } }}>Pick from screen</button>}
    </div></div>);
  };
  const setFilter = (k: keyof NonNullable<Layer['filters']>, v: number) => { if (layer) patch(layer.id, { filters: { ...layer.filters, [k]: v } }, `f${k}`); };
  const PRESETS: [string, NonNullable<Layer['filters']>][] = [['Original', {}], ['Mono', { gray: 100, contrast: 110 }], ['Warm', { sepia: 35, sat: 120 }], ['Vivid', { sat: 165, contrast: 110 }], ['Fade', { contrast: 85, bright: 110, sat: 80 }], ['Cool', { hue: -18, sat: 110 }], ['Dark', { bright: 75, contrast: 125 }]];
  const resizeDoc = (nw: number, nh: number, scale: boolean) => {
    const d = docRef.current; if (!d) return; nw = clamp(Math.round(nw) || d.w, 100, 4000); nh = clamp(Math.round(nh) || d.h, 100, 4000); const fx = nw / d.w, fy = nh / d.h, fm = Math.min(fx, fy);
    set({ ...d, w: nw, h: nh, formatId: FORMATS.find((f) => f.w === nw && f.h === nh)?.id ?? 'custom', layers: scale ? d.layers.map((l) => ({ ...l, x: l.x * fx, y: l.y * fy, w: l.w * fx, h: l.h * fy, size: l.size ? Math.round(l.size * fm) : l.size, strokeW: l.strokeW ? l.strokeW * fm : l.strokeW })) : d.layers });
  };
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
              <div><div className="mb-1 text-xs text-zinc-400">File type</div><div className="flex gap-1.5">{([['png', 'PNG'], ['jpeg', 'JPG'], ['svg', 'SVG'], ['pdf', 'PDF']] as const).map(([k, nm]) => <button key={k} type="button" aria-pressed={exp.type === k} onClick={() => setExp({ ...exp, type: k })} className={`${btn} flex-1 !px-2 text-xs ${exp.type === k ? '!border-accent !text-accent' : ''}`}>{nm}</button>)}</div></div>
              {(exp.type === 'png' || exp.type === 'jpeg') && <div><div className="mb-1 text-xs text-zinc-400">Size</div><div className="flex gap-1.5">{([[1, `${doc.w} x ${doc.h}`], [2, `Big ${doc.w * 2}`], [4, 'Print x4']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={exp.scale === k} onClick={async () => { if (k !== 4) { setExp({ ...exp, scale: k }); return; } try { const r = await premiumPost<{ ok: boolean }>({ action: 'check', feature: 'hires' }); if (r.ok) setExp({ ...exp, scale: 4 }); else setHiresAsk(true); } catch { say('Could not check your access. Try again.'); } }} className={`${btn} flex-1 !px-2 text-xs ${exp.scale === k ? '!border-accent !text-accent' : ''}`}>{n}</button>)}</div>{exp.scale === 4 && <div className="mt-1 text-[11px] text-zinc-500">{Math.round(doc.w * Math.min(4, Math.sqrt(MAX_PIXELS / (doc.w * doc.h))))} x {Math.round(doc.h * Math.min(4, Math.sqrt(MAX_PIXELS / (doc.w * doc.h))))} pixels</div>}</div>}
              {exp.type === 'png' && <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-xs text-zinc-300"><span>Transparent background</span><input type="checkbox" className="h-5 w-5 accent-cyan-400" checked={!!doc.transparent} onChange={(e) => set({ ...doc, transparent: e.target.checked })} /></label>}
              <button type="button" className={`${primary} w-full`} onClick={download}><Icon name="download" size={16} /> Download</button>
              <PremiumStudio doc={doc} render={render} fileName={fileName} apply={(d) => set(d, 'brandkit')} addLogo={loadPhoto} say={say} onDone={() => setMenu(false)} />
              <button type="button" className={`${btn} w-full`} onClick={() => { setMenu(false); void share(); }}>Share to WhatsApp or other apps</button>
              <div className="grid grid-cols-2 gap-2"><button type="button" className={`${btn} !px-2 text-xs`} onClick={() => void copyPic()}>Copy picture</button><button type="button" className={`${btn} !px-2 text-xs`} onClick={() => { setMenu(false); saveProject(); }}>Save project</button></div>
            </div>}
            {hiresAsk && <PremiumDialog open scope="studio" focus="hires" onClose={() => setHiresAsk(false)} onChanged={() => { setHiresAsk(false); setExp((e) => ({ ...e, scale: 4 })); }} />}
          </div>
        </div>
        <div ref={stageRef} className="relative flex min-h-[50dvh] flex-1 flex-col lg:min-h-0 bg-[#0a0d11] bg-[radial-gradient(rgba(255,255,255,0.07)_1px,transparent_1px)] [background-size:18px_18px]" onPointerDown={(e) => { if (e.target === e.currentTarget) setSel(null); }}>
          <div className="flex min-h-0 flex-1 overflow-auto p-3 sm:p-6" onClick={() => setMenu(false)}>
            <div className="relative m-auto shrink-0" style={gd.rulers && fit ? { paddingLeft: RULER, paddingTop: RULER } : undefined}>
              {gd.rulers && fit > 0 && <Rulers doc={doc} g={gd} scale={fit * zoom} onStart={(axis, at, grab) => { const list = axis === 'x' ? gd.gx : gd.gy; if (grab == null && list.length >= 20) { say('That is plenty of guide lines.'); return; } beginGuideDrag(axis, grab, at); }} />}
              {vision && vision !== 'greyscale' && <svg width="0" height="0" aria-hidden className="absolute"><filter id="studio-vision" colorInterpolationFilters="linearRGB"><feColorMatrix type="matrix" values={visionMatrix(vision)} /></filter></svg>}
            <canvas ref={cv} role="img" aria-label={`${doc.title}. Tap a part of the design to edit it.`}
              onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={up} onDoubleClick={(e) => { const h = hitTest(doc, toDoc(e).x, toDoc(e).y); if (h?.kind === 'text') { setSel(h.id); setTab('edit'); setTimeout(() => textRef.current?.focus(), 50); } }}
              className={`block shrink-0 touch-none rounded-sm shadow-2xl shadow-black/70 ring-1 ring-white/10 ${tool === 'brush' || tool === 'mask' ? 'cursor-crosshair' : ''}`} style={{ ...(fit ? { width: Math.round(doc.w * fit * zoom), height: Math.round(doc.h * fit * zoom) } : { width: 'auto', maxHeight: '44vh', aspectRatio: `${doc.w} / ${doc.h}` }), ...(vision ? { filter: vision === 'greyscale' ? 'grayscale(1)' : 'url(#studio-vision)' } : null) }} />
            </div>
          </div>
          {guideLive && <div role="status" className="pointer-events-none absolute left-3 top-3 z-20 rounded-full border border-cyan-400/40 bg-zinc-900/95 px-3 py-1 text-xs text-cyan-200 shadow-lg">{guideLive.axis === 'x' ? 'Across' : 'Down'}: {fmtUnit(pxToUnit(guideLive.at, doc, gd.unit), gd.unit)} {gd.unit}</div>}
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
              <button type="button" aria-label="Show grid" aria-pressed={showGrid} className={`h-10 cursor-pointer rounded-full px-3 text-xs hover:bg-white/10 ${showGrid ? 'text-accent' : 'text-zinc-300'}`} onClick={() => setShowGrid((v) => !v)}>Grid</button>
              <button type="button" aria-label="Fit to screen" className="h-10 min-w-12 cursor-pointer rounded-full px-2 text-xs tabular-nums text-zinc-300 hover:bg-white/10" onClick={() => setZoom(1)}>{Math.round(zoom * 100)}%</button>
              <button type="button" aria-label="Zoom in" className="h-10 w-10 cursor-pointer rounded-full text-lg text-zinc-200 hover:bg-white/10 disabled:opacity-30" disabled={zoom >= 3} onClick={() => setZoom((z) => clamp(+(z + 0.25).toFixed(2), 0.5, 3))}>+</button>
            </div>
          </div>
          {note && <div role="status" className="pointer-events-none absolute inset-x-0 top-3 mx-auto w-fit max-w-[90%] rounded-full bg-zinc-900 px-4 py-2 text-xs text-zinc-100 ring-1 ring-white/15">{note}</div>}
        </div>
        {hint && <p className="flex items-start gap-3 border-t border-white/10 px-4 py-2.5 text-xs text-zinc-400"><span className="flex-1">Tap anything to edit it. Drag to move. Drag a corner to resize and the top dot to turn.</span><button type="button" className="min-h-8 shrink-0 cursor-pointer text-accent" onClick={() => { setHint(false); safe(() => localStorage.setItem('studio_hint', '1'), undefined); }}>Got it</button></p>}
      </section>

      {/* panel */}
      <aside className="flex w-full flex-col border-t border-white/10 lg:h-dvh lg:w-[22rem] lg:shrink-0 lg:border-l lg:border-t-0" aria-label="Design tools">
        <div className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 px-3 py-1.5">
          <span className="text-[11px] text-zinc-500" id="view-label">Tools</span>
          <div role="group" aria-labelledby="view-label" className="flex rounded-full border border-white/10 p-0.5">
            {([['compact', 'Simple'], ['full', 'Full']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={view === k} onClick={() => { setView(k); if (k === 'compact' && !(tab === 'looks' || tab === 'add' || tab === 'edit' || tab === 'colours')) setTab('edit'); }} className={`min-h-8 cursor-pointer rounded-full px-3 text-[11px] transition ${view === k ? 'bg-accent-strong font-semibold text-black' : 'text-zinc-300 hover:text-white'}`}>{n}</button>)}
          </div>
        </div>
        <div role="tablist" aria-label="Tools" className="relative flex shrink-0 overflow-x-auto border-b border-white/10">
          {shownTabs.map((t) => (
            <button key={t.id} role="tab" type="button" aria-selected={tab === t.id} onClick={() => setTab(t.id)} className={`flex min-h-12 min-w-[3.5rem] flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 px-2 text-[11px] transition ${tab === t.id ? 'border-b-2 border-accent text-accent' : 'border-b-2 border-transparent text-zinc-500 hover:text-zinc-200'}`}>
              <Icon name={t.icon} size={16} />{t.label}{t.id === 'coach' && report && <span className="sr-only"> score {report.score}</span>}
            </button>
          ))}
        </div>
        <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-4" role="tabpanel">

          {tab === 'looks' && <>
            <form className="space-y-2 rounded-xl border border-accent/30 bg-accent/5 p-3" onSubmit={(e) => { e.preventDefault(); void designFromPrompt(promptText); }}>
              <label className="block text-xs font-semibold text-zinc-200" htmlFor="studio-describe">Describe it and I will design it</label>
              <textarea id="studio-describe" value={promptText} onChange={(e) => setPromptText(e.target.value.slice(0, 400))} rows={3} placeholder="A flyer for a phone repair shop, call 0700 123 456" className="w-full resize-y rounded-lg border border-white/10 bg-zinc-900 px-3 py-2 text-sm text-white placeholder:text-zinc-600" />
              <button type="submit" disabled={busyPrompt || promptText.trim().length < 6} className={`${primary} w-full`}><Icon name="spark" size={16} /> {busyPrompt ? 'Designing' : 'Design it'}</button></form>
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
              {([['rect', 'Square'], ['round', 'Rounded'], ['ellipse', 'Circle'], ['pill', 'Button'], ['line', 'Line'], ['triangle', 'Triangle'], ['diamond', 'Diamond'], ['pentagon', 'Pentagon'], ['hexagon', 'Hexagon'], ['star', 'Star'], ['burst', 'Burst']] as const).map(([k, n]) => <button key={k} type="button" className={`${btn} !px-2 text-xs`} onClick={() => addShape(k)}>{n}</button>)}
            </div>
            <h3 className="text-xs font-semibold text-zinc-300">Draw</h3>
            <button type="button" aria-pressed={tool === 'brush'} className={`${btn} w-full ${tool === 'brush' ? '!border-accent !text-accent' : ''}`} onClick={() => { setTool(tool === 'brush' ? 'select' : 'brush'); setSel(null); }}><Icon name="pencil" size={16} /> {tool === 'brush' ? 'Drawing on. Tap to stop' : 'Draw with a brush'}</button>
            {tool === 'brush' && <div className="space-y-3 rounded-xl border border-white/10 p-3">
              <div className="flex flex-wrap gap-1.5" role="group" aria-label="Brush types">{BRUSH_PRESETS.map((bp) => <button key={bp.id} type="button" title={bp.hint} aria-pressed={brush.preset === bp.id} onClick={() => setBrush({ ...brush, preset: bp.id, size: bp.size })} className={`${btn} !min-h-9 !px-3 ${brush.preset === bp.id ? '!border-accent !text-accent' : ''}`}>{bp.name}</button>)}</div>
              {range('Brush size', brush.size * 1000, 3, 60, 1, (n) => setBrush({ ...brush, size: n / 1000 }), 'brush', (n) => `${Math.round(n)}`)}
              <div className="flex flex-wrap items-center gap-2">{(['accent', 'ink', 'soft', 'bg'] as Role[]).map((r) => <button key={r} type="button" aria-label={`Brush colour ${r}`} aria-pressed={'role' in brush.paint && brush.paint.role === r} onClick={() => setBrush({ ...brush, paint: { role: r } })} className={`h-9 w-9 cursor-pointer rounded-full border-2 ${'role' in brush.paint && brush.paint.role === r ? 'border-accent' : 'border-white/20'}`} style={{ background: colorOf({ role: r }, pal) }} />)}
                <label className="relative h-9 w-9 cursor-pointer overflow-hidden rounded-full border-2 border-white/20" style={{ background: 'conic-gradient(red, yellow, lime, cyan, blue, magenta, red)' }}><span className="sr-only">Pick any brush colour</span><input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" onChange={(e) => setBrush({ ...brush, paint: { hex: e.target.value } })} /></label></div>
              <p className="text-xs text-zinc-500">Each stroke becomes its own item, so you can move, recolour or delete it afterwards.</p>
            </div>}
            <button type="button" aria-pressed={tool === 'pen'} className={`${btn} w-full ${tool === 'pen' ? '!border-accent !text-accent' : ''}`} onClick={() => { penRef.current = []; setPenN(0); setTool(tool === 'pen' ? 'select' : 'pen'); setSel(null); setExtra([]); paint(); }}><Icon name="pencil" size={16} /> Pen: draw your own shape</button>
            {tool === 'pen' && <div className="space-y-2 rounded-xl border border-white/10 p-3">
              <p className="text-xs text-zinc-400">Tap the design to place points. Tap the first point again to close the shape.</p>
              <div className="flex gap-2"><button type="button" disabled={penN < 2} className={`${btn} flex-1 text-xs`} onClick={() => finishPen(false)}>Finish line</button><button type="button" disabled={penN < 3} className={`${btn} flex-1 text-xs`} onClick={() => finishPen(true)}>Close shape</button></div>
            </div>}
            <h3 className="text-xs font-semibold text-zinc-300">Icons</h3>
            <div className="grid grid-cols-4 gap-2">
              {Object.entries(ICONS).map(([k, ic]) => <button key={k} type="button" aria-label={`Add ${ic.name}`} title={ic.name} className={`${btn} !px-0`} onClick={() => addIcon(k)}>
                <svg viewBox="0 0 24 24" width="22" height="22" aria-hidden fill={ic.fill ? 'currentColor' : 'none'} stroke={ic.fill ? 'none' : 'currentColor'} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d={ic.d} /></svg></button>)}
            </div>
            <h3 className="text-xs font-semibold text-zinc-300">Photo</h3>
            <button type="button" className={`${btn} w-full`} onClick={() => fileRef.current?.click()}><Icon name="plus" size={16} /> {layer?.kind === 'image' ? 'Replace the selected photo' : 'Add a photo from your device'}</button>
            <p className="text-xs text-zinc-500">Photos stay on your device. Use your own pictures or ones you have permission to use.</p>
          </>}

          {tab === 'edit' && !layer && extra.length === 0 && <div className="rounded-xl border border-dashed border-white/10 p-6 text-center text-sm text-zinc-400">Tap any word or shape on the design to edit it.<br /><button type="button" className="mt-3 cursor-pointer text-accent" onClick={() => setTab('add')}>Or add something new</button></div>}

          {tab === 'edit' && layer && extra.length > 0 && <>
            <div className="rounded-xl border border-accent/30 bg-accent/5 p-3 text-sm text-zinc-200">{extra.length + 1} items selected. Drag to move them together.</div>
            <div><div className="mb-1 text-xs text-zinc-400">Line them up with each other</div>
              <div className="grid grid-cols-3 gap-1.5">{([['left', 'Left'], ['centre', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']] as const).map(([k, n]) => <button key={k} type="button" className={`${btn} !min-h-10 !px-2 text-xs`} onClick={() => groupAlign(k, true)}>{n}</button>)}</div></div>
            <div><div className="mb-1 text-xs text-zinc-400">Line them up on the design</div>
              <div className="grid grid-cols-3 gap-1.5">{([['left', 'Left'], ['centre', 'Centre'], ['right', 'Right'], ['top', 'Top'], ['middle', 'Middle'], ['bottom', 'Bottom']] as const).map(([k, n]) => <button key={k} type="button" className={`${btn} !min-h-10 !px-2 text-xs`} onClick={() => groupAlign(k, false)}>{n}</button>)}</div></div>
            <div className="grid grid-cols-2 gap-2"><button type="button" disabled={extra.length < 2} className={`${btn} text-xs`} onClick={() => distribute('x')}>Space evenly across</button><button type="button" disabled={extra.length < 2} className={`${btn} text-xs`} onClick={() => distribute('y')}>Space evenly down</button></div>
            <div className="grid grid-cols-2 gap-2">
              <button type="button" className={btn} onClick={() => groupSet({ locked: true })}>Lock them</button><button type="button" className={btn} onClick={() => groupSet({ hidden: true })}>Hide them</button>
              <button type="button" className={btn} onClick={duplicateGroup}><Icon name="copy" size={15} /> Duplicate</button><button type="button" className={`${btn} !text-red-300`} onClick={removeGroup}><Icon name="trash" size={15} /> Delete</button>
            </div>
            <button type="button" className={`${btn} w-full`} onClick={() => setExtra([])}>Select just one</button>
          </>}

          {tab === 'edit' && layer && extra.length === 0 && <>
            {layer.kind === 'text' && <>
              <label className="block text-xs text-zinc-400">Words
                <textarea ref={textRef} value={layer.text ?? ''} rows={3} maxLength={400} onChange={(e) => patch(layer.id, { text: e.target.value }, 'text')} className="mt-1 w-full resize-y rounded-xl border border-white/10 bg-zinc-900 p-3 text-sm text-white focus:border-accent focus:outline-none" /></label>
              <div><div className="mb-1 text-xs text-zinc-400">Font: <span className="text-zinc-200">{fontOf(layer.font).name}</span></div>
                <div className="mb-1.5 flex gap-1 overflow-x-auto pb-1" role="tablist" aria-label="Font styles">{FONT_CATS.map((c) => <button key={c.id} type="button" role="tab" aria-selected={fontCat === c.id} onClick={() => setFontCat(c.id)} className={`min-h-9 shrink-0 cursor-pointer rounded-full border px-3 text-xs ${fontCat === c.id ? 'border-accent text-accent' : 'border-white/10 text-zinc-400'}`}>{c.name}</button>)}</div>
                <div className="grid max-h-60 grid-cols-2 gap-1.5 overflow-y-auto pr-1">{Object.entries(FONTS).filter(([, f]) => f.cat === fontCat).map(([k, f]) => <button key={k} type="button" aria-pressed={layer.font === k} onClick={() => { void ensureFonts([k]).then(() => fontTick((n) => n + 1)); patch(layer.id, { font: k }); }} className={`min-h-12 cursor-pointer rounded-lg border px-2 text-sm ${layer.font === k ? 'border-accent text-accent' : 'border-white/10 text-zinc-200'}`} style={{ fontFamily: f.css, fontWeight: f.weight }}>{f.name}</button>)}</div></div>
              {range('Size', layer.size ?? 40, 12, Math.round(min * 0.4), 1, (n) => patch(layer.id, { size: n }, 'size'), 'size')}
              <div className="flex gap-1.5">
                {(['left', 'center', 'right'] as const).map((a) => <button key={a} type="button" aria-pressed={layer.align === a} onClick={() => patch(layer.id, { align: a })} className={`${btn} flex-1 !px-2 text-xs capitalize ${layer.align === a ? '!border-accent !text-accent' : ''}`}>{a}</button>)}
                <button type="button" aria-label="Italic" aria-pressed={!!layer.italic} onClick={() => patch(layer.id, { italic: !layer.italic })} className={`${btn} !px-3 text-xs italic ${layer.italic ? '!border-accent !text-accent' : ''}`}>I</button>
                <button type="button" aria-label="Underline" aria-pressed={!!layer.underline} onClick={() => patch(layer.id, { underline: !layer.underline })} className={`${btn} !px-3 text-xs underline ${layer.underline ? '!border-accent !text-accent' : ''}`}>U</button>
                <button type="button" aria-pressed={!!layer.caps} onClick={() => patch(layer.id, { caps: !layer.caps })} className={`${btn} !px-3 text-xs ${layer.caps ? '!border-accent !text-accent' : ''}`}>AA</button>
              </div>
              <div className="flex gap-1.5" role="group" aria-label="Change the letter case">
                {([['upper', 'ABC', 'ALL CAPITALS'], ['lower', 'abc', 'all small'], ['title', 'Abc', 'Each Word Starts Big'], ['sentence', 'Aa.', 'Sentence case']] as [TextCase, string, string][]).map(([k, t, tip]) => <button key={k} type="button" title={tip} aria-label={tip} onClick={() => patch(layer.id, { text: changeCase(layer.text ?? '', k) })} className={`${btn} flex-1 !px-2 text-xs`}>{t}</button>)}
              </div>
              <div className="flex gap-1.5">
                <button type="button" aria-pressed={!!(layer.shadow || layer.fx?.shadow)} onClick={() => patch(layer.id, { shadow: !(layer.shadow || layer.fx?.shadow), fx: undefined })} className={`${btn} flex-1 !px-2 text-xs ${layer.shadow || layer.fx?.shadow ? '!border-accent !text-accent' : ''}`}>Shadow</button>
                <button type="button" aria-pressed={!!layer.outline} onClick={() => patch(layer.id, { outline: layer.outline ? 0 : 0.06 })} className={`${btn} flex-1 !px-2 text-xs ${layer.outline ? '!border-accent !text-accent' : ''}`}>Outline</button>
              </div>
              {range('Curve the words', layer.curve ?? 0, -100, 100, 1, (n) => patch(layer.id, { curve: n }, 'curve'), 'curve', (n) => (n === 0 ? 'Straight' : n > 0 ? `Arch up ${Math.round(n)}` : `Arch down ${Math.round(-n)}`))}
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
            {layer.kind !== 'image' && colourRow('fill', layer.fill2 ? 'First colour' : 'Colour')}
            {range('Opacity', layer.opacity * 100, 5, 100, 1, (n) => patch(layer.id, { opacity: n / 100 }, 'op'), 'op', (n) => `${Math.round(n)}%`)}
            {range('Turn', layer.rot, -180, 180, 1, (n) => patch(layer.id, { rot: n }, 'rot'), 'rot', (n) => `${Math.round(n)} degrees`)}
            {layer.kind === 'poly' && <>{range('Corners', layer.sides ?? 5, 3, 12, 1, (n) => patch(layer.id, { sides: n }, 'sides'), 'sides')}<button type="button" aria-pressed={!!layer.star} className={`${btn} w-full ${layer.star ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { star: !layer.star })}>Star points</button></>}
            {layer.kind === 'draw' && <div className="grid grid-cols-2 gap-2">
              <button type="button" aria-pressed={!!layer.smooth} className={`${btn} !min-h-10 text-xs ${layer.smooth ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { smooth: !layer.smooth })}>Smooth curves</button>
              <button type="button" aria-pressed={!!layer.closed} className={`${btn} !min-h-10 text-xs ${layer.closed ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, layer.closed ? { closed: false, filled: false } : { closed: true })}>Close the shape</button>
              {layer.closed && <button type="button" aria-pressed={!!layer.filled} className={`${btn} col-span-2 !min-h-10 text-xs ${layer.filled ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { filled: !layer.filled })}>Fill it with colour</button>}
            </div>}
            {(layer.kind === 'draw' || layer.kind === 'rect' || layer.kind === 'ellipse' || layer.kind === 'poly') && <div><div className="mb-1 text-xs text-zinc-400">Line style</div><div className="flex gap-1.5">{([['solid', 'Solid'], ['dashed', 'Dashed'], ['dotted', 'Dotted']] as const).map(([k, n]) => <button key={k} type="button" aria-pressed={(layer.dash ?? 'solid') === k} className={`${btn} flex-1 !min-h-9 !px-2 text-xs ${(layer.dash ?? 'solid') === k ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { dash: k })}>{n}</button>)}</div></div>}
            {layer.kind === 'draw' && range('Stroke thickness', layer.strokeW ?? 8, 1, Math.round(min * 0.12), 1, (n) => patch(layer.id, { strokeW: n }, 'sw'), 'sw')}
            {layer.kind === 'image' && <div className="space-y-3 rounded-xl border border-white/10 p-3">
              <div className="text-xs font-semibold text-zinc-300">Photo</div>
              <div className="flex flex-wrap gap-1.5">{PRESETS.map(([n, f]) => <button key={n} type="button" className={`${btn} !min-h-9 !px-3 text-xs`} onClick={() => patch(layer.id, { filters: f })}>{n}</button>)}</div>
              {range('Brightness', layer.filters?.bright ?? 100, 40, 170, 1, (n) => setFilter('bright', n), 'fb', (n) => `${Math.round(n)}%`)}
              {range('Contrast', layer.filters?.contrast ?? 100, 40, 170, 1, (n) => setFilter('contrast', n), 'fc', (n) => `${Math.round(n)}%`)}
              {range('Colour strength', layer.filters?.sat ?? 100, 0, 220, 1, (n) => setFilter('sat', n), 'fs', (n) => `${Math.round(n)}%`)}
              {range('Blur', layer.filters?.blur ?? 0, 0, 24, 1, (n) => setFilter('blur', n), 'fbl')}
              {range('Zoom the photo', (layer.imgZoom ?? 1) * 100, 100, 400, 1, (n) => patch(layer.id, { imgZoom: n / 100 }, 'iz'), 'iz', (n) => `${Math.round(n)}%`)}
              {range('Move left or right', (layer.imgX ?? 0) * 100, -100, 100, 1, (n) => patch(layer.id, { imgX: n / 100 }, 'ix'), 'ix')}
              {range('Move up or down', (layer.imgY ?? 0) * 100, -100, 100, 1, (n) => patch(layer.id, { imgY: n / 100 }, 'iy'), 'iy')}
              <div><div className="mb-1 text-xs text-zinc-400">Crop to a shape</div><div className="flex flex-wrap gap-1.5">{([[undefined, 'Box'], ['circle', 'Circle'], ['hexagon', 'Hexagon'], ['star', 'Star'], ['diamond', 'Diamond'], ['triangle', 'Triangle']] as const).map(([k, n]) => <button key={n} type="button" aria-pressed={(layer.mask ?? undefined) === k} className={`${btn} !min-h-9 !px-3 text-xs ${(layer.mask ?? undefined) === k ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, k === 'circle' ? { mask: 'circle', radius: Math.min(layer.w, layer.h) / 2 } : { mask: k, radius: layer.mask === 'circle' ? 0 : layer.radius })}>{n}</button>)}</div></div>
              <p className="text-xs text-zinc-500">Filters work in Chrome, Edge, Firefox and Samsung Internet. Safari ignores them.</p>
            </div>}
            <div className={full ? 'space-y-4' : 'hidden'}>
            {layer.kind !== 'image' && layer.kind !== 'text' && (layer.fill2
              ? <div className="space-y-3 rounded-xl border border-white/10 p-3">{colourRow('fill2', 'Second colour')}{range('Gradient angle', layer.angle ?? 45, 0, 360, 1, (n) => patch(layer.id, { angle: n }, 'ang'), 'ang', (n) => `${Math.round(n)} degrees`)}<button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, { fill2: undefined })}>Remove the gradient</button></div>
              : <button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, { fill2: { role: 'role' in layer.fill && layer.fill.role === 'accent' ? 'ink' : 'accent' }, angle: 45 })}>Blend into a second colour</button>)}
            {layer.kind === 'text' && (layer.fill2
              ? <div className="space-y-3 rounded-xl border border-white/10 p-3">{colourRow('fill2', 'Second colour')}{range('Gradient angle', layer.angle ?? 0, 0, 360, 1, (n) => patch(layer.id, { angle: n }, 'ang'), 'ang', (n) => `${Math.round(n)} degrees`)}<button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, { fill2: undefined })}>Remove the gradient</button></div>
              : <button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, { fill2: { role: 'role' in layer.fill && layer.fill.role === 'accent' ? 'ink' : 'accent' }, angle: 0 })}>Colour the words with a gradient</button>)}
            {(layer.kind === 'rect' || layer.kind === 'ellipse' || layer.kind === 'poly' || layer.kind === 'image' || layer.kind === 'icon' && ICONS[layer.icon ?? '']?.fill || layer.kind === 'text') && (layer.stroke && (layer.strokeW || layer.outline)
              ? <div className="space-y-3 rounded-xl border border-white/10 p-3">{colourRow('stroke', layer.kind === 'text' ? 'Outline colour' : 'Border colour')}{layer.kind === 'text'
                ? range('Outline thickness', (layer.outline ?? 0.05) * 100, 1, 20, 1, (n) => patch(layer.id, { outline: n / 100 }, 'ot'), 'ot')
                : range('Border thickness', layer.strokeW ?? 6, 1, Math.round(min * 0.06), 1, (n) => patch(layer.id, { strokeW: n }, 'bw'), 'bw')}
                <button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, { stroke: undefined, strokeW: 0, outline: 0 })}>Remove it</button></div>
              : <button type="button" className={`${btn} w-full`} onClick={() => patch(layer.id, layer.kind === 'text' ? { stroke: { role: 'accent' }, outline: 0.05 } : { stroke: { role: 'ink' }, strokeW: Math.max(4, Math.round(min * 0.008)) })}>{layer.kind === 'text' ? 'Add a coloured outline' : 'Add a border'}</button>)}
            </div>
            {full && <ShadowBox layer={layer} patch={patch} />}
            {full && <FadeBox layer={layer} patch={patch} />}
            {full && <MaskBox layer={layer} patch={patch} active={tool === 'mask'} setActive={(v) => setTool(v ? 'mask' : 'select')} brush={mkBrush} setBrush={setMkBrush} undoStroke={undoMaskStroke} />}
            {full && layer.kind === 'image' && <PhotoAdjust layer={layer} im={layer.img ? imgs.current.get(layer.img) : undefined} patch={patch} />}
            <div className="rounded-xl border border-white/10 p-3"><div className="mb-2 text-xs font-semibold text-zinc-300">Effects</div>
              <div className="grid grid-cols-2 gap-2">
                {layer.kind !== 'text' && <button type="button" aria-pressed={!!(layer.shadow || layer.fx?.shadow)} className={`${btn} !min-h-10 text-xs ${layer.shadow || layer.fx?.shadow ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { shadow: !(layer.shadow || layer.fx?.shadow), fx: undefined })}>Shadow</button>}
                {layer.kind !== 'text' && <button type="button" aria-pressed={!!layer.flipX} className={`${btn} !min-h-10 text-xs ${layer.flipX ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { flipX: !layer.flipX })}>Flip sideways</button>}
                {layer.kind !== 'text' && <button type="button" aria-pressed={!!layer.flipY} className={`${btn} !min-h-10 text-xs ${layer.flipY ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { flipY: !layer.flipY })}>Flip upside down</button>}
                <button type="button" aria-pressed={!!layer.locked} className={`${btn} !min-h-10 text-xs ${layer.locked ? '!border-accent !text-accent' : ''}`} onClick={() => patch(layer.id, { locked: !layer.locked })}>{layer.locked ? 'Locked in place' : 'Lock in place'}</button>
              </div>
              <label className={`mt-3 text-xs text-zinc-400 ${full ? 'block' : 'hidden'}`}>Blend with what is behind
                <select value={layer.blend ?? 'source-over'} onChange={(e) => patch(layer.id, { blend: e.target.value as Layer['blend'] })} className="mt-1 h-11 w-full rounded-xl border border-white/10 bg-zinc-900 px-3 text-sm text-white">{BLENDS.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}</select></label>
            </div>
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
                  <button type="button" aria-label={l.locked ? 'Unlock' : 'Lock'} aria-pressed={!!l.locked} className={`flex h-10 w-9 cursor-pointer items-center justify-center rounded-lg text-xs hover:bg-white/10 ${l.locked ? 'text-accent' : 'text-zinc-500'}`} onClick={() => patch(l.id, { locked: !l.locked })}><Icon name="lock" size={14} /></button>
                  <button type="button" aria-label="Move up" className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10" onClick={() => moveLayer(l.id, 1)}><Icon name="arrowUp" size={14} /></button>
                  <button type="button" aria-label="Move down" className="flex h-10 w-8 cursor-pointer items-center justify-center rounded-lg text-zinc-300 hover:bg-white/10" onClick={() => moveLayer(l.id, -1)}><Icon name="arrowUp" size={14} className="rotate-180" /></button>
                </li>))}
            </ul>
            {full && <HistoryList past={hist.current.past} now={doc} future={hist.current.future.length} jump={jumpBack} />}
          </>}

          {tab === 'colours' && <>
            <p className="text-xs text-zinc-400">Pick a palette. Everything on the design changes together, and the colours always go well with each other.</p>
            <div className="text-xs text-zinc-400">Background</div>
            <div className="flex flex-wrap gap-1.5">{BG_STYLES.map((b) => <button key={b.id} type="button" aria-pressed={(doc.bgStyle ?? 'solid') === b.id} onClick={() => { const d = docRef.current; if (d) set({ ...d, bgStyle: b.id }); }} className={`${btn} !min-h-9 !px-3 text-xs ${(doc.bgStyle ?? 'solid') === b.id ? '!border-accent !text-accent' : ''}`}>{b.name}</button>)}</div>
            <div className="flex items-center gap-3">
              <label className="relative h-10 w-10 shrink-0 cursor-pointer overflow-hidden rounded-full border-2 border-white/20" style={{ background: doc.bgColor || pal.bg }}><span className="sr-only">Background colour</span><input type="color" className="absolute inset-0 h-full w-full cursor-pointer opacity-0" value={(doc.bgColor || pal.bg).slice(0, 7)} onChange={(e) => set({ ...doc, bgColor: e.target.value, transparent: false })} /></label>
              <span className="text-xs text-zinc-400">Any background colour</span>
              {doc.bgColor && <button type="button" className="ml-auto cursor-pointer text-xs text-accent" onClick={() => set({ ...doc, bgColor: undefined })}>Use palette</button>}
            </div>
            <label className="flex min-h-10 cursor-pointer items-center justify-between gap-3 text-xs text-zinc-300"><span>Transparent background (PNG)</span><input type="checkbox" className="h-5 w-5 accent-cyan-400" checked={!!doc.transparent} onChange={(e) => set({ ...doc, transparent: e.target.checked })} /></label>
            <div className="rounded-xl border border-white/10 p-3"><div className="mb-2 text-xs font-semibold text-zinc-300">Canvas size</div>
              <div className="flex items-center gap-2"><input aria-label="Width" inputMode="numeric" className="h-11 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-white" defaultValue={doc.w} key={`w${doc.w}`} onBlur={(e) => resizeDoc(+e.target.value, doc.h, true)} /><span className="text-zinc-500">x</span><input aria-label="Height" inputMode="numeric" className="h-11 w-full rounded-lg border border-white/10 bg-zinc-900 px-3 text-sm text-white" defaultValue={doc.h} key={`h${doc.h}`} onBlur={(e) => resizeDoc(doc.w, +e.target.value, true)} /></div>
              <div className="mt-2 flex flex-wrap gap-1.5">{FORMATS.map((f) => <button key={f.id} type="button" className={`${btn} !min-h-9 !px-3 text-xs`} onClick={() => resizeDoc(f.w, f.h, true)}>{f.name}</button>)}</div>
              <p className="mt-2 text-xs text-zinc-500">Everything on the design scales with the canvas. Up to 4000 pixels.</p></div>
            <ul className="grid grid-cols-2 gap-3">
              {PALETTES.map((p) => <li key={p.id}><button type="button" aria-pressed={doc.palette === p.id} onClick={() => pickPalette(p.id)} className={`w-full cursor-pointer rounded-xl border p-2 text-left ${doc.palette === p.id ? 'border-accent' : 'border-white/10 hover:border-white/30'}`}>
                <span className="flex h-10 overflow-hidden rounded-lg">{[p.bg, p.soft, p.accent, p.ink].map((c, i) => <span key={i} className="flex-1" style={{ background: c }} />)}</span>
                <span className="mt-1.5 block text-xs text-zinc-200">{p.name}</span></button></li>)}
            </ul>
            <FinishBox doc={doc} set={set} />
            <div className="pt-1 text-xs font-semibold text-zinc-300">Colour toolbox</div>
            <ColourManager doc={doc} pal={pal} layer={layer} imgs={imgs.current} simple={!full} brand={brand} saveBrand={saveBrand} vision={vision} setVision={setVision} say={say}
              setDoc={(d) => set(d)} apply={(hex) => { const d = docRef.current; if (!d) return; if (layer) patch(layer.id, { fill: { hex } }); else set({ ...d, bgColor: hex }); }} />
          </>}

          {tab === 'page' && <PagePanel doc={doc} pal={pal} set={set} say={say} showAll={full} />}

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
