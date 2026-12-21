// src/app/not-found.tsx
'use client';

import Link from 'next/link';
import { ROUTES as ALL_ROUTES } from '@/lib/siteMap';
import { useSiteSettings } from '@/context/SiteSettingsContext';
import { openChat } from '@/lib/chatBus';

export default function NotFound() {
  const { features } = useSiteSettings();
  const ROUTES = ALL_ROUTES.filter((r) => r.path !== '/software' || features.marketplace);
  return (
    <div className="mx-auto flex w-full max-w-2xl flex-1 flex-col items-center justify-center px-4 py-20 text-center font-mono">
      <span className="rise"><span className="cy-glitch cy-breath text-[10px] uppercase tracking-widest text-accent sm:text-xs" data-text="ERR_404 // MODULE_NOT_FOUND">ERR_404 // MODULE_NOT_FOUND</span></span>
      <h1 className="rise mt-3 text-3xl font-extrabold text-zinc-100 sm:text-5xl" style={{ '--d': '80ms' } as React.CSSProperties}>
        That page isn&apos;t in the system.
      </h1>
      <p className="rise mt-4 text-sm text-zinc-400" style={{ '--d': '160ms' } as React.CSSProperties}>
        The link may be old or mistyped. Pick a destination, or ask the assistant to take you there.
      </p>
      <form action="/search" method="get" role="search" className="rise mt-6 flex w-full max-w-sm gap-2" style={{ '--d': '200ms' } as React.CSSProperties}>
        <label htmlFor="nf-q" className="sr-only">Search the site</label>
        <input id="nf-q" name="q" type="search" maxLength={80} autoComplete="off" enterKeyHint="search" placeholder="Search the site" className="min-h-11 min-w-0 flex-1 rounded border border-zinc-700 bg-zinc-900 px-3 text-sm text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-accent" />
        <button type="submit" className="touch-target inline-flex items-center rounded border border-accent/40 bg-accent/10 px-4 text-xs font-semibold text-accent">SEARCH</button>
      </form>
      <div className="rise mt-8 flex flex-wrap justify-center gap-3 text-xs" style={{ '--d': '240ms' } as React.CSSProperties}>
        {ROUTES.map((r) => (
          <Link
            key={r.path}
            href={r.path}
            className="touch-target inline-flex items-center rounded border border-zinc-800 bg-zinc-900/60 px-4 text-zinc-300 transition-colors hover:border-accent/40 hover:text-accent"
          >
            {r.label}
          </Link>
        ))}
        <button
          type="button"
          onClick={() => openChat({ prefill: 'Take me to ' })}
          className="touch-target inline-flex items-center rounded border border-accent/40 bg-accent/10 px-4 font-semibold text-accent"
        >
          ASK_AI
        </button>
      </div>
    </div>
  );
}
