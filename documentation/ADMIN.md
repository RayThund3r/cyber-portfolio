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
