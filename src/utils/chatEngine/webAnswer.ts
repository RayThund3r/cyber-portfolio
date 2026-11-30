// src/utils/chatEngine/webAnswer.ts
//
// Internet answers that stay on topic.
//
// The old lookup took the first search hit that shared ANY word with the question ("work", "best", "make"...)
// and pasted the page's opening paragraph, which is how "how do solar panels work" could return an article about
// something else. This module does it in four steps, and every step is a pure function that can be tested offline:
//
//   1. parseQuestion  – what is being asked? (topic words, kind of question, the attribute asked for)
//   2. rankCandidates – score many pages; a page is accepted only if its TITLE/opening really covers the topic
//   3. pickSentences  – quote the sentences that answer the question, not just the first paragraph
//   4. confidence     – below the bar we say "I couldn't find a reliable answer" instead of guessing

import { normalize, stem, tokens as rawTokens, tokenMatch } from './text';

/** Spellings that tokenise differently but mean the same word ("Wi-Fi" = "wifi"). */
const fold = (t: string) => t.replace(/\bwi[- ]fi\b/gi, 'wifi').replace(/\be-(mail|commerce|book|sports?)\b/gi, 'e$1').replace(/\bx-ray\b/gi, 'xray').replace(/\bcovid-19\b/gi, 'covid19').replace(/\b4-g\b/gi, '4g')
  // "World War I" = "world war 1": roman numbers after a name word become digits (the lone "i" would otherwise be dropped as a stop word)
  .replace(/\b(war|part|chapter|phase|volume|vol|king|queen|pope|henry|louis|george|charles|elizabeth|edward|william|richard|john|super bowl)\s+(viii|vii|iii|ii|iv|ix|vi|v|x|i)\b/gi, (_m, w: string, r: string) => `${w} ${({ i: 1, ii: 2, iii: 3, iv: 4, v: 5, vi: 6, vii: 7, viii: 8, ix: 9, x: 10 } as Record<string, number>)[r.toLowerCase()]}`);
const tokens = (t: string) => rawTokens(fold(t));

export type QKind = 'superlative' | 'define' | 'who' | 'when' | 'where' | 'howmany' | 'howto' | 'why' | 'attribute' | 'compare' | 'list' | 'other';

export interface ParsedQuestion {
  raw: string;
  kind: QKind;
  /** The thing being asked about, as a search phrase ("president of uganda", "solar panel"). */
  topic: string;
  /** Stemmed content words of the topic that a correct page must cover. */
  must: string[];
  /** Stemmed words describing WHAT about the topic is asked ("capital", "born", "height"). */
  asks: string[];
  /** The answer can go stale (office holders, records, prices). */
  volatile: boolean;
  /** For "A vs B" questions. */
  pair?: [string, string];
}

/** Words that frame a question but are not the topic. Stemmed with the same stemmer as tokens(). */
const FRAME = new Set(
  ['best', 'top', 'good', 'great', 'work', 'make', 'use', 'used', 'using', 'example', 'type', 'kind', 'way', 'thing', 'mean', 'meaning', 'define', 'definition', 'explain', 'describe', 'tell', 'know', 'find', 'show', 'give', 'long', 'much', 'many', 'first', 'last', 'old', 'new', 'big', 'small', 'famous', 'popular', 'common', 'main', 'major', 'different', 'difference', 'between', 'versus', 'compare', 'comparison', 'simple', 'simply', 'basic', 'basics', 'quick', 'fast', 'easy', 'someone', 'something', 'anyone', 'everyone', 'people', 'person', 'actually', 'exactly', 'really', 'step', 'steps', 'guide', 'tutorial', 'tip', 'tips', 'idea', 'ideas', 'reason', 'reasons', 'cause', 'causes', 'happen', 'happens', 'does', 'learn', 'start', 'started', 'they', 'them', 'people', 'gain', 'gained', 'get', 'got', 'become', 'became', 'becomes', 'live', 'lives', 'wat', 'who', 'won', 'exactly', 'something', 'stand'].map(stem)
);

const VOLATILE = /\b(won|who won|current|currently|now|today|latest|newest|recent|president|prime minister|ceo|chairman|leader|champion|champions|winner|richest|biggest company|population|price|worth|net worth|record holder|captain|manager|coach|governor|mayor|minister|speaker|chief justice|king|queen)\b/i;

const ATTRS: Array<[RegExp, string[]]> = [
  [/\b(capital)\b/, ['capital']], [/\b(population|how many people)\b/, ['population']], [/\b(currency|money used)\b/, ['currency']],
  [/\b(president|prime minister|leader|head of state|head of government|king|queen|ruler)\b/, ['president']],
  [/\b(founder|founded|created|invented|inventor|creator|started|established|author|wrote|written|designed|designer|directed|composed)\b/, ['found']],
  [/\b(born|birth|birthday|age|died|death|die)\b/, ['born']], [/\b(height|tall|high|altitude|elevation)\b/, ['height']],
  [/\b(area|size|big|large)\b/, ['area']], [/\b(length|long|distance|far)\b/, ['length']], [/\b(language|languages|speak|spoken)\b/, ['language']],
  [/\b(ceo|chief executive|owner|owns)\b/, ['ceo']], [/\b(release|released|launch|launched|come out)\b/, ['release']],
  [/\b(located|location|where is|found in|situated)\b/, ['located']], [/\b(cost|price|worth)\b/, ['price']],
];

/** Chat shorthand and common slips in the question words ("wat is", "hw do", "wht", "abt"). Only whole words, only the framing. */
const SLANG: Array<[RegExp, string]> = [
  [/^(?:wat|wht|waht|whts)\b/, 'what'], [/\bwhats\b/g, 'what is'], [/\bwats\b/g, 'what is'],
  [/^hw\b/, 'how'], [/^hu\b/, 'who'], [/^wen\b/, 'when'], [/^wer\b/, 'where'], [/^wy\b/, 'why'],
  [/\babt\b/g, 'about'], [/\bu\b/g, 'you'], [/\bur\b/g, 'your'], [/\bpls\b|\bplz\b/g, 'please'], [/\bn\b/g, 'and'],
  [/\bwat\b/g, 'what'], [/\bwht\b/g, 'what'], [/\bdiffrence\b|\bdifference\b/g, 'difference'], [/\bbetwen\b|\bbetween\b/g, 'between'],
];
const unslang = (t: string) => SLANG.reduce((a, [re, to]) => a.replace(re, to), t);


/** Words people put around a question that are not part of it: "hey", "quick question", "wikipedia", "info on", "tell me something about". */
function stripNoise(q0: string): string {
  let q = q0;
  { const ex = /^explain\s+(?:to me\s+)?(?:what|who)\s+(?:a |an |the )?(.+?)\s+(?:is|are|means?)$/.exec(q); if (ex) return `what is ${ex[1]}`;
    const ex2 = /^explain\s+(?:to me\s+)?how\s+(?:a |an |the )?(.+?)\s+works?$/.exec(q); if (ex2) return `how does ${ex2[1]} work`; }
  q = q.replace(/\b((?:meaning|definition) of) (?:the )?(?:word|term|phrase|expression) /, '$1 ');
  for (let i = 0; i < 4; i++) {
    const before = q;
    q = q
      .replace(/^(?:hey|hi|hello|yo|ok|okay|so|well|please|pls|quick question|question|just wondering|i was wondering|i am curious|i'm curious|i want to know|i would like to know|i need to know|i need|i want|can you tell me|could you tell me|can you explain|could you explain|do you know|tell me|let me know)\b[ ,:;-]*/, '')
      .replace(/^(?:search|look up|lookup|find|check|read)\s+(?:wikipedia|google|the web|online|the internet)?\s*(?:for|about|on)?\s+/, '')
      .replace(/^(?:wikipedia|wiki|google|bing)\b[ ,:;-]*(?:for|about)?\s*/, '')
      .replace(/^(?:some |any |more |the )?(?:info|information|details|facts|data|news|something|anything|a bit|a little)\s+(?:about|on|of|regarding)\s+/, '')
      .replace(/\s+(?:date|info|information|facts|details|please|pls|exactly|again|then|for me|thanks|thank you)$/, '')
      .trim();
    if (q === before) break;
  }
  { const ex = /^explain\s+(?:to me\s+)?(?:what|who)\s+(?:a |an |the )?(.+?)\s+(?:is|are|means?)$/.exec(q); if (ex) return `what is ${ex[1]}`;
    const ex2 = /^explain\s+(?:to me\s+)?how\s+(?:a |an |the )?(.+?)\s+works?$/.exec(q); if (ex2) return `how does ${ex2[1]} work`; }
  return q || q0;
}

/** The comparative/superlative words and the other words a page uses for them. */
const SUPERLATIVES = ['largest', 'biggest', 'smallest', 'tallest', 'highest', 'longest', 'deepest', 'oldest', 'newest', 'richest', 'fastest', 'hottest', 'coldest', 'heaviest', 'lightest', 'wealthiest', 'most populous', 'most populated', 'busiest', 'poorest', 'youngest'];

export function parseQuestion(rawIn: string): ParsedQuestion {
  const raw = rawIn.trim();
  let q = unslang(normalize(raw).replace(/\?+$/, '').trim());
  q = stripNoise(q);
  const lowered = q;
  let kind = 'other' as QKind;
  let pair: [string, string] | undefined;

  const vs = /^(?:what(?:'s| is) the )?(?:difference between |compare |comparison of |)(.+?) (?:vs\.?|versus|or|and|compared to|compared with|against) (.+?)(?: which is better| difference| comparison)?$/.exec(q);
  if (vs && /\b(vs|versus|difference|compare|compared|better|or)\b/.test(lowered) && vs[1].split(' ').length <= 4 && vs[2].split(' ').length <= 4) {
    kind = 'compare';
    pair = [vs[1].replace(/^(?:the |a |an )/, ''), vs[2].replace(/^(?:the |a |an )/, '')];
  }

  { const ml = /^(?:what(?:'s| is) )?(?:the )?meaning of (life|love|god|death|time|happiness|dreams?|existence|friendship|freedom|success)$/.exec(q);
    if (ml) return { raw, kind: 'define', topic: `meaning of ${ml[1]}`, must: ['mean', stem(ml[1])], asks: [], volatile: false, pair }; }
  const strip = (re: RegExp, k: QKind) => { const m = re.exec(q); if (m) { q = q.slice(m[0].length).trim(); if (kind === 'other') kind = k; return true; } return false; };
  strip(/^(?:please |pls |can you |could you |hey |ok |so )+/, 'other');
  // "who won the world cup 2022", "who is the winner of the ballon d'or": the event is the topic, the winner is what is asked
  { const w = /^who (?:won|wins|is winning|has won|was the winner of|is the winner of|were the winners of|are the champions of|won the)\s+(.+)$/.exec(q);
    if (w) { const tt = w[1].replace(/^(?:the|a|an)\s+/, '').trim(); return { raw, kind: 'attribute', topic: tt, must: Array.from(new Set(tokens(tt).filter((t) => !FRAME.has(t)))), asks: [stem('winner')], volatile: true, pair }; } }
  // "what causes malaria", "what is the cause of inflation": the condition is the topic
  { const c = /^what (?:causes|cause|caused|is the cause of|are the causes of|are the symptoms of|are the effects of)\s+(.+)$/.exec(q);
    if (c) { const tt = c[1].replace(/^(?:the|a|an)\s+/, '').trim(); return { raw, kind: 'why', topic: tt, must: Array.from(new Set(tokens(tt).filter((t) => !FRAME.has(t)))), asks: [stem(/symptom/.test(q) ? 'symptoms' : /effect/.test(q) ? 'effects' : 'cause')], volatile: false, pair }; } }
  // "what language do they speak in brazil", "which currency is used in kenya"
  { const l = /^(?:what|which) (language|languages|currency|currencies|religion|religions|timezone|time zone|flag|anthem)\s+(?:do |does |is |are )?(?:they |people |we |you )?(?:speak |spoken |used |use |have |has )?(?:in |of |for |by )\s*(.+)$/.exec(q);
    if (l) { const tt = l[2].replace(/^(?:the|a|an)\s+/, '').trim(); const key = l[1].startsWith('language') ? 'language' : l[1].startsWith('currenc') ? 'currency' : l[1]; return { raw, kind: 'attribute', topic: tt, must: Array.from(new Set(tokens(tt).filter((t) => !FRAME.has(t)))), asks: [stem(key)], volatile: false, pair }; } }
  // "what is the largest lake in africa", "highest mountain in the world", "which planet is the biggest": no named page, so the page whose opening says it
  { const sup = new RegExp('^(?:(?:what|which) (?:is|are|was|were) )?(?:the )?(' + SUPERLATIVES.join('|') + ') (.+?)(?: (?:in|on|of|by|from) (?:the )?(?:world|earth|africa|asia|europe|uganda|kenya|america|the world))?$').exec(q);
    const sup2 = /^(?:what|which) (?:is|are) the (.+?) (?:that is |which is )?the (largest|biggest|smallest|tallest|highest|longest|deepest|oldest|richest|fastest)$/.exec(q) || /^which (.+?) (?:is|are) the (largest|biggest|smallest|tallest|highest|longest|deepest|oldest|richest|fastest)$/.exec(q);
    const parts = sup ? { adj: sup[1], rest: sup[2], full: q.replace(/^(?:(?:what|which) (?:is|are|was|were) )?(?:the )?/, '') } : sup2 ? { adj: sup2[2], rest: sup2[1], full: `${sup2[2]} ${sup2[1]}` } : null;
    if (parts && parts.rest.split(' ').length <= 4) {
      const scope = /\b(africa|asia|europe|america|uganda|kenya)\b/.exec(q);
      const must = Array.from(new Set(tokens(`${parts.rest} ${scope ? scope[1] : ''}`).filter((t) => !FRAME.has(t) && !['world', 'earth'].includes(t))));
      return { raw, kind: 'superlative', topic: `${parts.adj} ${parts.rest}${scope ? ' in ' + scope[1] : ''}`, must, asks: [stem(parts.adj)], volatile: false, pair }; } }
  // "what does vpn stand for", "what is the full form of ssd", "abbreviation of http": the abbreviation is the topic
  { const ab = /^(?:what (?:does|do) )?(.+?) (?:stand for|stands for|mean as an abbreviation)$|^(?:what is |what's )?(?:the )?(?:full form|full name|abbreviation|acronym|meaning) of (?:the )?(?:abbreviation |acronym )?(.+)$/.exec(q);
    if (ab && (ab[1] || ab[2])) { const tt = (ab[1] || ab[2]).replace(/^(?:the|a|an)\s+/, '').trim(); return { raw, kind: 'define', topic: tt, must: Array.from(new Set(tokens(tt).filter((t) => !FRAME.has(t)))), asks: [], volatile: false, pair }; } }
  // "which country is kampala the capital of", "what country is nairobi in": the city is the topic
  { const rc = /^(?:what|which) (?:country|nation|state|city|continent) (?:is|was) (.+?) (?:the (?:capital|largest city|biggest city) of|in|located in|part of)$/.exec(q);
    if (rc) { const tt = rc[1].replace(/^(?:the|a|an)\s+/, '').trim(); return { raw, kind: 'where', topic: tt, must: Array.from(new Set(tokens(tt).filter((t) => !FRAME.has(t)))), asks: [], volatile: false, pair }; } }
  // "the meaning of the word democracy", "definition of the term inflation": the word is the topic
  q = q.replace(/\b((?:meaning|definition) of) (?:the )?(?:word|term|phrase|expression) /, '$1 ');
  // "where does the nile start": the source of the river
  { const st = /^where (?:does|do|did) (?:the )?(.+?) (?:start|begin|originate|rise|come from|flow from)$/.exec(q);
    if (st) return { raw, kind: 'attribute', topic: st[1], must: Array.from(new Set(tokens(st[1]).filter((t) => !FRAME.has(t)))), asks: [stem('source')], volatile: false, pair }; }
  // "what did einstein discover", "what did shakespeare write": about the person
  { const dd = /^what (?:did|does|has|have) (.+?) (?:discover|invent|create|write|found|build|achieve|do|accomplish|contribute|become famous for)$/.exec(q);
    if (dd) return { raw, kind: 'who', topic: dd[1].replace(/^(?:the|a|an)\s+/, ''), must: Array.from(new Set(tokens(dd[1]).filter((t) => !FRAME.has(t)))), asks: [], volatile: false, pair }; }
  // "who invented the telephone", "who wrote hamlet", "who owns tesla": the attribute is the verb
  if (/^(?:who|what|which (?:company|person|country)) (?:invented|created|founded|discovered|wrote|built|designed|developed|directed|painted|composed|started|established|owns|runs|leads|makes|made|discovered)\s+/.test(q)) {
    const m2 = /^(?:who|what|which (?:company|person|country)) (invented|created|founded|discovered|wrote|built|designed|developed|directed|painted|composed|started|established|owns|runs|leads|makes|made)\s+(.+)$/.exec(q)!;
    const asks2 = [stem(m2[1] === 'owns' || m2[1] === 'runs' || m2[1] === 'leads' ? 'ceo' : 'found')];
    const tt = m2[2].replace(/^(?:the|a|an)\s+/, '').trim();
    const mt = tokens(tt).filter((t) => !FRAME.has(t));
    return { raw, kind: 'attribute', topic: tt, must: mt, asks: asks2, volatile: VOLATILE.test(lowered), pair };
  }
  strip(/^(?:tell me|let me know|i want to know|i wanna know|do you know|can you tell me|i would like to know)\s+/, 'other');
  strip(/^(?:what is|what's|whats|what are|what was|what were)\s+(?:the\s+)?(?:meaning of|definition of)\s+/, 'define') ||
    strip(/^(?:define|definition of|meaning of|explain|describe|what does)\s+/, 'define') ||
    strip(/^(?:who is|who was|who are|who were|who's)\s+/, 'who') ||
    strip(/^(?:when did|when was|when is|when were|what year did|what year was|in what year was|what date)\s+/, 'when') ||
    strip(/^(?:where is|where are|where was|where do|where does|where can i find)\s+/, 'where') ||
    strip(/^(?:how many|how much|how (?:big|tall|long|old|far|large|high|deep|wide|heavy|fast) (?:is|are|was|were))\s+/, 'howmany') ||
    strip(/^(?:how do i|how can i|how to|how do you|how should i|how does one|steps to|ways to)\s+/, 'howto') ||
    strip(/^(?:how does|how do|how did|how come)\s+/, 'why') ||
    strip(/^(?:why is|why are|why do|why does|why did|why was|why were)\s+/, 'why') ||
    strip(/^(?:list of|types of|kinds of|examples of|give me examples of|gimme some examples of|what are examples of|what are some)\s+/, 'list') ||
    strip(/^(?:what is|what's|whats|what are|what was|what were|which is|which are|which)\s+/, 'define');

  q = q.replace(/^(?:the|a|an)\s+/, '').trim();
  // "capital of kenya", "president of uganda", "height of mount everest": attribute questions keep the whole phrase
  const attrM = /^(.+?) of (?:the )?(.+)$/.exec(q);
  const asks: string[] = [];
  for (const [re, a] of ATTRS) if (re.test(lowered)) asks.push(...a.map(stem));
  if (attrM && ATTRS.some(([re]) => re.test(attrM[1])) && kind !== 'compare') kind = 'attribute';
  if (kind === 'other' && asks.length && /^(?:who|what|which|when|where|how)/.test(lowered)) kind = 'attribute';

  // "who is the president of uganda" -> topic "president of uganda"; "when was google founded" -> "google"
  let topic = q.replace(/\b(?:founded|invented|created|started|established|released|launched|born|die|died|written|built|discovered|made|published|released|come out|happened|end|ended|start|began|begin|finish|finished|take place|took place|gain|gained|get|got)\b$/, '').trim();
  if (kind === 'howmany') topic = topic.replace(/^(?:people |students |users |countries |states |days |hours |minutes |seconds |km |kilometres |kilometers |miles |years |players |employees )?(?:live |are |is |does |do |in |on )*(?:in |on |at |does |do |is |are |the )*/, '').trim() || topic;
  topic = topic.replace(/\s+/g, ' ').trim();

  const topicTokens = tokens(topic).filter((t) => !FRAME.has(t));
  // the attribute word itself ("capital", "president") is part of the topic only for attribute questions
  const must = Array.from(new Set(kind === 'attribute' ? topicTokens : topicTokens.filter((t) => !asks.includes(t))));
  return { raw, kind, topic: pair ? pair[0] : topic, must: must.length ? must : Array.from(new Set(topicTokens)), asks: Array.from(new Set(asks)), volatile: VOLATILE.test(lowered), pair };
}

/* ---------------------------------------------------------------- candidates */

export interface Candidate {
  /** The title that was asked for when the page is a redirect target ("Facebook" -> "Meta Platforms"). */
  aka?: string; title: string; extract: string; index?: number; url?: string; image?: string; description?: string }
export interface Ranked extends Candidate { score: number; titleCover: number; openCover: number; exact: boolean; /** every word of the page title is a word of the question (the page IS the entity asked about) */ titleInMust?: boolean }

const BAD_TITLE = /^(?:list of|lists of|index of|outline of|timeline of|glossary of|category:|template:|wikipedia:|portal:|help:|file:)/i;

/** Strict word match for coverage: exact stem, or a typo only on long words. */
const ROMAN: Record<string, string> = { i: '1', ii: '2', iii: '3', iv: '4', v: '5', vi: '6', vii: '7', viii: '8', ix: '9', x: '10' };
const num = (t: string) => ROMAN[t] || t;
const same = (a: string, b: string) => a === b || (/^(?:[ivx]{1,4}|\d{1,2})$/.test(a) && /^(?:[ivx]{1,4}|\d{1,2})$/.test(b) && num(a) === num(b)) || (a.length >= 7 && b.length >= 7 && tokenMatch(a, b));

function cover(must: string[], text: string): number {
  if (!must.length) return 0;
  const words = tokens(text);
  let hit = 0;
  for (const m of must) if (words.some((w) => same(m, w) || (ASK_SYNONYMS[m] || []).some((a) => same(a, w) || w.startsWith(a)))) hit++;
  return hit / must.length;
}

export function rankCandidates(pq: ParsedQuestion, cands: Candidate[]): Ranked[] {
  const topicNorm = normalize(pq.topic).replace(/^(?:the|a|an) /, '');
  const wantsList = pq.kind === 'list' || /\blist\b/.test(normalize(pq.raw));
  const out: Ranked[] = [];
  for (const c of cands) {
    if (!c.title || !c.extract || c.extract.length < 25) continue;
    if (/may refer to|can refer to|commonly refers to/.test(c.extract.slice(0, 200)) && c.extract.length < 400) continue;
    if (BAD_TITLE.test(c.title) && !wantsList) continue;
    const baseTitle = c.title.replace(/\s*\([^)]*\)\s*$/, '');
    const titleNorm = normalize(baseTitle).replace(/^(?:the|a|an) /, '');
    // "SSD" for "Solid-state drive (SSD)": the abbreviation appears in the first brackets of the opening
    const single = pq.must.length === 1 && topicNorm.length >= 2 && !topicNorm.includes(' ');
    const alias = single && new RegExp('\\((?:[^)]*[\\s,;])?' + topicNorm.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '(?:[\\s,;][^)]*)?\\)', 'i').test(c.extract.slice(0, 240));
    const akaNorm = c.aka ? normalize(c.aka.replace(/\s*\([^)]*\)\s*$/, '')).replace(/^(?:the|a|an) /, '') : '';
    const squash = (t: string) => t.replace(/[^a-z0-9]/g, '');
    const tw0 = titleNorm.split(' ');
    // "M-Pesa" for "mpesa", "Wi-Fi" for "wifi", "COVID-19" for "covid": the same name written differently
    const sameName = squash(titleNorm) === squash(topicNorm) || (!!akaNorm && (akaNorm === topicNorm || squash(akaNorm) === squash(topicNorm))) || (single && tw0.length === 2 && tw0[0] === topicNorm && /^\d+$/.test(tw0[1]));
    const exact = alias || sameName || titleNorm === topicNorm || normalize(c.title) === topicNorm || stem(titleNorm) === stem(topicNorm);
    const titleCover = Math.max(cover(pq.must, c.title), c.aka ? cover(pq.must, c.aka) : 0);
    const openCover = cover(pq.must, c.title + ' ' + c.extract.slice(0, 420));
    const tTok = tokens(baseTitle);
    // a page whose title is mostly words the question never used is probably about something narrower or different
    const extra = tTok.length ? tTok.filter((t) => !pq.must.some((m) => same(m, t)) && !pq.asks.includes(t)).length / tTok.length : 0;
    let score = 0;
    score += exact ? 6 : 0;
    // this site is about tech: when several pages share one name ("Python", "Apple"), prefer the technology reading
    if (exact && /\((?:programming language|software|computing|company|technology|operating system|web browser|search engine|file format|protocol|video game console)\)/i.test(c.title) && !/\b(snake|fruit|animal|planet|element|film|band)\b/i.test(pq.raw)) score += 0.8;
    score += titleCover * 3 + openCover * 2;
    score -= extra * 1.6;
    score += 1.2 / (1 + (c.index ?? 5));
    if (/\b(film|album|song|band|novel|tv series|episode|video game|character)\b/i.test(c.title) && !/\b(film|movie|album|song|band|novel|series|game|character)\b/i.test(pq.raw)) score -= 1.5;
    const titleInMust = tTok.length > 0 && tTok.every((t) => pq.must.some((m) => same(m, t)) || pq.asks.includes(t));
    out.push({ ...c, score, titleCover, openCover, exact, titleInMust });
  }
  return out.sort((a, b) => b.score - a.score);
}


/** "largest lake in africa": the superlative must sit right next to the noun in the opening ("largest city" is not "largest country"). */
function superlativeGap(pq: ParsedQuestion, r: Ranked): number {
  const words = tokens(r.title + ' ' + r.extract.slice(0, 420));
  const asked = [...pq.asks, ...pq.asks.flatMap((a) => ASK_SYNONYMS[a] || [])];
  const nouns = pq.must.filter((m) => !/^(?:africa|asia|europe|america|uganda|kenya)$/.test(m));
  const ai = words.map((w, i) => (asked.some((a) => same(a, w) || w.startsWith(a)) ? i : -1)).filter((i) => i >= 0);
  const ni = words.map((w, i) => (nouns.some((n) => same(n, w)) ? i : -1)).filter((i) => i >= 0);
  let best = 99;
  for (const a of ai) for (const n of ni) best = Math.min(best, Math.abs(a - n));
  return best;
}
const worldy = (pq: ParsedQuestion, r: Ranked): number => (/\b(?:world|earth)\b/i.test(pq.raw) && /\b(?:world|earth|global)/i.test(r.extract.slice(0, 420)) ? 1 : 0);
/** "the highest mountain in Africa" answers a question about Africa, not about the world. */
const regional = (pq: ParsedQuestion, r: Ranked): number => {
  if (!/\b(?:world|earth)\b/i.test(pq.raw)) return 0;
  const noun = pq.must.find((m) => !/^(?:africa|asia|europe|america|uganda|kenya)$/.test(m)); if (!noun) return 0;
  const m = new RegExp(`${noun.slice(0, Math.max(4, noun.length - 2))}\\w*\\s+(?:in|of|on|within)\\s+(?:both\\s+)?(?:the\\s+)?(?!world|earth|solar|universe|galaxy|known)[a-z]`, 'i').exec(r.extract.slice(0, 420));
  return m ? 1 : 0;
};
const superlativeNear = (pq: ParsedQuestion, r: Ranked) => superlativeGap(pq, r) <= 3;

/** Accept only pages that really are about the topic. Returns the page and a 0..1 confidence, or null. */
export function acceptBest(pq: ParsedQuestion, ranked: Ranked[]): { page: Ranked; confidence: number } | null {
  if (!pq.must.length) return null;
  for (const r of ranked) {
    const single = pq.must.length === 1;
    const asked = [...pq.asks, ...pq.asks.flatMap((a) => ASK_SYNONYMS[a] || [])];
    const openWords = tokens(r.title + ' ' + r.extract.slice(0, 420));
    const sayIt = asked.length > 0 && asked.some((a) => openWords.some((w) => same(a, w) || w.startsWith(a)));
    if (pq.kind === 'superlative') {
      const all = ranked.filter((x) => x.openCover >= 0.99 && superlativeNear(pq, x) && (x.index ?? 9) <= 20)
        // asked about "the world": a page whose opening speaks of the world/Earth beats one about a region (Brazil is the largest in South America)
        .sort((a, b) => (worldy(pq, b) - worldy(pq, a)) || (regional(pq, a) - regional(pq, b)) || superlativeGap(pq, a) - superlativeGap(pq, b) || (a.index ?? 9) - (b.index ?? 9));
      return all.length ? { page: all[0], confidence: 0.7 } : null;
    }
    const ok =
      // "largest lake in africa", "highest mountain": no named page; the page whose opening says it and covers every other word
      (pq.kind === 'superlative' && r.openCover >= 0.99 && superlativeNear(pq, r) && (r.index ?? 9) <= 20) ||
      // "who invented the telephone", "who wrote hamlet": the page that credits someone with it, even if its title is the person's
      (pq.kind === 'attribute' && r.openCover >= 0.99 && sayIt && (r.index ?? 9) <= 4) ||
      r.exact ||
      // "the red planet", "the big apple": a nickname that the page's own opening spells out
      (pq.must.length >= 2 && pq.kind !== 'attribute' && (r.index ?? 9) <= 4 && normalize(r.extract.slice(0, 420)).includes(normalize(pq.topic).replace(/^(?:the|a|an) /, '')) && r.openCover >= 0.99) ||
      (r.titleCover >= 0.999 && r.openCover >= 0.999) ||
      (!single && r.titleCover >= 0.6 && r.openCover >= 0.99) ||
      (!single && pq.kind === 'attribute' && r.openCover >= 0.99 && r.titleCover >= 0.5) ||
      // "when did uganda gain independence": the page is the entity itself (every title word is in the question) and its opening covers the rest
      (!single && r.titleInMust && r.openCover >= 0.99) ||
      // "capital of kenya": the answer page may be about the answer ("Nairobi: capital and largest city of Kenya"), not the country
      (!single && pq.kind === 'attribute' && r.openCover >= 0.99 && (r.index ?? 9) <= 6);
    if (!ok) continue;
    const confidence = Math.max(0.3, Math.min(1, 0.45 + (r.exact ? 0.35 : 0) + r.titleCover * 0.15 + r.openCover * 0.1 - (single && !r.exact ? 0.2 : 0)));
    return { page: r, confidence };
  }
  return null;
}

/* ---------------------------------------------------------------- sentences */

export function splitSentences(text: string): string[] {
  const t = text.replace(/\s+/g, ' ').replace(/\[\d+\]/g, '').trim();
  const parts = t.split(/(?<=[.!?])\s+(?=[A-Z0-9"“(])/);
  const out: string[] = [];
  for (const p of parts) {
    // glue back splits caused by abbreviations ("St.", "Dr.", "U.S.", "c. 1900")
    if (out.length && /(?:\b(?:St|Dr|Mr|Mrs|Ms|Prof|Jr|Sr|vs|c|ca|No|Inc|Ltd|Co|Gen|Col|Lt|Capt|Mt|Ft)\.|\b[A-Z]\.)$/.test(out[out.length - 1])) out[out.length - 1] += ' ' + p;
    else out.push(p);
  }
  return out.filter((s) => s.length > 2);
}

/** Choose the sentences that answer the question (kept in original order). */
export function pickSentences(pq: ParsedQuestion, extract: string, max = 3, maxChars = 520): string {
  const sents = splitSentences(extract);
  if (sents.length <= 1) return sents[0] || '';
  const want = new Set([...pq.asks, ...pq.asks.flatMap((a) => ASK_SYNONYMS[a] || []), ...tokens(pq.raw).filter((t) => !FRAME.has(t))]);
  const numeric = pq.kind === 'when' || pq.kind === 'howmany';
  const scored = sents.map((s, i) => {
    const w = tokens(s);
    let sc = 0;
    want.forEach((t) => { if (w.some((x) => same(t, x) || x === t)) sc += 1; });
    if (numeric && /\b(?:1[0-9]{3}|20[0-9]{2}|[0-9][0-9,.]{2,})\b/.test(s)) sc += 1.5;
    if (i === 0) sc += pq.kind === 'define' || pq.kind === 'who' || pq.kind === 'other' ? 3 : 1;
    return { s, i, sc };
  });
  const chosen: typeof scored = [];
  let len = 0;
  for (const x of [...scored].sort((a, b) => b.sc - a.sc || a.i - b.i)) {
    if (chosen.length >= max) break;
    if (x.sc <= 0 && chosen.length > 0) break;
    if (len + x.s.length > maxChars && chosen.length > 0) continue;
    chosen.push(x); len += x.s.length;
  }
  return chosen.sort((a, b) => a.i - b.i).map((x) => x.s).join(' ');
}

/** Other words a page uses for the thing being asked ("winner" is usually written "won" or "champions"). Stemmed keys and values. */
const ASK_SYNONYMS: Record<string, string[]> = Object.fromEntries(Object.entries({
  winner: ['won', 'win', 'champion', 'defeat', 'victor', 'beat', 'title'], caus: ['due', 'result', 'lead', 'infect', 'transmit', 'spread', 'develop'],
  found: ['invent', 'creat', 'establish', 'develop', 'design', 'wrote', 'written', 'author', 'built', 'discover', 'launch', 'start', 'credit', 'patent', 'pioneer', 'founder', 'inventor', 'co-found', 'incorporat', 'writer', 'playwright', 'poet'],
  ceo: ['chief', 'executive', 'led', 'head', 'chairman', 'own', 'run'], president: ['head', 'leader', 'serv', 'elect', 'minister'], born: ['birth', 'bear', 'date'],
  languag: ['speak', 'spoken', 'official', 'tongue'], currenc: ['money', 'shilling', 'dollar', 'euro', 'pound', 'franc', 'rand', 'unit'], height: ['metre', 'meter', 'feet', 'tall', 'elevation', 'high'],
  symptom: ['sign', 'fever', 'pain', 'cough'], effect: ['impact', 'consequence', 'result', 'caus'],
  population: ['populous', 'inhabitant', 'people', 'million', 'census', 'resident', 'live'], independence: ['independent', 'sovereign'],
  largest: ['biggest', 'greatest'], biggest: ['largest', 'greatest'], smallest: ['least', 'tiny', 'minor'], tallest: ['highest', 'elevation', 'height', 'tall'],
  highest: ['tallest', 'elevation', 'peak', 'summit', 'height', 'high'], longest: ['length', 'long'], deepest: ['depth', 'deep'], oldest: ['ancient', 'earliest', 'old'], richest: ['wealthiest', 'billionaire', 'net worth', 'wealth'],
  wealthiest: ['richest', 'billionaire'], fastest: ['speed', 'quickest', 'rapid'], hottest: ['temperature', 'heat'], coldest: ['temperature', 'cold'], heaviest: ['mass', 'weight'],
  capital: ['seat', 'capital'], founder: ['found', 'co-found', 'creat', 'establish'],
}).map(([k, v]) => [stem(k), v.map(stem)]));

export const STALE_NOTE = 'ℹ️ This can change over time, so check the source for the latest.';

export interface WebAnswer { title: string; text: string; url?: string; image?: string; confidence: number; volatile: boolean; kind: QKind }

/** The whole decision, from candidates to final answer (pure). */
export function answerFromCandidates(pq: ParsedQuestion, cands: Candidate[]): WebAnswer | null {
  const ranked = rankCandidates(pq, cands);
  const acc = acceptBest(pq, ranked);
  if (!acc) return null;
  const text = pickSentences(pq, acc.page.extract);
  if (!text || text.length < 20) return null;
  // Attribute questions ("capital of X", "who founded Y") must actually contain the asked-for word in what we quote.
  if (pq.kind === 'attribute' && pq.asks.length) {
    const w = tokens(text);
    const wanted = pq.asks.flatMap((a) => [a, ...(ASK_SYNONYMS[a] || [])]);
    if (!wanted.some((a) => w.some((x) => same(a, x) || x.startsWith(a)))) {
      if (acc.page.exact === false) return null;
    }
  }
  return { title: acc.page.title, text, url: acc.page.url, image: acc.page.image, confidence: acc.confidence, volatile: pq.volatile, kind: pq.kind };
}
