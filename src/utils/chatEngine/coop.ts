// src/utils/chatEngine/coop.ts
//
// Teamwork on the games page: while tic-tac-toe or connect four is open, the assistant can see the board. Ask it for a hint, who is
// ahead, or to take your turn, and it uses the same engines the game's AI uses. Decided only from what the visitor typed.

import * as T from '@/lib/games/tictactoe';
import * as C from '@/lib/games/connect4';
import type { GameSnap } from '@/lib/chatBus';
import type { SiteCommand } from './types';

export interface CoopResult { reply: string; suggestions: string[]; command?: SiteCommand }

const HINT = /\b(hint|hints|help me|what should i (play|do|move|pick)|best move|suggest|what do i play|where should i (play|go|put|drop)|what now|i'?m stuck|im stuck|coach me|advice|tip)\b/;
const PLAY_FOR = /\b(play (it )?for me|move for me|do it for me|take my turn|make (the|my) move|you (play|move|go)|just play it|play my turn|go for it|your call|you choose|you decide)\b/;
const WINNING = /\b(who'?s winning|who is winning|am i winning|am i losing|who is ahead|who'?s ahead|how am i doing|evaluate|my chances|position)\b/;
const QUESTION_ABOUT_RULES = /\b(how do i|how to|rules of|explain)\b/;
export const coopIntent = (raw: string) => { const q = raw.toLowerCase(); if (q.length > 140 || QUESTION_ABOUT_RULES.test(q)) return null; return PLAY_FOR.test(q) ? 'play' : WINNING.test(q) ? 'eval' : HINT.test(q) ? 'hint' : null; };

const CELL_NAMES = ['top left', 'top middle', 'top right', 'middle left', 'the centre', 'middle right', 'bottom left', 'bottom middle', 'bottom right'];

function tttBest(snap: GameSnap) {
  const b = snap.board.map((v) => (v === 'X' || v === 'O' ? v : '')) as T.Mark[]; const me = snap.you as 'X' | 'O'; const sc = T.moveScores(b.slice(), me);
  const free = b.map((v, i) => (v ? -1 : i)).filter((i) => i >= 0); if (!free.length) return null;
  const best = free.reduce((a, i) => (sc[i] > sc[a] ? i : a), free[0]); return { cell: best, score: sc[best] };
}
function c4Best(snap: GameSnap) {
  const arr = Int8Array.from(snap.board.map(Number)); const you = Number(snap.you); if (!C.validCols(arr).length) return null;
  const r = C.bestColumn(arr, you, 8, { noise: 0, timeMs: 500 }); const col = C.validCols(arr).includes(r.col) ? r.col : C.validCols(arr)[0]; return { col, score: r.score };
}

export function tryCoop(raw: string, snap: GameSnap | null | undefined, onGames = false): CoopResult | null {
  if (!snap || snap.over) {
    if (onGames && (coopIntent(raw) || /^(i give up|i quit|i surrender|i play [xo]|i win|i lost|i lose)\b/.test(raw.toLowerCase().trim()))) return { reply: 'No game is running right now. Start tic-tac-toe or connect four on this page, then ask me for a hint or to play a move for you. Or say "play tic tac toe against you" and we can play right here in the chat.', suggestions: ['Play tic tac toe against you', 'Play connect four against you'] };
    return null;
  }
  const intent = coopIntent(raw); if (!intent) return null;
  const sug = ['Hint', 'Who is winning?', 'Play it for me'];
  if (!snap.yourTurn && intent !== 'eval') return { reply: 'It is not your turn yet. Give the AI a second, then ask me again.', suggestions: sug };
  if (snap.game === 'tictactoe') {
    const r = tttBest(snap); if (!r) return null;
    const verdict = r.score >= 9 ? 'This wins by force.' : r.score >= 1 ? 'This keeps a winning line open.' : r.score === 0 ? 'Best you can get here is a draw, and this gets it.' : 'You are in trouble, but this is the toughest defence.';
    if (intent === 'eval') return { reply: r.score >= 1 ? 'You are ahead: with best play you can win from here.' : r.score === 0 ? 'It is level. With best play from both sides this ends in a draw.' : 'You are behind. Only careful defence saves you now.', suggestions: sug };
    if (intent === 'hint') return { reply: `Try **square ${r.cell + 1}** (${CELL_NAMES[r.cell]}). ${verdict}`, suggestions: ['Play it for me', 'Who is winning?'] };
    return { reply: `Done. I placed your mark in **square ${r.cell + 1}** (${CELL_NAMES[r.cell]}). ${verdict}`, suggestions: sug, command: { type: 'jarvis', target: 'game', path: '/games', actions: [{ do: 'move', cell: r.cell }], label: 'PLAYING FOR YOU' } };
  }
  const r = c4Best(snap); if (!r) return null;
  if (intent === 'eval') return { reply: r.score > 300 ? 'You are comfortably ahead.' : r.score > 40 ? 'You have a slight edge.' : r.score < -300 ? 'You are behind and need to defend.' : r.score < -40 ? 'The AI has a slight edge.' : 'It is about even.', suggestions: sug };
  if (intent === 'hint') return { reply: `I would drop in **column ${r.col + 1}**. I looked eight moves ahead.`, suggestions: ['Play it for me', 'Who is winning?'] };
  return { reply: `Done. I dropped your piece in **column ${r.col + 1}**.`, suggestions: sug, command: { type: 'jarvis', target: 'game', path: '/games', actions: [{ do: 'move', col: r.col }], label: 'PLAYING FOR YOU' } };
}
