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
