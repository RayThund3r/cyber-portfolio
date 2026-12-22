// src/lib/favicon.ts — the browser-tab icon follows the colour theme. One small SVG, recoloured; no image files needed.
export const FAV_COLORS = { cyan: '#22d3ee', amber: '#fbbf24', emerald: '#34d399' } as const;
export const faviconSvg = (c: string) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="8" fill="#09090b"/><rect x="1" y="1" width="30" height="30" rx="7" fill="none" stroke="${c}" stroke-opacity=".4"/><path d="M19.6 3 8.6 17.4h5.8L12.4 29l11.2-15.4h-6Z" fill="${c}" stroke="${c}" stroke-width="1.4" stroke-linejoin="round"/><path d="M19.6 3 8.6 17.4h5.8l3.2-3.8Z" fill="#fff" fill-opacity=".3"/></svg>`;
export function setFavicon(theme: string) {
  try {
    const c = (FAV_COLORS as Record<string, string>)[theme] || FAV_COLORS.cyan;
    const href = 'data:image/svg+xml,' + encodeURIComponent(faviconSvg(c));
    document.querySelectorAll('link[rel~="icon"], link[rel="shortcut icon"]').forEach((n) => n.parentNode?.removeChild(n));
    const l = document.createElement('link'); l.rel = 'icon'; l.type = 'image/svg+xml'; l.setAttribute('sizes', 'any'); l.href = href; document.head.appendChild(l);
  } catch { /* the default icon stays */ }
}
