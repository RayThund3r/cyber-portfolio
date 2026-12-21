// src/lib/ogCard.ts: text for a guide's link-preview card (WhatsApp, X, Slack). Pure: clamps to whole words, strips markup, never returns empty text.
const clean = (s: string) => String(s ?? '').replace(/[\u0000-\u001f<>]/g, ' ').replace(/[*_`#>\[\]]/g, '').replace(/\s+/g, ' ').trim();
export function clampWords(s: string, max: number): string {
  const t = clean(s); if (t.length <= max) return t;
  const cut = t.slice(0, max - 1); const sp = cut.lastIndexOf(' ');
  return (sp > max * 0.5 ? cut.slice(0, sp) : cut).replace(/[\s,.;:!?-]+$/, '') + '…';
}
export interface GuideCard { title: string; summary: string; titleSize: number; kicker: string }
/** Smaller type for longer titles so nothing runs off the 1200x630 card. */
export function guideCard(g: { title: string; summary: string; body?: string; date?: string } | null | undefined, brand: string): GuideCard {
  const title = clampWords(g?.title || 'Guide', 90) || 'Guide';
  const summary = clampWords(g?.summary || g?.body || '', 150);
  const titleSize = title.length > 70 ? 52 : title.length > 45 ? 62 : 74;
  const kicker = clampWords(brand, 40) ? `${clampWords(brand, 40)}  /  GUIDE` : 'GUIDE';
  return { title, summary, titleSize, kicker };
}
