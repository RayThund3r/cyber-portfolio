// src/lib/events/useWorldEvents.ts — what the site should react to right now. Offline by default (the calendar is built in);
// the owner's settings (Admin → Site → Events) are fetched once. `?event=<id>` previews any event (the owner's "Preview" button).
'use client';
import { useEffect, useState } from 'react';
import { eventById, type WorldEvent } from './calendar';
import { DEFAULT_EVENTS_CFG, eventsNow, sanitizeEventsCfg, type EventsConfig } from './config';
import { isNewYearMorning, msToMidnight } from './newYear';
import { triggerFx } from './fx';

let cfgCache: EventsConfig | null = null;
let cfgAsked: Promise<EventsConfig> | null = null;
export function loadEventsCfg(): Promise<EventsConfig> {
  if (cfgCache) return Promise.resolve(cfgCache);
  if (typeof window === 'undefined') return Promise.resolve(DEFAULT_EVENTS_CFG);
  cfgAsked ||= fetch(`/api/events?_=${Date.now()}`, { cache: 'no-store' }).then((r) => (r.ok ? r.json() : DEFAULT_EVENTS_CFG)).then((d) => (cfgCache = sanitizeEventsCfg(d))).catch(() => DEFAULT_EVENTS_CFG);
  return cfgAsked;
}
export const cachedEventsCfg = (): EventsConfig => cfgCache || DEFAULT_EVENTS_CFG;

export function useWorldEvents(): { events: WorldEvent[]; fxOn: boolean; ambient: boolean; preview: boolean } {
  const [state, setState] = useState<{ events: WorldEvent[]; fxOn: boolean; ambient: boolean; preview: boolean }>({ events: [], fxOn: true, ambient: true, preview: false });
  useEffect(() => {
    let alive = true;
    const forced = (() => { try { return new URLSearchParams(window.location.search).get('event'); } catch { return null; } })();
    const pv = forced ? eventById(forced) : undefined;
    if (pv) { setState({ events: [pv], fxOn: true, ambient: false, preview: true }); return; }
    setState({ events: eventsNow(DEFAULT_EVENTS_CFG), fxOn: true, ambient: true, preview: false }); // instant, offline
    void loadEventsCfg().then((cfg) => { if (alive) setState({ events: eventsNow(cfg), fxOn: cfg.fx, ambient: cfg.ambient, preview: false }); });
    const again = () => { cfgCache = null; cfgAsked = null; void loadEventsCfg().then((cfg) => { if (alive) setState({ events: eventsNow(cfg), fxOn: cfg.fx, ambient: cfg.ambient, preview: false }); }); };
    window.addEventListener('site:updated', again); // owner changed Admin → Site → Events
    // A tab left open overnight: at local midnight the calendar is re-read (so the ribbon changes day), and when the clock turns to 1 January
    // the fireworks go off for whoever is watching. Coming back to a sleeping tab only re-reads the calendar (no surprise fireworks).
    const refresh = () => { const c = cfgCache || DEFAULT_EVENTS_CFG; setState({ events: eventsNow(c), fxOn: c.fx, ambient: c.ambient, preview: false }); };
    let timer: ReturnType<typeof setTimeout> | undefined;
    const arm = () => { timer = setTimeout(() => { if (!alive) return; refresh(); const c = cfgCache || DEFAULT_EVENTS_CFG; if (isNewYearMorning(new Date()) && c.fx && eventsNow(c).some((e) => e.id === 'new-year')) triggerFx('fireworks', 14000); arm(); }, Math.min(msToMidnight(new Date()), 2_000_000_000)); };
    arm();
    const seen = () => { if (!document.hidden) refresh(); };
    document.addEventListener('visibilitychange', seen);
    return () => { alive = false; if (timer) clearTimeout(timer); document.removeEventListener('visibilitychange', seen); window.removeEventListener('site:updated', again); };
  }, []);
  return state;
}
