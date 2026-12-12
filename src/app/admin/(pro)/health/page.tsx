// src/app/admin/(pro)/health/page.tsx — "is the site ready and healthy?" in one place: how close it is to fully live (Readiness), the setup checklist,
// storage, SEO audit and speed (Checks), the website-builder shops you host (Builder shops) and what browsers say a stricter security policy would block.
'use client';
import TabbedPage from '@/components/admin/TabbedPage';
import LaunchPanel from '@/components/admin/LaunchPanel';
import HealthChecksPanel from '@/components/admin/HealthChecksPanel';
import BuilderShopsPanel from '@/components/admin/BuilderShopsPanel';
import SecurityReportsPanel from '@/components/admin/SecurityReportsPanel';

const TABS = [
  { id: 'readiness' as const, label: 'Readiness', render: () => <LaunchPanel /> },
  { id: 'checks' as const, label: 'Checks and audit', render: () => <HealthChecksPanel /> },
  { id: 'shops' as const, label: 'Builder shops', render: () => <BuilderShopsPanel /> },
  { id: 'reports' as const, label: 'Security reports', render: () => <SecurityReportsPanel /> },
];
export default function HealthPage() { return <TabbedPage tabs={TABS} />; }
