// src/lib/builder/translate.ts — finds every piece of visible text in a site so it can be translated, and puts the result back.
// Isomorphic. Only schema text fields are touched: never URLs, colours, ids, numbers, phone/email, code or the business name.
import { PRO_GROUPS } from './pro';
import { SECTION_DEFS, type Field, type SiteConfig } from './schema';

export const LANGUAGES: Record<string, string> = {
  en: 'English', sw: 'Kiswahili', fr: 'French', ar: 'Arabic', pt: 'Portuguese', lg: 'Luganda', rw: 'Kinyarwanda', es: 'Spanish', de: 'German',
};
export interface Slot { text: string; max: number; set: (v: string) => void }

const SKIP_KEYS = /^(wa|phone|tel|email|mail|currency|sku|id|key|ig|mono|name|handle|slug|map|domain|lang|mode|logo|logoDark)$/i;
const worth = (s: string) => /\p{L}{2,}/u.test(s) && !/^(https?:|mailto:|tel:|#|\/)/i.test(s) && !/^[\w.+-]+@[\w-]+\.[\w.]+$/.test(s);

function walk(fields: Field[], data: any, out: Slot[], top: boolean) {
  if (!data || typeof data !== 'object') return;
  for (const f of fields) {
    const v = data[f.key];
    if ((f.type === 'text' || f.type === 'textarea') && typeof v === 'string' && v.trim() && !SKIP_KEYS.test(f.key) && worth(v)) {
      out.push({ text: v, max: f.max ?? (f.type === 'textarea' ? 3000 : 200), set: (n) => { data[f.key] = n; } });
    } else if (f.type === 'list' && Array.isArray(v) && f.fields) {
      for (const it of v) walk(f.fields, it, out, false);
    }
  }
  void top;
}

/** Every translatable text in the site, in a stable order. Setting a slot edits `cfg` in place. */
export function collectSlots(cfg: SiteConfig): Slot[] {
  const out: Slot[] = [];
  if (cfg.kind === 'pro' && cfg.pro) {
    for (const g of PRO_GROUPS) if (g.id !== 'owner' && g.id !== 'setup') walk(g.fields, (cfg.pro as any)[g.id], out, true);
  } else {
    for (const s of cfg.sections) { if (s.type === 'html') continue; walk(SECTION_DEFS[s.type].fields, s.data, out, true); }
    walk([{ key: 'title', label: '', type: 'text', max: 70 }, { key: 'description', label: '', type: 'textarea', max: 160 }], cfg.meta, out, true);
  }
  return out;
}

export const getLang = (cfg: SiteConfig): string => (cfg.kind === 'pro' ? cfg.pro?.setup?.lang : cfg.meta.lang) || 'en';
export function setLang(cfg: SiteConfig, lang: string) { if (cfg.kind === 'pro' && cfg.pro) cfg.pro.setup = { ...cfg.pro.setup, lang }; else cfg.meta.lang = lang; }

/** Split into requests small enough for one model call each. */
export function batches(slots: Slot[], maxChars = 9000, maxItems = 80): number[][] {
  const out: number[][] = []; let cur: number[] = [], size = 0;
  slots.forEach((s, i) => {
    if (cur.length && (size + s.text.length > maxChars || cur.length >= maxItems)) { out.push(cur); cur = []; size = 0; }
    cur.push(i); size += s.text.length;
  });
  if (cur.length) out.push(cur);
  return out;
}
