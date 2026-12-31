// src/components/art/StudioBand.tsx — the entry to the free beginner design studio, shown between the gallery and the commission call to action.
import Link from 'next/link';
import Icon from '@/components/ui/Icon';

const STEPS = [
  { t: 'Pick a size', d: 'Social post, story, poster, flyer, banner or logo badge.' },
  { t: 'Start from a look', d: 'Eight ready-made layouts. Your words carry over when you switch.' },
  { t: 'Let the coach guide you', d: 'Plain-language checks on contrast, size, fonts and spacing, with one-tap fixes.' },
];

export default function StudioBand() {
  return (
    <section className="mx-auto max-w-7xl px-4 pt-20 sm:px-8" aria-labelledby="studio-cta">
      <div className="grid gap-8 rounded-3xl border border-accent/30 bg-accent/[0.04] p-6 sm:p-10 lg:grid-cols-[1.1fr_1fr] lg:items-center">
        <div>
          <span className="inline-flex items-center gap-2 rounded-full border border-accent/40 px-3 py-1 text-xs text-accent"><Icon name="palette" size={14} /> Free, runs in your browser</span>
          <h2 id="studio-cta" className="mt-4 text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">Design it yourself, with a coach beside you</h2>
          <p className="mt-3 max-w-lg text-sm leading-relaxed text-zinc-300 sm:text-base">Never designed anything? Start here. Make a poster or social post in minutes and learn why it works as you go.</p>
          <Link href="/art/studio" className="mt-6 inline-flex min-h-12 items-center gap-2 rounded-full bg-accent-strong px-6 text-sm font-semibold text-black transition hover:brightness-110">Open the design studio</Link>
          <Link href="/files" className="mt-6 ml-3 inline-flex min-h-12 items-center gap-2 rounded-full border border-white/15 px-6 text-sm text-zinc-200 transition hover:border-accent/50">My files</Link>
        </div>
        <ol className="grid gap-3">
          {STEPS.map((s, i) => (
            <li key={s.t} className="flex gap-4 rounded-2xl border border-white/10 bg-zinc-900/60 p-4">
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-accent/15 text-sm font-bold text-accent">{i + 1}</span>
              <span><span className="block text-sm font-semibold text-white">{s.t}</span><span className="mt-0.5 block text-[13px] leading-snug text-zinc-400">{s.d}</span></span>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
