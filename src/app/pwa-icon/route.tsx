// src/app/pwa-icon/route.tsx — the app icon for "Add to Home Screen": /pwa-icon?s=192 (also 180 for iPhone and 512), and &m=1 for the
// "maskable" version that keeps the bolt inside the safe area, so Android can crop it to any shape. Drawn here, no image file needed.
import { ImageResponse } from 'next/og';

export const runtime = 'nodejs';

const SIZES = [180, 192, 512];

export async function GET(req: Request) {
  const q = new URL(req.url).searchParams;
  const s = Number(q.get('s'));
  const size = SIZES.includes(s) ? s : 512;
  const maskable = q.get('m') === '1';
  const bolt = Math.round(size * (maskable ? 0.5 : 0.62));
  return new ImageResponse(
    (
      <div style={{ width: '100%', height: '100%', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#09090b' }}>
        <svg width={bolt} height={bolt} viewBox="0 0 32 32">
          <path d="M19.6 3 8.6 17.4h5.8L12.4 29l11.2-15.4h-6Z" fill="#22d3ee" stroke="#22d3ee" strokeWidth="1.4" strokeLinejoin="round" />
          <path d="M19.6 3 8.6 17.4h5.8l3.2-3.8Z" fill="#ffffff" fillOpacity="0.3" />
        </svg>
      </div>
    ),
    { width: size, height: size, headers: { 'Cache-Control': 'public, max-age=86400, stale-while-revalidate=604800' } },
  );
}
