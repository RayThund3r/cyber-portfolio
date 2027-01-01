# Merge notes (v7 unified)

This project merges three trees into one:

| Tree | What it contributed |
|---|---|
| **site-merged** (your merged tree, the base) | Server store, tickets + tracking, booking slots, payments, owner admin at `/admin` (Tickets, Studio, Templates, Sites, Portfolio, Insights, Data), Site Studio and live demos, template builder, Turnstile, light/dark mode, services/portfolio pages, SEO files |
| **WIP v6** | Builder upgrades: AI assistant panel, code editor panel, pricing + live exchange rates, readiness check, "pro" view page, Word export, scroll progress |
| **My upgrades (v3.5)** | New chat assistant (reasoning engine, rich cards, voice, files, hand-off, tour), terminal, Games page (17 games, stronger AI), extra admin screens (Overview/Pulse, Analytics, Chat Lab, Site, Health, Security, Board, Shell, Lab) |

## Setup (copy this whole folder over your project; no new npm packages are needed)
1. Copy `src/`, `scripts/`, `engine/`, `documentation/`, `tests/`, `next.config.ts` over your project. Keep your own `package.json`, `.env.local` and `public/`.
2. Environment: see `.env.example`. The important ones: `ADMIN_PASSWORD` (10+ characters), `RESEND_API_KEY` + `CONTACT_TO`, `NEXT_PUBLIC_SITE_URL`.
3. **On Vercel, connect free Upstash Redis** (Vercel > Storage > Upstash Redis > Connect). Without it Vercel wipes the disk on restart, so tickets, builder sites and analytics can disappear. The admin warns you when this is the case. Both naming schemes (`UPSTASH_REDIS_REST_*` and `KV_REST_*`) work.
4. Optional: `ADMIN_TOTP_SECRET` (authenticator-app 2FA; run `node scripts/make-totp-secret.mjs`), `ADMIN_WEBHOOK_URL` / `ADMIN_NTFY_TOPIC` (instant alerts), a Gemini/Anthropic/OpenAI key for the builder's AI panel (the builder works without it).

## How the conflicts were resolved
- **One admin, one login.** Your `server/auth` (cookie `sys_admin`, 2FA, IP allow-list, lockout, sign-out-everywhere, audit log) guards everything. `/admin` is still your Desk (tickets, bookings, portfolio, studio, templates). My extra screens live at `/admin/overview`, `/admin/analytics`, `/admin/chat`, `/admin/site`, `/admin/health`, `/admin/security`, `/admin/board`, `/admin/shell`, `/admin/lab`, share one frame with a command palette (Ctrl/Cmd+K), and are linked from the Desk's tool bar.
- **`/api/track` stays yours** (customer ticket lookup). Visitor analytics flow through your `/api/ev`, which now also feeds the richer counters (referrers, devices, hours, countries, games, chat questions, page speed).
- **Contact route** is yours (tickets, booking, emails). Chat hand-offs are saved as tickets marked `[Chat hand-off]`, so a missing email key can never lose a lead. My separate Inbox screen was dropped because Tickets already does that job.
- **Chat** is my new assistant, with your hooks ported: ticket tracking, builder, privacy page, CMS projects, Studio answers, WhatsApp, analytics, and chat opens requested before the lazy loader finishes are queued, not lost.
- **Storage** is your store with an added Upstash Redis back end (chunked large records, short atomic locks so two servers cannot overwrite each other). Without Redis it falls back to files as before.
- **Games** are at `/games` (nav, footer, chat and terminal know about it). **Announcement bar** is controlled from `/admin/site`.
- Chat and the admin frame never load on `/admin` or `/builder/edit`.

## Bugs found and fixed during the merge
- Builder `assetDataUrls` was not awaited in the admin route (project export could break).
- Single template store (two copies could disagree); template save now keeps price, tag and category.
- Cookie signing key on Vercel without Redis or secret changed on every instance (login loop). It is now derived once from the password with scrypt unless `ADMIN_SESSION_SECRET` is set.
- Layout and sitemap no longer crash the whole site if storage is down (built-in projects are used).
- Chat hand-off owner emails are awaited (serverless could cut them off), and every lead is persisted.
- Lock used two Redis commands (INCR then EXPIRE), so a crash between them could leave a lock forever. It is now one atomic `SET NX EX`.
- A chunked record read while a writer swapped versions was treated as "missing", which could make a read-modify-write overwrite good data. It now retries and, if still incomplete, throws.
- Client IP could be spoofed through `X-Forwarded-For`; platform headers are preferred and the proxy hop count is configurable (`TRUSTED_PROXY_HOPS`).
- Admin: "Clear log" for the sign-in log (leaves one entry saying it was cleared).
- 15-puzzle: about 1 in 40 hard boards returned an unsolved path when the optimal search timed out; now falls back to a weighted search (0 failures in 150 boards).
- Two regular expressions used the dotAll `s` flag, which TypeScript rejects when the project targets older than ES2018 (Vercel build error TS1501). Rewritten with `[\s\S]`, same behaviour (`lib/studio/import.ts`, `utils/chatEngine/sanitize.ts`).
- Analytics null crash on first load; admin overview route restored.

## Verification (honest)
- **Done:** type check of the whole tree (against shims), 84 integration checks (login, 2FA, tickets, booking, payments, builder orders and zip, contact, tracking, store locks and chunking, backup/restore, clear-log), ~50 chat/game/terminal regression suites, and real-Chromium end-to-end runs of the admin (desktop and phone: every screen, login/logout, palette, announcement showing on the public site) and of the public site + builder, all with zero console errors.
- **Not done:** a real `next build` / `next dev` on your project (my sandbox has no npm registry), real Upstash and Resend calls (tested against faithful stand-ins), and a visual review on real phones.
- Known and expected: `route.test.ts` prints 3 FAIL lines because it predates your ticket flow (a stored ticket now answers 200 even when email is not configured; that is the intended behaviour).
- The analytics counters in the extra admin screens live in Redis only (they do not fall back to files); with no Redis they reset on restart and the screens say so.
- The old admin test file (`admin.test.ts`) targeted my retired stand-alone login and is superseded.

## Round 2 (builder scrollbars, home training, admin access)
- Builder: scrollbars are now rounded and themed (editor panels via `.sb-slim`, the generated sites follow each template's colours and
  `color-scheme`); the preview viewer no longer shows a horizontal rail on desktop.
- Home training: taught answers now match typos, plurals and extra words ("what are your openning hours on sunday?"); Train screen gained
  Bulk teach (paste a FAQ), Suggest more ways to ask, Check every phrasing, and 8 more quick starts (`src/lib/admin/trainTools.ts`).
- Admin: /login, /signin, /dashboard, /owner, /administrator and /cms redirect to /admin. The live site only shows the ADMIN link after the
  latest build deploys successfully.

## Round 3
- Emoji → real SVG icons across site, admin, studio and builder chrome (`components/ui/Icon.tsx`, `components/builder/icons.tsx`).
- Builder: template gallery with Buy / Download on every preview (server-confirmed payment gates download), mobile dock, polished editor chrome.
- Home: live system status (internet + server via `/api/health`), visitor-location node (opt-in GPS, otherwise timezone), feature showcase with previews, "About the dev" (edit `src/data/devProfile.ts`), back-to-top button, scroll-bar scrub easter egg.
- Games: 7 new 2D games (snake, tetris, breakout, pong, flappy, whack, typing), guides + first-time hint, GameBuddy (live banter + chat), search, and owner games (Admin → Games, `/api/games`, sandboxed embeds).
- AI: `utils/chatEngine/gameKnowledge.ts` — guides baked in, game-aware help ("I'm losing"), owner games listed.
- Not verified here: real `next build`, browser rendering, live Upstash/Resend.

## Round 4 — WIP-v8 merge
v8 was compared file by file against this tree. It is an older line of the same project: everything in it was already here in newer form
(modular chat engine, Upstash-capable store, hydration-safe page motion, recover screen, unified admin). Nothing was overwritten.
Taken from v8 / fixed while merging:
- **One record per ticket** (`tickets/<ID>`, per-ticket lock + Redis lock, auto-migration of an old `tickets` list to `tickets-legacy`) now works on every store backend (Upstash, files, memory). Also used by bulk status, delete and import in Admin.
- `removeTree` now also drops the empty folder/index entry (deleting a site leaves nothing behind).
- `.gitignore` (adds `tests/.build*`), a hard-coded `/home/claude/proj` path in `tests/server.pro.test.cjs` made relative, storage tests made backend-agnostic.
- Deliberately NOT taken: v8's GSAP/SplitText page motion (this tree's Web-Animations version avoids hydration mismatches), its single-file chat widget and older portfolio page, its separate ScrollProgress bar (the nav already has one, now draggable).
- `node tests/run-all.mjs`: all green.

## WIP-v8 check
v8 (v7 cloud inbox + builder Pro, tests, stress harness) was diffed file-by-file against this tree. Everything in it was already present
(engine, cloud server, /api/site, Pro builder, tests); this tree only differs by later fixes (key-guess limits, body caps, icons, scrollbars).
Only v8-only files: `.gitignore.additions` (already in .gitignore) and the old top ScrollProgress bar (replaced by the nav's progress + scrub handle). Nothing needed merging.

## Round 3 follow-up
- Fixed: `ratioCss` was imported by the owner-games page and Admin → Games but not defined in `lib/games/ext.ts` (build breaker). Added.
- Browser smoke test (Chromium, 430px, touch): 7 new games, guide modal, owner-games section, home sections all render and take input with no JS errors.
- Editor mobile: icon-only Design/View toggle on phones, safe-area padding on the bottom tool bar, "double-tap" hint.

## Round 4 — world events, easter eggs
- `lib/events/calendar.ts`: offline world calendar (30 days: Uganda, Africa, faith incl. moon-based Eid/Ramadan/Diwali/Lunar New Year 2026-2030 (approx), world, seasonal, tech). Easter is computed.
- `lib/events/config.ts` + `/api/events` (public) + `/api/admin/events`: owner settings (master switch, effects, per-day off, custom "surprise" events, solemn mood = never any effects).
- Public: `EventRibbon` (dismissible, per event per day), `FxLayer` (confetti/snow/hearts/lanterns/stars/leaves/rain/matrix/barrel; none for reduced motion), preview any day with `/?event=<id>`.
- Assistant: `utils/chatEngine/worldTalk.ts` (holiday questions, well-wishes, upcoming days, event line on the first hello) + easter eggs; new `fx` site command.
- Easter eggs: cheat code (keys, or 8 swipes + 2 taps), typed words (party, matrix, snow, hearts, stars, barrel, sudo), console hello.
- Admin: new **Events** page (key `g` then `v`), and Overview shows when the site is marking a day.
- Checked in Chromium (ribbon, effects, eggs, admin add/hide/preview). Moon-based dates can differ by a day.

## Round 5 — status bar + cyber motion kit
- Home status strip rebuilt as `components/site/StatusTicker.tsx`: status badge pinned on the left (was cut in half on phones), the rest is a smooth ticker under 768px (pauses on touch), static above; plain swipeable row for reduced motion.
- Motion kit in `globals.css` (all behind prefers-reduced-motion): button light-sweep, HUD corner brackets (`data-tilt` / `.cy-card`), `.cy-glitch`, stepped hero-grid drift, tap ping, route-change line, `.cy-breath`.
- `components/site/CyberMotion.tsx` (route sweep, tap ping, `[SECTION // X]` labels decode on scroll), `SessionLine` (real time-on-site counter in footer), glitch 404, sweeping loading bar.
- Checked with real Tailwind CSS in Chromium at phone and desktop width; all earlier smoke tests still pass.

## Round 6 — stress test
- Harness: every public page (home, services, portfolio, contact, games, track, builder, privacy, 404) with the real nav, footer and chat, rendered with real Tailwind CSS at 320/390/768/1280px, plus behaviour tests (hostile chat input incl. XSS and 6000-char messages, all 24 games opened/closed with key mashing, game search, mobile menu + Escape, offline and server-down badge, contact/track bad input, terminal odd commands, Ctrl+K, themes, 240px width, reduced motion). 
- Fixed: 57px sideways overflow at tablet width (768px) caused by the top nav (links tighter, ASK_AI and long contact label shown from 1024px, short CONTACT label at tablet).
- Fixed: small touch targets now have an invisible larger hit area (`.hit`): footer links, theme dots, GPS button, DETAILS/PLAY_NOW/back links, logo.
- Scroll areas: inner panes (chat, terminal, modals, lists, code) now get a slim themed scrollbar (appears on hover on desktop, hairline on phones). The page itself keeps its hidden bar + nav progress line.

## Round 7 — cloud model tier + voice/text reasoning
- **Cloud AI (no download):** `src/server/llm.ts`, `src/app/api/llm/route.ts` (GET status, POST stream; per-IP rate limit, message validation, same-origin). Client in `remoteLLM.ts` (`checkCloud`, `generateCloud`, 14 s first-token timeout → rules fallback, 60 s cool-down). `AiPanel` shows "AI ON · CLOUD", visitors can TURN OFF. Order: on-device model > cloud > browser-direct `NEXT_PUBLIC_LLM_*` > rules. Env: `LLM_ENDPOINT`, `LLM_MODEL`, `LLM_API_KEY`, `LLM_LABEL`, `LLM_MAX_TOKENS`, `LLM_RATE_PER_MIN` (see `.env.example`).
- **Hosting kit:** `inference/Dockerfile` + `README.md` (llama.cpp + Qwen2.5 1.5B/0.5B GGUF; HF Space free CPU / Oracle free VM / Ollama). NOT tested here (no network); privacy page should mention chat text goes to the owner's inference server when cloud AI is on.
- **Voice/text:** `voiceText.ts` (fillers, "port folio" style mishears, spoken numbers, "no I meant…" corrections, negated commands "don't open…" now run nothing, mic commands "send it" / "cancel" / "stop listening" in Composer); `followUp.ts` ("and for a laptop?" swaps device/service in the previous question, "tell me more about X"); "open the builder", "best game", multi-command bare second half, new `mobile-apps` knowledge entry (honest: web/PWA, native apps owner-confirmed).
- Evaluation corpus of 98 typed/voice-style utterances: 85 → 93 pass (rest are expectation mismatches or intentionally unanswerable).
- **Build fix (Vercel, @types/react 19):** the global `JSX` namespace no longer exists; `JSX.Element` in `builder/{Editor,ProContent,icons}.tsx` replaced with an imported `ReactElement`. (Local typecheck had a React shim that hid it.)

## Round 8 — admin Cloud AI card + eggs
- Admin → Chat Lab → Insights: **Cloud AI** card (`components/admin/CloudAiCard.tsx`, `/api/admin/llm`): configured/online badge, host, model, ping, limits, and a test prompt that reports first-word time, total time and words/s. The key is never sent to the browser.
- **Admin easter eggs** (`components/admin/AdminEggs.tsx`, cosmetic only): type coffee / matrix / party / uptime / root / hello / 42 anywhere outside a text box; the cheat code (↑↑↓↓←→←→ B A) = "root mode" glow; `gg` scrolls to the top.
- **Assistant eggs** (11 more in `worldTalk.ts`): programmer joke, the cake is a lie, favourite colour, are-you-ChatGPT, error 418 coffee, Star Trek/DBZ/Star Wars lines, xyzzy/iddqd, undo. Whole-message matches only; normal questions are never hijacked.

## Round 9 — merge check: checkpoint-wip.zip
- The zip is an OLDER, smaller snapshot (146 files vs 361); its chat, admin, builder, server and pages are already in this tree in newer form, so nothing from them was taken (taking them would have been a downgrade).
- Taken (the only pieces not already here): **builder guided tour** (`components/builder/GuidedTour.tsx`, wired into our Editor with `data-tour` marks, a "?" button and a one-time first-visit offer; hook placed above the early returns), **icon set + emoji→icon map** (`lib/icons.ts`, new `components/ui/EmojiText.tsx`, used by chat bubbles: mapped emojis such as 👋 ✅ 📬 become line icons, unmapped ones stay as written, code spans untouched), **SVG favicon** (`app/icon.svg`).
- Not taken: v9 `components/ui/Icon.tsx` (ours has a different, typed API used across the site).

## Round 10 — voice and attachments rebuilt
**Voice** (`components/chat/{useVoice,useSpeech,useVoiceChat,VoicePanel,VoiceContext}`, `lib/voice/{prefs,speechText}`; the old `useVoiceInput` is gone)
- Continuous listening that survives pauses and restarts itself, live interim text, "hearing you" pulse, stops after two silent sessions, specific messages for blocked/missing mic, offline and unsupported language. Auto-send after ~1.6 s of silence (switchable).
- Spoken controls: "send it", "cancel / start over", "stop listening", "stop talking", "say that again". A continuous session never re-sends words already sent.
- Read-aloud (browser speech synthesis, free): per-reply speaker button, optional "read every reply", speed and voice choice, text cleaned for speech (markdown, icons, links, tickets, currency), sentence chunking (Chrome cuts long utterances), barge-in (talking stops the reading).
- Hands-free conversation: listen → send → read the answer → listen again. Language picker (13 languages for the mic; replies stay English). Settings remembered per device.
**Attachments** (`lib/imageTools.ts`, `utils/chatEngine/dataQA.ts`, `AttachmentTray`, `useAttachments`, `Composer`)
- Phone photos up to 25 MB are re-encoded (≤1600 px WebP/JPEG) instead of being refused at 2 MB; the chat says what it did ("Optimised 8.5 MB → 395 KB"). GIFs are not touched.
- Paste a screenshot/file into the box; camera button on touch devices; more text formats (TSV, YAML, INI, SQL, XML).
- Image look: main colours, dark/bright/low-contrast/blurry/transparent notes. CSV/TSV/log answers computed in the browser: rows, columns, average/total/median/highest/lowest of a column (with the matching row), most common, unique, duplicates, missing, error counts, most repeated error, time range. Overview line after sharing a CSV.
- Tray: tap a chip to preview (text or picture), one-tap questions built from the file ("Average price", "Any errors?").
**Tested:** unit suites (speechText, prefs, voice commands, dataQA, imageTools, engine file answers) + a Playwright run with a faked microphone/speaker/clipboard/8.9 MB photo (all green). NOT tested on real devices: Chrome's real recogniser, iOS Safari voice (continuous mode is flaky there), real HEIC photos (unsupported by most browsers).

## Round 11 — free hosted model, daily limits, passes, build-a-website
- `server/aiAccess.ts`: signed device cookie, per-device + per-IP daily limit (EAT day), passes (N answers or unlimited, N days), payment requests approved manually, refunds on upstream failure. `/api/llm` enforces it (429 `limit`), `/api/ai-pass` redeems/requests. Rules engine takes over when exhausted (`remoteLLM.cloudExhausted`).
- Chat: remaining count, "limit reached" row, `AccessPanel` (code / buy pass). Admin: `/admin/ai-access` (g+i).
- `lib/builder/draft.ts` + `utils/chatEngine/siteBuild.ts`: "build me a website" conversation → deterministic draft from our templates (placeholder reviews/stats hidden) saved via `/api/builder` → button to the private editor link. Optional AI wording is validated (`mergeCopy`).
- `inference/Dockerfile` MODEL=7b / MODEL_URL. Not tested against a real server; model file URL unverified.

## Round 12 — builder "I see nothing" + "Storage is full" fix
Root causes (reproduced in a real browser against the real gallery, viewer and editor code):
1. `.animate-page-in` (globals.css) used `animation-fill-mode: forwards` with a final `transform: translateY(0)`. The browser keeps that transform on the wrapper that surrounds EVERY page, and a transformed ancestor becomes the containing block of `position: fixed` children, so each full-screen overlay (template preview, purchase sheet, editor dialogs, games guide) sized itself to the whole PAGE (thousands of px tall), slid under the sticky nav, and its Close / Buy buttons were unreachable. Fix: `backwards` fill + final `transform: none`, and overlays now render through `components/ui/Portal.tsx` (directly under <body>) so no page wrapper can ever do this again.
2. Template previews run in a sandboxed frame (no storage, on purpose). The shop-style engine treated "storage blocked" as "storage full" and showed "Storage is full or blocked — export a backup soon." in every shop template preview, and some thumbnails stayed blank. `engine/app.js` now stays silent in preview mode (and warns at most once on the real site). Engine regenerated into `lib/builder/engine.generated.ts` and `lib/studio/engineData.ts`.
3. `/builder/view` was not in ChromeGate's hidden list, so the full site nav + footer were stacked around the full-height viewer. Added.
Verified in Chromium at 1905x932 and 390x844: all 20 templates open, overlay == screen size, Close and Buy reachable, content present, no storage toast, Esc closes, no page errors.

## Round 13 — builder: "I see nothing", for real this time (data loss, empty gallery, CDN dependence)
Round 12 fixed what the Nov-16 screenshot showed (page-tall overlay + storage toast). A deeper look found why the builder/editor can still look EMPTY on the live site:
1. **Server forgets sites.** On Vercel without Upstash Redis, `server/store.ts` falls back to `/tmp`, which is wiped whenever an instance restarts. The browser still had the link, the server answered 404, the editor dead-ended. (Reproduced with a disk wipe in `cold2.py`.)
   - `server/projects.ts`: `restoreProject()` + `restoreAsset()`; `api/builder`: actions `restore`, `restoreAsset`. A site can only be restored under a FREE id with the key the customer holds (existing id + other key → 409, so nobody can take over a site); empty/garbage copies are rejected; racing restores are safe (`createExclusive`).
   - `lib/builder/localCopy.ts`: every editor load/save writes a private copy (settings → localStorage, pictures → IndexedDB; all try/catch). On a 404 with a matching local copy the editor restores it silently and shows a green "restored from this device" banner.
   - `components/builder/ImportBackup.tsx`: open a backup `.json` (the editor's Backup button) as a new site; on the gallery, the recover screen and the editor's error screen. Backup files now carry template id/name.
2. **Gallery went empty if `/api/builder/templates` failed** → falls back to the built-in `PRESETS` (also when the list is empty). Verified with 500 / aborted / empty responses.
3. **Classic templates depended on a third-party CDN for layout.** New route `app/vendor/bootstrap/[file]` serves Bootstrap from our own domain (fetched once from jsDelivr/cdnjs/unpkg, verified genuine, cached). If you run `node scripts/vendor-bootstrap.mjs`, the static files in `public/vendor/bootstrap` take over automatically. `generate.ts` source order: live views = own domain → jsDelivr → cdnjs; exported zips = bundled copy or jsDelivr → cdnjs (small ES5 loader `__bsCss/__bsJs`). If every source fails, `SAFETY_CSS` (active only until `<html>` gets `bs-ok`) keeps the site readable: real menu bar, centred content, pictures that fit.
**Tests:** `tests/server.restore.test.cjs` (12 checks, in run-all) → whole suite green. Browser (Chromium, desktop 1905x932 + phone 390x844): `walk.py` 124/124 (gallery → preview of all 20 templates), `edit_audit.py` 40/40 (editor opens for all 20, both sizes), cold-restore after wipe on both sizes, gallery fallback (3 failure modes × 2 sizes), backup import, Bootstrap fallback order (6 scenarios).
**NOT verified:** real `next build` (no network in my sandbox); the live `/vendor/bootstrap` fetch from a real CDN; template pictures (Unsplash is unreachable from my sandbox, so photos show as blank boxes in my screenshots); real Bootstrap 5.3.3 rendering (I could only check the fallback chain and the no-Bootstrap safety net). Typecheck of the new/changed files showed no errors other than missing-React-types noise from my sandbox.
**Do this on Vercel:** connect Upstash Redis (SETUP_GUIDE) — then sites are never forgotten in the first place; the restore above is the safety net, not a substitute.

## Round 14 — AI Providers hub in the admin (free AI services, on/off from the panel)
Hugging Face now gates Docker Spaces, so hosting our own model is dropped as the default (inference/ kept). Instead the owner manages free OpenAI-compatible services from the admin:
- `server/llmProviders.ts`: catalogue (Groq, Gemini, OpenRouter, Mistral, Cerebras + up to 6 custom https endpoints), per-service on/off, API key (AES-256-GCM at rest, key derived from ADMIN_SESSION_SECRET/ADMIN_PASSWORD; never returned to the browser, only last 4 chars), model, daily cap, priority order, master switch, and the old env server (`LLM_ENDPOINT`) as provider "env". `streamWithFallback()` tries them in order; a failure before the first word puts the service to rest (429 → 90 s, 4xx → 5 min, else 20 s) and the next answers; if all fail the route refunds the visitor's quota and the chat uses its rules engine. Hosted APIs are never pinged for health (that burns free quota); the self-hosted env server keeps its cached health check. `repeat_penalty` is only sent to llama.cpp-style servers (hosted APIs reject unknown fields). Custom endpoints must be public https (SSRF guard: no localhost/private ranges/credentials in URL).
- `api/admin/llm-providers` (GET status, POST save/order/master/env/addCustom/removeCustom/test), page `admin/(pro)/ai-providers`, nav entry "AI Providers" (g p), CloudAiCard points to it. `api/llm` now uses `anyAvailable()` + `streamWithFallback()`. `streamCompletion(messages, signal, target?)` is backward compatible.
- Tests: `tests/server.providers.test.cjs` (20 checks) in run-all → green. Page rendered in Chromium with a mocked API at 1440 and 390 px (no console errors, no sideways scroll; test/order/toggle POSTs verified).
- NOT verified: calls to the real services (no network here). Default model names and base URLs are best-known values; the admin Test button shows the provider's own error if one is wrong. Free-tier limits are NOT hard-coded; the page tells the owner to check them and set a cap.

## Round 15 — security & stress pass

Found and fixed (each has a regression test in `tests/server.attack.test.cjs` / `server.stress.test.cjs`):
- **Lost updates on save** — the revision check ran outside the lock, so racing saves all "won". Re-checked inside `update()` (also re-checks the order lock).
- **Server 500 from hostile JSON** (`{"action":{"toString":1}}`) — `readJsonLimited` now drops `toString/valueOf/toJSON/__proto__` keys.
- Upload quota race, CSRF hole (Sec-Fetch-Site), unbounded rate-limiter memory, email reflection/auto-reply spam (`mailBudget`, stricter `EMAIL_RE`), pending access-request flood cap (150), forged X-Forwarded-For in admin analytics, microphone Permissions-Policy (voice was blocked), game iframes sandbox escape (`gameSandbox`), big-AI-body rationing.

Checked, nothing found: 240-page XSS fuzz of the builder, admin mutating routes (need x-admin + origin), pass-code strength, device-limit race on pass redemption (exactly 2 of 30 accepted).

Not verified: real `next build`, live Upstash/Resend/Groq, Bootstrap/remote images in sandbox.
Recommendations: connect Upstash Redis (otherwise Vercel `/tmp` data is wiped); script-src CSP not added (would risk breaking inline builder previews).

## Round 16 — more layouts
New builder layout options (all optional; existing sites unchanged because defaults match the old look):
- Features: cards / rows with icon / numbered steps / minimal. Stats: plain / cards. Gallery: grid / masonry / scrolling strip. Team: round / cards. FAQ: collapsing / all answers visible in two columns.
- Cards lift slightly on hover (only on devices with hover, and never with reduced-motion on). No new always-running animations.
- Test: `tests/builder.layouts.test.cjs` (every variant renders, survives sanitizing, bogus value falls back); browser-checked at 375px and 1200px for sideways overflow.
Not done: a full-site visual redesign — I kept the existing look so nothing you already like breaks.

## Round 17 — dev identity
- The owner contact defaults live in `siteConfig.ts` (the NEXT_PUBLIC_* env vars override them). Keep the repository private.
- About-the-developer block: lightning-bolt icon (replaces initials), WhatsApp / call / email buttons.
- Favicon is now a cyan bolt on the dark rounded square.

## Round 18 — Launch Pad + small-AI fixes
- Contact number corrected in the defaults.
- **Admin → Launch Pad** (`/admin/launch`, key `g x`): readiness score ring, status level, expandable step-by-step per mission (storage, login strength, 2FA, free cloud AI, email, mobile money, public URL, spam shield), links, and a copy-all block of the missing env variable names. Never shows values. Logic in `lib/admin/launch.ts`, API `api/admin/launch`, test `server.launch.test.cjs`.
- **Assistant (no-LLM mode) bugs found by probing 28 visitor questions and fixed:**
  - "what is react" answered with the location (typo-match "react"≈"reach" outscored the exact match) → retriever now weights fuzzy matches at 0.6.
  - "do you fix laptops" answered with factory-reset advice → added fix/repair phrases to phone/PC entries.
  - New KB entries: Track my request (/track), Who is Ray Thund3r. Payment entry now states mobile money (MTN/Airtel) + reference on Track page (supported by the Track page itself); other methods still "owner confirms".
  - Regression test `server.chatkb.test.cjs` (13 questions). The test build now includes `src/utils` so the engine runs in Node.
- Honest limit: this is the rules/retrieval engine only. It cannot reason like an LLM; real LLM quality comes from Admin → AI Providers (free Groq/Gemini key).

## Round 19 — assistant question battery (≈300 questions fired, simplest → silliest)
Ran greetings, slang, Luganda/Swahili, maths, definitions, repairs, pricing/business, advice, trivia, edge cases, abuse, safety and nonsense through `processChatQuery` with no model and no internet. Fixed everything that was wrong or empty:
- Definitions ("what is X") now answered from the glossary first (+35 terms: AI, ML, LLM, Python, database, server, Git, Figma, mobile money, bitcoin…); titles fixed (AI, Wi-Fi, UI vs UX).
- New `facts.ts`: capitals (~90 countries), Swahili/Luganda greetings, evergreen facts (speed of light, Nile source, Uganda currency/languages/independence…), contact-details handler (no longer confused with "recover WhatsApp"). Runs before game guide, which used to answer "speed of light" with Lights Out.
- New `moreFacts.ts` KB entries: swollen battery (safety), forgot PIN, WhatsApp recovery, install Windows, choosing a phone, WordPress, learn coding/design, freelance tips, delivery outside Kampala, hiring, discounts, data privacy, why choose / testimonials / experience (all honest: nothing invented).
- Smalltalk: which model, age, where do you live, sing/poem, rude remarks, feelings, hungry, "that was helpful". Bare "tell me more" with no history asks for a question.
- Slang: "hw much 4 screen", "my phn wont on". Light/dark mode commands ("dark mode", "turn off the lights"): new `mode` site command wired into the chat widget.
- Requests that need a real LLM (write code/essay/explain at length) now say so plainly instead of "I don't have a good answer".
- Retriever: typo matches count 0.6× (fixed "what is react" → location).
- Tests: `server.chatkb.test.cjs` (54 questions); test build now includes `src/utils`.
Limits: in this sandbox web lookup is offline, so open-ended trivia falls to the fallback; in production the web lookup and, above all, the cloud AI (Admin → AI Providers) handle those.

## Round 20 — internet answers, offline knowledge base, file reading, voice

**Internet answers (no more unrelated pulls)**
- `utils/chatEngine/webAnswer.ts`: questions are parsed (type + subject), candidates ranked, and a result is accepted only if the page title actually matches the subject; sentences are picked for relevance. Low-confidence results are dropped, volatile facts (office-holders, prices, populations) get a "may be out of date" note, only confidence ≥ 0.55 is cached.
- `webSearch.ts` tail rewritten around it. Tested against a mocked noisy Wikipedia (`tests/server.webanswer.test.cjs`, 24 checks). The real Wikipedia API could not be reached from the build sandbox.

**Offline knowledge base** (`utils/chatEngine/world/`, resolver `tryWorld`, runs right after `tryFacts`)
- ~100 countries (capital, currency, calling code, languages, continent), 118 elements, planets, 130+ tech acronyms, 21 programming languages, 32 companies, 43 events, 67 notable people, time zones, plus ~320 keyed facts (Uganda, first aid and health basics with no doses, business/branding/web, phones/PCs/security how-tos, nature, space, maths, inventions, arts, sport).
- Matching is strict (key must cover most of the question) so it falls through rather than answering the wrong thing. `tests/server.world.test.cjs` (56 checks, including "must not hijack" cases).

**File reading**
- `lib/docText.ts`: in-browser text extraction for PDF (Flate streams), DOCX, XLSX (as sheets/rows), PPTX (slides) using built-in DecompressionStream; bounded against zip bombs; honest note for scanned PDFs.
- `fileQA.ts`: no-model "summarize it" and "what does it say about X" that only quote the file. New kind `'doc'`, new extensions (docx/xlsx/pptx, srt/vtt/toml/py/js/ts/css) in the shared `attachmentRules` (server re-check uses the same rules). `tests/server.files.test.cjs` builds real fixtures on the fly.
- Images: size/colour/lighting only. Reading text inside pictures (OCR) is not included.

**Voice**
- Dictation: "plus two five six ..." → +256…, "ray at gmail dot com" → ray@gmail.com, "question mark/comma/full stop".
- Controls: "go ahead"/"send", bare "stop"/"pause", "speak slower/faster" (changes read-aloud rate).
- Read-aloud: phone numbers digit by digit, emails, UGX in words, %, °C, MB/GB, e.g./i.e. `tests/server.voice.test.cjs`.
- Not verifiable here: real microphone/recogniser behaviour on devices.

Caveat unchanged: no real `next build` here; type-checked changed modules, ran the full suite.

## Round 21 — file management: the assistant reads files and helps
- `utils/chatEngine/fileAdvice.ts`: from the text of a shared file it diagnoses ~20 error/crash patterns (disk full, permissions, DNS/timeouts, 4xx/5xx, BSOD codes, SMART/bad sectors, overheating, battery wear…) with a fixed plain-language meaning and next step; pulls totals, due dates, references and amounts from invoices/quotes/receipts; recognises a design/website brief and offers the owner hand-off; gives photos honest advice (size/colour only, repair hand-off). Used for the first reply, for "any errors?/how do I fix this?/what is the total?/when is it due?", and to adapt the one-tap question chips.
- "What files do I have?" lists them; Excel workbooks now answer table questions (row counts, averages…) like CSVs.
- UI: files already sent now show as removable chips ("In this chat") so a visitor can drop a file the assistant is using (`removeShared` in `useAttachments`, `shared`/`onRemoveShared` on `AttachmentTray`).
- Tests: `server.files.test.cjs` now 26 checks. Advice text is generic; only quoted/extracted values come from the file. No OCR for pictures.

## Round 22 — gap sweep
- Pasted error text (log line, stack trace, blue-screen code) is now explained in chat without needing a file (`diagnose` in `fileAdvice.ts`, hooked before the fact lookups; needs an error-like cue so ordinary sentences are untouched). +2 regression cases.
- Fuzzed the chat engine with 21 hostile inputs (empty, 50k chars, emoji floods, template/prototype strings, NULs): no throws, none slower than 1.5 s.

## Round 23 — closing the four open items
1. **Real services (can't be verified from the build sandbox):** Launch Pad → "Run live checks" (`lib/admin/liveChecks.ts`, `POST /api/admin/launch`, 8 s throttle). From the live server it tests storage round-trip (and whether it is persistent), the internet-answer pipeline against real Wikipedia, the Resend key (read-only call), and the public site address. Reports a plain fix per failure; never returns secrets.
2. **Voice on phones:** `lib/voice/recognition.ts` removes the repeated/cumulative results some Android browsers report in continuous mode ("hello hello world"). Used by `useVoice`. Needs a real-device test.
3. **Text in photos:** `lib/ocr.ts` + "Read the text in this picture" button. Uses the browser's built-in TextDetector where it exists (Chrome Android), otherwise Tesseract.js 5.1.1 loaded from jsDelivr only after the visitor taps (a few MB, one time). Result is stored on the file so summaries, error diagnosis and invoice answers work on it. Untested in a browser here; handwriting and poor photos read badly.
4. **AI key:** AI Providers → "Quick connect": paste a Groq/Gemini/OpenRouter/Cerebras key, the service is recognised from its prefix (`detectProvider`), saved encrypted, switched on and tested. Still needs the owner to create the free key.
- Also: fixed a TypeScript narrowing flag in `webAnswer.ts` (no behaviour change). Tests: launch 16 checks, voice 35.

## Round 24 — depth pass on files and the knowledge base
- **Real-PDF reader (important fix):** the first PDF extractor only worked on hand-made files. PDFs from Word, Chrome, LibreOffice, Google Docs use subset fonts with glyph codes, compressed object streams and per-page resources, and returned NO text. `lib/pdfText.ts` now parses objects (incl. object streams), page tree order, `/ToUnicode` CMaps, hex and literal strings, text positioning (lines, wide gaps → spaces) and rejoins wrapped lines. Verified against real Chromium, LibreOffice and qpdf-compressed PDFs (word count within 1% of `pdftotext`), plus real docx/xlsx/pptx made by python-docx/openpyxl/python-pptx. Password-protected PDFs are reported as such. Fixtures in `tests/fixtures/`. Not handled: scanned PDFs (no text layer), PDF forms/annotations, right-to-left shaping.
- **Knowledge base +~300 answers and a dictionary:** places and distances (Kampala–Entebbe/Jinja/Nairobi…), design/web/software, health curiosities (no doses), history/civics basics (neutral), study/work skills, authors/inventors, internet/hardware, a ~90-word dictionary with synonyms, greetings in 12 languages, "square of N", "what time zone is X". Fixed wrong answers found by a 130-question sweep (e.g. "tallest building in Africa" returned Burj Khalifa; "is coffee bad for you" returned phone liquid-damage advice; "where is Kampala" returned the owner's address) by requiring a key to cover ≥75% of the question. World test: 94 checks.
- Still unanswerable offline by design: who currently holds an office, live prices/weather/news. Those need the web path (Wikipedia/provider), which can't be tested from the build sandbox; Launch Pad → Run live checks tests it from the live server.

## Round 25: merge review of `c7b5e356-site-merged.zip`
The incoming build is an older lineage (177 files; none of Rounds 15–24, and it lacks our live-currency pricing, `/api/rates`, pro admin pages, chat engine, voice, files).
Merged (new to us, self-contained):
- **Admin → CUSTOMERS** tab (people grouped from requests, repeat customers, WhatsApp/call links, CSV with formula-injection guard).
- **Admin → SETTINGS** tab: business details (override WhatsApp/email/hours/location everywhere, incl. the chat), social links (shown in footer), Google/sharing title+description (via `generateMetadata`), chat on/off switch, **maintenance mode** (`MaintenanceGate`; `/admin` keeps working). Their announcement bar was left out: ours (`/admin/site`) already has one.
- `lib/siteSettings.ts` (validator drops `javascript:`/`data:` links), `lib/safeText.ts`, `SiteSettingsContext`, `applySiteOverrides`, store `getSiteSettings/saveSiteSettings`, API `settings.get/save` (audited), test `server.settings.test.cjs` (9 checks).
Not merged, on purpose:
- Smart content-based pricing + PRICING tab: our `lib/builder/pricing.ts` is the live-currency price used by checkout; theirs would replace how customers are charged (and its rates are placeholders). Worth a deliberate decision, not a silent swap.
- Drag-and-drop `useSortable`, icon/emoji pass, other differing files: ours are newer (82 differing files were checked as older versions of what we already have).
Verified: full suite ALL GREEN. Not verified: real `next build`; the new tabs/maintenance page not seen in a browser.

### Round 25b: optional features (OFF by default, switch in Admin → SETTINGS → OPTIONAL FEATURES)
- **Smart pricing** (`lib/builder/smartPricing.ts`, own file; live-currency `pricing.ts` untouched). ON: price follows the site's contents, template price is the minimum, free templates stay free, live price + breakdown in the buy dialog, server recomputes at checkout (`priceNow(templateId, config)`). The rate card editor (PricingPanel) appears under SETTINGS once the switch is saved ON. Default rates are placeholders: review before enabling. Pro (Site Engine) sites are never repriced.
- **Drag and drop**: `useSortable` handle on repeating items (mouse/touch/keys) and drop-a-picture on picture fields; arrow buttons unchanged.
- Tests: 14 checks in `server.settings.test.cjs`. Not browser-tested (no `next build`).

## Round 26: Vercel type errors + chat hand-off
- Build fix: the merged panels used icon names (`message-circle`, `grip`, any string) the small `components/ui/Icon` doesn't type. New `components/ui/IconAny.tsx` draws any icon from `lib/icons.ts`; CustomersPanel, SettingsPanel, MaintenanceGate, FieldForm use it.
- Hand-off (`utils/chatEngine/handoffText.ts`): the raw chat is no longer sent by default. Required info only: the assistant's worked-out brief, else the visitor's own substantive messages (greetings/"ok thanks"/repeats dropped, max 3). History is added only when ticked: "include chat history" beside Continue on WhatsApp; "Also include the chat history" in Send-to-owner (pre-ticked only when there is nothing else to send); contact page shows a summary with a checkbox. WhatsApp text now reads as a message (greeting, what I need, ask to reply on WhatsApp). 9 tests.

## Round 27 — Admin overhaul
- New sidebar shell + top bar (replaces the old top tab strip); mobile gets a section chip row.
- New kit pieces in components/admin/ui.tsx (StatusPill, KindBadge, Avatar, Banner, Chips, ListRow, compactUGX, redesigned Stat/Field/AreaChart).
- Panels split out of app/admin/page.tsx: Overview, TicketsPanel, TicketEditor, CustomersPanel, PortfolioPanel, TemplatesPanel, SitesPanel, InsightsPanel, SettingsPanel, DataPanel; logic unchanged, visuals restyled.
- Verified in a real browser (esbuild + Playwright, mocked API). Not verified: real `next build`, live data, light mode.
- Round 27b: login redesigned; Studio list restyled; light-mode fixes (status text shades in globals.css, chart strokes use theme vars).

## Round 28 — AI providers fix + admin motion
- server/llmModels.ts: model discovery (parse /models, drop speech/embedding models, flag retiring ones), best-model picker, plain-language error explanations.
- Defaults updated: Groq openai/gpt-oss-20b (llama-3.1-8b-instant shuts down 16 Aug 2026), Gemini gemini-2.5-flash-lite (2.5-flash retired 1 Dec 2026), Cerebras gpt-oss-120b. A saved model equal to an OLD default is upgraded automatically.
- Test button: checks key + model through the free models list first (no chat quota), refuses repeat clicks within 15 s, explains 429/404/401 clearly, offers suggested models. Quick connect auto-picks a working model.
- AI Providers page: "Load models" + model dropdown, recommended-model link, retiring warnings, clickable suggestions.
- Admin motion (globals.css adm-*): staggered rise, count-up numbers, chart line draw, bar grow, skeleton shimmer, hover lift; all off under prefers-reduced-motion.

## Round 29 — /track overhaul
- Restyled tracking page: plain-language 'what happens now' per stage, stepper, numbered mobile-money steps with copy buttons, payments list, update timeline, silent refresh every 3 min (max 8), remembers recent references (and phone only if ticked) on the device, auto-opens from ?id= when a phone is remembered.
- Admin 'Reply on WhatsApp' text now includes the /track?id= link (emails already did).

## Round 30 — Trust content (Admin → Content)
- New lib/siteContent.ts + server store key `site-content`; admin actions content.get / content.save (revalidates the site); tests/server.content.test.cjs.
- Admin → Content tab (ContentPanel): Reviews, Prices (starter list), FAQ, Guides (draft/publish, mini-markdown), Promise & headline numbers, Local & map (areas, directions, Google Maps + review links).
- Public: StatsStrip + ReviewsSection on home; PriceList, PromiseCard and owner FAQ (+ FAQPage JSON-LD) on /services; MapCard + PromiseCard on /contact; /guides and /guides/[slug] (server-rendered, 404 for drafts), added to sitemap and footer.
- Layout JSON-LD LocalBusiness now follows Settings (address, phone, hours, social sameAs) plus hasMap/areaServed.
- Everything is hidden until the owner adds content; nothing is invented.

## Round 31 — more GSAP (all via lib/useGsapEffects.ts, lazy, reduced-motion safe)
- New hooks: useStaggerIn (children of [data-stagger] rise in on scroll), useCountUp ([data-count] numbers), useParallax ([data-parallax] drift, mouse devices only).
- Used on: Trust sections (stats count-up, reviews/prices/promise stagger), home hero grid parallax, services "How it works" steps, /track stepper (line fill + dot pop + current-step pulse).
- Portfolio grid left on framer-motion (already animates filtering; mixing both would fight over transforms).
- Verified wiring with a GSAP stub in a real browser (no errors, nothing left hidden); real GSAP timing/feel not verified here.

## Round 32 — scroll-driven background
- New `components/fx/ScrollScene.tsx`, mounted in `app/layout.tsx` inside `ChromeGate` (so not on /admin, builder edit/view). Two soft accent orbs drift on slow loops tied to scroll position; faint dashed "data stream" lines at the page edges flow with scroll (down when scrolling down, back up when scrolling up); everything brightens while scrolling fast and settles when still.
- Transform/opacity only, a single rAF loop that sleeps when the page is still, no GSAP dependency, renders nothing under prefers-reduced-motion. Calmer in light mode (globals.css).
- Verified in the harness only (movement, boost decay, no errors). Real-device feel and `next build` not verified.

## Round 33 — change login from the panel
- Admin → Security → "Change your login": change password and turn 2FA on/rotate/off, saved in storage (password as scrypt hash). Every change needs the current password (+ current 2FA code); other devices are signed out, this one stays in; owner is notified.
- Saved values beat the Vercel variables, EXCEPT: if ADMIN_PASSWORD / ADMIN_TOTP_SECRET is later edited in Vercel, the saved value is ignored (fingerprint of the env value is stored) → lock-out recovery is always "edit the variable + redeploy". Needs permanent storage (Upstash), otherwise the panel says so.
- server/auth.ts: checkPassword/verifyTotp/totpRequired/adminConfigured are now async. New tests/server.creds.test.cjs. Unverified: `next build`, live UI.

## Round 34 — authenticator system + AI admin fixes
- Security → Two-factor: real QR code (new dependency-free `lib/qr.ts`, decode-verified for versions 1–10), manual setup key, Microsoft Authenticator instructions, test code, confirm password, then 8 one-time recovery codes (hashed; usable in the login code box; regenerate/turn off need password). Replay guard is now per secret. Login code box accepts recovery codes.
- Admin → Chat → "Cloud AI" card now reflects the whole provider chain (Groq/Gemini/… + own server) and its Test uses the real fallback chain (was only LLM_ENDPOINT, so it said NOT SET UP while providers worked).
- Chat assistant now receives the owner's prices/FAQ/promise/areas (Admin → Content) via `contentFacts()` → `setOwnerFacts()` → prompt "OWNER FACTS". LLM path only; the offline rules engine is unchanged.
- Unverified: `next build`, live UI of the Security page.

## Round 35 — stress audit fixes
- PageMotion no longer imports GSAP statically (lazy via loadGsap, mouse users only); magnet no longer jitters over child elements.
- BackgroundFX: removed the duplicate scroll-progress bar (SiteNav has the real one) and its per-scroll layout read.
- No background-tab polling: useNetStatus (/api/health) and useAiStatus (/api/llm) only poll while the tab is visible.
- Chat "run in terminal" now actually works: the home-page terminal listens to the terminal bus (queued commands run on arrival). Removed the unused components/terminal/Terminal.tsx.
- Admin Board: edits made <500 ms before leaving the page are flushed instead of lost.
- .env.example documents the previously undocumented optional variables.
- tests/engine.cloud.test.mjs runs on a pinned 10:00 clock: the three booking scenarios failed after ~22:00 only because no slots remain "today" (confirmed by re-running at a faked 07:00).
- NOT changed (needs a real build to verify): layout reads (getProjects/getSiteSettings/getSiteContent) use uncached Upstash fetches, which likely makes every public page dynamic. Check the Vercel build output: "○" = static, "ƒ" = dynamic.

## Round 36 — live updates + spam filter
- Live updates: `server/liveVersion.ts` (version stamp, `publishChange()`), `/api/version`, `components/site/LiveUpdates.tsx` mounted in the root layout. Every owner save (admin() wrapper for all mutating admin routes, plus publishChange in the main admin + studio routes) bumps the stamp. Open pages check on load, tab visible, Safari `pageshow` (bfcache), focus, online and every 20 s while visible → `router.refresh()` + a `site:updated` event (announcement bar, events and games refetch). `useApi` also reloads on visible/pageshow. Cause on iPhone: Safari restores pages from bfcache and pauses timers, so nothing asked for new data.
- Spam filter: `lib/spamFilter.ts` (scored, each point has a reason), `server/spam.ts` (settings + log), applied in `/api/contact` (contact form, repair booking, chat hand-off): clear spam refused (422, friendly message; bots get a silent OK), doubtful messages saved as "[Possible spam]" without emailing the owner. Admin → Security → "Spam & nonsense filter": on/off, Relaxed/Normal/Strict, blocked words, extra on-topic words, list of what was caught. Contact form sends `elapsedMs`. Shop-site (cloud) orders/bookings are NOT filtered (the offline-first engine retries errors).
- Tests: tests/server.live.test.cjs, tests/spam.test.cjs. Unverified: `next build`, real iPhone behaviour.

## Round 37 — chat redesign, voice mode, file reading, builder polish
- Chat: slim header (no scanline); the "⋯" menu now holds voice conversation, WhatsApp hand-off, reply style, help, export, size, clear, and the AI status. Composer: "+" menu (photo/file), mic swaps to send when you type, no hint clutter. Emojis replaced by icons in chat.
- New `VoiceMode.tsx` (orb states, live captions, tap to interrupt, settings sheet) driven by `startSession/endSession/tapOrb` in `useVoiceChat.ts`. `VoicePanel.tsx` removed. Not tested on a real device/microphone.
- File reading: cloud/remote AI now receive file text (redacted, ~10k chars); images use OCR text only (no vision). Attachment tray now says file text is read to answer.
- Builder editor: icon top bar, grouped zoom/device controls, wider panels, save status inline. Template/content emojis (generated site cards) intentionally unchanged.

## Round 38 — from the older merged snapshot
- Admin → Calendar tab (month view of booked visits), `components/admin/CalendarPanel.tsx`; chevron icons added to `ui/Icon.tsx`.
- `tests/noemoji.test.cjs` (source scan; registered in run-all) — remaining emoji/glyphs in admin, chat, builder chrome and studio replaced with icons or words.
- Old tests kept in `tests/legacy/` (not run); `documentation/ADMIN.md` rewritten for the current admin.

## Round 39 — strictly no emoji
- Interface, chat texts, builder templates/drafts, studio engine and the generated-site engine contain no emoji (tests/noemoji.test.cjs scans all of src/ and engine/; allowed: lib/icons.ts table, speechText.ts patterns, studio engineData glyph keys that are swapped for SVG at run time).
- Card icons and favicons are now icon names (`star`, `rocket`…); old projects that stored an emoji still render (mapped to the nearest icon, else dropped). Builder icon picker shows icons.
- Chess pieces / checkers crown / star ratings drawn as SVG. Chat replies had emoji removed at source; `EmojiText` now drops any leftover emoji instead of showing it.
- `engine/app.js` got an `IC()` icon helper; engine.generated.ts rebuilt.

## Round 40 — Art gallery
- Public `/art` (masonry grid, category chips, full-screen viewer with swipe/arrow keys), in nav/footer via `lib/siteMap.ts`, sitemap and chat navigation.
- Admin → Build → **Art** tab (`components/admin/ArtPanel.tsx`): pick a picture, it is shrunk on the device (`lib/artImage.ts`, ~380 KB + thumbnail), saved through `/api/admin/art`. Pictures live under their own keys (`art-img-<id>`, `art-thumb-<id>`), list in `art-list`; served by `/api/art/<id>` with a year-long cache (URL carries `?v=`).
- `admin()` gained an optional body-limit argument. Test: `tests/art.test.cjs`. The Backup & data download does NOT include artwork pictures yet.

## Round 41 — Art gallery v2
- /art rebuilt: spotlight hero, category chips with counts, search, sort, masonry/grid toggle, zoomable viewer (filmstrip, slideshow, fullscreen, share links `?piece=`), commission band.
- Each piece stores a vivid `color` and average `tone` (computed in the browser on upload) used for glows.
- Contact page accepts `?ref=<title>` to start the message.
- Not run in a real browser; `next build` unverified. Artwork is not part of the Backup download.

- Art admin: Download backup / Restore from backup (full pictures, restores only missing pieces) and Refresh glow colours for older pieces.

## Round 42
- Optional Telegram + CallMeBot WhatsApp alerts (lib/admin/auth.ts notify), optional Plausible/Umami script (layout), Health checklist rows, visitor text stripped of emoji (server/util.ts clean), ADMIN.md optional setups.

## Round 43
- Art page checked in a real Chromium render (desktop and phone): hero headline size, viewer buttons on phones.

## Round 44
- Eight drawn sample pieces (server/artDemo.ts) show on /art while no real piece exists; they vanish on the first real save. Notice in Admin → Art.

## Round 45
- Fixed TS1117 (duplicate keys "Save"/"Saved" in the Swahili and Luganda tables in src/lib/studio/engineData.ts; that file is generated by scripts/studio/extract_engine.py, so re-running it would bring them back, so keep this copy).
- Whole-project syntax pass with esbuild (448 files), use-client placement and server-import checks: clean.

## Round 46
- Vercel type check compiled tests/legacy/*.test.ts (stale). Renamed to .ts.txt. If those three .ts files already exist in the repo, DELETE them (a zip merge cannot remove files), or add "tests" to tsconfig exclude.

## Round 47
- Art viewer: directional slide/blur transitions between pieces (also in the slideshow, with a progress bar), the picture follows your finger when you swipe, new glass info panel (kind/year/format/size, colours, tools, previous/next cards), 14 sample pieces.

## Round 48
- Art tiles: caption shade is its own layer that eases in before the words (no more words blending into the picture); tiles rise in as they scroll into view; press feedback on touch; lighter shade on phones.

## Round 49 - shop features
- Packages (design / repair / remote): edit in Admin > Content > Packages (starter list available). Shown on /services and /remote; "Choose" prefills the contact form.
- Repair request photos: up to 3 per request (shrunk in the browser), emailed to the owner and shown in the ticket (Admin > Tickets).
- Recent work: before/after slider gallery on /services, managed in Admin > Repairs. Sample jobs show until the first real one is saved.
- Sticky call / WhatsApp / book bar on phones (hidden on /contact and /track).
- /remote support page: switch + intro in Admin > Content > Packages. Linked from the footer only.
- Printable estimate: "Print estimate" in the ticket editor and "Print or save the estimate" on /track.
- Not next-build verified; not tested on a real phone.

## Round 50 - gallery, payments, launch pad, dialogs
- Art: captions and the viewer are always white (`.keep-dark` scope in globals.css, works in light mode). The star on each tile is now a real favourite button (saved in the visitor's browser), with a Favourites chip and a star in the viewer.
- Payments: one number AND one registered name per network (MTN / Airtel). Edit in Admin > Settings > Mobile-money details; the old MOMO_* variables still work as a fallback (new optional MOMO_MTN_NAME / MOMO_AIRTEL_NAME).
- Launch Pad: counts a password and 2FA saved in the panel, no longer asks for ADMIN_SESSION_SECRET when permanent storage is connected, detects the public address from the request, and payment details come from the panel.
- Public address: NEXT_PUBLIC_SITE_URL is optional; falls back to Vercel's production domain.
- Zip downloads (Admin > Sites and /track) show Preparing, then Downloaded with the size; the Sites list refreshes itself every 15 s.
- In-site dialogs (translucent glass) replace every browser confirm/alert: lib/dialog.ts (`ask`, `notify`) + components/ui/DialogHost.tsx.

## Round 51 - automation
- New Admin > Automation page (Build group): auto-reply to new requests (shows on /track and in the confirmation email), reminder for tickets untouched for N hours (default 24), auto-advance on confirmed deposit, auto-complete after N days in "Ready", optional "accept small payments without checking" (OFF, with a warning; never for a transaction ID already used elsewhere), daily or weekly summary.
- Engine: `lib/automation.ts` (pure rules), `server/automation.ts` (storage + messages), `app/api/cron/automation/route.ts`.
- `vercel.json` (new, project root) schedules the daily check at 05:00 UTC (8am Kampala). Vercel Hobby allows one run per day. CRON_SECRET is optional; if set, only Vercel Cron can call the endpoint. "Run now" in the panel does the same job on demand. The job is idempotent and throttled.
- Reminders and summaries go to your email, plus Telegram / WhatsApp / ntfy if configured.
- Not `next build` verified.

## Round 52 - live updates overhaul, assistant knowledge, security pass
- Live updates: every admin save that touches the public site now revalidates pages and bumps the version (wrapper in `lib/admin/api.ts`, `PUBLIC_ACTION` in `app/api/admin/route.ts`). `LiveUpdates` rewritten: instant cross-tab ping, check on focus/online/pageshow, faster polling on your own device, detects a new deployment by build id and offers a reload. `/api/version` returns `{v,b}`.
- Assistant: `utils/chatEngine/siteKnowledge.ts` (changelog + what each page/feature does), routes for /art, /remote, recent work; owner facts include the remote page on/off. Add a line to `CHANGELOG` whenever you ship something.
- Security: login brute-force limit and TOTP replay guard now live in storage (shared across instances). New `server/guard.ts` makes the guess limits on /track, /pay, builder open and builder download persistent. Cron route refuses strangers (CRON_SECRET, or the Vercel cron agent), and the 5-minute throttle is stored.
- Reviewed with no change needed: print estimate and job card escaping, JSON-LD escaping, repair/art image routes.
- Residual: the ordinary politeness limits (contact, builder create/upload) are still per instance. Not `next build` verified; not tested on real phones.
- Tests: `tests/security2.test.cjs`; `server.content` assertion updated for the always-present remote line.

## Round 53 - assistant overhaul (chat + Wikipedia accuracy)
- Phase 0: benchmark of ~140 everyday questions (`tests/chat.queries.json`, run `node tests/chat.probe.cjs` after `node tests/build-server.mjs`) showed wrong-topic answers and dead ends.
- Phase 1 (site questions): exact keyword phrases are always confident ("whats new"); new `queryRewrite.ts` (hours, selling, timelines, flash/boot-loop wording; spots "how does X work / history of X" so they go to the web, not a repair checklist); new `gapKnowledge.ts` (phone locks, pop-ups, touch, SIM/network, update failed, WhatsApp ban, selling/buy-back, services not offered, getting/editing a paid website); the "no answer" reply now lists the nearest topics as buttons.
- Phase 2 (Wikipedia): parser fixes (slang "wat/hw", "who won X", "what causes X", "what language do they speak in X", "when did X gain independence", "meaning of life"); several search phrasings, direct page lookup, Wikipedia's "did you mean" spelling fix, a hedged "closest match" as last resort; the answer sentence is chosen with synonyms (won/champion for winner).
- Phase 3 (follows the site): `ownerKnowledge.ts` turns Admin > Content (prices, packages, FAQ, promise, areas, remote on/off) into answers for the built-in assistant (before, only the AI prompt saw them); knowledge is rebuilt when Settings change hours, phone, email or location (these were frozen at page load); `registerLookupSource()` in `webSearch.ts` is the plug-in point for your upcoming APIs (see the comment block there). Keep API keys in a server route.
- Tests: `chat.web.test.cjs` (fake Wikipedia, 30 checks), `chat.sync.test.cjs` (16), `server.chatkb` (+19). Not `next build` verified; Wikipedia itself was not reachable from the build machine, so live results are untested.

## Round 54 - the assistant knows its own site
- Bug: "how many pages does this site have" got generic website advice (and with AI on, the model guessed "2 pages"). Cause: the advice rule ran before the real site map, and other self-questions fell through ("who built this site" described the bot, "how many people work here" returned the speaker fix).
- New `utils/chatEngine/selfAware.ts`, run before site commands, advice and any AI model: pages (exact count from `siteMap.ts`), the page you are on (uses the current path), follow-ups like "then this one?", owner, tech stack, team size, "is this real/legit", services list, last update (from `CHANGELOG`), free/account, language/currency. Own-site advice ("how many pages should MY website have") still works.
- When you add a public page, add it to `SITE_PAGES` in `siteMap.ts` (a test compares it with `src/app`). When you ship something, add a line to `CHANGELOG` in `siteKnowledge.ts`.
- Tests: `chat.self.test.cjs` (74 checks incl. the exact screenshot conversation and "must not hijack" cases), `chat.fuzz.test.cjs` (870 typo/junk/long/emoji inputs: no crash, no empty reply, under 1.5 s each).

## Round 55 - Wikipedia stress round
- 249 varied real-world questions (+7 that must return nothing) run against a fake Wikipedia corpus: 47 misses -> 0.
- Fixes in webAnswer.ts / webSearch.ts: superlatives (world vs regional), roman numerals, redirects/aka, "did you mean" retry, noise phrases, plug-in lookup sources.
- Registered tests/chat.web2.test.cjs in run-all.
- Not verified against the real Wikipedia (unreachable from build machine), not next build, not real devices.

## Round 56 - admin prompt, telemetry, location, builder
- DialogHost z-index 200 -> 2000: admin root is z-1000, so confirm dialogs opened UNDER it (dead Save button, "blink" on tab switch). Maintenance confirm now fires on the toggle.
- Telemetry: browsers cap navigator.deviceMemory at 8, so 8 is shown as "8 GB or more (browser limit)". Added exact Windows version/arch (userAgentData), cleaned GPU name, physical screen resolution.
- Location: Settings > "Show each visitor's detected place" switch (features.visitorLocation). Off = footer/ticker always show the owner's address (Business details).
- Builder: all hard-coded cyan classes now use accent tokens (follows amber/emerald); catalogue page redesigned.
- Builder AI: audit-first prompt, replaceText + duplicateSection ops, one self-repair pass for rejected ops, 10-message history, 16k output.
- Translator: lib/builder/translate.ts + /api/builder/ai {mode:'translate'}; asked automatically when the language is changed, and via a button. One undo step. Needs an AI key.
- Added Luganda, Kinyarwanda, Spanish, German (classic sites; built-in labels fall back to English).
- Not next build verified; not tested on real devices or with a live AI key.

## Round 57 - harassment / doxxing protection
- server/safety.ts: block list (email, phone, IP hash), threat log (full evidence kept), privacy findings. Admin > Security > "Harassment and privacy protection".
- Contact route: blocked senders get a normal-looking success and nothing is saved; threat/doxxing wording (lib/spamFilter detectThreat) is saved as "[THREAT - do not reply]", logged with IP + browser, and emailed to the owner. No auto-reply.
- server/imageClean.ts: JPEG EXIF/XMP/comments and PNG text/EXIF chunks are removed from every stored picture (GPS location, phone model). Applied inside parseImage.
- Checked only with sample messages/bytes; not next build verified.

## Round 58 - exact location leak on the Contact page
- Cause: MapCard embedded Google Maps for business.address (and linked local.mapsUrl), pinning the exact road. The same address also fed JSON-LD streetAddress, the chat assistant (SITE.location), the footer ticker, the calendar invite and the printed estimate.
- lib/siteSettings.ts `publicPlace(address, exact)` drops street/road/plot/house parts; new setting features.exactAddress (default OFF, Admin > Settings "Publish my exact address"). All public surfaces use it. Pasted Maps link is ignored (page + JSON-LD hasMap) and chat no longer shares it unless exact is on.
- Owner-typed "Directions" text is shown as typed: do not put the street there.

## Round 59 - pin a public location + leak audit
- NEW: Admin > Settings > "Location shown to the public": a place name, coordinates, or "Label | lat,lng". It replaces the real address on every public surface (map pin, footer, JSON-LD, chat, calendar invite, printed estimate).
- LEAK FIXED: app/layout.tsx used to pass the raw settings (real address) and the pasted Maps link to client components, i.e. into every visitor's page data. It now passes publicSettings()/publicContent only (lib/siteSettings.ts). tests/privacy.test.cjs guards this.
- Audit (greps over all of src, tests, scripts, docs): no API keys/secrets in code; no stack traces returned; no geo coordinates in metadata; all /api/admin routes are behind admin(); dangerouslySetInnerHTML only used with fixed icon/boot strings. Remaining exposure is configuration, not code: contact defaults in siteConfig.ts (make the repo private), the MoMo account name shown to ticket holders when a deposit is due (use a business/merchant number), the Owner-typed "Directions" text.

## Round 60 (1 Dec): guides, design studio, builder panels, mobile bar

New files
- src/lib/builtinGuides.ts (10 built-in guides; owner guides with the same id replace them), src/lib/designStudio/model.ts, src/components/art/studio/{Studio.tsx,draw.ts}, src/app/art/studio/page.tsx, src/components/art/StudioBand.tsx, tests/studio.test.cjs.
Changed
- Guides pages and sitemap use allGuides(); /guides has topic filters, reading time and related guides.
- Art page gets a StudioBand entry; /art/studio is the beginner design studio (sizes, 8 looks, 8 palettes, text/shape/photo editing, undo/redo, snapping, coach with one-tap fixes, PNG download/share). Runs entirely in the browser; photos never leave the device. Registered in the chat navigation and site maps.
- Builder AI panel (quick-action cards, new bubbles and composer), Content panel and field forms restyled (sentence-case labels, rounded inputs).
- Mobile bottom bar is a flat docked bar; chat launcher is an icon circle on phones.
- Gemini default is now gemini-flash-latest with automatic discovery when a model is retired; builder preview has a watchdog with a "show without web fonts" fallback.
Honest status: not run through next build; studio was bundled with esbuild and exercised in headless Chromium (desktop and phone widths); not tested on a real phone. Blank builder preview cause is unconfirmed.

## Round 61 (2 Dec): admin fixes, devices, marketplace, automation, studio upgrade
- Admin Art/Repairs/adminKit: raw POSTs now send `x-admin: 1` (cause of "missing x-admin header"). Art uploads: drag and drop (one or many), tool chips, year dropdown.
- Security: "Devices that have signed in" (`server/devices.ts`, key `admin-devices`), forget / trust buttons.
- Chat launcher is icon only. Browser tab icon follows the theme (`lib/favicon.ts`, boot script in layout).
- Settings: workshop location picker (search, GPS, coordinates), owner details, "Software marketplace" switch (OFF by default).
- Marketplace: /software, /software/[slug], /software/order, admin at Admin > Software. Waitlist, mobile-money payment, licence key, download limits. Download link is a redirect to an https URL you supply.
- Automation: follow-ups (review ask, quote nudge, optional check-up) by email, or a WhatsApp queue if email is not set up; digest includes software sales.
- Studio: new looks (quote, promo, hiring), icons, text shadow/outline, background patterns, duplicate/delete, thumbnail and business-card sizes.
- Tests: tests/market.test.cjs added; automation test no longer depends on a fixed date; settings key order fixed.
- Not run through `next build`; admin, market and studio UI only syntax-checked, not tested on real phones.

## Round 62 (2 Dec): customer reviews
- The follow-up message promised a place to leave a review; there was none. Added: star rating form on /track for finished requests (`components/track/ReviewForm.tsx`, `/api/reviews`, `server/reviews.ts`). Only the request's owner (reference + phone/email) can review, once. Reviews wait for approval in Admin > Automation > Customer reviews, or auto-publish at 4-5 stars if switched on; approved ones go into the site's reviews list and refresh the pages.
- Deliberately NOT added: star-rating markup for search engines (Google ignores self-collected reviews on a business's own site).
- Test: tests/reviews.test.cjs. Not run through `next build`; form and admin card only syntax-checked.

## Round 63 (2 Dec): studio and builder upgrade
- Studio: Layers tab (show/hide, reorder), zoom (50-300%, +/- keys), floating quick bar for the selected item (duplicate, forward, back, delete), alignment buttons (left/centre/right/top/middle/bottom), Export menu (PNG or JPG, normal or double size, share), shortcuts (Ctrl+D, [ ], Esc), dotted canvas stage, taller canvas on phones.
- Website builder: "?" shortcuts dialog (button and key), Alt+Up/Down moves the selected block. The builder already had layers, zoom, undo, AI, code and tour, so no larger redesign was made.
- Browser-checked in a test harness (Playwright, no Tailwind preflight); not run through `next build`, not tried on real phones.

## Round 64 (3 Dec): pro studio, My files, fixes
- /software no longer shows a 404 while the marketplace is off: it shows a "Software is on the way" page; the SOFTWARE link is also hidden from the footer and 404 page until it is switched on.
- Assistant button: friendly smiling chat bubble in a soft accent gradient circle.
- Studio engine rewritten (`components/art/studio/draw.ts`, `lib/designStudio/model.ts`): canvas draws at screen resolution (sharp on phones), corner resize handles and a rotate handle that work on tilted items, snapping guides to edges/centres/other items, grid, locked and hidden items.
- New in the studio: ~50 fonts in 7 groups (Google Fonts, loaded only when used), italic/underline, text gradient and coloured outline, shapes (triangle, diamond, pentagon, hexagon, star, burst), gradients and borders on shapes, shadows, 8 blend modes, flip, photo filters/presets, photo zoom and move (crop), freehand brush (each stroke is an item), eyedropper (Chrome/Edge), any background colour, transparent PNG, custom canvas size (up to 4000 px) with scaling, JPG, double size, copy picture, save/open project file.
- My designs: saved in the browser (IndexedDB, photos included) with thumbnails; rename, copy, delete, open; the old single saved design is migrated. `/files` "My files" page lists designs and builder websites with search, rename, copy, delete. Footer link MY_FILES, button on the Art page.
- Website builder: a Menu button in the editor header (all websites, My files, studio, art, home).
- Track page: after a finished job, review form plus a "Share on WhatsApp" word-of-mouth button.
- Assistant: new navigation phrases (/files, /software), site-map entries, three fact entries (studio, My files, software store, reviews) and changelog items.
- tests/build-server.mjs now also transpiles components/art/studio; tests/market.test.cjs covers fonts, project import, tilted hit-testing and handles.
- Not run through `next build`. Browser-tested only in a Playwright harness (desktop 2x and phone 3x). Google Fonts need internet from the visitor; the first fonts load a moment after picking.
- Fix: Studio.tsx was missing the `fontOf` import (Vercel type-check error at line 491); added.

## Round 65
- Browser tab title is now "System Portfolio | Device Repair, Graphic Design and Web Development" (no location).
- Studio: export to SVG (true vector) and PDF besides PNG/JPG; pen tool (tap points, close or finish); multi-select panel (align to each other or the design, even spacing, lock, hide, duplicate, delete; Delete/Ctrl+D/arrows act on the whole selection); curved text; photo crops (circle, hexagon, star, diamond, triangle); dashed/dotted lines; smooth/close/fill for drawn shapes.
- Tests: SVG validity, curved text path (no NaN), PDF structure. Assistant knowledge and changelog updated.
- Not run through `next build`; Studio.tsx only syntax-checked locally. Not tested on real phones.

## Round 66 - the assistant acts and plays
- New `lib/jarvis/bus.ts`: builders register handlers (studio, builder, game); the assistant sends validated actions that wait in a queue if the builder is not open yet.
- `utils/chatEngine/jarvis.ts` (new): turns a typed sentence into studio / builder actions (new design with format, look, palette, headline, text, shapes, icons, background, font, colour, curve, size, align, flip, rotate, export, undo, delete). New SiteCommand type `jarvis`; `useSiteCommands` opens the right page first, then sends the actions.
- Studio.tsx registers a handler; builder Editor.tsx registers one that runs the built-in offline assistant through `applyOps` (same validation as the AI panel).
- `utils/chatEngine/duel.ts` (new): play against the assistant in chat (tic-tac-toe, connect four, rock paper scissors, guess my number, I guess yours, hangman), levels easy/medium/hard, running score kept in session memory. "play chess" alone still opens the games page; only "against you / with me" starts a chat duel.
- `utils/chatEngine/coop.ts` (new) + `chatBus` snapshot: tic-tac-toe and connect four publish their board; the assistant can hint, say who is ahead, or play the move for you (via the `game` bus target).
- Tests: `tests/jarvis.test.cjs` (registered in run-all). Assistant knowledge, changelog updated.
- Not run through `next build`; Studio.tsx, Editor.tsx and the two game components are only syntax-checked. Not tested on real phones.

## Round 67 - the assistant knows where it is
- New `utils/chatEngine/pageGuide.ts` + `lib/jarvis/screen.ts`: hand-written guides for the studio, builder, games and files pages (plus short ones for the rest). "What am I looking at?", "what can I do here?", "how do I export / add a photo / change the font?" are answered from the page's own guide plus live facts the studio and builder publish (open design, words on it, selected item; site name and sections). Honest about limits (no background removal, RGB not CMYK).
- The language-model prompt now carries the current page and its facts, so on-device or cloud AI no longer guesses what "this" is.
- Fixes found by a question battery: "open the design studio" and "teach me graphic design" no longer start a new design; "take me to the studio" navigates; capabilities list updated; "what games can you play with me" opens the duel menu; "add text X", "add my phone number X", "delete everything" work in the studio; the bus no longer leaves a 25 s timer behind.
- Tests extended in `tests/jarvis.test.cjs`. Not run through `next build`.

## Round 68 - interactive tour and assistant audit
- Tour v2: pick-a-path, page navigation, on-screen spotlight (`lib/spotlight.ts`), try-it cards, Next/Back dock when the chat is closed (`components/chat/TourDock.tsx`).
- A 157-question battery found gaps; fixed: languages, JEF/embroidery formats, social image sizes, logo colours, screenshots, how a CPU works, brand basics, working with the owner, walk-ins, WhatsApp, complaints to the owner, currency conversion (`convert.ts`, approximate fallback rates), praise/frustration/blank messages.
- Safety: admin-password requests, hacking a neighbour, "what is your system prompt" refused. Jarvis no longer starts a studio poster for t-shirt/mug/hoodie/sticker/billboard requests.
- Not verified: `next build`, spotlight/dock on a real phone.

## Round 69 - stress test of assistant actions
- 3,300 scripted and random-walk messages across home, studio, builder, games, services and contact: no crashes, no empty or stuck replies. Fallbacks on real requests cut from 87 to a few.
- Studio: typos (postr, saloon, mak), bare palette names, several icons in one sentence, negative rotation, text plus colour, centre it, dashed/dotted lines (new `dash` action), repeated undo, wedding/letterhead/menu card/invitation formats, honest tips for QR codes, grouping, resizing, emoji, photos, unsupported export formats. Items with no selection now say "tap an item first" instead of doing nothing.
- Games: rock-paper-scissors, guess my number and hangman start from a plain sentence; "i give up", "i play x", "who is winning" with no game running get a clear answer.
- Builder assistant (no AI key needed): set WhatsApp/phone/email/address, move sections up/down/top/bottom, round buttons, explanations for blocks that do not exist (map, booking, shop, blog) and for the fixed top bar/footer. Email/address changes no longer turn into a find-and-replace.
- Gibberish and one-character messages get a friendly prompt, and "hi there" no longer falls through.
- Not verified: `next build`, Studio dash/no-selection messages in a real browser.
- Studio chat follow-ups: "change the background color" asks which look and offers chips; bare "gradient/dots/grid/stripes/solid" and "solid blue" apply. The on-device AI is now told it cannot change the design itself on studio/builder/games pages (it had claimed to set a gradient that never happened).
- tests/legacy is no longer shipped. If your repo still has hard.test.ts, r8.test.ts and regress.test.ts in tests/legacy, delete them (a zip merge cannot).

## Round 70 - payments precision and security
- A transaction ID can now be claimed once across repair/design deposits, website-template orders and software orders (`server/payguard.ts`). Made-up IDs (AAAAAA, 123456, "test") are never auto-accepted.
- Simultaneous identical submissions record once (re-checked inside the locked update). At most 3 payments can wait for checking on one request.
- Reference-number walking is blocked per contact (phone/email) as well as per reference, for tickets and software orders.
- Admin: confirming a payment asks for a confirmation showing the transaction and the expected amount; the editor shows the deposit due. Software orders cannot be confirmed without a transaction ID; confirming twice no longer re-emails or moves the paid date. Every confirm/reject is written to the audit log (Security page).
- New test file `tests/payments.test.cjs` (19 checks), added to run-all.
- Not changed: the page Content-Security-Policy still leaves script rules to Next (a nonce policy cannot be tested without a build). UI visual polish was NOT attempted this round because pages cannot be rendered in this workspace.
- Lock down button (Admin > Insights > Recent admin activity): puts the site in maintenance mode, switches the software marketplace off, pauses /api/pay (503), and signs every device out. To reopen: sign in, Settings, switch maintenance off (and the marketplace back on). Logged as LOCKDOWN in the audit log.
- Small form touches: transaction-ID fields no longer autocorrect or show suggestions and capitalise themselves; contact name field gets autocomplete; internal new-tab links get rel="noopener".

## Round 71
- Builder blank canvas: the Bootstrap fallback used document.write from an onerror handler, which wiped the preview page. Replaced with DOM script injection (verified in headless Chromium only).
- Services page "Location" now follows Admin settings (business address, respecting the exact-address switch), falling back to the site default.
- Templates page: toolbar no longer sticky on desktop; category chips scroll sideways on phones.
- Uploads: art/repair image uploads now check the real file signature (magic bytes), not just the declared type; HEIC gets a clear message.
- Events: about 55 US and Ugandan days added (82 total). Days marked `review` stay hidden until approved in Admin → Events ("Waiting for your approval", per-day Approve, Approve all). Added nth-weekday rules (e.g. Thanksgiving, Memorial Day). Config gains `approved`. Tests: tests/events.test.cjs.
- Not verified with `next build`; UI changes not checked on real phones.

## Round 72 (security review)
- Reviewed: admin auth (scrypt, TOTP, lockout, signed httpOnly SameSite=Strict cookie), admin API gate (same-origin + auth on every mutating route), HTML sinks (all escaped or fixed strings), download links (https only), cron guard, public endpoints (no secrets, IP-only whoami). No exploitable hole found.
- Added: Cross-Origin-Resource-Policy same-origin + X-Permitted-Cross-Domain-Policies none on /api, HSTS on /demo pages.
- Still open: no script-src in the CSP (needs a real `next build` to test nonces); set CRON_SECRET in Vercel; rate limits are per server instance.

## Round 73 (phased nitty-gritty audit)
- Phase 1 (markup/accessibility): contact form labels now linked to their fields (htmlFor/id); small low-contrast 10px helper lines in chat/track/home raised to 11px and zinc-500. No img without alt, no unsafe target=_blank, no unlabelled icon buttons found.
- Phase 2 (server): contact form now uses the capped body reader (a chunked request can no longer be read in full before the size check); builder AI error text is scrubbed of links and key-like strings before it reaches the visitor.
- Phase 3 (SEO): /games had no page settings and inherited canonical "/" from the root; portfolio project pages inherited canonical "/portfolio". Added app/games/layout.tsx and app/portfolio/[id]/layout.tsx (per-project title, description, canonical). Sitemap: added /games, removed /track (robots blocks it). .env.example documents CRON_SECRET.

## Round 74 (admin mobile width)
- Cause (reproduced in headless Chromium at 360px): grid cells default to min-width:auto, so one card holding a long unbroken value (email, env var, id) grew to 697px and squeezed its neighbour to 32px, overflowing the panel. With the guard both cells are 162px and there is no overflow.
- Fix: Card and Field get min-w-0; Card header wraps; admin-wide guard in globals.css (grid cells/sections/forms min-width 0, long words wrap, pre scrolls inside its box, date inputs stay in their column, horizontal clip on admin main); same grid guard on public main. Calendar header controls wrap.
- Real phones not tested.

## Round 75 (broad sweep)
- Checked and clean: internal links vs real routes (36 routes, 0 dead), duplicate data ids, server code leaking into client files, unguarded JSON.parse of browser storage, error/not-found/loading pages (no stack or message shown), public repair/art ids (public by design).
- Fixed: footer "NODE / WORKSHOP" lines were 10px zinc-600/700 (about 2:1 contrast); now 11px zinc-500.

## Round 76 (from the user's iPhone screenshots)
- iPhone keyboards type curly quotes. "What’s new" missed the keyword "what's new" and fell through to a web lookup that returned a Wikipedia article about a band. cleanInput now converts curly single/double quotes to straight ones before any rule runs (fixes every contraction on phones: don’t, can’t, what’s, I’m).
- Attachment check refused a real iPhone photo ("IMG_3230.jpg doesn't look like a real .jpg file"): such photos are often HEIC or WebP under a .jpg name. Signature check now accepts any genuine picture format for image files (png, jpeg, gif, webp, heic/heif/avif), and the chat also accepts a picture the browser itself can open. Scripts renamed to .jpg are still refused. Tests: tests/phone.test.cjs.

## Round 77 (assistant overhaul, phases 1-4)
- Identity: new AssistantMark (processor chip with a prompt cursor) replaces the smiley launcher and the sparkle avatars (launcher, header, message avatars).
- Pictures: on-device analysis now guesses document / screenshot / graphic / photo from measurable traits (colour spread, edges, aspect, transparency), names colours in words, notes shape and lighting. "What's in this image?" now says honestly that objects and text are not recognised, asks the visitor to say what it is, and offers follow-up chips. Cloud vision for chat is NOT added (needs an AI key to test).
- Chat: "Edit" on your latest message puts it back in the box. New answer for "improve my design/logo".
- Tests: tests/image.test.cjs. A 20-question visitor battery found no fallbacks.

## Round 78 (assistant robustness)
- "tell me more about it/that/this" no longer turns into "tell me about it" (followUp.ts rewrote it before the guided-flow code could see "more"); it now offers the project list when the last answer was about projects. Real topics ("more about logos") still rewrite.
- Guided flows: saying goodbye mid-flow pauses it (Continue / Start over); switching project type or device mid-flow restarts on the new one.
- New answers: logo design, revisions, "where are you / where is your workshop", warranty length.
- Tests: tests/dialogue2.test.cjs. Not `next build`-verified; no real-phone testing.

## Round 79 (3D games)
- Three new games in a new "3D" filter on /games, drawn with plain canvas perspective maths (no 3D library, nothing to install): Neon Run (3-lane runner), Maze Run (first-person ray-cast maze, levels grow, optional map), Star Strike (tap rocks flying at you).
- New: lib/games/{runner3d,maze3d,starfield}.ts (pure logic), components/games/{RunnerGame,MazeGame,StarStrikeGame}.tsx, useHeldKeys in arcade.tsx; entries in gamesData, guides, banter and the page loaders. Chat/terminal pick them up ("play maze") from the catalogue.
- Tests: tests/games3d.test.cjs (160 random mazes all solvable, walker never inside walls, ray caster terminates, a bot can survive the runner, shooting and hull rules). The canvas drawing and touch controls are NOT browser-tested, and not `next build`-verified.

## Round 80 (3D games, second pass)
- First real browser run of the three games (esbuild bundle, headless Chromium at phone size): they load, draw, take keyboard and pointer input, and log no console errors. Looks checked from screenshots.
- Neon Run: sun, side pylons for speed, spinning coins, speed cap 22 (was 26), and a 0.7 s lock after a crash so frantic taps/Space do not restart the run instantly.
- Maze Run: wall seams and light stripes, map now "seen only" by default (cycle seen / full / off), drag sideways on the view to look around, par time from the shortest route and 1-3 stars per level.
- Star Strike: explosion rings, brighter stars, combo multiplier (quick kills, miss resets), golden rocks (+50, repair one hull), same restart lock.
- Tests (tests/games3d.test.cjs): a bot walking the shortest route with the real collision physics reaches the exit on 48 mazes; combo, gold, par and stars rules.
- Still not tested: real phones, `next build`, the page layout with Tailwind (the harness had no Tailwind CSS).

## Round 81 (the assistant and the rest of the site learn about the 3D games)
- "any new games" returned gaming-PC advice: the assistant had no idea the 3D games existed. Now "any new games / do you have 3D games / arcade games / puzzle games" list the right games, and "what's new" lists the 3D games (changelog entry added).
- Also updated: home page games card, /games page description. Tests added to tests/games3d.test.cjs.

## Round 82 (selective merge of the shared src-v9 build)
v9 is an OLDER line of the project (CyberChatWidget, emoji icons, simpler admin auth). Our site is ahead on admin login, icons, studio and chat, so nothing was copied wholesale. Only what was missing was ported by hand, with icons instead of emoji.
- Taken: stretched (PBKDF2, 200,000 rounds) owner passcodes for builder sites (engine/core.js, sha256.ts, pro.ts, FieldForm, cloud.ts, projects.ts, api/site scheme action). Old sites keep the legacy scheme; changing the owner passcode upgrades them. Weak passcodes are refused.
- Taken: strict Content-Security-Policy on exported Pro sites (left out when the owner adds custom JS/head code), README note, `default-src 'none'` CSP on /api responses, https-only cloud URL, per-shop owner failure budget (CLOUD_OWNER_FAIL_BUDGET).
- Taken (engine admin): delete orders/bookings/enquiries, cloud refresh no longer wipes typed text, dialog focus trap, delivery/payment/promo/note on order cards and receipts, booking default-day filter, no inline onerror, phone menu rows, readable text accent.
- Taken: scripts/backup-data.mjs and scripts/cloud-admin.mjs (self-hosted file store only; on Vercel with Redis they do nothing useful), tests/dom.js clock, v9 tests merged, tests/browser/{pw,gen-sites,csp}.cjs (manual, need Playwright).
- Real-browser check: tests/browser/csp.cjs against all six exported Pro templates: zero CSP violations in normal use (including admin login with a stretched passcode), every injection technique blocked, and the control run without the policy lets them through. 3 passed.
- NOT taken: v9 admin auth model and its auth/adminroute/limits tests (ours is newer), `__Host-` cookie prefix (risk of locking the admin out for little gain), v9 visual/audit/cloud-e2e browser scripts and docs (reference only).
- DEPLOY: set ADMIN_SESSION_SECRET (or ADMIN_PASSWORD, 10+ chars) in production. Without it, generating a Pro-site owner passcode now refuses instead of using a guessable default.
- Chat: "What's new" has a Safer website builder sites entry.
- Not verified: `next build`, real phones.

## Round 83 (buff-up plan, Phase 1 of 5: sign-in and passcodes)
Plan: 1 sign-in and passcodes (this round), 2 owner admin tools (search, filters, CSV, undo delete), 3 security headers and monitoring, 4 backup and operator tools, 5 accessibility and browser tests. One phase per go.
- Builder passcode field: live 4-step strength meter, show/hide, "Suggest a passcode" (five random words + number from the browser's secure random source, rejection-sampled, ~46 bits before stretching), Copy, plain note that it cannot be recovered. Meter scores come from `passwordStrength` (sha256.ts) and `Core.passScore` (engine/core.js); a test checks both agree on 3,000 random strings and that a refused passcode is never above Weak.
- Generated-site owner login: show/hide button, Caps Lock hint, inline message (not a toast) with tries left, pause grows 30 s, 2 min, 10 min, 30 min if wrong guesses continue (resets on a correct sign-in), empty submit gets a message, button no longer stuck on "Checking".
- Owner passcode change: confirm field (typo caught), live meter, text says whether the site is on the stronger or older protection; older sites get a dashboard nudge that opens the change form.
- Tests: new SIGN-IN EXPERIENCE test, meter/suggester parity test, two older tests updated for the confirm field. New real-browser script tests/browser/signin.cjs (phone viewport, real 200,000-round check): 2 passed. Screenshots checked at 390 px.
- Not verified: next build, real phones, the builder-side React field in a browser (only type-checked by the syntax pass and logic tests).

## Rounds 84-87 (buff-up plan, Phases 2-5)
Phase 2, owner admin of generated sites (engine): search box (name, phone, reference, item, message) and status chips with counts on Orders, Bookings and Enquiries; "N of M shown"; the CSV button exports exactly the filtered rows (file name gets "-filtered"); filters survive tab switches; a cloud refresh while typing no longer wipes the search box (only the list, chips and banner update). Enquiry delete is now instant with a 7 s Undo (committed on timeout or when the page is left); orders and bookings keep their confirmation dialog because deleting them frees slots and cannot be undone. Toast sits above the phone tab bar.
Phase 3, security headers and monitoring: a second, stricter CSP in REPORT-ONLY mode on the main site (nothing is blocked), browsers report violations to /api/csp-report, stored as directive + blocked host + page path only (no query strings, extension noise dropped, 150-row cap, per-IP and hourly rate limits, always answers 204). Admin → Health shows the list with a Clear button. /api responses also carry `default-src 'none'`. Health checklist has a new "Builder passcode secret" row. The main-site CSP `script-src` is still NOT enforced (Next inline scripts need nonces; doing that blind could break the site). Use the report list to decide.
Phase 4, operator tools: Admin → Health lists every builder shop (usage, scheme, switched-off state), with Switch off/on, Delete records and Delete shop (typing the shop id is required). Real-data tests for scripts/cloud-admin.mjs and scripts/backup-data.mjs (tests/scripts.test.cjs). BUG FOUND AND FIXED in the v9 script: our store keeps a .bak of the last good copy, so deleting only the .json file made the server bring a deleted shop back; the script now removes both. Backup/restore round trip tested. The scripts still only work on the file store (self-hosted); on Vercel with Redis use the admin panel above.
Phase 5, accessibility: new phone-size browser audit (tests/browser/admin-a11y.cjs) found icon-only buttons without names in the generated-site admin (delete product, delete enquiry, WhatsApp links) and unlabeled status selects; all now have names. Audit covers every admin tab: names, labels, 32 px tap targets, no sideways scroll, no CSP violations, focus trap in dialogs. 10 passed.
Chat: "what's new" has entries for the new owner admin, passcodes and builder-site safety.
Still not verified: next build, real phones, the builder-side React pieces and Health page in a browser (logic is tested, pages only syntax-checked).

## Round 88 (admin sidebar: related pages merged into tabs)
The admin sidebar went from 29 items to 23. Related pages became tabs of one page; every old address still works and sends you to the right tab, so bookmarks, the command palette and the Shell page's "go to" names keep working. Each panel is the old page's body, moved into `src/components/admin/*Panel.tsx` unchanged (except where noted); the pages are now small tab hosts (`TabbedPage` + `useUrlTab`, the tab is kept in the address as `?tab=`, an unknown tab opens the first one).

| New page | Tabs | Old addresses that redirect |
|---|---|---|
| **AI** `/admin/ai` | Access and passes, Free AI services | `/admin/ai-access`, `/admin/ai-providers` |
| **Health** `/admin/health` | Readiness (default, the old Launch Pad), Checks and audit, Builder shops, Security reports | `/admin/launch` |
| **Site** `/admin/site` | Banner and availability, World events, Your games | `/admin/events`, `/admin/games` |
| **Analytics** `/admin/analytics` | Traffic (default), Today and live (the old Pulse), Tools (the old Lab) | `/admin/overview`, `/admin/lab` |
| **Security** `/admin/security` | Sign-in and protection, Activity log | `/admin?tab=insights` |

- The Activity log panel no longer repeats "Page views", "Top pages" and "Questions the chat couldn't answer" (Analytics and Chat Lab already show them; the panel links there). It keeps actions taken, requests by status, recent admin activity (it holds Sign out everywhere / Lock everything down / Clear log) and errors.
- Sidebar jump keys that went away with their items: `p`, `x`, `v`, `m`, `o`, `l`. The Lab tools list of "g then ..." keys is now built from the sidebar itself, so it cannot go stale.
- Hints and messages that named the old pages now name the new ones (Launch checklist, cloud AI card, AI error text, Overview "Fix it", storage links).
- **Not merged, on purpose:** Templates and Customer sites (two builder tabs on the desk page; separate workflows and different data), the Data and Lab keyboard-shortcut cards, Chat Lab, Board, Shell, Studio, Portfolio, Art, Repairs, Software.
- The assistant's "what's new" knows about the tidier admin.
- Tests: `tests/admin.merge.test.cjs` (every sidebar link, old address, in-code admin link, Shell name, tab id and jump key resolves; page files export only a default; panels exist).
- Verified in headless Chromium with a stand-in for `next/navigation`: tab switching, address updates, fallback for unknown tabs, keyboard use, no extra history entries, no sideways scroll at 390 px, and all 14 tabs of the five merged pages mount and show their error state with no console errors when the server answers 500. Under an empty `{}` answer 11 of them throw, and so did the original pages in the previous zip under the same stub, so that is not new.
- **Not verified:** `next build` / Vercel type check (only a stubbed type check that showed no new kinds of error), real phones, Tailwind layout of the tab bar over the real panels, and the pages with real data.

## Round 89 (gaps found by an audit: install/offline, admin search, env docs, lost reference)
The owner felt "something is missing" without knowing what, so the whole site was audited for gaps. Much was already there (skip link, offline notice, owner alerts by ntfy/Telegram/WhatsApp, WhatsApp status messages, customers list, estimates). What was really missing, and is now added:
- **`.env.example` was incomplete:** 16 variables the code reads were never explained (Upstash/KV storage, ntfy/Telegram/CallMeBot/webhook alerts, MoMo names per network, analytics ids, `TRUSTED_PROXY_HOPS`, the Vercel production URL). All are now documented, and `tests/env.docs.test.cjs` fails if a new `process.env.X` is added to the code without an explanation (platform variables are listed in the test).
- **Installable app and offline page:**
  - `src/app/manifest.ts` now has id, scope, language, categories, PNG icons (any + maskable) and shortcuts (Track, Contact, Games).
  - `/pwa-icon` draws the icons (180, 192, 512, `&m=1` maskable) with `next/og`. The iPhone icon is set in the layout.
  - `/sw.js` (text in `src/lib/pwa/swSource.ts`) handles only top-level page loads that fail for lack of a connection and shows `/offline`. It stores nothing else.
  - `/offline` (`src/lib/pwa/offlinePage.ts`) is one self-contained page with the current phone, WhatsApp, email and hours. It leaves the street address out because the owner can hide it.
  - `PwaRegister` registers the helper in production only. `InstallButton` (footer) shows INSTALL_APP when the browser offers an install prompt, or the Share -> Add to Home Screen hint on iPhone Safari.
  - robots.txt keeps `/offline` and `/pwa-icon` out of search.
- **Admin search (Ctrl+K):** finds requests by reference, phone (any format), name, email or words (`src/lib/admin/palette.ts`). Choosing one opens it in Requests via `/admin?tab=tickets&open=REF`. Ghost mode hides names and phones in the results.
- **Track page:** "Lost your reference?" tells the customer to WhatsApp (or use the contact page) with their name and phone. There is deliberately no lookup by phone alone: it would let anyone see other people's requests.
- **Events panel:** moon-based dates (Islamic holidays, Diwali, Lunar New Year) are marked "date approx." on the approval card, with a note to check them before approving.
- **Assistant:** knows the install button, offline page and lost-reference answer; "what's new" lists them.
- **Dropped from the plan after checking:** a skip-to-content link (it already existed as SKIP_TO_CONTENT).
- Tests: `tests/env.docs.test.cjs`, `tests/pwa.test.cjs`, `tests/admin.palette.test.cjs`, `tests/assistant.gaps.test.cjs`; browser: `tests/browser/pwa.cjs` (real service worker in Chromium: install, offline page, pass-through of errors/posts/API, new release, daily refresh) and `tests/browser/admin-ui.cjs` (real admin frame and desk page: palette search, ghost mode, deep link).
- **Not verified:** `next build` / the Vercel type check (only a stubbed type check, no new kinds of error); the `next/og` icon route and the manifest type were not run in Next; real phones and the real Chrome install prompt. After deploying: open the site on Android Chrome and look for INSTALL_APP, turn on airplane mode and open a page, and check `/pwa-icon?s=192` shows the bolt.

## Round 90 (pay with a shortcut, mobile-money charges, art gallery redesign, easter eggs)
- **Pay with a shortcut (USSD auto-pay)** on every pay screen (Track deposit card, software order card, website-builder checkout):
  - `src/lib/pay/tariffs.ts`: MTN and Airtel send and cash-out bands (default figures from the published tariffs, approximate), the 0.5% cash-out tax (integer maths, rounded up), `calcCharges`, `grossUp` (smallest amount that leaves the owner the full price after cash-out; tries every band because the fee jumps at band edges) and `quote`. `parseBands`/`normalizeTariffs` validate admin-edited tables.
  - `src/lib/pay/ussd.ts`: per-combination dial templates, strict safety (digits, `*`, `#` and `{to}` `{amount}` `{ref}` only; numbers and amounts digit-checked; `tel:` link with `#` encoded as `%23`). Defaults are unverified guesses and flagged as such in admin.
  - `src/lib/pay/config.ts` (whole-setting validation), `src/server/payConfig.ts` (store key `pay-config`), public `GET /api/pay/config` (rate limited, cached 60 s, nothing private), admin actions `payconfig.get` / `payconfig.save` (validated; errors shown in plain words; audited).
  - `src/components/pay/UssdPay.tsx` (the card: SIM choice, optional cover tick, price / charge / total, estimated send charge, open-PIN-screen button, copy, iPhone note, by-hand steps, name check). Works with compiled-in defaults if the config call fails. `src/components/admin/PayConfigCard.tsx` (admin editor with Test link, Tested flag, charge tables, Try it box), placed in Settings under the mobile-money numbers.
- **Art gallery (`/art`) redesign:** new headline; print-proof crop marks around the featured piece; a colour bar and hex taken from each piece (the hex copies on tap); a thin colour strip on every tile; the three big stat numbers became one sentence; a "The work" heading with a live count; the closing band's identical cards became a ruled list. **"Start a project" (header and closing band) now opens the website builder**; a separate "Commission a design" link keeps the old design request form (`/contact?type=design`).
- **Easter eggs:** typed words `cmyk`, `bleed`, `momo`, `ussd`, `bolt` (toasts; `bolt` also shows stars); the colour hex under the art spotlight earns a compliment on the fifth copy. The assistant's easter-egg hint gained two vague lines and names no word.
- **Assistant:** new `site-ussd-pay` answer (shortcut and charges); `site-payments` mentions the shortcut; "what's new" entry; the multi-question reasoner no longer swallows "what is the cash out fee" or "how much does mobile money charge".
- **Tests:** `tests/pay.test.cjs` (fee bands, tax, gross-up checked against brute force on thousands of prices, parsing, USSD safety, config validation), `tests/pay.assistant.test.cjs`; browser `tests/browser/pay.cjs` (real Chromium at 390 and 1280 px: card, clipboard, admin editor, art header and band) with `tests/browser/tw.cjs`, which compiles the site's real Tailwind CSS so layouts and screenshots look like the real page.
- **Not verified:** `next build`; real phones; **real USSD dialling** (the MTN and Airtel code strings are not published as a stable API, so the defaults are unconfirmed until the owner test-dials them); the tariff figures (MTN from its official page, Airtel from third-party sites quoting Airtel's April 2025 guide; all approximate); the art page with real images and the live gallery data (the browser check used two stand-in pieces and no images).

## Round 91 (extra payment options)
- **Other ways to pay:** the owner can list up to six extra methods (bank transfer, mobile-money merchant code, PayPal or card link, cash, other) in Admin, Settings, under the mobile-money numbers. They are stored with the numbers (`pay-details`, new `methods` list), carried on `ticket.pay.methods` and the software `pay` object, and shown by the new `OtherWays` component on the Track deposit card, the software order (new "Other" tab) and the builder checkout. Same manual flow: pay, choose Other, enter the receipt number, owner confirms. No gateway, no card details.
- `src/lib/pay/methods.ts` (pure): `normalizeMethods` (max 6, name 40, details 400 with line breaks kept, markup and control characters stripped, https links only, ids `m1..`), `methodsError` (plain-words admin check, used by the `pay.save` action). `savePay` keeps saved methods when a save does not send the list (older admin screens cannot wipe them); an empty list removes them.
- **Assistant:** new `site-other-payments` answer (honest: no card gateway; if a method is not on the payment screen the owner has not switched it on); "what's new" mentions it.
- **Tests:** more checks in `tests/pay.test.cjs`, `tests/shop.test.cjs` (save/keep/remove, ticket carries methods), `tests/pay.assistant.test.cjs`; browser `tests/browser/pay.cjs` now also covers `OtherWays` (copy, markup shown as text, only https link as a safe new-tab button) and the admin editor (add, save, server rejection, remove) at 390 px, with screenshots viewed.
- **Not verified:** `next build`; real phones; the software-order "Other" tab and the builder checkout placement were only checked by syntax and the stubbed type check (the browser test bundles `OtherWays` and the admin card, not those two screens).
- **Offline page hardened (found by a flaky browser test):** one run in ten of `tests/browser/pwa.cjs` left the offline page showing after the connection returned. Likely cause: the browser fires "online" a moment before the network works, the reload fails and the worker serves the offline page again with no further event. The offline page now also retries by itself while the browser believes it is online (2, 4, 8, 15, 30, 60 s, then stops; the count resets on the real "online" event or after two minutes). Eight clean browser runs afterwards, but the exact fault was not reproduced on demand, so treat it as a likely fix, not a proven one.

## Round 92 (security merge from the v10 WIP build)
- **Method:** the WIP zip is an older tree with a hardening pass. Copying it over would have undone newer work, so its attack tests were run against OUR code and only real findings were ported.
- **Found and fixed (all real):** double booking through cancel/delete/replay of an old booking (`src/server/cloud.ts`); admin lock-out by strangers (`src/server/auth.ts`, trusted addresses); 500 plus error mail on a crafted `action` in `/api/site` (now `readJsonLimited` + `str`); open-redirect link forms in `safeUrl` and the engine `url()` (`src/lib/builder/sanitize.ts`, `engine/core.js`, regenerated `engine.generated.ts`); builder throwing on `__proto__` section types, non-idempotent sanitising, `Number({valueOf:1})` (`sanitize.ts`, `ops.ts`, `schema.ts` `defOf` and `label`); hidden bidi / zero-width characters in stored text (`src/server/util.ts`, `cloud.ts`); my own earlier bug in `scripts/cloud-admin.mjs` (the success line was swallowed by a comment).
- **Added:** `src/lib/builder/sri.ts` + the new `scripts/vendor-bootstrap.mjs` (SHA-384 pin of the first CDN copy in classic exports, emitted only once pinned; the cdnjs fallback is not pinned because its bytes are not guaranteed identical).
- **Tests added:** `tests/security.slots.test.cjs` (targeted regressions), `security.server.{fuzz,chaos,limits,adminroute,ops}.test.cjs`, `security.builder.fuzz.test.mjs`; `tests/server-setup.cjs` now captures cookies. Adapted for our design: admin global lock is 40 not 30, contact cap 4 MB, AI route cap 33 MB, `/api/ev` answers 204 by design, `.bak` copies are not records, our own Bootstrap fallback handlers are allow-listed in the page scanner (any other inline handler or script still fails).
- **Not ported on purpose:** WIP's admin login and cookie code (ours is newer), its `__Host-` cookie prefix (risk of locking the admin out), its raw-password forged-cookie test (our cookie key never derives from the password), `ScrollProgress.tsx` (unused there), its security headers (ours are ahead).
- **Left alone (design differences, not bugs):** per-instance rate limits on Vercel; the main site's CSP stays report-only for scripts.
- **Owner action:** run `node scripts/vendor-bootstrap.mjs` once with internet if you want the integrity pin or the bundled copy; compare the printed hashes with getbootstrap.com.
- **Not verified:** `next build`; real phones; Safari/Firefox; a human penetration test; `npm audit`.

## Round 93 (Vercel type-check fix)
- **Build failure:** `UssdPay` required `amount: number`, but a request's `depositUGX` can be undefined (`src/app/track/page.tsx` line 290 and `src/components/builder/PurchaseFlow.tsx` line 267). `amount` is now `number | null | undefined`; the card already treated a missing or invalid amount as 0 and hides itself below UGX 500.
- **Why my check missed it:** my stand-in type check typed React as `any`, so values from `useState` were `any` and prop mismatches were invisible. Its React stub now types the hooks, and with that it reproduces both Vercel errors exactly. The remaining output of that check is stand-in noise (missing `server-only`, `Buffer`, `next/navigation` types), and none of it is in files changed in rounds 90 to 92.
- **Still not run:** a real `next build`. The Vercel log shows the compile step passed and the type check found only those two errors.

## Round 94 (damaged browser storage, from the v10 WIP engine tests)
- Running WIP's "corrupt browser storage" test (every saved key x 26 hostile values) against our generated-site engine broke the site in 28 of 286 cases: for example a saved `db` that is a plain string made the page crash at load, and a retry queue of `[1,2,3]` did the same, so the visitor's own bad storage could leave the site unusable on that device.
- `engine/app.js` now treats a saved value of the wrong shape as missing (`ls.g` checks the type against its default), cleans every saved order, booking, enquiry and subscriber row, keeps only valid cart rows and favourite ids, and reads the unsent-copies queue and the sign-in lock record defensively. The sign-in lock record keeps its pause-level field `k`, which WIP's version does not have.
- Regenerated `engine.generated.ts`. `tests/engine.app.test.mjs` now includes the 286-case corruption test (and `boot` takes pre-loaded storage).
- Other WIP engine tests were not adopted: they expect WIP's older sign-in screens (our passcode change has a confirm field and live meter, and our own tests cover that).

## Round 95 (Premium passes for the website builder and the design studio)
- **Rebuilt after a workspace reset:** the first Premium build was lost before it was sent, so every Premium file in this round is a fresh version written on top of the Round 94 zip. Nothing from the lost build was reused except the design.
- **What it is:** optional paid passes. Features: builder `seo, deploy, history, bigassets, aiplus`; studio `print, social, hires, brandkit`. Plans (Studio Pro 25,000, Builder Pro 40,000, All access 55,000, one year 450,000 UGX, all editable) are only defaults; the owner edits plans, prices and days in Admin -> Premium. Full description: `documentation/PREMIUM.md`.
- **Passes:** random codes `PRM-XXXX-XXXX-XXXX`; up to 3 devices and 3 websites each (editable); the clock starts at first redeem or when tied to a website; a plan is copied into every pass when it is made; manual mobile-money payment, owner approves. Premium switched off means everything is open; the signed-in owner always has everything.
- **Enforced on the server:** asset limits (60 pictures / 14 MB free, 200 / 40 MB pass), version history (3 free, 40 pass; restore keeps what it replaced), SEO pack and Deploy kit in the download zip (also the owner's admin zip), 4x AI allowance, and the **print-ready PDF** (server-built: real paper size, bleed, crop marks, TrimBox/BleedBox; 402 without a pass).
- **Soft-gated (browser tools with a server check):** social pack, hi-res x4, brand kits. They say so in the docs.
- **New files:** `src/lib/premium/{plans,seo,deploy,printPdf,zipStore,studioTools}.ts`, `src/server/premium.ts`, `src/app/api/premium/route.ts`, `src/app/api/admin/premium/route.ts`, `src/app/admin/(pro)/premium/page.tsx`, `src/components/admin/PremiumPanel.tsx`, `src/components/premium/{PremiumDialog.tsx,usePremium.ts}`, `src/components/builder/{HistoryModal,PremiumExtras}.tsx`, `src/components/art/studio/PremiumStudio.tsx`, `documentation/PREMIUM.md`. **Changed:** `src/server/projects.ts`, `src/app/api/builder/{route,ai/route,download/route}.ts`, `src/app/api/admin/zip/route.ts`, `Editor.tsx`, `PurchaseFlow.tsx`, `builder/lib.ts`, `Studio.tsx` (Premium tools block and the x4 size), `AdminShell.tsx` (Premium item, 24 sidebar items), `admin/shell.ts`, `admin/api.ts`, `siteKnowledge.ts`, docs and `tests/run-all.mjs`.
- **Assistant:** new `site-premium` answer and a "what's new" entry. I checked 47 neighbouring price and design questions against the Round 94 build: three phrasings first routed to Premium by mistake ("how much is a website" and similar), so the keyword list was cut down to Premium-specific phrases. Only two previously unanswered phrasings now reach Premium ("what is a pass", "go back to an earlier version"). `tests/premium.assistant.test.cjs` keeps those neighbours from being stolen.
- **Bugs found by my own checks and fixed before sending:**
  - Icon names: `crown` and `x` are not in the site's `Icon` set (caught by the type check, which would have failed the Vercel build). Now `star` and `close`.
  - Dialogs did not take keyboard focus on open (the Portal mounts after the first effect). `autoFocus` on the close button.
  - Dialogs re-ran their focus effect whenever a parent passed a new close function (focus could jump while typing). Now a ref.
  - `attachToProject` did not start the clock, so a tied but never-redeemed pass would have lasted forever.
  - `paperOf` fell back to A5 instead of A4 for an unknown paper id.
  - The admin passes list was a 760 px wide table; on a phone it is now one card per pass.
- **Tests:** `premium.lib` (61), `premium.server` (51), `premium.route` (46, including real print PDFs through `qpdf --check`, `pdfinfo -box` and `pdftoppm`), `premium.admin` (36), `premium.assistant`; all in `run-all`. Browser: `tests/browser/premium.cjs` (51 checks at 390 px with the real Tailwind CSS and a mocked API): dialog, history, admin panel, print (artwork shape and bleed band checked), social zip (every picture has the size in its name), brand kits (limit, storage, hostile saved data). Screenshots were looked at.
- **Not verified:** `next build`; real phones, Safari and Firefox; the wiring inside the full builder `Editor` (menu buttons, history restore, the domain field in `PurchaseFlow`) and inside the full `Studio` (export menu block, x4 button) was checked by syntax and a stand-in type check, not in a browser; a real payment; opening the print PDF in a print shop's software. The stand-in type check does not type the inline event handlers.
- **Owner:** nothing to set. Optionally open Admin -> Premium, check the plan prices, set the payment instructions (they default to your MTN and Airtel numbers), and decide whether to switch Premium on now or leave it off as a launch offer (default is ON).

## Round 96 (festive effects, and the chat notice line)

- **The "glitch" in your video:** I could not find a defect in the site code. The whole page jumps about 5 px twice, exactly when the iPhone screen-recording indicator switches between the red pill and the clock, so that part is an iOS artefact. What I did find, in your chat screenshot, is that the "SYS_MODE: [EXPERT]" line was an ordinary bot bubble that grouped under the greeting and carried Copy and speaker buttons. I treated that as the glitch you meant and turned it into a proper system notice. If you meant something else, tell me which moment in the video.
- **System notice:** `Message.notice` (types.ts). Changing mode now posts a centred, accent-bordered status line instead of a bubble. A fresh one "decodes" into place for about 0.6 s (glyphs lock onto the text left to right); restored or old ones and visitors with reduced motion see the text at once. Screen readers get the exact text through an `sr-only` copy. Notices do not group with neighbours, never get Copy/speaker/Why/rate buttons, are skipped by voice mode and the "latest bot reply" logic, and export as "System".
- **Festive effects:** nine new effects in `src/lib/events/fxScenes.ts` (pure drawing, no DOM, seedable for tests): `fireworks`, `lights` (twinkling string lights plus light snow), `eggs`, `bats`, `petals`, `gears`, `pi` (digits of pi rain), `warp` (hyperspace) and `flag` (black, yellow and red confetti). `FxLayer` owns the canvas and loop. They plug into the existing engine: `FxName`, `FX_NAMES`, the owner's effect list (`config.ts`, `EventsPanel.tsx`) and the calendar.
  - Calendar: New Year and Fourth of July = fireworks, Christmas = lights, Easter = eggs, Halloween = bats, Mother's Day and Women's Day = petals, Labour Day, US Labor Day and Right to Repair Day = gears, Pi Day = pi, Star Wars Day = warp, Uganda Independence Day = flag. Solemn days still never get an effect.
  - Limits: particle caps lower on phones, nothing runs in a hidden tab, nothing at all for reduced motion, a hard stop 1.5 s after the effect's time with a smooth fade.
  - Easter eggs: typing `firework`, `xmas`, `eggs`, `bats`, `petals`, `gears` or `warp` on a page, or the same words in the chat ("fireworks", "hyperspace", "digits of pi", "for uganda", ...).
- **Pre-existing bug fixed on the way:** the old `stars` effect never ended (its particles never leave the screen), so the canvas kept redrawing until another effect replaced it. All older particle effects now fade out and stop 1.5 s after their time.
- **Assistant:** new `site-festive-effects` answer and a "what's new" entry.
- **Tests:** `fx.scenes` (about 110 checks: every effect name is drawable, finite numbers, caps, finishes, seeded repeatability, calendar mapping, owner sanitiser, notice wiring), `fx.assistant`, and `node tests/browser/fx.cjs` (the real MessageBubble and FxLayer at 390 px: notice centred, decodes, reduced motion, every one of 17 effects paints and cleans up, no console errors).
- **Not verified:** `next build`; real phones and the real chat widget (the browser test renders the real bubble component, not the whole widget); how the effects feel at 60 fps on a low-end phone; how the notice and the effects look next to the site's real page content.
- **Owner:** nothing to set. In Admin, Site, Events you can now choose any of the new effects for your own surprise events, and "Preview" an event with `?event=<id>` to see its effect.

## Round 97 (the effect leads, one location everywhere, open items)

- **"Ndejje" in the chat:** the greeting reply in Expert mode ("Secure relay active in Ndejje, UG") and a few other lines had the town typed into the code, so changing the location in Admin did nothing for them. Fixed everywhere: new helpers in `siteConfig.ts` (`sitePlace`, `siteNode`, `inPlace`, `basedIn`) read the location the owner set; used by the Expert greeting, "where do you live", "who made you", "who is the owner", "tell me about this site", the reasoner's location line, the terminal (`about`, `neofetch`, `ping`) and the legacy engine. Some Expert lines were built once at load time and so could never follow a change: they are functions now. Search-engine text (home, Services, Remote) uses `server/place.ts`. If only a map pin is published, no town is stated and the assistant says "the location pinned on the map". The built-in town is used only while nothing is set. `tests/place.test.cjs` also fails if any other file hard-codes the town.
- **Celebrations lead with the effect:** `EventRibbon.tsx` rewritten. The effect opens the day once per visitor per event per day (9 s), independent of whether the strip was dismissed (before, dismissing the strip also lost the effect). New owner switch "Keep celebrating through the day" (`ambient` in the events config, default on): returns about every 100 s, at most 5, only in a visible tab. The strip folds into a replay pill after 10 s; the pill can be hidden for the day. Reduced motion and save-data visitors, and solemn days, keep the plain strip only.
- **Launch Pad:** two new optional items, "Auto-pay dial codes tested" and "Lock the daily check" (CRON_SECRET). Weights rebalanced to still total 100 (storage 23, AI 19, tested codes 2, cron 1).
- **Open items I can and cannot do:** `scripts/cleanup-legacy.mjs` (new) removes the three stale `tests/legacy` files on your machine. Things only you can do: set `CRON_SECRET` in Vercel, finish the DNS verification, add an AI key, test-dial the four USSD codes on your phone, redeploy. The Launch Pad now tracks the dial codes and CRON_SECRET for you.
- **Tests:** `place` (new, in run-all), `fx.scenes` (more checks), `server.launch` (new missions), `node tests/browser/festive.cjs` (real EventRibbon and FxLayer: opening show, five capped returns, owner switches, pill, reduced motion, a solemn day).
- **Bug found by my own browser test:** hiding the pill and reloading brought it back after the strip folded; the strip now folds to nothing when the pill was hidden for the day.
- **Not verified:** `next build`; real phones; the pill's position next to the real bottom bar and back-to-top button (tested at 390 px with a stand-in page); the new metadata functions on the real server (only type-checked and syntax-checked).

## Round 98 (real Privacy and Terms pages, security.txt, guides feed)

- **Audit result:** `/privacy` was an unfinished template ("Last updated: replace with date") that also missed the cloud AI, the `sd_ai` cookie, the software shop, Premium and the games hub. There was no terms or refund page, no security.txt and no feed. It also used the built-in town instead of your Admin location.
- **New:** `src/lib/legal.ts` (pure text builders for both pages), `src/lib/legalCtx.ts` (owner name, public email, public place, shop flag; never the street), `LegalPage.tsx` (shared layout with contents links), `/terms`, a rewritten `/privacy`, `/.well-known/security.txt` (`securityTxt.ts`, RFC 9116, 180-day expiry), `/guides/feed.xml` (`rss.ts`, RSS 2.0, escaped, 40 items max).
- **Admin:** Content, **Policies** tab (repair warranty, refunds, anything else). Stored in `SiteContent.policies`, sanitised by `paragraphs()` (no markup or control characters, caps 1200/1200/2000), date stamped on edit. Owner words also reach the assistant's facts.
- **Links:** footer (TERMS), sitemap, the assistant's site map and page navigation, the guides page `<link rel=alternate>` for the feed.
- **Assistant:** new `site-legal-pages` knowledge entry, a "what's new" entry, and the built-in warranty answer now points at the Terms page without quoting terms.
- **Tests:** `tests/legal.test.cjs` (50 checks, in run-all) and `node tests/browser/legal.cjs` and `node tests/browser/policies.cjs` (real ContentPanel Policies tab: save payload, date stamp, 1200-character cap, no sideways scroll). `node tests/browser/legal.cjs` (real LegalPage at 390 px: no sideways scroll, contents links jump to real sections, 40 px tap targets, no placeholder text, no console errors). That test found that the first contents links were only about 20 px tall; they are now 40 px.
- **Also in Round 98:** per-guide share card (`guides/[slug]/opengraph-image.tsx`, text from `lib/ogCard.ts`: whole-word clamps, markup stripped, smaller type for long titles) and a real print stylesheet in `globals.css` (hides fixed overlays, header, footer, canvas; `data-print="doc"` pages print black on white with link addresses; verified with print media emulation in `tests/browser/legal.cjs`).
- **Not verified:** the share-card image as rendered by Next (`ImageResponse` was not run here; only the text builder is tested); `next build`; the two route files (`security.txt`, `feed.xml`) and the two pages as Next.js serves them (only the pure builders and the layout were run); real phones. Not legal advice: the wording was written from what the code does and should be read by a local professional.
- **Search and location fixes (also Round 98):** new `/search` (`lib/siteSearch.ts` pure ranking: all-words match, plural stripping, one-letter spelling tolerance on title words, any-word fallback flagged `partial`, 20-result cap; `SearchView.tsx`; noindex; 404 page has a search box). The software page text and metadata, the review share message and the local-business structured data used a typed-in "Kampala"; they now follow Admin (`publicPlaceName`, `inPlace`; a pin-only setting drops the built-in address from the structured data). Tests: `tests/search.test.cjs` (33 checks, in run-all), `node tests/browser/search.cjs` (real SearchView at 390 px), two new checks in `place.test.cjs`.
- **Not verified (search):** the server page itself (`app/search/page.tsx`: reads storage, runs `next build` rendering); only the ranking code and the view were run.


## Round 99 (all vector artwork redrawn, motion tokens)
- **Drawing kit** `src/lib/art/kit.ts`: seeded `rng`, `curve` (Catmull-Rom to Bezier), `squircle`, `ngon`, `arc`, gradient/filter helpers, and `doc()` which wraps every picture and adds the SAMPLE label. `devices.ts` has a reusable phone frame.
- **Redrawn pictures** (all deterministic, no external files, each a standalone SVG served as `image/svg+xml`):
  - Repair gallery (`repairArt.ts`): cracked/fixed phone, overheating/clean laptop, rough/polished logo.
  - Art gallery, 14 pieces, wired into `src/server/artDemo.ts` (metadata, sizes and colours unchanged; only each `art` function was replaced): `scenes.ts` (Night Market, Hills at Dusk), `brand.ts` (Harbor logo sheet, brand board, barber roundel), `product.ts` (spice tins, launch post), `ui.ts` (pay app in a phone, dashboard), `print.ts` (flyer, album, book cover, sale story, ticket).
- **Games:** chess pieces are Staunton silhouettes with an outline layer and inner lines (colours come from CSS variables so both colours read on both squares); checkers pieces have a gloss, an inner ring and a redrawn crown.
- **Brand mark:** the lightning bolt has cleaner curves and a facet highlight in `favicon.ts`, the inline copy in `layout.tsx`, `pwa-icon/route.tsx`, and the link-preview image.
- **Motion:** shared tokens in `globals.css` (`--ease-out`, `--ease-inout`, `--dur-*`) now drive the art viewer and dialogs. The art slide animations no longer animate a blur filter (it repainted whole pictures each frame); they use transform and opacity only, with `will-change`. A block of CSS that was pasted twice (marquee, caret, scanline, iOS input zoom) was removed; the second copy of the iOS rule was a subset of the first.
- **Tests:** `tests/art.vector.test.cjs` (130 checks: well-formed XML, deterministic output, declared size, no NaN/undefined/emoji, unique and resolving ids, no script or external reference, size limit, kit helpers) is in `run-all`.
- **Not verified:** `next build`; real phones; how the pictures look inside real WhatsApp/OG cards. I looked at every picture as a rendered image in Chromium, but not on a phone.

## Round 100 (merged from src-v11: sturdier generated sites, address-header hardening)
- **Compared v11 with ours.** v11 is an older lineage (many files differ because ours moved on), so only its real fixes were ported, not its files; its emoji-using engine and its scroll-progress bar were deliberately left out.
- **Generated sites (engine):** the "never wider than the screen" CSS block (grid/flex children default to `min-width:auto`, so one wide child stretched the page on phones), small `Core.assign/closest/raf` helpers with fallbacks for old browsers (the engine was ES5 syntax but used `Object.assign`, `closest` and `requestAnimationFrame` unguarded), a feature-detected `URL` constructor, and "not an array/object" guards on cart, search, categories, dates and CSV. Our own test caught one more: `Core.csv` threw on non-array columns.
- **A bug of ours found on the way:** `engine/app.js` cleared the saved light/dark theme on every page load (a type check compared a string with "object"). It now validates to `dark` / `light`.
- **IMPORTANT workflow note:** `engine/*` is compiled into `src/lib/builder/engine.generated.ts` by `node scripts/build-engine.mjs`. That file is what customers actually receive, so run the script after any change in `engine/` (done this round).
- **Server:** `clientIp` trusted `cf-connecting-ip`, `x-vercel-forwarded-for` and `fly-client-ip` on any host, so on a non-Vercel host a visitor could type one and choose their own address (defeating rate limits and lockouts). Now `x-vercel-forwarded-for` counts only when `VERCEL` is set, `fly-client-ip` only when `FLY_APP_NAME` is set, `cf-connecting-ip` only with `TRUST_CLOUDFLARE=1`. `.env.example` explains it. Vercel is unaffected.
- **Builder UI:** Buy and New project dialogs use a shared focus-management hook (focus in, Tab trapped, Escape closes, focus returns); a helper named `useIn` was renamed `placeIn` (it would trip the rules-of-hooks lint); renaming a project updates the browser's saved project list.
- **Tests:** new checks in `engine.core` (helpers, hostile data), `engine.app` (theme restore) and `server.cloud` (address headers). `tests/browser/visual.cjs` (from v11) renders all six exported sites at desktop, 390, 360, 320 and 280 px and reports overflow; run `node tests/build-lib.mjs && node tests/browser/gen-sites.cjs /tmp/sites && node tests/browser/visual.cjs /tmp/sites /tmp/shots`. After the fixes it reports no problems.
- **Not taken from v11:** its server tests that assume its own storage and lockout design (a 30-attempt global lockout versus our 40; `installSecret`, `readJson` exports), and a react-lint tool that flags `usePathname() || ''` as conditional (a false positive).
- **Not verified:** `next build`, Safari/Firefox, real old phones.
- **Audit pass (end of Round 100):** every `@/` and relative import resolves; no secrets or placeholder text in the source; `tests/builder.frames.test.mjs` existed but was not in `run-all` (now added); the redrawn demo pictures got a new version number (`v: 2`) so visitors' browsers fetch the new art instead of yesterday's copy; two sample captions that no longer matched the new art were reworded; the service worker only handles page loads, so it cannot serve stale pictures; every sample picture renders in under 35 ms and is under 40 KB.
- Audit pass (2): the one intermittent failure in `security: concurrent chaos` was a test bug (it filtered bookings on `status`, but they use `st`, so it sometimes picked a cancelled booking whose time another customer had legitimately re-taken). Fixed the test. Also made the slot release in `prune` (cloud.ts) release only a slot the pruned booking actually holds, matching the delete path.

## Round 101: picture library (from `site-merged`)
`site-merged.zip` is an early lineage of this site; almost everything in it exists here in a stronger form (our Train panel replaces its custom answers). The one thing we lacked was an admin image library, so I ported the idea and rebuilt it on our own admin kit instead of copying files.
- `src/server/media.ts`: stored under `media-index` + `media-<id>` via `store.ts`. Caps 300 pictures / 80 MB / 700 KB each. Magic bytes are checked, SVG is refused, names are cleaned. The index update is atomic (`update`), and the cap check runs inside it so two uploads cannot both squeeze past the limit.
- `src/app/media/[file]/route.ts`: public `/media/<10hex>.<ext>`; only a picture in the index, extension must match, `nosniff`, `default-src 'none'; sandbox`, immutable cache.
- Admin actions `media.list|upload|rename|delete` (signed-in only; delete is audited).
- `MediaPanel.tsx` (`MediaLibrary`): drag-and-drop upload with automatic shrinking, search, rename, copy link, delete. Admin > Portfolio gets a "Picture library" button, and a project's main image and gallery get "Choose from the library".
- Tests: `tests/media.test.cjs` (30 checks, in `run-all`); `build-server.mjs` now also compiles `app/media`.
- Assistant: knowledge entry `admin-picture-library` plus a changelog entry.
- Caveat: without Upstash on Vercel the store is `/tmp`, so uploads vanish on a restart (the Admin storage notice already says so; the assistant's answer repeats it).
- Not taken from `site-merged`: its older test harness and stubs, and its old versions of files we have since rewritten.
- Browser test `tests/browser/media.cjs` (14 checks). It caught nothing in the page, but my first version of the panel used an icon name (`image`) that does not exist in our icon set; the stubbed type check flagged it before it could fail your Vercel build. It now uses `layers`.

## Round 102, phase 1: private Admin app, push notifications, hidden admin button
- `src/server/webpush.ts`: Web Push without a package (VAPID ES256, RFC 8291 aes128gcm with Node crypto). Reproduces the RFC 8291 appendix example exactly. Endpoints are allow-listed to the real push services (SSRF guard). 8 devices max; dead devices (404/410) are pruned. `pushOwner` never throws. Keys: env pair (checked to match) or generated once into the store.
- `/admin/manifest.webmanifest` (id and scope `/admin`) and `/admin/sw.js` (scope `/admin`, stores nothing): installing from `/admin` gives a separate Admin app with an amber icon (`/pwa-icon?a=1`). The public site's own install and worker are untouched.
- Admin actions `push.status|subscribe|unsubscribe|prefs|test` (signed-in only). Pushes fire on a new request / chat hand-off, payment to check, software sale, template order, review to approve, and every admin sign-in. Lock-screen text is generic unless the owner switches details on.
- Admin > Security > **Admin app** tab (install, notifications, auto sign-out, devices). Auto sign-out is enforced in the browser (last-activity time) on top of the 8-hour cookie.
- Settings: `features.hideAdmin` hides the admin link in the menu, footer, terminal and chat command. Default off.
- Tests: `tests/push.test.cjs` (25), `tests/adminapp.test.cjs` (40), `tests/browser/adminapp.cjs`. `.env.example` documents the optional `VAPID_*` pair; `scripts/vapid.mjs` makes one.
- Not verified: a real push to a real phone (the push services are not reachable from here), iOS behaviour, and how the installed app looks on a device.


## Round 102, phase 2: Pro previews, Try your brand, multi-page sites
- ROOT CAUSE of "the live preview on Pro sites does not work": the builder gallery stripped every `<script>` from every thumbnail. Pro designs are drawn by their script, so their thumbnails were blank. `src/lib/builder/thumb.ts` keeps scripts for Pro (sandbox `allow-scripts` only, never same-origin) and still strips them for classic designs.
- **Try your brand** (`tryBrand.ts`, `BrandTray.tsx`): a visitor types a name and picks colour, fonts, corners and layout in a Pro preview; it redraws at once and carries into the site they start or buy. Validated by the same `cleanBrand` on the server (`createProject`), so a crafted request can change only those six things.
- **Separate pages**: editor setting `setup.pages` (single | pages). Engine routes `#/home|services|gallery|book|contact`; sections group as home = about + reviews (+ hero), services = services + catalog, gallery, book = book + quote, contact = faq + contact; a plain section link such as `#contact` opens the page that holds it; fewer than two pages falls back to one page. Pages cross-fade (View Transitions) where supported and not in reduced motion.
- **Look**: `look.layout` classic | split | editorial | centred; `look.paper` (6 light page colours) and `look.night` (6 dark ones), hand-checked for contrast (tests), with the accent re-measured against the chosen page colour.
- **Five new designs**: Kigali Roast (editorial, sand/espresso), Maison Noire (split, dark graphite), Atelier Stitch (centred, ivory/navy), Sahara Kitchen (classic, blush/plum), Lumen Dental (classic, mist/navy). All use `setup.pages = pages`.
- **Safer builder sites**: a hidden trap field plus a 1.2 s minimum on order, booking, enquiry and newsletter forms; the owner admin signs itself out after 10 idle minutes. `tests/dom.js` now simulates human think time on submit clicks.
- After engine edits: `node scripts/build-engine.mjs` then `node tests/build-lib.mjs`.
- Tests: `tests/builder.pages.test.mjs` (13), `tests/brand.test.cjs` (20), `tests/builder.assistant.test.cjs`, `tests/browser/brand.cjs`; `tests/browser/visual.cjs` now visits every page of multi-page sites at 390 / 360 / 320 / 280 px. Template count test is now 25.
- Not verified: `next build`, real phones, Safari/Firefox (View Transitions fall back to an instant switch), and real Unsplash pictures (the browser checks use generated placeholders).

## Round 102, phase 3: design studio page tools, colour toolbox, Simple/Full view, describe-a-design
- **Page tab** (`PagePanel.tsx`, `Rulers.tsx`, `guidesDraw.ts`, `lib/designStudio/guides.ts`): rulers (px, mm, in; A4 for poster/flyer, 88.9 mm for cards, 96 dpi otherwise), margins, bleed/trim, safe area, centre lines, columns + gap, grid, your own guide lines (tap a ruler or type a number), snapping, and a page border (line, double, dashed, dotted, rounded, corners). EVERYTHING IS OFF by default (`defaultGuides()`); `cleanGuides()` clamps anything loaded from a saved file. Guides live on `doc.guides` and are drawn only in the editor overlay (`ov.guidesOn`), so an export is byte-identical with or without them (browser test proves it). The border is ordinary locked `draw` layers named `border` (shown as "Page border" in Layers); adding one replaces the old one.
- **Colour toolbox** (`ColourManager.tsx` over `colorTools.ts`): mixer (hex, shade, strength, lightness, recent, My colours), harmonies, shades, contrast checker with one-tap fix, colour-blind preview (SVG `feColorMatrix` on the canvas element only, never the export), colours from a photo (median cut + k-means), colours in this design with swap-everywhere. Simple view keeps the mixer and contrast check.
- **Simple / Full**: switch above the tab strip; Simple = Looks, Add, Edit, Colours and hides gradient, outline and blend controls; remembered in `localStorage studio_view`. Default is Full, so nobody loses a tool.
- **Describe it and I will design it**: box on the first screen and on the Looks tab (`designFromPrompt`, same planner as the assistant: `promptDesign.ts`). The prompt's icon now swaps the look's own icon instead of landing on the headline, and stacked detail lines sit below pills as well as text.
- **Assistant**: new actions `guides`, `border`, `view` (validated in `jarvisRun`); `planPage()` understands "show rulers", "add a gold double border", "3 columns", "turn off all guides", "simple view". Knowledge entries `studio-page-tools`, `studio-colour-tools`, `studio-describe`, new studio page-guide answers, CHANGELOG entry.
- Tests: `tests/studio.tools.test.cjs` (56), `tests/studio.page.test.cjs` (31+), `tests/browser/studio.cjs` (real Studio in Chromium at 390 and 1280 px: guides off by default, rulers, units, export identical, border, colours, colour-blind filter, Simple/Full remembered, assistant actions). Both node tests are in `run-all`; the browser test is run by hand.
- Not verified: `next build`, real phones (touch drag on rulers is tap-to-add only), Safari/Firefox, very large canvases with a 5 px grid. Not done: drag-to-move an existing guide on the canvas (edit it in the Page tab), layer styles and curves/levels (Photopea-style) are future work.

## Round 102, phase 4: light mode redesign
- Problem: light mode was the dark theme's zinc scale simply inverted, so pages were flat neutral grey with faint cards. New tokens in `globals.css` (`:root[data-mode='light']`): a cool "daylight lab" scale (mist page `#eef3f8`, white cards, navy ink `#0f172a`, slate greys), deeper accents (cyan `#0a6a86`, amber `#a8510a`, emerald `#04694a`; text contrast checked at 4.8 to 5.5 on the page colour), and a polish block: soft glows behind the page top, floating cards (hairline + contact shadow + long soft shadow on `bg-zinc-900` rounded-xl/2xl/3xl), frosted sticky header (`header.sticky` only), lifted accent buttons, inset form fields with an accent focus ring, tinted code, `color-scheme: light`.
- The mobile browser bar colour for light mode is now `#eef3f8` (`ThemeContext`).
- Dark mode is untouched. Always-dark surfaces (`keep-dark`, the studio canvas stage, games boards) keep their own colours.
- Checked by screenshots of the real home, games, art, repair-tracking and contact pages at 1280 and 390 px (harness bundles the real page components). Not checked: every admin screen, the builder editor chrome and the Pro generated sites (they carry their own palettes), real phones, `next build`.

## Round 103: studio effects, photo adjustments, history, draggable guides
- **Layer effects** (`src/lib/designStudio/effects.ts`): `Layer.fx.shadow` (x, y, blur, colour, opacity as fractions of the item's reference size, so it scales). Presets Soft, Hard, Lifted, Glow, Neon. The old on/off `shadow` flag is reproduced exactly when no `fx` is set. Painter uses `shadowFor` at the three shadow sites in `draw.ts`; SVG export uses `feDropShadow`.
- **Finish** (`Doc.finish` = vignette + grain, 0 to 100): drawn after the layers in `drawDoc`, so the download has it. The grain tile is deterministic (`grainTile`), so screen = file. SVG gets the vignette only (grain and photo adjustments are raster-only).
- **Photo adjustments** (`adjust.ts`, `Layer.adjust`): levels, monotone-cubic curve, warmth/tint, invert, posterize, threshold, histogram, auto levels. Applied to pixels through `adjustCanvas.adjustedSource` (cached per photo and settings, capped at 1400 px in the editor and 3000 px for export), so it works in Safari (no `ctx.filter` dependence). A plain two-point diagonal curve counts as no curve; a middle point you just added is kept.
- **History** (`history.ts`): `describeChange` names each step in words; `historySteps` feeds the Layers-tab list; tapping a step calls undo N times (redo still works). Also `changeCase`, `fitWordsSize`, `fitLabel`.
- **Draggable guides**: `guideAt`, `moveGuide`, `snapGuide` in `guides.ts`; `beginGuideDrag` in `Studio.tsx` uses window pointer listeners (mouse and touch), tracks the line by value, shows a live readout, clings to the page middle, removes the line when dropped off the page and commits ONE history step. Rulers are `touch-none`; press a ruler to pull out a line or pick one up. `guides.lock` stops canvas grabbing.
- **Other**: align uses the page margin when margins are on; text-case buttons; undo/redo keyboard shortcuts now also work while a switch or slider has focus; arrow keys on a curve point no longer nudge the selected item.
- **Bugs found on the way**: (1) desktop page sideways scroll caused by `sr-only` text inside the overflowing tab bar (tab bar is now `relative`); (2) "describe a design" let a long word such as "Barbershop" run off the poster and a pill label wrap to two lines: headlines now shrink to fit their longest word and a pill widens for its label (measured with the real fonts once loaded).
- **Assistant**: new `planPage` commands (`fx`, `finish`, `case`, `photo`, `guides lock`), knowledge entry `studio-effects-photo`, page-guide answers, CHANGELOG line.
- **Tests**: `tests/studio.fx.test.cjs` (in run-all); real-browser `tests/browser/studio-fx.cjs` (finish pixels, shadows, history, text case, mouse and touch guide dragging, lock, photo levels and curve). `tests/browser/studio.cjs` selectors updated.
- **Light mode check**: screenshots of the real studio (all tabs, desktop and phone), the admin shell and desk, and the Content > Policies form look right. Not checked: the builder editor chrome (needs gsap, not installable here), the Pro sites, and admin pages that need live data.
- **Not verified**: `next build`, real phones and touch hardware (touch was driven with synthetic events in Chromium), Safari and Firefox.

## Round 103b: build fix
- Vercel failed type-checking `src/app/builder/page.tsx(326)`: `PurchasePanel`'s `brand` prop was `Record<string, string | undefined>`, which an `interface Brand` is not assignable to (interfaces have no implicit index signature). It is now `brand?: Brand` (imported from `lib/builder/tryBrand`). My stub type checker had printed this error and I wrongly filed it as stub noise; from now on every TS2322/TS2345 is read, not filtered.
- Two small safety edits: `draw.ts` helper renamed `useShadow` -> `applyShadow` (a `use*` name called outside a component trips the hooks lint rule); `adjustCanvas.ts` builds `ImageData` without the `Uint8ClampedArray<ArrayBuffer>` generic (older TypeScript has no such generic); `auth.ts` returns a local const instead of re-reading the module variable after an await.

## Round 104: planned security audit
- **Audit scope:** every API route (rate limit / admin auth / body size), every `dangerouslySetInnerHTML`, outbound `fetch` calls, cookies, headers, `target=_blank`, `NEXT_PUBLIC_*`, CORS, redirects, secrets. Findings below; everything else checked was already sound (see Round 100/101 notes).
- **AI-provider address guard (SSRF):** new `src/server/netGuard.ts` (`isPrivateIp`, `hostLooksPrivate`, `assertPublicHost`, `assertPublicUrl`). `cleanBaseUrl` now also refuses IP literals (incl. IPv6, IPv4-mapped, decimal/hex forms), dot-less names, and `.localhost/.local/.internal/.lan/.home.arpa/.corp/.localdomain/...` suffixes. Saved custom endpoints are DNS-checked at call time (`endpointIsPublic`, cached 5 min / 60 s on refusal) in `candidates()`, `listModels()` and `testProvider()`, so a public-looking name that later resolves to a private address is refused. Limits: the check and the fetch are two separate lookups, so a DNS-rebinding attacker with a very short TTL could still race it; the owner-only AI settings and https-only rule keep that narrow. The env-configured `LLM_URL` is deliberately NOT guarded (it is allowed to be local).
- **`__Host-sys_admin` cookie** (production only): Secure, Path=/, no Domain, so a sibling subdomain or insecure page cannot plant it. The old `sys_admin` name is still READ (valid signature + epoch needed) and is deleted on sign-in, so nobody is logged out by the upgrade. Sign-out expires the host cookie with a Secure Set-Cookie (a bare delete is ignored by browsers for `__Host-` names). Dev/test keep the plain name.
- **Permissions-Policy:** shared constant in `next.config.ts` for both header blocks; now also denies payment, usb, bluetooth, serial, hid, midi, display-capture, accelerometer, gyroscope, magnetometer, xr-spatial-tracking, browsing-topics. Mic and geolocation stay `(self)`, camera stays off. Grepped `src` and `engine` first: nothing uses the newly denied features.
- **Tests:** new `tests/security.netguard.test.cjs` (83 checks) and `tests/security.hostcookie.test.cjs` (14), both in `run-all`; `tests/csp.test.cjs` +3 (Permissions-Policy); `tests/server.providers.test.cjs` now stubs DNS via `netGuard.setResolver`.
- **Checked, left alone:** `Math.random` is only used for gallery/repair item ids and a retry jitter (never a secret); the `use*` functions are real hooks; the one `console.log` is the intentional easter egg. Stubbed tsc shows no new errors (one fewer than before).
- **Not done (recommendation):** `rateLimit` is per serverless instance. The admin sign-in has its own stored global lockout, but the public forms rely on per-instance limits; a shared limiter on Upstash would need an async variant of `rateLimit` and changes at each call site, so it was left for a dedicated round.
- **Not verified:** `next build`, real browsers sending/refusing the `__Host-` cookie over https (tested with the cookie jar stubbed and `NODE_ENV=production`), real DNS (stubbed).

## Round 105: new-year readiness and upgrades
- **Audit for year-sensitive code:** grepped `src` and `engine` for hard-coded years. Found and fixed: builder templates and the schema default wrote "(c) 2026"; generated customer sites froze whatever year was typed; AI model warnings said "shuts down on 16 Aug 2026" after that date; the festive calendar had nothing for 28-30 December and no countdown; moon-based dates ended in 2030 (and Ramadan 2030 was missing its second date, about 25 Dec).
- **Customer-site footers:** new `src/lib/builder/year.ts` (`rollCopyrightYear` + `ROLL_YEAR_JS`, appended to `SITE_JS`). A leading year after (c), the copyright sign or "Copyright" is brought to the current year at view time; a range keeps its first year; future years and years elsewhere in the sentence are never touched. Templates and schema defaults now use `new Date().getFullYear()`. `tests/builder.year.test.cjs` checks the helper AND runs the exact shipped script against it.
- **Festive calendar:** new `year-end` event (28-30 Dec, weight 70, stars). `src/lib/events/newYear.ts` fills `{year}`, `{ny}`, `{when}` in ribbon/say text for the day shown, so the New Year text says the right year with no yearly edit. `useWorldEvents` re-reads the calendar at local midnight and when a hidden tab becomes visible, and fires the fireworks as the clock turns to 1 January (only if the New Year event is active and effects are on; reduced-motion visitors are still excluded by `FxLayer`).
- **Moon-based dates:** `hijriAll`/`startsOf` compute Umm al-Qura dates via `Intl` for years the hand-made table does not list (Ramadan, both Eids, Islamic New Year, Maulid) and allow a second occurrence in one Gregorian year. Computed dates agree with the table within one day for 2026-2030 (tested). Diwali and Lunar New Year have no formula, so they still end with their table (2030).
- **Admin "New year checkup":** `src/lib/admin/newYear.ts` + `NewYearCard.tsx` on Overview, shown 15 Dec to 31 Jan, compact by default (progress bar and the next task), per-year ticks and "Hide" kept in localStorage. Links use real admin addresses (tested against the menu).
- **AI model notes:** `retiringNote(id, now)` is date-aware: "shuts down on ..." before the day, "shut this model down on ... Pick a newer one" from that day.
- **Assistant:** knowledge entry `new-year-prep` + CHANGELOG line.
- **Tests added to run-all:** `builder.year`, `events.newyear`, `admin.newyear`.
- **Found while checking:** a new knowledge entry used `domain: 'GENERAL'`, which is not a `TopicDomain`; the stubbed tsc flagged it and it was changed to `PORTFOLIO`.
- **Not verified:** `next build`; real browsers keeping a tab open across midnight (the timer logic is simple but was not run across a real midnight; the pure helpers are tested); the `Intl` Hijri calendar in Safari/Firefox; Hijri dates can differ by a day from local moon sighting.

## Round 106: shared rate limiter and phone tap targets
- **Shared rate limiter:** `src/server/guard.ts` gains `sharedRateLimit` (fixed window counted with `INCR`, `EXPIRE` on the first hit; key is a hash, never the raw address; needs the Upstash store) and `overLimit` (per-instance `rateLimit` first, free; then the shared counter). If the store errors, nobody is blocked by the shared check; without Upstash behaviour is exactly as before. Wired into the volume limits that cost money or send mail: contact (per address and global), payment submissions, reviews, premium redeem/request, AI pass redeem/request, builder create and order, marketplace order, and the builder AI helper (`ai`, `ai-big`). Chat, slots, tracking and other high-frequency endpoints stay per-instance to save Redis commands. Limitation: fixed windows allow up to about twice the limit across a window boundary.
- **Tap targets on phones (found with a new scan in the light-mode harness):** services buttons and links, the repair-section buttons, games chips and buttons, home quick commands and links, the feature-showcase links, and the contact consent rows are now at least 40 px high. Footer links were already fine because `.hit` adds an invisible 10 px around them (the scan now counts that). Native checkboxes and radios are 18 px with the theme accent colour (global rule in `globals.css`; whole label stays the tap area).
- **Light mode:** services, files, home, contact and games checked in light mode on desktop and phone with no problems. Pages that need server-only modules (`/software`, `/search`) cannot be rendered in the bundling harness, so they were not checked.
- **Tests:** `tests/security.sharedlimit.test.cjs` (11 checks) added to run-all.
- **Not verified:** `next build`; the shared limiter against a real Upstash database (tested with an injected store); real phones.


## Round 107: Photopea-style layer features, live-site smoke test, known gaps
- **Correction first:** blend modes, filters, brush, pen, crop-to-shape and draggable guides already existed. The real gaps were fade masks, more blend modes and a few photo effects.
- **Fade (soft mask) on any item:** `Layer.fade` (`Fade` in `src/lib/designStudio/effects.ts`: `cleanFade`, `FADE_PRESETS` x7, `fadeGeometry` turns with the layer, `fadeStops`). `draw.ts` paints a faded layer on a scratch canvas, cuts it with a `destination-in` gradient, then composites it with the layer's opacity and blend (the per-layer body is now the closure `paintLayer`). `svg.ts` exports the same fade as a `<mask>` with a gradient. Panel: `FadeBox` in `EffectsPanel.tsx` (Edit tab, Full view): looks, Direction, Solid until, Gone by, Flip.
- **Blend modes:** 8 added (colour dodge, colour burn, hard light, exclusion, hue, saturation, colour, luminosity), 16 in all. The select maps over `BLENDS`, so no panel change.
- **Photo effects:** `Adjust` gains `pixelate`, `sharpen`, `noise`, `duotone` (`adjust.ts`: `sharpenPixels`, `noisePixels`, `pixelatePixels`; `applyAdjust(data, adj, w, h)`), four one-tap looks (Crisp, Duotone, Pixelated, Grainy) and controls in `PhotoAdjust.tsx`.
- **Assistant:** `do:'fade'`, `do:'blend'` and photo presets in `jarvis.ts` ("fade it to the right", "soft edges", "spotlight", "remove the fade", "set multiply", "pixelate the photo", "add grain to the photo" = photo, "add film grain" = whole-picture Finish); history names a fade change; knowledge entry `studio-fade-blend-effects`, CHANGELOG line, page guide.
- **Live-site smoke test:** `scripts/smoke.mjs <url>` (also `SMOKE_URL`, `--json`, `--timeout`). About 55 read-only checks: 16 pages, 404 page, robots, sitemap, manifest, security.txt (and its Expires), feed, security headers, API no-store, admin and cron refusing strangers, fake admin cookie, bad input answered with a 4xx. Exit 0/1/2. `tests/scripts.smoke.test.cjs` runs it against a fake healthy site and 11 deliberately broken ones.
- **Shared limiter is now a sliding window:** `sharedRateLimit` weighs the previous window by how much of it still overlaps (1 INCR + 1 GET, +1 EXPIRE the first time, GET skipped once the current window alone is over). A burst across a window edge no longer gets nearly double through.
- **Admin Events warning:** `tableOnlyEvents()` / `tableWarnings()` in `calendar.ts`; `EventsPanel` shows a notice when Diwali or Lunar New Year (typed tables only, last year 2030) are within a year of running out, or have. No dates were invented.
- **Light mode, Software and Search:** rendered for real with a new server-side harness; both fine, but solid accent buttons written as `bg-accent text-black` came out dark teal with black text in light mode (`--accent` is darkened there). Changed to `bg-accent-strong` in SearchView, OtherWays, UssdPay, ChatLauncher badge and the Composer send button.
- **Tests:** new `studio.layers.test.cjs`, `scripts.smoke.test.cjs`; `security.sharedlimit` rewritten for the sliding window; `events.newyear` +7; browser `tests/browser/studio-layers.cjs` (real pixels of fades, blends and photo effects, phone taps).
- **Not verified:** `next build`; Safari/Firefox (canvas masks and blend modes use standard 2D canvas, but only Chromium was run); real phones; the smoke script against the real deployed site (only a fake one); the sliding limiter against real Upstash; an SVG fade in other viewers (browsers and Inkscape-style editors may treat masks differently).
- **Still open (not done):** layer masks you paint by hand, brush presets, a filter gallery beyond the effects above, and Pro-site previews on real devices.

## Round 108: full visual audit (UI, layouts, animations)
- **Method:** a scanner added to my screenshot tool renders each page in light and dark, desktop and phone, and measures: sideways overflow (ignoring clipped scrollers), text contrast against the real composited background (colours read through a canvas, so oklch/oklab work), text under 11px, images without alt, fields without labels, endlessly running animations, keyboard focus visibility (40 Tab presses), and cards in a row whose content starts at different heights. Pages covered: home, services, games, art, contact, repair tracking, files, remote, guides, terms, privacy, software, search, and six Admin screens. `/builder` and `/portfolio` could NOT be rendered here (gsap and framer-motion are not installed in this sandbox), so they were not scanned.
- **Found and fixed (public site):** about 170 contrast findings in 11 groups, almost all dim grey text. Dark `zinc-500` (4.1:1) and `zinc-600` (2.4:1) were redefined in `globals.css` `@theme` (4.6-4.9:1 and about 3.4:1, still clearly dimmer than zinc-400); light `zinc-600` darkened (4.1 to 4.9:1); light accents darkened so chips and badges on their own tint pass 4.5:1 (cyan `#08607a`, amber `#8f4308`, emerald `#04613f`). Real informational text that used zinc-600 moved to zinc-500 (game skills line, repair "Ready" step). After: 1 decorative finding left (the "01" index chip on Services, about 3.5:1).
- **Buttons:** accent buttons written as `bg-accent ... text-black`, or `text-zinc-950` on an accent background, rendered dark teal with black text (or pale text on cyan) in light mode because `--accent` is the darkened text colour there and zinc-950 flips to pale. Fixed in SearchView, OtherWays, UssdPay, ChatLauncher badge, Composer send, ReviewForm, RepairShowcase, games, track, FeatureShowcase chat bubble. One muddy `bg-black/30` card in StudioBand became `bg-zinc-900/60`. Footer admin link `text-accent/80` is now solid.
- **Reading floor:** one unlayered rule lifts every `text-[10px]` and `text-[9px]` (about 150 labels, chips and hints) to 11px; scan shows 0 left on public pages. Admin chart axis labels 9px to 11px, admin sidebar group label and two hints zinc-600 to zinc-500.
- **Layout:** Games cards are `<button>`s, which centre their content vertically, so icons and titles sat at different heights in each row. Now `flex flex-col justify-start` with the Play line pinned to the bottom. The alignment scanner (proved against a deliberately broken grid) finds nothing else.
- **Focus:** bordered fields (contact form, game search) only changed 1px of border colour on keyboard focus in dark mode; they now get the same soft accent ring light mode already had (bare terminal-style inputs excluded). The home terminal prompt row highlights on focus.
- **Animations (audited, mostly left alone):** reduced motion is handled globally and verified in a real browser (home page: 0 infinite animations under "reduce", 6-7 normally); ticker and hero grid are cheap (transform / stepped); canvas and rAF loops are scroll-driven, one-shot or already pause when the tab is hidden. Only change: the visitor panel clock now skips ticks in a hidden tab and refreshes when it becomes visible. Infinite `box-shadow` glows (2 chips) were left: tiny and cosmetic.
- **Admin hardening found on the way:** the header "NaNm left" can no longer appear when the session expiry is missing.
- **Tests:** new `tests/visual.contrast.test.cjs` (palette contrast maths read from `globals.css`, reading-floor and focus-ring rules present, reduced-motion rule present, no `bg-accent` + black text pairing anywhere); full run-all ALL GREEN (99 groups).
- **Not verified:** `next build`; Safari/Firefox rendering; real phones; `/builder` and `/portfolio` (not renderable here); the studio's own panels in light mode; colour-blind simulation; contrast of text over images and gradients (the scanner composites flat backgrounds only).

## Round 109: animation and smoothness audit
- **Method:** parsed every `@keyframes` in `globals.css` for the properties it animates, counted `transition-all`, `backdrop-blur`, `will-change` and scroll/touch listeners, then measured eight pages in headless Chromium with a 4x CPU slowdown (idle cost over 3 s, a scripted 45-step scroll, frame times, layout shift, long tasks).
- **Found:** nearly every keyframe already animated only `transform` and `opacity`. Frame times were about 60 fps everywhere and layout shift stayed under 0.016. The costly exceptions were two looping `box-shadow` animations (`ringPulse` on the chat button while unread and on the recording button, `cyberGlow` on two chips) and the sticky header's blur on phones.
- **Fixed:** `ringPulse` and `cyberGlow` now draw on an `::after` pseudo-element and animate only `transform`/`opacity` (compositor-only). Their resting state (no ring, faint glow) is what reduced motion falls back to. Those elements are `relative`. The sticky header uses a 95% solid background below `md` and keeps the blur from `md` up. Document `touchstart` listeners in the chat header menu and composer menu are explicit `{ passive: true }`.
- **Result (home, 4x slowdown):** idle main-thread work 0.62-0.68 s to 0.49-0.53 s per 3 s; frames over 33 ms during the scripted scroll 5 to 3 on desktop and 2 to 0 on phone. Other pages were already clean.
- **Left alone on purpose:** `transition-all` (34 uses on public pages, on small buttons and cards whose layout does not change, so nothing animates that should not); the two `scroll` listeners (scroll events are not cancelable, so passive does not apply); the 60+ other `backdrop-blur` uses on the chat and modal surfaces, which only exist while open.
- **Tests:** `tests/visual.contrast.test.cjs` gains 4 checks: both pulse keyframes use only transform/opacity, the resting state exists, and every `animate-ring`/`animate-cyber-glow` element is positioned.
- **Not verified:** real GPU cost on a low-end phone (headless Chromium renders in software, so blur cost can't be measured); Safari and Firefox; the ring's exact look on a real phone; `next build`; `/builder` and `/portfolio` (not renderable here).

## Round 110: hand-painted masks, brush presets, studio light-mode check
- **Paint a mask (studio, Full view, Edit tab):** new `src/lib/designStudio/paintMask.ts` (pure, tested). A layer's `paint` holds up to 120 strokes, each with a mode (hide or show), a size (fraction of the item's shorter side), a soft edge and up to 400 points, stored relative to the item (0 to 1 across and down), so it follows moves, resizes, turns and flips. `draw.ts` shares the scratch-canvas path used by Fade: a second canvas starts solid, hide strokes are wiped out with radial-gradient stamps, show strokes are painted back in, then the item is cut with `destination-in`. `svg.ts` writes a `<mask>` (white sheet, black and white strokes, blur for the soft edge) and stacks it inside the Fade mask, with opacity and blend mode still on the outer group; a Fade on its own is output exactly as before. UI: `MaskBox` in `EffectsPanel.tsx` (Hide / Bring back, size, soft edge, Start painting, Undo last stroke, Clear mask), tool `mask` in `Studio.tsx`, one history step per drag ("Painted the mask on ...").
- **Brushes:** new `brushes.ts` with Pen, Marker, Highlighter (50% and multiply), Neon (glow in the brush colour), Dotted and Dashed. A preset is only size, opacity, blend, dash and glow, so a stroke stays an ordinary item. A glow on a drawn line is now sized from the line width (a thin line has a tiny box, so the old sizing made shadows on lines invisible); same rule in the SVG.
- **Assistant:** "paint a mask", "clear the mask", "undo the last mask stroke", "draw with the highlighter", "use the neon brush". Knowledge entry `studio-paint-mask-brushes`, a page-guide answer and a CHANGELOG line.
- **Light mode:** scanned the open studio panels (Colours, Page, Add, Looks). One real finding: the green "AAA" badge was 4.1:1. Light-mode emerald-300/400 are now `#04613f` (5.7:1 on the badge tint, 6.8:1 on the page).
- **Tests:** `tests/studio.mask.test.cjs` (45 checks: cleaning and caps, simplify, coordinates with rotation and flips, stamps, stroke helpers, SVG output and stacking, brush presets, history name, assistant commands), added to `run-all.mjs`; `tests/browser/studio-mask.cjs` (real pixels for hide, bring back, soft edge, path, turned and flipped items, Fade and opacity stacking; the paint tool with undo, Ctrl+Z / Ctrl+Y, clear; the six brushes; the assistant; phone tap sizes).
- **Not verified:** `next build`; touch painting on a real phone (tested with a mouse in headless Chromium); Safari and Firefox; how the SVG soft edge looks in editors other than a browser (the blur is an approximation of the canvas falloff); very large photos with a dense mask on a low-end phone; a brush-size outline under the cursor (not built).
