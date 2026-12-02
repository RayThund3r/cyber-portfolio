// src/components/market/Waitlist.tsx — "tell me when it is out": one email field, no account.
'use client';
import { useState } from 'react';

export default function Waitlist({ productId, label = 'Tell me when it is out' }: { productId: string; label?: string }) {
  const [email, setEmail] = useState(''); const [state, setState] = useState<'idle' | 'busy' | 'done'>('idle'); const [err, setErr] = useState('');
  const go = async (e: React.FormEvent) => {
    e.preventDefault(); setState('busy'); setErr('');
    try { const r = await fetch('/api/market', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ action: 'waitlist', email, productId, website: '' }) }); const d = await r.json(); if (!r.ok) throw new Error(d.error || 'Could not save that.'); setState('done'); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Could not save that.'); setState('idle'); }
  };
  if (state === 'done') return <p role="status" className="rounded-xl border border-emerald-500/30 bg-emerald-500/10 p-3.5 text-sm text-emerald-200">You are on the list. We will email you once, the day it is ready.</p>;
  return (
    <form onSubmit={go} className="space-y-2" noValidate>
      <div className="flex flex-col gap-2 sm:flex-row">
        <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@example.com" autoComplete="email" aria-label="Your email" className="min-h-12 flex-1 rounded-xl border border-white/10 bg-zinc-950 px-4 text-sm text-white placeholder:text-zinc-600 focus:border-accent focus:outline-none" />
        <button disabled={state === 'busy'} className="min-h-12 cursor-pointer rounded-xl bg-accent-strong px-5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-50">{state === 'busy' ? 'Saving' : label}</button>
      </div>
      {err && <p role="alert" className="text-xs text-rose-300">{err}</p>}
    </form>
  );
}
