// src/lib/admin/newYear.ts: the owner's "new year checkup" on the admin Overview. Pure; the card (components/admin/NewYearCard.tsx) only draws it.
// Shown from 15 December to 31 January, remembered per year on this device, and every item says where to do it.
export interface CheckItem { id: string; title: string; detail: string; href: string; icon: 'save' | 'money' | 'shield' | 'flag' | 'lightbulb' | 'lock' | 'star' | 'globe' }

export const NY_ITEMS: CheckItem[] = [
  { id: 'backup', title: 'Download a full backup', detail: 'Do it before the year turns, and keep last year\'s copy somewhere safe (Backup & data).', href: '/admin?tab=data', icon: 'save' },
  { id: 'fees', title: 'Check the mobile-money fees', detail: 'MTN and Airtel change their cash-out fees now and then. Compare with their current price lists and update the figures and the "last checked" date.', href: '/admin?tab=settings', icon: 'money' },
  { id: 'policies', title: 'Read Privacy and Terms again', detail: 'Change any wording that is no longer true. Saving stamps today\'s date on the page.', href: '/admin?tab=content', icon: 'shield' },
  { id: 'events', title: 'Look at the festive calendar', detail: 'Approve the extra days you want, switch off the ones you do not, and add any special date for the year ahead.', href: '/admin/site?tab=events', icon: 'flag' },
  { id: 'prices', title: 'Update prices, packages and holiday hours', detail: 'Check your price list, the "Figures last checked" dates and your opening hours for the first public holidays.', href: '/admin?tab=content', icon: 'lightbulb' },
  { id: 'work', title: 'Add last year\'s best work', detail: 'New projects, art pieces and before-and-after repair photos keep the site looking alive.', href: '/admin?tab=portfolio', icon: 'star' },
  { id: 'security', title: 'Tidy your security', detail: 'Sign out other devices, check the sign-in history, and confirm two-factor is on.', href: '/admin/security', icon: 'lock' },
  { id: 'health', title: 'Run the launch and SEO checks', detail: 'A quick pass over readiness, the SEO audit and your domain and hosting renewal dates.', href: '/admin/health?tab=readiness', icon: 'globe' },
];

/** The year being prepared for (next year in December, this year in January) and whether the card should show. */
export function newYearWindow(now: Date): { show: boolean; year: number } {
  const m = now.getMonth(), d = now.getDate();
  const show = (m === 11 && d >= 15) || m === 0;
  return { show, year: m === 11 ? now.getFullYear() + 1 : now.getFullYear() };
}

/** Which items are ticked, from a stored JSON string. Unknown ids and junk are ignored. */
export function parseDone(raw: string | null | undefined): string[] {
  try { const a = JSON.parse(raw || '[]'); return Array.isArray(a) ? NY_ITEMS.map((i) => i.id).filter((id) => a.includes(id)) : []; } catch { return []; }
}
export const storeKey = (year: number) => `sys_ny_${year}`;
