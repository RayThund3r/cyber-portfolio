// src/components/admin/AutomationPanel.tsx: switch the boring parts on or off. Everything here is optional and keeps working next to your manual changes.
'use client';

import { useEffect, useState } from 'react';
import { api, box, btn, primary } from './adminKit';
import { Card, Notice } from './ui';
import { DEFAULT_AUTOMATION, type AutomationConfig, type AutomationState } from '@/lib/automation';

const Switch = ({ on, set, label }: { on: boolean; set: (v: boolean) => void; label: string }) => (
  <button type="button" role="switch" aria-checked={on} onClick={() => set(!on)} className="inline-flex cursor-pointer items-center gap-2.5 text-sm text-zinc-200">
    <span className={`relative h-5 w-9 flex-none rounded-full transition-colors ${on ? 'bg-accent-strong' : 'bg-zinc-700'}`}><span className={`absolute top-0.5 h-4 w-4 rounded-full bg-white shadow transition-all ${on ? 'left-[18px]' : 'left-0.5'}`} /></span>{label}
  </button>
);
const Help = ({ children }: { children: React.ReactNode }) => <p className="mt-1.5 text-xs leading-relaxed text-zinc-500">{children}</p>;
const when = (t: number) => (t ? new Date(t).toLocaleString('en-GB', { timeZone: 'Africa/Kampala', day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : 'never');

export default function AutomationPanel() {
  const [c, setC] = useState<AutomationConfig | null>(null);
  const [saved, setSaved] = useState('');
  const [st, setSt] = useState<AutomationState | null>(null);
  const [busy, setBusy] = useState('');
  const [inbox, setInbox] = useState<{ id: string; name: string; rating: number; text: string; status: string }[]>([]);
  const decideRv = (id: string, approve: boolean) => api<{ reviews: typeof inbox }>('reviews.decide', { id, approve }).then((d) => setInbox(d.reviews)).catch(() => undefined);
  useEffect(() => { api<{ reviews: typeof inbox }>('reviews.list').then((d) => setInbox(d.reviews)).catch(() => undefined); }, []);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  useEffect(() => {
    api<{ config: AutomationConfig; state: AutomationState }>('automation.get')
      .then((d) => { setC(d.config); setSaved(JSON.stringify(d.config)); setSt(d.state); })
      .catch((e) => { setC(DEFAULT_AUTOMATION); setSaved(JSON.stringify(DEFAULT_AUTOMATION)); setMsg({ ok: false, text: e.message }); });
  }, []);
  if (!c) return <div className="h-64 adm-skel rounded-2xl" aria-busy="true" />;
  const dirty = JSON.stringify(c) !== saved;
  const num = (v: string, d: number) => { const n = parseInt(v.replace(/\D/g, ''), 10); return Number.isFinite(n) ? n : d; };

  const save = async () => {
    setBusy('save'); setMsg(null);
    try { const d = await api<{ config: AutomationConfig }>('automation.save', { config: c }); setC(d.config); setSaved(JSON.stringify(d.config)); setMsg({ ok: true, text: 'Saved. The rules apply from now on.' }); }
    catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(''); }
  };
  const run = async () => {
    setBusy('run'); setMsg(null);
    try {
      const d = await api<{ result: { reminded: number; completed: number; digest: boolean }; state: AutomationState }>('automation.run');
      setSt(d.state);
      const r = d.result; const parts = [r.reminded && `${r.reminded} reminder${r.reminded === 1 ? '' : 's'} sent`, r.completed && `${r.completed} ticket${r.completed === 1 ? '' : 's'} closed`, r.digest && 'summary sent'].filter(Boolean);
      setMsg({ ok: true, text: parts.length ? parts.join(', ') + '.' : 'Checked everything. Nothing needed doing right now.' });
    } catch (e: any) { setMsg({ ok: false, text: e.message }); } finally { setBusy(''); }
  };

  return (
    <div className="space-y-4">
      <Notice title="Runs next to your manual work">Anything you change by hand always wins. These rules only act when a ticket is untouched or new. The daily check runs at 8am (Kampala); "Run now" does it immediately.</Notice>

      <Card title="Reply to new requests" icon="bell">
        <Switch on={c.autoReply.enabled} set={(v) => setC({ ...c, autoReply: { ...c.autoReply, enabled: v } })} label="Send a first reply automatically" />
        <label className="mt-3 block"><span className="mb-1 block text-xs text-zinc-400">Message</span>
          <textarea className={`${box} min-h-24`} maxLength={400} value={c.autoReply.message} onChange={(e) => setC({ ...c, autoReply: { ...c.autoReply, message: e.target.value } })} /></label>
        <Help>Use {'{name}'} for the customer's first name and {'{id}'} for the reference. It appears on their tracking page straight away, and in the confirmation email when they gave an email address.</Help>
      </Card>

      <Card title="Customer reviews" icon="star">
        <Help>Customers can leave a star rating on their tracking page once a job is done. Approved reviews show on your website automatically.</Help>
        <div className="mt-3"><Switch on={c.reviews.autoPublish} set={(v) => setC({ ...c, reviews: { autoPublish: v } })} label="Publish 4 and 5 star reviews without asking me" /></div>
        {inbox.filter((r) => r.status === 'pending').length > 0 && <ul className="mt-3 space-y-2">{inbox.filter((r) => r.status === 'pending').map((r) => (
          <li key={r.id} className="rounded-xl border border-zinc-800 bg-zinc-950/50 p-3 text-sm"><div className="text-xs text-amber-400">{r.rating} of 5 stars <span className="text-zinc-400">from {r.name} ({r.id})</span></div><p className="mt-1 text-zinc-200">{r.text}</p>
            <div className="mt-2 flex gap-2"><button type="button" className={primary} onClick={() => decideRv(r.id, true)}>Publish</button><button type="button" className={btn} onClick={() => decideRv(r.id, false)}>Hide</button></div></li>))}</ul>}
      </Card>

      <Card title="Follow up with customers" icon="mail">
        <Help>These bring money back without you lifting a finger. If the customer left an email address and email sending is set up, the message goes out by itself. Otherwise it appears in the list below, ready to send on WhatsApp with one tap.</Help>
        <div className="mt-3 space-y-3">
          {([['reviews', 'Ask for a review after a finished job', 'days after completion'], ['quotes', 'Nudge when a quote has had no answer', 'days of silence'], ['checkup', 'Offer a free check-up after a repair', 'days after the repair']] as const).map(([k, label, unit]) => (
            <div key={k} className="flex flex-wrap items-center justify-between gap-3">
              <Switch on={c.followUps[k].enabled} set={(v) => setC({ ...c, followUps: { ...c.followUps, [k]: { ...c.followUps[k], enabled: v } } })} label={label} />
              <label className="flex items-center gap-2 text-xs text-zinc-400"><input className={`${box} !w-16 text-center`} inputMode="numeric" value={c.followUps[k].afterDays} onChange={(e) => setC({ ...c, followUps: { ...c.followUps, [k]: { ...c.followUps[k], afterDays: num(e.target.value, 1) } } })} />{unit}</label>
            </div>))}
        </div>
        {st && st.queue.length > 0 && (
          <div className="mt-4 border-t border-zinc-800 pt-3"><div className="mb-2 text-xs font-semibold text-zinc-300">Ready to send on WhatsApp ({st.queue.length})</div>
            <ul className="space-y-2">{st.queue.map((q) => (
              <li key={q.key} className="rounded-xl border border-zinc-800 bg-zinc-950/60 p-3">
                <div className="flex items-start justify-between gap-3"><div className="min-w-0"><div className="text-xs font-medium text-zinc-200">{q.name} <span className="text-zinc-500">({q.kind === 'review' ? 'review request' : q.kind === 'quote' ? 'quote nudge' : 'check-up'})</span></div><p className="mt-1 text-xs leading-relaxed text-zinc-400">{q.text}</p></div>
                  <div className="flex shrink-0 flex-col gap-1.5">
                    <a className={`${btn} text-center`} target="_blank" rel="noopener noreferrer" href={`https://wa.me/${q.phone.replace(/\D/g, '').replace(/^0/, '256')}?text=${encodeURIComponent(q.text)}`} onClick={() => api<{ state: AutomationState }>('automation.queue.done', { key: q.key }).then((d) => setSt(d.state)).catch(() => undefined)}>Send</a>
                    <button type="button" className={btn} onClick={() => api<{ state: AutomationState }>('automation.queue.done', { key: q.key }).then((d) => setSt(d.state)).catch(() => undefined)}>Skip</button></div></div>
              </li>))}</ul></div>)}
      </Card>

      <Card title="Software sales" icon="cube">
        <label className="flex flex-wrap items-center gap-2 text-sm text-zinc-200">Release downloads straight away for payments up to UGX
          <input className={`${box} !w-28 text-center`} inputMode="numeric" value={c.payments.trustMarketUpToUGX} onChange={(e) => setC({ ...c, payments: { ...c.payments, trustMarketUpToUGX: num(e.target.value, 0) } })} /></label>
        <Help>0 means you confirm every software payment yourself. With a limit, buyers below it get their link instantly, even while you sleep, and you still get an alert to check the money arrived. A transaction ID can never be used twice.</Help>
      </Card>

      <Card title="Remind me about waiting tickets" icon="clock">
        <Switch on={c.reminders.enabled} set={(v) => setC({ ...c, reminders: { ...c.reminders, enabled: v } })} label="Remind me when a ticket sits untouched" />
        <label className="mt-3 flex items-center gap-2 text-sm text-zinc-300">After
          <input className={`${box} !w-20 text-center`} inputMode="numeric" value={c.reminders.afterHours} onChange={(e) => setC({ ...c, reminders: { ...c.reminders, afterHours: num(e.target.value, 24) } })} /> hours</label>
        <Help>One combined message (email, plus Telegram or WhatsApp if you set those up), at most once a day per ticket. Finished and cancelled tickets are ignored.</Help>
      </Card>

      <Card title="Paid and completed" icon="check">
        <div className="space-y-3">
          <div><Switch on={c.payments.advance} set={(v) => setC({ ...c, payments: { ...c.payments, advance: v } })} label="Start the job when a deposit is confirmed" />
            <Help>When you confirm a payment, a ticket that was waiting for its deposit moves to "In progress". Website orders are already completed as soon as their payment is confirmed.</Help></div>
          <div><Switch on={c.autoComplete.enabled} set={(v) => setC({ ...c, autoComplete: { ...c.autoComplete, enabled: v } })} label="Close tickets that were ready for a few days" />
            <label className="mt-2 flex items-center gap-2 text-sm text-zinc-300">After <input className={`${box} !w-20 text-center`} inputMode="numeric" value={c.autoComplete.readyDays} onChange={(e) => setC({ ...c, autoComplete: { ...c.autoComplete, readyDays: num(e.target.value, 3) } })} /> days in "Ready"</label></div>
          <div className="rounded-xl border border-amber-500/25 bg-amber-500/5 p-3">
            <p className="text-sm font-medium text-amber-200">Accept small payments without checking (optional)</p>
            <label className="mt-2 flex flex-wrap items-center gap-2 text-sm text-zinc-300">Accept automatically when the deposit is UGX up to
              <input className={`${box} !w-28 text-center`} inputMode="numeric" value={c.payments.trustUpToUGX} onChange={(e) => setC({ ...c, payments: { ...c.payments, trustUpToUGX: num(e.target.value, 0) } })} /></label>
            <Help>0 means never (recommended). Above 0, a customer's transaction ID is accepted without you seeing the money, so someone could type a made-up ID. You are told about every one so you can check your wallet, and an ID already used on another request is never accepted automatically.</Help>
          </div>
        </div>
      </Card>

      <Card title="Summary to me" icon="calendar">
        <div className="flex flex-wrap gap-2" role="radiogroup" aria-label="Summary frequency">
          {([['off', 'Off'], ['daily', 'Every day'], ['weekly', 'Every week']] as const).map(([k, l]) => (
            <button key={k} type="button" role="radio" aria-checked={c.digest.mode === k} onClick={() => setC({ ...c, digest: { mode: k } })}
              className={`min-h-10 cursor-pointer rounded-lg border px-4 text-sm transition ${c.digest.mode === k ? 'border-accent bg-accent/10 text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}>{l}</button>))}
        </div>
        <Help>New requests, finished jobs, what is still open, payments waiting for a check and anything left waiting. Sent to your email, plus Telegram, WhatsApp or phone alerts if you set those up. Last sent: {when(st?.lastDigestAt || 0)}.</Help>
      </Card>

      <div className="flex flex-wrap items-center gap-3">
        <button type="button" className={primary} onClick={save} disabled={!!busy || !dirty}>{busy === 'save' ? 'Saving...' : 'Save automation'}</button>
        <button type="button" className={btn} onClick={run} disabled={!!busy}>{busy === 'run' ? 'Checking...' : 'Run now'}</button>
        {msg && <span role="status" className={`text-xs ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</span>}
      </div>

      <Card title="What it did lately" icon="clock">
        {st?.log?.length ? <ul className="space-y-1.5 text-sm text-zinc-300">{st.log.map((l, i) => <li key={i} className="flex gap-3"><span className="w-28 flex-none font-mono text-xs text-zinc-500">{when(l.at)}</span>{l.text}</li>)}</ul>
          : <p className="text-sm text-zinc-500">Nothing yet. Last check: {when(st?.lastRun || 0)}.</p>}
      </Card>
    </div>
  );
}
