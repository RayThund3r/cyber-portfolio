// src/server/payguard.ts: checks shared by every place money is declared (repair/design deposits, website templates, software orders).
// A transaction ID may only ever be claimed once across ALL of them, and an obviously made-up one is never accepted automatically.
import 'server-only';
import { listTickets } from './store';
import { listOrders } from './market';

/** True when this transaction ID already appears on another ticket payment or another software order. */
export async function txUsedElsewhere(txId: string, except: { ticket?: string; order?: string } = {}): Promise<boolean> {
  const [tickets, orders] = await Promise.all([listTickets().catch(() => []), listOrders().catch(() => [])]);
  return tickets.some((t) => t.id !== except.ticket && t.payments.some((p) => p.txId === txId)) || orders.some((o) => o.id !== except.order && !!o.txId && o.txId === txId);
}

/** IDs that cannot be real mobile-money references: one repeated character, a short run, or common placeholders. Never auto-accepted. */
export function fakeLookingTx(txId: string): boolean {
  const s = txId.toUpperCase().replace(/[^A-Z0-9]/g, '');
  if (s.length < 6) return true;
  if (new Set(s).size <= 2) return true;
  if (/^(0123456789|1234567890|123456|1234567|12345678|123456789|654321|987654321|ABCDEF|ABCDEFG|QWERTY)/.test(s)) return true;
  if (/(TEST|FAKE|DUMMY|NONE|NULL|UNDEFINED|PAID|XXXX|0000|NOTHING|SAMPLE)/.test(s)) return true;
  return false;
}
