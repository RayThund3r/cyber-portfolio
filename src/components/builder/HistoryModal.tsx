// src/components/builder/HistoryModal.tsx: "Version history": go back to an earlier saved version of the site. Everyone gets the last few; Builder Pro keeps many more.
'use client';
import { useEffect, useId, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { post } from './lib';
import type { SiteConfig } from '@/lib/builder/schema';

interface Version { n: number; at: string; rev: number; name: string; why: string; bytes: number }
const ago = (iso: string) => {
  const s = Math.max(0, (Date.now() - Date.parse(iso)) / 1000);
  if (s < 60) return 'just now'; if (s < 3600) return `${Math.floor(s / 60)} min ago`; if (s < 86400) return `${Math.floor(s / 3600)} h ago`;
  return new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

export default function HistoryModal({ id, keyStr, locked, onClose, onRestored, saveFirst, onUpgrade }: {
  id: string; keyStr: string; locked: boolean; onClose: () => void;
  onRestored: (d: { config: SiteConfig; rev: number; name: string }) => void;
  /** save any pending edits first, so "before restoring" keeps them */
  saveFirst: () => Promise<void>;
  onUpgrade: () => void;
}) {
  const [list, setList] = useState<Version[] | null>(null);
  const [keep, setKeep] = useState(3);
  const [premium, setPremium] = useState(false);
  const [err, setErr] = useState('');
  const [ask, setAsk] = useState<number | null>(null);
  const [busy, setBusy] = useState(false);
  const closeRef = useRef<HTMLButtonElement>(null);
  const titleId = useId();

  const closeCb = useRef(onClose); closeCb.current = onClose;
  useEffect(() => {
    closeRef.current?.focus();
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') closeCb.current(); };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, []);
  useEffect(() => {
    let live = true;
    (async () => {
      try { await saveFirst().catch(() => undefined); const d = await post('/api/builder', { action: 'history', id, key: keyStr }); if (live) { setList(d.versions || []); setKeep(d.keep || 3); setPremium(!!d.premium); } }
      catch (e: any) { if (live) setErr(e.message || 'Could not load the history.'); }
    })();
    return () => { live = false; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [id, keyStr]);

  const restore = async (n: number) => {
    setBusy(true); setErr('');
    try { await saveFirst().catch(() => undefined); const d = await post('/api/builder', { action: 'restoreVersion', id, key: keyStr, n }); onRestored({ config: d.config, rev: d.rev, name: d.name }); }
    catch (e: any) { setErr(e.message || 'Could not restore that version.'); setBusy(false); setAsk(null); }
  };

  return (
    <div className="fixed inset-0 z-[95] flex items-end justify-center bg-black/70 sm:items-center sm:p-4" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div role="dialog" aria-modal="true" aria-labelledby={titleId} className="max-h-[92dvh] w-full max-w-md overflow-y-auto rounded-t-2xl border border-zinc-700 bg-zinc-950 p-5 text-zinc-100 shadow-2xl sm:rounded-2xl">
        <div className="flex items-start justify-between gap-3">
          <div><h2 id={titleId} className="text-lg font-bold">Version history</h2><p className="text-xs text-zinc-400">Go back to an earlier version of this site. What you have now is kept, so you can undo a restore.</p></div>
          <button ref={closeRef} onClick={onClose} aria-label="Close" className="flex h-11 w-11 items-center justify-center rounded-lg text-zinc-400 hover:bg-zinc-800"><Icon name="close" size={18} /></button>
        </div>
        {locked && <p className="mt-3 rounded-lg border border-amber-500/40 bg-amber-500/10 p-3 text-xs text-amber-100">This site is locked because an order was placed, so it cannot be restored. Unlock it first if you want to change it.</p>}
        {err && <p role="alert" className="mt-3 rounded-lg border border-red-500/40 bg-red-500/10 p-3 text-sm text-red-200">{err}</p>}
        {!list && !err && <p className="mt-4 text-sm text-zinc-400" role="status">Loading…</p>}
        {list && list.length === 0 && <p className="mt-4 rounded-lg border border-zinc-800 p-4 text-sm text-zinc-300">No earlier versions yet. They appear as you keep editing. A new one is kept about every five minutes of work.</p>}
        {list && list.length > 0 && (
          <ul className="mt-4 space-y-2">
            {list.map((v) => (
              <li key={v.n} className="flex items-center gap-3 rounded-lg border border-zinc-800 p-3">
                <div className="min-w-0 flex-1"><div className="truncate text-sm font-medium">{v.name || 'Untitled'}</div><div className="text-xs text-zinc-400">{ago(v.at)} · {v.why} · {Math.max(1, Math.round(v.bytes / 1024))} KB</div></div>
                {ask === v.n ? (
                  <div className="flex gap-1.5"><button disabled={busy || locked} onClick={() => restore(v.n)} className="min-h-11 rounded-lg bg-cyan-400 px-3 text-sm font-semibold text-black disabled:opacity-50">{busy ? 'Restoring…' : 'Yes, restore'}</button><button disabled={busy} onClick={() => setAsk(null)} className="min-h-11 rounded-lg border border-zinc-700 px-3 text-sm">No</button></div>
                ) : <button disabled={busy || locked} onClick={() => setAsk(v.n)} className="min-h-11 rounded-lg border border-zinc-600 px-3 text-sm disabled:opacity-40">Restore</button>}
              </li>
            ))}
          </ul>
        )}
        {list && (
          <p className="mt-4 text-xs text-zinc-400">
            {premium ? `Builder Pro keeps your last ${keep} versions.` : <>This keeps your last {keep} versions. <button onClick={onUpgrade} className="font-semibold text-cyan-300 underline">Premium keeps 40.</button></>}
          </p>
        )}
      </div>
    </div>
  );
}
