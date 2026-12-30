// src/components/site/SearchView.tsx: the look of /search (server-safe, no hooks): the box, popular searches, results or the "nothing found" card.
import Link from 'next/link';
import Icon from '@/components/ui/Icon';
import { KIND_LABEL, SUGGESTIONS, type SearchResult } from '@/lib/siteSearch';

export default function SearchView({ q, res }: { q: string; res: SearchResult | null }) {
  return (
    <div className="mx-auto w-full max-w-2xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-zinc-100">Search</h1>
      <form action="/search" method="get" role="search" className="mt-5 flex gap-2">
        <label htmlFor="q" className="sr-only">Search the site</label>
        <input id="q" name="q" type="search" defaultValue={q} maxLength={80} autoComplete="off" enterKeyHint="search" placeholder="Try: screen repair, logo, warranty" className="min-h-12 min-w-0 flex-1 rounded-xl border border-zinc-700 bg-zinc-900 px-4 text-base text-zinc-100 outline-none placeholder:text-zinc-600 focus:border-accent" />
        <button type="submit" className="inline-flex min-h-12 items-center gap-2 rounded-xl bg-accent-strong px-5 font-semibold text-black"><Icon name="search" size={16} />Search</button>
      </form>
      {!res && (
        <div className="mt-8">
          <p className="text-sm text-zinc-400">Popular searches</p>
          <div className="mt-3 flex flex-wrap gap-2">{SUGGESTIONS.map((s) => <Link key={s} href={`/search?q=${encodeURIComponent(s)}`} className="inline-flex min-h-10 items-center rounded-full border border-zinc-800 bg-zinc-900/60 px-4 text-sm text-zinc-300 hover:border-accent/40 hover:text-accent">{s}</Link>)}</div>
        </div>
      )}
      {res && res.hits.length === 0 && (
        <div className="mt-8 rounded-2xl border border-zinc-800 bg-zinc-900/50 p-5">
          <p className="font-semibold text-zinc-100">Nothing found for &ldquo;{res.query}&rdquo;</p>
          <p className="mt-1 text-sm text-zinc-400">Check the spelling, or try fewer or simpler words. You can also ask the assistant (the chat button) or <Link href="/contact" className="text-accent hover:underline">send a message</Link>.</p>
        </div>
      )}
      {res && res.hits.length > 0 && (
        <div className="mt-6" aria-live="polite">
          <p className="text-sm text-zinc-400">{res.hits.length} {res.hits.length === 1 ? 'result' : 'results'} for &ldquo;{res.query}&rdquo;{res.partial ? '. Nothing matched every word, so these match some of them.' : ''}</p>
          <ul className="mt-3 space-y-2">
            {res.hits.map((h) => (
              <li key={h.kind + h.href + h.title}>
                <Link href={h.href} className="block rounded-xl border border-zinc-800 bg-zinc-900/50 p-4 transition hover:border-accent/40">
                  <span className="flex flex-wrap items-center gap-2"><span className="rounded-full border border-zinc-700 px-2 py-0.5 text-[11px] text-zinc-400">{KIND_LABEL[h.kind]}</span><span className="font-semibold text-zinc-100">{h.title}</span>{h.hint && <span className="text-xs text-accent">{h.hint}</span>}</span>
                  {h.kind !== 'page' && h.text && <span className="mt-1 line-clamp-2 block text-sm text-zinc-400">{h.text.slice(0, 220)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}
