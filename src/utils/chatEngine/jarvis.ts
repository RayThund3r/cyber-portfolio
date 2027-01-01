// src/utils/chatEngine/jarvis.ts
//
// "Make me a poster for my salon with a gold look, add a star, export as PDF". Turns what the visitor TYPED into small validated
// actions for the design studio or the website builder (see lib/jarvis/bus.ts). Pure and deterministic: no model output can ever
// trigger an action. Every value (format, look, palette, font, icon, shape, colour) is checked against the studio's own lists.

import { FONTS, FORMATS, ICONS, LOOKS, PALETTES } from '@/lib/designStudio/model';
import type { JarvisAction, JarvisTarget } from '@/lib/jarvis/bus';
import { actionsFor, describeSpec, richness, specFromPrompt } from '@/lib/designStudio/promptDesign';

export interface JarvisPlan { target: JarvisTarget; path: string; actions: JarvisAction[]; reply: string; label: string }
export interface JarvisCtx { pathname?: string }

const QUESTION = /^(how|what|why|when|where|which|who|whats|hows|can i|can you tell|do you|does|is it|are you|should i|could you explain)\b/;
const COLOURS: Record<string, string> = { red: '#e11d48', orange: '#f97316', yellow: '#facc15', gold: '#d4a017', green: '#16a34a', lime: '#84cc16', teal: '#0d9488', cyan: '#06b6d4', blue: '#2563eb', navy: '#0b1f4d', purple: '#7c3aed', violet: '#8b5cf6', pink: '#ec4899', magenta: '#d946ef', brown: '#78350f', black: '#0a0a0a', white: '#ffffff', grey: '#6b7280', gray: '#6b7280', cream: '#f5efe0', maroon: '#7f1d1d' };
const COLOUR_RE = new RegExp(`\\b(${Object.keys(COLOURS).join('|')})\\b`);
const HEX = /#([0-9a-f]{6}|[0-9a-f]{3})\b/i;
const colourIn = (s: string): string | null => { const h = s.match(HEX); if (h) return h[0].length === 4 ? '#' + [...h[1]].map((c) => c + c).join('') : h[0]; const c = s.match(COLOUR_RE); return c ? COLOURS[c[1]] : null; };

const FORMAT_WORDS: [RegExp, string][] = [
  [/\b(instagram|insta|facebook|social|square)\b.*\b(post)\b|\b(post|square)\b/, 'post'], [/\b(story|stories|reel|status|tiktok)\b/, 'story'], [/\b(poster)\b/, 'poster'], [/\b(flyer|flier|leaflet|handbill|letterhead|invitation|invite|brochure)\b/, 'flyer'],
  [/\b(banner|cover|header|facebook cover|linkedin)\b/, 'banner'], [/\b(thumbnail|thumb|youtube)\b/, 'thumb'], [/\b(business card|visiting card|id card|menu card|card)\b/, 'card'], [/\b(logo|emblem|badge logo)\b/, 'logo'],
];
const LOOK_WORDS: [RegExp, string][] = [
  [/\b(sale|discount|offer|special)\b/, 'sale'], [/\b(menu|price list|prices)\b/, 'menu'], [/\bbadge\b/, 'badge'], [/\b(event|party|concert|launch|invitation|invite|wedding|birthday|graduation|church|funeral)\b/, 'event'], [/\bquote\b/, 'quote'],
  [/\b(promo|promotion|advert|ad)\b/, 'promo'], [/\b(hiring|vacancy|job|we are hiring|recruit)\b/, 'hiring'], [/\b(stamp|seal)\b/, 'stamp'], [/\b(review|testimonial)\b/, 'review'], [/\b(repair|fix)\b/, 'repair'],
  [/\b(photo|picture|image)\b/, 'photo'], [/\b(split)\b/, 'split'], [/\b(circle)\b/, 'circle'], [/\b(clean|simple|minimal|letterhead|retro|vintage|classic)\b/, 'clean'],
];
const SHAPES: [RegExp, string][] = [[/\bstars?\b/, 'star'], [/\b(burst|starburst|sticker)\b/, 'burst'], [/\b(circle|round shape|dot)\b/, 'ellipse'], [/\b(rounded (square|box|rectangle)|rounded)\b/, 'round'], [/\b(square|box|rectangle|block)\b/, 'rect'], [/\btriangle\b/, 'triangle'], [/\bhexagon\b/, 'hexagon'], [/\bpentagon\b/, 'pentagon'], [/\bdiamond\b/, 'diamond'], [/\b(line|divider|rule)\b/, 'line'], [/\b(button|pill)\b/, 'pill']];
const ICON_ALIASES: Record<string, string> = { telephone: 'phone', call: 'phone', mobile: 'mobile', phone: 'phone', email: 'mail', envelope: 'mail', location: 'pin', map: 'pin', love: 'heart', like: 'thumb', flash: 'bolt', lightning: 'bolt', money: 'tag', discount: 'percent', house: 'home', web: 'globe', internet: 'globe', time: 'clock', gift: 'gift', trophy: 'trophy', crown: 'crown', fire: 'fire', rocket: 'rocket', tool: 'wrench', spanner: 'wrench', computer: 'laptop' };

/** "add text Grand Opening", "add my phone number 0752225156 as text", "write: Open daily 8am". */
const unquotedText = (c: string): string | null => {
  const m = c.match(/\b(?:add|put|insert|write|type|include)\s+(?:in\s+)?(?:a\s+|the\s+|some\s+)?(?:text|words?|headline|title|caption|line|label)\s*(?:saying|that says|which says|reading|of|:|-)?\s+(.{2,100}?)\s*$/i)
    || c.match(/\b(?:add|put|insert|write|type|include)\s+(?:my\s+|our\s+|the\s+)?((?:phone|whatsapp|mobile|contact)\s+(?:number\s+)?[+()\d][\d +()-]{5,20}|e-?mail\s+\S+@\S+|(?:address|location)\s+.{3,60}?|website\s+\S+\.\S+)\s*(?:as\s+(?:a\s+)?text|on it|to it)?\s*$/i);
  if (!m) return null; const t = m[1].replace(/\s+as\s+(?:a\s+)?text$/i, '').replace(/^(?:phone|whatsapp|mobile|contact)\s+(?:number\s+)?/i, '').trim(); return t.length >= 2 ? t : null;
};
const unq = (s: string) => s.replace(/^["“'‘]+|["”'’]+$/g, '').trim();
const quoted = (raw: string): string | null => { const m = raw.match(/["“]([^"”]{1,120})["”]/) || raw.match(/(?:^|[\s(])'([^']{2,120})'(?=$|[\s.,!?)])/) || raw.match(/\b(?:saying|that says|says|reads|with the words|with text|text|titled|called|named|:)\s+(.{2,100}?)\s*$/i); return m ? unq(m[1]) : null; };
const fontIn = (q: string): string | null => {
  for (const [k, f] of Object.entries(FONTS)) { const n = f.name.toLowerCase(); if (n.length > 2 && new RegExp(`\\b${n.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}\\b`).test(q)) return k; }
  return null;
};

/** Which kind of studio words does this clause carry? Used only to decide whether the message is about the studio at all. */
const STUDIO_NOUN = /\b(poster|flyer|flier|banner|logo|thumbnail|business card|visiting card|instagram post|social post|story|canvas|studio|design|artwork|layer|headline|background|font)\b/;
const EDIT_VERB = /\b(make|create|design|add|put|insert|draw|change|set|turn|use|apply|export|download|save|undo|redo|delete|remove|duplicate|copy|align|centre|center|curve|arch|bigger|larger|smaller|shrink|enlarge|rename|start|new|clear|write|type|switch|colou?r|paint|fill|flip|rotate|lock|replace)\b/;

function formatOf(q: string): string | null { for (const [re, id] of FORMAT_WORDS) if (re.test(q) && FORMATS.some((f) => f.id === id)) return id; return null; }
function lookOf(q: string): string | null { for (const [re, id] of LOOK_WORDS) if (re.test(q) && LOOKS.some((l) => l.id === id)) return id; return null; }
function paletteOf(q: string): string | null { const m = q.match(new RegExp(`\\b(${PALETTES.map((p) => p.id).join('|')})\\b(?:\\s+(?:palette|colou?rs?|theme|look|style))?`)); return m && /\b(palette|colou?rs?|theme|scheme)\b/.test(q) ? m[1] : null; }

/** One clause of the request -> zero or more actions plus a phrase for the reply. */
function clause(c: string, raw: string): { a: JarvisAction; say: string }[] {
  const q = c.toLowerCase().trim(); const out: { a: JarvisAction; say: string }[] = []; if (!q) return out;
  const push = (a: JarvisAction, say: string) => out.push({ a, say });

  if (/^(undo|go back|take that back|revert)\b|\bundo (that|it|the last)\b/.test(q)) return [{ a: { do: 'undo' }, say: 'undid the last change' }];
  if (/^redo\b|\bredo (that|it)\b/.test(q)) return [{ a: { do: 'redo' }, say: 'redid it' }];

  const exp = q.match(/\b(export|download|save|give me|get)\b.*\b(png|jpe?g|svg|pdf)\b|\b(png|jpe?g|svg|pdf)\b.*\b(export|download)\b/);
  if (exp) { const t = (exp[2] || exp[3]).replace('jpg', 'jpeg') as string; push({ do: 'export', type: t }, `started the ${t === 'jpeg' ? 'JPG' : t.toUpperCase()} download`); return out; }

  if (/\b(delete|remove|get rid of|trash)\b.*\b(it|this|that|selected|selection|layer|item|element)\b|^(delete|remove)$/.test(q) && !/\bbackground\b/.test(q)) return [{ a: { do: 'delete' }, say: 'deleted the selected item' }];
  if (/\b(duplicate|copy|clone)\b.*\b(it|this|that|selected|layer|item|element)?\b/.test(q) && /^(duplicate|copy|clone|make a copy)/.test(q)) return [{ a: { do: 'duplicate' }, say: 'duplicated it' }];
  if (/\b(clear|empty|wipe|delete|remove|erase|start over|reset)\b.*\b(canvas|design|everything|all of it|the lot|the whole (design|thing))\b|^start over$/.test(q)) return [{ a: { do: 'clear' }, say: 'cleared the canvas (undo brings it back)' }];

  // Starting a design: "make a poster", "create a sale flyer for my salon", "design a logo"
  if (/^(?:(?:please|pls|jarvis|hey|ok|okay|just|now|then|also|can you|could you|would you|will you|i want you to|i need you to|i want to|i wanna|i need to|i'd like to|id like to|let's|lets|go ahead and)[\s,]+)*(?:make|create|design|start|build|prepare|whip up|generate|draft)\b/.test(q) && (/\b(a|an|me|my|new|some|the)\b/.test(q) || !!formatOf(q)) && !/\b(website|web ?site|webpage|landing page|app)\b/.test(q) && !/\b(t-?shirts?|mugs?|hoodies?|stickers?|billboards?|sign ?boards?|packaging|uniforms?|caps?|banners? stands?|roll-?ups?)\b/.test(q)) {
    const f = formatOf(q), l = lookOf(q);
    if (f || (l && STUDIO_NOUN.test(q)) || /\b(design|artwork)\b/.test(q)) {
      push({ do: 'new', format: f || 'post', look: l || 'clean' }, `started a ${FORMATS.find((x) => x.id === (f || 'post'))?.name?.toLowerCase() || 'design'}${l ? ` with the ${LOOKS.find((x) => x.id === l)?.name?.toLowerCase()} look` : ''}`);
      const pal = paletteOf(q) || (q.match(/\b(in|with|using)\s+([a-z]+)\s+(?:colou?rs?|theme|palette)\b/)?.[2] ?? null) || (q.match(new RegExp(`\\b(?:in|with|using)\\s+(${PALETTES.map((x) => x.id).join('|')})\\b`))?.[1] ?? null); if (pal && PALETTES.some((p) => p.id === pal)) push({ do: 'palette', id: pal }, `used the ${pal} colours`);
      const t = quoted(raw); if (t) push({ do: 'headline', text: t }, `set the headline to "${t}"`);
      else { const fo = raw.match(/\bfor\s+(?:my\s+|our\s+|the\s+)?([A-Za-z0-9&' ]{2,40}?)(?:\s+(?:with|in|using|and|saying)\b|[.,!?]|$)/); if (fo && !/^(me|us|a|an|my|our)$/i.test(fo[1].trim())) { const nmT = fo[1].trim().replace(/(^|\s)\w/g, (m) => m.toUpperCase()); push({ do: 'headline', text: nmT }, `set the headline to "${nmT}"`); }; }
      return out;
    }
  }

  const head = raw.match(/\b(?:change|set|make|update|edit)\s+(?:the\s+)?(?:headline|main (?:title|text)|title|heading|big text)\s+(?:to|as|into)\s+["“']?(.{1,100}?)["”']?\s*$/i);
  if (head) return [{ a: { do: 'headline', text: head[1] }, say: `changed the headline to "${head[1]}"` }];
  const subl = raw.match(/\b(?:change|set|make|update|edit)\s+(?:the\s+)?(?:sub-?(?:title|headline|heading)|supporting (?:line|text)|tagline|small text)\s+(?:to|as|into)\s+["“']?(.{1,140}?)["”']?\s*$/i);
  if (subl) return [{ a: { do: 'subline', text: subl[1] }, say: `changed the supporting line to "${subl[1]}"` }];
  const nm = raw.match(/\b(?:rename|call|name)\s+(?:the\s+|this\s+|my\s+)?(?:design|project|file|artwork)\s+(?:to\s+|as\s+)?["“']?(.{1,50}?)["”']?\s*$/i);
  if (nm) return [{ a: { do: 'title', text: nm[1] }, say: `named the design "${nm[1]}"` }];

  const ad = /\b(add|put|insert|place|write|type|include|drop)\b/.test(q);
  if (ad && /\b(text|words?|headline|title|heading|caption|label|line|slogan|tagline|note)\b|\bwrite\b/.test(q)) {
    let t = quoted(raw) || unquotedText(c); let tcol: string | null = null;
    if (t) { const cm = t.match(new RegExp(`^(.{2,}?)\\s+in\\s+(${Object.keys(COLOURS).join('|')})$`, 'i')); if (cm && !/["“]/.test(raw)) { t = cm[1]; tcol = COLOURS[cm[2].toLowerCase()]; } }
    if (t) { const big = /\b(headline|title|heading|big|large)\b/.test(q); push({ do: 'text', text: t, size: big ? 'big' : /\b(small|tiny|caption|fine print)\b/.test(q) ? 'small' : 'mid' }, `added the words "${t}"`); if (tcol) push({ do: 'color', hex: tcol }, 'coloured it'); return out; }
  }
  if (ad && /\b(icon|symbol|emoji)\b|\b(add|put)\s+(?:a|an)\s+(\w+)\s+icon\b/.test(q)) {
    const word = Object.keys({ ...ICONS, ...ICON_ALIASES }).find((k) => new RegExp(`\\b${k}\\b`).test(q));
    if (word) { const key = ICONS[word] ? word : ICON_ALIASES[word]; if (ICONS[key]) return [{ a: { do: 'icon', name: key }, say: `added a ${ICONS[key].name.toLowerCase()} icon` }]; }
  }
  if (ad) {
    for (const [re, kind] of SHAPES) if (re.test(q) && !/\b(text|icon|photo|picture)\b/.test(q)) { const col = colourIn(q); push({ do: 'shape', kind }, `added a ${kind === 'ellipse' ? 'circle' : kind === 'rect' ? 'square' : kind}`); if (col) push({ do: 'color', hex: col }, 'coloured it'); return out; }
    const word = Object.keys({ ...ICONS, ...ICON_ALIASES }).find((k) => new RegExp(`\\b${k}\\b`).test(q)); if (word && !/\b(text|photo|picture)\b/.test(q)) { const key = ICONS[word] ? word : ICON_ALIASES[word]; if (ICONS[key]) return [{ a: { do: 'icon', name: key }, say: `added a ${ICONS[key].name.toLowerCase()} icon` }]; }
  }

  if (/\btransparent (background|bg)\b|\b(background|bg)\b.*\btransparent\b/.test(q)) return [{ a: { do: 'transparent', on: !/\b(not|no|stop|remove|turn off)\b/.test(q) }, say: 'made the background transparent' }];
  if (/\b(background|bg|backdrop)\b/.test(q)) {
    const col = colourIn(q); const st = q.match(/\b(dots|grid|stripes|gradient|fade|plain|solid)\b/);
    if (col) push({ do: 'bg', hex: col }, `set the background to ${q.match(COLOUR_RE)?.[1] || col}`);
    if (st) push({ do: 'bgstyle', style: st[1] === 'fade' ? 'gradient' : st[1] === 'plain' ? 'solid' : st[1] }, `used a ${st[1]} background`);
    if (out.length) return out;
  }

  const pal = paletteOf(q); if (pal && /\b(use|apply|switch|change|set|try|go|make)\b/.test(q)) return [{ a: { do: 'palette', id: pal }, say: `switched to the ${pal} colours` }];
  const lk = /\b(look|style|template|layout)\b/.test(q) ? lookOf(q) : null; if (lk && /\b(use|apply|switch|change|try|go|set|make)\b/.test(q)) return [{ a: { do: 'look', id: lk }, say: `applied the ${lk} look` }];

  if (/\b(font|typeface|lettering)\b/.test(q) || (/\b(use|set|switch|change|make)\b/.test(q) && fontIn(q) && /\b(text|words|headline|it|everything)\b/.test(q))) {
    const k = fontIn(q); if (k) return [{ a: { do: 'font', key: k, all: /\b(all|every|everything|whole)\b/.test(q) }, say: `set the font to ${FONTS[k].name}` }];
  }
  if (/\b(curve|curved|arch|arc|bend|circular)\b/.test(q)) { const down = /\b(down|under|smile|bottom)\b/.test(q); const off = /\b(straight|flat|no curve|uncurve|normal)\b/.test(q); return [{ a: { do: 'curve', n: off ? 0 : down ? -60 : 60 }, say: off ? 'straightened the text' : 'curved the text' }]; }
  if (/\b(bigger|larger|enlarge|increase|grow|scale up)\b/.test(q)) return [{ a: { do: 'size', dir: 1 }, say: 'made it bigger' }];
  if (/\b(smaller|shrink|reduce|decrease|scale down|tinier)\b/.test(q)) return [{ a: { do: 'size', dir: -1 }, say: 'made it smaller' }];
  if (/\b(bold|italic|underline|shadow|outline|uppercase|caps)\b/.test(q) && /\b(make|add|turn|set|put)\b/.test(q)) { const w = q.match(/\b(bold|italic|underline|shadow|outline|uppercase|caps)\b/)![1]; return [{ a: { do: 'style', what: w === 'uppercase' ? 'caps' : w }, say: `toggled ${w}` }]; }
  if (/^(?:please\s+)?(?:centre|center|middle)\s+(?:it|this|that|the (?:text|title|headline|logo|shape|item))\b/.test(q)) return [{ a: { do: 'align', how: 'centre' }, say: 'centred it' }];
  if (/\b(dashed|dotted)\b/.test(q) && /\b(make|add|use|set|turn|border|line|outline|stroke)\b/.test(q)) { const st = /dotted/.test(q) ? 'dotted' : 'dashed'; return [{ a: { do: 'dash', style: st }, say: `made it ${st}` }]; }
  if (/\b(solid)\b/.test(q) && /\b(line|border|outline|stroke)\b/.test(q)) return [{ a: { do: 'dash', style: 'solid' }, say: 'made the line solid' }];
  const al = q.match(/\b(?:align|move|put|push|place|send)\b.*\b(left|right|cent(?:er|re)|middle|top|bottom)\b/); if (al) return [{ a: { do: 'align', how: al[1] === 'center' || al[1] === 'centre' ? 'centre' : al[1] }, say: `moved it to the ${al[1]}` }];
  if (/\b(front|forward|on top)\b/.test(q) && /\b(bring|move|put|send)\b/.test(q)) return [{ a: { do: 'order', dir: 1 }, say: 'brought it forward' }];
  if (/\b(back|behind|backward)\b/.test(q) && /\b(send|move|put)\b/.test(q)) return [{ a: { do: 'order', dir: -1 }, say: 'sent it back' }];
  if (/\bflip\b/.test(q)) return [{ a: { do: 'flip', axis: /vertical|upside/.test(q) ? 'y' : 'x' }, say: 'flipped it' }];
  if (/\b(rotate|turn|tilt)\b.*\d{1,3}/.test(q)) { const mm = q.match(/(-|minus\s+)?\b(\d{1,3})\b/)!; const n = Math.min(180, parseInt(mm[2], 10)) * (mm[1] || /\b(left|anti-?clockwise|counter)\b/.test(q) ? -1 : 1); return [{ a: { do: 'rotate', deg: n }, say: `rotated it ${Math.abs(n)} degrees${n < 0 ? ' to the left' : ''}` }]; }
  const col = colourIn(q);
  if (col && /\b(make|turn|colou?r|paint|fill|change|set)\b/.test(q) && !/\bbackground\b/.test(q)) return [{ a: { do: 'color', hex: col }, say: `coloured it ${q.match(COLOUR_RE)?.[1] || col}` }];
  return out;
}

const TYPOS: [RegExp, string][] = [[/\b(postr|poster?s|postar|poste|pster)\b/gi, 'poster'], [/\b(saloon|saloons)\b/gi, 'salon'], [/\bmak\b/gi, 'make'], [/\b(flyer?s|flier|fliers|flyr)\b/gi, 'flyer'], [/\b(logoo|lgo|logos)\b/gi, 'logo'], [/\b(desing|desgin|dsign)\b/gi, 'design'], [/\b(exprot|exoprt|expot)\b/gi, 'export']];
export const fixTypos = (s: string) => TYPOS.reduce((t, [re, to]) => t.replace(re, to), s);

/** Splits "make a poster, add a star and export as pdf" into clauses (never inside quotes). */
function clauses(raw: string): string[] {
  const parts: string[] = []; let cur = '', quote = false;
  const t = raw.replace(/\s+/g, ' ').trim();
  for (let i = 0; i < t.length; i++) {
    const ch = t[i]; if (ch === '"' || ch === '“' || ch === '”') quote = !quote;
    if (!quote && (ch === ',' || ch === ';' || ch === '.' && /\s/.test(t[i + 1] || ' '))) { parts.push(cur); cur = ''; continue; }
    if (!quote && /^\s(?:and then|then|and also|and|also|plus|after that)\s/i.test(t.slice(i, i + 16)) ) { parts.push(cur); cur = ''; i += t.slice(i).match(/^\s(?:and then|then|and also|and|also|plus|after that)\s/i)![0].length - 1; continue; }
    cur += ch;
  }
  parts.push(cur); return parts.map((p) => p.trim()).filter(Boolean);
}

/** Page helpers inside an open studio: rulers, margins, bleed, safe area, centre lines, columns, grid, snapping, a page border, and the Simple or Full view. */
export function planPage(q: string): JarvisPlan | null {
  if (!q || q.length > 160 || /\?/.test(q) || QUESTION.test(q)) return null;
  const body = q.replace(/^(?:(?:please|pls|jarvis|hey|ok|okay|can you|could you|would you|will you|i want you to|i need you to|i want|i need|i'd like|id like|let's|lets|just|now)[\s,]+)+/, '').replace(/[.!]+$/, '').trim();
  const mk = (actions: JarvisAction[], reply: string): JarvisPlan => ({ target: 'studio', path: '/art/studio', actions, reply, label: 'DESIGN STUDIO' });
  const off = /^(?:turn off|switch off|hide|remove|disable|stop showing|get rid of|clear|delete|take off|no more|without)\b/.test(body);
  const on = !off && (/^(?:turn on|switch on|show|enable|add|display|give me|use|put|set|start|bring up|i want|with)\b/.test(body) || /^snap\b|^\d{1,2}\s+columns?\b/.test(body));
  if (/\b(?:simple|compact|basic|essential|minimal)\b.*\b(?:view|mode|tools|studio|layout|panel)\b|^(?:simplify|simplify the studio)$/.test(body)) return mk([{ do: 'view', mode: 'compact' }], 'Switched to the Simple view. It keeps only the essentials.');
  if (/\b(?:full|complete|advanced|pro|everything|all)\b.*\b(?:view|mode|tools|features)\b|^show (?:me )?everything$/.test(body)) return mk([{ do: 'view', mode: 'full' }], 'Switched to the Full view with every tool.');
  // ---- effects, finish, text case, photo adjustments and guide lock (the second studio phase) ----
  const pct = body.match(/\b(\d{1,3})\s*(?:%|percent)/); const amount = pct ? Math.max(1, Math.min(100, Number(pct[1]))) : null;
  if (/\bvignette\b|\bdarker (?:corners|edges)\b/.test(body)) return mk([{ do: 'finish', what: 'vignette', n: off ? 0 : (amount ?? 45) }], off ? 'Removed the vignette.' : `Added a vignette (${amount ?? 45}%). Fine-tune it in the Colours tab under Finish.`);
  if ((/\bfilm grain\b/.test(body) || (/\bgrain\b|\bnoise (?:effect|texture|overlay)\b/.test(body) && !/\b(?:photo|image|pic)\b/.test(body)))) return mk([{ do: 'finish', what: 'grain', n: off ? 0 : (amount ?? 40) }], off ? 'Removed the film grain.' : `Added film grain (${amount ?? 40}%). Fine-tune it in the Colours tab under Finish.`);
  const caseWord = /\b(?:lower ?case|all (?:small|lower)|small letters)\b/.test(body) ? 'lower' : /\btitle ?case\b|\b(?:capitali[sz]e|start) (?:each|every|all) words?\b|\bcapitali[sz]e (?:it|the (?:text|words|title|headline))\b/.test(body) ? 'title' : /\bsentence ?case\b/.test(body) ? 'sentence' : '';
  if (caseWord) return mk([{ do: 'case', how: caseWord }], `Changed the letters to ${caseWord === 'lower' ? 'all small' : caseWord === 'title' ? 'Each Word Starts Big' : 'Sentence case'}.`);
  const bm = body.match(/\b(?:draw|paint|sketch|write|doodle) with (?:a |the )?(marker|highlighter|neon|dotted|dashed|pen)\b|\b(?:use|pick|switch to|grab|get) (?:a |the )?(marker|highlighter|neon|dotted|dashed) (?:brush|pen|line)\b/);
  if (bm) { const id = bm[1] || bm[2]; return mk([{ do: 'brush', preset: id }], `The ${id} brush is ready. Drag on the design to draw. You can change its size and colour in the Add tab (Full view).`); }
  if (/\b(?:clear|remove|reset|delete|wipe) (?:the |my |this )?(?:hand[- ]?painted |painted |layer )?mask\b/.test(body)) return mk([{ do: 'mask', what: 'clear' }], 'Cleared the painted mask.');
  if (/\bundo (?:the )?(?:last )?(?:mask )?stroke\b/.test(body) && /\bmask\b/.test(body)) return mk([{ do: 'mask', what: 'undo' }], 'Undid the last mask stroke.');
  if (/\b(?:paint|draw|make|add|start|hand[- ]?paint)\w* (?:a |the |my )?(?:layer |hand[- ]?painted |painted )?mask\b|\bmask (?:it|this|the (?:photo|picture|image)) (?:by hand|manually)\b|\bcut (?:it|this|the (?:photo|picture|image)) out by hand\b/.test(body)) return mk([{ do: 'mask', what: 'start' }], 'Painting is on. Drag over the item to hide parts of it. In the Edit tab under Paint a mask (Full view) you can switch to Bring back, change the brush and undo strokes.');
  if (/\bfade\b|\bsoft edges\b|\bspotlight\b|\bfeather\w*\b|\bmelt\b/.test(body) && !/\b(?:photo|picture|image) (?:fade|faded)\b|\bfaded look\b/.test(body)) {
    const dir = /\bright\b/.test(body) ? 'right' : /\bleft\b/.test(body) ? 'left' : /\b(?:down\w*|bottom|below)\b/.test(body) ? 'down' : /\b(?:up\w*|top|above)\b/.test(body) ? 'up' : /\bspotlight\b/.test(body) ? 'spot' : /\bsoft edges\b|\bfeather\w*\b|\bedges\b/.test(body) ? 'edges' : 'right';
    const nm = { right: 'to the right', left: 'to the left', down: 'downward', up: 'upward', spot: 'into a spotlight', edges: 'at the edges' }[dir];
    return mk([{ do: 'fade', preset: off ? 'none' : dir }], off ? 'Removed the fade.' : `Faded it ${nm}. Fine-tune it in the Edit tab under Fade (Full view).`);
  }
  const bl = body.match(/\b(multiply|screen|overlay|darken|lighten|colou?r[- ]dodge|colou?r[- ]burn|hard[- ]light|soft[- ]light|difference|exclusion|luminosity|hue|saturation)\b(?: blend)?/);
  if (bl && (/\bblend\b/.test(body) || /\b(?:mode|with the (?:background|page))\b/.test(body) || /^(?:set|use|apply|change) /.test(body))) {
    const id = bl[1].replace('colour', 'color').replace(/\s/, '-'); return mk([{ do: 'blend', mode: id }], `Set the blend to ${id.replace('-', ' ')}. Change it any time in the Edit tab under Blend (Full view).`);
  }
  if (/\b(?:shadow|glow)\b/.test(body) && !/\bpage\b/.test(body)) {
    const pr = /\bneon\b/.test(body) ? 'neon' : /\bglow/.test(body) ? 'glow' : /\b(?:hard|sticker|solid)\b/.test(body) ? 'hard' : /\b(?:lift|float|big|deep)\w*\b/.test(body) ? 'lift' : 'soft';
    const nm = { neon: 'neon glow', glow: 'glow', hard: 'hard shadow', lift: 'lifted shadow', soft: 'soft shadow' }[pr];
    return mk([{ do: 'fx', preset: off ? 'none' : pr }], off ? 'Removed the shadow.' : `Gave it a ${nm}. Fine-tune it in the Edit tab under Shadow and glow (Full view).`);
  }
  if (/\b(?:photo|picture|image|pic)\b/.test(body)) {
    if (/\binvert\b|\bnegative\b/.test(body)) return mk([{ do: 'photo', what: 'preset', preset: 'invert' }], 'Inverted the photo.');
    if (/\bauto (?:levels?|contrast|fix|correct\w*)\b|\bfix the (?:levels?|exposure)\b/.test(body)) return mk([{ do: 'photo', what: 'auto' }], 'Set the levels automatically from the photo.');
    if (/\b(?:reset|undo|remove|clear)\b.*\b(?:adjust\w*|edits?|levels?|curves?|looks?)\b/.test(body)) return mk([{ do: 'photo', what: 'reset' }], 'Reset the photo adjustments.');
    const efx = body.match(/\b(pixelat\w*|sharpen\w*|crisp|duotone|two[- ]colou?r|grain\w*|noisy)\b/);
    if (efx) { const w = efx[1]; const id = w.startsWith('pixel') ? 'pixel' : w.startsWith('sharp') || w === 'crisp' ? 'crisp' : w === 'duotone' || w.startsWith('two') ? 'duo' : 'grainy'; return mk([{ do: 'photo', what: 'preset', preset: id }], `Gave the photo a ${id === 'pixel' ? 'pixelated' : id === 'crisp' ? 'sharper' : id === 'duo' ? 'two-colour' : 'grainy'} look. Fine-tune it in Photo adjustments in the Edit tab (Full view).`); }
    const lk = body.match(/\b(punchy|faded|warm(?:er)?|cool(?:er)?|bright(?:er)?|moody|poster(?:ize)?|negative)\b/);
    if (lk) { const id = lk[1].startsWith('warm') ? 'warm' : lk[1].startsWith('cool') ? 'cool' : lk[1].startsWith('bright') ? 'bright' : lk[1].startsWith('poster') ? 'poster' : lk[1] === 'negative' ? 'invert' : lk[1] === 'punchy' ? 'contrast' : lk[1]; return mk([{ do: 'photo', what: 'preset', preset: id }], `Gave the photo a ${lk[1]} look. Open Photo adjustments in the Edit tab (Full view) to fine-tune it.`); }
  }
  if (/^(?:lock|unlock)\b.*\bguides?\b|\b(?:lock|unlock) (?:the )?guide ?lines?\b/.test(body)) { const un = /\bunlock\b/.test(body); return mk([{ do: 'guides', what: 'lock', on: !un }], un ? 'Guide lines can be moved again.' : 'Locked the guide lines. Rulers can still pull out new ones.'); }
  if (!on && !off) return null;
  if (off && /\b(?:all|every|the)?\s*(?:guides?|guide lines|helpers)\b/.test(body) && !/\bborder\b/.test(body)) return mk([{ do: 'guides', what: 'none' }], 'Turned every guide off.');
  const pageWord = /\b(?:page|poster|flyer|design|whole|entire|around|edge|edges|frame|canvas|card)\b/.test(body);
  if (/\b(?:dash(?:ed|y)?|dotted)\b/.test(body) && !pageWord) return null; // "add a dashed border" styles the selected shape, as it always did
  if (/\b(?:border|frame)\b/.test(body) && !/\b(?:to|for)\s+(?:it|this|that|the (?:text|words?|shape|image|photo|picture|logo|item|layer|icon|circle|box))\b|\boutline\b|\bphoto\b/.test(body)) {
    if (off) return mk([{ do: 'border', on: false }], 'Removed the page border.');
    const style = /\bdouble\b/.test(body) ? 'double' : /\bdash/.test(body) ? 'dashed' : /\bdott/.test(body) ? 'dotted' : /\bround/.test(body) ? 'rounded' : /\bcorner/.test(body) ? 'corners' : 'line'; const hex = colourIn(body);
    return mk([{ do: 'border', style, ...(hex ? { hex } : {}) }], `Added a ${style === 'line' ? '' : style + ' '}border around the page. It is locked so it never gets in the way.`);
  }
  const g = (what: string, nm: string, extra: Record<string, unknown> = {}) => mk([{ do: 'guides', what, on: !off, ...extra }], `${off ? 'Hid' : 'Showed'} the ${nm}. Open the Page tab to fine-tune it.`);
  if (/\brulers?\b/.test(body)) return g('rulers', 'rulers');
  if (/\bmargins?\b/.test(body)) return g('margins', 'margins');
  if (/\b(?:bleed|trim (?:lines?|marks?))\b/.test(body)) return g('bleed', 'bleed and trim lines');
  if (/\bsafe (?:area|zone)\b/.test(body)) return g('safe', 'safe area');
  if (/\b(?:centre|center|middle)\s+(?:lines?|guides?)\b/.test(body)) return g('centre', 'centre lines');
  if (/\bsnap(?:ping)?\b/.test(body)) return g('snap', 'snapping');
  const NUM: Record<string, number> = { two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7, eight: 8, nine: 9, ten: 10, twelve: 12 };
  const col = body.match(/\b(\d{1,2}|two|three|four|five|six|seven|eight|nine|ten|twelve)[\s-]+columns?\b/);
  if (col) { const n = NUM[col[1]] ?? Number(col[1]); return n >= 2 && n <= 12 && !off ? g('columns', `${n} columns`, { n }) : null; }
  if (/\bcolumns?\b/.test(body) && off) return g('columns', 'columns');
  if (/\bgrid\b/.test(body) && !/\b(?:background|bg|style|pattern|backdrop|texture)\b/.test(body)) { const n = body.match(/\b(\d{1,3})\s*(?:px|pixels?)\b/); return g('grid', 'grid', n ? { n: Number(n[1]) } : {}); }
  return null;
}

export function planStudio(raw: string, ctx: JarvisCtx = {}): JarvisPlan | null {
  const q = fixTypos(raw.toLowerCase().replace(/\s+/g, ' ').trim());
  if ((ctx.pathname || '').startsWith('/art/studio')) {
    const bare = q.match(/^(?:a |the |use |try |go with |with )?(gradient|dots|grid|stripes|solid|plain)(?: (?:one|background|bg|please|pls))?[.!]*$/);
    if (bare) { const st = bare[1] === 'plain' ? 'solid' : bare[1]; return { target: 'studio', path: '/art/studio', actions: [{ do: 'bgstyle', style: st }], reply: `On it. I used a ${st} background.`, label: 'DESIGN STUDIO' }; }
    const sol = q.match(/^(?:a |the |use |go with )?(?:solid|plain)\s+([a-z]+|#[0-9a-f]{3,6})(?: background| bg)?[.!]*$/); const sc = sol ? colourIn(sol[1]) : null;
    if (sc) return { target: 'studio', path: '/art/studio', actions: [{ do: 'bgstyle', style: 'solid' }, { do: 'bg', hex: sc }], reply: `On it. I set a solid ${sol![1]} background.`, label: 'DESIGN STUDIO' };
  }
  if ((ctx.pathname || '').startsWith('/art/studio')) { const pg = planPage(q); if (pg) return pg; }
  const rep = q.match(/^(?:undo[\s,]*){2,}$/); if (rep && (ctx.pathname || '').startsWith('/art/studio')) { const n = Math.min(10, q.split(/[\s,]+/).filter(Boolean).length); return { target: 'studio', path: '/art/studio', actions: Array.from({ length: n }, () => ({ do: 'undo' })), reply: `Undid the last ${n} changes.`, label: 'DESIGN STUDIO' }; }
  if (!q || q.length > 400 || QUESTION.test(q) || /\?\s*$/.test(q) && !/^(can|could|will|would) you\b/.test(q)) return null;
  const onStudio = (ctx.pathname || '').startsWith('/art/studio');
  if (!EDIT_VERB.test(q) && !/^(?:background|bg)\s+(?:to|is|=)\s+/.test(q)) return null;
  if (/\b(teach|learn|lesson|lessons|course|tutorial|study|explain|guide me|tips?|advice|ideas?|inspiration|examples?|what is|difference between)\b/.test(q)) return null; // asking to be taught, not asking for a design
  if (/^(?:please |pls |can you |could you |hey |ok )*(open|go to|goto|take me|bring me|show me|visit|navigate|launch)\b/.test(q) && !/\b(and|then)\b.*\b(add|make|change|export|set)\b/.test(q)) return null; // that is navigation
  if (!onStudio && !STUDIO_NOUN.test(q)) return null;
  if (/\b(website|web ?site|webpage|landing page|online (shop|store))\b/.test(q) && !onStudio) return null; // that is the site-builder conversation
  const stripped = raw.replace(/^(?:hey|hi|ok|okay|please|pls|jarvis|can you|could you|would you|will you|i want you to|i need you to|i want to|i'd like to|id like to|let's|lets)[\s,]+/i, '').replace(/^(?:please|pls)\s+/i, '');
  const got: { a: JarvisAction; say: string }[] = [];
  // a full brief ("a gold poster for Fresh Cuts barbershop, grand opening Friday at 4pm, call 0700...") becomes a whole design in one go;
  // anything after it ("... then add a star and export as PDF") still runs as ordinary steps
  const start = /^(?:(?:please|pls|jarvis|hey|ok|okay|can you|could you|would you|will you|i want you to|i need you to|i want|i need|i'd like|id like|let's|lets|just|now)[\s,]+)*(?:make|create|design|build|prepare|generate|draft|whip up|produce|give me|do)\b/i.test(stripped);
  if (start) {
    const cut = stripped.search(/(?:[,;]\s*|\s+)(?:and then|then|and also|and|also|plus)?\s*(?:add|put|insert|export|download|save)\b/i); const head = cut > 12 ? stripped.slice(0, cut) : stripped; const tail = cut > 12 ? stripped.slice(cut).replace(/^[,;\s]+/, '').replace(/^(?:and then|then|and also|and|also|plus)\s+/i, '') : '';
    const spec = specFromPrompt(head);
    if (spec && richness(spec, head) >= 2 && (spec.name || spec.details.length) && !(tail && /\b(website|web ?site|landing page)\b/i.test(tail))) {
      const acts: { a: JarvisAction; say: string }[] = actionsFor(spec).map((a) => ({ a: a as JarvisAction, say: '' }));
      for (const c of tail ? clauses(fixTypos(tail)) : []) acts.push(...clause(c, c));
      const extra = acts.filter((x) => x.say).map((x) => x.say); const more = extra.length ? ` Then I ${extra.length > 1 ? extra.slice(0, -1).join(', ') + ' and ' + extra[extra.length - 1] : extra[0]}.` : '';
      return { target: 'studio', path: '/art/studio', actions: acts.map((x) => x.a), reply: `On it. I made ${describeSpec(spec)}.${more} Tap anything to change it.`, label: 'DESIGN STUDIO' };
    }
  }
  let lastAdd = false;
  for (let c of clauses(fixTypos(stripped))) { if (lastAdd && /^(?:a|an|the|some|another)\s/i.test(c) && !EDIT_VERB.test(c.toLowerCase())) c = 'add ' + c; if (/^(?:background|bg)\s+(?:to|is|=)\s+/i.test(c)) c = 'set ' + c; lastAdd = /^(?:add|put|insert|place|include)\b/i.test(c); got.push(...clause(c, c)); }
  if (!got.length) return null;
  const say = got.map((g) => g.say); const last = say.length > 1 ? `${say.slice(0, -1).join(', ')} and ${say[say.length - 1]}` : say[0];
  return { target: 'studio', path: '/art/studio', actions: got.map((g) => g.a), reply: `On it. I ${last}.`, label: 'DESIGN STUDIO' };
}

/** The website builder: only inside an open builder page, and only for edit-style requests. The builder's own offline assistant does the editing. */
export function planBuilder(raw: string, ctx: JarvisCtx = {}): JarvisPlan | null {
  const p = ctx.pathname || ''; if (!/^\/builder\/edit(\/|$)/.test(p)) return null;
  const q = raw.toLowerCase().replace(/\s+/g, ' ').trim();
  if (!q || q.length > 400 || QUESTION.test(q)) return null;
  const rep = q.match(/^(?:undo[\s,]*){2,}$/); if (rep) { const n = Math.min(10, q.split(/[\s,]+/).filter(Boolean).length); return { target: 'builder', path: p, actions: Array.from({ length: n }, () => ({ do: 'undo' })), reply: `Undid the last ${n} changes.`, label: 'WEBSITE BUILDER' }; }
  if (/^(undo|go back|revert)\b/.test(q)) return { target: 'builder', path: p, actions: [{ do: 'undo' }], reply: 'Undoing the last change.', label: 'WEBSITE BUILDER' };
  if (/^redo\b/.test(q)) return { target: 'builder', path: p, actions: [{ do: 'redo' }], reply: 'Redoing it.', label: 'WEBSITE BUILDER' };
  if (!/\b(make|change|set|update|add|remove|delete|hide|show|rename|call|replace|turn|switch|use|apply|put|colou?r|dark mode|light mode)\b/.test(q)) return null;
  if (/\b(poster|flyer|logo|thumbnail|canvas|studio)\b/.test(q)) return null;
  return { target: 'builder', path: p, actions: [{ do: 'prompt', text: raw.slice(0, 400) }], reply: 'Working on your site now.', label: 'WEBSITE BUILDER' };
}

export function planJarvis(raw: string, ctx: JarvisCtx = {}): JarvisPlan | null { return planBuilder(raw, ctx) || planStudio(raw, ctx); }


/** Honest, specific answers for studio requests that need a person's hands (no command exists), so they never hit the generic fallback. */
export function studioTip(raw: string, ctx: JarvisCtx = {}): string | null {
  if (/^\/builder\/edit/.test(ctx.pathname || '')) { const b = raw.toLowerCase(); return /\b(publish|go live|put (it|this) online|make it live|launch)\b/.test(b) && b.length < 80 && !/\?/.test(b) ? 'Press **Publish** at the top of the editor. It saves your site and gives you a link you can share. You can keep editing and publish again any time.' : null; }
  if (!(ctx.pathname || '').startsWith('/art/studio')) return null;
  const q = raw.toLowerCase().replace(/\s+/g, ' ').trim(); if (!q || q.length > 200 || QUESTION.test(q)) return null;
  if (/\b(export|download|save|give me|convert)\b/.test(q) && /\b(docx?|word|ppt|pptx|psd|ai|eps|gif|mp4|webp|figma|xd|canva)\b/.test(q)) return 'The studio exports **PNG, JPG, SVG and PDF**. SVG opens in Illustrator, Figma and Canva, and PDF is best for printing. Say "export as svg" or "export as pdf".';
  if (/\b(change|set|pick|choose|make)\b.*\b(background|bg)\b(?!.*(blue|red|green|gold|black|white|pink|purple|orange|yellow|teal|cyan|navy|#))/.test(q) && !/\b(gradient|dots|grid|stripes|transparent)\b/.test(q)) return 'Which look do you want for the background? Say a colour ("make the background blue"), or a style: gradient, dots, grid, stripes, or transparent.';
  if (/\bqr\b|\bbar ?code\b/.test(q)) return 'The studio cannot generate QR codes yet. Make one with any free QR site, save it as an image, then use **Add > Photo** in the studio to place it and resize it.';
  if (/\b(group|ungroup)\b/.test(q)) return 'To work on several items at once, **shift-click** them (or drag a box around them). Then you can move, align, colour or delete them together from the panel that appears.';
  if (/\b(resize|change (the )?(size|canvas)|make it a4|a4|a5|a3)\b/.test(q)) return 'The canvas size is set by the format. For A4 or A5 print, start a **Poster** or **Flyer** (A4 ratio). Say "make a poster" and I will start one, or pick a size under **New design**.';
  if (/\bemoji\b/.test(q)) return 'Emoji are not in the studio, but the **Icons** tab has hundreds of clean vector icons (heart, star, phone, bolt, pin and more). Say "add a heart icon" and I will place one.';
  if (/\b(photo|picture|image|upload)\b/.test(q) && /\b(add|put|insert|upload|place)\b/.test(q)) return 'Use **Add > Photo** to pick a picture from your device. Once it is placed, I can resize, flip, rotate or move it for you.';
  if (/\b(lock|unlock)\b/.test(q)) return 'Select the item and press the **lock** button in its panel. A locked item cannot be moved by accident.';
  if (/\b(zoom)\b/.test(q)) return 'Use the zoom buttons above the canvas, or pinch on a phone. Zoom only changes your view, not the design.';
  if (/\b(shadow|glow|blur|gradient)\b/.test(q) && /\b(add|make|put|apply)\b/.test(q)) return 'Select the item and open its **Effects** controls for shadow and glow. For a gradient background say "use a gradient background".';
  return null;
}
