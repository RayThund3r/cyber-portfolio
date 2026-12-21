// src/lib/legal.ts: the text of the Privacy notice (/privacy) and Terms (/terms). Pure functions of "what this site actually does" plus the
// owner's details and policy words from Admin, so the pages never carry a placeholder and never name a person or town the owner did not set.
// Plain-language notices describing real behaviour, not legal advice: the owner should have them read by a qualified local professional.
export interface LegalCtx {
  /** Business name from Admin, Settings (may be empty). */
  name: string;
  /** Public contact email from Admin, Settings or the built-in one (may be empty). */
  email: string;
  /** The place the public may see (area or pin text); '' when none. */
  place: string;
  /** Software shop switched on. */
  marketplace: boolean;
}
export interface LegalSection { id: string; title: string; paras: string[] }
export interface Policies { warranty: string; refunds: string; other: string; updated: string }

/** Bump these when the text or what the site does changes. */
export const PRIVACY_UPDATED = '2026-12-20';
export const TERMS_UPDATED = '2026-12-20';

const who = (c: LegalCtx) => c.name || 'the site owner';
const reach = (c: LegalCtx) => (c.email ? `email ${c.email} or use the contact page` : 'use the contact page');

/** The date to show: the later of the built-in text's date and the date the owner last saved their own policy words. */
export function shownDate(builtIn: string, ownerUpdated: string): string {
  return ownerUpdated && ownerUpdated > builtIn ? ownerUpdated : builtIn;
}
/** "20 December 2026" (English, UTC so the page never shows a different day to different visitors). */
export function longDate(iso: string): string {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso); if (!m) return iso;
  const months = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  return `${Number(m[3])} ${months[Number(m[2]) - 1] || m[2]} ${m[1]}`;
}

export function privacySummary(): string[] {
  return [
    'No adverts, no selling or sharing your details for marketing, and no tracking cookies.',
    'Visit counts are anonymous: no IP address is kept, and counting is skipped if your browser sends Do Not Track or Global Privacy Control.',
    'What you type into a form or an order is used to answer you and to do the work you asked for.',
    'The chat assistant works in your browser. Only if the cloud assistant is used do your recent chat messages go to an AI service to be answered.',
  ];
}

export function privacySections(c: LegalCtx): LegalSection[] {
  const s: LegalSection[] = [
    { id: 'who', title: 'Who we are', paras: [`This site is run by ${who(c)}${c.place ? `, based in ${c.place}` : ''}. To see, correct or delete details you sent us, ${reach(c)}.`] },
    { id: 'collect', title: 'What you send us', paras: [
      'Contact form and quote requests: your name, email address and/or phone number, and the message you type. If you choose to attach device information you also send basic details such as platform, screen size and, where your browser reports it, approximate graphics and memory. If you came from the chat assistant, the conversation may be attached to your request.',
      'Requests and bookings: each request gets a reference number so you can follow it on the Track page, which asks for the reference plus the phone number or email you used. If you book a visit we keep the date and time.',
      'Reviews: if you leave a review for a finished request we keep the rating, your text and the contact you used to prove it was yours. The owner reads a review before it can appear on the site.',
    ] },
    { id: 'use', title: 'How we use it', paras: ['Only to reply to you, quote, carry out and deliver the work you ask for, and to keep records of it. We do not sell your data or use it for advertising.'] },
    { id: 'handlers', title: 'Who else handles it', paras: [
      'Your message is delivered to the owner by email through the Resend email service. The site is hosted on Vercel and its stored data (requests, settings, builder projects) is kept with the hosting and storage services the owner uses. A request may stay in our server logs for a short time so that a message is not lost if email delivery fails.',
    ] },
    { id: 'chat', title: 'The chat assistant', paras: [
      'Most of the assistant runs in your browser. Its history and preferences, and any AI model you choose to download, are stored on your device, not on our servers. Typing "clear chat", or clearing your browser data, removes them.',
      'For general knowledge questions your browser may look up public articles on Wikipedia directly; the words of your question are used for that lookup and Wikipedia sees them.',
      'If the owner has switched on the cloud assistant and you have answers left, your recent messages (up to 14 in one go) and a short instruction are sent through our server to an AI service the owner has connected, such as Groq, Google Gemini, OpenRouter, Mistral or Cerebras, which writes the reply. Please do not put passwords, ID numbers or payment details into the chat. If you would rather not use it, turn the cloud option off in the AI settings of the chat; the assistant keeps working without it.',
    ] },
    { id: 'cookies', title: 'Cookies and storage', paras: [
      'We do not use advertising or tracking cookies. The cloud assistant sets one small first-party cookie (named sd_ai, valid for a year, not readable by scripts) with a random device code, so free daily answers and any access pass can be counted for your browser. It holds no name or contact detail. Premium passes use the same code.',
      'The site also stores things on your device so it works the way you left it: your theme choice, games scores and settings, chat history, drafts and files made in the design studio and website builder, and a copy of pages for offline use. Clearing your browser data removes all of this.',
    ] },
    { id: 'location', title: 'Your location and connection status', paras: [
      'The "NODE" line on the home page shows an approximate place worked out inside your browser from its time zone and language; it is not sent to us. If you tap USE_GPS your browser asks permission first, the result is rounded to about 1 km, shown only on your screen and never stored or sent. The status badge makes a small request to our own server every 30 seconds to check it is running; the request carries no data.',
    ] },
    { id: 'orders', title: 'Orders and payments', paras: [
      c.marketplace
        ? 'Software orders: we keep your name, email address and (if you give it) phone number, the product, the price and the payment status, and we email the download link to the address you gave. The waiting list keeps only the email address you enter, to tell you when a product is ready.'
        : 'Orders for the website builder and other paid items: we keep the name, email address and/or phone number you give, what you ordered and its payment status, so you can track it and download what you bought.',
      'You pay by mobile money yourself and send us the transaction ID. The auto-pay shortcut only opens your phone\'s dialler with a code filled in; nothing is paid until you enter your PIN on your own phone. We never see your PIN or your wallet, and we will never ask for them.',
    ] },
    { id: 'builder', title: 'Website builder, design studio and Premium', paras: [
      'When you customise a template, your site content (text, settings and the pictures you upload) is saved on our server under a private project code, and only someone with your private edit link can open or edit it. If you place an order we also keep your name and contact so you can track it and download your website. Design studio files are kept in your own browser unless you use a feature that says it saves or publishes them.',
      'A Premium pass records the random device code, the websites it is tied to and when it started and ends. You can ask us to delete a project or a pass at any time.',
    ] },
    { id: 'stats', title: 'Anonymous statistics and errors', paras: [
      'We count page views, a few actions (for example WhatsApp clicks) and page speed without cookies, without storing your IP address and without identifying you. Chat questions the assistant could not answer may be counted so we can improve it, after email addresses and long numbers are removed. Technical errors are logged to fix bugs. If your browser sends Do Not Track or Global Privacy Control, usage counting and chat-question counting are skipped.',
    ] },
    { id: 'rights', title: 'Your choices', paras: [
      `You can ask us to show, correct or delete the details you sent us: ${reach(c)}. We will answer as soon as we can. Uganda's Data Protection and Privacy Act, 2019 gives you rights over your personal data; if you are unhappy with how it is handled you may also contact the Personal Data Protection Office.`,
    ] },
    { id: 'changes', title: 'Changes', paras: ['When what the site does with data changes, this notice is updated and the date at the top changes with it.'] },
  ];
  return s;
}

const fallbackWarranty = 'Any warranty on parts or work is stated in the written quote for that job.';
const fallbackRefunds = 'Cancellation and refund terms for a job are agreed in the quote before work starts.';

export function termsSections(c: LegalCtx, p: Policies): LegalSection[] {
  const lines = (v: string) => v.split('\n').map((x) => x.trim()).filter(Boolean);
  const s: LegalSection[] = [
    { id: 'about', title: 'About these terms', paras: [`These terms cover this website and the services and products ordered through it. They are between you and ${who(c)}${c.place ? `, based in ${c.place}` : ''}. By using the site or placing an order you agree to them. Questions: ${reach(c)}.`] },
    { id: 'quotes', title: 'Quotes and payment', paras: [
      'The scope, price and time for each job are set out in your quote. The price in the quote is the price that applies; if the work turns out to need something different you will be told and asked before anything extra is done.',
      'A deposit or full payment is made by mobile money to the numbers shown on the site, followed by the transaction ID. Payment is checked and confirmed by the owner by hand, so there can be a short wait. Never share your mobile-money PIN with anyone, including us. We will never ask for it.',
    ] },
    { id: 'repairs', title: 'Repairs and your data', paras: [
      'Please back up your data before handing over a phone or computer. Repair work, and faults that already exist, can lead to data loss, and we cannot promise that data will be recovered.',
      'Take care to tell us about water damage, earlier repairs or anything else that might affect the work; it changes the quote.',
    ] },
    { id: 'warranty', title: 'Warranty', paras: lines(p.warranty).length ? lines(p.warranty) : [fallbackWarranty] },
    { id: 'refunds', title: 'Cancellations and refunds', paras: lines(p.refunds).length ? lines(p.refunds) : [fallbackRefunds] },
    { id: 'builder', title: 'Website builder, design studio and Premium', paras: [
      'You keep ownership of the text, pictures and designs you put into a website or design. You are responsible for what you publish and you must have the right to use it. Content that is unlawful, harmful or infringes someone else\'s rights may be removed.',
      'Your private edit link and your owner passcode are the only keys to your website. Keep them safe: we cannot recover a lost passcode.',
      'A Premium pass unlocks extra tools for the period, number of devices and number of websites shown when you ask for it. It starts when it is approved or redeemed. When it ends, those tools return to the free level. Premium is paid for by mobile money and approved by hand.',
    ] },
  ];
  if (c.marketplace) s.push({ id: 'software', title: 'Software and digital products', paras: [
    'A download link is emailed to the address you gave once payment is confirmed. Each product page says what you get. Digital products are not physical goods and, once delivered, are covered by the refund terms above and on the product page.',
  ] });
  s.push(
    { id: 'use', title: 'Using the site', paras: ['Please do not try to break into the site, overload it, scrape it at speed, send spam or unlawful content through its forms, or use the assistant to do any of these things. We may block activity that does.'] },
    { id: 'liability', title: 'Limits', paras: ['We take care to keep the site accurate and running, but it is provided as it is, may be unavailable from time to time, and prices or times shown in the chat are guides until confirmed in a quote. Nothing in these terms limits any right you have under the law of Uganda.'] },
  );
  if (lines(p.other).length) s.push({ id: 'more', title: 'Other terms', paras: lines(p.other) });
  s.push({ id: 'changes', title: 'Changes', paras: ['These terms may be updated. The date at the top shows when. The terms in force when you place an order are the ones that apply to it.'] });
  return s;
}
