// src/components/art/studio/studioUi.tsx: the small controls the studio panels share (same look as the rest of the studio).
'use client';

export const btn = 'inline-flex min-h-10 cursor-pointer items-center justify-center gap-1.5 rounded-xl border border-white/10 bg-white/[0.04] px-3 text-xs text-zinc-200 transition hover:border-accent/50 hover:text-white disabled:cursor-not-allowed disabled:opacity-40';
export const on = '!border-accent !text-accent';

export function Slide({ label, value, lo, hi, step = 1, show, set }: { label: string; value: number; lo: number; hi: number; step?: number; show?: string; set: (n: number) => void }) {
  return <label className="block text-xs text-zinc-400"><span className="flex justify-between"><span>{label}</span><span className="text-zinc-500">{show ?? Math.round(value)}</span></span>
    <input type="range" min={lo} max={hi} step={step} value={value} onChange={(e) => set(Number(e.target.value))} className="mt-1 h-8 w-full cursor-pointer accent-cyan-400" /></label>;
}
export function Box({ title, hint, children }: { title: string; hint?: string; children: React.ReactNode }) {
  return <div className="space-y-2.5 rounded-xl border border-white/10 p-3"><div><div className="text-xs font-semibold text-zinc-300">{title}</div>{hint && <p className="mt-0.5 text-[11px] leading-relaxed text-zinc-500">{hint}</p>}</div>{children}</div>;
}
