// src/app/admin/(pro)/games/page.tsx — "Games" moved into Admin → Site (tab "games"). Kept so old bookmarks, links and the assistant's answers still land in the right place.
import { redirect } from 'next/navigation';
export default function Moved() { redirect('/admin/site?tab=games'); }
