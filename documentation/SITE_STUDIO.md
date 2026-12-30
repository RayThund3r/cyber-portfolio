# Site Studio (admin → STUDIO)

Designs complete, responsive business websites like Elegant Hair & Glam, OLAM Creations and A.G.E Concepts,
and shows them live inside your portfolio.

## What a generated site contains
Hero slideshow, about + numbers, services, product/package catalogue (search, categories, product sheets), cart with
WhatsApp ordering, deposits and promo codes, appointment booking **or** quote requests, reviews, gallery with lightbox,
FAQ, contact form, order tracking, newsletter, English / Swahili / Luganda, light + dark mode, bottom tab bar on phones,
and an owner admin page (add `#admin` to the site address).

## Workflow
1. **New website**: pick a starting look (Rose Studio, Navy Workshop, Gold Events, Fresh Shop), type the business name.
2. **Design**: nine groups (brand, contact, look, content, catalogue, booking/quotes, payments, features, advanced).
   The live preview (phone / tablet / desktop) is the real site. Changes autosave.
3. **Publish live demo**: makes `/demo/<name>` public (noindex). Then **add to my portfolio**: creates a portfolio entry
   with a "Live site" link and a working phone-frame preview on its detail page.
4. **Download site (.zip)**: `index.html` + `assets/` + README with the owner passcode. Upload to any static host.
5. **Import / restore**: open a site's `index.html` made with this engine (your three existing sites import with their
   text, colours, fonts, translations intact; logo files that sat next to the site must be uploaded again), or restore a
   Studio **backup (.json)** (settings + pictures).

## Things to know (honest notes)
- The owner's first admin passcode is part of the site's code, so anyone who views the page source can read it until the
  owner changes it on first sign-in. Treat the in-site admin as a convenience, not bank-grade security.
- Orders, bookings and enquiries are sent to the business's WhatsApp number. Without a **cloud database URL** (Firebase
  Realtime Database, Advanced group) the site's admin dashboard only shows what happened in the browser being used.
- The engine used to seed the dashboard "visits" chart with invented numbers; generated sites start at zero.
- Public demos never include the real passcode or cloud database; their data stays in each visitor's own browser.
- Pictures are stored on the server's data disk (up to 20 MB per site). If your host's disk is temporary, download a
  **Backup** for each site regularly.
- Fonts load from Google Fonts; photos from the starter looks are stock images: replace them.
- `src/lib/studio/engineData.ts` is generated from three production sites by `scripts/studio/extract_engine.py`.

## Where the code is
`src/lib/studio/` (schema, generator, importer, looks, presets, engine), `src/server/studio.ts`,
`src/app/api/studio/route.ts`, `src/app/demo/[slug]/`, `src/components/studio/`.

## Premium tools in the design studio
The Studio **Export** menu has a **Premium tools** block: **Print-ready PDF** (paper size, bleed, crop marks, built on the server and gated), **Social pack** (all common social sizes in one zip), **Hi-res x4** export and **Brand kits** (colours, fonts and logo in one tap). Details and limits: `documentation/PREMIUM.md`.


## Design studio page tools (customer-facing studio at /art/studio)
- **Page tab** (Full view): rulers, margins, bleed and trim, safe area, centre lines, columns, grid, guide lines, snapping, page border. All off by default and never in a download. Code: `src/components/art/studio/PagePanel.tsx`, `Rulers.tsx`, `guidesDraw.ts`, `src/lib/designStudio/guides.ts` (tested in `tests/studio.tools.test.cjs`).
- **Colour toolbox** (Colours tab): `ColourManager.tsx` over `src/lib/designStudio/colorTools.ts`.
- **Simple / Full**: switch above the tabs, remembered per device (`studio_view`).
- **Describe it**: one sentence becomes a whole design (`src/lib/designStudio/promptDesign.ts`). Works offline with no AI key.
- The chat assistant drives all of it: "show rulers", "add a gold double border", "3 columns", "turn off all guides", "simple view", or a full brief.

## Effects, photo adjustments, history and guide lines (Full view)
- **Shadow and glow:** select an item, Edit tab. Five looks plus sliders for across, down, softness, strength and colour. Sizes follow the item.
- **Photo adjustments:** select a photo. Looks, levels with a histogram and Auto, a tone curve (tap the line to add a point, drag to bend, arrow keys nudge, drag off the box to remove), warmth, tint, posterize, black and white, invert. They change the pixels, so they match in every browser and in the download.
- **Finish:** Colours tab. Vignette and film grain over the whole picture (in the download too; SVG gets the vignette only).
- **History:** Layers tab lists every step in words; tap one to go back, Redo still works.
- **Guide lines:** press a ruler and drag to pull one out (mouse or finger); drag it on the canvas to move it; drop it off the page to remove it; switch on Lock guide lines (Page tab) to stop accidental grabs.
- **Text:** ABC / abc / Abc / Aa. buttons change the actual letters. Aligning to the page edge uses your margin when it is on.
- Ask the assistant: "add a neon glow", "add a vignette", "add film grain", "invert the photo", "auto levels", "make it title case", "lock the guides".

## Fade, blend modes and photo effects (Full view, Edit tab)
- **Fade:** select any item, open Fade. Looks: Fade right, left, down, up, Soft edges, Spotlight. Sliders set Direction, Solid until and Gone by; Flip swaps which side fades. The fade turns and resizes with the item and is in PNG, JPEG, PDF and SVG downloads (SVG uses a mask).
- **Blend:** 16 modes. Normal, Multiply, Screen, Overlay, Soft light, Difference, Lighten, Darken, Colour dodge, Colour burn, Hard light, Exclusion, Hue, Saturation, Colour, Luminosity.
- **Photo adjustments** also has Pixelate, Sharpen, Grain and Two-colour (duotone, with your own shadow and light colours), plus the looks Crisp, Duotone, Pixelated and Grainy.
- **Say it:** "fade it to the right", "soft edges", "spotlight", "remove the fade", "set multiply", "pixelate the photo". "Add film grain" still means the whole-picture Finish.
