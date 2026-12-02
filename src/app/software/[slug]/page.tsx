// src/app/software/[slug]/page.tsx — one product: what it does, what is new, and the buy / download / waitlist box.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSiteSettings } from '@/server/store';
import { productBySlug } from '@/server/market';
import { buyable, fmtUGX } from '@/lib/market';
import { renderGuide } from '@/lib/miniMarkdown';
import BuyBox from '@/components/market/BuyBox';
import Waitlist from '@/components/market/Waitlist';
import Icon from '@/components/ui/Icon';

export const dynamic = 'force-dynamic';
type Props = { params: Promise<{ slug: string }> };
const load = async (slug: string) => ((await getSiteSettings()).features.marketplace ? productBySlug(slug) : null);

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const p = await load((await params).slug);
  if (!p) return { title: 'Not found', robots: { index: false } };
  return { title: p.name, description: p.tagline || p.description.slice(0, 160), alternates: { canonical: `/software/${p.slug}` } };
}

export default async function ProductPage({ params }: Props) {
  const p = await load((await params).slug);
  if (!p) notFound();
  const ld = { '@context': 'https://schema.org', '@type': 'SoftwareApplication', name: p.name, description: p.tagline || undefined, applicationCategory: 'UtilitiesApplication', operatingSystem: p.platforms.join(', ') || undefined, softwareVersion: p.version || undefined, offers: p.status === 'live' ? { '@type': 'Offer', price: p.priceUGX, priceCurrency: 'UGX' } : undefined };
  const facts = [['Version', p.version && `v${p.version}`], ['Platforms', p.platforms.join(', ')], ['Size', p.size], ['Needs', p.requirements], ['Category', p.category]].filter((x) => x[1]);
  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-12 sm:px-6 sm:py-16">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, '\\u003c') }} />
      <Link href="/software" className="text-sm text-zinc-500 hover:text-accent">All software</Link>
      <div className="mt-5 grid gap-8 lg:grid-cols-[1fr_21rem]">
        <div>
          <h1 className="text-3xl font-extrabold leading-tight tracking-tight text-white sm:text-4xl">{p.name}</h1>
          {p.tagline && <p className="mt-2 text-base leading-relaxed text-zinc-300">{p.tagline}</p>}
          {p.features.length > 0 && <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">{p.features.map((f) => <li key={f} className="flex items-start gap-2.5 text-sm text-zinc-300"><Icon name="check" size={15} className="mt-0.5 shrink-0 text-accent" />{f}</li>)}</ul>}
          {p.description && <div className="mt-8 max-w-none">{renderGuide(p.description)}</div>}
          {p.demoUrl && <p className="mt-6"><a href={p.demoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex min-h-11 items-center gap-2 rounded-xl border border-white/15 px-4 text-sm text-zinc-200 hover:border-accent hover:text-accent"><Icon name="external" size={15} /> Try the demo</a></p>}
          {p.releases.length > 0 && (
            <section className="mt-10" aria-labelledby="rel"><h2 id="rel" className="text-lg font-bold text-white">What is new</h2>
              <ol className="mt-3 space-y-3">{p.releases.slice(0, 6).map((r) => <li key={r.v + r.date} className="rounded-xl border border-white/10 p-4"><div className="text-sm font-semibold text-zinc-100">v{r.v}{r.date ? <span className="ml-2 font-normal text-zinc-500">{r.date}</span> : null}</div>{r.notes && <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-zinc-400">{r.notes}</p>}</li>)}</ol></section>)}
        </div>
        <aside className="space-y-4 lg:sticky lg:top-24 lg:self-start">
          {p.status === 'live' && buyable(p) ? <BuyBox productId={p.id} price={p.priceUGX} name={p.name} />
            : <div className="space-y-3 rounded-2xl border border-amber-400/30 bg-amber-400/[0.05] p-5"><div className="text-sm font-semibold text-amber-100">Coming soon</div><p className="text-xs leading-relaxed text-zinc-400">Get one email the day {p.name} is ready. Nothing else.</p><Waitlist productId={p.id} /></div>}
          {facts.length > 0 && <dl className="rounded-2xl border border-white/10 p-4 text-sm">{facts.map(([k, v]) => <div key={k as string} className="flex justify-between gap-4 border-b border-white/5 py-2 last:border-0"><dt className="text-zinc-500">{k}</dt><dd className="text-right text-zinc-200">{v}</dd></div>)}</dl>}
          <p className="text-xs leading-relaxed text-zinc-500">{p.status === 'live' ? `${fmtUGX(p.priceUGX)}. ` : ''}Questions before you buy? <Link href="/contact" className="text-accent hover:underline">Ask us</Link>.</p>
        </aside>
      </div>
    </div>
  );
}
