// src/utils/chatEngine/siteMap.ts
//
// The authoritative list of this website's public pages. The assistant answers "how many pages", "what is on this site" and
// "where do I find X" from THIS list, never from general knowledge about websites (which is how it once claimed the site had 2 pages).
// A test (tests/chat.self.test.cjs) compares it with the real folders under src/app, so adding a page without listing it here fails the build checks.

import type { KnowledgeEntry } from './types';

export interface SitePage { path: string; label: string; what: string }

export const SITE_PAGES: SitePage[] = [
  { path: '/', label: 'Home', what: 'the front page: who I am and a quick look at repairs, design and websites' },
  { path: '/portfolio', label: 'Portfolio', what: 'the project archive, with filters and search; each project has its own detail page' },
  { path: '/services', label: 'Services', what: 'what I offer, fixed-price packages, prices and before-and-after Recent work' },
  { path: '/art', label: 'Art', what: 'the design gallery: zoom, search, save favourites, ask for something similar' },
  { path: '/art/studio', label: 'Design studio', what: 'a free design studio that works like a mix of Illustrator and Photoshop for beginners and pros: sizes and looks, 50 fonts, shapes, stars, icons, gradients, borders, shadows, blend modes, photo filters and cropping, a freehand brush, a pen tool, curved text, photo shape crops, multi-select with align and spacing, SVG and PDF export, layers, alignment and guides, zoom, plain-language coaching, saved designs, and export to PNG or JPG with a transparent option' },
  { path: '/contact', label: 'Contact', what: 'book a repair or send a design or website request, with optional photos' },
  { path: '/track', label: 'Track', what: 'follow a request with its reference, print the estimate and pay by mobile money' },
  { path: '/builder', label: 'Builder', what: 'pick a template, edit it, preview it, order it and download the finished website' },
  { path: '/remote', label: 'Remote support', what: 'software problems fixed over the internet (when switched on)' },
  { path: '/games', label: 'Games', what: 'brain games to play, some against an AI opponent' },
  { path: '/software', label: 'Software', what: 'downloadable software made by the owner: browse, join a waiting list, buy by mobile money and download (when switched on)' },
  { path: '/files', label: 'My files', what: 'everything the visitor made, saved on their own device: designs and websites, with rename, copy and delete' },
  { path: '/guides', label: 'Guides', what: 'how-to articles and tips' },
  { path: '/privacy', label: 'Privacy', what: 'what data is kept and why' },
  { path: '/search', label: 'Search', what: 'search pages, guides, prices and questions in one box' },
  { path: '/terms', label: 'Terms', what: 'how quotes, payment, repairs, warranty, refunds, websites and software work' },
];

/** Pages that exist in the code but are not public pages of their own (private, or a template for many pages). */
export const NOT_LISTED = ['admin', 'demo', 'api', 'vendor'];

const list = () => SITE_PAGES.map((p) => `- **${p.label}** (${p.path}): ${p.what}`).join('\n');

/** Plain-text facts for the AI model's prompt, so it never guesses the number of pages. */
export function siteMapFacts(): string {
  return `PAGES OF THIS WEBSITE (complete and exact: ${SITE_PAGES.length} public pages; never state another number): ${SITE_PAGES.map((p) => `${p.label} ${p.path}`).join(', ')}. Also: each portfolio project, guide and live demo has its own page, and there is a private owner admin area that visitors cannot open. The site is installable as an app on a phone.`;
}

export const SITE_MAP_ENTRIES: KnowledgeEntry[] = [
  {
    id: 'site-map', domain: 'PORTFOLIO', title: 'How many pages this website has',
    keywords: [
      'how many pages', 'how many pages does this site have', 'how many pages does this website have', 'how many pages does your site have', 'how many pages does your website have', 'how many pages on this site',
      'how many pages are there', 'how many pages do you have', 'number of pages', 'list the pages', 'list of pages', 'all pages', 'all the pages', 'every page', 'site pages', 'pages on this site', 'pages on this website', 'pages of this site',
      'what pages are there', 'what pages do you have', 'what pages does this site have', 'show me all pages', 'site map', 'sitemap', 'how big is this site', 'how big is this website', 'how many sections', 'how many sections does this site have',
    ],
    content: `This website has ${SITE_PAGES.length} public pages: ` + SITE_PAGES.map((p) => `${p.label} (${p.path}): ${p.what}`).join('; ') + '. Each portfolio project, guide and live demo has its own page too. A private admin area is for the owner only.',
    reply: `This website has **${SITE_PAGES.length} main pages**:\n${list()}\n\nEvery portfolio project, guide and live demo also has its own page. There is also a private admin area for the owner, which visitors can't open. Tell me which one you want and I'll take you there.`,
    expert: `SITE_MAP // ${SITE_PAGES.length} public pages: ${SITE_PAGES.map((p) => p.path).join(' ')}. Plus per-project, per-guide and per-demo pages; private /admin.`,
    suggestions: ['Show me your projects', 'Open the art gallery', 'What is new on the site?', 'Book a repair'],
  },
  {
    id: 'site-installable', domain: 'PORTFOLIO', title: 'Install the site as an app',
    keywords: ['install this site', 'install the site', 'install the website', 'install as an app', 'add to home screen', 'is there an app', 'do you have an app', 'download the app', 'is this a pwa', 'pwa', 'can i install this', 'can i use this offline', 'work offline', 'does the site work offline', 'offline page', 'no internet', 'install app button', 'install_app'],
    content: 'The website can be installed on a phone or computer like an app: use the INSTALL_APP button at the bottom of the page (Android Chrome and desktop Chrome/Edge), or on iPhone Safari tap Share then Add to Home Screen. It has its own icon and long-press shortcuts (Track, Contact, Games). It is not in an app store. With no connection the site cannot load new pages, but it shows an offline page with the phone and WhatsApp numbers so a customer can still reach the owner.',
    reply: "You can **install this site like an app**. Tap **INSTALL_APP** at the bottom of the page (Android Chrome, or Chrome/Edge on a computer). On an iPhone, tap **Share** in Safari, then **Add to Home Screen**. It opens full-screen with its own icon, and a long press on the icon gives shortcuts to Track, Contact and Games. It isn't in an app store, and it needs an internet connection for most things. With no signal you get an **offline page** with the phone and WhatsApp numbers, so you can still reach us.",
    expert: 'PWA // installable (standalone). Add to Home screen / Install app. Not in app stores.',
    suggestions: ['What can I do on this site?', 'What is new on the site?'],
  },
];
