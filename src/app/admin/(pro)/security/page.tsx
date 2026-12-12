// src/app/admin/(pro)/security/page.tsx — everything about who can get in and what has happened: sign-in protection (Protection), and the activity log
// with errors and the lock-down buttons (Activity).
'use client';
import TabbedPage from '@/components/admin/TabbedPage';
import SecurityPanel from '@/components/admin/SecurityPanel';
import InsightsPanel from '@/components/admin/InsightsPanel';

const TABS = [
  { id: 'protection' as const, label: 'Sign-in and protection', render: () => <SecurityPanel /> },
  { id: 'activity' as const, label: 'Activity log', render: () => <InsightsPanel /> },
];
export default function SecurityPage() { return <TabbedPage tabs={TABS} />; }
