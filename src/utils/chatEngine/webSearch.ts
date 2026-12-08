// src/utils/chatEngine/webSearch.ts
//
// Key-less web lookup via Wikipedia (CORS-enabled, free, no API key).
//   - full-text search (finds "gaming computer" for "best gaming pcs", not just title matches)
//   - checks the top 3 results and rejects irrelevant / disambiguation / unsafe pages
//   - 4.5s timeout + abort support
//   - answers are cached locally (see learningEngine.cacheAnswer), with fuzzy repeat matching

import { tokens, tokenMatch } from './text';
import { cacheAnswer, getCachedAnswer } from './learningEngine';
import { evaluateSearchResultQuality } from './evaluator';
import { Candidate, WebAnswer, ParsedQuestion, answerFromCandidates, parseQuestion, rankCandidates, splitSentences, STALE_NOTE } from './webAnswer';

export interface WebResult {
  title: string;
  extract: string;
  imageUrl?: string;
  url?: string;
  fromCache?: boolean;
  /** 0..1: how sure we are the page is about what was asked. */
  confidence?: number;
  /** The fact can go stale (office holders, records, prices): show a note. */
  volatile?: boolean;
  /** Set when a page was found but failed the safety check; show this text instead of the page. */
  blockedReply?: string;
  /** Found by a looser match (corrected spelling or a near title): word the answer as "closest match", not as a fact. */
  approx?: boolean;
  /** The spelling Wikipedia suggested, when the question had a typo. */
  correctedTo?: string;
  /** Name shown in "Source: ..." (default Wikipedia). Set by registered sources. */
  sourceLabel?: string;
}

const PREFIXES =
  /^(gimme some examples of|give me examples of|examples of|what are examples of|what is an?|what is the|what is|what are|what'?s|explain|who is|who was|define|tell me about|how does an?|how do|why do|why does|best|top)\s+/i;

export function sanitizeQueryForSearch(query: string): string {
  return query
    .toLowerCase()
    .replace(/[\u{1F000}-\u{1FFFF}\u{2600}-\u{27BF}]/gu, '')
    .replace(/[?.,!]/g, '')
    .trim()
    .replace(PREFIXES, '')
    .trim();
}

const PERSONAL = /\b(my|i|me|you|your|yourself|urself|myself|yourselves|ourselves|we|our|im|i'm|should|can i|could i|do i)\b/;

/** Questions an encyclopedia cannot answer: live prices, weather, news, "near me"... */
export function needsLiveData(query: string): boolean {
  return /\b(weather|news|score|scores|fixtures|price of|prices of|cheapest|near me|nearby|today|tonight|right now|live|latest|stock|exchange rate|forex|for sale|where to buy)\b/i.test(
    query
  );
}

/** Does this look like an informational question rather than a personal/repair one? */
export function looksLikeLookup(query: string): boolean {
  const q = query.toLowerCase().trim();
  if (!/[a-z]{3,}/.test(q)) return false; // phone numbers, dates, symbols
  if (needsLiveData(q)) return false;
  // "tell me more about it", "what about that": the pronoun points at the previous answer, so there is nothing to look up.
  if (/\b(about|of|on|for|with)\s+(it|that|this|them|these|those|him|her)$/.test(q) || /^(and )?(what|how) about (it|that|this|them)$/.test(q)) return false;
  if (/\b(yourself|urself|myself|this (site|chat|bot|assistant|website)|your (owner|creator|name|portfolio))\b/.test(q)) return false; // about me / about this site, never an encyclopedia topic
  if (/^(what|who|when|where|which|why|how)\b/.test(q)) return !PERSONAL.test(q);
  if (/^(define|explain|tell me about|examples? of|types? of|difference between|meaning of|history of|list of|best|top|compare)\b/.test(q))
    return true;
  const n = q.split(/\s+/).length;
  return n <= 6 && !PERSONAL.test(q); // short noun phrase: "quantum computing", "how solar panels work"
}

async function fetchJson(url: string, outer?: AbortSignal, ms = 4500): Promise<any | null> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), ms);
  const onAbort = () => ctrl.abort();
  outer?.addEventListener('abort', onAbort);
  try {
    const res = await fetch(url, { signal: ctrl.signal });
    return res.ok ? await res.json() : null;
  } catch {
    return null;
  } finally {
    clearTimeout(timer);
    outer?.removeEventListener('abort', onAbort);
  }
}


/* ------------------------------------------------------------------ pluggable sources
 * Wikipedia is the built-in source. Any other API (weather, exchange rates, news, a dictionary, the owner's own service) plugs in here
 * without touching the engine:
 *
 *   registerLookupSource({
 *     id: 'rates', label: 'Exchange rates',
 *     handles: (raw) => /\b(usd|dollar|exchange rate)\b/i.test(raw),   // cheap, synchronous test
 *     first: true,                                                       // true: try before Wikipedia (live data); false: only if Wikipedia has nothing
 *     lookup: async (raw, pq, signal) => ({ title: 'USD to UGX', extract: '1 USD = 3,650 UGX', url: 'https://...', confidence: 0.9, volatile: true }),
 *   });
 *
 * Keep API keys on the server: have `lookup` call a route of this site (e.g. /api/lookup/rates) that holds the key.
 * A source that throws, times out or returns null is simply skipped, so a failing API can never break the assistant.
 */
export interface LookupSource {
  id: string;
  label: string;
  handles: (rawQuery: string, pq: ParsedQuestion) => boolean;
  lookup: (rawQuery: string, pq: ParsedQuestion, signal?: AbortSignal) => Promise<WebResult | null>;
  first?: boolean;
  /** Give up after this many ms (default 4000). */
  timeoutMs?: number;
}
const SOURCES: LookupSource[] = [];
export function registerLookupSource(src: LookupSource): void {
  const i = SOURCES.findIndex((x) => x.id === src.id);
  if (i >= 0) SOURCES[i] = src; else SOURCES.push(src);
}
export function unregisterLookupSource(id: string): void {
  const i = SOURCES.findIndex((x) => x.id === id);
  if (i >= 0) SOURCES.splice(i, 1);
}
export const listLookupSources = (): string[] => SOURCES.map((x) => x.id);
/** True when a registered source wants this question (the engine then skips its "I cannot check live info" refusal). */
export function sourceHandles(rawQuery: string): boolean {
  if (!SOURCES.length) return false;
  const pq = parseQuestion(rawQuery);
  return SOURCES.some((x) => { try { return x.handles(rawQuery, pq); } catch { return false; } });
}
async function trySources(rawQuery: string, pq: ParsedQuestion, first: boolean, signal?: AbortSignal): Promise<WebResult | null> {
  for (const src of SOURCES.filter((x) => !!x.first === first)) {
    try {
      if (!src.handles(rawQuery, pq)) continue;
      const r = await Promise.race([src.lookup(rawQuery, pq, signal), new Promise<null>((res) => setTimeout(() => res(null), src.timeoutMs ?? 4000))]);
      if (r && r.title && (r.extract || r.blockedReply)) return { ...r, sourceLabel: r.sourceLabel || src.label };
    } catch { /* a failing source is skipped */ }
  }
  return null;
}

const WIKI = 'https://en.wikipedia.org/w/api.php';

/** One request returns several candidate pages with their openings, ranks, links and thumbnails. */
async function candidatesFor(query: string, signal?: AbortSignal, limit = 8): Promise<Candidate[]> {
  const url =
    `${WIKI}?action=query&generator=search&gsrsearch=${encodeURIComponent(query)}&gsrlimit=${limit}&gsrnamespace=0` +
    `&prop=extracts|pageimages|info&exintro=1&explaintext=1&exlimit=max&exsentences=6&piprop=thumbnail&pithumbsize=300&inprop=url&redirects=1&format=json&origin=*`;
  const data = await fetchJson(url, signal);
  const pages = data?.query?.pages;
  if (pages && typeof pages === 'object') {
    return Object.values<any>(pages)
      .map((p) => ({ title: String(p.title || ''), extract: String(p.extract || ''), index: typeof p.index === 'number' ? p.index : undefined, url: p.fullurl, image: p.thumbnail?.source } as Candidate))
      .filter((c) => c.title && c.extract);
  }
  // Fallback when the combined call is unavailable: classic title search, then one summary per title.
  const search = await fetchJson(`${WIKI}?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=5&srprop=&format=json&origin=*`, signal);
  const titles: string[] = (search?.query?.search || []).map((r: any) => r.title);
  const out: Candidate[] = [];
  for (let i = 0; i < Math.min(4, titles.length); i++) {
    const sum = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(titles[i].replace(/ /g, '_'))}`, signal);
    if (sum?.extract && sum.type !== 'disambiguation') out.push({ title: sum.title, extract: sum.extract, index: i + 1, url: sum.content_urls?.desktop?.page, image: sum.thumbnail?.source });
  }
  return out;
}

function toResult(a: WebAnswer, mode: string, raw: string): WebResult {
  const quality = evaluateSearchResultQuality(a.text, raw, mode, a.title);
  if (!quality.isSafe) return { title: a.title, extract: '', blockedReply: quality.redirectReply };
  return { title: a.title, extract: a.text, imageUrl: a.image, url: a.url, confidence: a.confidence, volatile: a.volatile };
}

/** Look the question up and return a page ONLY if it is really about what was asked. */
export async function searchWeb(
  rawQuery: string,
  mode: string,
  signal?: AbortSignal
): Promise<WebResult | null> {
  const cached = getCachedAnswer(rawQuery);
  if (cached) {
    return { title: cached.title, extract: cached.extract, imageUrl: cached.imageUrl, fromCache: true, confidence: 0.8 };
  }
  const pq = parseQuestion(rawQuery);
  const live = await trySources(rawQuery, pq, true, signal);
  if (live) return live;
  if (pq.must.length === 0 || pq.topic.length < 2) return trySources(rawQuery, pq, false, signal);
  if (typeof navigator !== 'undefined' && navigator.onLine === false) return null;

  // "X vs Y": look both up and show them side by side.
  if (pq.kind === 'compare' && pq.pair) {
    const [a, b] = await Promise.all(pq.pair.map(async (side) => {
      const sp = parseQuestion(`what is ${side}`);
      return answerFromCandidates(sp, await candidatesFor(sp.topic, signal));
    }));
    if (a && b && a.title !== b.title) {
      const first = (t: string) => t.split(/(?<=[.!?])\s+/)[0];
      const res: WebResult = { title: `${a.title} vs ${b.title}`, extract: `**${a.title}:** ${first(a.text)}\n\n**${b.title}:** ${first(b.text)}`, url: a.url, confidence: Math.min(a.confidence, b.confidence) };
      return res;
    }
    // fall through: treat as a single-topic lookup on the first side
  }

  // Several ways to put the same question to the encyclopedia: the literal topic, without a trailing "work(s)", and (for
  // "capital of kenya") just the place. Most failed lookups were a good page that the first wording simply did not surface.
  const queries = searchVariants(pq);
  const seen = new Set<string>();
  const cands: Candidate[] = [];
  const add = (list: Candidate[]) => { for (const c of list) { if (!seen.has(c.title)) { seen.add(c.title); cands.push(c); } else if (c.aka) { const have = cands.find((x) => x.title === c.title); if (have && !have.aka) have.aka = c.aka; } } };
  let ans: WebAnswer | null = null;
  for (const q of queries) {
    add(await candidatesFor(q, signal, pq.kind === 'superlative' ? 20 : 8));
    ans = answerFromCandidates(pq, cands);
    if (ans && ans.confidence >= 0.8) break; // an exact page was found: no need for more requests
  }

  // Nothing accepted: ask for the page by its title directly (this resolves redirects such as "Mount Everest height" or "UK").
  if (!ans) {
    for (const t of titleGuesses(pq)) {
      const direct = await directSummary(t, signal);
      if (direct) { add([direct]); ans = answerFromCandidates(pq, cands); if (ans) break; }
    }
  }

  // "meaning of love": there may be no page called that. Drop the "meaning of" framing and look for the thing itself.
  if (!ans && /^meaning of /i.test(pq.topic)) {
    const inner = pq.topic.replace(/^meaning of /i, '');
    const pq3: ParsedQuestion = { ...pq, topic: inner, must: Array.from(new Set(tokens(inner))), kind: 'define' };
    const list = await candidatesFor(inner, signal); add(list);
    ans = answerFromCandidates(pq3, [...list, ...cands]);
  }

  // Still nothing: a typo? Wikipedia knows the usual corrections ("blockchian" -> "blockchain").
  let correctedTo: string | undefined;
  if (!ans) {
    const fix = await suggestion(pq.topic, signal);
    if (fix && fix.toLowerCase() !== pq.topic.toLowerCase()) {
      const pq2: ParsedQuestion = { ...pq, topic: fix, must: Array.from(new Set(tokens(fix).filter((t) => !pq.asks.includes(t)))) };
      const list = await candidatesFor(fix, signal);
      add(list);
      ans = answerFromCandidates(pq2, list);
      if (ans) correctedTo = fix;
    }
  }

  // Last resort: the best-ranked page if it plainly overlaps the topic. Shown as "closest match", never as a confident fact.
  let approx = false;
  if (!ans) {
    const top = rankCandidates(pq, cands)[0];
    if (top && top.titleCover >= 0.5 && top.openCover >= 0.75 && top.score >= 3) {
      const text = splitSentences(top.extract).slice(0, 2).join(' ');
      if (text.length >= 40) { ans = { title: top.title, text, url: top.url, image: top.image, confidence: 0.4, volatile: pq.volatile, kind: pq.kind }; approx = true; }
    }
  }
  if (!ans) return trySources(rawQuery, pq, false, signal);
  const res = toResult(ans, mode, rawQuery);
  if (res.blockedReply) return res;
  if (approx) res.approx = true;
  if (correctedTo) res.correctedTo = correctedTo;
  if (!approx && res.confidence !== undefined && res.confidence >= 0.55) cacheAnswer(rawQuery, res.title, res.extract, res.imageUrl);
  return res;
}

/** Ordered, de-duplicated search phrasings for a parsed question. */
export function searchVariants(pq: ParsedQuestion): string[] {
  const out: string[] = [];
  const push = (v: string) => { const t = v.replace(/\s+/g, ' ').trim(); if (t.length >= 2 && !out.some((o) => o.toLowerCase() === t.toLowerCase())) out.push(t); };
  push(pq.topic);
  const noWork = pq.topic.replace(/\s+(?:work|works|working|mean|means)$/i, '');
  push(noWork);
  if (pq.kind === 'superlative' && /\b(?:world|earth)\b/i.test(pq.raw)) push(`${pq.topic} in the world`);
  // "world war 2" is "World War II" on Wikipedia, and the other way round
  const rom = ['', 'I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X'];
  const asRoman = noWork.replace(/\b(war|part|chapter|phase|volume|vol|king|queen|pope|henry|louis|george|charles|elizabeth|world cup|fifa world cup) (\d{1,2})\b/i, (_m, w, d) => (+d >= 1 && +d <= 10 ? `${w} ${rom[+d]}` : _m));
  if (asRoman !== noWork) push(asRoman);
  const m = /^(.+?) of (?:the )?(.+)$/.exec(pq.topic);
  if (m && pq.kind === 'attribute') push(m[2]);
  // singular of the last word ("solar panels" -> "solar panel"): page titles are singular
  const sing = noWork.replace(/ies$/i, 'y').replace(/(?<=[^s])s$/i, '');
  if (sing !== noWork) push(sing);
  // an attribute question searched with its attribute word helps find e.g. "Population of Kenya" style pages
  if (pq.asks.length && pq.kind === 'attribute' && !/ of /i.test(pq.topic)) push(`${pq.topic} ${pq.asks[0]}`);
  return out.slice(0, 4);
}

/** Page titles worth fetching directly for short topics ("Mount Everest", "Idi Amin", "Random-access memory"). */
export function titleGuesses(pq: ParsedQuestion): string[] {
  const small = new Set(['of', 'the', 'and', 'in', 'on', 'for', 'to', 'a', 'an', 'de', 'la', 'von', 'van']);
  const t = pq.topic.replace(/\s+(?:work|works)$/i, '').trim();
  if (!t || t.split(/\s+/).length > 5) return [];
  const titled = t.split(/\s+/).map((w, i) => (i > 0 && small.has(w.toLowerCase()) ? w.toLowerCase() : w.charAt(0).toUpperCase() + w.slice(1))).join(' ');
  const upper = t.length <= 5 ? [t.toUpperCase()] : []; // acronyms: "ssd" -> "SSD"
  return Array.from(new Set([titled, ...upper]));
}

async function directSummary(title: string, signal?: AbortSignal): Promise<Candidate | null> {
  const sum = await fetchJson(`https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(title.replace(/ /g, '_'))}?redirect=true`, signal, 3500);
  if (!sum?.extract || sum.type === 'disambiguation') return null;
  return { title: String(sum.title || title), aka: title, extract: String(sum.extract), index: 0, url: sum.content_urls?.desktop?.page, image: sum.thumbnail?.source };
}

/** Wikipedia's own "did you mean" for a search phrase. */
async function suggestion(query: string, signal?: AbortSignal): Promise<string | null> {
  const data = await fetchJson(`${WIKI}?action=query&list=search&srsearch=${encodeURIComponent(query)}&srlimit=1&srinfo=suggestion&srprop=&format=json&origin=*`, signal, 3500);
  const s = data?.query?.searchinfo?.suggestion;
  return typeof s === 'string' && s.trim() ? s.trim() : null;
}

export { STALE_NOTE };
