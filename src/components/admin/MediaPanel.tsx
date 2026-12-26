// src/components/admin/MediaPanel.tsx: the picture library. Upload once, then use anywhere as /media/<name>.
// <MediaLibrary/> is the full manager; with `onPick` it becomes a chooser ("Use" on each picture) for forms such as a portfolio project.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { compress } from '@/components/studio/compress';
import { ask } from '@/lib/dialog';
import { api, box } from './adminKit';
import { AButton, CopyBtn, Empty } from './ui';

export interface MediaEntry { id: string; name: string; mime: string; bytes: number; createdAt: string; url: string }
interface Listing { items: MediaEntry[]; totalBytes: number; limits: { items: number; bytes: number; item: number } }
const kb = (n: number) => (n >= 1048576 ? `${(n / 1048576).toFixed(1)} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);

export default function MediaLibrary({ onPick, onClose }: { onPick?: (url: string) => void; onClose?: () => void }) {
  const [lib, setLib] = useState<Listing | null>(null);
  const [err, setErr] = useState('');
  const [q, setQ] = useState('');
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(() => api<Listing>('media.list').then((d) => { setLib(d); setErr(''); }).catch((e) => setErr(e.message)), []);
  useEffect(() => { load(); }, [load]);

  const upload = async (files: File[]) => {
    if (!files.length) return;
    setBusy(true); setMsg(null);
    let done = 0; const errors: string[] = []; let last = '';
    for (const f of files.slice(0, 12)) {
      try { const c = await compress(f); const r = await api<{ url: string }>('media.upload', { name: f.name, mime: c.mime, data: c.data }); done++; last = r.url; } catch (e: any) { errors.push(`${f.name}: ${e.message}`); }
    }
    await load(); setBusy(false);
    setMsg(errors.length ? { ok: done > 0, text: `${done} uploaded. ${errors.slice(0, 2).join('; ')}` } : { ok: true, text: `${done} picture${done === 1 ? '' : 's'} uploaded.` });
    if (onPick && done === 1 && !errors.length && last) onPick(last);
  };

  const remove = async (m: MediaEntry) => {
    if (!(await ask(`Delete "${m.name}"? Any page still using ${m.url} will show a broken picture.`, { danger: true, confirmLabel: 'Delete' }))) return;
    try { await api('media.delete', { id: m.id }); await load(); } catch (e: any) { setMsg({ ok: false, text: e.message }); }
  };
  const rename = async (m: MediaEntry, name: string) => { if (name.trim() && name !== m.name) { try { await api('media.rename', { id: m.id, name }); await load(); } catch (e: any) { setMsg({ ok: false, text: e.message }); } } };

  if (!lib) return <p className="text-sm text-zinc-400">{err || 'Loading…'}</p>;
  const shown = q.trim() ? lib.items.filter((m) => m.name.toLowerCase().includes(q.trim().toLowerCase())) : lib.items;
  const pct = Math.min(100, Math.round((lib.totalBytes / lib.limits.bytes) * 100));

  return (
    <div className="space-y-4">
      <div
        onDragOver={(e) => { if (e.dataTransfer.types.includes('Files')) { e.preventDefault(); setOver(true); } }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); upload([...e.dataTransfer.files]); }}
        className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed p-5 text-center transition-colors ${over ? 'border-cyan-400 bg-cyan-500/10' : 'border-zinc-700 bg-zinc-900/40'}`}
      >
        <Icon name="upload" size={24} className="text-cyan-300" />
        <p className="text-sm text-zinc-300">Drop pictures here, or</p>
        <AButton variant="solid" icon="layers" disabled={busy} onClick={() => input.current?.click()}>{busy ? 'Uploading…' : 'Choose pictures'}</AButton>
        <input ref={input} type="file" accept="image/jpeg,image/png,image/webp,image/gif" multiple className="hidden" onChange={(e) => { upload([...(e.target.files || [])]); e.target.value = ''; }} />
        <p className="text-[11px] text-zinc-500">JPG, PNG, WebP or GIF. Pictures are shrunk to 1600 px so pages stay fast on mobile data.</p>
      </div>
      {msg && <p role="status" className={`text-xs ${msg.ok ? 'text-emerald-400' : 'text-rose-400'}`}>{msg.text}</p>}

      <div className="flex flex-wrap items-center gap-3">
        <input className={`${box} max-w-xs`} placeholder="Search by name" aria-label="Search pictures" value={q} onChange={(e) => setQ(e.target.value)} />
        <span className="font-mono text-[11px] text-zinc-500">{lib.items.length} of {lib.limits.items} pictures · {kb(lib.totalBytes)} of {kb(lib.limits.bytes)} ({pct}%)</span>
        {onClose && <AButton small className="ml-auto" onClick={onClose}>Close</AButton>}
      </div>

      {lib.items.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-zinc-800"><Empty icon="layers" title="No pictures yet" text="Upload a picture and it gets its own link you can use anywhere on the site." /></div>
      ) : shown.length === 0 ? (
        <p className="text-sm text-zinc-500">No picture matches that name.</p>
      ) : (
        <ul className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
          {shown.map((m) => (
            <li key={m.id} className="flex flex-col overflow-hidden rounded-xl border border-zinc-800 bg-zinc-900/60">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={m.url} alt={m.name} loading="lazy" className="aspect-[4/3] w-full bg-zinc-800 object-cover" />
              <div className="flex flex-1 flex-col gap-2 p-2">
                <input defaultValue={m.name} aria-label={`Name of ${m.name}`} maxLength={60} onBlur={(e) => rename(m, e.target.value)} className="w-full min-w-0 rounded bg-transparent px-1 text-xs text-zinc-200 outline-none focus:bg-zinc-800" />
                <span className="px-1 font-mono text-[10px] text-zinc-500">{kb(m.bytes)}</span>
                <div className="mt-auto flex flex-wrap gap-1.5">
                  {onPick ? <AButton small variant="solid" onClick={() => onPick(m.url)}>Use</AButton> : <CopyBtn text={m.url} label="Copy link" />}
                  <AButton small danger icon="trash" title={`Delete ${m.name}`} onClick={() => remove(m)} />
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
