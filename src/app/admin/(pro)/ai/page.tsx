// src/app/admin/(pro)/ai/page.tsx — everything about the cloud assistant in one place: who may use it (Access) and which free AI services answer (Providers).
'use client';
import TabbedPage from '@/components/admin/TabbedPage';
import AiAccessPanel from '@/components/admin/AiAccessPanel';
import AiProvidersPanel from '@/components/admin/AiProvidersPanel';

const TABS = [
  { id: 'access' as const, label: 'Access and passes', render: () => <AiAccessPanel /> },
  { id: 'providers' as const, label: 'Free AI services', render: () => <AiProvidersPanel /> },
];
export default function AiPage() { return <TabbedPage tabs={TABS} padded />; }
