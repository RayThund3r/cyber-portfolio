import { admin } from '@/lib/admin/api';
import { clearCsp, cspSummary } from '@/server/cspReport';
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';
export const GET = admin(async () => cspSummary());
export const DELETE = admin(async () => { await clearCsp(); return { ok: true }; }, true);
