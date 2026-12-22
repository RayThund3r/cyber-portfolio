// Generated link-preview image (WhatsApp, Slack, X, LinkedIn...). No image file needed.
import { ImageResponse } from 'next/og';

export const alt = 'System Portfolio // Tech & Design Hub';
export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'center',
          padding: 80,
          background: 'radial-gradient(circle at 88% 18%, rgba(34,211,238,0.22), rgba(9,9,11,0) 46%), #09090b',
          color: '#f4f4f5',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', fontSize: 28, color: '#22d3ee', letterSpacing: 6 }}>
          <svg width="46" height="46" viewBox="0 0 32 32" style={{ marginRight: 18 }}>
            <rect x="1" y="1" width="30" height="30" rx="8" fill="#0d1f26" stroke="#22d3ee" strokeOpacity="0.55" />
            <path d="M19.6 3 8.6 17.4h5.8L12.4 29l11.2-15.4h-6Z" transform="translate(3.2 2.4) scale(.8)" fill="#22d3ee" stroke="#22d3ee" strokeWidth="1.4" strokeLinejoin="round" />
          </svg>
          SYS_PORTFOLIO.v1
        </div>
        <div style={{ display: 'flex', fontSize: 72, fontWeight: 800, marginTop: 28, lineHeight: 1.1 }}>
          Engineering digital systems &amp; hardware precision.
        </div>
        <div style={{ display: 'flex', fontSize: 30, color: '#a1a1aa', marginTop: 32 }}>
          Hardware repair technician &amp; UI/UX designer
        </div>
      </div>
    ),
    size
  );
}
