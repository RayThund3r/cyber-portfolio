// src/components/track/ReviewForm.tsx — shown on the tracking page once a request is done. One review per request.
'use client';

import { useState } from 'react';
import Icon from '@/components/ui/Icon';
import { inPlace } from '@/utils/chatEngine/siteConfig';

export default function ReviewForm({ id, contact }: { id: string; contact: string }) {
  const [rating, setRating] = useState(5);
  const [text, setText] = useState('');
  const [hp, setHp] = useState('');
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState<'' | 'published' | 'pending'>('');
  const [err, setErr] = useState('');
  const key = `sys_reviewed_${id}`;
  const [already, setAlready] = useState(() => { try { return localStorage.getItem(key) === '1'; } catch { return false; } });

  const send = async (e: React.FormEvent) => {
    e.preventDefault(); if (busy) return; setBusy(true); setErr('');
    try {
      const r = await fetch('/api/reviews', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ ticket: id, contact, rating, text, website: hp }) });
      const d = await r.json().catch(() => ({}));
      if (!r.ok) { if (/already/i.test(d.error || '')) { setAlready(true); try { localStorage.setItem(key, '1'); } catch { /* ignore */ } } else setErr(d.error || 'Could not send. Please try again.'); }
      else { setDone(d.status === 'published' ? 'published' : 'pending'); try { localStorage.setItem(key, '1'); } catch { /* ignore */ } }
    } catch { setErr('No connection. Please try again.'); }
    setBusy(false);
  };

  if (already && !done) return null;
  if (done) return <div role="status" className="adm-rise rounded-2xl border border-emerald-500/30 bg-emerald-500/[0.06] p-4 text-sm text-emerald-200"><Icon name="check" size={16} className="mr-2 inline" />Thank you for your review. {done === 'published' ? 'It is now on our website.' : 'It will appear on our website once we have read it.'}</div>;
  return (
    <form onSubmit={send} className="adm-rise space-y-3 rounded-2xl border border-zinc-800 bg-zinc-900/60 p-4 sm:p-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-zinc-100"><Icon name="star" size={16} className="text-amber-400" />How did we do?</h2>
      <div role="radiogroup" aria-label="Your rating" className="flex gap-1">
        {[1, 2, 3, 4, 5].map((n) => <button key={n} type="button" role="radio" aria-checked={rating === n} aria-label={`${n} star${n > 1 ? 's' : ''}`} onClick={() => setRating(n)} className={`flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg transition active:scale-95 ${n <= rating ? 'text-amber-400' : 'text-zinc-600'}`}>
          <svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.5l2.9 6.1 6.6.8-4.9 4.6 1.3 6.6L12 17.3 6.1 20.6l1.3-6.6L2.5 9.4l6.6-.8L12 2.5z" /></svg></button>)}
      </div>
      <label className="block text-xs text-zinc-400">Tell other people what it was like
        <textarea value={text} onChange={(e) => setText(e.target.value)} rows={3} maxLength={500} required minLength={5} className="mt-1 w-full resize-y rounded-xl border border-zinc-700 bg-zinc-950 p-3 text-sm text-white focus:border-accent focus:outline-none" /></label>
      <input value={hp} onChange={(e) => setHp(e.target.value)} name="website" tabIndex={-1} autoComplete="off" aria-hidden="true" className="absolute -left-[9999px] h-0 w-0 opacity-0" />
      {err && <p role="alert" className="text-xs text-rose-300">{err}</p>}
      <button type="submit" disabled={busy} className="min-h-11 cursor-pointer rounded-xl bg-accent-strong px-5 text-sm font-semibold text-black transition hover:brightness-110 disabled:opacity-60">{busy ? 'Sending' : 'Send review'}</button>
    </form>
  );
}

/** Word of mouth is the cheapest way to get new customers: one tap opens WhatsApp with a ready message. */
export function ShareUs() {
  const send = () => { const url = typeof window !== 'undefined' ? window.location.origin : ''; const text = `I used this shop${inPlace()} for a repair and was happy with it. Have a look: ${url}`; window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener'); };
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-zinc-800 bg-zinc-900/40 p-4">
      <p className="min-w-0 flex-1 text-sm text-zinc-300">Know someone with a broken phone or laptop? Pass us on.</p>
      <button type="button" onClick={send} className="inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-emerald-500/50 px-4 text-sm font-medium text-emerald-300 transition hover:bg-emerald-500/10 active:scale-[0.98]"><Icon name="chat" size={15} />Share on WhatsApp</button>
    </div>
  );
}
