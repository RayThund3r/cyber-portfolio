// src/app/admin/(pro)/overview/page.tsx — this page moved into Admin → Analytics (tab "today"). Kept so old bookmarks, links and the assistant's answers still land in the right place.
import { redirect } from 'next/navigation';
export default function Moved() { redirect('/admin/analytics?tab=today'); }
