// src/utils/chatEngine/gameKnowledge.ts
// The assistant's game knowledge, baked from lib/games/guides.ts: "how do I play snake", "controls for tetris",
// "tips for chess", and context help while a game is open ("any tips?", "I'm losing", "how do I win?").
// Pure and deterministic; decided only from the visitor's own words.
import { GAMES, type GameInfo } from '../../data/gamesData';
import { guideFor, guideText } from '../../lib/games/guides';
import type { GameContext } from '../../lib/chatBus';
import { normalize } from './text';

export interface GameAnswer { human: string; expert: string; suggestions: string[] }
export interface GameKnowledgeOpts { game?: GameContext | null; extGames?: Array<{ title: string; description?: string }> }

type Part = 'all' | 'rules' | 'controls' | 'tips' | 'scoring' | 'goal';

function lev1(a: string, b: string): boolean {
  if (a === b) return true;
  if (Math.abs(a.length - b.length) > 1 || a.length < 5) return false;
  let i = 0; let j = 0; let miss = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) { i++; j++; continue; }
    if (++miss > 1) return false;
    if (a.length > b.length) i++; else if (b.length > a.length) j++; else { i++; j++; }
  }
  return miss + (a.length - i) + (b.length - j) <= 1;
}

/** Find the game a sentence is about: exact id/alias/title phrase first, then a one-typo match on single words. */
export function findGameIn(q: string): GameInfo | null {
  const n = ' ' + normalize(q) + ' ';
  let best: { g: GameInfo; len: number } | null = null;
  for (const g of GAMES) {
    for (const name of [g.id, g.title.toLowerCase(), ...g.aliases]) {
      const k = normalize(name);
      if (k.length >= 3 && n.includes(' ' + k + ' ') && (!best || k.length > best.len)) best = { g, len: k.length };
    }
  }
  if (best) return best.g;
  const words = n.trim().split(' ');
  for (const g of GAMES) {
    const names = [g.id, ...g.aliases].map(normalize).filter((x) => x.length >= 5 && !x.includes(' '));
    if (words.some((w) => names.some((nm) => lev1(w, nm)))) return g;
  }
  return null;
}

function partOf(q: string): Part {
  if (/\b(controls?|keys?|buttons?|keyboard|touch|swipe|how (?:do i|to) (?:move|steer|control|rotate|drop|jump))\b/.test(q)) return 'controls';
  if (/\b(tips?|tricks?|strateg(?:y|ies)|advice|get better|improve|win|beat|hints?|cheats?|pro)\b/.test(q)) return 'tips';
  if (/\b(scor(?:e|es|ing)|points?|high ?score)\b/.test(q)) return 'scoring';
  if (/\b(rules?|allowed|legal)\b/.test(q)) return 'rules';
  if (/\b(goal|objective|aim|point of)\b/.test(q)) return 'goal';
  return 'all';
}

const ASKING = /\b(how|what|explain|teach|show|tell|guide|help|rules?|controls?|tips?|tricks?|strateg|instructions?|tutorial|learn|beat|win|score|scoring|objective|goal|hint|advice|stuck|lose|losing|improve|better)\b/;

function render(g: GameInfo, part: Part, expert: boolean): GameAnswer | null {
  const guide = guideFor(g.id);
  if (!guide) return null;
  const body = guideText(guide, part);
  const sug = ['Play ' + g.title, 'Tips for ' + g.title, 'Which game should I play?'];
  return {
    human: `Here's **${g.title}** in a nutshell.\n\n${body}\n\nWant me to open it? Say "play ${g.id}".`,
    expert: expert ? `GAME // ${g.title}\n${body}` : '',
    suggestions: sug,
  };
}

const LOSING = /\b(i'?m losing|im losing|i keep losing|i lose|i suck|so hard|too hard|stuck|help me|i need help|can'?t win|cant win|how do i win|how to win|any tips?|got any tips|tips\??|hint|advice|what should i do|what now|i'?m bad|im bad)\b/;

export function tryGameKnowledge(raw: string, opts: GameKnowledgeOpts = {}): GameAnswer | null {
  const q = normalize(raw);
  if (!q || q.length > 140) return null;

  // "any new games", "do you have 3d games", "arcade games", "puzzle games"...
  const gq = /\b(new|newest|latest|recent|recently added)\b.*\bgames?\b|\bgames?\b.*\b(new|newest|latest|recently added)\b/.test(q) ? 'new'
    : /\b(3d|three d|3 d)\b/.test(q) && /\b(games?|play|any)\b/.test(q) ? 'threed'
    : /^(?:do you have |are there |any |show me |list |which |what )?(?:the )?(arcade|puzzle|memory|speed|brain|strategy|board) games?\b/.test(q) ? (q.match(/arcade|puzzle|memory|speed|brain|strategy|board/) || [''])[0] : '';
  if (gq && !findGameIn(q)) {
    const names = (ids: string[]) => ids.map((id) => GAMES.find((g) => g.id === id)).filter((g): g is GameInfo => !!g).map((g) => `**${g.title}** (${g.tagline.replace(/\.$/, '')})`);
    const pick = (grp: string) => GAMES.filter((g) => g.group === grp).map((g) => g.id);
    let text: string, sug: string[];
    if (gq === 'new' || gq === 'threed') {
      const l = names(pick('threed'));
      text = (gq === 'new' ? 'The newest are three **3D games** (tap the 3D filter on the games page):\n\n' : 'Yes, there are three **3D games** (tap the 3D filter on the games page):\n\n') + l.map((x) => '- ' + x).join('\n') + '\n\nSay "play maze", "play neon run" or "play star strike" to jump in.';
      sug = ['Play maze', 'How do I play neon run?', 'Play star strike'];
    } else {
      const grp = gq === 'arcade' ? 'arcade' : gq === 'puzzle' ? 'puzzle' : gq === 'memory' ? 'memory' : gq === 'speed' ? 'speed' : gq === 'strategy' || gq === 'board' ? 'ai' : '';
      const ids = grp ? pick(grp) : GAMES.filter((g) => g.group === 'puzzle' || g.group === 'memory' || g.group === 'ai').map((g) => g.id);
      text = `Here are the ${gq === 'strategy' || gq === 'board' ? 'strategy and board' : gq} games:\n\n` + names(ids).map((x) => '- ' + x).join('\n') + '\n\nSay "play <name>" to jump in.';
      sug = ['Which game should I play?', 'Play snake', 'Do you have 3D games?'];
    }
    return { human: text, expert: 'GAMES // ' + gq, suggestions: sug };
  }

  // "what games are on the site" (incl. owner-added ones)
  if (/^(?:what|which) (?:games|game list)(?: .*)?$|^list (?:the |all )?games$|^(?:do you have|are there) (?:any |more )?games(?: .*)?$|^how many games(?: .*)?$/.test(q) && !findGameIn(q)) {
    const ids = GAMES.slice(0, 40).map((g) => g.title).join(', ');
    const ext = (opts.extGames || []).map((g) => g.title);
    const extLine = ext.length ? `\n\nPlus games the dev built: **${ext.slice(0, 12).join(', ')}**.` : '';
    const text = `There are **${GAMES.length}** games: ${ids}.${extLine}\n\nAsk "how do I play <game>" for a quick guide, or "play <game>" to jump in.`;
    return { human: text, expert: `GAMES // ${GAMES.length} built in` + (ext.length ? ` + ${ext.length} owner games` : '') + `\n${ids}`, suggestions: ['Which game should I play?', 'Play snake', 'How do I play chess?'] };
  }

  const named = findGameIn(q);
  const ctx = opts.game && opts.game.status !== 'idle' ? opts.game : opts.game || null;
  const expertOn = true;

  // Explicit game named with a how/rules/tips style question.
  if (named && ASKING.test(q)) return render(named, partOf(q), expertOn);

  // Context help: no game named, but one is open.
  const cg = ctx ? GAMES.find((g) => g.id === ctx.game) : undefined;
  // "play", "let's play together", "start the game" while a game is open: say how to start and what the assistant can do.
  if (cg && /^(?:(?:ok(?:ay)? )?(?:play|start|begin|go)(?: (?:it|the game|this game|now))?|(?:let us|lets|let's|can we|shall we) (?:play|start)(?: (?:the|this|a))?(?: game)?(?: together| with me)?|play (?:the |this )?game(?: with me| together)?|play with me|i want to play|start playing)$/.test(q)) {
    const g = guideFor(cg.id);
    const started = ctx && ctx.status === 'playing';
    const text = started
      ? `You are already in a round of **${cg.title}**. I can't press the keys for you, but I'll watch your score, cheer you on and give tips when you ask ("tips").`
      : `**${cg.title}** is open. Press **Start** on the board${g ? ` (${g.hint.replace(/\.$/, '')})` : ''} and I'll watch along: I react to your score and give tips whenever you ask.\n\nI can't press keys inside this game for you. If you want a game where I play against you, say "play tic tac toe against you" or "play connect four against you" and we'll play right here in the chat.`;
    return { human: text, expert: `GAME // ${cg.title}: start it with the Start button.`, suggestions: ['Tips for ' + cg.title, 'Play tic tac toe against you', 'Which game should I play?'] };
  }
  if (cg) {
    const guide = guideFor(cg.id);
    if (guide && (LOSING.test(q) || /^(?:how (?:do|to) (?:i )?play|rules|controls|how does this work|what (?:is|are) (?:the )?(?:rules|controls|goal)|explain(?: this)?(?: game)?)$/.test(q))) {
      const part = partOf(q);
      if (LOSING.test(q) && part === 'all') {
        const tip = guide.tips[Math.floor((ctx!.ts || 0) % guide.tips.length)] || guide.tips[0];
        const mood = ctx!.status === 'lost' ? 'Rough round, they happen to everyone.' : "You've got this, it's just a bad patch.";
        const text = `${mood} Try this in **${cg.title}**: ${tip}\n\nWant the full guide? Say "tips for ${cg.id}" or tap HOW TO PLAY.`;
        return { human: text, expert: `GAME // ${cg.title}: ${tip}`, suggestions: ['Tips for ' + cg.title, 'Rules of ' + cg.title, 'Which game should I play?'] };
      }
      return render(cg, part, expertOn);
    }
  }
  return null;
}
