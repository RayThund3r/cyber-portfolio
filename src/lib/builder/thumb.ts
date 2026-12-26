// src/lib/builder/thumb.ts: the HTML shown in a gallery thumbnail.
// Classic designs are fully written out in HTML, so a thumbnail can drop every script (it is a static picture, and a frame without scripts
// would log "Blocked script execution" once per thumbnail). Pro designs are drawn BY their script from the site data, so stripping it leaves
// a blank white frame. That was the "live preview does not work on pro sites" bug: Pro thumbnails keep their scripts and run sandboxed.
export function thumbHtml(kind: string | undefined, html: string): string {
  return kind === 'pro' ? html : html.replace(/<script[\s\S]*?<\/script>/gi, '');
}
/** The sandbox for a thumbnail frame: scripts only where the design needs them, never same-origin, never forms, popups or navigation. */
export const thumbSandbox = (kind: string | undefined) => (kind === 'pro' ? 'allow-scripts' : '');
