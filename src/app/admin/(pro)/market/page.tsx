// src/app/admin/(pro)/market/page.tsx — the software marketplace: products, orders to confirm, waiting list, earnings.
'use client';
import { useState } from 'react';
import { api, relTime, useApi } from '@/lib/admin/client';
import { AButton, Badge, Card, Empty, ErrorBox, Field, inputCls, PageHead, Skel, Stat, Tabs, Toggle, useToast, compactUGX } from '@/components/admin/ui';
import { ask } from '@/lib/dialog';
import { CATEGORIES, PLATFORMS, fmtUGX, type Order, type Product, type WaitEntry } from '@/lib/market';

interface Data { products: Product[]; orders: Order[]; waitlist: WaitEntry[]; stats: { revenue: number; revenue30: number; sales: number; free: number; pending: number; waiting: number } }
const blank = (): Product => ({ id: '', slug: '', name: '', tagline: '', description: '', category: 'Tool', priceUGX: 0, status: 'draft', featured: false, version: '1.0.0', platforms: ['Windows'], size: '', requirements: '', features: [], releases: [], downloadUrl: '', demoUrl: '', maxDownloads: 5, linkDays: 30, createdAt: '', updatedAt: '', notifiedAt: '' });

function Editor({ start, onClose, onSaved }: { start: Product; onClose: () => void; onSaved: () => void }) {
  const toast = useToast(); const [p, setP] = useState<Product>(start); const [busy, setBusy] = useState(false);
  const set = (patch: Partial<Product>) => setP({ ...p, ...patch });
  const save = async () => {
    setBusy(true);
    try { await api('/api/admin/market', { method: 'POST', body: { action: 'product.save', product: p } }); toast(p.status === 'live' ? 'Saved and live. People on the waiting list are being told.' : 'Saved.'); onSaved(); onClose(); }
    catch (e) { toast(e instanceof Error ? e.message : 'Could not save', 'err'); } finally { setBusy(false); }
  };
  const needsFile = p.status === 'live' && !p.downloadUrl;
  return (
    <Card title={p.id ? `Edit ${start.name}` : 'New software'} icon="cube" right={<AButton small onClick={onClose}>Close</AButton>}>
      <div className="grid gap-3 sm:grid-cols-2">
        <Field label="Name"><input className={inputCls} value={p.name} maxLength={80} onChange={(e) => set({ name: e.target.value })} /></Field>
        <Field label="Category"><select className={inputCls} value={p.category} onChange={(e) => set({ category: e.target.value })}>{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></Field>
        <div className="sm:col-span-2"><Field label="One-line pitch"><input className={inputCls} value={p.tagline} maxLength={140} onChange={(e) => set({ tagline: e.target.value })} placeholder="What it does, in plain words" /></Field></div>
        <div className="sm:col-span-2"><Field label="Description" hint="Plain text with ## headings and - bullet lists."><textarea className={`${inputCls} min-h-40`} value={p.description} maxLength={6000} onChange={(e) => set({ description: e.target.value })} /></Field></div>
        <div className="sm:col-span-2"><Field label="Key features" hint="One per line, up to 12."><textarea className={`${inputCls} min-h-24`} value={p.features.join('\n')} onChange={(e) => set({ features: e.target.value.split('\n').slice(0, 12) })} /></Field></div>
        <Field label="Status" hint="Draft is hidden. Coming soon shows a waiting list. Live can be bought."><select className={inputCls} value={p.status} onChange={(e) => set({ status: e.target.value as Product['status'] })}><option value="draft">Draft (hidden)</option><option value="soon">Coming soon (waiting list)</option><option value="live">Live (can be bought)</option></select></Field>
        <Field label="Price in UGX" hint="0 makes it free."><input className={inputCls} inputMode="numeric" value={p.priceUGX} onChange={(e) => set({ priceUGX: Number(e.target.value.replace(/\D/g, '')) || 0 })} /></Field>
        <div className="sm:col-span-2"><Field label="Download link (https)" hint="A private link to the file: a GitHub release, Google Drive or Mega link. Buyers never see it, they get a private link that counts downloads."><input className={inputCls} value={p.downloadUrl} onChange={(e) => set({ downloadUrl: e.target.value })} placeholder="https://github.com/you/app/releases/download/v1/app.zip" /></Field></div>
        {needsFile && <p className="text-xs text-amber-300 sm:col-span-2">Add the download link before going live, otherwise it stays on "coming soon" for visitors.</p>}
        <Field label="Version"><input className={inputCls} value={p.version} maxLength={20} onChange={(e) => set({ version: e.target.value })} /></Field>
        <Field label="Size"><input className={inputCls} value={p.size} maxLength={20} onChange={(e) => set({ size: e.target.value })} placeholder="48 MB" /></Field>
        <div className="sm:col-span-2"><Field label="Platforms"><div className="flex flex-wrap gap-1.5">{PLATFORMS.map((x) => { const on = p.platforms.includes(x); return <button key={x} type="button" aria-pressed={on} onClick={() => set({ platforms: on ? p.platforms.filter((y) => y !== x) : [...p.platforms, x] })} className={`min-h-9 cursor-pointer rounded-full border px-3 text-xs ${on ? 'border-accent bg-accent/15 text-accent' : 'border-zinc-700 text-zinc-400'}`}>{x}</button>; })}</div></Field></div>
        <div className="sm:col-span-2"><Field label="Needs"><input className={inputCls} value={p.requirements} maxLength={200} onChange={(e) => set({ requirements: e.target.value })} placeholder="Windows 10 or newer, 4 GB memory" /></Field></div>
        <Field label="Demo link (optional)"><input className={inputCls} value={p.demoUrl} onChange={(e) => set({ demoUrl: e.target.value })} placeholder="https://" /></Field>
        <div className="grid grid-cols-2 gap-3"><Field label="Downloads allowed"><input className={inputCls} inputMode="numeric" value={p.maxDownloads} onChange={(e) => set({ maxDownloads: Number(e.target.value.replace(/\D/g, '')) || 1 })} /></Field><Field label="Link valid (days)"><input className={inputCls} inputMode="numeric" value={p.linkDays} onChange={(e) => set({ linkDays: Number(e.target.value.replace(/\D/g, '')) || 1 })} /></Field></div>
        <div className="sm:col-span-2"><Toggle checked={p.featured} onChange={(v) => set({ featured: v })} label="Feature this first on the Software page" /></div>
        <div className="sm:col-span-2"><div className="mb-1.5 flex items-center justify-between text-xs font-medium text-zinc-400"><span>Release notes</span><AButton small icon="plus" onClick={() => set({ releases: [{ v: p.version || '1.0.0', date: new Date().toISOString().slice(0, 10), notes: '' }, ...p.releases] })}>Add release</AButton></div>
          <div className="space-y-2">{p.releases.map((r, i) => <div key={i} className="grid gap-2 rounded-xl border border-zinc-800 p-3 sm:grid-cols-[7rem_9rem_1fr_auto]"><input className={inputCls} value={r.v} placeholder="1.0.1" onChange={(e) => set({ releases: p.releases.map((x, j) => (j === i ? { ...x, v: e.target.value } : x)) })} /><input className={inputCls} value={r.date} placeholder="2026-12-01" onChange={(e) => set({ releases: p.releases.map((x, j) => (j === i ? { ...x, date: e.target.value } : x)) })} /><input className={inputCls} value={r.notes} placeholder="What changed" onChange={(e) => set({ releases: p.releases.map((x, j) => (j === i ? { ...x, notes: e.target.value } : x)) })} /><AButton small danger icon="trash" title="Remove" onClick={() => set({ releases: p.releases.filter((_, j) => j !== i) })} /></div>)}</div></div>
      </div>
      <div className="mt-4 flex flex-wrap gap-2"><AButton variant="solid" onClick={save} disabled={busy || p.name.trim().length < 2}>{busy ? 'Saving' : 'Save'}</AButton><AButton onClick={onClose}>Cancel</AButton></div>
    </Card>
  );
}

export default function MarketPage() {
  const { data, error, loading, reload } = useApi<Data>('/api/admin/market', { every: 30000 });
  const toast = useToast(); const [tab, setTab] = useState<'products' | 'orders' | 'waitlist'>('products'); const [edit, setEdit] = useState<Product | null>(null);
  const act = async (body: Record<string, unknown>, ok: string) => { try { const r = await api<any>('/api/admin/market', { method: 'POST', body }); toast(ok); reload(); return r; } catch (e) { toast(e instanceof Error ? e.message : 'Failed', 'err'); return null; } };
  if (loading && !data) return <div className="space-y-4"><Skel /><Skel h="h-64" /></div>;
  if (error && !data) return <ErrorBox text={error} retry={reload} />;
  if (!data) return null;
  const s = data.stats; const pending = data.orders.filter((o) => o.status === 'pending' && o.txId);
  return (
    <div className="space-y-5">
      <PageHead title="Software" icon="cube" sub="Your download marketplace. Switch it on for visitors in Settings, Optional features." right={<AButton variant="solid" icon="plus" onClick={() => setEdit(blank())}>New software</AButton>} />
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat label="Earned, all time" value={compactUGX(s.revenue)} icon="spark" /><Stat label="Last 30 days" value={compactUGX(s.revenue30)} icon="grid" />
        <Stat label="Paid sales" value={String(s.sales)} hint={`${s.free} free downloads`} icon="cube" /><Stat label="On waiting lists" value={String(s.waiting)} icon="bell" />
      </div>
      {pending.length > 0 && <div role="status" className="rounded-xl border border-amber-400/30 bg-amber-400/[0.06] p-3 text-sm text-amber-100">{pending.length} payment{pending.length === 1 ? '' : 's'} waiting for you to check against your mobile money messages.</div>}
      {edit && <Editor start={edit} onClose={() => setEdit(null)} onSaved={reload} />}
      <Tabs value={tab} onChange={setTab} items={[{ id: 'products', label: `Products (${data.products.length})` }, { id: 'orders', label: `Orders (${data.orders.length})` }, { id: 'waitlist', label: `Waiting list (${data.waitlist.length})` }]} />

      {tab === 'products' && (data.products.length ? <div className="grid gap-3 sm:grid-cols-2">{data.products.map((p) => (
        <Card key={p.id}><div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="truncate text-sm font-semibold text-zinc-100">{p.name}</div><div className="mt-0.5 text-xs text-zinc-500">{p.category} · {fmtUGX(p.priceUGX)} · v{p.version || '?'}</div></div><Badge tone={p.status === 'live' ? 'ok' : p.status === 'soon' ? 'warn' : 'default'}>{p.status === 'soon' ? 'coming soon' : p.status}</Badge></div>
          <div className="mt-3 flex flex-wrap gap-2"><AButton small onClick={() => setEdit(p)}>Edit</AButton>{p.status === 'live' && <a className="inline-flex min-h-8 items-center rounded-lg border border-zinc-700 px-2.5 font-mono text-[11px] text-zinc-300 hover:border-accent/50" href={`/software/${p.slug}`} target="_blank" rel="noreferrer">View page</a>}
            <AButton small danger icon="trash" title="Delete" onClick={async () => { if (await ask(`Delete ${p.name}? Existing buyers keep their order record but can no longer download.`, { danger: true })) act({ action: 'product.delete', id: p.id }, 'Deleted.'); }} /></div></Card>))}</div>
        : <Empty icon="cube" title="No software yet" text="Add your first program. Set it to Coming soon so people can join the waiting list while you finish it." />)}

      {tab === 'orders' && (data.orders.length ? <ul className="space-y-2">{data.orders.map((o) => (
        <li key={o.id} className="rounded-xl border border-zinc-800 bg-zinc-900/40 p-3.5">
          <div className="flex flex-wrap items-center gap-2"><span className="font-mono text-xs text-zinc-400">{o.id}</span><span className="text-sm font-semibold text-zinc-100">{o.productName}</span><Badge tone={o.status === 'paid' ? 'ok' : o.status === 'rejected' ? 'bad' : 'warn'}>{o.status === 'pending' && !o.txId ? 'not paid yet' : o.status}</Badge>{o.auto && o.status === 'paid' && o.amountUGX > 0 && <Badge tone="accent">auto</Badge>}<span className="ml-auto text-sm text-zinc-300">{fmtUGX(o.amountUGX)}</span></div>
          <div className="mt-1 text-xs leading-relaxed text-zinc-500">{o.name} · {o.email}{o.phone ? ` · ${o.phone}` : ''} · {relTime(Date.parse(o.createdAt))}{o.txId ? ` · ${o.network} ${o.txId}` : ''}{o.status === 'paid' ? ` · ${o.downloads} download${o.downloads === 1 ? '' : 's'}` : ''}</div>
          <div className="mt-2 flex flex-wrap gap-2">
            {o.status !== 'paid' && o.txId && <AButton small variant="solid" onClick={() => { if (window.confirm(`Confirm this payment?\n\nOrder ${o.id}: UGX ${o.amountUGX.toLocaleString('en-US')} for ${o.productName}\nTransaction ${o.txId} on ${o.network}\n\nOnly confirm after you have seen it in your mobile-money wallet. The download link is emailed to the buyer straight away.`)) act({ action: 'order.confirm', id: o.id }, 'Confirmed. The download link was emailed.'); }}>Confirm payment</AButton>}
            {o.status === 'pending' && o.txId && <AButton small danger onClick={async () => { if (await ask('Reject this payment? The buyer can submit another transaction ID.', { danger: true })) act({ action: 'order.reject', id: o.id }, 'Rejected.'); }}>Reject</AButton>}
            {o.status === 'paid' && <AButton small onClick={async () => { const r = await act({ action: 'order.resend', id: o.id }, 'Done.'); if (r && !r.sent) toast('Email sending is not set up for customers, so give them their order page link instead.', 'err'); }}>Resend email</AButton>}
            <AButton small danger icon="trash" title="Delete order" onClick={async () => { if (await ask('Delete this order record?', { danger: true })) act({ action: 'order.delete', id: o.id }, 'Deleted.'); }} />
          </div>
        </li>))}</ul> : <Empty icon="mail" title="No orders yet" text="Orders appear here the moment someone starts one." />)}

      {tab === 'waitlist' && <Card title="People waiting" icon="bell">
        {data.waitlist.length ? <><ul className="divide-y divide-zinc-800/70 text-sm">{data.waitlist.map((w) => <li key={w.email + w.productId} className="flex flex-wrap items-center justify-between gap-2 py-2"><span className="text-zinc-200">{w.email}</span><span className="text-xs text-zinc-500">{w.productId === 'any' ? 'any new software' : data.products.find((p) => p.id === w.productId)?.name || 'removed product'} · {w.notified ? 'told' : 'waiting'}</span></li>)}</ul>
          <div className="mt-3 flex flex-wrap gap-2">{data.products.filter((p) => p.status === 'live').map((p) => <AButton key={p.id} small onClick={async () => { const r = await act({ action: 'waitlist.notify', id: p.id }, 'Done.'); if (r) toast(`${r.sent} email${r.sent === 1 ? '' : 's'} sent about ${p.name}.`); }}>Tell the list about {p.name}</AButton>)}</div></>
          : <p className="text-sm text-zinc-500">Nobody yet. Visitors can join from the Software page while a product is coming soon.</p>}
      </Card>}
    </div>
  );
}
