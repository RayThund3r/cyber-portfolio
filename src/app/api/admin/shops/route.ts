// Operator view of the builder "cloud inbox": every shop with its usage, a kill switch, and a delete-data button. Admin only.
import { admin, fail } from '@/lib/admin/api';
import { listShops, purgeShop, setShopDisabled } from '@/server/cloud';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = admin(async () => ({ shops: await listShops() }));
export const POST = admin(async ({ body }) => {
  const id = String(body.id || ''), action = String(body.action || '');
  if (action === 'disable' || action === 'enable') { if (!(await setShopDisabled(id, action === 'disable'))) return fail(404, 'No such shop.'); return { ok: true }; }
  if (action === 'purge' || action === 'delete') {
    if (body.confirm !== id) return fail(400, 'Type the shop id to confirm.');   // a stray click or a replayed request can never wipe a shop
    if (!(await purgeShop(id, action === 'delete'))) return fail(404, 'No such shop.'); return { ok: true };
  }
  return fail(400, 'Unknown action.');
}, true);
