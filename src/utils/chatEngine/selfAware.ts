// src/utils/chatEngine/selfAware.ts
//
// Questions the visitor asks about THIS website and the business behind it ("how many pages does this site have", "who built this",
// "is this a real company", "what is this page", "then this one?"). They are answered here, from exact facts, before general advice
// ("a portfolio usually has 3-5 pages") or an AI model gets a chance to guess. The assistant being wrong about its own site is the
// worst kind of wrong, so this layer is deterministic and has no model in it.

import { SITE } from './siteConfig';
import { SITE_PAGES } from './siteMap';
import { CHANGELOG } from './siteKnowledge';
import type { SessionMemory } from './types';

export interface SelfReply { id: string; human: string; expert: string; suggestions: string[] }
export interface SelfContext { pathname?: string; memory?: SessionMemory }

const lc = (s: string) => s.toLowerCase().replace(/[’`]/g, "'").replace(/\s+/g, ' ').trim();
/** "this site", "your website", "the platform", "here": the visitor means the website they are standing in. */
const THIS_SITE = /\b(?:this|your|the|ur)\s+(?:web\s?site|site|web\s?page|platform|portfolio|company|business|shop|studio|store|place|app|system|set\s?up)\b|\bon (?:this|your) (?:site|website)\b|\bhere\b|\byou guys\b|\bwho are you people\b/;
/** Words that show the question is about a site the visitor wants for themselves. */
const THEIR_OWN = /\b(?:my|our|i|we|should|would|need|want|business|salon|restaurant|school|church|shop owner|startup|blog|ecommerce|e-commerce|personal)\b/;

const rows = () => SITE_PAGES.map((p) => `- **${p.label}** (${p.path}): ${p.what}`).join('\n');
const pageFor = (path: string) => {
  const p = (path || '/').split('?')[0].replace(/\/+$/, '') || '/';
  return SITE_PAGES.find((x) => x.path === p) || SITE_PAGES.filter((x) => x.path !== '/').find((x) => p.startsWith(x.path + '/')) || null;
};
const reply = (id: string, human: string, expert: string, suggestions: string[] = ['What can I do on this site?', 'Show me your projects', 'Book a repair']): SelfReply => ({ id, human, expert, suggestions });

export function trySelfQuestion(rawIn: string, ctx: SelfContext = {}): SelfReply | null {
  const q = lc(rawIn).replace(/[?!.]+$/, '');
  if (!q || q.length > 200) return null;
  const about = THIS_SITE.test(q);

  // --- follow-ups: "then this one?", "and this page?", "what about this one" -------------------------------------------------
  if (/^(?:and |then |so |ok(?:ay)? |well |what about |how about )*(?:this|that|the current|the one i am on|here)(?: one| page| screen)?$/.test(q)) {
    const last = (ctx.memory?.conversationHistory || []).filter((h) => h.role === 'user').slice(-1)[0]?.text || '';
    if (/\bpages?\b|\bsite ?map\b|\bsections?\b/i.test(last) && ctx.pathname) return thisPage(ctx.pathname);
    if (ctx.pathname && /\b(this|page|site|here)\b/i.test(last)) return thisPage(ctx.pathname);
    if (/\b(?:site|website|pages?|here)\b/i.test(last)) return reply('self-clarify', 'Do you mean the **page you are on right now**? Ask me **what is this page** for that, or **how many pages this site has** for the full list.', 'CLARIFY // this = current page?', ['What is this page?', 'How many pages does this site have?']);
    return null;
  }

  // --- the page they are on ---------------------------------------------------------------------------------------------------
  if (/\b(?:this page|current page|which page (?:am i|is this)|what page (?:am i|is this)|what is this page|what's this page|where am i|what am i looking at|what is on this page|what's on this page|what can i do (?:on|in) this page)\b/.test(q)) {
    return thisPage(ctx.pathname || '/');
  }

  // --- how many pages / what pages (this site, never general advice) ---------------------------------------------------------------
  if (/\b(?:how many|number of|count of|total)\s+(?:web\s?)?(?:pages|sections|tabs|screens)\b|\b(?:what|which)\s+pages\b|\blist (?:of )?(?:all )?(?:the )?pages\b|\bsite ?map\b|\ball (?:the )?pages\b|\bpages (?:do you|does (?:this|your|the)) (?:have|site|website)\b/.test(q)) {
    const own = THEIR_OWN.test(q) && !about;
    if (!own) {
      const n = SITE_PAGES.length;
      return reply('self-pages', `This website has **${n} main pages**:\n${rows()}\n\nEvery portfolio project, guide and live demo also has its own page, and there is a private admin area for the owner. If you meant a site **you** want built, tell me what it is for and I will suggest the pages.`,
        `SITE_MAP // ${n} public pages: ${SITE_PAGES.map((p) => p.path).join(' ')}. Plus per-project, per-guide, per-demo pages; private /admin.`, ['Open the art gallery', 'Show me your projects', 'How many pages should my website have?']);
    }
  }

  // --- who built / owns / runs this site -----------------------------------------------------------------------------------------
  if (/\bwho\b.*\b(?:built|made|created|designed|develop(?:ed|s)?|coded|programmed|owns?|runs?|manages?|behind|in charge|is the owner|are the owners?|founded|started)\b/.test(q) && (about || /\b(?:site|website|page|platform|business|company|shop|studio)\b/.test(q)) ||
      /^who (?:are you people|is behind this|owns this|runs this|made this|built this|is the owner|owns the site)$/.test(q)) {
    return reply('self-owner', `This site, and the business behind it, is built and run by **${SITE.ownerName}**, a one-person studio in **${SITE.location}**: phone and PC repair, graphic design and websites. I am the site's assistant. To reach him directly, use the **Contact** page or WhatsApp.`,
      `OWNER // ${SITE.ownerName}, one-person studio, ${SITE.location}. Assistant = site assistant.`, ['Open contact section', 'What services do you offer?', 'Show me your projects']);
  }

  // --- what is it made with / hosted ---------------------------------------------------------------------------------------------
  if (about && /\b(?:made|built|coded|written|developed|programmed|powered|run|running|hosted|designed)\s+(?:with|in|using|on|by)\b|\bwhat (?:tech|technology|technologies|stack|framework|programming language|cms|platform)\b|\btech stack\b|\bwhere is (?:it|this site|this website|the site) hosted\b|\bis (?:this|the) (?:site |website )?(?:a )?(?:wordpress|wix|shopify|squarespace|template)\b/.test(q) ||
      /^(?:what is|what's) (?:this|the) (?:site|website) (?:made|built|coded) (?:with|using|in)$/.test(q) || /^what (?:tech|stack|framework) (?:is|do) (?:this|you|it)/.test(q)) {
    return reply('self-tech', 'This website is hand-coded with **Next.js (React)**, **TypeScript** and **Tailwind CSS**, and hosted on **Vercel**. It is not WordPress or a drag-and-drop template. The Builder can make you a site in the same style.',
      'STACK // Next.js (React), TypeScript, Tailwind CSS; hosted on Vercel. Not WordPress.', ['Open the web builder', 'How much does a website cost?', 'Show me your projects']);
  }

  // --- team size / is this real / legit -------------------------------------------------------------------------------------------
  if (/\bhow many (?:people|staff|employees|workers|technicians|engineers|developers|designers|members)\b|\bwho (?:works|is working|are the staff|are the team)\b|\bis (?:this|it) (?:a )?(?:one man|one person|solo|team)\b|\bteam size\b|\bhow big is (?:the|your) (?:team|company|business|shop)\b/.test(q) && (about || /\b(?:work|team|staff|company|business|shop)\b/.test(q))) {
    return reply('self-team', `It is a **one-person studio**: ${SITE.ownerName} does the repairs, design and web work himself, so you deal with the person doing the job.`, `TEAM // one-person studio (${SITE.ownerName}).`, ['Open contact section', 'What services do you offer?']);
  }
  if (/\b(?:is|are) (?:(?:this|the)(?: site| website| company| business| shop| place| studio)?|you)\s+(?:a |an )?(?:real|legit|legitimate|genuine|trusted|trustworthy|registered|authentic|reliable|safe to (?:use|pay)|a scam|fake|a fraud)\b|\bcan i trust (?:this|you|the site|the website)\b|\bis this (?:a )?(?:scam|fake|fraud)\b|\bare you (?:a )?(?:real|legit|registered)\b/.test(q)) {
    return reply('self-legit', `Fair question. This is a real, one-person business run by **${SITE.ownerName}** in **${SITE.location}**, and you can check for yourself: look at the **Recent work** and **Portfolio**, visit or call, and nothing is charged up front on this site. Payments for a job are made by **mobile money** to the numbers shown on **your own request page**, and the owner confirms them by hand. I do not have a company registration number to quote, so ask the owner directly if you need one.`,
      'TRUST // Real one-person business. Pay by mobile money shown on your own tracking page; owner confirms manually. No registration number published.', ['Open contact section', 'Show me your projects', 'How do I pay?']);
  }

  // --- how many services / what do you do (an exact list, no guessed count) ------------------------------------------------------------
  if (/\bhow many (?:services|things)\b.*\b(?:you|do|offer|provide|have)\b|\bhow many services\b/.test(q)) {
    return reply('self-services', 'I list **8 main services**:\n- **Phone repair** and **PC / laptop repair**\n- **Upgrades** (RAM, SSD, batteries, screens)\n- **Data recovery**\n- **Graphic design** (logos, flyers, posters, brand identity)\n- **Embroidery and fabric-print files**\n- **File conversion**\n- **Websites** and the **Web Builder**\n- **Remote support** (when switched on)\n\nThe **Services** page has the packages and prices.',
      'SERVICES // repair (phone, PC), upgrades, data recovery, graphic design, embroidery files, file conversion, websites + builder, remote support.', ['Open services', 'Get a quote']);
  }

  // --- when was it last updated -----------------------------------------------------------------------------------------------------
  if (about && /\b(?:last|latest|recent)\s+(?:update|updated|change|version)\b|\bwhen (?:was|is) (?:this|the) (?:site|website) (?:last )?(?:updated|changed|made|built|launched)\b|\bhow old is (?:this|the) (?:site|website)\b|\bis (?:this|the) (?:site|website) (?:up to date|updated|maintained|active)\b/.test(q)) {
    const c = CHANGELOG[0];
    return reply('self-updated', c ? `The site is actively maintained. The latest change was **${c.date}**: **${c.title}**. ${c.detail}` : 'The site is actively maintained.', c ? `UPDATED // ${c.date} ${c.title}` : 'UPDATED // maintained', ['What is new on the site?', 'What can I do on this site?']);
  }

  // --- cost / language / who is it for --------------------------------------------------------------------------------------------------------
  if ((about || /\bdo i (?:need|have) (?:an )?(?:account|to sign up|to register|to log in|to login)\b/.test(q)) && /\b(?:is (?:it|(?:this|the)(?: site| website)?) free|do i (?:have to )?pay to (?:use|browse|visit)|does (?:it|this|the site) cost|do i (?:need|have) (?:an )?(?:account|to sign up|to register|to log in|to login))\b/.test(q)) {
    return reply('self-free', 'Browsing the site, the gallery, the games and chatting with me are **free**, and you **do not need an account**. You only pay for a service (a repair, a design, a website), and you agree the price first.', 'ACCESS // Browsing free, no account. Pay only for services, price agreed first.', ['Open services', 'Get a quote']);
  }
  if ((about || /\bdo you use\b/.test(q)) && /\b(?:what language|which language|what currency|which currency|currency do you use|language is (?:this|the site)|available in (?:english|luganda|swahili|french))\b/.test(q)) {
    return reply('self-lang', 'The site and I use **English**, and prices are in **Ugandan shillings (UGX)**. Ask me anything and I will answer in plain English, and you can send requests in your own words.', 'LOCALE // English, UGX.', ['Open services', 'Get a quote']);
  }
  return null;
}

function thisPage(pathname: string): SelfReply {
  const p = pageFor(pathname);
  if (!p) return reply('self-here', `I cannot tell exactly which page you are on, but I can list them all: ask me **how many pages this site has**.`, 'HERE // unknown page', ['How many pages does this site have?']);
  return reply('self-here', `You are on the **${p.label}** page (${p.path}): ${p.what}.\n\nAsk me **how many pages this site has** to see all ${SITE_PAGES.length}.`, `HERE // ${p.path} (${p.label}): ${p.what}`, ['How many pages does this site have?', 'What can I do on this site?']);
}
