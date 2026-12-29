// src/lib/events/newYear.ts: year-end helpers for the festive calendar. Pure and offline.
// Ribbon and assistant texts may contain small tokens that are filled in for the day the visitor sees them, so the wording never needs
// editing each January:  {year} this year · {ny} the year being welcomed (next year in December, this year in January) ·
//                        {when} "in 4 days", "tomorrow" or "today" (counting to 1 January).

/** Whole calendar days from `now` (local date) until the next 1 January. 1 January itself is 0. */
export function daysToNewYear(now: Date): number {
  const today = Date.UTC(now.getFullYear(), now.getMonth(), now.getDate());
  const jan1 = Date.UTC(now.getMonth() === 0 && now.getDate() === 1 ? now.getFullYear() : now.getFullYear() + 1, 0, 1);
  return Math.round((jan1 - today) / 864e5);
}

/** The year being welcomed: next year while it is still December, this year from 1 January on. */
export const welcomedYear = (now: Date): number => (now.getMonth() === 11 ? now.getFullYear() + 1 : now.getFullYear());

export function fillYearTokens(text: string, now: Date): string {
  if (!text || text.indexOf('{') < 0) return text;
  const n = daysToNewYear(now);
  const when = n <= 0 ? 'today' : n === 1 ? 'tomorrow' : `in ${n} days`;
  return text.replace(/\{year\}/g, String(now.getFullYear())).replace(/\{ny\}/g, String(welcomedYear(now))).replace(/\{when\}/g, when);
}

/** Milliseconds from `now` to the next local midnight (+1 s so the new date is certain). Used to re-check the calendar while a tab stays open. */
export function msToMidnight(now: Date): number {
  const next = new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, 0, 0, 1);
  return Math.max(1000, next.getTime() - now.getTime());
}

/** True when the clock has just turned over into 1 January (used to fire the midnight fireworks for a visitor who is watching). */
export const isNewYearMorning = (now: Date): boolean => now.getMonth() === 0 && now.getDate() === 1;
