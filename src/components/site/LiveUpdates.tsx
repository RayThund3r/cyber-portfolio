// src/components/site/LiveUpdates.tsx
//
// Makes what you change show up without anybody pressing reload. Two stamps come from /api/version:
//   v = the content version (bumped by every save in the admin)      -> the page refreshes its data in place
//   b = the deployed build (changes when you push new code)          -> the page reloads itself (or offers a one-tap update if the person is typing)
// When it looks:
//   - INSTANTLY in other tabs of the same browser the moment you save in the admin (BroadcastChannel + a storage fallback),
//   - on open, on tab focus / visibility, on Safari's back-forward restore (pageshow), when the network returns,
//   - while visible: every 4 s on your own devices (once you have opened /admin there), every 15 s for visitors. Nothing runs in a hidden tab.
// Safety nets: if a refresh does not deliver the new version (a cached page), the page reloads once for that version; a reload is never
// repeated for the same stamp, so it cannot loop; people who are typing, or in /admin and the builder, get a pill instead of a surprise reload.
'use client';

import { useCallback, useEffect, useRef, useState } from 'react';
import { usePathname, useRouter } from 'next/navigation';

export const SITE_UPDATED_EVENT = 'site:updated';
const CHANNEL = 'sys-live';
const PING_KEY = 'sys_live_ping';
const OWNER_KEY = 'sys_owner';
const safe = <T,>(fn: () => T, d: T): T => { try { return fn(); } catch { return d; } };

/** Tell the site's other open tabs that something was just saved. */
export function announceChange() {
  safe(() => { const c = new BroadcastChannel(CHANNEL); c.postMessage('changed'); c.close(); }, undefined);
  safe(() => localStorage.setItem(PING_KEY, String(Date.now())), undefined);
}

export default function LiveUpdates({ version, build = '' }: { version: string; build?: string }) {
  const router = useRouter();
  const path = usePathname() || '/';
  const known = useRef(version);
  const shown = useRef(version); // the version the rendered layout actually carries
  const busy = useRef(false);
  const lastAt = useRef(0);
  const [pill, setPill] = useState<'' | 'update' | 'fresh'>('');
  useEffect(() => { known.current = version; shown.current = version; }, [version]); // a refresh delivered a newer layout

  const inTool = /^\/(admin|builder|studio)(\/|$)/.test(path);
  useEffect(() => { if (/^\/admin(\/|$)/.test(path)) safe(() => localStorage.setItem(OWNER_KEY, '1'), undefined); }, [path]);

  const typing = () => {
    const a = document.activeElement as HTMLElement | null;
    return !!a && (a.tagName === 'INPUT' || a.tagName === 'TEXTAREA' || a.tagName === 'SELECT' || a.isContentEditable);
  };
  const reloadOnce = useCallback((stamp: string) => {
    const k = 'sys_reloaded_for';
    if (safe(() => sessionStorage.getItem(k), '') === stamp) return false; // never twice for the same stamp
    safe(() => sessionStorage.setItem(k, stamp), undefined);
    location.reload();
    return true;
  }, []);

  useEffect(() => {
    let alive = true;
    const owner = () => safe(() => localStorage.getItem(OWNER_KEY) === '1', false);
    const check = async (force = false) => {
      if (!alive || busy.current || document.visibilityState !== 'visible') return;
      const now = Date.now();
      if (!force && now - lastAt.current < 3000) return;
      lastAt.current = now; busy.current = true;
      try {
        const r = await fetch(`/api/version?_=${now}`, { cache: 'no-store', credentials: 'same-origin' });
        if (!r.ok) return;
        const d = (await r.json()) as { v?: string; b?: string };
        if (!alive) return;

        // new deployment: the page's own code is old
        if (build && d.b && d.b !== build) {
          if (!inTool && !typing()) { if (reloadOnce(d.b)) return; }
          setPill('update');
        }
        // new content: refresh data in place
        if (d.v && d.v !== '0' && d.v !== known.current) {
          const target = d.v;
          known.current = target;
          router.refresh();
          window.dispatchEvent(new Event(SITE_UPDATED_EVENT));
          if (owner()) { setPill((p) => (p === 'update' ? p : 'fresh')); window.setTimeout(() => setPill((p) => (p === 'fresh' ? '' : p)), 2600); }
          // if a cached page did not deliver the new content, reload once so it surely does (not while typing or inside a tool)
          window.setTimeout(() => {
            if (!alive || shown.current === target || inTool || typing()) return;
            reloadOnce(target);
          }, 4000);
        }
      } catch { /* offline: try again later */ } finally { busy.current = false; }
    };

    const onVisible = () => { if (document.visibilityState === 'visible') void check(true); };
    const onShow = (e: PageTransitionEvent) => { void check(!!e.persisted); };
    const onFocus = () => { void check(); };
    const onOnline = () => { void check(true); };
    const onStorage = (e: StorageEvent) => { if (e.key === PING_KEY) void check(true); };
    let bc: BroadcastChannel | null = null;
    safe(() => { bc = new BroadcastChannel(CHANNEL); bc.onmessage = () => { void check(true); }; }, undefined);

    // your own saves: tell the other tabs straight away (the admin's fetch calls are watched here, so no panel needs to remember to)
    const origFetch = window.fetch;
    if (/^\/admin(\/|$)/.test(path)) {
      window.fetch = async (input: RequestInfo | URL, init?: RequestInit) => {
        const res = await origFetch(input, init);
        try {
          const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url;
          const method = (init?.method || (typeof input === 'object' && 'method' in input ? input.method : 'GET')).toUpperCase();
          if (method !== 'GET' && res.ok && /\/api\/(admin|studio|builder)(\/|\?|$)/.test(url)) announceChange();
        } catch { /* never break a request */ }
        return res;
      };
    }

    void check(true);
    document.addEventListener('visibilitychange', onVisible);
    window.addEventListener('pageshow', onShow);
    window.addEventListener('focus', onFocus);
    window.addEventListener('online', onOnline);
    window.addEventListener('storage', onStorage);
    const tick = window.setInterval(() => { void check(); }, owner() ? 4000 : 15_000);
    return () => {
      alive = false;
      if (window.fetch !== origFetch) window.fetch = origFetch;
      bc?.close();
      document.removeEventListener('visibilitychange', onVisible);
      window.removeEventListener('pageshow', onShow);
      window.removeEventListener('focus', onFocus);
      window.removeEventListener('online', onOnline);
      window.removeEventListener('storage', onStorage);
      window.clearInterval(tick);
    };
  }, [router, build, inTool, path, reloadOnce]);

  if (!pill) return null;
  return (
    <div role="status" aria-live="polite" className="pointer-events-none fixed inset-x-0 bottom-4 z-[140] flex justify-center px-4" style={{ paddingBottom: 'calc(env(safe-area-inset-bottom) + var(--bar-h, 0px))' }}>
      <div className="ios-enter pointer-events-auto flex items-center gap-3 rounded-full border border-white/15 bg-zinc-900/70 py-2 pl-4 pr-2 font-mono text-xs text-zinc-100 shadow-lg backdrop-blur-xl">
        {pill === 'update' ? (
          <>
            <span>A new version of the site is ready.</span>
            <button type="button" onClick={() => location.reload()} className="min-h-8 cursor-pointer rounded-full bg-accent-strong px-3 font-semibold text-black">Update</button>
          </>
        ) : <span className="pr-2 text-emerald-300">Site updated</span>}
      </div>
    </div>
  );
}
