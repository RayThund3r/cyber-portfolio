// src/app/files/page.tsx — "My files": designs and website projects saved on this device, with rename, copy and delete.
import type { Metadata } from 'next';
import FilesHub from '@/components/files/FilesHub';

export const metadata: Metadata = { title: 'My files', description: 'Everything you made with the design studio and website builder, kept on your device. Open, rename, copy or delete.', robots: { index: false, follow: true } };
export default function FilesPage() { return <FilesHub />; }
