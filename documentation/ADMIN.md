# Admin panel (/admin)

Sign in at `/admin`. The left menu groups everything:

| Group | Page | What it is for |
|---|---|---|
| Work | Overview | What needs you now: new requests, key numbers |
| Work | Requests | Every request: search, filters, bulk actions, CSV, quick replies, job cards |
| Work | Calendar | Month view of booked visits; tap a day for its agenda, tap a visit to open the request |
| Work | Customers | People grouped from their requests: repeat customers, WhatsApp/call, CSV |
| Build | Studio | Complete business websites you design for clients |
| Build | Templates / Customer sites | The builder's starting templates and prices; sites customers are building |
| Build | Portfolio | Your portfolio projects |
| Site | Content, Settings | Reviews, prices, FAQ, business details, announcement bar, maintenance mode, feature switches |
| Pro pages | Analytics, Chat Lab, Site, AI, Health, Security, Board, Shell | Each page has tabs. **Analytics**: Traffic, Today and live (the old Pulse), Tools (the old Lab). **Site**: Banner and availability, World events, Your games. **AI**: Access and passes, Free AI services. **Health**: Readiness (the old Launch Pad), Checks and audit, Builder shops, Security reports. **Security**: Sign-in and protection, Activity log. Chat Lab, Board and Shell are single pages. |

**Search (Ctrl+K, or `/`, or the search button on a phone):** type a page or action, or a customer's reference (SYS-AB12CD, or just AB12), phone number (0752..., +256 752..., or the last digits), name, email or a word from their message. Matching requests are listed first; choosing one opens it in Requests. With ghost mode on, results show only the reference, type and status, never names or phone numbers.

Old addresses still work and send you to the right tab: /admin/overview, /admin/lab, /admin/events, /admin/games, /admin/launch, /admin/ai-access, /admin/ai-providers and /admin?tab=insights.

Security page: change your password, set up an authenticator app (QR code and recovery codes), and tune the spam filter.
Changing ADMIN_PASSWORD or ADMIN_TOTP_SECRET in Vercel always resets the saved login (lock-out recovery).


## The site as an installable app
- Visitors see **INSTALL_APP** in the footer (Android Chrome, desktop Chrome/Edge) or the iPhone how-to (Share, then Add to Home Screen). It disappears once installed. Long-pressing the app icon on Android offers Track, Contact and Games.
- With no connection, any page the visitor opens shows a small **offline page** with your phone, WhatsApp, email and hours (from Admin -> Settings; the street address is never shown). It reloads by itself when the connection returns.
- The helper (`/sw.js`) stores only that one offline page. It never keeps pages, pictures or data, so visitors cannot see an old version of the site. Each release replaces it, and phones refresh the offline page's numbers about once a day.
- Switch it off by deleting `PwaRegister` from `src/app/layout.tsx`; browsers that already have the helper drop it when `/sw.js` stops being served.

## Pay with a shortcut (USSD auto-pay) and mobile-money charges
Where a customer owes a payment (a request deposit on the Track page, a software order, a website-builder order) there is a **Pay with a shortcut** card above the transaction-ID form. The customer picks the SIM they pay from (MTN or Airtel); the card builds that network's send-money code with **your number and the exact amount** filled in, and one tap opens their phone on the PIN screen. They still check the name and amount and enter their own PIN. The site never sees a PIN and never moves money.
- **Where to edit:** Admin -> Settings -> **Auto-pay shortcut and charges** (below the mobile-money numbers, which must be saved first).
- **Dial codes:** one per combination (customer's SIM to your MTN or Airtel number). Use `{to}` for your number and `{amount}` for the amount; only digits, `*` and `#` are accepted, so a code can never dial anything else. Empty code = that combination is switched off (the customer sees the by-hand steps instead).
- **The starting codes are guesses** (`*165*1*1*{to}*{amount}#` style for MTN, `*185*1*1*...` for Airtel). The networks do not publish them as a fixed API, so press **Test with UGX 500** on your own phone for each one: it opens the PIN screen only. If it shows your name and the right amount, tick **Tested on my phone**; if not, change the code (try the menu by hand to see the option numbers) and test again. Nothing is sent until a PIN is entered.
- **Charges:** two tables per network. The **send charge** is paid by the customer (shown as an estimate). The **cash-out charge** is what you pay an agent to withdraw (agent fee plus a 0.5% government tax, editable). The starting figures are the published MTN and Airtel tariffs (checked 2026-06) and are approximate; edit any band when a network changes them. One band per line: `5001-15000 700`.
- **Cover the cash-out charge:** *Let the customer choose* (a tick box, off by default), *Always add it*, or *Never offer it*. When covered, the amount sent is the smallest amount that leaves you the full price after the agent fee and tax (the fee jumps at band edges, so it is worked out band by band). Prices too big for one transfer (over UGX 5,000,000) fall back to the plain price.
- **Try it box:** type an amount and see the send charge, your cash-out fee and tax, what you keep, and what the customer must send to cover it.
- **Switch it off** with *Show the auto-pay shortcut to customers*. The old manual flow (copy the number, send, paste the transaction ID) always stays underneath.
- iPhones often ignore dial links, so the card also offers Copy and a by-hand step list.

## Other ways to pay (bank, merchant code, PayPal, cash)
Admin -> Settings -> **Mobile-money details** has an **Other ways to pay (optional)** list under the MTN and Airtel numbers. Add up to six: a bank transfer, a mobile-money merchant code, a PayPal or card link, cash, or anything else. Each has a name customers see, the details (line breaks are kept, so put each bank field on its own line), and an optional **https://** payment link.
- Customers see them under **Other ways to pay** on the Track deposit card, the software order and the website-builder checkout, each with a Copy button. In the software order an **Other** tab appears next to MTN and Airtel.
- It is the same **manual** flow: the customer pays, chooses **Other** as the network, enters the receipt or reference number, and you confirm it in Requests. Nothing talks to a bank or a card company, and the site never sees card details. A card payment can only happen on a link you provide (for example PayPal).
- Text is plain: markup is stripped and only https links are kept. Saving the mobile-money numbers never removes the list; remove a method with its Remove button.
- Nothing shows until you add one.

## Premium (paid passes)
Admin -> System -> **Premium** manages optional paid passes for the website builder and the design studio: approve payments, switch Premium on or off, edit plans and prices, create gift or sold codes, extend, cancel, delete, and tie a pass to a customer's website. See `documentation/PREMIUM.md` for what each feature does, how it is enforced, and the honest limits (three studio tools are soft-gated in the browser; the print PDF and every builder feature are enforced on the server).

## Celebrations lead with the effect (Round 97)
Admin, Site, Events now has two switches under "Master switches": **Allow effects** and **Keep celebrating through the day**. On a celebration day the screen effect opens the day for each visitor (9 seconds, once per visitor per event per day, even if they dismissed the strip). With "Keep celebrating" on, it returns now and then while they browse (about every 100 seconds, at most 5 times a session). The strip under the top bar only says what is being celebrated: it folds itself into a small replay pill at the bottom left after 10 seconds, and the pill can be hidden for the day. Solemn days keep the quiet strip and never get effects. Visitors who prefer reduced motion, or who have "save data" on, get only the strip. Preview any day with `?event=<id>`.

## Privacy, Terms, security.txt and the guides feed (Round 98)

- **Privacy notice (`/privacy`)** is now a finished, dated page. It lists what the site really stores (contact requests, orders, reviews, the cloud AI option and its `sd_ai` device cookie, saved designs and chat history on the visitor's own device, anonymous stats that respect Do Not Track) and how to ask for removal. It shows your business name, public email and public place from Settings, never the street.
- **Terms (`/terms`)** covers quotes and payment, repairs and backups, warranty, refunds, the builder and Premium, the software shop (only when it is switched on) and acceptable use. Write your own warranty and refund words in **Content, Policies**; each line is a paragraph. Until you do, the page says the terms are stated in each quote, and it never invents a number of days. Saving stamps the date shown at the top.
- **`/.well-known/security.txt`** tells security researchers where to report a problem (your email, or the contact page). It renews its own expiry date.
- **`/guides/feed.xml`** is an RSS feed of the guides (newest first, up to 40).
- **Sharing and printing:** a guide link pasted into WhatsApp or X now shows that guide's own title and summary (with your business name), not the generic site card. Privacy, Terms and guides print as plain black text on white paper without the menu, chat button or footer, and with web addresses written out after links.
- These pages describe what the site does in plain words. They are not legal advice: have your final wording read by a qualified local professional, and check whether the Personal Data Protection Office registration applies to you.

## Site search (Round 98)

- **`/search`** searches the pages, guides, your shown prices, packages and common questions, and software (only while the shop is on). Hidden items and reviews are never searchable. Visitors reach it from the page-not-found screen, and the assistant can take them there.
- Every word must match; small spelling mistakes in titles are forgiven; if nothing matches every word, the page shows entries that match some words and says so. Result pages are marked noindex so they never compete with your real pages in Google.
- Nothing to set up: it reads the same content you already edit in Admin.
- **Town names:** the software page, the review share message and the structured data for Google no longer carry a typed-in town. They follow Admin, Settings (a map pin alone publishes no town name).

## One location, everywhere
What you type under Admin, Settings, Address / location (or the pin you publish under Workshop location) is what the chat assistant, the terminal, the Services and Remote search text and the repair page say. Only the area is shown unless you publish the exact address. If you publish only a map pin, the assistant says "the location pinned on the map" and states no town. The built-in town is used only while you have set nothing.

## Launch Pad additions
Two optional items: **Auto-pay dial codes tested** (done when every dial code in use is ticked "Tested OK", or the shortcut is switched off) and **Lock the daily check** (done when `CRON_SECRET` is set in Vercel). `node scripts/cleanup-legacy.mjs` removes the three stale test files an old zip merge left in `tests/legacy` (`--dry` to preview).

## Sample artwork (Round 99)
The sample pictures on `/art` and in the repair gallery are drawn in code (`src/lib/art/*`) and vanish as soon as you add your first real piece. They are deterministic, so a picture is identical on every load. To change one, edit its function in the matching file and run `node tests/art.vector.test.cjs` after `node tests/build-server.mjs`; the test checks the picture is valid, the right size and safe to serve.

## Picture library
Admin, Portfolio, **Picture library**: upload photos once (JPG, PNG, WebP or GIF; they are shrunk to 1600 px in your browser). When you edit a project, press **Choose from the library** beside the main image, or **Add from the library** under the gallery. Every picture has its own `/media/...` link you can copy and use anywhere. You can rename or delete pictures; deleting one breaks any page that still uses its link. The library holds 300 pictures or 80 MB. Uploads live in the site's storage, so connect the Upstash database (Admin, Settings, Storage) or they can vanish when the host restarts.

## Admin app, notifications and hiding the admin button
**Hide the button:** Admin, Settings, switch on *Hide the admin button from visitors*. The menu, footer, terminal and chat then never mention the admin panel. Your panel still works at your `/admin` address and is still protected by your password (hiding is for looks, not security).

**Install the Admin app:** open `/admin` on your phone, then Admin, Security, **Admin app**. Press *Install Admin app* (iPhone: Share, Add to Home Screen, then open it from the Home Screen). It is a separate app from the public site, with its own amber icon, that opens straight to your sign-in.

**Notifications:** in the Admin app press *Turn on notifications*. You are buzzed for new requests and chat hand-offs, payments to check, software sales and reviews to approve, plus a security alert on every new admin sign-in (that one is always on). The lock screen shows only a generic title unless you switch on *Show details*. Up to 8 devices; remove a lost phone in the same tab and then change your password. Messages are encrypted from the server to your device.

**Auto sign-out:** choose Never, 5, 15 or 60 minutes. In the installed app the default is 15. A sign-in never lasts more than 8 hours.

**Keys:** the site creates its own notification keys the first time and keeps them in your data store. To keep the same keys across hosts, run `node scripts/vapid.mjs` and put the two lines in your environment (`VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`).

Notifications need HTTPS (your Vercel address has it). On iPhone and iPad they need iOS 16.4 or newer and the Home Screen app.

## New year checkup (Overview)
From 15 December to 31 January the Overview shows a **New year checkup**: a short list (backup, mobile-money fees, Privacy and Terms, festive calendar, prices and holiday hours, new work, security, launch and SEO checks). Open it, tick items as you finish them (kept on this device, per year), or press Hide. It needs no setup.

