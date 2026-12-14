// src/components/admin/PayConfigCard.tsx: the auto-pay shortcut (USSD dial codes) and the network charges behind it. Saved here, no code changes needed.
'use client';

import { useEffect, useMemo, useState } from 'react';
import Icon from '@/components/ui/IconAny';
import { api, box, btn, primary } from './adminKit';
import { DEFAULT_PAY_CONFIG, normalizePayConfig, type CoverMode } from '@/lib/pay/config';
import { NETS, bandsToText, calcCharges, grossUp, type Net } from '@/lib/pay/tariffs';
import { PAIRS, buildUssd, localNumber, telHref, templateError, type PairKey } from '@/lib/pay/ussd';

interface Draft { enabled: boolean; cover: CoverMode; taxPct: string; checked: string; codes: Record<PairKey, { code: string; verified: boolean }>; tables: Record<Net, { send: string; withdraw: string }> }
const toDraft = (c = DEFAULT_PAY_CONFIG): Draft => ({
  enabled: c.enabled, cover: c.cover, taxPct: String(c.tariffs.taxPct), checked: c.tariffs.checked,
  codes: Object.fromEntries(PAIRS.map((k) => [k, { ...c.templates[k] }])) as Draft['codes'],
  tables: { MTN: { send: bandsToText(c.tariffs.MTN.send), withdraw: bandsToText(c.tariffs.MTN.withdraw) }, AIRTEL: { send: bandsToText(c.tariffs.AIRTEL.send), withdraw: bandsToText(c.tariffs.AIRTEL.withdraw) } },
});
const toBody = (d: Draft) => ({
  enabled: d.enabled, cover: d.cover,
  tariffs: { taxPct: Number(d.taxPct), checked: d.checked, MTN: d.tables.MTN, AIRTEL: d.tables.AIRTEL },
  templates: d.codes,
});
const PAIR_LABEL: Record<PairKey, string> = { 'MTN>MTN': 'MTN line to your MTN number', 'MTN>AIRTEL': 'MTN line to your Airtel number', 'AIRTEL>MTN': 'Airtel line to your MTN number', 'AIRTEL>AIRTEL': 'Airtel line to your Airtel number' };
const ugx = (n: number) => 'UGX ' + Math.round(n).toLocaleString('en-US');

export default function PayConfigCard() {
  const [d, setD] = useState<Draft | null>(null);
  const [saved, setSaved] = useState('');
  const [numbers, setNumbers] = useState<Record<Net, string>>({ MTN: '', AIRTEL: '' });
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const [calc, setCalc] = useState({ amount: '70000', from: 'MTN' as Net, to: 'MTN' as Net });

  useEffect(() => {
    api<{ config: unknown }>('payconfig.get').then((r) => { const x = toDraft(normalizePayConfig(r.config)); setD(x); setSaved(JSON.stringify(x)); })
      .catch((e) => { const x = toDraft(); setD(x); setSaved(JSON.stringify(x)); setMsg({ ok: false, text: e.message }); });
    api<{ pay: { mtnNumber: string; airtelNumber: string } }>('pay.get').then((r) => setNumbers({ MTN: r.pay.mtnNumber, AIRTEL: r.pay.airtelNumber })).catch(() => undefined);
  }, []);

  const parsed = useMemo(() => (d ? normalizePayConfig(toBody(d)) : DEFAULT_PAY_CONFIG), [d]);
  if (!d) return <div className="h-40 adm-skel rounded-2xl" aria-busy="true" />;
  const dirty = JSON.stringify(d) !== saved;
  const set = (patch: Partial<Draft>) => setD({ ...d, ...patch });
  const save = async () => {
    setBusy(true); setMsg(null);
    try { const r = await api<{ config: unknown }>('payconfig.save', { config: toBody(d) }); const x = toDraft(normalizePayConfig(r.config)); setD(x); setSaved(JSON.stringify(x)); setMsg({ ok: true, text: 'Saved. Customers see this straight away.' }); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(false); }
  };
  const amountN = Math.floor(Number(calc.amount.replace(/[^\d]/g, '')) || 0);
  const ch = calcCharges(parsed.tariffs, calc.from, calc.to, amountN);
  const cover = grossUp(parsed.tariffs, calc.to, amountN);
  const net = (n: Net) => (
    <details key={n} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
      <summary className={`cursor-pointer select-none text-xs font-semibold ${n === 'MTN' ? 'text-amber-300' : 'text-rose-300'}`}>{n === 'MTN' ? 'MTN' : 'Airtel'} charges</summary>
      <div className="mt-2.5 grid gap-3 sm:grid-cols-2">
        {(['send', 'withdraw'] as const).map((k) => (
          <label key={k} className="block"><span className="mb-1 block text-xs text-zinc-400">{k === 'send' ? 'Send charge (paid by the customer)' : 'Cash-out charge (paid by you at an agent)'}</span>
            <textarea className={`${box} min-h-40 font-mono text-xs leading-relaxed`} value={d.tables[n][k]} spellCheck={false} onChange={(e) => set({ tables: { ...d.tables, [n]: { ...d.tables[n], [k]: e.target.value } } })} aria-label={`${n} ${k} charges`} />
          </label>
        ))}
      </div>
      <p className="mt-1.5 text-[11px] text-zinc-500">One band per line: from-to charge. Example: 5001-15000 700</p>
    </details>
  );

  return (
    <section className="adm-rise space-y-4 rounded-2xl border border-zinc-800/80 bg-zinc-900/50 p-4 shadow-sm shadow-black/20 sm:p-5">
      <header className="flex items-start gap-3">
        <span className="flex h-9 w-9 flex-none items-center justify-center rounded-xl bg-accent/12 text-accent"><Icon name="zap" size={17} /></span>
        <div className="min-w-0"><h3 className="text-sm font-semibold text-zinc-100">Auto-pay shortcut and charges</h3>
          <p className="mt-0.5 text-xs leading-relaxed text-zinc-500">Customers tap one button and their phone opens the send-money PIN screen with your number and the amount filled in. They still check and enter their own PIN. Needs your numbers saved above.</p></div>
      </header>

      <label className="flex cursor-pointer items-center gap-3 text-sm text-zinc-200"><input type="checkbox" checked={d.enabled} onChange={(e) => set({ enabled: e.target.checked })} className="h-4 w-4 accent-[var(--accent,#22d3ee)]" />Show the auto-pay shortcut to customers</label>

      <label className="block"><span className="mb-1 block text-xs text-zinc-400">Cash-out charge (the fee you pay to withdraw as cash). Choosing lets customers tick a box to add it; it starts unticked.</span>
        <select className={box} value={d.cover} onChange={(e) => set({ cover: e.target.value as CoverMode })}>
          <option value="ask">Let the customer choose</option>
          <option value="always">Always add it</option>
          <option value="never">Never offer it</option>
        </select></label>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-zinc-300">Dial codes</p>
        <p className="text-xs leading-relaxed text-zinc-500">Use <code className="font-mono text-zinc-300">{'{to}'}</code> for your number and <code className="font-mono text-zinc-300">{'{amount}'}</code> for the amount. Only digits, * and # are allowed. Leave a code empty to switch that combination off. These are starting guesses: press Test on your own phone, and tick Tested once it opens the right screen.</p>
        {PAIRS.map((k) => {
          const toNet = k.split('>')[1] as Net;
          const err = templateError(d.codes[k].code);
          const test = !err && d.codes[k].code && localNumber(numbers[toNet]) ? buildUssd(d.codes[k].code, { to: numbers[toNet], amount: 500, ref: '1234' }) : null;
          return (
            <div key={k} className="space-y-1.5 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
              <label className="block"><span className="mb-1 block text-xs text-zinc-400">{PAIR_LABEL[k]}</span>
                <input className={`${box} font-mono`} value={d.codes[k].code} spellCheck={false} autoCapitalize="off" autoCorrect="off" aria-label={`Dial code, ${PAIR_LABEL[k]}`} onChange={(e) => set({ codes: { ...d.codes, [k]: { code: e.target.value.trim(), verified: false } } })} /></label>
              {err && <p role="alert" className="text-xs text-rose-300">{err}</p>}
              <div className="flex flex-wrap items-center gap-3">
                <label className="flex cursor-pointer items-center gap-2 text-xs text-zinc-300"><input type="checkbox" checked={d.codes[k].verified} disabled={!d.codes[k].code || !!err} onChange={(e) => set({ codes: { ...d.codes, [k]: { ...d.codes[k], verified: e.target.checked } } })} className="h-4 w-4 accent-[var(--accent,#22d3ee)]" />Tested on my phone</label>
                {test ? <a className={btn} href={telHref(test)}><Icon name="phone" size={12} />Test with UGX 500</a>
                  : <span className="text-[11px] text-zinc-500">{d.codes[k].code ? 'Save your number above to test this' : 'Switched off'}</span>}
                {!d.codes[k].verified && d.codes[k].code && !err && <span className="text-[11px] text-amber-300">Not tested yet</span>}
              </div>
            </div>
          );
        })}
        <p className="text-[11px] text-zinc-500">The test opens the PIN screen only. Check it shows your name, then cancel; nothing is sent until a PIN is entered.</p>
      </div>

      <div className="space-y-2.5">
        <p className="text-xs font-semibold text-zinc-300">Network charges</p>
        <p className="text-xs leading-relaxed text-zinc-500">The starting figures are the networks&apos; published tariffs (checked {parsed.tariffs.checked}) and are approximate. Networks change them, so edit any band when they do.</p>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block"><span className="mb-1 block text-xs text-zinc-400">Government tax on cash-out (percent)</span><input className={box} inputMode="decimal" value={d.taxPct} onChange={(e) => set({ taxPct: e.target.value })} /></label>
          <label className="block"><span className="mb-1 block text-xs text-zinc-400">Figures last checked (YYYY-MM)</span><input className={box} value={d.checked} maxLength={7} placeholder="2026-06" onChange={(e) => set({ checked: e.target.value })} /></label>
        </div>
        {NETS.map(net)}
        <button type="button" className={btn} onClick={() => { const x = toDraft(); set({ taxPct: x.taxPct, checked: x.checked, tables: x.tables }); }}>Reset charges to the starting figures</button>
      </div>

      <div className="space-y-2 rounded-xl border border-zinc-800 bg-zinc-950/50 p-3">
        <p className="text-xs font-semibold text-zinc-300">Try it</p>
        <div className="grid gap-2 sm:grid-cols-3">
          <input className={box} inputMode="numeric" aria-label="Amount to try" value={calc.amount} onChange={(e) => setCalc({ ...calc, amount: e.target.value })} />
          <select className={box} aria-label="Customer pays from" value={calc.from} onChange={(e) => setCalc({ ...calc, from: e.target.value as Net })}><option value="MTN">Pays from MTN</option><option value="AIRTEL">Pays from Airtel</option></select>
          <select className={box} aria-label="Money arrives on" value={calc.to} onChange={(e) => setCalc({ ...calc, to: e.target.value as Net })}><option value="MTN">Arrives on MTN</option><option value="AIRTEL">Arrives on Airtel</option></select>
        </div>
        <ul className="space-y-1 text-xs text-zinc-300">
          <li>Customer send charge: <span className="font-mono">{ugx(ch.sendFee)}</span></li>
          <li>Your cash-out charge: <span className="font-mono">{ugx(ch.withdrawFee)}</span> fee + <span className="font-mono">{ugx(ch.withdrawTax)}</span> tax = <span className="font-mono">{ugx(ch.withdrawTotal)}</span></li>
          <li>You keep after cashing out: <span className="font-mono">{ugx(ch.ownerKeeps)}</span></li>
          <li>To keep the full {ugx(amountN)}, the customer sends: <span className="font-mono text-accent">{cover === null ? 'too large for one transfer' : ugx(cover)}</span></li>
        </ul>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primary} onClick={save} disabled={busy || !dirty}>{busy ? 'Saving...' : 'Save auto-pay settings'}</button>
        {msg && <span role="status" className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</span>}
      </div>
    </section>
  );
}
