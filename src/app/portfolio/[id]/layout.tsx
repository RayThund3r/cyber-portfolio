import type { Metadata } from 'next';
import { getProjects } from '@/server/store';

// Each project gets its own title, description and address, so search engines do not treat every project as a copy of /portfolio.
export async function generateMetadata({ params }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const { id } = await params;
  const safe = /^[A-Za-z0-9-]{1,40}$/.test(id) ? id : '';
  try {
    const p = safe ? (await getProjects()).find((x) => x.id === safe) : undefined;
    if (!p) return { title: 'Project', robots: { index: false } };
    return {
      title: p.title,
      description: p.description.slice(0, 160),
      alternates: { canonical: `/portfolio/${p.id}` },
      openGraph: { title: p.title, description: p.description.slice(0, 160), type: 'article' },
    };
  } catch { return { title: 'Project' }; }
}

export default function Layout({ children }: { children: React.ReactNode }) {
  return children;
}
