// src/server/reviews.ts — customer reviews left from the tracking page. Only the person who made a finished request can leave one,
// once per request. The owner approves it (or it publishes by itself when auto-publish is on and the rating is 4 or 5).
import { findTicket, getSiteContent, readJson, saveSiteContent, update } from './store';
import { ownsTicket } from './ticketView';
import { getAutomation } from './automation';
import { notifyOwner } from './mail';
import { publishChange } from './liveVersion';
import { pushOwner } from '@/server/webpush';

const KEY = 'review-inbox';
export interface InboxReview { id: string; name: string; rating: number; text: string; at: string; status: 'pending' | 'published' | 'hidden' }

export const listInbox = () => readJson<InboxReview[]>(KEY, []);
const firstName = (n: string) => (n || 'Customer').trim().split(/\s+/)[0].slice(0, 30);

export async function submitReview(ticketId: string, contact: string, rating: number, text: string): Promise<{ ok: boolean; error?: string; status?: string }> {
  const t = await findTicket(ticketId.toUpperCase());
  if (!t || !ownsTicket(t, contact)) return { ok: false, error: "We couldn't match that request." };
  if (t.status !== 'COMPLETED') return { ok: false, error: 'You can leave a review once the job is done.' };
  const r = Math.min(5, Math.max(1, Math.round(rating) || 0));
  const body = String(text || '').replace(/\s+/g, ' ').trim().slice(0, 500);
  if (body.length < 5) return { ok: false, error: 'Please write a few words about your experience.' };
  const cfg = await getAutomation();
  const auto = cfg.reviews.autoPublish && r >= 4;
  let dup = false;
  await update<InboxReview[]>(KEY, [], (rows) => {
    if (rows.some((x) => x.id === t.id)) { dup = true; return rows; }
    rows.unshift({ id: t.id, name: firstName(t.name), rating: r, text: body, at: new Date().toISOString(), status: 'pending' });
    return rows.slice(0, 200);
  });
  if (dup) return { ok: false, error: 'You have already reviewed this request. Thank you.' };
  if (auto) await publish(t.id);
  else {
    void pushOwner({ title: `New ${r}-star review`, body: firstName(t.name), url: '/admin/board', kind: 'reviews' });
    void notifyOwner(`New ${r}-star review from ${firstName(t.name)}`, `<p>${'*'.repeat(r)} (${r}/5)</p><p>${body.replace(/[<>&]/g, '')}</p><p>Approve it in Admin > Automation.</p>`).catch(() => undefined);
  }
  return { ok: true, status: auto ? 'published' : 'pending' };
}

async function publish(id: string): Promise<boolean> {
  const rows = await listInbox(); const r = rows.find((x) => x.id === id); if (!r) return false;
  const c = await getSiteContent();
  if (!c.reviews.some((x) => x.id === `r-${id}`)) await saveSiteContent({ ...c, reviews: [{ id: `r-${id}`, name: r.name, detail: 'Verified customer', text: r.text, rating: r.rating, source: '', shown: true }, ...c.reviews] });
  await update<InboxReview[]>(KEY, [], (all) => { const x = all.find((y) => y.id === id); if (x) x.status = 'published'; });
  await publishChange().catch(() => undefined);
  return true;
}

export async function decideReview(id: string, approve: boolean): Promise<InboxReview[]> {
  if (approve) await publish(id);
  else await update<InboxReview[]>(KEY, [], (all) => { const x = all.find((y) => y.id === id); if (x) x.status = 'hidden'; });
  return listInbox();
}
