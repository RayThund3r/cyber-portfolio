// src/components/art/Spotlight.tsx — the opening of the gallery: one piece at a time on a dark stage, lit by its own colour.
'use client';

import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import { builderHref, commissionHref, colorOf, imgSrc, toneOf, type Art } from './types';

export default function Spotlight({ picks, total, categories, since, onOpen }: { picks: Art[]; total: number; categories: number; since: string; onOpen: (id: string) => void }) {
  const [i, setI] = useState(0);
  const [hold, setHold] = useState(false);
  const [copied, setCopied] = useState(0); // 0 = idle; otherwise how many times a colour has been copied this visit
  const [flash, setFlash] = useState(false);
  const calm = useRef(false);
  useEffect(() => { calm.current = window.matchMedia('(prefers-reduced-motion: reduce)').matches; }, []);
  useEffect(() => {
    if (picks.length < 2 || hold) return;
    const t = window.setInterval(() => { if (!calm.current && !document.hidden) setI((n) => (n + 1) % picks.length); }, 6500);
    return () => window.clearInterval(t);
  }, [picks.length, hold]);
  useEffect(() => { if (i >= picks.length) setI(0); }, [picks.length, i]);
  const cur = picks[i] ?? null;

  return (
    <section className="relative isolate overflow-hidden border-b border-white/5" aria-label="Featured work">
      {/* each piece tints the whole stage with its own colour; they cross-fade as the spotlight moves */}
      {picks.map((p, n) => (
        <div key={p.id} aria-hidden="true" className="absolute inset-0 -z-10 transition-opacity duration-1000 motion-reduce:transition-none"
          style={{ opacity: n === i ? 1 : 0, background: `radial-gradient(70% 80% at 78% 42%, ${colorOf(p)}55, transparent 70%), radial-gradient(50% 60% at 8% 100%, ${colorOf(p)}22, transparent 70%)` }} />
      ))}

      <div className="mx-auto grid max-w-7xl items-center gap-8 px-4 pb-10 pt-10 sm:px-8 sm:pt-14 lg:min-h-[78vh] lg:grid-cols-[minmax(0,1fr)_minmax(0,1.1fr)] lg:gap-12 lg:pb-14">
        <div className="max-w-xl">
          <h1 className="text-[clamp(2.2rem,4.4vw,4rem)] font-extrabold leading-[1] tracking-[-0.03em] text-white">
            Design that works on a signboard and on a phone.
          </h1>
          <p className="mt-5 max-w-md text-[15px] leading-relaxed text-zinc-300 sm:text-base">
            Logos, posters and brand work. Tap any piece to see it full size. Have a project of your own? Start it here.
          </p>
          <div className="mt-7 flex flex-wrap gap-3">
            <Link href={builderHref()} className="inline-flex min-h-12 items-center gap-2 rounded-full bg-accent-strong px-6 text-sm font-semibold text-black transition hover:brightness-110 active:scale-[0.98]">
              Start a project
            </Link>
            <a href="#work" className="inline-flex min-h-12 items-center gap-2 rounded-full border border-white/15 bg-white/5 px-6 text-sm font-medium text-zinc-100 backdrop-blur transition hover:border-white/30 hover:bg-white/10">
              Browse the work
              <Icon name="arrowUp" size={15} className="rotate-180" />
            </a>
          </div>
          <p className="mt-4 text-[13px] text-zinc-400">
            Need a logo or poster made for you?{' '}
            <Link href={commissionHref()} className="text-zinc-200 underline decoration-white/25 underline-offset-4 transition hover:text-accent hover:decoration-accent">Commission a design</Link>
          </p>
          {total > 0 && (
            <p className="mt-8 max-w-sm text-[13px] leading-relaxed text-zinc-400">
              {total} {total === 1 ? 'piece' : 'pieces'} across {categories} {categories === 1 ? 'kind' : 'kinds'} of work{since ? `, designing since ${since}` : ''}.
            </p>
          )}
        </div>

        <div className="relative" onMouseEnter={() => setHold(true)} onMouseLeave={() => setHold(false)} onFocus={() => setHold(true)} onBlur={() => setHold(false)}>
          {cur ? (
            <>
              <div className="relative mx-auto h-[52vh] max-h-[640px] min-h-[300px] w-full lg:h-[62vh]">
                {/* crop marks, as on a print proof: they frame the piece without touching it */}
                {(['left-0 top-0 border-l border-t', 'right-0 top-0 border-r border-t', 'bottom-0 left-0 border-b border-l', 'bottom-0 right-0 border-b border-r'] as const).map((c) => (
                  <span key={c} aria-hidden="true" className={`pointer-events-none absolute h-4 w-4 border-white/35 ${c}`} />
                ))}
                {picks.map((p, n) => (
                  <button key={p.id} type="button" onClick={() => onOpen(p.id)} aria-label={`Open ${p.title} full size`} tabIndex={n === i ? 0 : -1} aria-hidden={n !== i}
                    className="absolute inset-0 flex cursor-zoom-in items-center justify-center outline-none transition-opacity duration-700 focus-visible:ring-2 focus-visible:ring-accent motion-reduce:transition-none"
                    style={{ opacity: n === i ? 1 : 0, pointerEvents: n === i ? 'auto' : 'none' }}>
                    {/* the same picture, blurred and enlarged, makes the glow behind it */}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgSrc(p, true)} alt="" aria-hidden="true" className="absolute inset-[8%] h-[84%] w-[84%] object-contain opacity-70 blur-3xl saturate-150" />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={imgSrc(p)} alt={p.title} loading={n === 0 ? 'eager' : 'lazy'} decoding="async" draggable={false}
                      className="relative max-h-full max-w-full rounded-lg object-contain shadow-[0_30px_80px_-20px_rgba(0,0,0,0.8)] ring-1 ring-white/10" />
                  </button>
                ))}
              </div>
              <div className="mt-4 flex items-center justify-between gap-4">
                <div className="min-w-0">
                  <p className="truncate text-sm font-semibold text-white">{cur.title}</p>
                  <p className="truncate text-xs text-zinc-400">{cur.category}{cur.year ? `, ${cur.year}` : ''}</p>
                  {/* the colour bar of a proof: the piece's own colour, stepped down to its tone */}
                  <div className="mt-2 flex items-center gap-2" aria-label={`Main colour ${colorOf(cur)}`}>
                    <span aria-hidden="true" className="flex h-3 overflow-hidden rounded-[3px] ring-1 ring-white/15">
                      {[1, 0.7, 0.4].map((o) => <span key={o} className="block w-5" style={{ background: colorOf(cur), opacity: o }} />)}
                      <span className="block w-5" style={{ background: toneOf(cur) }} />
                    </span>
                    <button type="button" aria-label={`Copy colour ${colorOf(cur)}`} title="Copy this colour"
                      onClick={() => { navigator.clipboard?.writeText(colorOf(cur)).then(() => { setCopied((n) => n + 1); setFlash(true); window.setTimeout(() => setFlash(false), 1800); }).catch(() => undefined); }}
                      className="min-h-6 cursor-pointer font-mono text-[11px] uppercase tracking-wide text-zinc-400 transition hover:text-accent">
                      {flash ? (copied >= 5 ? 'Okay, that is a good colour' : 'Copied') : colorOf(cur)}
                    </button>
                  </div>
                </div>
                {picks.length > 1 && (
                  <div className="flex shrink-0 items-center gap-1" role="group" aria-label="Choose a featured piece">
                    {picks.map((p, n) => (
                      <button key={p.id} type="button" onClick={() => setI(n)} aria-label={`Show ${p.title}`} aria-current={n === i}
                        className="flex h-8 w-6 cursor-pointer items-center justify-center">
                        <span className={`block h-1.5 rounded-full transition-all duration-300 ${n === i ? 'w-6' : 'w-1.5 bg-white/30'}`} style={n === i ? { background: colorOf(p) } : undefined} />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            </>
          ) : (
            <div className="flex h-[40vh] min-h-[260px] items-center justify-center rounded-2xl border border-dashed border-white/10 text-center text-sm text-zinc-500">
              <div><Icon name="palette" size={28} className="mx-auto mb-3 text-zinc-600" />New work is on the way.</div>
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
