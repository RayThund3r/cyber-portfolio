import type { Metadata } from 'next';
import LegalPage from '@/components/site/LegalPage';
import { getSiteSettings } from '@/server/store';
import { SITE } from '@/utils/chatEngine/siteConfig';
import { legalCtx } from '@/lib/legalCtx';
import { PRIVACY_UPDATED, longDate, privacySections, privacySummary } from '@/lib/legal';

export const metadata: Metadata = {
  title: 'Privacy notice',
  description: 'What information this site collects, why, who handles it and how to ask for it to be removed.',
  alternates: { canonical: '/privacy' },
};
export const dynamic = 'force-dynamic';

export default async function PrivacyPage() {
  const ctx = legalCtx(await getSiteSettings().catch(() => null), process.env.NEXT_PUBLIC_CONTACT_EMAIL || SITE.email);
  return (
    <LegalPage
      title="Privacy notice"
      updated={longDate(PRIVACY_UPDATED)}
      intro={ctx.place ? `Based in ${ctx.place}.` : 'What this site does with your information.'}
      summary={privacySummary()}
      sections={privacySections(ctx)}
      other={{ href: '/terms', label: 'Terms' }}
    />
  );
}
