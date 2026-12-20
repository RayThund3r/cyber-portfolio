import type { Metadata } from 'next';
import { publicPlaceName } from '@/server/place';

// the place in the description follows Admin, Settings, so it is never out of date
export async function generateMetadata(): Promise<Metadata> {
  const place = await publicPlaceName();
  return {
    title: 'Remote Support — Fix Your Computer From Home',
    description: `Slow computer, viruses, setup help or software problems fixed remotely, with clear prices and no travel.${place ? ` Based in ${place}.` : ''}`,
    alternates: { canonical: '/remote' },
  };
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
