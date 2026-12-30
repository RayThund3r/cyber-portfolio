// src/components/pay/OtherWays.tsx: the owner's extra ways to pay (bank, merchant code, PayPal, cash...), shown under the mobile-money numbers.
// Details are plain text written by the owner; each can be copied. Customers pay the same manual way: pay, then enter the receipt number.
'use client';

import { useState } from 'react';
import IconAny from '@/components/ui/IconAny';
import { KIND_ICON, normalizeMethods, type MethodKind } from '@/lib/pay/methods';

function Copy({ text, label }: { text: string; label: string }) {
  const [done, setDone] = useState(false);
  return (
    <button type="button" aria-label={`Copy ${label}`} onClick={() => { navigator.clipboard?.writeText(text).then(() => { setDone(true); setTimeout(() => setDone(false), 1500); }).catch(() => undefined); }}
      className="inline-flex min-h-8 flex-none cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 px-2 text-[11px] text-zinc-300 transition hover:border-accent hover:text-accent active:scale-95">
      <IconAny name={done ? 'check' : 'copy'} size={12} />{done ? 'Copied' : 'Copy'}
    </button>
  );
}

export default function OtherWays({ methods, reference }: { methods?: unknown; reference?: string }) {
  const list = normalizeMethods(methods);
  if (!list.length) return null;
  return (
    <section aria-label="Other ways to pay" className="space-y-2.5 rounded-xl border border-zinc-800 bg-zinc-950/40 p-3.5">
      <h3 className="text-sm font-semibold text-zinc-100">Other ways to pay</h3>
      <ul className="space-y-2">
        {list.map((m) => (
          <li key={m.id} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
            <div className="flex items-center justify-between gap-2">
              <span className="flex min-w-0 items-center gap-2 text-sm font-medium text-zinc-100"><IconAny name={KIND_ICON[m.kind as MethodKind]} size={15} className="flex-none text-accent" /><span className="truncate">{m.label}</span></span>
              {m.details && <Copy text={m.details} label={`${m.label} details`} />}
            </div>
            {m.details && <p className="mt-2 select-all whitespace-pre-line break-words font-mono text-xs leading-relaxed text-zinc-300">{m.details}</p>}
            {m.link && <a href={m.link} target="_blank" rel="noopener noreferrer" className="mt-2.5 inline-flex min-h-10 cursor-pointer items-center gap-1.5 rounded-lg bg-accent-strong px-3.5 text-xs font-semibold text-zinc-950 transition hover:brightness-110 active:scale-[0.98]">Open the payment page<IconAny name="external-link" size={12} /></a>}
          </li>
        ))}
      </ul>
      <p className="text-[11px] leading-relaxed text-zinc-500">{reference ? <>Use <span className="font-mono text-zinc-300">{reference}</span> as the reason or reference. </> : null}After paying, choose <strong className="text-zinc-300">Other</strong> as the network below and enter your receipt or reference number.</p>
    </section>
  );
}
