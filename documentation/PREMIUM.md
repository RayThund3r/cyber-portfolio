# Premium passes (website builder and design studio)

Premium is an optional pass that unlocks extra tools for a period of time. Everything that was free stays free.

## What a pass unlocks

| Feature | Where | How it is enforced |
|---|---|---|
| **SEO pack** | Website builder download | Server. `sitemap.xml`, `robots.txt`, `SEO-CHECKLIST.md`, and a search/share/LocalBusiness block injected into `index.html`. |
| **Deploy kit** | Website builder download | Server. `DEPLOY.md`, `_headers`, `vercel.json`, `netlify.toml`, `.nojekyll`, and `CNAME` when a domain is typed. No Content-Security-Policy is shipped (it would break the page). |
| **Version history** | Builder menu | Server. Free keeps the last 3 versions, a pass keeps 40. A restore keeps what it replaced, so it can be undone. |
| **More picture space** | Builder | Server. Free: 60 pictures / 14 MB. Pass: 200 pictures / 40 MB (200 is also the hard ceiling). |
| **Extra AI help** | Builder AI | Server. 4 times the daily per-site AI allowance. |
| **Print-ready PDF** | Studio, Export menu | **Server-built and server-gated**. Real paper size, bleed (0, 3, 5 mm), crop marks, TrimBox/BleedBox. Without a pass the server answers 402. |
| **Social pack** | Studio, Export menu | Browser tool with a server "check" (soft gate). One zip with 8 common social sizes. |
| **Hi-res x4 export** | Studio, Export menu | Browser tool with a server "check" (soft gate). Capped at 16 megapixels so phones do not run out of memory. |
| **Brand kits** | Studio, Export menu | Browser tool with a server "check" (soft gate). Saved in the browser (`sys_brand_kits`): colours, two fonts, and a logo. |

Be honest with customers about the three soft-gated studio tools: they run in the visitor's browser, so a determined technical user could bypass the check. The print PDF and every builder feature cannot be bypassed.

## How a customer gets a pass

1. They open **Premium** (builder menu, or the Studio **Export** menu) and choose a plan.
2. They pay by mobile money (the payment instructions you set are shown), then send their name, contact and the **transaction id**.
3. You see it in **Admin -> Premium -> Payments waiting for you**, check your wallet, and press **Approve**. The pass starts at once on that device (and on the website it was bought for, if any). Message the customer if you like.
4. Or you create codes yourself (a gift, a pass sold in person, a pass bundled with a website) and the customer enters the code in the same box.

## Rules

- A pass works on up to **3 devices** and **3 websites** (both editable). A website is proven with its edit key.
- The clock starts at the first redeem, or when you tie the pass to a website. Unused codes never expire.
- A plan is copied into each pass when it is made, so changing a plan later never changes passes already sold.
- **Switch Premium off** (Admin -> Premium -> Settings) and every feature is open to everyone: a launch offer. The Premium box then says so.
- The signed-in owner always has every feature.
- Revoke (Cancel) stops a pass at once. Extend brings it back. Delete removes it and every link to it.

## Admin -> Premium

Waiting payments, on/off switch, devices and websites per pass, payment instructions, plans (name, price text, days, feature ticks, note), create passes (from a plan, or custom with chosen features and days, up to 50 at a time), the passes list (extend, cancel, delete, tie to a website), and a short explanation of what each feature does.

## Where the code is

- `src/lib/premium/` pure code: `plans.ts` (catalogue, limits, config cleaning), `seo.ts`, `deploy.ts`, `printPdf.ts` (PDF writer, JPEG reader), `zipStore.ts`, `studioTools.ts` (paper sizes, print plan, social sizes, brand kits).
- `src/server/premium.ts` passes, devices, requests, entitlements. Store keys `premium-config`, `premium-passes`.
- `src/app/api/premium/route.ts` public API (status, redeem, request, check, print). `src/app/api/admin/premium/route.ts` owner API.
- `src/server/projects.ts` asset limits, version history, SEO/deploy extras in the zip. `src/app/api/builder/*` pass the entitlements in.
- UI: `PremiumDialog`, `HistoryModal`, `PremiumExtras` (builder), `PremiumStudio` (studio), `PremiumPanel` (admin).

## Tests

`tests/premium.lib.test.cjs`, `premium.server.test.cjs`, `premium.route.test.cjs` (includes real print PDFs checked with qpdf, pdfinfo and pdftoppm), `premium.admin.test.cjs`, `premium.assistant.test.cjs`. Browser: `node tests/browser/premium.cjs` (needs `node tests/build-server.mjs` first) runs the real screens at phone width with the real Tailwind CSS and a mocked API.

## Limits to know

- Payment is manual. There is no card gateway and nothing talks to a bank.
- Plan prices are free text shown to customers; the site does not calculate or convert them.
- The print PDF is RGB (no CMYK conversion), uses a JPEG inside the PDF, and needs an RGB JPEG; fonts in the design are drawn into the picture, so there is no live text in the PDF.
- Rate limits are per server instance (approximate on Vercel).
