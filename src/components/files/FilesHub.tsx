// src/components/files/FilesHub.tsx — everything a visitor has made on this device, in one place: studio designs and website projects.
'use client';

import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { ask } from '@/lib/dialog';
import { deleteFile, duplicateFile, listFiles, migrateLegacy, renameFile, totalUsed, type FileMeta } from '@/lib/studioFiles';
import { forgetProject, readSaved, type SavedProject } from '@/utils/useProjectRef';
import { dropCopy } from '@/lib/builder/localCopy';

const btn = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-lg border border-white/10 px-3 text-xs text-zinc-200 transition hover:border-accent/50';
const mb = (n: number) => (n > 1e6 ? `${(n / 1e6).toFixed(1)} MB` : `${Math.round(n / 1e3)} KB`);

export default function FilesHub() {
  const [designs, setDesigns] = useState<FileMeta[] | null>(null);
  const [sites, setSites] = useState<SavedProject[] | null>(null);
  const [used, setUsed] = useState(0);
  const [edit, setEdit] = useState<{ id: string; v: string } | null>(null);
  const [q, setQ] = useState('');
  const load = useCallback(() => { void listFiles().then(setDesigns); setSites(readSaved()); void totalUsed().then(setUsed); }, []);
  useEffect(() => { void migrateLegacy().then(load); }, [load]);
  const match = (t: string) => !q.trim() || t.toLowerCase().includes(q.trim().toLowerCase());
  const d = (designs ?? []).filter((f) => match(f.title)); const s = (sites ?? []).filter((p) => match(p.name) || match(p.id));

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-10 sm:px-6 sm:py-14">
      <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">My files</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">Everything you have made here, kept on this device. Open it, rename it, copy it or delete the ones you no longer need. Nothing is uploaded.</p>
      <div className="mt-6 flex flex-wrap items-center gap-2">
        <input type="search" value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search your files" aria-label="Search your files" className="h-11 w-full max-w-xs rounded-xl border border-white/10 bg-zinc-900 px-4 text-sm text-white placeholder:text-zinc-500 focus:border-accent focus:outline-none" />
        <Link href="/art/studio" className={btn}><Icon name="plus" size={14} /> New design</Link>
        <Link href="/builder" className={btn}><Icon name="plus" size={14} /> New website</Link>
        {used > 0 && <span className="ml-auto text-xs text-zinc-500">Using {mb(used)} on this device</span>}
      </div>

      <section className="mt-10" aria-labelledby="fd">
        <h2 id="fd" className="text-lg font-semibold text-zinc-100">Designs <span className="text-sm font-normal text-zinc-500">{designs ? d.length : ''}</span></h2>
        {designs === null ? <div className="mt-3 h-24 animate-pulse rounded-2xl bg-zinc-900/60" aria-busy="true" />
          : d.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">{q ? 'Nothing matches that search.' : 'No designs yet. Make one in the design studio and it will appear here.'}</p>
          : <ul className="mt-3 grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">{d.map((f) => (
            <li key={f.id} className="overflow-hidden rounded-2xl border border-white/10 bg-zinc-900/50">
              <Link href={`/art/studio?open=${f.id}`} aria-label={`Open ${f.title}`} className="flex aspect-[4/3] w-full items-center justify-center bg-[#0a0d11] p-2">{f.thumb ? <img src={f.thumb} alt="" className="max-h-full max-w-full rounded-sm shadow-lg shadow-black/50" /> : <Icon name="layout" size={28} className="text-zinc-600" />}</Link>
              <div className="p-3">
                {edit?.id === f.id ? <form onSubmit={async (e) => { e.preventDefault(); await renameFile(f.id, edit.v); setEdit(null); load(); }}><input autoFocus aria-label="Name" value={edit.v} maxLength={60} onChange={(e) => setEdit({ id: f.id, v: e.target.value })} onBlur={() => setEdit(null)} className="h-9 w-full rounded-lg border border-accent bg-zinc-950 px-2 text-sm text-white focus:outline-none" /></form> : <div className="truncate text-sm font-semibold text-white">{f.title}</div>}
                <div className="mt-0.5 text-[11px] text-zinc-500">{f.w} x {f.h} · {new Date(f.at).toLocaleDateString()}</div>
                <div className="mt-2 flex gap-1">
                  <Link href={`/art/studio?open=${f.id}`} className="flex h-9 flex-1 items-center justify-center rounded-lg text-xs text-zinc-300 hover:bg-white/10">Open</Link>
                  <button type="button" aria-label="Rename" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10" onMouseDown={(e) => e.preventDefault()} onClick={() => setEdit({ id: f.id, v: f.title })}><Icon name="pencil" size={14} /></button>
                  <button type="button" aria-label="Make a copy" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-zinc-400 hover:bg-white/10" onClick={async () => { await duplicateFile(f.id); load(); }}><Icon name="copy" size={14} /></button>
                  <button type="button" aria-label="Delete" className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15" onClick={async () => { if (await ask(`Delete "${f.title}"?`, { danger: true, confirmLabel: 'Delete' })) { await deleteFile(f.id); load(); } }}><Icon name="trash" size={14} /></button>
                </div>
              </div>
            </li>))}</ul>}
      </section>

      <section className="mt-12" aria-labelledby="fw">
        <h2 id="fw" className="text-lg font-semibold text-zinc-100">Websites <span className="text-sm font-normal text-zinc-500">{sites ? s.length : ''}</span></h2>
        {sites === null ? <div className="mt-3 h-24 animate-pulse rounded-2xl bg-zinc-900/60" aria-busy="true" />
          : s.length === 0 ? <p className="mt-3 rounded-2xl border border-dashed border-white/10 p-5 text-sm text-zinc-500">{q ? 'Nothing matches that search.' : 'No websites yet. Pick a template in the website builder to start one.'}</p>
          : <ul className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">{s.map((p) => (
            <li key={p.id} className="flex flex-col gap-3 rounded-2xl border border-white/10 bg-zinc-900/50 p-4">
              <div className="min-w-0"><div className="truncate text-sm font-semibold text-white">{p.name}</div><div className="truncate font-mono text-[11px] text-zinc-500">{p.id}{p.template ? ` · ${p.template}` : ''}</div><div className="mt-0.5 text-[11px] text-zinc-500">Saved {new Date(p.at).toLocaleDateString()}</div></div>
              <div className="flex gap-2"><Link href={`/builder/edit?id=${p.id}`} className={`${btn} flex-1`}><Icon name="pencil" size={14} /> Edit</Link><Link href={`/builder/view?id=${p.id}`} className={btn}>View</Link>
                <button type="button" aria-label={`Delete ${p.name} from this device`} className="flex h-10 w-10 cursor-pointer items-center justify-center rounded-lg text-rose-300 hover:bg-rose-500/15" onClick={async () => { if (await ask(`Remove "${p.name}" from this device? You can get it back later with its edit link.`, { danger: true, confirmLabel: 'Remove' })) { forgetProject(p.id); dropCopy(p.id); load(); } }}><Icon name="trash" size={14} /></button></div>
            </li>))}</ul>}
      </section>
    </div>
  );
}
