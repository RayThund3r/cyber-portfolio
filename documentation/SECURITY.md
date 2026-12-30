# Security notes

## What protects what
**Admin login.** Password (10+ characters) compared in constant time, optional 2-step code (TOTP, each code usable once),
optional IP allow-list, 6 tries per 15 minutes per IP and a global lockout, cookie that is HttpOnly + SameSite=Strict (+ Secure in production),
"log out everywhere", and an audit log. The cookie is signed with its own random key (kept in the data folder, or `ADMIN_SESSION_SECRET`),
**not** derived from your password.

**Visitor IP.** Used for rate limits and the allow-list. Forgeable headers are not trusted: platform headers (Cloudflare, Vercel, Fly) first,
otherwise the `X-Forwarded-For` entry added by your own proxy (`TRUSTED_PROXY_HOPS`, default 1), never the left-most value a visitor can set.

**Requests.** Same-origin checks on every POST; request bodies are size-limited while being read (signed-out visitors can only send a tiny login body);
every field is validated and re-built from a schema (unknown keys dropped, links must be `/path` or `https://`, `//other.site` refused).

**Public endpoints.** Contact (honeypot, optional Cloudflare Turnstile, rate limit, file type + signature checks), tracking and payment
(rate limit per IP **and** per reference number, so a request's contact detail cannot be guessed from many addresses), analytics
(only real page addresses are stored, bounded).

**Storage.** Atomic writes with a last-good `.bak` copy; a damaged file is kept aside (`.corrupt-*`) and the last good copy is used instead of silently starting empty.

**Site Studio.** Generated sites never contain the owner passcode (only a SHA-256 hash; passcodes are 12 random characters by default, minimum 8);
studio text is HTML-escaped where the engine writes it as HTML; contact links are validated; the live demo and downloads carry a
Content-Security-Policy (own inline script only, Google Fonts, https pictures, no frames/plugins/form posts, no network calls except the site's own Firebase);
the editor preview runs in a sandboxed iframe; imports are parsed, never executed; backups are re-validated on restore.

**Headers.** HSTS, `nosniff`, no framing (except `/demo/*` by this site itself), COOP, restricted `base-uri`/`object-src`/`form-action`, `no-store` on `/api/*`.

## Tested
Forged and tampered cookies, a cookie forged with the admin password as key, spoofed IP headers, oversized and streamed bodies, link tricks,
damaged data files, analytics flooding, guessing a request's contact detail, 39 studio fields and all template-builder fields with script
payloads (page and translations, in a real browser), wrong/blank/legacy admin passcodes, CSP blocking outside scripts and frames. See `NOTES.md`.

## Hostile-input suites (round 92)
`tests/security.*` throws thousands of hostile requests and configs at the real code: prototype-pollution keys, objects whose `toString` throws, path
escapes, bidi/zero-width characters, oversized and lying streams, 1,200 concurrent bookings and deletes, repeated admin guessing, and 20,000 link
strings checked against the platform's own URL parser. What they found and what was fixed:
- Cancelling, deleting or replaying an OLD booking could free or reuse a slot a newer customer holds (double booking). A slot is now only freed by the booking that owns it, and a replayed reference never un-cancels.
- Strangers could lock the owner out of admin with ~40 wrong guesses. An address that has signed in successfully in the last 30 days now bypasses the global lock (the per-address limit of 6 still applies).
- `/api/site` returned a 500 (and sent an error report) for a crafted `action` object. It now uses the same capped, key-stripping reader as the other routes.
- Links like `/\\evil.com` or `https://good.example\\@evil.example` passed the link check in the website builder and in generated sites. Backslashes, invisible characters and anything the browser would resolve differently are now refused.
- Hostile section types (`__proto__`, `constructor`) made the builder throw; sanitising was not always idempotent (lone surrogates). Fixed.
- Names, messages and booking fields could store hidden direction-changing characters. They are stripped.
- Classic exports can pin Bootstrap with SHA-384 (`node scripts/vendor-bootstrap.mjs`, needs internet; compare the printed hashes with getbootstrap.com).

## Still true (limits you should know)
- Rate limits and lockouts live in server memory: with several server instances they are per instance, and they reset on restart.
- The generated sites' in-site admin is client-side software. Anyone can read the page's code, and the passcode hash can be attacked offline; the default 12-character
  passcode makes that impractical, a short passcode does not. Treat it as a convenience for small shops. Orders still arrive on WhatsApp.
- The main site's CSP covers framing, plugins, form targets and `<base>` only. A full script policy needs nonces and was left out to avoid breaking Next.js.
- Data is stored on the server's disk. Download backups (Admin → DATA, and each Studio site's Backup).
- Keep `ADMIN_PASSWORD` long and unique, turn on `ADMIN_TOTP_SECRET`, and consider `ADMIN_ALLOWED_IPS` if you have a fixed address.

## Premium (round 95)
- Passes are random 12-character codes from a 32-letter alphabet (about 60 bits); redeem is limited to 8 tries per 10 minutes per address, requests to 4 per hour, checks to 120 per 10 minutes, print files to 20 per 10 minutes and 3 at once.
- A pass is tied to a signed device cookie (the same one the AI access uses) and, for websites, to a project id proven with its edit key. Wrong edit keys share the builder's existing lock-out counters, so Premium cannot be used to guess keys faster.
- The print endpoint accepts a large body only on `?a=print` (14 MB); every other action is capped at 8 KB. It only accepts an RGB JPEG of a sane size and shape, so the output cannot be stretched, and it never reads files or URLs.
- Owner text (plan names, notes, payment instructions) is stored without markup and control characters; business facts placed in the SEO head are HTML-escaped and the JSON-LD cannot close its script tag.
- Studio social pack, hi-res and brand kits are browser tools behind a soft check. They are a convenience gate, not a lock.

## Round 104 additions
- **Admin cookie:** in production the session cookie is `__Host-sys_admin` (Secure, Path=/, no Domain). The old `sys_admin` cookie is still accepted until it expires, then retired.
- **AI endpoints:** custom AI addresses must be public https hostnames. Private ranges, IP literals, internal suffixes and names that resolve to private addresses are refused, both when saved and when used (`src/server/netGuard.ts`).
- **Browser permissions:** unused powers (payment, USB, Bluetooth, serial, HID, MIDI, screen capture, motion sensors, XR, topics) are switched off site-wide.


## Checking the live site after a deploy
`node scripts/smoke.mjs https://your-site` reads about 55 things and sends a few deliberately invalid requests (an empty contact form, a fake admin cookie). It never creates orders, messages or sign-ins. FAIL lines mean something is wrong (a page erroring, a missing security header, an admin or cron address answering a stranger, a form crashing on bad input). WARN lines are worth a look. Add `--json` for machine-readable output. Exit code 0 is all good, 1 is a failure.
