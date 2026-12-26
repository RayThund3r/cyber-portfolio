import type { Metadata, Viewport } from 'next';
import AdminAppRegister from '@/components/admin/AdminAppRegister';

export const metadata: Metadata = {
  title: 'Admin',
  robots: { index: false, follow: false },
  manifest: '/admin/manifest.webmanifest',   // installing from /admin gives the owner a separate Admin app, not the public site
  appleWebApp: { capable: true, title: 'Admin', statusBarStyle: 'black-translucent' },
  icons: { apple: '/pwa-icon?s=180&a=1' },
};

// Admin only: fixed 100% width, no pinch or double-tap zoom, so the panel stays put under your thumb.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#09090b',
};

export default function Layout({ children }: { children: React.ReactNode }) {
  return <div className="admin-lock" style={{ display: 'contents' }}><AdminAppRegister />{children}</div>;
}
