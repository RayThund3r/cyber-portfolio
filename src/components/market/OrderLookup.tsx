// src/components/market/OrderLookup.tsx — find an order again (order number + the email used) and download.
'use client';
import { useCallback, useEffect, useState } from 'react';
import { OrderCard } from './BuyBox';

export default function OrderLookup({ initialId = '', initialEmail = '' }: { initialId?: string; initialEmail?: string }) {
  const [id, setId] = useState(initialId); const [email, setEmail] = useState(initialEmail); const [data, setData] = useState<any>(null); const [err, setErr] = useState(''); const [busy, setBusy] = useState(false);
  const look = useCallback(async (i: string, e: string) => {
    setBusy(true); setErr('');
    try { const r = await fetch(`/api/market?order=${encodeURIComponent(i.trim())}&email=${encodeURIComponent(e.trim())}`, { cache: 'no-store' }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Not found.'); setData(d); }
    catch (x) { setData(null); setErr(x instanceof Error ? x.message : 'Not found.'); } finally { setBusy(false); }
  }, []);
  useEffect(() => { if (initialId && initialEmail) look(initialId, initialEmail); }, [initialId, initialEmail, look]);
  const input = 'min-h-12 w-full rounded-xl border border-white/10 bg-zinc-950 px-4 text-sm text-white placeholder:text-zinc-600 focus:border-accent focus:outline-none';
  return (
    <div className="space-y-5">
      <form onSubmit={(e) => { e.preventDefault(); look(id, email); }} className="space-y-3">
        <input className={`${input} font-mono uppercase`} value={id} onChange={(e) => setId(e.target.value)} placeholder="Order number, like ORD-1A2B3C" aria-label="Order number" required />
        <input className={input} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="The email you ordered with" aria-label="Email" required />
        <button disabled={busy} className="min-h-12 w-full cursor-pointer rounded-xl bg-accent-strong text-sm font-semibold text-black disabled:opacity-50">{busy ? 'Looking' : 'Find my order'}</button>
      </form>
      {err && <p role="alert" className="text-sm text-rose-300">{err}</p>}
      {data?.order && <OrderCard order={data.order} pay={data.pay} email={email} onChange={(o) => setData({ ...data, order: o })} />}
    </div>
  );
}
