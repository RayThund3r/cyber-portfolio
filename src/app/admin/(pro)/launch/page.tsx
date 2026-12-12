// src/app/admin/(pro)/launch/page.tsx — Launch Pad moved into Admin → Health (tab "Readiness"). Kept so old bookmarks, links and the assistant's answers still land in the right place.
import { redirect } from 'next/navigation';
export default function Moved() { redirect('/admin/health?tab=readiness'); }
