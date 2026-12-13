// src/lib/admin/palette.ts — the matching behind "search requests" in the admin command palette (Ctrl+K).
// Pure and fast: it ranks a few hundred requests in a millisecond on a phone. Type a reference (SYS-AB12CD or just AB12), a phone number
// (0752..., +256 752..., or the last digits), a name, an email, or a word from what the customer wrote.

export interface SearchableTicket { id: string; kind?: string; name?: string; email?: string; phone?: string; details?: string; status?: string; createdAt?: string }

const digits = (s: unknown) => String(s ?? '').replace(/\D/g, '');
/** Uganda numbers are written 0752..., 256752... or +256752...: compare them without the prefix. */
const national = (d: string) => d.replace(/^(?:256|0)/, '');

/** Higher is a better match; 0 means no match. */
export function scoreTicket(t: SearchableTicket, query: string): number {
  const q = String(query ?? '').trim();
  if (q.length < 2) return 0;
  const ql = q.toLowerCase();
  const id = String(t.id || '').toUpperCase();
  const qi = q.toUpperCase().replace(/\s+/g, '');
  let best = 0;
  if (id && id === qi) best = 100;
  else if (id && id.startsWith(qi)) best = 90;
  else if (id && qi.length >= 3 && id.includes(qi)) best = 80;

  const phoneLike = /^[\d\s+()-]+$/.test(q);
  if (phoneLike) {
    const qn = national(digits(q));
    if (qn.length >= 3 && national(digits(t.phone)).includes(qn)) best = Math.max(best, 70);
  }

  const name = String(t.name || '').toLowerCase();
  if (name) {
    if (name === ql) best = Math.max(best, 65);
    else if (name.split(/\s+/).some((w) => w.startsWith(ql)) || name.startsWith(ql)) best = Math.max(best, 60);
    else if (ql.length >= 2 && name.includes(ql)) best = Math.max(best, 50);
  }
  if (ql.length >= 3 && String(t.email || '').toLowerCase().includes(ql)) best = Math.max(best, 40);
  if (ql.length >= 3 && String(t.details || '').toLowerCase().includes(ql)) best = Math.max(best, 20);

  // Several words ("john screen"): every word must appear somewhere in the request.
  if (best === 0 && /\s/.test(ql) && !phoneLike) {
    const hay = `${t.id} ${t.name || ''} ${t.email || ''} ${t.phone || ''} ${t.details || ''}`.toLowerCase();
    const words = ql.split(/\s+/).filter(Boolean);
    if (words.length > 1 && words.every((w) => hay.includes(w))) best = 30;
  }
  return best;
}

/** The best `limit` requests for `query`, best first; equal matches show the newest first. */
export function searchTickets<T extends SearchableTicket>(list: T[], query: string, limit = 6): T[] {
  if (String(query ?? '').trim().length < 2) return [];
  return list
    .map((t) => [t, scoreTicket(t, query)] as const)
    .filter(([, s]) => s > 0)
    .sort((a, b) => b[1] - a[1] || String(b[0].createdAt || '').localeCompare(String(a[0].createdAt || '')))
    .slice(0, Math.max(0, limit))
    .map(([t]) => t);
}

/** Where the palette sends you to open one request. The Requests section reads `open` and expands that request. */
export const ticketLink = (id: string) => `/admin?tab=tickets&open=${encodeURIComponent(id)}`;
/** The `open` value from an address, only if it looks like a request reference (never anything else). */
export function openFromSearch(search: string): string | null {
  try { const v = new URLSearchParams(search).get('open') || ''; return /^[A-Za-z0-9-]{3,20}$/.test(v) ? v.toUpperCase() : null; } catch { return null; }
}
