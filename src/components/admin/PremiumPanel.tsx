// src/components/admin/PremiumPanel.tsx: Premium for the website builder and the art studio. Switch it on, edit plans, make passes, approve payments, tie a pass to a website.
'use client';
import { useEffect, useState } from 'react';
import { api, relTime, useApi } from '@/lib/admin/client';
import { AButton, Badge, Card, CopyBtn, Empty, ErrorBox, Field, Notice, PageHead, Skel, Stat, Toggle, inputCls, useToast } from '@/components/admin/ui';

interface Feat { id: string; scope: 'builder' | 'studio'; name: string; blurb: string }
interface Plan { id: string; name: string; price: string; days: number; features: string[]; note: string }
interface Cfg { enabled: boolean; maxDevicesPerPass: number; maxProjectsPerPass: number; plans: Plan[]; payInfo: string }
interface Pass { code: string; plan: string; label: string; features: string[]; days: number; expires: number; created: number; note: string; revoked: boolean; devices: string[]; projects: string[] }
interface Req { id: string; plan: string; name: string; contact: string; txId: string; at: number; status: 'pending' | 'approved' | 'rejected'; project?: string; code?: string }
interface Data { config: Cfg; passes: Pass[]; requests: Req[]; stats: { passes: number; active: number; pending: number; byPlan: Record<string, number> }; features: Feat[] }

const num = (v: string) => Math.max(0, Math.floor(Number(v) || 0));
const status = (p: Pass) => (p.revoked ? 'cancelled' : !p.expires ? 'not used yet' : p.expires < Date.now() ? 'expired' : 'active');

export default function PremiumPanel() {
  const toast = useToast();
  const q = useApi<Data>('/api/admin/premium', { every: 30000 });
  const [cfg, setCfg] = useState<Cfg | null>(null);
  const [busy, setBusy] = useState(false);
  const [planId, setPlanId] = useState('');
  const [count, setCount] = useState(1);
  const [note, setNote] = useState('');
  const [fresh, setFresh] = useState<string[]>([]);
  const [custom, setCustom] = useState<string[]>([]);
  const [customDays, setCustomDays] = useState(30);
  const [attach, setAttach] = useState<Record<string, string>>({});
  useEffect(() => { if (q.data && !cfg) { setCfg(q.data.config); setPlanId(q.data.config.plans[0]?.id || ''); } }, [q.data, cfg]);

  const act = async (body: Record<string, unknown>, ok: string) => {
    setBusy(true);
    try { const r = await api<Record<string, unknown>>('/api/admin/premium', { method: 'POST', body }); toast(ok, 'ok'); q.reload(); return r; }
    catch (e) { toast(e instanceof Error ? e.message : 'Failed', 'err'); return null; }
    finally { setBusy(false); }
  };

  if (q.error && !q.data) return <div className="p-4"><ErrorBox text={q.error} retry={q.reload} /></div>;
  if (!q.data || !cfg) return <div className="space-y-4 p-4"><Skel h="h-24" /><Skel h="h-64" /></div>;
  const d = q.data;
  const pending = d.requests.filter((r) => r.status === 'pending');
  const planName = (id: string) => cfg.plans.find((p) => p.id === id)?.name || id;
  const setPlan = (i: number, patch: Partial<Plan>) => setCfg({ ...cfg, plans: cfg.plans.map((p, j) => (j === i ? { ...p, ...patch } : p)) });
  const toggle = (list: string[], id: string) => (list.includes(id) ? list.filter((x) => x !== id) : [...list, id]);
  const featName = (id: string) => d.features.find((f) => f.id === id)?.name || id;

  const passActions = (p: Pass, align: string) => (
    <div className="space-y-1.5">
      <div className={`flex flex-wrap gap-1 ${align}`}>
        <CopyBtn text={p.code} />
        <AButton small disabled={busy} onClick={() => act({ action: 'extend', code: p.code, days: 30 }, 'Extended by 30 days')}>+30 days</AButton>
        {!p.revoked && <AButton small danger disabled={busy} onClick={() => act({ action: 'revoke', code: p.code }, 'Cancelled')}>Cancel</AButton>}
        <AButton small danger disabled={busy} onClick={() => { if (window.confirm(`Delete ${p.code}? The customer loses access and it cannot be undone.`)) act({ action: 'delete', code: p.code }, 'Deleted'); }}>Delete</AButton>
      </div>
      {!p.revoked && (
        <div className={`flex gap-1 ${align}`}>
          <input className={`${inputCls} !h-8 w-28 font-mono text-xs`} aria-label={`Website id for ${p.code}`} placeholder="PRJ-ABC123" value={attach[p.code] || ''} onChange={(e) => setAttach({ ...attach, [p.code]: e.target.value.toUpperCase() })} />
          <AButton small disabled={busy || !(attach[p.code] || '').trim()} onClick={async () => { const r = await act({ action: 'attach', code: p.code, project: attach[p.code] }, 'Tied to that website'); if (r) setAttach({ ...attach, [p.code]: '' }); }}>Tie to site</AButton>
        </div>
      )}
    </div>
  );
  return (
    <div className="space-y-5 p-4 sm:p-6">
      <PageHead title="Premium" icon="star" sub="Paid passes for the website builder and the art studio." />
      <Notice tone="info" title="How it works">
        A pass unlocks features for a while. A customer pays by mobile money, sends you the transaction id, you approve it here, and the pass switches on for their device (and for the website they bought it for).
        You can also create codes to sell, give away or bundle with a website. Builder features are enforced by the server. The print-ready PDF is built on the server too.
        The other studio tools (social pack, high resolution, brand kits) run in the visitor&apos;s browser, so they are a convenience gate rather than a lock.
      </Notice>

      <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
        <Stat label="Active passes" value={d.stats.active} icon="star" />
        <Stat label="All passes" value={d.stats.passes} icon="key" />
        <Stat label="Waiting for approval" value={pending.length} icon="bell" />
        <Stat label="Premium is" value={cfg.enabled ? 'On' : 'Off (all open)'} icon="shield" />
      </div>

      {pending.length > 0 && (
        <Card title="Payments waiting for you" icon="bell" right={<Badge tone="warn">{pending.length}</Badge>}>
          <ul className="divide-y divide-zinc-800">
            {pending.map((r) => (
              <li key={r.id} className="flex flex-col gap-2 py-2 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 text-sm">
                  <div className="text-zinc-100">{r.name} · <span className="text-accent">{planName(r.plan)}</span>{r.project && <span className="font-mono text-[11px] text-zinc-500"> · site {r.project}</span>}</div>
                  <div className="font-mono text-[11px] text-zinc-500">{r.contact} · tx {r.txId} · {relTime(r.at)}</div>
                </div>
                <div className="flex gap-2">
                  <AButton variant="solid" icon="check" disabled={busy} onClick={() => act({ action: 'approve', id: r.id }, 'Approved: the pass is active on their device')}>Approve</AButton>
                  <AButton danger disabled={busy} onClick={() => act({ action: 'reject', id: r.id }, 'Rejected')}>Reject</AButton>
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-2 text-xs text-zinc-500">Match the transaction id with your mobile-money messages before approving. A device holds one pass at a time, so a new approval replaces the older pass on that device.</p>
        </Card>
      )}

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Settings" icon="shield">
          <div className="space-y-3">
            <Toggle checked={cfg.enabled} onChange={(v) => setCfg({ ...cfg, enabled: v })} label="Premium is switched on" hint="Off = every premium feature is open to everyone (a launch offer). Passes you already sold stay on record." />
            <div className="grid grid-cols-2 gap-3">
              <Field label="Devices per pass"><input className={inputCls} inputMode="numeric" value={cfg.maxDevicesPerPass} onChange={(e) => setCfg({ ...cfg, maxDevicesPerPass: Math.max(1, num(e.target.value)) })} /></Field>
              <Field label="Websites per pass"><input className={inputCls} inputMode="numeric" value={cfg.maxProjectsPerPass} onChange={(e) => setCfg({ ...cfg, maxProjectsPerPass: Math.max(1, num(e.target.value)) })} /></Field>
            </div>
            <Field label="Payment instructions shown to customers" hint="Defaults to your MTN and Airtel numbers from the environment settings.">
              <textarea className={`${inputCls} min-h-20 py-2`} maxLength={600} value={cfg.payInfo} onChange={(e) => setCfg({ ...cfg, payInfo: e.target.value })} />
            </Field>
          </div>
        </Card>

        <Card title="What each feature does" icon="grid">
          <ul className="space-y-2 text-sm">
            {d.features.map((f) => (
              <li key={f.id}><span className="text-zinc-100">{f.name}</span> <Badge>{f.scope === 'builder' ? 'Builder' : 'Studio'}</Badge><div className="text-xs text-zinc-500">{f.blurb}</div></li>
            ))}
          </ul>
        </Card>
      </div>

      <Card title="Plans" icon="star" right={cfg.plans.length < 8 ? <AButton small onClick={() => setCfg({ ...cfg, plans: [...cfg.plans, { id: `plan${cfg.plans.length + 1}`, name: 'New plan', price: '', days: 30, features: ['seo'], note: '' }] })}>Add</AButton> : undefined}>
        <div className="space-y-3">
          {cfg.plans.map((p, i) => (
            <div key={i} className="rounded-lg border border-zinc-800 p-2.5">
              <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                <input className={inputCls} aria-label="Plan name" value={p.name} onChange={(e) => setPlan(i, { name: e.target.value })} />
                <input className={inputCls} aria-label="Price" placeholder="UGX 40,000" value={p.price} onChange={(e) => setPlan(i, { price: e.target.value })} />
                <input className={inputCls} aria-label="Days valid" title="Days valid" inputMode="numeric" value={p.days} onChange={(e) => setPlan(i, { days: Math.max(1, num(e.target.value)) })} />
              </div>
              <div className="mt-2 flex flex-wrap gap-x-4 gap-y-1">
                {d.features.map((f) => (
                  <label key={f.id} className="flex items-center gap-1.5 text-xs text-zinc-300">
                    <input type="checkbox" className="h-4 w-4 accent-cyan-400" checked={p.features.includes(f.id)} onChange={() => setPlan(i, { features: toggle(p.features, f.id) })} />{f.name}
                  </label>
                ))}
              </div>
              <div className="mt-2 flex gap-2">
                <input className={inputCls} aria-label="Description" placeholder="Shown to customers" value={p.note} onChange={(e) => setPlan(i, { note: e.target.value })} />
                <AButton danger small onClick={() => setCfg({ ...cfg, plans: cfg.plans.filter((_, j) => j !== i) })}>Remove</AButton>
              </div>
              {p.features.length === 0 && <p className="mt-1 text-xs text-amber-400">A plan with no features is dropped when you save.</p>}
            </div>
          ))}
          <p className="text-xs text-zinc-500">Prices are just text, payment is manual. Changing a plan only affects passes made after you save: existing passes keep what they were sold with.</p>
        </div>
      </Card>
      <div className="flex justify-end"><AButton variant="solid" icon="check" disabled={busy} onClick={async () => { const r = await act({ action: 'saveConfig', config: cfg }, 'Saved'); if (r?.config) setCfg(r.config as Cfg); }}>Save settings and plans</AButton></div>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card title="Create passes" icon="key">
          <div className="space-y-3">
            <div className="grid grid-cols-3 gap-3">
              <Field label="Plan"><select className={inputCls} value={planId} onChange={(e) => setPlanId(e.target.value)}>{d.config.plans.map((p) => <option key={p.id} value={p.id}>{p.name}</option>)}<option value="">Custom (pick features)</option></select></Field>
              <Field label="How many"><input className={inputCls} inputMode="numeric" value={count} onChange={(e) => setCount(Math.min(50, Math.max(1, num(e.target.value))))} /></Field>
              <Field label="Note"><input className={inputCls} maxLength={120} placeholder="who it is for" value={note} onChange={(e) => setNote(e.target.value)} /></Field>
            </div>
            {!planId && (
              <div className="rounded-lg border border-zinc-800 p-2.5">
                <div className="flex flex-wrap gap-x-4 gap-y-1">
                  {d.features.map((f) => (
                    <label key={f.id} className="flex items-center gap-1.5 text-xs text-zinc-300"><input type="checkbox" className="h-4 w-4 accent-cyan-400" checked={custom.includes(f.id)} onChange={() => setCustom(toggle(custom, f.id))} />{f.name}</label>
                  ))}
                </div>
                <div className="mt-2 w-32"><Field label="Days valid"><input className={inputCls} inputMode="numeric" value={customDays} onChange={(e) => setCustomDays(Math.max(1, num(e.target.value)))} /></Field></div>
              </div>
            )}
            <AButton variant="solid" icon="key" disabled={busy || (!planId && custom.length === 0)} onClick={async () => { const r = await act({ action: 'createPass', plan: planId, count, note, features: planId ? undefined : custom, days: planId ? undefined : customDays, label: 'Gift' }, 'Passes created'); if (r?.codes) setFresh(r.codes as string[]); }}>Generate</AButton>
            {fresh.length > 0 && (
              <div className="rounded-lg border border-accent/40 bg-zinc-950 p-3">
                <div className="mb-1 flex items-center justify-between text-xs text-zinc-400">New codes: send them to the customer<CopyBtn text={fresh.join('\n')} label="Copy all" /></div>
                <ul className="font-mono text-sm text-accent">{fresh.map((c) => <li key={c}>{c}</li>)}</ul>
              </div>
            )}
            <p className="text-xs text-zinc-500">The pass clock starts when the customer first enters the code, or when you tie it to a website. Unused codes never expire on their own. Selling a website? Create a Builder Pro code, then tie it to their site below.</p>
          </div>
        </Card>
        <Card title="Active by plan" icon="grid">
          {Object.keys(d.stats.byPlan).length === 0 ? <p className="text-sm text-zinc-500">No active passes yet.</p> : (
            <ul className="space-y-1 text-sm">{Object.entries(d.stats.byPlan).map(([k, v]) => <li key={k} className="flex justify-between"><span className="text-zinc-200">{k}</span><span className="font-mono text-accent">{v}</span></li>)}</ul>
          )}
        </Card>
      </div>

      <Card title="Passes" icon="star" right={<Badge>{d.passes.length}</Badge>} pad={false}>
        {d.passes.length === 0 ? <Empty icon="key" title="No passes yet" text="Generate a code above or approve a payment." /> : (
          <>
            {/* phone: one card per pass, so nothing needs sideways scrolling */}
            <ul className="divide-y divide-zinc-800/70 md:hidden">
              {d.passes.map((p) => (
                <li key={p.code} className="space-y-2 p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2"><span className="font-mono text-xs text-zinc-200">{p.code}</span><Badge tone={status(p) === 'active' ? 'ok' : status(p) === 'cancelled' || status(p) === 'expired' ? 'bad' : 'default'}>{status(p)}</Badge></div>
                  <div className="text-sm">{p.label}<span className="text-xs text-zinc-500"> · {p.features.map(featName).join(', ')}</span></div>
                  {p.note && <div className="text-[11px] text-zinc-500">{p.note}</div>}
                  <div className="font-mono text-[11px] text-zinc-400">{p.devices.length} device{p.devices.length === 1 ? '' : 's'} · sites: {p.projects.length ? p.projects.join(', ') : '-'} · {p.expires ? `expires ${new Date(p.expires).toLocaleDateString()}` : `${p.days} days after first use`}</div>
                  {passActions(p, 'justify-start')}
                </li>
              ))}
            </ul>
            <div className="hidden overflow-x-auto md:block">
              <table className="w-full min-w-[760px] text-left text-sm">
                <thead className="font-mono text-[10px] uppercase text-zinc-500"><tr><th className="p-3">Code</th><th>Plan</th><th>Status</th><th>Devices</th><th>Sites</th><th>Expires</th><th /></tr></thead>
                <tbody>
                  {d.passes.map((p) => (
                    <tr key={p.code} className="border-t border-zinc-800/70 align-top">
                      <td className="p-3 font-mono text-xs text-zinc-200">{p.code}<div className="text-[10px] text-zinc-600">{p.note}</div><div className="text-[10px] text-zinc-600">{p.features.map(featName).join(', ')}</div></td>
                      <td>{p.label}</td>
                      <td><Badge tone={status(p) === 'active' ? 'ok' : status(p) === 'cancelled' || status(p) === 'expired' ? 'bad' : 'default'}>{status(p)}</Badge></td>
                      <td className="font-mono text-xs">{p.devices.length}</td>
                      <td className="font-mono text-xs">{p.projects.length ? p.projects.join(', ') : '-'}</td>
                      <td className="font-mono text-xs text-zinc-400">{p.expires ? new Date(p.expires).toLocaleDateString() : `${p.days} days after first use`}</td>
                      <td className="py-2 pr-3 text-right">{passActions(p, 'justify-end')}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </>
        )}
      </Card>
    </div>
  );
}
