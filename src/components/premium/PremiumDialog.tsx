// src/components/premium/PremiumDialog.tsx: one dialog for everything Premium: what you have, what each feature does, how to pay, and where to enter a code.
// Shared by the website builder and the art studio. Mount it only while it is open.
'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Portal from '@/components/ui/Portal';
import Icon from '@/components/ui/Icon';
import type { Feature, PlanDef } from '@/lib/premium/plans';
import { premiumPost, usePremium, type ProjectRef } from './usePremium';

const inp = 'w-full min-h-11 rounded-lg border border-zinc-700 bg-zinc-950 px-3 py-2 text-base text-zinc-100 placeholder-zinc-600 focus:border-cyan-400 focus:outline-none sm:text-sm';
const btn = 'inline-flex min-h-11 items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold disabled:opacity-50';
const when = (t: number) => (t ? new Date(t).toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' }) : '');

export default function PremiumDialog({ open, onClose, project, scope, focus, onChanged }: {
  open: boolean; onClose: () => void; project?: ProjectRef | null; scope?: 'builder' | 'studio'; focus?: Feature; onChanged?: () => void;
}) {
  const p = usePremium(project);
  const titleId = useId();
  const closeRef = useRef<HTMLButtonElement>(null);
  const [code, setCode] = useState('');
  const [plan, setPlan] = useState('');
  const [f, setF] = useState({ name: '', contact: '', txId: '' });
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [msg, setMsg] = useState('');

  const closeCb = useRef(onClose); closeCb.current = onClose;   // the parent often passes a new function every render: it must not re-run the focus effect (that would pull focus away while typing)
  useEffect(() => {
    if (!open) return;
    const prev = document.activeElement as HTMLElement | null;
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeCb.current(); };
    window.addEventListener('keydown', key);
    return () => { window.removeEventListener('keydown', key); prev?.focus?.(); };
  }, [open]);
  useEffect(() => { if (p.data && !plan) { const want = focus && p.data.plans.find((x) => x.features.includes(focus)); setPlan(want?.id || p.data.plans[0]?.id || ''); } }, [p.data, plan, focus]);
  if (!open) return null;

  const d = p.data;
  const feats = (d?.features || []).filter((x) => !scope || x.scope === scope);
  const mine = d?.ent;
  const plans = (d?.plans || []).filter((x) => !scope || x.features.some((ft) => feats.some((y) => y.id === ft)));
  const chosen = plans.find((x) => x.id === plan) || plans[0];
  const owned = (id: string) => !!mine && (mine.owner || mine.features.includes(id as Feature));
  const proj = project ? { id: project.id, key: project.key } : undefined;

  const redeem = async (e: React.FormEvent) => {
    e.preventDefault(); setBusy('redeem'); setErr(''); setMsg('');
    try { await premiumPost({ action: 'redeem', code, project: proj }); setCode(''); setMsg('Unlocked. Your pass is active.'); await p.reload(); onChanged?.(); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Could not use that code.'); } finally { setBusy(''); }
  };
  const request = async (e: React.FormEvent) => {
    e.preventDefault(); if (!chosen) return; setBusy('request'); setErr(''); setMsg('');
    try { const r = await premiumPost<{ message: string }>({ action: 'request', plan: chosen.id, ...f, project: proj }); setMsg(r.message); setF({ name: '', contact: '', txId: '' }); }
    catch (x) { setErr(x instanceof Error ? x.message : 'Could not send that.'); } finally { setBusy(''); }
  };

  return (
    <Portal>
      <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 p-0 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
        <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="max-h-[94dvh] w-full max-w-lg overflow-y-auto rounded-t-2xl border border-zinc-700 bg-zinc-950 p-5 text-zinc-100 shadow-2xl sm:rounded-2xl">
          <div className="flex items-start justify-between gap-3">
            <div>
              <h2 id={titleId} className="text-lg font-bold">Premium</h2>
              <p className="text-xs text-zinc-400">{scope === 'studio' ? 'Extra tools for the design studio.' : scope === 'builder' ? 'Extra tools for your website.' : 'Extra tools for websites and designs.'}</p>
            </div>
            <button ref={closeRef} autoFocus type="button" onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800"><Icon name="close" size={18} /></button>
          </div>

          {p.loading && <p className="mt-4 text-sm text-zinc-400" role="status">Loading…</p>}
          {p.error && !d && <p className="mt-4 text-sm text-red-300" role="alert">{p.error} <button className="underline" onClick={() => p.reload()}>Try again</button></p>}

          {d && (
            <div className="mt-4 space-y-5">
              {mine?.owner ? (
                <div className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-100">{d.enabled ? 'You are signed in as the owner, so everything is unlocked.' : 'Premium is switched off right now, so every feature is open to everyone.'}</div>
              ) : mine && mine.features.length > 0 ? (
                <div className="rounded-lg border border-cyan-500/40 bg-cyan-500/10 p-3 text-sm text-cyan-100"><strong>{mine.plan}</strong> is active{mine.expires ? ` until ${when(mine.expires)}` : ''}.</div>
              ) : null}

              <ul className="space-y-2">
                {feats.map((x) => (
                  <li key={x.id} className={`flex gap-3 rounded-lg border p-3 ${focus === x.id ? 'border-cyan-400/60 bg-cyan-400/5' : 'border-zinc-800'}`}>
                    <span className={`mt-0.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-full ${owned(x.id) ? 'bg-emerald-500/20 text-emerald-300' : 'bg-zinc-800 text-zinc-500'}`}><Icon name={owned(x.id) ? 'check' : 'lock'} size={14} /></span>
                    <div className="min-w-0"><div className="text-sm font-semibold">{x.name}<span className="sr-only">{owned(x.id) ? ' (unlocked)' : ' (locked)'}</span></div><div className="text-xs leading-relaxed text-zinc-400">{x.blurb}</div></div>
                  </li>
                ))}
              </ul>

              {!mine?.owner && (
                <>
                  {plans.length > 0 && (
                    <form onSubmit={request} className="space-y-3 rounded-lg border border-zinc-800 p-3">
                      <h3 className="text-sm font-semibold">Get a pass</h3>
                      <fieldset className="space-y-2"><legend className="sr-only">Choose a plan</legend>
                        {plans.map((x: PlanDef) => (
                          <label key={x.id} className={`flex min-h-11 cursor-pointer items-start gap-3 rounded-lg border p-2.5 ${chosen?.id === x.id ? 'border-cyan-400/60 bg-cyan-400/5' : 'border-zinc-800'}`}>
                            <input type="radio" name="plan" className="mt-1 h-4 w-4 accent-cyan-400" checked={chosen?.id === x.id} onChange={() => setPlan(x.id)} />
                            <span className="min-w-0 text-sm"><span className="font-semibold">{x.name}</span> <span className="text-cyan-300">{x.price}</span> <span className="text-xs text-zinc-500">for {x.days >= 365 ? 'a year' : `${x.days} days`}</span>{x.note && <span className="block text-xs text-zinc-400">{x.note}</span>}</span>
                          </label>
                        ))}
                      </fieldset>
                      {d.payInfo && <pre className="whitespace-pre-wrap rounded-lg bg-zinc-900 p-3 font-sans text-xs leading-relaxed text-zinc-300">{d.payInfo}</pre>}
                      <p className="text-xs text-zinc-400">Pay by mobile money, then fill this in. We check the payment and switch your pass on, usually within a short while.</p>
                      <input className={inp} aria-label="Your name" autoComplete="name" placeholder="Your name" maxLength={60} value={f.name} onChange={(e) => setF({ ...f, name: e.target.value })} required />
                      <input className={inp} aria-label="Phone or email" autoComplete="tel" placeholder="Phone or email" maxLength={80} value={f.contact} onChange={(e) => setF({ ...f, contact: e.target.value })} required />
                      <input className={inp} aria-label="Transaction id from your payment message" placeholder="Transaction id from the payment message" maxLength={40} value={f.txId} onChange={(e) => setF({ ...f, txId: e.target.value })} required />
                      <button className={`${btn} w-full bg-cyan-400 text-black`} disabled={busy === 'request'}>{busy === 'request' ? 'Sending…' : 'I have paid'}</button>
                    </form>
                  )}
                  <form onSubmit={redeem} className="space-y-2 rounded-lg border border-zinc-800 p-3">
                    <h3 className="text-sm font-semibold">Have a code?</h3>
                    <div className="flex gap-2">
                      <input className={`${inp} font-mono uppercase`} aria-label="Premium code" placeholder="PRM-XXXX-XXXX-XXXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} maxLength={24} value={code} onChange={(e) => setCode(e.target.value)} />
                      <button className={`${btn} border border-cyan-400/60 text-cyan-300`} disabled={busy === 'redeem' || code.trim().length < 8}>{busy === 'redeem' ? '…' : 'Unlock'}</button>
                    </div>
                    <p className="text-xs text-zinc-500">A pass works on up to a few of your devices{project ? ' and is tied to this website' : ''}.</p>
                  </form>
                </>
              )}
              {err && <p role="alert" className="rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{err}</p>}
              {msg && <p role="status" className="rounded-lg border border-emerald-500/40 bg-emerald-500/10 p-3 text-sm text-emerald-100">{msg}</p>}
            </div>
          )}
        </div>
      </div>
    </Portal>
  );
}
