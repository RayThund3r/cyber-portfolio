// src/app/guides/page.tsx — how-to articles: built-in ones plus whatever the owner writes in Admin → Content → Guides. Server-rendered so Google can read them.
import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteContent } from '@/server/store';
import { allGuides } from '@/lib/builtinGuides';

export const metadata: Metadata = {
  title: 'Guides',
  description: 'Simple, practical guides on phone and computer repair, websites, design and staying safe online, written for people in Uganda.',
  alternates: { canonical: '/guides', types: { 'application/rss+xml': '/guides/feed.xml' } },
};
export const dynamic = 'force-dynamic';

const CATS = ['Phones', 'Computers', 'Websites', 'Design', 'Safety'];

export default async function GuidesPage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  const sp = await searchParams;
  const guides = allGuides((await getSiteContent().catch(() => null))?.guides);
  const cats = CATS.filter((c) => guides.some((g) => g.category === c));
  const cat = cats.includes(String(sp.c)) ? String(sp.c) : '';
  const list = cat ? guides.filter((g) => g.category === cat) : guides;
  const chip = (active: boolean) => `inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition ${active ? 'border-accent bg-accent/15 text-accent' : 'border-zinc-800 text-zinc-400 hover:border-accent/50 hover:text-zinc-200'}`;
  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100 sm:text-4xl">Guides</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">Straight answers to common phone, computer, website and design questions. Each one takes a few minutes to read.</p>
      <nav aria-label="Guide topics" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0">
        <Link href="/guides" className={chip(!cat)} aria-current={!cat ? 'page' : undefined}>All ({guides.length})</Link>
        {cats.map((c) => <Link key={c} href={`/guides?c=${c}`} className={chip(cat === c)} aria-current={cat === c ? 'page' : undefined}>{c}</Link>)}
      </nav>
      <ul className="mt-6 grid gap-3 sm:grid-cols-2">
        {list.map((g) => (
          <li key={g.id}>
            <Link href={`/guides/${g.id}`} className="group flex h-full flex-col rounded-xl border border-zinc-800/80 bg-zinc-900/40 p-5 transition hover:border-accent/50">
              <span className="text-xs text-accent">{g.category} · {g.minutes} min read</span>
              <h2 className="mt-2 text-lg font-bold leading-snug text-zinc-100 group-hover:text-accent">{g.title}</h2>
              {g.summary && <p className="mt-1.5 flex-1 text-sm leading-relaxed text-zinc-400">{g.summary}</p>}
              <span className="mt-4 text-xs font-semibold text-accent">Read guide</span>
            </Link>
          </li>
        ))}
      </ul>
      <p className="mt-10 rounded-xl border border-zinc-800 p-5 text-center text-sm text-zinc-400">Cannot find your problem? <Link href="/contact" className="text-accent underline-offset-2 hover:underline">Tell us what is happening</Link> and we will point you the right way.</p>
    </div>
  );
}
