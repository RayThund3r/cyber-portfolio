// src/app/art/studio/page.tsx — the beginner design studio (runs entirely in the browser).
import type { Metadata } from 'next';
import Studio from '@/components/art/studio/Studio';

export const metadata: Metadata = {
  title: 'Design studio',
  description: 'Make a poster, flyer, social post or logo badge in minutes. A free beginner design studio with a built-in coach that teaches you good design as you go.',
  alternates: { canonical: '/art/studio' },
};
export default function StudioPage() { return <Studio />; }
