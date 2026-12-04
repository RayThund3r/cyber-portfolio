// src/lib/jarvis/screen.ts
//
// What is on the screen right now. A page (design studio, website builder...) publishes a tiny summary; the assistant reads it to answer
// "what am I looking at?" with facts about THIS design / site instead of guessing. Plain data, never executed.

export interface ScreenInfo {
  page: 'studio' | 'builder';
  /** Short facts, already phrased for a person. */
  facts: string[];
  ts: number;
}
interface S { __screen?: ScreenInfo | null }
export function publishScreen(info: Omit<ScreenInfo, 'ts'> | null) { if (typeof window === 'undefined') return; (window as unknown as S).__screen = info ? { ...info, facts: info.facts.slice(0, 12).map((f) => f.slice(0, 160)), ts: Date.now() } : null; }
export function getScreen(): ScreenInfo | null { if (typeof window === 'undefined') return null; const s = (window as unknown as S).__screen ?? null; return s && Date.now() - s.ts < 30 * 60 * 1000 ? s : null; }
