// src/app/media/[file]/route.ts: serves pictures from the admin's picture library (/media/<id>.<ext>).
import { mediaBytes } from '@/server/media';

export const runtime = 'nodejs';

export async function GET(_req: Request, ctx: { params: Promise<{ file: string }> }) {
  const { file } = await ctx.params;
  const m = await mediaBytes(file);
  if (!m) return new Response('Not found', { status: 404 });
  return new Response(new Uint8Array(m.body), {
    headers: { 'Content-Type': m.mime, 'Cache-Control': 'public, max-age=31536000, immutable', 'X-Content-Type-Options': 'nosniff', 'Content-Security-Policy': "default-src 'none'; sandbox" },
  });
}
