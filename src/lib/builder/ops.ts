// src/lib/builder/ops.ts — the ONLY way the AI (or the offline assistant) can change a site.
//
// The AI returns a list of small, validated operations. `applyOps` runs them on a copy of the config and then
// re-sanitizes everything, so a hallucinating or prompt-injected model can never produce unsafe or malformed
// output: unknown operations are skipped, unknown fields are dropped, URLs/colours/enums are re-validated.
// Isomorphic: used by the server (real AI) and the browser (offline assistant).
import { CATEGORIES, FONT_PAIRS, PALETTES, SECTION_DEFS, SECTION_ORDER, defOf, label as safeLabel, newSection, type Field, type SectionInstance, type SectionType, type SiteConfig } from './schema';
import { sanitizeConfig, type SanitizeCtx } from './sanitize';
import { PRO_GROUPS, proSchemaDoc } from './pro';
import { collectSlots } from './translate';

export type Op = { op: string; [k: string]: any };
export interface ApplyResult { config: SiteConfig; applied: string[]; skipped: string[] }
export interface ApplyCtx extends SanitizeCtx {
  /** Custom CSS/JS/HTML is only allowed when the user explicitly enabled “AI may write code” (guards against prompt injection from uploaded files). */
  allowCode?: boolean;
}

const MAX_OPS = 200;
const clone = <T,>(x: T): T => JSON.parse(JSON.stringify(x));
const obj = (v: unknown): Record<string, any> => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Record<string, any>) : {});
const pick = (values: unknown, allowed: string[]) => Object.fromEntries(Object.entries(obj(values)).filter(([k]) => allowed.includes(k)));
const label = (s: SectionInstance) => SECTION_DEFS[s.type].label;

function findSection(cfg: SiteConfig, raw: Op): SectionInstance | undefined {
  const byId = typeof raw.id === 'string' ? cfg.sections.find((s) => s.id === raw.id) : undefined;
  if (byId) return byId;
  const type = raw.type as SectionType;
  return defOf(type) ? cfg.sections.find((s) => s.type === type && s.visible) ?? cfg.sections.find((s) => s.type === type) : undefined;
}

export function applyOps(input: SiteConfig, ops: unknown, ctx: ApplyCtx = {}): ApplyResult {
  const cfg = clone(input);
  const applied: string[] = [];
  const skipped: string[] = [];
  const list = Array.isArray(ops) ? ops.slice(0, MAX_OPS) : [];
  const body = () => cfg.sections.filter((s) => s.type !== 'navbar' && s.type !== 'footer');

  for (const raw of list) {
    const op = String(raw?.op || '');
    try {
      switch (op) {
        case 'setTheme':
          Object.assign(cfg.theme, pick(raw.values, Object.keys(cfg.theme)));
          applied.push('Updated the look & feel');
          break;
        case 'applyPalette': {
          const p = PALETTES.find((x) => x.id === raw.id);
          if (!p) { skipped.push(`unknown palette ${safeLabel(raw.id)}`); break; }
          cfg.theme = { ...cfg.theme, mode: p.mode, primary: p.primary, secondary: p.secondary, bg: p.bg, alt: p.alt, text: p.text };
          applied.push(`Applied the ${p.label} colour theme`);
          break;
        }
        case 'setPro': {
          if (cfg.kind !== 'pro' || !cfg.pro) { skipped.push('setPro: this is not a Pro site'); break; }
          const g = PRO_GROUPS.find((x) => x.id === raw.group && x.id !== 'owner'); // the AI can never touch the owner passcode
          if (!g) { skipped.push(`setPro: unknown group ${safeLabel(raw.group)}`); break; }
          const vals = pick(raw.values, g.fields.map((f) => f.key));
          // models often send pictures as plain strings — the schema wants {u: url}
          const objify = (arr: unknown) => (Array.isArray(arr) ? arr.map((x) => (typeof x === 'string' ? { u: x } : x)) : arr);
          if (Array.isArray(vals.products)) vals.products = vals.products.map((p: any) => (p && typeof p === 'object' ? { ...p, images: objify(p.images) } : p));
          if (g.id === 'gallery' && Array.isArray(vals.items)) vals.items = vals.items.map((x: any) => (typeof x === 'string' ? { u: x } : x));
          cfg.pro[g.id] = { ...cfg.pro[g.id], ...vals };
          applied.push(`Updated “${g.title}”`);
          break;
        }
        case 'setBrand': Object.assign(cfg.brand, pick(raw.values, ['name', 'logo'])); applied.push('Updated the brand'); break;
        case 'setMeta': Object.assign(cfg.meta, pick(raw.values, ['title', 'description', 'lang', 'favicon'])); applied.push('Updated page title & description'); break;
        case 'setCode':
          if (!ctx.allowCode) { skipped.push('custom code is off — turn on “Let AI write code” first'); break; }
          cfg.code = { ...cfg.code, ...pick(raw.values, ['css', 'js', 'head']) } as SiteConfig['code']; applied.push('Updated custom code'); break;

        case 'setSection': {
          const s = findSection(cfg, raw);
          if (!s) { skipped.push('setSection: section not found'); break; }
          if (s.type === 'html' && !ctx.allowCode) { skipped.push('custom HTML is off — turn on “Let AI write code” first'); break; }
          s.data = { ...s.data, ...pick(raw.values, SECTION_DEFS[s.type].fields.map((f) => f.key)) };
          applied.push(`Edited “${label(s)}”`);
          break;
        }
        case 'addSection': {
          const type = raw.type as SectionType;
          const def = defOf(type);
          if (!def || def.fixed) { skipped.push(`addSection: bad type ${safeLabel(raw.type)}`); break; }
          if (type === 'html' && !ctx.allowCode) { skipped.push('custom HTML is off — turn on “Let AI write code” first'); break; }
          const s = newSection(type, pick(raw.values, def.fields.map((f) => f.key)));
          let at = cfg.sections.length - 1; // before the footer
          if (typeof raw.afterId === 'string') { const i = cfg.sections.findIndex((x) => x.id === raw.afterId); if (i >= 0) at = i + 1; }
          else if (Number.isInteger(raw.index)) at = Math.min(Math.max(1, raw.index + 1), cfg.sections.length - 1);
          cfg.sections.splice(at, 0, s);
          applied.push(`Added a “${def.label}” section`);
          break;
        }
        case 'removeSection': {
          const s = findSection(cfg, raw);
          if (!s || SECTION_DEFS[s.type].fixed) { skipped.push('removeSection: not allowed / not found'); break; }
          cfg.sections = cfg.sections.filter((x) => x !== s);
          applied.push(`Removed “${label(s)}”`);
          break;
        }
        case 'toggleSection': {
          const s = findSection(cfg, raw);
          if (!s || SECTION_DEFS[s.type].fixed) { skipped.push('toggleSection: not allowed / not found'); break; }
          s.visible = raw.visible !== false;
          applied.push(`${s.visible ? 'Showed' : 'Hid'} “${label(s)}”`);
          break;
        }
        case 'moveSection': {
          const s = findSection(cfg, raw);
          if (!s || SECTION_DEFS[s.type].fixed || !Number.isInteger(raw.toIndex)) { skipped.push('moveSection: bad request'); break; }
          const b = body().filter((x) => x !== s);
          b.splice(Math.min(Math.max(0, raw.toIndex), b.length), 0, s);
          cfg.sections = [cfg.sections[0], ...b, cfg.sections[cfg.sections.length - 1]];
          applied.push(`Moved “${label(s)}”`);
          break;
        }
        case 'replaceText': {
          // exact find & replace across every visible text on the site ("change Mama Pima to Mama Pima Bakery everywhere")
          const find = typeof raw.find === 'string' ? raw.find.slice(0, 200) : '';
          const rep = typeof raw.replace === 'string' ? raw.replace.slice(0, 400) : '';
          if (find.length < 2) { skipped.push('replaceText: nothing to find'); break; }
          const re = new RegExp(find.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'gi');
          let n = 0;
          for (const sl of collectSlots(cfg)) { const t = sl.text.replace(re, () => { n++; return rep; }); if (t !== sl.text) sl.set(t); }
          if (cfg.brand.name) { const t = cfg.brand.name.replace(re, () => { n++; return rep; }); cfg.brand.name = t; }
          if (n) applied.push(`Replaced “${find.slice(0, 30)}” in ${n} place${n === 1 ? '' : 's'}`); else skipped.push(`replaceText: “${find.slice(0, 30)}” was not found`);
          break;
        }
        case 'duplicateSection': {
          const s = findSection(cfg, raw);
          if (!s || SECTION_DEFS[s.type].fixed) { skipped.push('duplicateSection: not allowed / not found'); break; }
          if (s.type === 'html' && !ctx.allowCode) { skipped.push('custom HTML is off'); break; }
          const copy = newSection(s.type, clone(s.data));
          cfg.sections.splice(cfg.sections.indexOf(s) + 1, 0, copy);
          applied.push(`Duplicated “${label(s)}”`);
          break;
        }
        case 'setSections': {
          // Rebuild the whole page body (e.g. "build my site from this document"). Navbar & footer stay.
          const incoming = Array.isArray(raw.sections) ? raw.sections.slice(0, 30) : [];
          const next: SectionInstance[] = [];
          for (const it of incoming) {
            const def = defOf(it?.type);
            if (!def || def.fixed || (it.type === 'html' && !ctx.allowCode)) continue;
            next.push(newSection(it.type, pick(it.values, def.fields.map((f) => f.key))));
          }
          if (!next.length) { skipped.push('setSections: nothing valid'); break; }
          cfg.sections = [cfg.sections[0], ...next, cfg.sections[cfg.sections.length - 1]];
          applied.push(`Rebuilt the page with ${next.length} sections`);
          break;
        }
        default:
          skipped.push(op ? `unknown operation “${op.slice(0, 30)}”` : 'empty operation');
      }
    } catch {
      skipped.push(`${op}: failed`);
    }
  }
  return { config: sanitizeConfig(cfg, ctx), applied: [...new Set(applied)], skipped };
}

/* ───────── what the AI is told about the schema / current site ───────── */
function fieldDoc(f: Field): string {
  if (f.type === 'select') return `${f.key}(${f.options!.map((o) => o.value).join('|')})`;
  if (f.type === 'list') return `${f.key}[{${f.fields!.map(fieldDoc).join(', ')}}]`;
  return `${f.key}(${f.type}${f.max ? `≤${f.max}` : ''})`;
}
export function schemaDoc(cfg?: SiteConfig): string {
  if (cfg?.kind === 'pro') return proSchemaDoc();
  const types = SECTION_ORDER.map((t) => `- ${t}: ${SECTION_DEFS[t].fields.filter((f) => f.group !== 'style').map(fieldDoc).join(', ')}; style: bg(default|alt|primary|dark), space(compact|normal|spacious), navLabel(text)`);
  return [
    'SECTION TYPES (fields you may set):', ...types,
    '- navbar (fixed, always first): sticky(bool), style(solid|transparent), ctaText, ctaUrl',
    '- footer (fixed, always last): about, links[{label,url}], facebook, instagram, x, youtube, tiktok, linkedin, copyright',
    `THEME KEYS: mode(light|dark), primary/secondary/bg/alt/text (#rrggbb), fontPair(${FONT_PAIRS.map((f) => f.id).join('|')}), radius(none|sm|md|lg|pill), btnStyle(solid|outline), animations(bool), smooth(bool)`,
    `PALETTE IDS: ${PALETTES.map((p) => p.id).join(', ')}`,
    'BRAND KEYS: name, logo(image)   META KEYS: title, description, lang(en|sw|fr|ar|pt), favicon(emoji)   CODE KEYS: css, js, head',
    'Image/URL fields accept https URLs, "#section", mailto:/tel: or (images only) "asset:xxxxxxxx" ids that exist.',
    `CATEGORIES (info): ${CATEGORIES.map((c) => c.id).join(', ')}`,
  ].join('\n');
}

const clipAny = (v: any): any => {
  if (typeof v === 'string') return v.length > 220 ? v.slice(0, 220) + `…(${v.length} chars)` : v;
  if (Array.isArray(v)) return v.slice(0, 12).map(clipAny).concat(v.length > 12 ? [`…+${v.length - 12} more`] : []);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clipAny(x)]));
  return v;
};
/** Compact view of the current site for the model (long strings clipped, lists shortened). */
export function compactConfig(cfg: SiteConfig): unknown {
  if (cfg.kind === 'pro' && cfg.pro) { const { owner: _o, ...rest } = cfg.pro as Record<string, any>; return clipAny({ kind: 'pro', ...rest, code: { css: `${cfg.code.css.length} chars`, js: `${cfg.code.js.length} chars`, head: `${cfg.code.head.length} chars` } }); }
  const clip = (v: any, depth = 0): any => {
    if (typeof v === 'string') return v.length > 220 ? v.slice(0, 220) + `…(${v.length} chars)` : v;
    if (Array.isArray(v)) return v.slice(0, 12).map((x) => clip(x, depth + 1)).concat(v.length > 12 ? [`…+${v.length - 12} more`] : []);
    if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, clip(x, depth + 1)]));
    return v;
  };
  return clip({ meta: cfg.meta, brand: cfg.brand, theme: cfg.theme, sections: cfg.sections.map((s) => ({ id: s.id, type: s.type, visible: s.visible, data: s.data })), code: { css: `${cfg.code.css.length} chars`, js: `${cfg.code.js.length} chars`, head: `${cfg.code.head.length} chars` } });
}

/* ───────── offline assistant (no API key needed) ───────── */
const NAME_TO_TYPE: [RegExp, SectionType][] = [
  [/\b(faq|questions)\b/, 'faq'], [/\b(pricing|prices|plans|price list)\b/, 'pricing'], [/\b(gallery|photos|pictures)\b/, 'gallery'],
  [/\b(team|staff|people)\b/, 'team'], [/\b(testimonials?|reviews?)\b/, 'testimonials'], [/\b(stats|numbers|statistics)\b/, 'stats'],
  [/\b(contact|get in touch)\b/, 'contact'], [/\b(about|story)\b/, 'about'], [/\b(services|features|offerings)\b/, 'features'],
  [/\b(banner|cta|call to action)\b/, 'cta'], [/\b(hero|header)\b/, 'hero'], [/\b(custom html|html)\b/, 'html'], [/\b(text block|text section)\b/, 'text'],
];
const COLOURS: Record<string, { id?: string; values?: Record<string, any> }> = {
  blue: { id: 'ocean' }, ocean: { id: 'ocean' }, orange: { id: 'sunset' }, sunset: { id: 'sunset' }, green: { id: 'forest' }, forest: { id: 'forest' },
  purple: { id: 'royal' }, violet: { id: 'royal' }, royal: { id: 'royal' }, brown: { id: 'coffee' }, coffee: { id: 'coffee' }, black: { id: 'mono' }, mono: { id: 'mono' }, minimal: { id: 'mono' },
  dark: { id: 'midnight' }, midnight: { id: 'midnight' }, neon: { id: 'neon' },
  red: { values: { primary: '#dc2626', secondary: '#f97316' } }, pink: { values: { primary: '#ec4899', secondary: '#a855f7' } },
  yellow: { values: { primary: '#eab308', secondary: '#f59e0b' } }, teal: { values: { primary: '#0d9488', secondary: '#0ea5e9' } },
};

function proLocalAssistant(text: string): { message: string; ops: Op[] } {
  const q = text.toLowerCase(), ops: Op[] = [], say: string[] = [];
  const name = text.match(/(?:rename (?:it|the site|my site)(?: to)?|call (?:it|my (?:business|shop|site))|(?:business|shop|company) name (?:is|to)|my (?:business|shop|company) is(?: called)?)\s+["“]?([^"”.,\n]{2,40})/i);
  if (name) { ops.push({ op: 'setPro', group: 'business', values: { name: name[1].trim() } }); say.push(`named the business “${name[1].trim()}”`); }
  const pal: Record<string, [string, string]> = { blue: ['#2563eb', '#0ea5e9'], green: ['#16a34a', '#065f46'], red: ['#dc2626', '#f97316'], orange: ['#f97316', '#ef4444'], purple: ['#7c3aed', '#ec4899'], pink: ['#ec4899', '#a855f7'], teal: ['#0d9488', '#0ea5e9'], yellow: ['#eab308', '#f59e0b'], black: ['#111827', '#6b7280'], brown: ['#92400e', '#b45309'] };
  const c = q.match(/\b(blue|green|red|orange|purple|pink|teal|yellow|black|brown)\b/);
  if (c && /\b(colou?r|theme|make it|look)\b/.test(q)) { ops.push({ op: 'setPro', group: 'look', values: { accent: pal[c[1]][0], accent2: pal[c[1]][1] } }); say.push(`used ${c[1]} as the main colour`); }
  if (/\bdark (mode|theme)\b/.test(q)) { ops.push({ op: 'setPro', group: 'look', values: { theme: 'dark' } }); say.push('set the site to dark mode'); }
  else if (/\blight (mode|theme)\b/.test(q)) { ops.push({ op: 'setPro', group: 'look', values: { theme: 'light' } }); say.push('set the site to light mode'); }
  const mode = q.match(/\b(?:make it|change (?:it )?to|switch to|turn it into)\s+(?:an?\s+)?(online shop|shop|booking|appointments?|quote)/);
  if (mode) { const m = /shop/.test(mode[1]) ? 'shop' : /book|appoint/.test(mode[1]) ? 'book' : 'quote'; ops.push({ op: 'setPro', group: 'setup', values: { mode: m } }); say.push(`switched the site type to “${m}”`); }
  const wa = text.match(/whats\s*app(?: number)?\s*(?:is|to|:)?\s*(\+?[\d ]{9,16})/i);
  if (wa) { ops.push({ op: 'setPro', group: 'business', values: { wa: wa[1].trim() } }); say.push('set your WhatsApp number'); }
  if (!ops.length) return { message: 'Without an AI connection I can do simple things: “call my business Mama Pima Bakery”, “make it green”, “dark mode”, “make it a booking site”, “my whatsapp is 0700123456”. For writing all your products and text, the owner needs to connect an AI key.', ops: [] };
  return { message: `Done — I ${say.join(', ')}.`, ops };
}

export function localAssistant(prompt: string, cfg: SiteConfig): { message: string; ops: Op[] } {
  if (cfg.kind === 'pro') return proLocalAssistant(prompt.trim());
  const text = prompt.trim();
  const q = text.toLowerCase();
  const ops: Op[] = [];
  const say: string[] = [];
  const hero = cfg.sections.find((s) => s.type === 'hero');
  const quoted = (m: RegExpMatchArray | null) => (m ? m[1].trim().replace(/^["“']|["”']$/g, '') : '');

  const name = quoted(q.match(/(?:rename (?:it|the site|my site)(?: to)?|call (?:it|the site|my (?:site|business|shop))|(?:business|company|site|shop) name (?:is|to)|my (?:business|company|shop|site) is(?: called)?)\s+["“]?([^"”.,\n]{2,40})/i) && text.match(/(?:rename (?:it|the site|my site)(?: to)?|call (?:it|the site|my (?:site|business|shop))|(?:business|company|site|shop) name (?:is|to)|my (?:business|company|shop|site) is(?: called)?)\s+["“]?([^"”.,\n]{2,40})/i));
  if (name) { ops.push({ op: 'setBrand', values: { name } }); say.push(`named the site “${name}”`); }

  const head = text.match(/(?:change|set|make|update)\s+(?:the\s+)?(?:headline|main title|hero title|title)\s+(?:to|as)\s+["“]?(.{3,120}?)["”]?\s*$/i);
  if (head && hero) { ops.push({ op: 'setSection', id: hero.id, values: { title: head[1] } }); say.push('updated the headline'); }
  const sub = text.match(/(?:change|set|make|update)\s+(?:the\s+)?(?:sub-?headline|subtitle|tagline|slogan)\s+(?:to|as)\s+["“]?(.{3,300}?)["”]?\s*$/i);
  if (sub && hero) { ops.push({ op: 'setSection', id: hero.id, values: { subtitle: sub[1] } }); say.push('updated the sub-headline'); }

  if (/\b(dark|midnight)\b.*\b(mode|theme|look)?|\bdark mode\b/.test(q) && !/\blight\b/.test(q)) { ops.push({ op: 'applyPalette', id: 'midnight' }); say.push('switched to a dark theme'); }
  else if (/\blight (mode|theme)\b/.test(q)) { ops.push({ op: 'applyPalette', id: 'ocean' }); say.push('switched to a light theme'); }
  else {
    const c = q.match(/\b(blue|ocean|orange|sunset|green|forest|purple|violet|royal|brown|coffee|black|mono|minimal|neon|red|pink|yellow|teal)\b/);
    if (c && /\b(colou?r|theme|make it|palette|look|style)\b/.test(q)) {
      const m = COLOURS[c[1]];
      ops.push(m.id ? { op: 'applyPalette', id: m.id } : { op: 'setTheme', values: m.values });
      say.push(`used a ${c[1]} colour theme`);
    }
  }
  const font = q.match(/\b(modern|elegant|tech|friendly|bold|classic|system)\b\s*(?:font|fonts|typography)|(?:font|fonts|typography)\s*(?:to|:)?\s*(modern|elegant|tech|friendly|bold|classic|system)\b/);
  if (font) { const id = font[1] || font[2]; if (FONT_PAIRS.some((f) => f.id === id)) { ops.push({ op: 'setTheme', values: { fontPair: id } }); say.push(`switched to the ${id} fonts`); } }
  if (/\b(square|sharp)\b.*\bcorners?\b/.test(q)) { ops.push({ op: 'setTheme', values: { radius: 'none' } }); say.push('made corners square'); }
  else if (/\b(round(ed)?|soft)\b.*\b(corners?|buttons?|edges?)\b|\bbuttons?\b.*\bround(ed)?\b|\bpill\b/.test(q)) { ops.push({ op: 'setTheme', values: { radius: /pill/.test(q) ? 'pill' : 'lg' } }); say.push('rounded the corners'); }
  if (/\b(turn off|disable|no|remove|stop)\b.*\banimations?\b/.test(q)) { ops.push({ op: 'setTheme', values: { animations: false } }); say.push('turned animations off'); }
  else if (/\b(turn on|enable|add)\b.*\banimations?\b/.test(q)) { ops.push({ op: 'setTheme', values: { animations: true } }); say.push('turned animations on'); }

  const rep = text.match(/\b(?:replace|change)\s+["“']?(.{2,60}?)["”']?\s+(?:with|to|by)\s+["“']?(.{1,80}?)["”']?\s*(?:everywhere|on (?:the|my) (?:site|page|website))?\s*$/i);
  if (rep && !/\b(headline|title|colou?r|theme|font|e-?mail|address|location|phone|whatsapp|number|name)\b/i.test(rep[1])) { ops.push({ op: 'replaceText', find: rep[1], replace: rep[2] }); say.push(`replaced “${rep[1]}” with “${rep[2]}” everywhere`); }
  const secType = (s: string) => NAME_TO_TYPE.find(([re]) => re.test(s))?.[1];
  const add = q.match(/\b(?:add|insert|create|include)\b\s+(?:a|an|the|some)?\s*([a-z /]+?)\s*(?:section|block|area)?\s*$/);
  if (add && secType(add[1])) { ops.push({ op: 'addSection', type: secType(add[1]) }); say.push(`added a ${secType(add[1])} section`); }
  const rem = q.match(/\b(?:remove|delete|get rid of)\b\s+(?:the\s+)?([a-z /]+?)\s*(?:section|block|area)?\s*$/);
  if (rem && secType(rem[1]) && !add) { ops.push({ op: 'removeSection', type: secType(rem[1]) }); say.push(`removed the ${secType(rem[1])} section`); }
  const hide = q.match(/\b(hide|show)\b\s+(?:the\s+)?([a-z /]+?)\s*(?:section|block|area)?\s*$/);
  if (hide && secType(hide[2])) { ops.push({ op: 'toggleSection', type: secType(hide[2]), visible: hide[1] === 'show' }); say.push(`${hide[1] === 'show' ? 'showed' : 'hid'} the ${secType(hide[2])} section`); }

  // Contact details: "set whatsapp to 0752225156", "add my phone number 0752225156", "change email to a@b.com", "change address to ..."
  const contactSec = cfg.sections.find((s) => s.type === 'contact');
  const digits = (v: string) => v.replace(/[^\d+]/g, '');
  const ph = text.match(/\b(whatsapp|phone|mobile|call|tel(?:ephone)?)\b[^\d+]{0,30}(\+?[\d][\d ()-]{6,18})/i);
  if (ph && contactSec) {
    const d = digits(ph[2]); const wa = /whatsapp/i.test(ph[1]);
    const intl = d.startsWith('+') ? d.slice(1) : d.startsWith('0') ? '256' + d.slice(1) : d;
    if (d.replace(/\D/g, '').length >= 7) { ops.push({ op: 'setSection', id: contactSec.id, values: wa ? { whatsapp: intl.replace(/\D/g, ''), phone: ph[2].trim() } : { phone: ph[2].trim() } }); say.push(wa ? 'set the WhatsApp number' : 'set the phone number'); }
  }
  const em = text.match(/\b(?:email|e-mail)\b[^@\n]{0,25}?([\w.+-]+@[\w-]+\.[\w.-]+)/i);
  if (em && contactSec) { ops.push({ op: 'setSection', id: contactSec.id, values: { email: em[1] } }); say.push('set the email address'); }
  const ad2 = text.match(/\b(?:address|location)\s+(?:is|to|as)\s+["“]?(.{3,120}?)["”]?\s*$/i);
  if (ad2 && contactSec) { ops.push({ op: 'setSection', id: contactSec.id, values: { address: ad2[1] } }); say.push('set the address'); }
  // Moving sections: "move the services up", "move pricing to the top", "move gallery down"
  const mv = q.match(/\bmove\b\s+(?:the\s+)?([a-z /]+?)\s*(?:section|block|area)?\s+(up|down|to the top|to the bottom|higher|lower)\b/);
  if (mv && secType(mv[1])) {
    const t = secType(mv[1]) as SectionType; const bodyS = cfg.sections.filter((x) => x.type !== 'navbar' && x.type !== 'footer'); const i = bodyS.findIndex((x) => x.type === t);
    if (i >= 0) { const to = /top/.test(mv[2]) ? 0 : /bottom/.test(mv[2]) ? bodyS.length - 1 : /up|higher/.test(mv[2]) ? i - 1 : i + 1; ops.push({ op: 'moveSection', type: t, toIndex: Math.max(0, Math.min(bodyS.length - 1, to)) }); say.push(`moved the ${t} section ${/top|up|higher/.test(mv[2]) ? 'up' : 'down'}`); }
  }
  // Honest answers for blocks and changes the simple editor cannot make.
  if (!ops.length) {
    if (/\b(remove|delete|hide)\b.*\b(footer|navbar|nav bar|menu bar|navigation)\b/.test(q)) return { message: 'The top bar and the footer are fixed parts of every site, so they cannot be removed. You can change their text and links in their own settings.', ops: [] };
    if (/\b(map|video|blog|shop|store|newsletter|booking|booking form|calendar|chat|live chat|login|payment|checkout)\b/.test(q) && /\b(add|insert|create|include|want|need|put)\b/.test(q)) {
      if (/\b(map)\b/.test(q)) return { message: 'A map goes inside the **Contact** section: open it and paste a Google Maps embed link into the map field. Say “add a contact section” if you do not have one yet.', ops: [] };
      if (/\b(booking|calendar)\b/.test(q)) return { message: 'There is no booking calendar block yet. The **Contact** form works well for booking requests: ask visitors to include the date and service. Say “add a contact section” to add it.', ops: [] };
      if (/\b(shop|store|payment|checkout|login)\b/.test(q)) return { message: 'Online payments, shops and logins need a full web app, which the owner builds separately. This builder makes information sites. For a shop, add **pricing** and a **WhatsApp** contact so customers can order by message.', ops: [] };
      return { message: 'That block is not in the builder yet. Available blocks: hero, about, services, stats, gallery, reviews, pricing, team, FAQ, banner, text, custom HTML and contact. Tell me which one you want.', ops: [] };
    }
  }

  if (!ops.length) {
    return {
      message: 'I can do simple changes without an AI connection — for example: “make it green”, “dark mode”, “add a FAQ section”, “remove the gallery”, “hide the team section”, “change the headline to Fresh bread daily”, “call my business Mama Pima Bakery”, “elegant fonts”, “square corners”. For writing whole pages, translating, or reading uploaded documents, the owner needs to connect an AI key (see AI_* settings).',
      ops: [],
    };
  }
  return { message: `Done — I ${say.join(', ')}.`, ops };
}
