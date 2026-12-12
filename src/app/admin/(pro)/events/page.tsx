// src/app/admin/(pro)/events/page.tsx — "World events" moved into Admin → Site (tab "events"). Kept so old bookmarks, links and the assistant's answers still land in the right place.
import { redirect } from 'next/navigation';
export default function Moved() { redirect('/admin/site?tab=events'); }
