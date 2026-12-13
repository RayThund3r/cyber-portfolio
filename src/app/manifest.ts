import type { MetadataRoute } from 'next';

// Lets phones offer "Add to Home Screen" / "Install app" with the right name, icon and shortcuts. Opens like an app (no browser bars).
export default function manifest(): MetadataRoute.Manifest {
  const m = {
    id: '/',
    name: 'System Portfolio // Tech & Design Hub',
    short_name: 'SYS_PORTFOLIO',
    description: 'Hardware repair technician and UI/UX design portfolio.',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    lang: 'en-UG',
    categories: ['business', 'utilities'],
    background_color: '#09090b',
    theme_color: '#09090b',
    icons: [
      { src: '/pwa-icon?s=192', sizes: '192x192', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?s=512', sizes: '512x512', type: 'image/png', purpose: 'any' },
      { src: '/pwa-icon?s=512&m=1', sizes: '512x512', type: 'image/png', purpose: 'maskable' },
    ],
    // Long-press the app icon on Android for these.
    shortcuts: [
      { name: 'Track a request', short_name: 'Track', url: '/track' },
      { name: 'Contact and book', short_name: 'Contact', url: '/contact' },
      { name: 'Play games', short_name: 'Games', url: '/games' },
    ],
  };
  return m as MetadataRoute.Manifest; // cast: a few of these fields are newer than some versions of Next's type
}
