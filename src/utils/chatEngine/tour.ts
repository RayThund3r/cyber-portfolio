// src/utils/chatEngine/tour.ts
//
// Two small conversational abilities that need no AI model:
//   * a guided site TOUR ("give me a tour" -> "Next stop" ... each stop moves the real site)
//   * a RECAP of the conversation so far ("recap", "what have we covered")
// Both are decided only from what the visitor typed, and use the same SiteCommand mechanism as
// every other navigation, so nothing the model says can trigger them.
import type { ChatCard, PersonaMode, SessionMemory, SiteCommand } from './types';
import type { Entities } from './entities';
import { deviceLabel, SYMPTOM_LABEL } from './entities';

export interface TourReply {
  human: string;
  expert: string;
  suggestions: string[];
  command?: SiteCommand;
  queued?: SiteCommand[];
  cards?: ChatCard[];
  learn?: Record<string, any>;
}

export type TrackId = 'full' | 'quick' | 'design' | 'repair' | 'web' | 'fun';
interface Stop {
  id: string;
  title: string;
  say: string;
  command: SiteCommand;
  /** Points at the real control on the page once it is open. */
  spot?: { href?: string; text?: string; note: string };
  /** "Try it" cards: each one sends a real request the assistant carries out. */
  try?: { title: string; sub: string; send: string }[];
}

const STOPS: Record<string, Stop> = {
  home: { id: 'home', title: 'Home', say: "This is the front door: what is offered at a glance, plus the live terminal. The top menu reaches every other page.", command: { type: 'navigate', path: '/', label: 'TOUR · HOME' }, spot: { text: 'PORTFOLIO', note: 'The top menu. Every page of the site is one tap from here.' }, try: [{ title: 'Switch the colour theme', sub: 'I will change it for you', send: 'go amber' }, { title: 'Light or dark', sub: 'Toggle the mode', send: 'toggle light mode' }] },
  stack: { id: 'stack', title: 'Stack', say: 'The tools and skills behind the work, from board-level repair to Figma and Next.js.', command: { type: 'scroll', id: 'stack', label: 'TOUR · STACK' } },
  terminal: { id: 'terminal', title: 'Terminal', say: 'A real little command line. I just ran `neofetch` in it. Try `ls projects`, `matrix` or `joke` yourself.', command: { type: 'terminal', cmd: 'neofetch', label: 'TOUR · TERMINAL' }, try: [{ title: 'Run "matrix"', sub: 'Watch the terminal', send: 'run matrix in the terminal' }, { title: 'Tell me a joke', sub: 'Terminal joke', send: 'run joke in the terminal' }] },
  portfolio: { id: 'portfolio', title: 'Portfolio', say: 'Every project with its tools and results. Filter by type, then tap a project for the full case study.', command: { type: 'portfolio', label: 'TOUR · PORTFOLIO' }, try: [{ title: 'Branding projects', sub: 'Logos and identities', send: 'show branding projects' }, { title: 'Web projects', sub: 'Sites and apps', send: 'show web projects' }, { title: 'Hardware projects', sub: 'Repairs and diagnostics', send: 'show hardware projects' }] },
  services: { id: 'services', title: 'Services', say: 'What can be done, how long it typically takes, fixed-price packages, and how a repair runs from diagnosis to testing.', command: { type: 'navigate', path: '/services', label: 'TOUR · SERVICES' }, try: [{ title: 'How long do repairs take?', sub: 'Typical timelines', send: 'how long do repairs take' }, { title: 'Get a quote', sub: 'I will gather the details', send: 'i want a quote' }] },
  art: { id: 'art', title: 'Art gallery', say: 'A gallery of design work you can zoom into, search and save favourites from. From here the studio is one tap away.', command: { type: 'navigate', path: '/art', label: 'TOUR · ART' }, spot: { href: '/art/studio', note: 'This opens the design studio.' } },
  studio: { id: 'studio', title: 'Design studio', say: 'Your own design tool, free in the browser: posters, flyers, social posts, logos and cards, with about 50 fonts, shapes, icons, photo tools and export to PNG, JPG, SVG or PDF. **And I can drive it for you.**', command: { type: 'navigate', path: '/art/studio', label: 'TOUR · STUDIO' }, spot: { text: 'Social post', note: 'Pick a size to begin, or just tell me: "make me a poster".' }, try: [{ title: 'Make me a poster', sub: 'Watch me build one', send: 'make me a sale poster for my salon in gold colours' }, { title: 'A logo for my business', sub: 'I start a logo design', send: 'design a logo for my business' }, { title: 'What am I looking at?', sub: 'I explain the screen', send: 'what am i looking at' }] },
  builder: { id: 'builder', title: 'Website builder', say: 'Build a real website from templates, edit every block, and change it by just telling me ("make it green", "add a FAQ section"). I can also draft a starter site from a short chat.', command: { type: 'navigate', path: '/builder', label: 'TOUR · BUILDER' }, try: [{ title: 'Build me a website', sub: 'A 2-question chat', send: 'build me a website' }, { title: 'How does it work?', sub: 'The builder explained', send: 'how does the website builder work' }] },
  games: { id: 'games', title: 'Games', say: '27 games: brain puzzles, arcade classics and 3D games. Several have a real AI opponent. **I can play against you in the chat too**, or coach you on the board.', command: { type: 'navigate', path: '/games', label: 'TOUR · GAMES' }, try: [{ title: 'Beat me at tic-tac-toe', sub: 'In the chat, vs me', send: 'play tic tac toe against you' }, { title: 'Connect four vs me', sub: 'I play to win', send: 'play connect four against you' }, { title: 'Open chess', sub: 'Full engine, four levels', send: 'play chess' }] },
  files: { id: 'files', title: 'My files', say: 'Every design and website you make is kept here on your device. Open, rename, copy or delete them in one place.', command: { type: 'navigate', path: '/files', label: 'TOUR · FILES' } },
  track: { id: 'track', title: 'Track a request', say: 'After you send a repair or design request you get a reference. Enter it here with your phone or email to see the status and quote, and leave a review when the job is done.', command: { type: 'navigate', path: '/track', label: 'TOUR · TRACK' } },
  remote: { id: 'remote', title: 'Remote support', say: 'Some problems can be fixed without bringing the device in. This page explains remote help and how to start a session.', command: { type: 'navigate', path: '/remote', label: 'TOUR · REMOTE' } },
  software: { id: 'software', title: 'Software', say: 'The store for programs made here. If it says software is on the way, the owner has not switched it on yet.', command: { type: 'navigate', path: '/software', label: 'TOUR · SOFTWARE' } },
  contact: { id: 'contact', title: 'Contact', say: 'The end of the road: send a repair or design request, or ask me and I will pass your message to the owner.', command: { type: 'contact', label: 'TOUR · CONTACT' }, try: [{ title: 'Book a repair', sub: 'Pick a device and a time', send: 'book a repair' }, { title: 'Message the owner', sub: 'I draft it with you', send: 'send this to the owner' }] },
};

export const TRACKS: Record<TrackId, { name: string; blurb: string; stops: string[] }> = {
  full: { name: 'The full tour', blurb: 'Every part of the site', stops: ['home', 'stack', 'terminal', 'portfolio', 'services', 'art', 'studio', 'builder', 'games', 'files', 'track', 'contact'] },
  quick: { name: 'Quick tour', blurb: 'Four stops, two minutes', stops: ['home', 'studio', 'games', 'contact'] },
  design: { name: 'Design and art', blurb: 'Studio, gallery, builder', stops: ['art', 'studio', 'builder', 'portfolio', 'files', 'contact'] },
  repair: { name: 'Phone and PC repair', blurb: 'Services, remote help, tracking', stops: ['services', 'remote', 'track', 'contact'] },
  web: { name: 'Websites', blurb: 'Builder, projects, pricing', stops: ['builder', 'portfolio', 'services', 'contact'] },
  fun: { name: 'Games and fun', blurb: 'Play me, the terminal, the studio', stops: ['games', 'terminal', 'studio', 'art'] },
};

const norm = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/[^a-z0-9'\s]/g, ' ').replace(/\s+/g, ' ').trim();

const START_RX = /^(?:(?:hey |ok |okay |so |hi )?(?:please |pls )?(?:can you |could you |would you )?(?:give me|take me on|take me|start|begin|run|do|show me|walk me|lead me|guide me|i want|i would like|id like|i'd like|i wanna|lets do|let's do|lets take|let's take|lets go on|let's go on|can i get|can i have|i need)(?: me)? )?(?:(?:a|an|the|my|that|this) )?(?:(?:quick|short|brief|full|complete|whole|proper|guided|interactive|site|website|virtual|little|mini|nice|good|detailed) ){0,3}(?:tour|walk ?through|walk around|round the (?:site|place|website)|around (?:the )?(?:site|place|website|here)|site tour)(?: of (?:the |this |your )?(?:site|website|place|everything|studio|art|design|repairs?|games?|websites?|builder))?(?: please| pls)?$|^(?:show|take|walk|lead|guide) me (?:around|round)(?: (?:the )?(?:site|place|website|here))?(?: please| pls)?$|^(?:tour|site tour|tour mode|start tour|tour please)$/;
const NEXT_RX = /^(?:next|next stop|next stop please|next please|continue|continue(?: the)? tour|keep going|carry on|onward|go on|next one|next tour stop|forward|skip|skip this|skip stop|ok next|okay next|go to the next(?: one| stop)?|show me the next(?: one| stop)?)$/;
const PREV_RX = /^(?:previous|previous stop|prev|go back one|back one stop|last stop|the last one|go to the previous(?: stop| one)?|back a stop)$/;
const END_RX = /^(?:end(?: the)? tour|stop(?: the)? tour|exit(?: the)? tour|cancel(?: the)? tour|no more tour|skip the tour|quit(?: the)? tour|i'?m done(?: with the tour)?|that'?s enough|finish(?: the)? tour)$/;
const REPEAT_RX = /^(?:repeat|again|show (?:that|it) again|say that again|repeat stop|where was i)$/;
const LIST_RX = /^(?:what (?:tours|stops)(?: are there| do you have)?|list (?:the )?(?:tours|stops)|tour options|which tours)$/;

interface TourState { t: TrackId; i: number }
export const readTour = (m: SessionMemory): TourState | null => {
  const v = m.userContext?.tour as unknown;
  if (typeof v === 'number') return v >= 0 ? { t: 'full', i: v } : null; // saved by the first version of the tour
  if (v && typeof v === 'object') { const o = v as TourState; if (TRACKS[o.t] && typeof o.i === 'number' && o.i >= 0 && o.i < TRACKS[o.t].stops.length) return { t: o.t, i: o.i }; }
  return null;
};
/** For the small "Tour: stop 3 of 12" control that stays on screen while the chat is closed. */
export const tourInfo = (m: SessionMemory): { n: number; of: number; title: string; name: string } | null => {
  const st = readTour(m); if (!st) return null; const tr = TRACKS[st.t]; return { n: st.i + 1, of: tr.stops.length, title: STOPS[tr.stops[st.i]].title, name: tr.name };
};

function trackIn(q: string): TrackId | null {
  if (/\b(quick|short|brief|fast|2 minute|two minute)\b/.test(q)) return 'quick';
  if (/\b(design|art|studio|poster|logo|creative|graphic)\b/.test(q)) return 'design';
  if (/\b(repair|repairs|phone|pc|laptop|hardware|fix|diagnos)\w*\b/.test(q)) return 'repair';
  if (/\b(website|websites|web|builder|site builder|app)\b/.test(q) && !/\b(site|website) tour\b/.test(q.replace(/(?:of|around) (?:the )?(?:site|website)/, ''))) return 'web';
  if (/\b(game|games|fun|play|arcade)\b/.test(q)) return 'fun';
  if (/\b(full|complete|whole|everything|all)\b/.test(q)) return 'full';
  return null;
}

const bar = (n: number, of: number) => Array.from({ length: of }, (_, i) => (i < n ? '●' : '○')).join('');

function stopReply(track: TrackId, i: number, mode: PersonaMode, intro = ''): TourReply {
  const tr = TRACKS[track]; const s = STOPS[tr.stops[i]]; const last = i === tr.stops.length - 1; const first = i === 0;
  const human = `${intro}**Stop ${i + 1} of ${tr.stops.length} · ${s.title}**  ${bar(i + 1, tr.stops.length)}\n\n${s.say}${s.spot ? `\n\nLook for the glowing outline on the page.` : ''}${s.try?.length ? '\n\n**Try it now** - tap a card below.' : ''}`;
  const cards: ChatCard[] = (s.try || []).map((t, k) => ({ id: `tour-${s.id}-${k}`, title: t.title, subtitle: t.sub, badge: 'TRY IT', send: t.send }));
  const queued: SiteCommand[] = s.spot ? [{ type: 'spot', href: s.spot.href, text: s.spot.text, note: s.spot.note, label: 'POINTING' }] : [];
  return {
    human, expert: `TOUR ${i + 1}/${tr.stops.length} // ${s.title.toUpperCase()}`,
    command: s.command, queued, cards,
    suggestions: last ? ['Previous stop', 'Get a quote', 'Book a repair', 'End tour'] : [first ? 'Next stop' : 'Next stop', ...(first ? [] : ['Previous stop']), 'Pick another tour', 'End tour'],
    learn: { tour: last ? { t: track, i } : { t: track, i } },
  };
}

function picker(intro: string): TourReply {
  const ids: TrackId[] = ['full', 'quick', 'design', 'repair', 'web', 'fun'];
  return {
    human: `${intro}Which tour would you like? I move the page for you, point at the real controls, and give you things to try as we go. You can say **next**, **previous** or **end tour** at any time.`,
    expert: 'TOUR // select track', suggestions: ids.map((t) => TRACKS[t].name),
    cards: ids.map((t) => ({ id: `track-${t}`, title: TRACKS[t].name, subtitle: `${TRACKS[t].blurb} (${TRACKS[t].stops.length} stops)`, badge: 'TOUR', send: `${TRACKS[t].name} tour` })),
    learn: { tour: -1 },
  };
}

export function tryTour(raw: string, mode: PersonaMode, memory: SessionMemory): TourReply | null {
  const q = norm(raw);
  if (!q) return null;
  const st = readTour(memory);

  if (END_RX.test(q)) {
    if (!st) return null;
    return { human: 'Tour ended. Ask me anything, or say "give me a tour" to run it again.', expert: 'TOUR // ended', suggestions: ['Make me a poster', 'Play tic tac toe against you', 'Get a quote'], learn: { tour: -1 } };
  }
  if (/^(?:pick another tour|another tour|change tour|different tour|switch tour)$/.test(q) || LIST_RX.test(q)) return picker('');

  // A track name tapped from the picker: "Design and art tour", "The full tour", "Quick tour"
  const named = (Object.keys(TRACKS) as TrackId[]).find((t) => q === norm(`${TRACKS[t].name} tour`) || q === norm(TRACKS[t].name));
  if (named) return stopReply(named, 0, mode, `Let's go. **${TRACKS[named].name}**, ${TRACKS[named].stops.length} stops.\n\n`);

  if (st) {
    const tr = TRACKS[st.t];
    if (NEXT_RX.test(q)) {
      if (st.i + 1 >= tr.stops.length) return { human: "That was the last stop. Want to try something yourself? I can make you a poster, build you a website, or play you at a game.", expert: 'TOUR // complete', suggestions: ['Make me a poster', 'Build me a website', 'Play tic tac toe against you', 'Pick another tour'], learn: { tour: -1 } };
      return stopReply(st.t, st.i + 1, mode);
    }
    if (PREV_RX.test(q)) return stopReply(st.t, Math.max(0, st.i - 1), mode);
    if (REPEAT_RX.test(q)) return stopReply(st.t, st.i, mode);
    const jump = q.match(/^(?:go to|jump to|take me to|skip to|show me) (?:the )?(?:stop )?([a-z ]{3,20})(?: stop)?$/);
    if (jump) { const k = tr.stops.find((id) => STOPS[id].title.toLowerCase() === jump[1].trim() || id === jump[1].trim()); if (k) return stopReply(st.t, tr.stops.indexOf(k), mode); }
  }

  const tourWord = /\b(tour|walk ?through|walk around|show me around|round the (site|place|website)|around the (site|place|website))\b/.test(q);
  if (!START_RX.test(q) && !(tourWord && /^(?:tour|.{0,24}\btour\b.{0,30})$/.test(q) && !/\b(how|what|why|when|where|who|does|is|are|do|can)\b.*\b(tour|tours)\b/.test(q))) return null;
  const tk = trackIn(q);
  if (tk) return stopReply(tk, 0, mode, `Let's go. **${TRACKS[tk].name}**, ${TRACKS[tk].stops.length} stops.\n\n`);
  return picker("Happy to show you around. ");
}

const RECAP_RX = /^(?:please |pls )?(?:recap|sum(?:mary|marise|marize)|(?:can you |could you )?(?:sum(?:marise|marize)|recap) (?:our|this|the) (?:chat|conversation|talk)|conversation (?:summary|recap)|catch me up|what (?:have we|did we|we) (?:covered?|discuss(?:ed)?|talk(?:ed)? about)(?: so far)?|what (?:did|have) i (?:ask(?:ed)?|say|said|told you)(?: (?:you|earlier|before|so far))*|what do you (?:know|remember) (?:about me|so far)|where (?:are|were) we|where were we)$/;

function facts(ent: Entities | undefined): string[] {
  if (!ent) return [];
  const out: string[] = [];
  if (ent.device || ent.brand || ent.model) out.push(`device: ${deviceLabel(ent)}`);
  if (ent.symptom) out.push(`problem: ${SYMPTOM_LABEL[ent.symptom] ?? String(ent.symptom)}`);
  if (ent.project) out.push(`project type: ${String(ent.project)}`);
  if (ent.urgent) out.push('it is urgent');
  if (ent.dataAtRisk) out.push('you have data you cannot lose');
  return out;
}

export function tryRecap(raw: string, mode: PersonaMode, memory: SessionMemory, ent?: Entities): TourReply | null {
  if (!RECAP_RX.test(norm(raw))) return null;
  const asked: string[] = [];
  for (const turn of memory.conversationHistory || []) {
    if (turn.role !== 'user') continue;
    const s = turn.text.trim().replace(/\s+/g, ' ');
    if (s.length < 3 || /^\/?(recap|catch me up)/i.test(s)) continue;
    const short = s.length > 70 ? `${s.slice(0, 67)}…` : s;
    if (!asked.includes(short)) asked.push(short);
  }
  const known = facts(ent);
  if (!asked.length && !known.length) {
    return {
      human: "We've only just started, so there's nothing to recap yet. Tell me what you need and I'll keep track of it.",
      expert: 'RECAP // empty session',
      suggestions: ['My device has a problem', 'Show me your projects', 'Give me a tour'],
    };
  }
  const recent = asked.slice(-6);
  const human = [
    recent.length ? `Here's where we are. You've asked about:\n${recent.map((a) => `- ${a}`).join('\n')}` : '',
    known.length ? `\nWhat I've picked up about your situation: ${known.join(' · ')}.` : '',
    '\nSay "start over" in the chat menu if any of that is wrong, or tell me what to correct.',
  ]
    .filter(Boolean)
    .join('\n');
  const expert = `RECAP // ${recent.map((a, i) => `${i + 1}:${a}`).join(' | ')}${known.length ? `\nCONTEXT // ${known.join(', ')}` : ''}`;
  return {
    human: mode === 'EXPERT' ? expert : human,
    expert,
    suggestions: ['Get a quote', 'Message the owner', 'Show me your projects'],
  };
}
