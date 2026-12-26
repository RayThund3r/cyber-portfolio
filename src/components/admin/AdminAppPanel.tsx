// src/components/admin/AdminAppPanel.tsx: install the admin as its own app, get notifications on this phone, and set the auto-lock.
'use client';
import { useCallback, useEffect, useState } from 'react';
import { api } from './adminKit';
import { AButton, Badge, Card, CopyBtn, Notice, Toggle, useToast } from './ui';
import { LOCK_CHOICES, keyBytes, lockMinutes, platformOf, pushBlocker, type Platform } from '@/lib/pwa/adminApp';
import { LOCK_KEY } from './AdminAppRegister';
import { ask } from '@/lib/dialog';

interface Status { publicKey: string; prefs: { details: boolean; tickets: boolean; money: boolean; reviews: boolean }; devices: { id: string; label: string; addedAt: string; lastOk: string; host: string }[] }
const MINE = 'admin.pushId';
const ls = { get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } }, set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } }, del: (k: string) => { try { localStorage.removeItem(k); } catch { /* private mode */ } } };
const standaloneNow = () => { try { return window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true; } catch { return false; } };
const labelFor = (p: Platform) => `${p === 'ios' ? 'iPhone or iPad' : p === 'android' ? 'Android phone' : 'Computer'}${standaloneNow() ? ' (app)' : ' (browser)'}`;

export default function AdminAppPanel() {
  const toast = useToast();
  const [st, setSt] = useState<Status | null>(null);
  const [err, setErr] = useState('');
  const [busy, setBusy] = useState(false);
  const [env, setEnv] = useState<{ platform: Platform; standalone: boolean; permission: string; hasSw: boolean; hasPush: boolean; hasNotification: boolean; canInstall: boolean } | null>(null);
  const [lock, setLock] = useState(0);
  const [mine, setMine] = useState('');

  const readEnv = useCallback(() => {
    const platform = platformOf(navigator.userAgent), standalone = standaloneNow();
    setEnv({ platform, standalone, permission: 'Notification' in window ? Notification.permission : 'unsupported', hasSw: 'serviceWorker' in navigator, hasPush: 'PushManager' in window, hasNotification: 'Notification' in window, canInstall: !!(window as unknown as { __adminInstall?: Event }).__adminInstall });
    setLock(lockMinutes(ls.get(LOCK_KEY), standalone)); setMine(ls.get(MINE) || '');
  }, []);
  const load = useCallback(() => api<Status>('push.status').then((d) => { setSt(d); setErr(''); }).catch((e) => setErr(e.message)), []);
  useEffect(() => { readEnv(); void load(); const on = () => readEnv(); window.addEventListener('admin-install-ready', on); return () => window.removeEventListener('admin-install-ready', on); }, [readEnv, load]);

  const install = async () => {
    const ev = (window as unknown as { __adminInstall?: { prompt: () => Promise<void> } }).__adminInstall; if (!ev) return;
    await ev.prompt(); (window as unknown as { __adminInstall?: unknown }).__adminInstall = undefined; readEnv();
  };
  const enable = async () => {
    if (!st || !env) return; setBusy(true);
    try {
      const perm = await Notification.requestPermission(); if (perm !== 'granted') { toast('Notifications were not allowed on this device.', 'err'); readEnv(); return; }
      const reg = (await navigator.serviceWorker.getRegistration('/admin')) || (await navigator.serviceWorker.register('/admin/sw.js', { scope: '/admin', updateViaCache: 'none' }));
      await navigator.serviceWorker.ready;
      let sub = await reg.pushManager.getSubscription();
      if (!sub) sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: keyBytes(st.publicKey) as BufferSource });
      const j = sub.toJSON();
      const r = await api<{ id: string }>('push.subscribe', { subscription: { endpoint: j.endpoint, keys: j.keys }, label: labelFor(env.platform) });
      ls.set(MINE, r.id); toast('Notifications are on for this device.'); await load(); readEnv();
    } catch (e: any) { toast(e?.message || 'Could not turn notifications on.', 'err'); } finally { setBusy(false); }
  };
  const disable = async (id: string) => {
    try {
      if (id === mine) { const reg = await navigator.serviceWorker.getRegistration('/admin'); const sub = await reg?.pushManager.getSubscription(); await sub?.unsubscribe(); ls.del(MINE); }
      await api('push.unsubscribe', { id }); await load(); readEnv();
    } catch (e: any) { toast(e?.message || 'Could not remove it.', 'err'); }
  };
  const test = async () => { try { const r = await api<{ reached: number }>('push.test'); toast(r.reached ? `Sent to ${r.reached} device${r.reached === 1 ? '' : 's'}.` : 'No device could be reached. Turn notifications on first.', r.reached ? 'ok' : 'err'); await load(); } catch (e: any) { toast(e?.message || 'Test failed.', 'err'); } };
  const pref = async (k: keyof Status['prefs'], v: boolean) => { try { setSt(await api<Status>('push.prefs', { prefs: { [k]: v } })); } catch (e: any) { toast(e?.message || 'Could not save.', 'err'); } };
  const setLockMin = (m: number) => { ls.set(LOCK_KEY, String(m)); setLock(m); toast(m ? `Signs out after ${m} minutes away.` : 'Auto sign-out is off.'); };

  if (!env) return <p className="text-sm text-zinc-400">{err || 'Loading…'}</p>;
  const blocker = pushBlocker(env);
  const address = typeof location !== 'undefined' ? `${location.origin}/admin` : '/admin';
  const thisOn = !!mine && !!st?.devices.some((d) => d.id === mine);

  return (
    <div className="grid gap-5 lg:grid-cols-2">
      <Card title="Install the Admin app" icon="phone" right={<Badge tone={env.standalone ? 'ok' : 'default'}>{env.standalone ? 'running as an app' : 'in the browser'}</Badge>}>
        <p className="text-sm text-zinc-300">Put your panel on your home screen as its own app with its own amber icon. Then you can leave the public site to visitors: hide the admin button in Settings and open your panel from the app.</p>
        <ul className="mt-3 list-disc space-y-1.5 pl-4 text-xs text-zinc-400">
          <li>It opens straight to the sign-in, with no menu or browser bars.</li>
          <li>It gets notifications when a request, payment or review arrives.</li>
          <li>It signs itself out after you leave it for a while (set below).</li>
        </ul>
        <div className="mt-4 flex flex-wrap items-center gap-2">
          {env.standalone ? <span className="text-xs text-emerald-300">You are using the installed app.</span>
            : env.canInstall ? <AButton variant="solid" icon="download" onClick={install}>Install Admin app</AButton>
            : env.platform === 'ios' ? <Notice title="On iPhone or iPad">Open this page in Safari, tap Share, then Add to Home Screen. Open the Admin app from your Home Screen to turn notifications on.</Notice>
            : <Notice title="Install from your browser menu">Open the browser menu and choose Install app (or Add to Home screen). If you do not see it, you may already have it installed, or this browser does not support installing.</Notice>}
        </div>
        <div className="mt-4 flex flex-wrap items-center gap-2 text-xs text-zinc-500"><span>Your admin address:</span><code className="font-mono text-zinc-300">{address}</code><CopyBtn text={address} /></div>
      </Card>

      <Card title="Notifications on this device" icon="bell" right={<Badge tone={thisOn ? 'ok' : 'default'}>{thisOn ? 'on' : 'off'}</Badge>}>
        {blocker ? <Notice tone="warn" title="Not available here">{blocker}</Notice> : (
          <div className="flex flex-wrap gap-2">
            {thisOn ? <AButton danger onClick={async () => { if (await ask('Stop notifications on this device?', { confirmLabel: 'Stop' })) await disable(mine); }}>Turn off here</AButton> : <AButton variant="solid" icon="bell" disabled={busy || !st} onClick={enable}>{busy ? 'Turning on…' : 'Turn on notifications'}</AButton>}
            <AButton icon="check" disabled={!st?.devices.length} onClick={test}>Send a test</AButton>
          </div>
        )}
        {err && <p className="mt-2 text-xs text-rose-300">{err}</p>}
        {st && (
          <div className="mt-4 space-y-2">
            <Toggle checked={st.prefs.tickets} onChange={(v) => pref('tickets', v)} label="New requests and chat hand-offs" />
            <Toggle checked={st.prefs.money} onChange={(v) => pref('money', v)} label="Payments to check and sales" />
            <Toggle checked={st.prefs.reviews} onChange={(v) => pref('reviews', v)} label="New reviews to approve" />
            <Toggle checked={st.prefs.details} onChange={(v) => pref('details', v)} label="Show details on the lock screen" hint="Off (safer): the lock screen says only 'New request'. On: it also shows the type, reference and first name." />
            <p className="text-[11px] text-zinc-500">Sign-in alerts always come through, whatever you switch off.</p>
          </div>
        )}
      </Card>

      <Card title="Auto sign-out" icon="lock">
        <p className="text-sm text-zinc-300">If the app is left alone for this long, it signs itself out, so a lost or borrowed phone cannot open your panel. This setting is for this device only.</p>
        <div className="mt-3 flex flex-wrap gap-2">
          {LOCK_CHOICES.map((m) => <button key={m} type="button" onClick={() => setLockMin(m)} aria-pressed={lock === m} className={`min-h-10 rounded-lg border px-3 font-mono text-xs transition ${lock === m ? 'border-accent bg-accent/15 text-accent' : 'border-zinc-700 text-zinc-300 hover:border-zinc-500'}`}>{m === 0 ? 'Never' : m === 60 ? '1 hour' : `${m} min`}</button>)}
        </div>
        <p className="mt-2 text-[11px] text-zinc-500">Whatever you pick, a sign-in lasts at most 8 hours. {env.standalone ? '' : 'In the installed app this is 15 minutes unless you change it.'}</p>
      </Card>

      <Card title="Devices that get notifications" icon="cpu" right={<Badge>{st?.devices.length ?? 0} of 8</Badge>}>
        {!st || st.devices.length === 0 ? <p className="text-sm text-zinc-500">None yet. Turn notifications on from your phone's Admin app.</p> : (
          <ul className="space-y-2">
            {st.devices.map((d) => (
              <li key={d.id} className="flex items-center gap-3 rounded-lg border border-zinc-800 bg-zinc-900/40 px-3 py-2">
                <div className="min-w-0 flex-1"><div className="truncate text-sm text-zinc-200">{d.label}{d.id === mine && <span className="ml-2 text-[11px] text-emerald-300">this device</span>}</div><div className="font-mono text-[10px] text-zinc-500">added {d.addedAt.slice(0, 10)}{d.lastOk ? ` · last reached ${d.lastOk.slice(0, 10)}` : ''}</div></div>
                <AButton small danger icon="trash" title={`Remove ${d.label}`} onClick={async () => { if (await ask(`Remove "${d.label}"? It will stop getting notifications.`, { danger: true, confirmLabel: 'Remove' })) await disable(d.id); }} />
              </li>
            ))}
          </ul>
        )}
        <p className="mt-3 text-[11px] text-zinc-500">Notifications are encrypted from this server to your device. Lost a phone? Remove it here, then change your password in Sign-in and protection.</p>
      </Card>
    </div>
  );
}
