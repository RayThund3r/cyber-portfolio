// src/app/api/admin/market/route.ts — owner side of the marketplace: products, orders, waiting list.
import { admin, fail } from '@/lib/admin/api';
import { audit } from '@/server/auth';
import { decideOrder, deleteOrder, deleteProduct, deliverEmail, listOrders, listProducts, listWaitlist, notifyWaitlist, saveProduct } from '@/server/market';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

export const GET = admin(async () => {
  const [products, orders, waitlist] = await Promise.all([listProducts(), listOrders(), listWaitlist()]);
  const paid = orders.filter((o) => o.status === 'paid');
  const month = Date.now() - 30 * 86_400_000;
  return {
    products, orders: orders.slice(0, 300), waitlist: waitlist.slice(0, 300),
    stats: { revenue: paid.reduce((n, o) => n + o.amountUGX, 0), revenue30: paid.filter((o) => Date.parse(o.paidAt) >= month).reduce((n, o) => n + o.amountUGX, 0), sales: paid.filter((o) => o.amountUGX > 0).length, free: paid.filter((o) => o.amountUGX === 0).length, pending: orders.filter((o) => o.status === 'pending' && o.txId).length, waiting: waitlist.length },
  };
});

export const POST = admin(async ({ body, req }) => {
  switch (body.action) {
    case 'product.save': return { product: await saveProduct(body.product) };
    case 'product.delete': await deleteProduct(String(body.id || '')); return { ok: true };
    case 'order.confirm': { const o = await decideOrder(String(body.id || ''), 'paid'); if (!o) fail(404, 'Order not found.'); if (o!.status !== 'paid') fail(400, 'This order has no transaction ID yet, so it cannot be confirmed.'); await audit(req, `order-confirm:${o!.id}:${o!.txId}`, true); return { order: o }; }
    case 'order.reject': { const o = await decideOrder(String(body.id || ''), 'rejected', String(body.note || '')); if (!o) fail(404, 'Order not found.'); await audit(req, `order-reject:${o!.id}`, true); return { order: o }; }
    case 'order.resend': { const o = (await listOrders()).find((x) => x.id === body.id); if (!o || o.status !== 'paid') fail(400, 'Only confirmed orders can be resent.'); return { sent: await deliverEmail(o!) }; }
    case 'order.delete': await deleteOrder(String(body.id || '')); return { ok: true };
    case 'waitlist.notify': { const p = (await listProducts()).find((x) => x.id === body.id); if (!p) fail(404, 'Product not found.'); return { sent: await notifyWaitlist(p!) }; }
    default: fail(400, 'Unknown action.');
  }
}, true);
