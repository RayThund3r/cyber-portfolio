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

Old addresses still work and send you to the right tab: /admin/overview, /admin/lab, /admin/events, /admin/games, /admin/launch, /admin/ai-access, /admin/ai-providers and /admin?tab=insights.

Security page: change your password, set up an authenticator app (QR code and recovery codes), and tune the spam filter.
Changing ADMIN_PASSWORD or ADMIN_TOTP_SECRET in Vercel always resets the saved login (lock-out recovery).
