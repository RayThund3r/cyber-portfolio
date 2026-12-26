# Website builder (public: /builder)

Visitors build a website without code. Two ways to begin:
- **Start from scratch** (always the first card): a clean page with a menu, one headline and a footer. They add sections one by one.
- **Choose a template**: Business, Portfolio, Restaurant, Landing page (edit or disable them in Admin → TEMPLATES; "Start from scratch" can be renamed, priced or hidden there too).

## First-time help
- /builder shows a short "three steps" guide the first time (dismiss with *Got it*; *How does this work?* reopens it).
- The editor starts a guided tour on the first visit (name, tabs, sections, add a section, live preview, full preview, buy). The **❓ Tour** button replays it.
- A blank site shows a highlighted "Add a section" prompt until it has a few sections.

## How a customer's site is remembered
Each site has a private edit link (`/builder/edit?id=PRJ-…&key=…`). The key is saved on the device (localStorage, then sessionStorage) **before** it is removed from the address bar.
If storage is blocked the key stays in the address so reloading still works. If a site cannot be opened the visitor gets a screen to paste the edit link or pick a saved site.
Two tabs editing the same site are protected: a stale tab is told "changed somewhere else" and chooses *Load the newer version* or *Keep my changes*.
Customers can delete their own site (not once an order exists) from "Your projects".

## Limits and protection
Only WRONG keys count against a visitor (20 per 10 minutes per IP, 10 per hour per project), so reloading never locks anyone out; up to 30 new sites per hour per IP;
request bodies are size-capped; text is HTML-escaped in generated pages; downloaded sites carry a Content-Security-Policy (own script, Bootstrap CDN, Google Fonts, https pictures, Google/OSM maps only).

## Premium tools in the builder
The builder menu has **Version history** (free: last 3 versions, restore keeps what it replaced) and **Premium**. With a pass the download step offers an **SEO pack** and a **Deploy kit** (with an optional custom domain), pictures go up to 200 / 40 MB, and the AI helper allowance is 4 times larger. Details: `documentation/PREMIUM.md`.


## Separate pages, layouts and page colours (Pro designs)
- **Site type and sections > How is the site laid out?** One long page, or separate pages (Home, Services or Shop, Gallery, Book or Quote, Contact). Each page has its own address (`#/gallery`) and a "Next" link at the bottom.
- **Look and feel > Layout style**: classic, split (headline on the page colour, picture to the right), editorial (flat, big headlines, thin lines) or centred. **Light background** and **Dark background** pick hand-checked page colours; the brand colour is automatically nudged where it would be hard to read as text.
- **Try your brand**: in any Pro preview a visitor can enter their business name and choose colour, fonts, corners and layout before buying; the choices carry into the site.
- Forms on builder sites ignore bots (a hidden field and a minimum fill time) and the owner admin signs out after 10 idle minutes.
