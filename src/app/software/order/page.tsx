// src/app/software/order/page.tsx — find an order again and download.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { getSiteSettings } from '@/server/store';
import OrderLookup from '@/components/market/OrderLookup';

export const metadata: Metadata = { title: 'Your order', robots: { index: false, follow: false } };
export const dynamic = 'force-dynamic';

export default async function OrderPage({ searchParams }: { searchParams: Promise<{ id?: string; email?: string }> }) {
  if (!(await getSiteSettings()).features.marketplace) notFound();
  const sp = await searchParams;
  return (
    <div className="mx-auto w-full max-w-md px-4 py-12 sm:py-16">
      <Link href="/software" className="text-sm text-zinc-500 hover:text-accent">All software</Link>
      <h1 className="mt-4 text-2xl font-extrabold tracking-tight text-white">Your order</h1>
      <p className="mt-1.5 text-sm text-zinc-400">Enter your order number and the email you used. Your download and licence key are here any time until the link expires.</p>
      <div className="mt-6"><OrderLookup initialId={String(sp.id || '').slice(0, 20)} initialEmail={String(sp.email || '').slice(0, 254)} /></div>
    </div>
  );
}
