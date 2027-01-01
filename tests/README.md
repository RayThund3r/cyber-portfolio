# Browser test harness (optional, developer use)
`builder_e2e.py` runs the real builder pages in Chromium (React development mode, StrictMode on) against the real API handlers
(30 checks: start from scratch, tour, reloads, blocked storage, recovery, conflicts, delete). `reveal_test.py` checks the scroll animations.
They need Playwright + esbuild and a small bundling step (see the commands in NOTES.md round 7 / ask your developer). They are NOT needed to run the site.

## Premium
`premium.lib`, `premium.server`, `premium.route`, `premium.admin` and `premium.assistant` run in `run-all`. The real-screen check is `node tests/browser/premium.cjs` (after `node tests/build-server.mjs`); like the other browser tests it is not part of `run-all`.

## Festive effects and chat notices
`fx.scenes` and `fx.assistant` run in `run-all`. The real-screen check is `node tests/browser/fx.cjs` (after `node tests/build-server.mjs`): the real chat bubble and effects layer at phone width, every effect painting and cleaning up. `SHOTS=<dir>` keeps screenshots.
`search` (in `run-all`) checks site search ranking and what is searchable; `node tests/browser/search.cjs` its layout at phone width. `legal` (in `run-all`) checks the Privacy and Terms text, the owner's policy words, security.txt and the guides feed; `node tests/browser/legal.cjs` checks their layout at phone width and `node tests/browser/policies.cjs` the Admin Policies tab (real ContentPanel, save payload, date stamp). `place` (in `run-all`) checks that the chat, terminal and search text follow the Admin location. `node tests/browser/festive.cjs` checks the celebration flow (opening show, returns, folding strip, replay pill, reduced motion, solemn days) with timers sped up.
- `node tests/art.vector.test.cjs` checks every sample picture (the 14 gallery pieces and the 6 repair pictures) and the drawing kit: valid XML, deterministic, right size, no NaN/undefined/emoji, ids resolve, no script or external reference.
The real-browser version is `node tests/browser/art.cjs` (after `node tests/build-server.mjs`): every picture decodes and draws as an image, is the declared size and not blank, and the six chess shapes draw solid.
`node tests/browser/visual.cjs /tmp/sites /tmp/shots` (after `node tests/build-lib.mjs && node tests/browser/gen-sites.cjs /tmp/sites`) renders all six exported websites at desktop and phone widths down to 280 px and reports console errors and sideways overflow. Remember `node scripts/build-engine.mjs` after changing `engine/`.
- `node tests/media.test.cjs`: the admin picture library (validation, caps, the public `/media` route and its headers, the admin actions, the assistant entry).
- `node tests/browser/media.cjs`: mounts the real Portfolio admin panel in Chromium, uploads a picture, picks it for a project and saves, at phone width.
- `node tests/push.test.cjs`, `node tests/adminapp.test.cjs`: Web Push crypto and delivery, the installable Admin app (manifest, worker, actions, auto-lock rules) and the hidden admin button. `node tests/browser/adminapp.cjs` drives the Admin app tab in Chromium at phone width.

- `node tests/builder.pages.test.mjs`, `node tests/brand.test.cjs`, `node tests/builder.assistant.test.cjs`: multi-page routing, page palettes, the spam guard and idle lock, Try your brand and thumbnails, and the assistant entry. `node tests/browser/brand.cjs` checks every Pro design draws in a sandboxed thumbnail and the real BrandTray at 390 px.

`node tests/studio.fx.test.cjs` covers the studio effects, photo adjustments, history, guide dragging and the assistant commands. `node tests/browser/studio-fx.cjs` drives the real studio in Chromium (finish pixels, shadows, history, mouse and touch guide dragging, photo levels and curve); run it after `node tests/build-server.mjs`.

## Added in Rounds 104-105
- `security.netguard.test.cjs`: AI-provider address guard (private ranges, disguised IPs, internal names, DNS stubbed).
- `security.hostcookie.test.cjs`: the `__Host-sys_admin` production cookie and the old-name fallback.
- `builder.year.test.cjs`: customer-site copyright year rolls over (helper and the shipped script agree).
- `events.newyear.test.cjs`: year-end window, New Year tokens, moon dates beyond the table.
- `admin.newyear.test.cjs`: the owner's new-year checkup window/links and date-aware AI model notes.


## Added in Round 107
- `studio.layers.test.cjs`: fade maths (turns with the layer), 16 blend modes, photo pixelate/sharpen/grain/duotone on small pixel buffers, SVG mask output, history name and the assistant commands.
- `studio.mask.test.cjs`: hand-painted masks (cleaning, caps, stroke coordinates with rotation and flips, stamps), brush presets, the SVG mask output and stacking with Fade, and the assistant commands.
- `browser/studio-layers.cjs`: the real studio in Chromium: fade controls, real see-through pixels, blend results, photo effects on a busy test photo, phone tap sizes.
- `scripts.smoke.test.cjs`: `scripts/smoke.mjs` against a fake healthy site (must pass) and broken ones (must fail the right checks), plus the command line. Run the script itself after each deploy: `node scripts/smoke.mjs https://your-site`.
- `security.sharedlimit.test.cjs` now tests the sliding window with a fixed clock.

## Added in Round 108
- `visual.contrast.test.cjs`: reads the palette out of `globals.css` and checks contrast of the dim greys and accents in both modes, the 11px reading floor, the keyboard focus ring, the reduced-motion rule, that no button pairs `bg-accent` with black text, and that the looping pulses animate only transform and opacity.
