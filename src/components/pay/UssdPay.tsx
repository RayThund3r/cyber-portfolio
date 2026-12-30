// src/components/pay/UssdPay.tsx: "Pay with a shortcut". Builds the USSD send-money code (payer's SIM + our number + the amount)
// and opens the phone on the PIN screen, so nobody types the number and amount by hand.
// It never sends or confirms money: the customer still checks the name and amount on their own phone and enters their own PIN.
// Charges come from the admin-editable tariff tables (/api/pay/config); defaults are compiled in so it works before that loads.
'use client';

import { useEffect, useMemo, useState } from 'react';
import IconAny from '@/components/ui/IconAny';
import { DEFAULT_PAY_CONFIG, normalizePayConfig, type PayConfig } from '@/lib/pay/config';
import { quote, type Net } from '@/lib/pay/tariffs';
import { MENU_CODE, buildUssd, localNumber, pairKey, telHref } from '@/lib/pay/ussd';

const ugx = (n: number) => 'UGX ' + Math.round(n).toLocaleString('en-US');
const LABEL: Record<Net, string> = { MTN: 'MTN MoMo', AIRTEL: 'Airtel Money' };
interface Props { amount?: number | null; mtn?: string; airtel?: string; mtnName?: string; airtelName?: string; reference?: string }

export default function UssdPay({ amount, mtn, airtel, mtnName, airtelName, reference }: Props) {
  const [cfg, setCfg] = useState<PayConfig>(DEFAULT_PAY_CONFIG);
  const [from, setFrom] = useState<Net>('MTN');
  const [cover, setCover] = useState(false);
  const [copied, setCopied] = useState(false);
  const [ios, setIos] = useState(false);
  useEffect(() => {
    let live = true;
    fetch('/api/pay/config').then((r) => (r.ok ? r.json() : null)).then((d) => { if (live && d?.config) setCfg(normalizePayConfig(d.config)); }).catch(() => undefined);
    try { setIos(/iPhone|iPad|iPod/i.test(navigator.userAgent)); } catch { /* ignore */ }
    return () => { live = false; };
  }, []);
  useEffect(() => { setCover(cfg.cover === 'always'); }, [cfg.cover]);

  const numbers: Record<Net, string | null> = useMemo(() => ({ MTN: localNumber(mtn), AIRTEL: localNumber(airtel) }), [mtn, airtel]);
  const to: Net | null = numbers[from] ? from : numbers[from === 'MTN' ? 'AIRTEL' : 'MTN'] ? (from === 'MTN' ? 'AIRTEL' : 'MTN') : null;
  const price = Math.max(0, Math.floor(Number(amount) || 0));
  if (!cfg.enabled || !to || price < 500) return null;

  const wantCover = cfg.cover !== 'never' && cover;
  let q = quote(cfg.tariffs, from, to, price, wantCover);
  const tooBigToCover = wantCover && q.send === null;
  if (q.send === null) q = quote(cfg.tariffs, from, to, price, false);
  const send = q.send ?? price;
  const number = numbers[to] as string;
  const holder = to === 'MTN' ? mtnName : airtelName;
  const code = buildUssd(cfg.templates[pairKey(from, to)].code, { to: number, amount: send, ref: reference });
  const coverFee = quote(cfg.tariffs, from, to, price, true);
  const copy = () => { navigator.clipboard?.writeText(code || '').then(() => { setCopied(true); setTimeout(() => setCopied(false), 1500); }).catch(() => undefined); };

  return (
    <section aria-label="Pay with a shortcut" className="space-y-3 rounded-xl border border-accent/30 bg-accent/[0.05] p-3.5">
      <h3 className="flex items-center gap-2 text-sm font-semibold text-accent"><IconAny name="zap" size={15} />Pay with a shortcut</h3>
      <p className="text-xs leading-relaxed text-zinc-400">Pick the SIM you are paying from. We fill in the number and amount and open your phone on the PIN screen.</p>

      <div role="radiogroup" aria-label="Pay from" className="grid grid-cols-2 gap-2">
        {(['MTN', 'AIRTEL'] as const).map((n) => (
          <button key={n} type="button" role="radio" aria-checked={from === n} onClick={() => setFrom(n)}
            className={`min-h-11 cursor-pointer rounded-xl border text-sm font-medium transition active:scale-[0.98] ${from === n ? 'border-accent bg-accent/15 text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}>
            From my {n === 'MTN' ? 'MTN' : 'Airtel'} line
          </button>
        ))}
      </div>

      {cfg.cover === 'ask' && (
        <label className="flex cursor-pointer items-start gap-3 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-xs text-zinc-300">
          <input type="checkbox" checked={cover} onChange={(e) => setCover(e.target.checked)} className="mt-0.5 h-4 w-4 flex-none accent-[var(--accent,#22d3ee)]" />
          <span><span className="block text-sm text-zinc-100">Cover our cash-out charge{coverFee.send !== null ? ` (+${ugx(coverFee.extra)})` : ''}</span>
            Taking mobile money out as cash costs us a fee and a tax. Tick this so the full price reaches us. It is optional.</span>
        </label>
      )}
      {cfg.cover === 'always' && q.extra > 0 && <p className="rounded-lg bg-zinc-950/50 px-3 py-2 text-xs text-zinc-400">The amount below includes {ugx(q.extra)} for our mobile-money cash-out charge.</p>}
      {tooBigToCover && <p role="status" className="rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-200">This amount is too large to add the cash-out charge to a single transfer, so the plain price is used.</p>}

      <dl className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-sm">
        <div className="flex justify-between gap-3"><dt className="text-zinc-400">Price</dt><dd className="font-mono text-zinc-200">{ugx(price)}</dd></div>
        {q.extra > 0 && <div className="flex justify-between gap-3"><dt className="text-zinc-400">Cash-out charge</dt><dd className="font-mono text-zinc-200">+{ugx(q.extra)}</dd></div>}
        <div className="flex justify-between gap-3 border-t border-zinc-800 pt-1.5"><dt className="font-semibold text-zinc-100">You send</dt><dd className="font-mono font-semibold text-accent">{ugx(send)}</dd></div>
        {q.charges && q.charges.sendFee > 0 && <div className="flex justify-between gap-3 text-xs"><dt className="text-zinc-500">Your network&apos;s send charge (about)</dt><dd className="font-mono text-zinc-400">{ugx(q.charges.sendFee)}</dd></div>}
        {q.charges && q.charges.sendFee > 0 && <p className="text-[11px] leading-relaxed text-zinc-500">So about {ugx(q.charges.payerNeeds)} leaves your wallet. Charges are estimates; your phone shows the exact figure before you pay.</p>}
      </dl>

      {code ? (
        <div className="space-y-2.5">
          <a href={telHref(code)} className="flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-xl bg-accent-strong px-5 text-sm font-semibold text-zinc-950 transition hover:brightness-110 active:scale-[0.98]">
            <IconAny name="phone" size={16} />Open the PIN screen
          </a>
          <div className="flex items-center justify-between gap-2 rounded-xl border border-zinc-800 bg-zinc-950/60 px-3 py-2">
            <code className="min-w-0 select-all break-all font-mono text-xs text-zinc-200" aria-label="Dial code">{code}</code>
            <button type="button" onClick={copy} aria-label="Copy dial code" className="inline-flex min-h-8 flex-none cursor-pointer items-center gap-1 rounded-lg border border-zinc-700 px-2 text-[11px] text-zinc-300 transition hover:border-accent hover:text-accent active:scale-95">
              <IconAny name={copied ? 'check' : 'copy'} size={12} />{copied ? 'Copied' : 'Copy'}
            </button>
          </div>
          <p className="text-[11px] leading-relaxed text-zinc-500">
            {ios ? 'iPhones often block dial shortcuts. If nothing opens, copy the code and paste it into the Phone app. ' : 'On a computer or if nothing opens, copy the code and dial it on your phone. '}
            Before you enter your PIN, check that the amount is {ugx(send)}{holder ? <> and the name reads <strong className="text-zinc-300">{holder}</strong></> : null}.
          </p>
        </div>
      ) : (
        <p className="rounded-lg bg-zinc-950/50 px-3 py-2 text-xs text-zinc-400">The shortcut is not available for this combination. Use the steps below.</p>
      )}

      <details className="group rounded-xl border border-zinc-800 bg-zinc-950/40 px-3 py-2 text-xs text-zinc-400">
        <summary className="cursor-pointer select-none py-1 text-zinc-300">Prefer to do it by hand?</summary>
        <ol className="mt-1.5 list-decimal space-y-1 pl-5 leading-relaxed">
          <li>Dial <span className="font-mono text-zinc-200">{MENU_CODE[from]}</span> and choose Send money.</li>
          <li>Send to the {LABEL[to]} number <span className="select-all font-mono text-zinc-200">{number}</span>.</li>
          <li>Enter the amount <span className="font-mono text-zinc-200">{send}</span>.</li>
          {reference && <li>If it asks for a reference, use <span className="font-mono text-zinc-200">{reference}</span>.</li>}
          <li>Check the name and amount, then enter your PIN.</li>
        </ol>
      </details>
      <p className="text-[11px] text-zinc-500">After paying, copy the transaction ID from the confirmation SMS into the form below.</p>
    </section>
  );
}
