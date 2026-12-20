import type { Metadata } from 'next';
import { inText, publicPlaceName } from '@/server/place';

// the place in the description follows Admin, Settings, so it is never out of date
export async function generateMetadata(): Promise<Metadata> {
  const place = await publicPlaceName();
  return {
    title: 'Services — Repair, Design & Web',
    description: `Phone and PC repair, graphic and brand design, embroidery file preparation and web development${inText(place)}.`,
    alternates: { canonical: '/services' },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
