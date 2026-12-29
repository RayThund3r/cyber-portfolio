// src/components/admin/NewYearCard.tsx: the "new year checkup" on the admin Overview (15 Dec to 31 Jan, once per year, tick-off list).
'use client';

import Link from 'next/link';
import { useEffect, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { NY_ITEMS, newYearWindow, parseDone, storeKey } from '@/lib/admin/newYear';
import { AButton, Card } from './ui';

export default function NewYearCard() {
  const [ready, setReady] = useState(false);
  const [win, setWin] = useState<{ show: boolean; year: number }>({ show: false, year: 0 });
  const [done, setDone] = useState<string[]>([]);
  const [hidden, setHidden] = useState(false);
  const [open, setOpen] = useState(false);
  useEffect(() => {
    const w = newYearWindow(new Date()); setWin(w);
    try { setDone(parseDone(localStorage.getItem(storeKey(w.year)))); setHidden(localStorage.getItem(storeKey(w.year) + '_off') === '1'); } catch { /* storage blocked: the list still works for this visit */ }
    setReady(true);
  }, []);
  if (!ready || !win.show || hidden) return null;
  const save = (next: string[]) => { setDone(next); try { localStorage.setItem(storeKey(win.year), JSON.stringify(next)); } catch { /* ignore */ } };
  const toggle = (id: string) => save(done.includes(id) ? done.filter((x) => x !== id) : [...done, id]);
  const left = NY_ITEMS.length - done.length;
  const hide = () => { setHidden(true); try { localStorage.setItem(storeKey(win.year) + '_off', '1'); } catch { /* ignore */ } };
  const next = NY_ITEMS.find((i) => !done.includes(i.id));
  return (
    <Card title={`New year checkup for ${win.year}`} icon="spark" right={<div className="flex gap-1.5"><AButton small onClick={() => setOpen((o) => !o)} title={open ? 'Fold the list' : 'Show the list'}>{open ? 'Fold' : left === 0 ? 'Review' : 'Open list'}</AButton><AButton small onClick={hide} title="Hide this for the year">Hide</AButton></div>}>
      <div className="flex items-center gap-3">
        <div className="h-1.5 min-w-0 flex-1 overflow-hidden rounded-full bg-zinc-800" role="progressbar" aria-valuemin={0} aria-valuemax={NY_ITEMS.length} aria-valuenow={NY_ITEMS.length - left} aria-label="New year checkup progress"><div className="h-full rounded-full bg-accent-strong transition-all" style={{ width: `${((NY_ITEMS.length - left) / NY_ITEMS.length) * 100}%` }} /></div>
        <span className="shrink-0 font-mono text-[11px] text-zinc-400">{NY_ITEMS.length - left}/{NY_ITEMS.length}</span>
      </div>
      <p className="mt-2 text-xs leading-relaxed text-zinc-400">{left === 0 ? 'All done. Have a great year.' : <>Next: <b className="font-medium text-zinc-200">{next?.title}</b>. Tick each one when it is done; the list is kept on this device.</>}</p>
      {open && (
        <ul className="mt-3 space-y-2">
          {NY_ITEMS.map((it) => {
            const on = done.includes(it.id);
            return (
              <li key={it.id} className={`flex items-start gap-3 rounded-xl border p-3 transition ${on ? 'border-emerald-500/30 bg-emerald-500/5' : 'border-zinc-800 bg-zinc-900/40'}`}>
                <button type="button" role="checkbox" aria-checked={on} aria-label={`Mark "${it.title}" as done`} onClick={() => toggle(it.id)} className={`mt-0.5 flex h-6 w-6 shrink-0 cursor-pointer items-center justify-center rounded-md border ${on ? 'border-emerald-400 bg-emerald-400 text-zinc-950' : 'border-zinc-600 text-transparent hover:border-zinc-400'}`}><Icon name="check" size={14} /></button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${on ? 'text-zinc-400 line-through' : 'text-zinc-100'}`}>{it.title}</p>
                  <p className="mt-0.5 text-xs leading-relaxed text-zinc-400">{it.detail}</p>
                </div>
                <Link href={it.href} className="inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border border-zinc-700 px-2.5 text-xs font-medium text-zinc-200 hover:bg-zinc-800"><Icon name={it.icon} size={13} />Open</Link>
              </li>
            );
          })}
        </ul>
      )}
    </Card>
  );
}
