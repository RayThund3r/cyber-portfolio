// src/components/site/EventRibbon.tsx — the celebration, led by the screen effect rather than the banner.
//   1. The effect opens the day: once per visitor per event per day, long (9 s), whether or not the strip was dismissed.
//   2. It comes back now and then while they browse (about every 100 s, at most 5 times a session; the owner can switch this off).
//   3. The strip under the announcement bar is only the caption: it folds itself into a small "replay" pill after 10 s.
// Solemn days get the quiet strip and no effects, ever. Visitors who prefer reduced motion or "save data" never get effects or the pill.
'use client';

import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import Icon from '@/components/ui/Icon';
import { useWorldEvents } from '@/lib/events/useWorldEvents';
import { triggerFx } from '@/lib/events/fx';
import type { WorldEvent } from '@/lib/events/calendar';

const dayKey = () => new Date().toISOString().slice(0, 10);
const store = {
  get: (k: string) => { try { return localStorage.getItem(k); } catch { return null; } },
  set: (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};
const AMBIENT_EVERY_MS = 100_000;
const AMBIENT_MAX = 5;
const OPENING_MS = 9000;
const COLLAPSE_AFTER_MS = 10_000;

const calm = (): boolean => {
  try {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return true;
    return !!(navigator as unknown as { connection?: { saveData?: boolean } }).connection?.saveData;
  } catch { return false; }
};

export default function EventRibbon() {
  const { events, fxOn, ambient, preview } = useWorldEvents();
  const ev: WorldEvent | undefined = events[0];
  const [bar, setBar] = useState<'open' | 'pill' | 'gone'>('gone');
  const played = useRef(0);

  const stars = events.filter((e) => e.tone === 'celebrate' && e.fx !== 'none'); // everything worth an effect today
  const canPlay = !!ev && fxOn && ev.tone === 'celebrate' && ev.fx !== 'none';

  // the opening show, and what the strip does at first
  useEffect(() => {
    if (!ev) { setBar('gone'); return; }
    const day = dayKey();
    const quiet = calm();
    const stripSeen = !preview && store.get('sys_event_seen') === ev.id + ':' + day;
    const pillOff = !preview && store.get('sys_event_pill') === ev.id + ':' + day;
    // quiet visitors, solemn days, and days with no effect keep the plain strip exactly as before: no effect, no pill, no auto-fold
    if (ev.tone === 'solemn' || quiet || !canPlay) { setBar(stripSeen ? 'gone' : 'open'); return; }
    setBar(stripSeen ? (pillOff ? 'gone' : 'pill') : 'open');
    const fxSeen = !preview && store.get('sys_fx_seen') === ev.id + ':' + day;
    let t1: number | undefined;
    if (!fxSeen) { t1 = window.setTimeout(() => { triggerFx(ev.fx, OPENING_MS); store.set('sys_fx_seen', ev.id + ':' + day); }, 700); }
    const t2 = stripSeen ? undefined : window.setTimeout(() => setBar((b) => (b === 'open' ? (pillOff ? 'gone' : 'pill') : b)), COLLAPSE_AFTER_MS);
    return () => { if (t1) window.clearTimeout(t1); if (t2) window.clearTimeout(t2); };
  }, [ev?.id, canPlay, preview]); // eslint-disable-line react-hooks/exhaustive-deps

  // the effect returns now and then, in turn if several celebrations share the day
  useEffect(() => {
    if (!canPlay || !ambient || preview || calm()) return;
    const id = window.setInterval(() => {
      if (document.hidden || played.current >= AMBIENT_MAX) return;
      const pick = stars[played.current % Math.max(1, stars.length)] || ev!;
      played.current += 1;
      triggerFx(pick.fx, 5000);
    }, AMBIENT_EVERY_MS);
    return () => window.clearInterval(id);
  }, [canPlay, ambient, preview, ev?.id, stars.length]); // eslint-disable-line react-hooks/exhaustive-deps

  if (!ev || bar === 'gone') return null;
  const solemn = ev.tone === 'solemn';
  const close = () => { setBar(solemn || !canPlay || calm() || store.get('sys_event_pill') === ev.id + ':' + dayKey() ? 'gone' : 'pill'); store.set('sys_event_seen', ev.id + ':' + dayKey()); };

  if (bar === 'pill') {
    return (
      <div className="fixed left-3 z-40 flex items-center gap-1 bottom-[calc(4.75rem_+_env(safe-area-inset-bottom)_+_var(--bar-h,0px))] md:bottom-6">
        <button type="button" onClick={() => triggerFx(ev.fx, 6000)} aria-label={`Play the ${ev.name} celebration again`} className="flex h-10 cursor-pointer items-center gap-1.5 rounded-full border border-accent/40 bg-zinc-900/85 pl-3 pr-3.5 font-mono text-[11px] text-accent shadow-lg backdrop-blur transition-transform hover:bg-accent/15 active:scale-95">
          <Icon name={ev.icon} size={14} className="shrink-0" /><span className="max-w-[9.5rem] truncate">{ev.name}</span><Icon name="spark" size={13} className="shrink-0" />
        </button>
        <button type="button" onClick={() => { setBar('gone'); store.set('sys_event_pill', ev.id + ':' + dayKey()); }} aria-label="Hide the celebration button" className="flex h-8 w-8 cursor-pointer items-center justify-center rounded-full bg-zinc-900/70 text-zinc-400 backdrop-blur hover:text-white"><Icon name="close" size={12} /></button>
      </div>
    );
  }
  return (
    <div role="status" className={`relative z-40 flex items-center justify-center gap-2 border-b px-10 py-1.5 text-center font-mono text-[11px] sm:text-xs ${solemn ? 'border-zinc-700 bg-zinc-900 text-zinc-300' : 'border-accent/30 bg-accent/10 text-accent'}`}>
      <Icon name={ev.icon} size={14} className="shrink-0" />
      <span className="min-w-0 truncate sm:whitespace-normal">{ev.ribbon}{preview ? ' (preview)' : ''}</span>
      {ev.href && <Link href={ev.href} className="shrink-0 underline underline-offset-2 hover:text-white">More</Link>}
      {canPlay && <button type="button" onClick={() => triggerFx(ev.fx, 5000)} aria-label="Play the celebration again" className="shrink-0 cursor-pointer rounded p-1 hover:bg-accent/20"><Icon name="spark" size={13} /></button>}
      <button type="button" onClick={close} aria-label="Dismiss" className="absolute right-1 top-1/2 -translate-y-1/2 cursor-pointer rounded p-2 hover:bg-white/10"><Icon name="close" size={13} /></button>
    </div>
  );
}
