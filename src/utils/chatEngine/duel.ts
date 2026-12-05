// src/utils/chatEngine/duel.ts
//
// Play AGAINST the assistant, right in the chat: tic-tac-toe, connect four, rock-paper-scissors, number guessing (both ways) and
// hangman. It reuses the site's own game engines, keeps a running scoreboard, and trash-talks a little. Everything is decided from
// what the visitor typed; state lives in the session memory so a duel survives reopening the chat.

import * as T from '@/lib/games/tictactoe';
import * as C from '@/lib/games/connect4';

export type DuelGame = 'ttt' | 'c4' | 'rps' | 'guess' | 'think' | 'hang';
export type Level = 'easy' | 'medium' | 'hard';
export interface Score { you: number; me: number; draw: number }
export interface DuelState { game: DuelGame; level: Level; data: Record<string, any>; misses: number }
export interface DuelResult { reply: string; suggestions?: string[]; state: DuelState | null; score?: Score; nav?: { path: string; label: string } }
export interface DuelDeps { rand: () => number }
const defDeps: DuelDeps = { rand: Math.random };

export const DUEL_NAMES: Record<DuelGame, string> = { ttt: 'tic-tac-toe', c4: 'connect four', rps: 'rock paper scissors', guess: 'guess my number', think: 'I guess your number', hang: 'hangman' };
const GAME_WORDS: [RegExp, DuelGame][] = [
  [/\b(tic ?tac ?toe|noughts? and crosses|xo|x and o)\b/, 'ttt'], [/\b(connect ?(4|four)|four in a row|c4)\b/, 'c4'], [/\b(rock[ ,-]*paper[ ,-]*scissors?|rps|roshambo)\b/, 'rps'],
  [/\b(hang ?man)\b/, 'hang'], [/\b(guess (?:my|the) number|number guess(?:ing)?|higher or lower|guess a number|guessing game)\b/, 'guess'],
  [/\b(i(?:'ll| will)? think of a number|guess my number i|you guess|read my mind|guess what i(?:'m| am) thinking)\b/, 'think'],
];
const WORDS = ['laptop', 'keyboard', 'battery', 'screen', 'charger', 'router', 'firewall', 'browser', 'graphics', 'storage', 'motherboard', 'processor', 'software', 'hardware', 'network', 'password', 'internet', 'database', 'pixel', 'vector', 'typography', 'palette', 'website', 'server', 'terminal', 'android', 'wireless', 'bluetooth', 'diagnostic', 'repair', 'solder', 'circuit', 'display', 'download', 'upgrade', 'backup', 'virus', 'cursor', 'gradient', 'resolution'];

const LEVEL_WORDS: [RegExp, Level][] = [[/\b(easy|beginner|gentle|go easy|casual|noob)\b/, 'easy'], [/\b(hard|expert|brutal|impossible|ruthless|unbeatable|perfect|insane|max|no mercy)\b/, 'hard'], [/\b(medium|normal|fair)\b/, 'medium']];
const levelIn = (q: string): Level | null => { for (const [re, l] of LEVEL_WORDS) if (re.test(q)) return l; return null; };
const gameIn = (q: string): DuelGame | null => { for (const [re, g] of GAME_WORDS) if (re.test(q)) return g; return null; };

const PLAY = /\b(play|challenge|duel|fight|battle|face|race|versus|vs\.?|beat|spar|compete|game|match|go against|take on)\b/;
const WITH_ME = /\b(with me|against me|vs\.? me|you and me|me and you|me vs\.? you|you vs\.? me|me against you|against you|with you|vs\.? you|versus you|challenge you|face you|beat you|take you on|(?:here|in (?:the )?chat))\b/;
const QUESTION = /^(how|what|why|when|where|which|who|whats|hows|do you|does|did you|is it|are you|can you tell|rules|explain)\b/;
const QUIT = /^(quit|stop|end|exit|cancel|i give up|give up|forfeit|resign|never ?mind|enough|leave it|stop (the )?game|end (the )?game)\b/;

export interface DuelIntent { game: DuelGame | null; level: Level | null; menu: boolean }
/** Starts a duel only when the visitor clearly wants to play AGAINST the assistant. "Play chess" alone still opens the games page. */
export function duelIntent(raw: string): DuelIntent | null {
  const q = raw.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  if (!q || q.length > 160) return null;
  if (/\b(what|which) (games?|can we play|can you play)\b.*\b(with me|against me|you and me|we play|you play)\b|\bwhat can (we|you) play\b/.test(q) && !/\b(site|website|games? page|do you have|are there)\b/.test(q)) return { game: null, level: null, menu: true };
  if (QUESTION.test(q)) return null;
  const game = gameIn(q); const level = levelIn(q);
  if (game === 'think') return { game, level, menu: false };
  if (/^(i )?(choose|pick|throw|play|go with|say) (rock|paper|scissors)$/.test(q)) return { game: 'rps', level, menu: false };
  if (/^can you beat me\b|^(bet )?you can'?t beat me\b|^(let'?s|lets) see (who|if you)\b/.test(q)) return { game: null, level, menu: true };
  if ((game === 'guess' || game === 'rps' || game === 'hang') && q.split(' ').length <= 5) return { game, level, menu: false };
  if (!PLAY.test(q) && !/^(rock|paper|scissors)\b/.test(q)) return null;
  const withMe = WITH_ME.test(q) || /\b(me|you)\b/.test(q) && /\b(challenge|duel|fight|battle|beat|face|spar|vs\.?|versus)\b/.test(q);
  if (game) return withMe || /\bhere\b|\bchat\b/.test(q) || game === 'rps' || game === 'guess' || game === 'hang' ? { game, level, menu: false } : null;
  if (/\b(with me|against me|you and me|let'?s play (?:a )?game|play (?:a )?game|challenge me|duel me|fight me|face me|play something|game with you|game against you|vs\.? you|versus you|wanna play|want to play|up for a game|your game)\b/.test(q) && !/\b(site|website|games? page|arcade)\b/.test(q)) return { game: null, level, menu: true };
  return null;
}

const pick = <T>(a: T[], r: () => number) => a[Math.floor(r() * a.length)];
const board3 = (b: T.Mark[]) => '```\n' + [0, 1, 2].map((r) => ' ' + [0, 1, 2].map((c) => b[r * 3 + c] || String(r * 3 + c + 1)).join(' | ')).join('\n---+---+---\n') + '\n```';
const board4 = (b: number[]) => '```\n' + Array.from({ length: C.ROWS }, (_, r) => ' ' + Array.from({ length: C.COLS }, (_, c) => ['.', 'O', 'X'][b[r * C.COLS + c]]).join('  ')).join('\n') + '\n ' + Array.from({ length: C.COLS }, (_, c) => c + 1).join('  ') + '\n```';
const scoreLine = (s: Score) => `Score: you **${s.you}**, me **${s.me}**, draws **${s.draw}**.`;
const MENU = ['Tic-tac-toe', 'Connect four', 'Rock paper scissors', 'Guess my number', 'Hangman'];
export const duelMenu = (): DuelResult => ({ reply: 'You are on. Pick your battlefield and I will meet you there. I play fair, I just play well. You can also say "easy" or "hard" to change how hard I try, and "quit" any time.', suggestions: MENU.map((m) => 'Play ' + m.toLowerCase() + ' against you'), state: null });

const TAUNT_WIN = ['Better luck next round.', 'That one was mine.', 'I will pretend that was easy.', 'Calculated.'];
const TAUNT_LOSE = ['Well played. I want a rematch.', 'You got me. Enjoy it.', 'Fine, that one is yours.', 'Nicely done. I was not holding back.'];

export function startDuel(game: DuelGame, level: Level | null, score: Score, deps: DuelDeps = defDeps): DuelResult {
  const lv = level ?? 'medium'; const st = (data: Record<string, any>): DuelState => ({ game, level: lv, data, misses: 0 });
  if (game === 'ttt') {
    const youFirst = deps.rand() < 0.5; const data: Record<string, any> = { b: Array(9).fill(''), you: youFirst ? 'X' : 'O' };
    let intro = `Tic-tac-toe, **${lv}** mode. You are **${data.you}**. Type a number from 1 to 9 to place your mark.`;
    if (!youFirst) { const m = T.aiMove(data.b.slice(), 'X', lv === 'hard' ? 'perfect' : lv, deps.rand); data.b[m] = 'X'; intro += ` I opened in square ${m + 1}.`; }
    return { reply: `${intro}\n\n${board3(data.b)}`, suggestions: ['5', '1', 'Quit'], state: st(data), score };
  }
  if (game === 'c4') {
    const youFirst = deps.rand() < 0.5; const data: Record<string, any> = { b: Array(C.ROWS * C.COLS).fill(0) };
    let intro = `Connect four, **${lv}** mode. You are **O**, I am **X**. Type a column from 1 to 7 to drop a piece.`;
    if (!youFirst) { const col = aiCol(data.b, lv, deps); data.b = drop(data.b, col, 2); intro += ` I dropped in column ${col + 1}.`; }
    return { reply: `${intro}\n\n${board4(data.b)}`, suggestions: ['4', '3', 'Quit'], state: st(data), score };
  }
  if (game === 'rps') return { reply: 'Rock paper scissors. First to **3** wins the round. Say rock, paper or scissors.', suggestions: ['Rock', 'Paper', 'Scissors'], state: st({ y: 0, m: 0, hist: [] }), score };
  if (game === 'guess') { const n = 1 + Math.floor(deps.rand() * 100); return { reply: 'I am thinking of a number from **1 to 100**. You have **7** tries. What is your first guess?', suggestions: ['50', 'Quit'], state: st({ n, left: 7, lo: 1, hi: 100 }), score }; }
  if (game === 'think') return { reply: 'Think of a number from **1 to 100** and keep it to yourself. I will guess it in seven tries or fewer. My first guess is **50**. Say **higher**, **lower** or **correct**.', suggestions: ['Higher', 'Lower', 'Correct'], state: st({ lo: 1, hi: 100, g: 50, tries: 1 }), score };
  const word = pick(WORDS, deps.rand); const lives = lv === 'easy' ? 9 : lv === 'hard' ? 5 : 7;
  return { reply: `Hangman. I picked a technology word with **${word.length}** letters. You have **${lives}** wrong guesses. Send a letter or the whole word.\n\n${hangView({ word, got: [], lives, wrong: [] })}`, suggestions: ['E', 'A', 'Quit'], state: st({ word, got: [], wrong: [], lives }), score };
}

const hangView = (d: { word: string; got: string[]; wrong: string[]; lives: number }) => '```\n' + d.word.split('').map((c) => (d.got.includes(c) ? c : '_')).join(' ') + `\nwrong: ${d.wrong.join(' ') || '-'}   lives left: ${d.lives - d.wrong.length}\n` + '```';

function drop(b: number[], col: number, who: 1 | 2): number[] { const a = b.slice(); for (let r = C.ROWS - 1; r >= 0; r--) if (!a[r * C.COLS + col]) { a[r * C.COLS + col] = who; return a; } return a; }
function aiCol(b: number[], lv: Level, deps: DuelDeps): number {
  const L = lv === 'easy' ? C.LEVELS[0] : lv === 'hard' ? C.LEVELS[2] : C.LEVELS[1];
  const arr = Int8Array.from(b); const r = C.bestColumn(arr, 2, L.depth, { rand: deps.rand, noise: L.noise, timeMs: Math.min(L.timeMs, 500) });
  return C.validCols(arr).includes(r.col) ? r.col : C.validCols(arr)[0];
}
const winnerC4 = (b: number[]): number | 0 => { const arr = Int8Array.from(b); const w = C.findWin(arr); return w ? arr[w[0]] : 0; };

const parseCell = (q: string): number | null => {
  const m = q.match(/\b([1-9])\b/); if (m) return +m[1] - 1;
  const map: [RegExp, number][] = [[/top[ -]?left|upper[ -]?left/, 0], [/top[ -]?(mid|middle|centre|center)|upper[ -]?(mid|middle)|top$/, 1], [/top[ -]?right|upper[ -]?right/, 2], [/(mid|middle|centre|center)[ -]?left|left$/, 3], [/^(the )?(mid|middle|centre|center)( square)?$|^centre$|^center$|^middle$/, 4], [/(mid|middle|centre|center)[ -]?right|right$/, 5], [/bottom[ -]?left|lower[ -]?left/, 6], [/bottom[ -]?(mid|middle|centre|center)|bottom$/, 7], [/bottom[ -]?right|lower[ -]?right/, 8]];
  for (const [re, i] of map) if (re.test(q)) return i; return null;
};
const NUMW: Record<string, number> = { one: 1, two: 2, three: 3, four: 4, five: 5, six: 6, seven: 7 };

/** Handles one message during a duel. Returns null when the message is not part of it (normal chat carries on, the duel waits). */
export function stepDuel(raw: string, st: DuelState, score: Score, deps: DuelDeps = defDeps): DuelResult | null {
  const q = raw.toLowerCase().replace(/[’']/g, "'").replace(/\s+/g, ' ').trim();
  const sc = { ...score }; const d = { ...st.data };
  const end = (reply: string, s: Score, sug?: string[]): DuelResult => ({ reply: `${reply}\n\n${scoreLine(s)}`, suggestions: sug || ['Play again', 'Play something else', 'Open the games page'], state: null, score: s });
  const again = (): DuelResult => startDuel(st.game, st.level, sc, deps);

  if (QUIT.test(q)) { sc.me += 0; return { reply: `Duel ended. ${scoreLine(sc)} Say "play ${DUEL_NAMES[st.game]} against you" when you want revenge.`, suggestions: ['Play again', 'Play something else'], state: null, score: sc }; }
  const lv = levelIn(q); if (lv && /\b(go|be|make it|set|switch|play|mode)\b/.test(q) && lv !== st.level) { return { reply: `Switching to **${lv}** from the next game.`, suggestions: ['Quit'], state: { ...st, level: lv }, score: sc }; }
  if (/^(play again|again|rematch|new game|another)\b/.test(q)) return again();
  const miss = (msg: string): DuelResult | null => (st.misses >= 2 && !/\d|rock|paper|scissors|higher|lower|correct/.test(q) ? null : { reply: msg, suggestions: ['Quit'], state: { ...st, misses: st.misses + 1 }, score: sc });

  if (st.game === 'ttt') {
    const b: T.Mark[] = d.b.slice(); const you: 'X' | 'O' = d.you; const me: 'X' | 'O' = you === 'X' ? 'O' : 'X';
    const cell = parseCell(q); if (cell === null) return miss('Your move: type a number from 1 to 9 for the square you want.');
    if (b[cell]) return miss(`Square ${cell + 1} is taken. Pick an empty one.`);
    b[cell] = you; let w = T.winner(b);
    if (w) { sc.you++; return end(`${board3(b)}\n\nYou win. ${pick(TAUNT_LOSE, deps.rand)}`, sc); }
    if (T.full(b)) { sc.draw++; return end(`${board3(b)}\n\nA draw. ${st.level === 'hard' ? 'Against perfect play that is the best anyone can do.' : 'Close one.'}`, sc); }
    const m = T.aiMove(b.slice(), me, st.level === 'hard' ? 'perfect' : st.level, deps.rand); b[m] = me; w = T.winner(b);
    if (w) { sc.me++; return end(`I took square ${m + 1}.\n\n${board3(b)}\n\nThree in a row for me. ${pick(TAUNT_WIN, deps.rand)}`, sc); }
    if (T.full(b)) { sc.draw++; return end(`I took square ${m + 1}.\n\n${board3(b)}\n\nA draw.`, sc); }
    return { reply: `I took square ${m + 1}.\n\n${board3(b)}`, suggestions: ['Quit'], state: { ...st, data: { ...d, b }, misses: 0 }, score: sc };
  }
  if (st.game === 'c4') {
    const num = q.match(/\b([1-7])\b/)?.[1] ?? (Object.entries(NUMW).find(([w]) => new RegExp(`\\b${w}\\b`).test(q)) || [])[1]; const word = num ? +num : (/\b(left|first)\b/.test(q) ? 1 : /\b(right|last)\b/.test(q) ? 7 : /\b(middle|centre|center)\b/.test(q) ? 4 : 0);
    if (!word) return miss('Your move: type a column number from 1 to 7.');
    let b: number[] = d.b.slice(); const col = word - 1; if (b[col]) return miss(`Column ${word} is full. Choose another.`);
    b = drop(b, col, 1);
    if (winnerC4(b) === 1) { sc.you++; return end(`${board4(b)}\n\nFour in a row. You win. ${pick(TAUNT_LOSE, deps.rand)}`, sc); }
    if (C.isFull(Int8Array.from(b))) { sc.draw++; return end(`${board4(b)}\n\nThe board is full. A draw.`, sc); }
    const ac = aiCol(b, st.level, deps); b = drop(b, ac, 2);
    if (winnerC4(b) === 2) { sc.me++; return end(`I dropped in column ${ac + 1}.\n\n${board4(b)}\n\nFour in a row for me. ${pick(TAUNT_WIN, deps.rand)}`, sc); }
    if (C.isFull(Int8Array.from(b))) { sc.draw++; return end(`I dropped in column ${ac + 1}.\n\n${board4(b)}\n\nThe board is full. A draw.`, sc); }
    return { reply: `I dropped in column ${ac + 1}.\n\n${board4(b)}`, suggestions: ['Quit'], state: { ...st, data: { ...d, b }, misses: 0 }, score: sc };
  }
  if (st.game === 'rps') {
    const mv = /\b(rock|stone|r)\b/.test(q) ? 'rock' : /\b(paper|p)\b/.test(q) ? 'paper' : /\b(scissors?|s)\b/.test(q) ? 'scissors' : null; if (!mv) return miss('Say rock, paper or scissors.');
    const beats: Record<string, string> = { rock: 'scissors', paper: 'rock', scissors: 'paper' }; const hist: string[] = d.hist.slice();
    // On hard I counter the move you play most often; otherwise it is a fair random pick.
    let mine = pick(['rock', 'paper', 'scissors'], deps.rand);
    if (st.level === 'hard' && hist.length >= 3) { const cnt: Record<string, number> = {}; hist.forEach((h) => (cnt[h] = (cnt[h] || 0) + 1)); const fav = Object.entries(cnt).sort((a, b) => b[1] - a[1])[0][0]; if (deps.rand() < 0.6) mine = Object.keys(beats).find((k) => beats[k] === fav)!; }
    hist.push(mv); let y = d.y, m = d.m; let line: string;
    if (mv === mine) line = 'Same move. No point.'; else if (beats[mv] === mine) { y++; line = `${mv} beats ${mine}. Point to you.`; } else { m++; line = `${mine} beats ${mv}. Point to me.`; }
    const head = `You: **${mv}**, me: **${mine}**. ${line}`;
    if (y >= 3) { sc.you++; return end(`${head}\n\nYou took the round ${y} to ${m}. ${pick(TAUNT_LOSE, deps.rand)}`, sc); }
    if (m >= 3) { sc.me++; return end(`${head}\n\nI took the round ${m} to ${y}. ${pick(TAUNT_WIN, deps.rand)}`, sc); }
    return { reply: `${head}\n\nRound score: you ${y}, me ${m}.`, suggestions: ['Rock', 'Paper', 'Scissors'], state: { ...st, data: { y, m, hist }, misses: 0 }, score: sc };
  }
  if (st.game === 'guess') {
    const g = q.match(/\b(\d{1,3})\b/); if (!g) return miss('Guess a number between 1 and 100.'); const n = +g[1]; if (n < 1 || n > 100) return miss('Between 1 and 100, please.');
    const left = d.left - 1;
    if (n === d.n) { sc.you++; return end(`**${n}**. You got it with ${7 - left} ${7 - left === 1 ? 'try' : 'tries'}. ${pick(TAUNT_LOSE, deps.rand)}`, sc); }
    if (left <= 0) { sc.me++; return end(`Out of tries. It was **${d.n}**. ${pick(TAUNT_WIN, deps.rand)}`, sc); }
    const lo = n < d.n ? Math.max(d.lo, n + 1) : d.lo, hi = n > d.n ? Math.min(d.hi, n - 1) : d.hi;
    return { reply: `${n < d.n ? 'Higher' : 'Lower'}. ${left} ${left === 1 ? 'try' : 'tries'} left. It is between ${lo} and ${hi}.`, suggestions: [String(Math.round((lo + hi) / 2)), 'Quit'], state: { ...st, data: { ...d, left, lo, hi }, misses: 0 }, score: sc };
  }
  if (st.game === 'think') {
    const ans = /\b(correct|right|yes|yep|got it|that'?s it|spot on|bingo)\b/.test(q) ? 'ok' : /\b(higher|up|more|bigger|greater|above|go up)\b/.test(q) ? 'hi' : /\b(lower|down|less|smaller|below|go down)\b/.test(q) ? 'lo' : null;
    if (!ans) return miss('Tell me **higher**, **lower** or **correct**.');
    if (ans === 'ok') { sc.me++; return end(`Got it in **${d.tries}** ${d.tries === 1 ? 'try' : 'tries'}. Binary search never gets old.`, sc); }
    let lo = d.lo, hi = d.hi; if (ans === 'hi') lo = d.g + 1; else hi = d.g - 1;
    if (lo > hi) { sc.you++; return end('Those answers cannot all be true. Either you changed your number or I was fooled. I will call that your win.', sc); }
    const g = Math.floor((lo + hi) / 2);
    return { reply: `Then it is **${g}**. Higher, lower or correct?`, suggestions: ['Higher', 'Lower', 'Correct'], state: { ...st, data: { lo, hi, g, tries: d.tries + 1 }, misses: 0 }, score: sc };
  }
  // hangman
  const word: string = d.word, got: string[] = d.got.slice(), wrong: string[] = d.wrong.slice();
  const t = q.replace(/[^a-z]/g, ''); if (!t) return miss('Send a letter or the whole word.');
  if (t.length > 1) { if (t === word) { sc.you++; return end(`**${word}**. Right on the nose. ${pick(TAUNT_LOSE, deps.rand)}`, sc); } if (t.length === word.length) { wrong.push(t.slice(0, 1)); } else return miss(`That is not a ${word.length}-letter word. Send one letter or a ${word.length}-letter guess.`); }
  else { if (got.includes(t) || wrong.includes(t)) return miss(`You already tried **${t}**.`); if (word.includes(t)) got.push(t); else wrong.push(t); }
  if (word.split('').every((c) => got.includes(c))) { sc.you++; return end(`${hangView({ word, got, wrong, lives: d.lives })}\n\nSolved: **${word}**. ${pick(TAUNT_LOSE, deps.rand)}`, sc); }
  if (wrong.length >= d.lives) { sc.me++; return end(`${hangView({ word, got, wrong, lives: d.lives })}\n\nOut of lives. The word was **${word}**. ${pick(TAUNT_WIN, deps.rand)}`, sc); }
  return { reply: `${t.length === 1 && word.includes(t) ? 'Yes, that letter is in there.' : 'Nope.'}\n\n${hangView({ word, got, wrong, lives: d.lives })}`, suggestions: ['Quit'], state: { ...st, data: { ...d, got, wrong }, misses: 0 }, score: sc };
}

export const emptyScore = (): Score => ({ you: 0, me: 0, draw: 0 });
export const readDuel = (m: { userContext?: Record<string, any> }): { st: DuelState | null; score: Score } => {
  const u = m.userContext || {}; const s = u.duel as DuelState | undefined; const sc = u.duelScore as Score | undefined;
  return { st: s && typeof s === 'object' && s.game && s.data ? s : null, score: sc && typeof sc.you === 'number' ? sc : emptyScore() };
};
