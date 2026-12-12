// src/app/admin/(pro)/analytics/page.tsx — everything about visitors in one place: traffic (Traffic), today's big picture with the live radar (Today and live),
// and the extra tools — link builder, report generator, shortcuts (Tools).
'use client';
import TabbedPage from '@/components/admin/TabbedPage';
import AnalyticsPanel from '@/components/admin/AnalyticsPanel';
import PulsePanel from '@/components/admin/PulsePanel';
import LabPanel from '@/components/admin/LabPanel';

const TABS = [
  { id: 'traffic' as const, label: 'Traffic', render: () => <AnalyticsPanel /> },
  { id: 'today' as const, label: 'Today and live', render: () => <PulsePanel /> },
  { id: 'tools' as const, label: 'Tools', render: () => <LabPanel /> },
];
export default function AnalyticsPage() { return <TabbedPage tabs={TABS} />; }
