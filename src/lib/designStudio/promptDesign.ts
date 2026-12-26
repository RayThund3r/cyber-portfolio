// src/lib/designStudio/promptDesign.ts: "design it from a sentence". Turns what someone typed ("a gold and black poster for Fresh Cuts barbershop,
// grand opening Friday 5 January at 4pm in Ntinda, call 0700 123 456") into a design brief and then into the studio's own small actions.
// Deterministic and offline: no model output ever decides an action, and every value is checked against the studio's lists.
import { FORMATS, ICONS, LOOKS, PALETTES } from './model';
import type { BgStyle } from './model';

export interface DesignSpec {
  format: string; look: string; palette: string; bgStyle: BgStyle; icon: string;
  headline: string; subline: string; details: string[]; title: string; name: string; occasion: string;
  /** what was understood, in plain words, for the reply */
  notes: string[];
}

const FORMAT_WORDS: [RegExp, string][] = [
  [/\b(story|stories|reel|status|tiktok)\b/, 'story'], [/\b(poster)\b/, 'poster'], [/\b(flyer|flier|leaflet|handbill|invitation|invite|brochure)\b/, 'flyer'],
  [/\b(banner|cover photo|facebook cover|header|linkedin)\b/, 'banner'], [/\b(thumbnail|thumb|youtube)\b/, 'thumb'], [/\b(business card|visiting card|name card|id card|menu card)\b/, 'card'],
  [/\b(logo|emblem|badge)\b/, 'logo'], [/\b(post|instagram|insta|facebook|social|square)\b/, 'post'],
];
/** occasion -> [headline, look, default palette] */
const OCCASIONS: { re: RegExp; id: string; headline: string; look: string; palette?: string; bg?: BgStyle }[] = [
  { re: /\b(grand )?(opening|launch|inauguration|now open|we'?re open)\b/, id: 'opening', headline: 'Grand Opening', look: 'event', bg: 'gradient' },
  { re: /\b(sale|discount|offer|special offer|promo|promotion|black friday|clearance|deal)\b|\b\d{1,3}\s?%\s*off\b/, id: 'sale', headline: 'Mega Sale', look: 'sale', bg: 'stripes' },
  { re: /\b(hiring|vacancy|vacancies|recruit|job opening|we need)\b/, id: 'hiring', headline: 'We Are Hiring', look: 'hiring' },
  { re: /\b(wedding|bridal|bride|engagement|introduction ceremony|kwanjula|send[- ]?off)\b/, id: 'wedding', headline: 'You Are Invited', look: 'event', palette: 'blush', bg: 'gradient' },
  { re: /\b(birthday|bday|anniversary|graduation|party|celebration|baby shower|get[- ]together)\b/, id: 'party', headline: 'You Are Invited', look: 'event', palette: 'candy', bg: 'dots' },
  { re: /\b(concert|festival|show|gig|live music|night|dj|tournament|match|crusade|conference|seminar|workshop|summit|expo)\b/, id: 'event', headline: 'Live Event', look: 'event', bg: 'gradient' },
  { re: /\b(menu|price list|prices|rates)\b/, id: 'menu', headline: 'Our Menu', look: 'menu' },
  { re: /\b(repair|repairs|fix|fixing|service centre|service center)\b/, id: 'repair', headline: 'Repairs Done Right', look: 'repair', palette: 'cyber' },
  { re: /\b(thank you|thanks|appreciation)\b/, id: 'thanks', headline: 'Thank You', look: 'quote' },
  { re: /\b(review|testimonial)\b/, id: 'review', headline: 'What Customers Say', look: 'review' },
  { re: /\b(quote|motivation|inspiration|saying)\b/, id: 'quote', headline: 'Words To Live By', look: 'quote' },
];
/** industry words -> icon, and the mood palette for that world */
const TRADES: { re: RegExp; icon: string; palette?: string; tag: string }[] = [
  { re: /\b(barber|barbershop|barbering|grooming|haircut|hair cut|men'?s hair)\b/, icon: 'crown', palette: 'gold', tag: 'Sharp cuts, every time' },
  { re: /\b(salon|beauty|spa|nails?|makeup|lashes|hair|braids|cosmetic|skincare)\b/, icon: 'sparkle', palette: 'blush', tag: 'Look good. Feel amazing.' },
  { re: /\b(restaurant|cafe|café|coffee|kitchen|food|bakery|pizza|burger|catering|takeaway|eatery|bar|grill|juice|chapati|rolex)\b/, icon: 'fire', palette: 'sunset', tag: 'Fresh, hot and made with love' },
  { re: /\b(phone|mobile|laptop|computer|electronics|gadgets?|tech|software|it support|wifi|internet|gaming|cyber)\b/, icon: 'laptop', palette: 'cyber', tag: 'Smart tech, honest prices' },
  { re: /\b(church|ministry|prayer|worship|gospel|mosque|faith|bible)\b/, icon: 'heart', palette: 'royal', tag: 'All are welcome' },
  { re: /\b(school|tuition|academy|college|university|course|training|class|lesson)\b/, icon: 'trophy', palette: 'royal', tag: 'Learn. Grow. Achieve.' },
  { re: /\b(clinic|dental|dentist|doctor|hospital|pharmacy|health|medical|care|fitness|gym|yoga|wellness)\b/, icon: 'shield', palette: 'mint', tag: 'Your health, our priority' },
  { re: /\b(fashion|boutique|clothes|clothing|tailor|tailoring|shoes|sneakers|thrift|dress|kitenge)\b/, icon: 'tag', palette: 'lilac', tag: 'Style that feels like you' },
  { re: /\b(music|band|dj|studio|record|album|concert|choir)\b/, icon: 'music', palette: 'sunset', tag: 'Feel the sound' },
  { re: /\b(farm|organic|garden|nature|green|eco|fresh|agri)\b/, icon: 'sun', palette: 'forest', tag: 'Fresh from the source' },
  { re: /\b(real estate|property|house|apartment|rental|land|home|construction|builders?)\b/, icon: 'home', palette: 'ocean', tag: 'Find a place you love' },
  { re: /\b(transport|delivery|courier|boda|taxi|logistics|travel|tours?|safari)\b/, icon: 'rocket', palette: 'ocean', tag: 'On time, every time' },
  { re: /\b(kids|children|toys|nursery|baby|daycare|play)\b/, icon: 'star', palette: 'candy', tag: 'Fun for little ones' },
  { re: /\b(gift|flowers|florist|cake|cakes)\b/, icon: 'gift', palette: 'candy', tag: 'Made for special moments' },
];
const COLOUR_PALETTES: [RegExp, string][] = [
  [/\b(gold|golden|black and gold|gold and black|luxury|luxurious|premium|elegant|classy|royal gold)\b/, 'gold'], [/\b(neon|cyber|futuristic|hacker|techy|tech)\b/, 'cyber'],
  [/\b(sunset|orange|warm|fiery|red and orange)\b/, 'sunset'], [/\b(forest|dark green|jungle|earthy)\b/, 'forest'], [/\b(royal|purple and gold|navy and gold|dark blue|deep blue)\b/, 'royal'],
  [/\b(paper|cream|beige|vintage|retro|newspaper)\b/, 'paper'], [/\b(mint|fresh green|light green|green|fresh|natural)\b/, 'mint'], [/\b(candy|bubblegum|bright pink|fun|playful)\b/, 'candy'],
  [/\b(black and white|white|minimal|minimalist|monochrome|plain|simple|clean)\b/, 'mono'], [/\b(ocean|sea|sky|blue|aqua|cool)\b/, 'ocean'], [/\b(blush|rose|soft pink|pink|romantic|peach)\b/, 'blush'],
  [/\b(sand|desert|tan|khaki)\b/, 'sand'], [/\b(lilac|lavender|violet|purple)\b/, 'lilac'], [/\b(coral|red|salmon)\b/, 'coral'],
];
const s_isDiscount = (x: string) => /%|off|discount/i.test(x);
const title = (s: string) => s.trim().replace(/\s+/g, ' ').replace(/(^|[\s'-])([a-z])/g, (_m, a: string, b: string) => a + b.toUpperCase());
const clean = (s: string) => s.replace(/[\u0000-\u001f\u007f<>]/g, ' ').replace(/\s+/g, ' ').trim();
const STOP = '(?:with|in|on|at|from|this|next|opening|launch|launching|opens|open|starting|starts|happening|taking|saying|featuring|using|and|that|which|where|for|call|contact|whatsapp|located|using|colou?rs?|theme|style|look|palette|date|time|price|only|just|now|today|tomorrow)';
const MONTHS = '(?:jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t(?:ember)?)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)';
const DAYS = '(?:mon|tue|tues|wed|thu|thur|thurs|fri|sat|sun)(?:day|nesday|rsday|urday|sday)?';

/** The words that carry the details: when, where, how much, how to reach us. */
export function detailsFrom(raw: string): string[] {
  const out: string[] = []; const t = ' ' + raw + ' ';
  const date = t.match(new RegExp(`\\b((?:(?:this|next|coming)\\s+)?${DAYS}(?:\\s+(?:the\\s+)?\\d{1,2}(?:st|nd|rd|th)?(?:\\s+(?:of\\s+)?${MONTHS})?)?|\\d{1,2}(?:st|nd|rd|th)?\\s+(?:of\\s+)?${MONTHS}(?:\\s+\\d{4})?|${MONTHS}\\s+\\d{1,2}(?:st|nd|rd|th)?(?:,?\\s+\\d{4})?|\\d{1,2}[/.-]\\d{1,2}[/.-]\\d{2,4}|tomorrow|today|tonight)\\b`, 'i'));
  const time = t.match(/\b(?:from\s+)?(\d{1,2}(?::\d{2})?\s*(?:am|pm)(?:\s*(?:to|-|until|till)\s*\d{1,2}(?::\d{2})?\s*(?:am|pm))?|\d{1,2}:\d{2})\b/i);
  const price = t.match(/\b(?:ugx|shs?|ush|usd|kes|\$)\s?[\d,]+(?:\.\d+)?(?:\s?[km])?\b|\b\d{1,3}\s?%\s*(?:off|discount)\b|\bfrom\s+\d{1,3}(?:,\d{3})+\b|\b\d{2,3}k\b/i);
  const phone = t.match(/(?:\+?256|0)[\s-]?7\d{2}[\s-]?\d{3}[\s-]?\d{3}\b|\+?\d{10,13}\b/);
  const mail = t.match(/\b[\w.+-]+@[\w-]+\.[\w.-]+\b/); const web = t.match(/\b(?:www\.)[\w-]+\.[\w.-]+\b|\b[\w-]+\.(?:com|ug|co\.ug|net|org|shop|store)\b/i);
  const place = t.match(new RegExp(`\\b(?:at|in|@|near|along|opposite|behind)\\s+(?!\\d{1,2}(?::\\d{2})?\\s*(?:am|pm)\\b)(?!${STOP}\\b)([A-Z][\\w'&-]*(?:\\s+[A-Z][\\w'&-]*){0,3})`));
  const when = [date?.[1], time?.[1]].filter(Boolean).map((x) => clean(String(x)).replace(/(^|\s)([a-z])/g, (_m, a, b) => a + b.toUpperCase())).join(', ');
  if (when) out.push(when);
  if (place) out.push(clean(place[1]));
  if (price) out.push(clean(price[0]).replace(/\b(ugx|ush|usd|kes)\b/i, (m) => m.toUpperCase()));
  if (phone) out.push('Call ' + clean(phone[0]));
  if (mail) out.push(mail[0]); if (web && !(mail && mail[0].includes(web[0]))) out.push(web[0]);
  return [...new Set(out)].slice(0, 4);
}

/** The business or event name: "called X", "named X", a quoted name, or "for X". */
export function nameFrom(raw: string): string {
  const q = raw.match(/["“]([^"”]{2,50})["”]/); if (q) return title(clean(q[1]));
  const c = raw.match(/\b(?:called|named|titled|branded)\s+["“']?([A-Za-z0-9][\w&'’ -]{1,40}?)["”']?(?=\s+(?:with|in|on|at|for|opening|launch|saying|using|and|,)|[,.!?]|$)/i); if (c) return title(clean(c[1]));
  const f = raw.match(new RegExp(`\\b(?:for|of)\\s+(?:my\\s+|our\\s+|the\\s+|a\\s+|an\\s+)?([A-Za-z0-9][\\w&'’-]*(?:\\s+[A-Za-z0-9&'’-]+){0,4}?)(?=\\s*(?:,|\\.|!|\\?|$)|\\s+\\d|\\s+${STOP}\\b)`, 'i'));
  if (f) { const n = clean(f[1]); if (!/^(me|us|you|it|this|that|my|our|the|a|an|someone|people|friends|customers|everyone)$/i.test(n) && n.length >= 2) return title(n); }
  return '';
}

export function specFromPrompt(rawIn: string): DesignSpec | null {
  const raw = clean(String(rawIn || '')).slice(0, 400); if (raw.length < 4) return null; const q = raw.toLowerCase();
  let format = ''; for (const [re, id] of FORMAT_WORDS) if (re.test(q) && FORMATS.some((f) => f.id === id)) { format = id; break; }
  const occ = OCCASIONS.find((o) => o.re.test(q)); const trade = TRADES.find((t) => t.re.test(q));
  let name = nameFrom(raw); const details = detailsFrom(raw);
  // a generic word is not a business name ("a poster for my sale", "a flyer for the restaurant")
  if (name && name.split(' ').length <= 2 && (OCCASIONS.some((o) => o.re.test(name.toLowerCase())) || TRADES.some((t) => t.re.test(name.toLowerCase()) && name.split(' ').length === 1))) name = '';
  const role = q.match(/\b(?:hiring|need|wanted|recruiting|vacancy for)\s+(?:a|an|some)?\s*([a-z][a-z ]{2,24}?)(?=\s+(?:for|at|to|in|flyer|poster|post|banner)\b|[,.]|$)/)?.[1]; if (role && /hir|vacan|recruit/.test(q)) details.unshift(title(role) + ' wanted');
  if (!format && !occ && !trade && !name) return null;
  if (!format) format = occ?.id === 'menu' ? 'poster' : occ?.id === 'quote' ? 'post' : occ ? 'poster' : 'post';
  const notes: string[] = [];
  let palette = ''; const explicit = PALETTES.find((p) => new RegExp(`\\b${p.id}\\b`).test(q) && /\b(palette|colou?rs?|theme|scheme|look)\b/.test(q)); if (explicit) palette = explicit.id;
  if (!palette) for (const [re, id] of COLOUR_PALETTES) if (re.test(q)) { palette = id; break; }
  if (!palette && occ?.palette) palette = occ.palette; if (!palette && trade?.palette) palette = trade.palette; if (!palette) palette = 'cyber';
  if (!PALETTES.some((p) => p.id === palette)) palette = 'cyber';
  let look = occ?.look || 'clean'; if (format === 'logo') look = 'badge'; if (format === 'card') look = 'clean'; if (!LOOKS.some((l) => l.id === look)) look = LOOKS[0].id;
  const quoted = raw.match(/\b(?:saying|that says|says|reads|with the words|with text)\s+["“]?([^"”.]{2,80})["”]?/i)?.[1];
  let headline = quoted ? clean(quoted) : occ ? occ.headline : name || 'Your Headline';
  let subline = '';
  if (occ && name && !quoted) subline = name; else if (!occ && name && !quoted) subline = trade?.tag || '';
  else if (trade && !occ) subline = trade.tag; else if (quoted && name) subline = name;
  if (format === 'logo' || format === 'card') { headline = name || headline; subline = trade?.tag || subline; }
  if (occ?.id === 'sale' && details.some((d) => /%|off|discount/i.test(d))) { subline = details.find((d) => /%|off|discount/i.test(d))! + (name ? ' at ' + name : ''); }
  if (subline && s_isDiscount(subline)) { const k = details.findIndex((d) => subline.startsWith(d)); if (k >= 0) details.splice(k, 1); }
  const icon = trade?.icon || (occ?.id === 'sale' ? 'percent' : occ?.id === 'hiring' ? 'user' : occ?.id === 'wedding' || occ?.id === 'party' ? 'heart' : occ?.id === 'event' ? 'music' : occ?.id === 'repair' ? 'wrench' : occ?.id === 'opening' ? 'star' : '');
  const bgStyle: BgStyle = /\b(dots|dotted)\b/.test(q) ? 'dots' : /\b(stripes|striped)\b/.test(q) ? 'stripes' : /\b(grid)\b/.test(q) ? 'grid' : /\b(plain|solid)\b/.test(q) ? 'solid' : /\b(gradient|fade)\b/.test(q) ? 'gradient' : occ?.bg || (format === 'logo' || format === 'card' ? 'solid' : 'gradient');
  notes.push(`a ${FORMATS.find((f) => f.id === format)!.name.toLowerCase()}`); if (occ) notes.push(`for ${occ.id === 'opening' ? 'an opening' : occ.id === 'sale' ? 'a sale' : occ.id === 'hiring' ? 'hiring' : occ.id === 'wedding' ? 'a wedding' : occ.id === 'party' ? 'a celebration' : occ.id === 'event' ? 'an event' : occ.id}`);
  if (name) notes.push(`for ${name}`); notes.push(`in the ${PALETTES.find((p) => p.id === palette)!.name} colours`);
  return { format, look, palette, bgStyle, icon: icon && ICONS[icon] ? icon : '', headline: headline.slice(0, 60), subline: subline.slice(0, 80), details, title: (name || headline).slice(0, 50), name, occasion: occ?.id || '', notes };
}

export interface StudioAction { do: string; [k: string]: unknown }
/** The studio's own validated actions for a brief, in the order they should run. */
export function actionsFor(s: DesignSpec): StudioAction[] {
  const a: StudioAction[] = [{ do: 'new', format: s.format, look: s.look }, { do: 'palette', id: s.palette }, { do: 'bgstyle', style: s.bgStyle }, { do: 'headline', text: s.headline }];
  if (s.subline) a.push({ do: 'subline', text: s.subline });
  for (const d of s.details) a.push({ do: 'text', text: d, size: 'mid', stack: true });
  if (s.icon) a.push({ do: 'icon', name: s.icon, swap: true });
  a.push({ do: 'title', text: s.title });
  return a;
}

/** How much did the sentence tell us? (a name, an occasion, details, a colour, a trade). Two or more means it is a real brief, not just "make a poster". */
export function richness(s: DesignSpec, raw: string): number {
  const q = raw.toLowerCase(); return (s.name ? 1 : 0) + (s.occasion ? 1 : 0) + (s.details.length ? 1 : 0) + (COLOUR_PALETTES.some(([re]) => re.test(q)) ? 1 : 0) + (TRADES.some((t) => t.re.test(q)) ? 1 : 0);
}
/** One friendly sentence about what was understood. */
export const describeSpec = (s: DesignSpec) => `${s.notes.join(' ')} with the headline \u201c${s.headline}\u201d${s.details.length ? ' and ' + (s.details.length === 1 ? 'one detail line' : s.details.length + ' detail lines') : ''}`;
