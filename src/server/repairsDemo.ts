// src/server/repairsDemo.ts — sample before / after jobs shown on the site until the owner adds real ones in Admin → Build → Repairs.
// Drawn in code by src/lib/art/repairArt.ts (no files, no storage); they disappear as soon as the first real job is saved.
import type { RepairItem } from './repairs';
import { laptopArt, logoArt, phoneArt } from '@/lib/art/repairArt';

const D: { item: RepairItem; before: string; after: string }[] = [
  { item: { id: 'demo-phone', title: 'Cracked phone screen replaced', note: 'Same-day fix, original-quality screen', kind: 'repair', shown: true, w: 800, h: 600, v: 1 }, before: phoneArt(false), after: phoneArt(true) },
  { item: { id: 'demo-laptop', title: 'Overheating laptop serviced', note: 'Fan cleaned, fresh thermal paste, Windows reinstalled', kind: 'repair', shown: true, w: 800, h: 600, v: 1 }, before: laptopArt(false), after: laptopArt(true) },
  { item: { id: 'demo-logo', title: 'Logo redesign', note: 'From a rough draft to a mark that works on a sign', kind: 'design', shown: true, w: 800, h: 600, v: 1 }, before: logoArt(false), after: logoArt(true) },
];
export const demoRepairs = (): RepairItem[] => D.map((d) => d.item);
export const demoRepairSvg = (id: string, side: 'before' | 'after'): string | null => { const d = D.find((x) => x.item.id === id); return d ? d[side] : null; };
