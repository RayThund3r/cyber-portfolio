// src/components/market/BuyBox.tsx — buy or download one product: details, mobile-money instructions, transaction ID, then the private download.
'use client';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { fmtUGX } from '@/lib/market';
import UssdPay from '@/components/pay/UssdPay';
import OtherWays from '@/components/pay/OtherWays';

interface OrderView { id: string; productName: string; amountUGX: number; status: 'pending' | 'paid' | 'rejected'; network: string; txId: string; token?: string; licenseKey?: string; expiresAt: string; downloads: number; note: string }
interface Pay { mtnNumber: string; mtnName: string; airtelNumber: string; airtelName: string; note: string; methods?: unknown[] }
const field = 'min-h-12 w-full rounded-xl border border-white/10 bg-zinc-950 px-4 text-sm text-white placeholder:text-zinc-600 focus:border-accent focus:outline-none';
const cta = 'inline-flex min-h-12 w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent-strong px-5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50';

async function call(body: object) { const r = await fetch('/api/market', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ...body, website: '' }) }); const d = await r.json().catch(() => ({})); if (!r.ok) throw new Error(d.error || 'Something went wrong. Please try again.'); return d; }

export function OrderCard({ order, pay, email, onChange }: { order: OrderView; pay: Pay | null; email: string; onChange: (o: OrderView) => void }) {
  const [net, setNet] = useState<'MTN' | 'AIRTEL' | 'OTHER'>('MTN'); const [tx, setTx] = useState(''); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const number = net === 'MTN' ? pay?.mtnNumber : net === 'AIRTEL' ? pay?.airtelNumber : ''; const holder = net === 'MTN' ? pay?.mtnName : net === 'AIRTEL' ? pay?.airtelName : '';
  const extra = Array.isArray(pay?.methods) && pay!.methods!.length > 0;
  // while payment is being checked, look again every 20 seconds
  useEffect(() => {
    if (order.status !== 'pending' || !order.txId) return;
    const t = setInterval(async () => { try { const r = await fetch(`/api/market?order=${encodeURIComponent(order.id)}&email=${encodeURIComponent(email)}`, { cache: 'no-store' }); const d = await r.json(); if (r.ok && d.order && d.order.status !== 'pending') onChange(d.order); } catch { /* try again next time */ } }, 20000);
    return () => clearInterval(t);
  }, [order.id, order.status, order.txId, email, onChange]);
  const submit = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { const d = await call({ action: 'pay', order: order.id, email, network: net, txId: tx }); onChange(d.order); } catch (x) { setErr(x instanceof Error ? x.message : 'Failed'); } finally { setBusy(false); } };

  if (order.status === 'paid') return (
    <div className="space-y-4 rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-5" role="status">
      <div className="flex items-center gap-2 text-sm font-semibold text-emerald-200"><Icon name="check" size={16} /> Ready to download</div>
      <a href={`/api/market/dl?t=${order.token}`} className={cta}><Icon name="download" size={16} /> Download {order.productName}</a>
      {order.licenseKey && <div><div className="text-xs text-zinc-400">Your licence key</div><div className="mt-1 select-all rounded-lg border border-white/10 bg-black/40 px-3 py-2 font-mono text-sm tracking-widest text-white">{order.licenseKey}</div></div>}
      <p className="text-xs leading-relaxed text-zinc-400">Order {order.id}. The link works until {new Date(order.expiresAt).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' })} and is also emailed to you. Keep it private.</p>
    </div>
  );
  if (order.status === 'rejected') return <div className="rounded-2xl border border-rose-500/30 bg-rose-500/10 p-5 text-sm text-rose-200" role="alert">We could not verify that payment{order.note ? `: ${order.note}` : '.'} Check the transaction ID and submit again, or contact us with order {order.id}.</div>;
  if (order.txId) return <div className="rounded-2xl border border-white/10 bg-white/[0.03] p-5 text-sm text-zinc-300" role="status"><div className="font-semibold text-white">Payment received, checking it now</div><p className="mt-1.5 text-xs leading-relaxed text-zinc-400">Order {order.id}, transaction {order.txId}. This page updates by itself and we also email you the moment it is confirmed. It is usually within a few hours.</p></div>;
  return (
    <form onSubmit={submit} className="space-y-4 rounded-2xl border border-accent/30 bg-accent/[0.04] p-5">
      <div className="text-sm font-semibold text-white">Pay {fmtUGX(order.amountUGX)} by mobile money</div>
      <div className={`grid gap-2 ${extra ? 'grid-cols-3' : 'grid-cols-2'}`} role="radiogroup" aria-label="Network">
        {((extra ? ['MTN', 'AIRTEL', 'OTHER'] : ['MTN', 'AIRTEL']) as ('MTN' | 'AIRTEL' | 'OTHER')[]).map((n) => <button key={n} type="button" role="radio" aria-checked={net === n} onClick={() => setNet(n)} className={`min-h-11 cursor-pointer rounded-xl border text-sm font-medium ${net === n ? 'border-accent bg-accent/15 text-accent' : 'border-white/10 text-zinc-300'}`}>{n === 'MTN' ? 'MTN MoMo' : n === 'AIRTEL' ? 'Airtel Money' : 'Other'}</button>)}
      </div>
      {net === 'OTHER' ? null : number ? <div className="rounded-xl bg-black/40 p-3.5 text-sm"><div className="text-xs text-zinc-400">Send exactly {fmtUGX(order.amountUGX)} to</div><div className="mt-1 select-all font-mono text-lg tracking-wide text-white">{number}</div>{holder && <div className="text-xs text-zinc-400">Name: {holder}</div>}<div className="mt-1 text-xs text-zinc-500">Use {order.id} as the reference if it asks for one.</div></div>
        : <p className="rounded-xl bg-amber-500/10 p-3 text-xs text-amber-200">No number is set for {net === 'MTN' ? 'MTN' : 'Airtel'} yet. Try the other network or contact us.</p>}
      {pay && net !== 'OTHER' && order.amountUGX > 0 && <UssdPay amount={order.amountUGX} mtn={pay.mtnNumber} airtel={pay.airtelNumber} mtnName={pay.mtnName} airtelName={pay.airtelName} reference={order.id} />}
      {extra && <OtherWays methods={pay!.methods} reference={order.id} />}
      {pay?.note && <p className="text-xs text-zinc-400">{pay.note}</p>}
      <label className="block text-xs text-zinc-400">Transaction ID from the confirmation SMS
        <input value={tx} onChange={(e) => setTx(e.target.value.toUpperCase())} required minLength={6} maxLength={30} placeholder="e.g. 8A3K2LM9QX" autoCapitalize="characters" autoComplete="off" autoCorrect="off" spellCheck={false} enterKeyHint="send" className={`${field} mt-1 font-mono tracking-wide`} /></label>
      {err && <p role="alert" className="text-xs text-rose-300">{err}</p>}
      <button disabled={busy || tx.trim().length < 6} className={cta}>{busy ? 'Sending' : 'I have paid, send my download'}</button>
      <p className="text-[11px] leading-relaxed text-zinc-500">Order {order.id}. Your link is emailed to you as soon as the payment is confirmed.</p>
    </form>
  );
}

export default function BuyBox({ productId, price, name }: { productId: string; price: number; name: string }) {
  const [f, setF] = useState({ name: '', email: '', phone: '' }); const [busy, setBusy] = useState(false); const [err, setErr] = useState('');
  const [order, setOrder] = useState<OrderView | null>(null); const [pay, setPay] = useState<Pay | null>(null);
  const go = async (e: React.FormEvent) => { e.preventDefault(); setBusy(true); setErr(''); try { const d = await call({ action: 'order', productId, ...f }); setOrder(d.order); setPay(d.pay); } catch (x) { setErr(x instanceof Error ? x.message : 'Failed'); } finally { setBusy(false); } };
  if (order) return <OrderCard order={order} pay={pay} email={f.email} onChange={setOrder} />;
  return (
    <form onSubmit={go} className="space-y-3 rounded-2xl border border-white/10 bg-white/[0.03] p-5">
      <div className="flex items-baseline justify-between"><span className="text-sm font-semibold text-white">{price === 0 ? `Get ${name}` : `Buy ${name}`}</span><span className="text-lg font-bold text-accent">{fmtUGX(price)}</span></div>
      <input className={field} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} placeholder="Your name" required maxLength={80} autoComplete="name" aria-label="Your name" />
      <input className={field} type="email" value={f.email} onChange={(e) => setF({ ...f, email: e.target.value })} placeholder="Email (your link is sent here)" required autoComplete="email" aria-label="Email" />
      <input className={field} type="tel" value={f.phone} onChange={(e) => setF({ ...f, phone: e.target.value })} placeholder="Phone (optional)" autoComplete="tel" aria-label="Phone" />
      {err && <p role="alert" className="text-xs text-rose-300">{err}</p>}
      <button disabled={busy} className={cta}>{busy ? 'One moment' : price === 0 ? 'Get my free download' : 'Continue to payment'}</button>
      <p className="text-[11px] leading-relaxed text-zinc-500">Private download link, licence key included. Your details are used only for this order.</p>
    </form>
  );
}
