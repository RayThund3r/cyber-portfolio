// src/app/builder/page.tsx — template SHOWCASE: grouped by category, animated, live pricing, view → edit
'use client';

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import gsap from 'gsap';
import { buildSite } from '@/lib/builder/generate';
import { CATEGORIES, categoryOf } from '@/lib/builder/schema';
import type { TemplateDef } from '@/lib/builder/templates';
import { CURRENCIES, FALLBACK_RATES, effectiveUGX, formatMoney, type Rates } from '@/lib/builder/pricing';
import SiteViewer from '@/components/builder/SiteViewer';
import { thumbHtml, thumbSandbox } from '@/lib/builder/thumb';
import BrandTray from '@/components/builder/BrandTray';
import { applyBrand, cleanBrand, isDefaultBrand, type Brand } from '@/lib/builder/tryBrand';
import Portal from '@/components/ui/Portal';
import { post, lsGet, lsSet, fetchStatus, downloadProject, type OrderStatus } from '@/components/builder/lib';
import PurchasePanel from '@/components/builder/PurchaseFlow';
import { CategoryIcon, IconCart, IconCheckCircle, IconClock, IconClose, IconDownload, IconEye, IconPencil, IconSearch, IconSparkle, IconWhatsApp, IconBack } from '@/components/builder/icons';
import { CardSkeleton } from '@/components/builder/ui';
import { dropCopy } from '@/lib/builder/localCopy';
import ImportBackup from '@/components/builder/ImportBackup';
import { forgetProject, readSaved, type SavedProject } from '@/utils/useProjectRef';
import { hasWhatsApp, whatsappLink } from '@/utils/chatEngine/siteConfig';

/** Thumbnail iframe that only mounts when scrolled into view (14 live previews would be heavy otherwise). */
function Thumb({ t }: { t: TemplateDef }) {
  const host = useRef<HTMLDivElement>(null);
  const [vis, setVis] = useState(false);
  useEffect(() => {
    const el = host.current;
    if (!el) return;
    if (!('IntersectionObserver' in window)) { setVis(true); return; }
    const io = new IntersectionObserver((es) => { if (es[0].isIntersecting) { setVis(true); io.disconnect(); } }, { rootMargin: '300px' });
    io.observe(el);
    return () => io.disconnect();
  }, []);
  // Classic designs are static pictures (scripts removed); Pro designs are drawn by their script, so they keep it (see lib/builder/thumb.ts).
  // 'preview' shows all sections immediately.
  const html = useMemo(() => (vis ? thumbHtml(t.config.kind, buildSite(t.config, { mode: 'preview', assetSrc: () => '' }).html) : ''), [vis, t]);
  return (
    <div ref={host} className="relative aspect-[16/10] overflow-hidden bg-zinc-900 border-b border-zinc-800">
      {vis ? (
        // hover slowly "scrolls" the page so people can see more of the design
        <div className="absolute top-0 left-0 w-full h-[210%] transition-transform duration-[2800ms] ease-in-out group-hover:-translate-y-[44%] group-focus-within:-translate-y-[44%] motion-reduce:transition-none">
          <iframe title={`${t.name} preview`} sandbox={thumbSandbox(t.config.kind)} srcDoc={html} loading="lazy" tabIndex={-1} aria-hidden="true" className="absolute top-0 left-0 border-0 pointer-events-none origin-top-left w-[333.4%] h-[333.4%] scale-[0.3] bg-white" />
        </div>
      ) : <div className="absolute inset-0 animate-pulse bg-zinc-800/50" />}
    </div>
  );
}

export default function Showcase() {
  const router = useRouter();
  const grid = useRef<HTMLDivElement>(null);
  const [templates, setTemplates] = useState<TemplateDef[] | null>(null);
  const [rates, setRates] = useState<Rates>(FALLBACK_RATES);
  const [cur, setCur] = useState('UGX');
  const [cat, setCat] = useState<string>('all');
  const [q, setQ] = useState('');
  const [sort, setSort] = useState<'featured' | 'low' | 'high' | 'name'>('featured');
  const [saved, setSaved] = useState<SavedProject[]>([]);
  const [busy, setBusy] = useState<string | null>(null);
  const [err, setErr] = useState('');
  const [link, setLink] = useState('');
  const [preview, setPreview] = useState<TemplateDef | null>(null);
  const [brand, setBrand] = useState<Brand>({});   // "Try your brand" choices for the design being previewed
  useEffect(() => { setBrand({}); }, [preview?.id]);
  const previewCfg = useMemo(() => (preview ? applyBrand(preview.config, brand) : null), [preview, brand]);
  // Purchase sheet: either a gallery design (new order) or a saved project (continue / download).
  const [buying, setBuying] = useState<{ tpl?: TemplateDef; project?: { id: string; key: string; name: string } } | null>(null);
  const [orders, setOrders] = useState<Record<string, OrderStatus | 'none'>>({});
  const [dlBusy, setDlBusy] = useState('');

  useEffect(() => {
    // If the live catalogue cannot be reached (server hiccup, bad connection, blocked request) the gallery must never be empty:
    // fall back to the designs that ship inside the page itself.
    const builtIn = () => import('@/lib/builder/templates').then((m) => m.PRESETS.filter((t) => t.enabled));
    fetch('/api/builder/templates')
      .then((r) => { if (!r.ok) throw new Error('catalogue ' + r.status); return r.json(); })
      .then((d) => { if (Array.isArray(d.templates) && d.templates.length) setTemplates(d.templates); else throw new Error('empty'); })
      .catch(() => builtIn().then(setTemplates).catch(() => setTemplates([])));
    fetch('/api/rates').then((r) => r.json()).then((r) => r?.rates?.UGX && setRates(r)).catch(() => {});
    setSaved(readSaved());
    const c = lsGet('sys_currency'); if (c && CURRENCIES.some((x) => x.code === c)) setCur(c);
  }, []);
  useEffect(() => { lsSet('sys_currency', cur); }, [cur]);
  // The server is the only source of truth for "paid": ask it for each saved project (kept light: no pictures, no config).
  const loadOrders = useCallback((list: SavedProject[]) => {
    list.slice(0, 12).forEach((sp) => {
      if (!sp.key) return;
      fetchStatus(sp.id, sp.key).then((st) => setOrders((o) => ({ ...o, [sp.id]: st }))).catch(() => setOrders((o) => ({ ...o, [sp.id]: 'none' })));
    });
  }, []);
  useEffect(() => { loadOrders(saved); }, [saved, loadOrders]);
  const download = async (sp: SavedProject) => {
    setDlBusy(sp.id); setErr('');
    try { await downloadProject(sp.id, sp.key); } catch (e: any) { setErr(e.message || 'Download failed'); } finally { setDlBusy(''); }
  };
  useEffect(() => { document.body.style.overflow = preview ? 'hidden' : ''; return () => { document.body.style.overflow = ''; }; }, [preview]);

  const ugx = (t: TemplateDef) => effectiveUGX(t, rates.rates.UGX);

  const filtered = useMemo(() => {
    const term = q.trim().toLowerCase();
    let list = (templates || []).filter((t) => (cat === 'all' || t.category === cat) && (!term || `${t.name} ${t.description} ${categoryOf(t.category).label}`.toLowerCase().includes(term)));
    if (sort === 'low') list = [...list].sort((a, b) => (ugx(a) ?? 1e12) - (ugx(b) ?? 1e12));
    if (sort === 'high') list = [...list].sort((a, b) => (ugx(b) ?? -1) - (ugx(a) ?? -1));
    if (sort === 'name') list = [...list].sort((a, b) => a.name.localeCompare(b.name));
    return list;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [templates, cat, q, sort, rates]);

  const counts = useMemo(() => { const m: Record<string, number> = {}; (templates || []).forEach((t) => (m[t.category] = (m[t.category] || 0) + 1)); return m; }, [templates]);
  const grouped = cat === 'all' && !q.trim() && sort === 'featured';
  const groups = useMemo(() => CATEGORIES.map((c) => ({ c, items: filtered.filter((t) => t.category === c.id) })).filter((g) => g.items.length), [filtered]);

  // gentle staggered entrance whenever the visible set changes (skipped for reduced motion)
  const sig = filtered.map((t) => t.id).join(',') + (grouped ? 'g' : 'f');
  useEffect(() => {
    if (!grid.current || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const cards = grid.current.querySelectorAll('.tpl-card');
    if (!cards.length) return;
    const t = gsap.fromTo(cards, { y: 26, opacity: 0, scale: 0.97 }, { y: 0, opacity: 1, scale: 1, duration: 0.55, ease: 'power3.out', stagger: { each: 0.045, from: 'start' }, clearProps: 'transform' });
    return () => { t.kill(); gsap.set(cards, { opacity: 1, clearProps: 'transform' }); };
  }, [sig]);

  const start = useCallback(async (tpl: TemplateDef) => {
    setBusy(tpl.id); setErr('');
    try {
      const d = await post('/api/builder', { action: 'create', templateId: tpl.id, ...(isDefaultBrand(brand) ? {} : { brand: cleanBrand(brand) }) });
      router.push(`/builder/edit?id=${d.id}&key=${encodeURIComponent(d.key)}`);
    } catch (e: any) { setErr(e.message); setBusy(null); }
  }, [router, brand]);

  const openLink = () => {
    try {
      const u = new URL(link.trim(), window.location.origin);
      const id = u.searchParams.get('id'), key = u.searchParams.get('key');
      if (id && key) { router.push(`/builder/edit?id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`); return; }
    } catch { /* ignore */ }
    setErr('Paste the full edit link you saved (it contains id= and key=).');
  };

  const price = (t: TemplateDef) => {
    const u = ugx(t);
    return (
      <div>
        <div className="text-base font-semibold text-zinc-50">{formatMoney(u, cur, rates)}</div>
        {u !== null && u > 0 && cur !== 'UGX' && <div className="text-[11px] text-zinc-500">about {formatMoney(u, 'UGX', rates)}, paid in UGX</div>}
      </div>
    );
  };

  // NOTE: a render function, NOT a nested component: a nested component would remount (and reload every live thumbnail) on each keystroke
  const card = (t: TemplateDef) => (
    <article key={t.id} className="tpl-card group flex flex-col overflow-hidden rounded-2xl border border-zinc-800 bg-zinc-900/50 shadow-sm shadow-black/20 transition-[transform,box-shadow,border-color] duration-300 hover:-translate-y-1 hover:border-accent/50 hover:shadow-[0_18px_44px_-18px_rgb(var(--accent-rgb)/0.35)] focus-within:border-accent/60">
      <button onClick={() => setPreview(t)} aria-label={`Preview ${t.name}`} className="block w-full cursor-pointer text-left">
        <div className="relative">
          <Thumb t={t} />
          {t.tag && <span className="absolute left-3 top-3 rounded-full bg-accent-strong px-2.5 py-0.5 text-[11px] font-semibold text-black shadow">{t.tag}</span>}
          <span className="absolute inset-0 flex items-center justify-center bg-black/0 transition-colors group-hover:bg-black/45"><span className="inline-flex translate-y-2 items-center gap-1.5 rounded-full bg-white px-4 py-2 text-xs font-semibold text-black opacity-0 shadow-lg transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100"><IconEye size={14} /> Live preview</span></span>
        </div>
      </button>
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        <div>
          <span className="inline-flex items-center gap-1.5 text-[11px] font-medium text-accent"><CategoryIcon id={t.category} size={13} />{categoryOf(t.category).label}</span>
          <h3 className="mt-1 text-lg font-semibold leading-snug text-zinc-50">{t.name}</h3>
          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-zinc-400">{t.description}</p>
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 border-t border-zinc-800/80 pt-3">
          {price(t)}
          <div className="flex gap-2">
            <button onClick={() => setPreview(t)} className="min-h-11 cursor-pointer rounded-xl border border-zinc-700 px-3.5 text-xs font-medium text-zinc-200 transition hover:border-zinc-400">View</button>
            <button onClick={() => setBuying({ tpl: t })} className="inline-flex min-h-11 cursor-pointer items-center gap-1.5 rounded-xl bg-accent-strong px-3.5 text-xs font-semibold text-black transition hover:brightness-110"><IconCart size={14} /> Buy</button>
          </div>
        </div>
      </div>
    </article>
  );

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      <main className="max-w-7xl mx-auto px-4 sm:px-8 py-8 space-y-10">
        <Link href="/" className="hit inline-flex items-center gap-1.5 text-sm text-zinc-400 transition hover:text-accent"><IconBack size={14} /> Back to home</Link>

        <header data-hero className="relative overflow-hidden rounded-3xl border border-zinc-800 bg-zinc-900/40 px-5 py-9 sm:px-10 sm:py-14">
          <div aria-hidden="true" className="pointer-events-none absolute -right-24 -top-24 h-72 w-72 rounded-full bg-accent/15 blur-3xl" />
          <div aria-hidden="true" className="bld-scan pointer-events-none absolute inset-0 opacity-60" />
          <div className="relative max-w-3xl">
            <p data-hero-item className="inline-flex items-center gap-2 rounded-full border border-accent/30 bg-accent/10 px-3 py-1 text-xs font-medium text-accent"><IconSparkle size={13} /> Website builder</p>
            <h1 data-hero-title className="mt-4 text-3xl font-bold leading-tight tracking-tight text-zinc-50 sm:text-5xl">A finished website, ready to edit and download.</h1>
            <p data-hero-item className="mt-4 max-w-2xl text-base leading-relaxed text-zinc-400 sm:text-lg">Choose a design, change every word, picture and colour in the visual editor, then pay once and download your site. No monthly fees.</p>
            <dl data-hero-item className="mt-7 grid max-w-xl grid-cols-3 gap-3 text-center">
              {[[String(templates?.length ?? '...'), 'designs'], [String(Object.keys(counts).length || '...'), 'categories'], ['Once', 'one payment']].map(([n, l]) => (
                <div key={l} className="rounded-2xl border border-zinc-800 bg-zinc-950/60 px-2 py-3"><dt className="text-xl font-semibold text-zinc-50 sm:text-2xl">{n}</dt><dd className="text-xs text-zinc-500">{l}</dd></div>
              ))}
            </dl>
          </div>
        </header>

        <ol className="grid gap-3 sm:grid-cols-3" aria-label="How it works">
          {[[IconEye, 'Preview', 'Open any design and scroll through it live, on phone or desktop size.'], [IconPencil, 'Make it yours', 'Edit text, pictures, colours and sections. The AI helper can write and translate for you.'], [IconDownload, 'Download', 'Pay by mobile money and get your website files to host anywhere.']].map(([Ic, h, d], i) => (
            <li key={String(h)} className="flex items-start gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/30 p-4">
              <span className="flex h-10 w-10 flex-none items-center justify-center rounded-xl bg-accent/12 text-accent">{(() => { const I = Ic as any; return <I size={18} />; })()}</span>
              <div><div className="text-sm font-semibold text-zinc-100">Step {i + 1}: {h as string}</div><p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{d as string}</p></div>
            </li>
          ))}
        </ol>

        {saved.length > 0 && (
          <section aria-labelledby="mine">
            <h2 id="mine" className="mb-3 text-lg font-semibold text-zinc-100">Your projects on this device</h2>
            <ul className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3">
              {saved.map((sp) => {
                const o = orders[sp.id];
                const st = o && o !== 'none' ? o : null;
                const paid = !!st?.order?.paid;
                return (
                <li key={sp.id} className="flex flex-col gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-4">
                  <div className="flex items-center gap-2">
                    <div className="flex-1 min-w-0"><div className="text-sm font-semibold truncate">{sp.name}</div><div className="text-[11px] font-mono text-zinc-500 truncate">{sp.id}{sp.template ? ` · ${sp.template}` : ''}</div></div>
                    {st === null && o === undefined ? <span className="bld-skel h-5 w-20 rounded-full" aria-hidden="true" /> : paid
                      ? <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/40 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-mono text-emerald-300"><IconCheckCircle size={12} /> PAID</span>
                      : st?.order ? <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-mono text-amber-300"><IconClock size={12} /> AWAITING PAYMENT</span>
                      : <span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[10px] font-mono text-zinc-400">DRAFT</span>}
                    <button aria-label={`Remove ${sp.name} from this device`} onClick={() => { forgetProject(sp.id); dropCopy(sp.id); setSaved(readSaved()); }} className="text-zinc-500 hover:text-red-400 cursor-pointer min-h-11 min-w-9 flex items-center justify-center"><IconClose size={16} /></button>
                  </div>
                  <div className="flex gap-2 flex-wrap">
                    <Link href={`/builder/view?id=${sp.id}`} className="min-h-11 inline-flex items-center px-3 rounded border border-zinc-700 text-xs font-mono hover:border-zinc-400">View</Link>
                    <Link href={`/builder/edit?id=${sp.id}`} className="min-h-11 inline-flex items-center gap-1.5 px-3 rounded border border-zinc-700 text-xs font-mono hover:border-zinc-400"><IconPencil size={14} /> Edit</Link>
                    {paid
                      ? <button disabled={dlBusy === sp.id} onClick={() => download(sp)} className="min-h-11 inline-flex items-center gap-1.5 px-3 rounded bg-emerald-500 text-black text-xs font-mono font-semibold hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"><IconDownload size={14} /> {dlBusy === sp.id ? 'Preparing…' : 'Download'}</button>
                      : <button onClick={() => setBuying({ project: { id: sp.id, key: sp.key, name: sp.name } })} className="min-h-11 inline-flex items-center gap-1.5 px-3 rounded bg-accent-strong text-black text-xs font-mono font-semibold hover:brightness-110 cursor-pointer"><IconCart size={14} /> {st?.order ? 'Pay / check' : 'Buy'}</button>}
                  </div>
                </li>
              ); })}
            </ul>
          </section>
        )}

        {/* toolbar */}
        <section aria-label="Filter templates" className="sticky top-0 z-30 -mx-4 space-y-3 border-b sm:static sm:z-auto border-zinc-800 bg-zinc-950/90 px-4 py-3 backdrop-blur sm:-mx-8 sm:px-8">
          <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden sm:flex-wrap sm:overflow-visible [mask-image:linear-gradient(to_right,#000_92%,transparent)] sm:[mask-image:none]" role="tablist" aria-label="Categories">
            {[{ id: 'all', label: 'All' }, ...CATEGORIES.filter((c) => counts[c.id])].map((c) => {
              const on = cat === c.id;
              return (
                <button key={c.id} role="tab" aria-selected={on} onClick={() => setCat(c.id)} className={`shrink-0 min-h-10 inline-flex items-center gap-1.5 px-3.5 rounded-full border text-xs font-mono cursor-pointer transition-colors ${on ? 'bg-accent-strong border-accent-strong text-black font-semibold' : 'border-zinc-700 text-zinc-300 hover:border-zinc-400'}`}>
                  {c.id === 'all' ? <IconSparkle size={14} /> : <CategoryIcon id={c.id} size={14} />} {c.label} <span className={on ? 'opacity-70' : 'text-zinc-500'}>{c.id === 'all' ? templates?.length ?? '' : counts[c.id]}</span>
                </button>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2 text-sm">
            <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search designs…" aria-label="Search templates" className="flex-1 min-w-[10rem] min-h-11 bg-zinc-900 border border-zinc-800 rounded px-3 text-base sm:text-sm focus:outline-none focus:border-accent" />
            <select value={sort} onChange={(e) => setSort(e.target.value as any)} aria-label="Sort" className="bg-zinc-900 border border-zinc-800 rounded px-2 min-h-11 text-base sm:text-sm"><option value="featured">Featured</option><option value="low">Price: low to high</option><option value="high">Price: high to low</option><option value="name">Name A–Z</option></select>
            <select value={cur} onChange={(e) => setCur(e.target.value)} aria-label="Currency" className="bg-zinc-900 border border-zinc-800 rounded px-2 min-h-11 text-base sm:text-sm">{CURRENCIES.map((c) => <option key={c.code} value={c.code}>{c.code} - {c.label}</option>)}</select>
          </div>
        </section>

        {err && <p role="alert" className="text-sm text-red-300">{err}</p>}

        <div ref={grid} className="space-y-12 min-h-[40vh]">
          {templates === null ? (
            <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{Array.from({ length: 6 }).map((_, i) => <CardSkeleton key={i} />)}</div>
          ) : filtered.length === 0 ? (
            <div className="text-center py-16 text-zinc-400"><IconSearch size={36} className="mx-auto mb-3 text-zinc-600" />No designs match. <button className="hit underline text-accent cursor-pointer" onClick={() => { setQ(''); setCat('all'); }}>Clear filters</button></div>
          ) : grouped ? (
            groups.map(({ c, items }) => (
              <section key={c.id} aria-labelledby={`cat-${c.id}`}>
                <div className="flex items-baseline justify-between mb-4"><h2 id={`cat-${c.id}`} className="text-xl font-semibold text-zinc-50"><span className="inline-flex items-center gap-2"><CategoryIcon id={c.id} size={20} className="text-accent" /> {c.label} <span className="text-sm font-normal text-zinc-500">{items.length}</span></span></h2><button className="cursor-pointer text-sm text-accent hover:underline" onClick={() => setCat(c.id)}>Show only this</button></div>
                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{items.map(card)}</div>
              </section>
            ))
          ) : (
            <section><p className="mb-4 text-sm text-zinc-500">{filtered.length} design{filtered.length === 1 ? '' : 's'}</p><div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-6">{filtered.map(card)}</div></section>
          )}
        </div>

        <section className="grid gap-6 rounded-3xl border border-zinc-800 bg-zinc-900/30 p-5 text-sm sm:p-7 md:grid-cols-2">
          <div>
            <h2 className="mb-2 text-base font-semibold text-zinc-100">How pricing works</h2>
            <p className="text-zinc-400">Prices follow what comparable premium website templates cost on the big marketplaces, converted <strong className="text-zinc-200">live</strong> into your currency. You pay once, in UGX by mobile money, then download your site. No monthly fees.</p>
            <p className="text-[11px] font-mono text-zinc-500 mt-2">1 USD = {Math.round(rates.rates.UGX).toLocaleString()} UGX · {rates.source === 'fallback' ? 'estimated rate (live rate unavailable)' : `${rates.source} rate, updated ${new Date(rates.updatedAt).toLocaleString('en-UG', { dateStyle: 'medium', timeStyle: 'short' })}`}</p>
          </div>
          <div>
            <h2 className="mb-2 text-base font-semibold text-zinc-100">Open a project from another device</h2>
            <div className="flex gap-2"><input value={link} onChange={(e) => setLink(e.target.value)} placeholder="Paste your edit link…" aria-label="Edit link" className="flex-1 bg-zinc-950 border border-zinc-800 rounded px-3 py-2 focus:outline-none focus:border-accent" /><button onClick={openLink} className="px-3 py-2 rounded border border-zinc-700 text-xs font-mono hover:border-zinc-500 cursor-pointer">Open</button></div>
            <div className="mt-3"><ImportBackup /></div>
            <p className="text-[11px] text-zinc-500 mt-2">Projects save automatically. Keep your edit link private — anyone with it can edit your site.</p>
            <div className="mt-3 flex flex-wrap gap-2 font-mono text-xs"><Link href="/contact?type=design" className="px-3 py-2 rounded border border-zinc-700 hover:border-zinc-500">Need a custom site? Request a design</Link>{hasWhatsApp() && <a href={whatsappLink('Hello, I have a question about the website builder. ')} target="_blank" rel="noopener noreferrer" className="px-3 py-2 rounded border border-emerald-500/50 text-emerald-400 inline-flex items-center gap-1.5"><IconWhatsApp size={14} /> WhatsApp</a>}</div>
          </div>
        </section>
      </main>

      {preview && (
        <Portal>
        <div className="fixed inset-0 z-[65] bg-zinc-950" role="dialog" aria-modal="true" aria-label={`${preview.name} preview`}>
          <SiteViewer
            config={previewCfg || preview.config}
            tray={preview.config.kind === 'pro' ? <BrandTray brand={brand} onChange={setBrand} defaultName={preview.config.pro?.business.name || 'Your business'} /> : undefined}
            title={preview.name}
            subtitle={categoryOf(preview.category).label}
            onClose={() => setPreview(null)}
            actions={<>
              <div className="hidden md:block text-right mr-1">{price(preview)}</div>
              <button onClick={() => setBuying({ tpl: preview })} className="hidden md:inline-flex min-h-10 items-center gap-1.5 px-4 rounded bg-accent-strong text-black text-xs font-mono font-semibold hover:brightness-110 cursor-pointer"><IconCart size={15} /> Buy &amp; download</button>
              <button disabled={busy !== null} onClick={() => start(preview)} className="hidden md:inline-flex min-h-10 items-center gap-1.5 px-4 rounded border border-zinc-600 text-xs font-mono hover:border-zinc-300 disabled:opacity-50 cursor-pointer"><IconPencil size={15} /> {busy === preview.id ? 'Starting…' : 'Customise'}</button>
            </>}
            dock={
              // phones: a sticky bottom bar, always reachable with one thumb
              <div className="md:hidden border-t border-zinc-800 bg-zinc-950/95 backdrop-blur px-3 pt-2 flex items-center gap-2" style={{ paddingBottom: 'calc(0.5rem + env(safe-area-inset-bottom))' }}>
                <div className="min-w-0 flex-1">{price(preview)}</div>
                <button disabled={busy !== null} onClick={() => start(preview)} className="min-h-11 inline-flex items-center gap-1.5 px-3 rounded-lg border border-zinc-600 text-xs font-mono disabled:opacity-50 cursor-pointer"><IconPencil size={15} /> {busy === preview.id ? '…' : 'Edit'}</button>
                <button onClick={() => setBuying({ tpl: preview })} className="min-h-11 inline-flex items-center gap-1.5 px-4 rounded-lg bg-accent-strong text-black text-sm font-mono font-semibold cursor-pointer"><IconCart size={16} /> Buy</button>
              </div>
            }
          />
        </div>
        </Portal>
      )}

      {buying && (
        <Portal>
        <PurchasePanel
          brand={buying.tpl && !buying.project && !isDefaultBrand(brand) ? cleanBrand(brand) : undefined}
          templateId={buying.tpl?.id}
          templateName={buying.tpl?.name ?? buying.project?.name ?? 'Your website'}
          priceUGX={buying.tpl ? ugx(buying.tpl) : null}
          project={buying.project ?? null}
          cur={cur}
          rates={rates}
          onClose={() => { setBuying(null); setSaved(readSaved()); }}
          onChanged={() => { const l = readSaved(); setSaved(l); loadOrders(l); }}
          onEdit={(id, key) => router.push(`/builder/edit?id=${encodeURIComponent(id)}&key=${encodeURIComponent(key)}`)}
        />
        </Portal>
      )}
    </div>
  );
}
