// src/components/site/LegalPage.tsx: shared layout for /privacy and /terms (server component): title, dated line, short summary, contents list, sections.
import Link from 'next/link';
import type { LegalSection } from '@/lib/legal';

export default function LegalPage({ title, updated, intro, summary, sections, other }: {
  title: string; updated: string; intro: string; summary?: string[]; sections: LegalSection[]; other: { href: string; label: string };
}) {
  return (
    <div data-print="doc" className="flex-1 bg-zinc-950 font-sans text-zinc-100">
      <div className="mx-auto max-w-2xl space-y-6 px-5 py-12 text-sm leading-relaxed text-zinc-300">
        <Link href="/" className="hit font-mono text-xs text-cyan-400 hover:opacity-80">&larr; Home</Link>
        <header>
          <h1 className="text-3xl font-extrabold text-zinc-100">{title}</h1>
          <p className="mt-2 text-zinc-400">{intro}</p>
          <p className="mt-1 font-mono text-xs text-zinc-500">Last updated {updated}</p>
        </header>
        {summary && summary.length > 0 && (
          <section aria-label="In short" className="rounded-xl border border-zinc-800 bg-zinc-900/50 p-4">
            <h2 className="text-sm font-bold text-zinc-100">In short</h2>
            <ul className="mt-2 list-disc space-y-1 pl-5">{summary.map((s) => <li key={s}>{s}</li>)}</ul>
          </section>
        )}
        <nav aria-label="Contents" className="rounded-xl border border-zinc-900 p-4">
          <h2 className="text-sm font-bold text-zinc-100">Contents</h2>
          <ol className="mt-1 grid list-decimal gap-x-6 pl-5 sm:grid-cols-2">
            {sections.map((s) => <li key={s.id}><a href={`#${s.id}`} className="inline-flex min-h-10 items-center text-cyan-400 hover:underline">{s.title}</a></li>)}
          </ol>
        </nav>
        {sections.map((s) => (
          <section key={s.id} id={s.id} className="scroll-mt-20">
            <h2 className="mb-1 text-lg font-bold text-zinc-100">{s.title}</h2>
            {s.paras.map((p, i) => <p key={i} className={i ? 'mt-2' : ''} style={{ whiteSpace: 'pre-line' }}>{p}</p>)}
          </section>
        ))}
        <p className="border-t border-zinc-900 pt-4 text-xs text-zinc-500">
          See also: <Link href={other.href} className="text-cyan-400 hover:underline">{other.label}</Link>. These notices describe what this site does in plain words and are not legal advice.
        </p>
      </div>
    </div>
  );
}
