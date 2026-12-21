// src/app/software/page.tsx — the software marketplace. Hidden completely (404) until the owner switches it on in Settings.
import type { Metadata } from 'next';
import Link from 'next/link';
import { getSiteSettings } from '@/server/store';
import { publicProducts } from '@/server/market';
import { fmtUGX } from '@/lib/market';
import Waitlist from '@/components/market/Waitlist';
import Icon from '@/components/ui/Icon';
import { inText, publicPlaceName } from '@/server/place';

export async function generateMetadata(): Promise<Metadata> {
  const place = await publicPlaceName();
  return {
    title: 'Software',
    description: `Programs and tools built here${inText(place)}. Browse, join the waiting list for new releases, or download.`,
    alternates: { canonical: '/software' },
  };
}
export const dynamic = 'force-dynamic';

export default async function SoftwarePage({ searchParams }: { searchParams: Promise<{ c?: string }> }) {
  if (!(await getSiteSettings()).features.marketplace) { const place = await publicPlaceName(); return (
    <div className="mx-auto w-full max-w-2xl px-4 py-20 text-center sm:py-28">
      <span className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-accent/12 text-accent"><Icon name="cube" size={26} /></span>
      <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Software is on the way</h1>
      <p className="mx-auto mt-3 max-w-md text-sm leading-relaxed text-zinc-400">Programs and tools made here{inText(place)} will be available to download soon. In the meantime, you can see what else we do.</p>
      <div className="mt-6 flex flex-wrap justify-center gap-3"><Link href="/portfolio" className="inline-flex min-h-11 items-center rounded-xl border border-white/10 px-5 text-sm text-zinc-200 hover:border-accent/50">See our work</Link><Link href="/contact" className="inline-flex min-h-11 items-center rounded-xl bg-accent-strong px-5 text-sm font-semibold text-black hover:brightness-110">Ask about custom software</Link></div>
    </div>
  ); }
  const all = await publicProducts(); const sp = await searchParams;
  const cats = [...new Set(all.map((p) => p.category))]; const cat = cats.includes(String(sp.c)) ? String(sp.c) : '';
  const list = cat ? all.filter((p) => p.category === cat) : all;
  const chip = (a: boolean) => `inline-flex min-h-10 items-center rounded-full border px-4 text-sm transition ${a ? 'border-accent bg-accent/15 text-accent' : 'border-zinc-800 text-zinc-400 hover:border-accent/50 hover:text-zinc-200'}`;
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <h1 className="text-3xl font-extrabold tracking-tight text-white sm:text-4xl">Software</h1>
      <p className="mt-2 max-w-xl text-sm leading-relaxed text-zinc-400">Programs and tools made here. Pay by mobile money, get a private download link and licence key straight away.</p>
      {cats.length > 1 && <nav aria-label="Categories" className="-mx-4 mt-6 flex gap-2 overflow-x-auto px-4 pb-1 sm:mx-0 sm:flex-wrap sm:overflow-visible sm:px-0"><Link href="/software" className={chip(!cat)}>All</Link>{cats.map((c) => <Link key={c} href={`/software?c=${c}`} className={chip(cat === c)}>{c}</Link>)}</nav>}
      {list.length ? (
        <ul className="mt-6 grid gap-4 sm:grid-cols-2">
          {list.map((p) => (
            <li key={p.id}>
              <Link href={`/software/${p.slug}`} className="group flex h-full flex-col rounded-2xl border border-white/10 bg-zinc-900/40 p-5 transition hover:border-accent/50">
                <div className="flex items-start justify-between gap-3">
                  <span className="flex h-11 w-11 items-center justify-center rounded-xl bg-accent/12 text-accent"><Icon name="cube" size={20} /></span>
                  {p.status === 'soon' ? <span className="rounded-full border border-amber-400/40 px-2.5 py-1 text-xs text-amber-200">Coming soon</span> : <span className="rounded-full border border-accent/40 px-2.5 py-1 text-xs text-accent">{fmtUGX(p.priceUGX)}</span>}
                </div>
                <h2 className="mt-4 text-lg font-bold text-white group-hover:text-accent">{p.name}</h2>
                <p className="mt-1 flex-1 text-sm leading-relaxed text-zinc-400">{p.tagline}</p>
                <p className="mt-4 text-xs text-zinc-500">{[p.category, p.version && `v${p.version}`, p.platforms.join(', ')].filter(Boolean).join(' · ')}</p>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <div className="mt-8 rounded-2xl border border-dashed border-white/15 p-6 sm:p-8">
          <h2 className="text-lg font-bold text-white">The first programs are on the way</h2>
          <p className="mt-1.5 max-w-md text-sm leading-relaxed text-zinc-400">Leave your email and you will get one message the day the first release is ready. Nothing else.</p>
          <div className="mt-4 max-w-md"><Waitlist productId="any" /></div>
        </div>
      )}
      <p className="mt-10 text-sm text-zinc-500">Already bought something? <Link href="/software/order" className="text-accent hover:underline">Find your order and download</Link>.</p>
    </div>
  );
}
