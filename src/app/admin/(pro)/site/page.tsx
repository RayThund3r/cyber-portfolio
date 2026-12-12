// src/app/admin/(pro)/site/page.tsx — everything that changes what visitors see without touching code: the announcement bar and availability (Banner),
// holiday and surprise events (Events), and the web games you embed on the Games page (Games).
'use client';
import TabbedPage from '@/components/admin/TabbedPage';
import SiteBannerPanel from '@/components/admin/SiteBannerPanel';
import EventsPanel from '@/components/admin/EventsPanel';
import GamesPanel from '@/components/admin/GamesPanel';
import { PageHead } from '@/components/admin/ui';

const TABS = [
  { id: 'banner' as const, label: 'Banner and availability', render: () => <SiteBannerPanel /> },
  { id: 'events' as const, label: 'World events', render: () => (
    <div className="space-y-5">
      <PageHead title="World events" icon="bell" sub="The ribbon, effects and assistant greetings that mark holidays and national days, plus your own surprise events." />
      <EventsPanel />
    </div>
  ) },
  { id: 'games' as const, label: 'Your games', render: () => (
    <div className="space-y-5">
      <PageHead title="Games" icon="gamepad" sub="Add links to web games you made. They show on the public Games page and play right there." />
      <GamesPanel />
    </div>
  ) },
];
export default function SitePage() { return <TabbedPage tabs={TABS} />; }
