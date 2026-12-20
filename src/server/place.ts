// src/server/place.ts: the place name the public may see, for search-engine text. Follows Admin, Settings (the pin the owner chose, or the
// area part of the address), and falls back to the built-in place only when the owner has set nothing. '' means "no place name to publish".
import { getSiteSettings } from './store';
import { publicSettings } from '@/lib/siteSettings';
import { SITE } from '@/utils/chatEngine/siteConfig';

export async function publicPlaceName(): Promise<string> {
  try {
    const a = publicSettings(await getSiteSettings()).business.address;
    if (a) return /pinned on the map/i.test(a) ? '' : a;
  } catch { /* storage unavailable: use the built-in place */ }
  return SITE.location;
}
/** " in <place>" for a description sentence, or "". */
export const inText = (place: string) => (place ? ` in ${place}` : '');
