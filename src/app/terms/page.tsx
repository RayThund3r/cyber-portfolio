import type { Metadata } from 'next';
import LegalPage from '@/components/site/LegalPage';
import { getSiteContent, getSiteSettings } from '@/server/store';
import { SITE } from '@/utils/chatEngine/siteConfig';
import { legalCtx } from '@/lib/legalCtx';
import { TERMS_UPDATED, longDate, shownDate, termsSections } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Terms and policies',
  description: 'How quotes, payment, repairs, warranty, refunds, websites and software work with this business.',
  alternates: { canonical: '/terms' },
};
export const dynamic = 'force-dynamic';

export default async function TermsPage() {
  const [settings, content] = await Promise.all([getSiteSettings().catch(() => null), getSiteContent().catch(() => null)]);
  const ctx = legalCtx(settings, process.env.NEXT_PUBLIC_CONTACT_EMAIL || SITE.email);
  const pol = content?.policies ?? { warranty: '', refunds: '', other: '', updated: '' };
  return (
    <LegalPage
      title="Terms and policies"
      updated={longDate(shownDate(TERMS_UPDATED, pol.updated))}
      intro={ctx.name ? `How ${ctx.name} works with customers.` : 'How work with this business is agreed, paid for and backed up.'}
      sections={termsSections(ctx, pol)}
      other={{ href: '/privacy', label: 'Privacy notice' }}
    />
  );
}
