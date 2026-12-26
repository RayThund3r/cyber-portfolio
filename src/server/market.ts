// src/server/market.ts — storage and rules for the software marketplace: products, orders, waitlist, private downloads.
import 'server-only';
import crypto from 'crypto';
import { readJson, update } from './store';
import { emailCustomer, notifyOwner, SITE_URL } from './mail';
import { esc } from './util';
import { notify } from '@/lib/admin/auth';
import { pushOwner } from '@/server/webpush';
import {
  buyable, downloadState, licenseKey, normalizeProduct, visible, slugify,
  type Order, type Product, type WaitEntry,
} from '@/lib/market';

const PRODUCTS = 'market-products', ORDERS = 'market-orders', WAIT = 'market-waitlist';
const rid = (p: string) => `${p}-${crypto.randomBytes(4).toString('hex').toUpperCase().slice(0, 6)}`;

export const listProducts = () => readJson<Product[]>(PRODUCTS, []);
export const listOrders = () => readJson<Order[]>(ORDERS, []);
export const listWaitlist = () => readJson<WaitEntry[]>(WAIT, []);
export async function publicProducts(): Promise<Product[]> { return (await listProducts()).filter(visible).sort((a, b) => Number(b.featured) - Number(a.featured) || b.updatedAt.localeCompare(a.updatedAt)); }
export async function productBySlug(slug: string) { return (await listProducts()).find((p) => p.slug === slug && visible(p)) || null; }

export async function saveProduct(raw: unknown): Promise<Product> {
  let saved!: Product; let wentLive = false;
  await update<Product[]>(PRODUCTS, [], (all) => {
    const id = (raw as { id?: string })?.id; const prev = all.find((p) => p.id === id);
    const p = normalizeProduct(raw, prev); if (!prev) p.id = rid('PRD'); else p.id = prev.id;
    let slug = p.slug, n = 2; while (all.some((x) => x.id !== p.id && x.slug === slug)) slug = `${slugify(p.slug).slice(0, 54)}-${n++}`; p.slug = slug;
    wentLive = p.status === 'live' && (!prev || prev.status !== 'live') && !!p.downloadUrl;
    const i = all.findIndex((x) => x.id === p.id); if (i >= 0) all[i] = p; else all.unshift(p); saved = p;
  });
  if (wentLive) await notifyWaitlist(saved).catch(() => undefined);
  return saved;
}
export async function deleteProduct(id: string) { await update<Product[]>(PRODUCTS, [], (all) => { const i = all.findIndex((p) => p.id === id); if (i >= 0) all.splice(i, 1); }); }

// ---- waitlist ----------------------------------------------------------------------------------------------------
export async function joinWaitlist(email: string, productId: string): Promise<boolean> {
  let added = false;
  await update<WaitEntry[]>(WAIT, [], (all) => {
    if (all.some((w) => w.email === email && w.productId === productId)) return;
    all.unshift({ email, productId, at: new Date().toISOString(), notified: '' }); if (all.length > 5000) all.length = 5000; added = true;
  });
  return added;
}
/** When a product goes live: one email to everyone waiting for it (or for "any new software"). */
export async function notifyWaitlist(p: Product): Promise<number> {
  const all = await listWaitlist(); const todo = all.filter((w) => !w.notified && (w.productId === p.id || w.productId === 'any'));
  let sent = 0; const now = new Date().toISOString();
  for (const w of todo.slice(0, 80)) {
    const ok = await emailCustomer(w.email, `${p.name} is out now`, `<div style="font-family:system-ui,sans-serif;max-width:520px"><h2 style="margin:0 0 8px">${esc(p.name)} is available</h2><p>${esc(p.tagline)}</p><p><a href="${esc(SITE_URL)}/software/${esc(p.slug)}" style="display:inline-block;background:#06b6d4;color:#000;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">See it now</a></p><p style="color:#666;font-size:12px">You asked to be told when this was ready. Reply to this email if you would rather not hear from us.</p></div>`);
    if (ok) { sent++; w.notified = now; }
  }
  if (sent) await update<WaitEntry[]>(WAIT, [], (cur) => { for (const w of cur) if (todo.some((t) => t.email === w.email && t.productId === w.productId)) w.notified = now; });
  return sent;
}

// ---- orders ----------------------------------------------------------------------------------------------------
export async function createOrder(p: Product, who: { name: string; email: string; phone: string }): Promise<Order> {
  const now = new Date(); const free = p.priceUGX === 0;
  const o: Order = {
    id: rid('ORD'), productId: p.id, productName: p.name, name: who.name, email: who.email, phone: who.phone, amountUGX: p.priceUGX, network: '', txId: '',
    status: free ? 'paid' : 'pending', token: crypto.randomBytes(18).toString('hex'), licenseKey: licenseKey(crypto.randomBytes(16)), downloads: 0,
    createdAt: now.toISOString(), paidAt: free ? now.toISOString() : '', expiresAt: new Date(now.getTime() + p.linkDays * 86_400_000).toISOString(), note: '', auto: free,
  };
  await update<Order[]>(ORDERS, [], (all) => { all.unshift(o); if (all.length > 3000) all.length = 3000; });
  return o;
}
export async function findOrder(id: string) { return (await listOrders()).find((o) => o.id === id) || null; }
const same = (a: string, b: string) => a.trim().toLowerCase() === b.trim().toLowerCase();
export const ownsOrder = (o: Order, email: string) => !!email && same(o.email, email);

export async function submitPayment(id: string, network: Order['network'], txId: string, trustUpTo: number): Promise<{ order: Order | null; error?: string; trusted?: boolean }> {
  let out: Order | null = null; let error = ''; let trusted = false;
  await update<Order[]>(ORDERS, [], (all) => {
    const o = all.find((x) => x.id === id); if (!o) { error = 'Order not found.'; return; }
    if (o.status === 'paid') { out = o; return; }
    if (all.some((x) => x.id !== o.id && x.txId && x.txId === txId)) { error = 'That transaction ID was already used on another order.'; return; }
    o.network = network; o.txId = txId; o.status = 'pending'; o.note = 'Payment submitted, waiting for confirmation.';
    if (trustUpTo > 0 && o.amountUGX > 0 && o.amountUGX <= trustUpTo) { o.status = 'paid'; o.auto = true; o.paidAt = new Date().toISOString(); o.note = 'Accepted automatically.'; trusted = true; }
    out = o;
  });
  return { order: out, error: error || undefined, trusted };
}
export async function decideOrder(id: string, status: 'paid' | 'rejected', note = ''): Promise<Order | null> {
  let out: Order | null = null;
  let changed = false;
  await update<Order[]>(ORDERS, [], (all) => { const o = all.find((x) => x.id === id); if (!o) return; if (o.status === status) { out = o; return; } if (status === 'paid' && o.amountUGX > 0 && !o.txId) { out = o; return; } changed = true; o.status = status; o.note = note.slice(0, 200) || (status === 'paid' ? 'Confirmed.' : 'Payment could not be verified.'); if (status === 'paid') { o.paidAt = new Date().toISOString(); o.auto = false; } out = o; });
  if (out && changed && status === 'paid') await deliverEmail(out).catch(() => undefined);
  return out;
}
export async function deleteOrder(id: string) { await update<Order[]>(ORDERS, [], (all) => { const i = all.findIndex((o) => o.id === id); if (i >= 0) all.splice(i, 1); }); }

export const orderLink = (o: Order) => `${SITE_URL}/software/order?id=${encodeURIComponent(o.id)}&email=${encodeURIComponent(o.email)}`;
export async function deliverEmail(o: Order): Promise<boolean> {
  return emailCustomer(o.email, `Your download: ${o.productName}`,
    `<div style="font-family:system-ui,sans-serif;max-width:520px"><h2 style="margin:0 0 8px">Thank you, ${esc(o.name.split(' ')[0])}</h2><p>Your purchase of <strong>${esc(o.productName)}</strong> is confirmed.</p><p><a href="${esc(SITE_URL)}/api/market/dl?t=${esc(o.token)}" style="display:inline-block;background:#06b6d4;color:#000;padding:10px 18px;border-radius:8px;text-decoration:none;font-weight:600">Download</a></p><p>Licence key: <strong style="letter-spacing:1px">${esc(o.licenseKey)}</strong></p><p style="color:#666;font-size:12px">This private link works for a limited time and a limited number of downloads. You can also get it any time from <a href="${esc(orderLink(o))}">your order page</a>. Order ${esc(o.id)}.</p></div>`);
}

/** Counts one download and returns where to send the buyer, or the reason it is not allowed. */
export async function useDownload(token: string): Promise<{ url?: string; reason?: string }> {
  if (!/^[a-f0-9]{36}$/.test(token)) return { reason: 'This link is not valid.' };
  let result: { url?: string; reason?: string } = { reason: 'This link is not valid.' };
  const products = await listProducts();
  await update<Order[]>(ORDERS, [], (all) => {
    const o = all.find((x) => x.token === token); if (!o) return;
    const p = products.find((x) => x.id === o.productId); if (!p || !p.downloadUrl) { result = { reason: 'This download is not available right now. Contact us and we will sort it out.' }; return; }
    const s = downloadState(o, p);
    if (s === 'unpaid') { result = { reason: 'Payment has not been confirmed yet.' }; return; }
    if (s === 'expired') { result = { reason: 'This link has expired. Contact us with your order number and we will send a new one.' }; return; }
    if (s === 'used-up') { result = { reason: 'This link has reached its download limit. Contact us with your order number for a new one.' }; return; }
    o.downloads++; result = { url: p.downloadUrl };
  });
  return result;
}

/** Owner alert for a payment waiting to be checked. */
export async function alertOwnerPayment(o: Order, trusted: boolean) {
  void pushOwner({ title: trusted ? 'Software sale' : 'Software payment to check', body: String(o.id), url: '/admin/market', kind: 'money' });
  await Promise.all([
    notifyOwner(`[${o.id}] ${trusted ? 'Software sale (accepted automatically, please verify)' : 'Software payment to check'}`, `<p>${esc(o.name)} (${esc(o.email)}) paid <strong>UGX ${o.amountUGX.toLocaleString('en-US')}</strong> for <strong>${esc(o.productName)}</strong> via ${esc(o.network)}.</p><p>Transaction ID: <strong>${esc(o.txId)}</strong></p><p><a href="${esc(SITE_URL)}/admin/market">Open the marketplace</a></p>`),
    notify(`Software payment ${o.id}: UGX ${o.amountUGX.toLocaleString('en-US')} for ${o.productName} (${o.network} ${o.txId})${trusted ? ' - accepted automatically' : ' - needs your check'}`),
  ]);
}
export { buyable };
