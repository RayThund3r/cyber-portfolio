// src/utils/chatEngine/gapKnowledge.ts
//
// Answers for questions visitors really ask that the main knowledge base used to miss, found by running a broad set of everyday
// questions through the assistant (tests/chat.queries.json). Only things that are generally true or already stated elsewhere on
// the site: nothing here invents a price, a stock list, a policy or a promise. Where the owner decides, the answer says so.

import type { KnowledgeEntry } from './types';

const ASK = ['Send my question to the owner', 'Open contact section'];

export const GAP_KNOWLEDGE: KnowledgeEntry[] = [
  {
    id: 'gap-phone-locks', domain: 'HARDWARE_REPAIR', title: 'Locked phone: FRP, iCloud and Google account lock',
    keywords: ['frp', 'frp lock', 'google lock', 'google account lock', 'verify your account', 'factory reset protection', 'icloud', 'icloud locked', 'icloud lock', 'activation lock', 'apple id locked', 'apple id', 'screen lock', 'pattern lock', 'pin lock', 'phone locked', 'locked out of my phone', 'locked phone'],
    content: 'FRP (Google) and iCloud/Activation Lock are anti-theft locks tied to the account that was on the phone. The legitimate fix is recovering that account, or proving ownership. Bypassing a lock on a phone that is not yours is not offered.',
    reply: "That is an **anti-theft lock** (Google FRP or Apple iCloud/Activation Lock), tied to the account that was last signed in.\n\n1. **Recover the account**: use the account's own recovery page (Google: *accounts.google.com/signin/recovery*, Apple: *iforgot.apple.com*) with the old email or phone number.\n2. If you **bought it second-hand**, ask the seller to remove the account from the phone.\n3. Still stuck on **your own** phone? Bring it with the **receipt or box** (proof it is yours) and the owner can look at what is possible.\n\nI will not help bypass a lock on a phone that is not yours.",
    expert: 'LOCKS // FRP/iCloud = account-bound. Route: account recovery, seller removal, or ownership proof in person. No bypass on unowned devices.',
    suggestions: ['Send my question to the owner', 'I forgot my phone password', 'Open contact section'],
  },
  {
    id: 'gap-popups-hacked-phone', domain: 'HARDWARE_REPAIR', title: 'Pop-ups, ads and a possibly hacked phone',
    keywords: ['pop ups on my phone', 'popups', 'pop up ads', 'ads everywhere', 'ads on my phone', 'phone hacked', 'my phone is hacked', 'phone has a virus', 'someone is using my phone', 'redirects', 'strange apps', 'unknown apps', 'spyware', 'phone malware'],
    content: 'Pop-ups and strange apps on a phone usually come from a bad app, a notification permission granted to a website, or a dodgy download. Remove the app, clear site notifications, update, and change passwords.',
    reply: "Ads, pop-ups and unknown apps on a phone are usually from **one bad app or a website allowed to send notifications**, not a movie-style hack.\n\n1. Open **Settings > Apps** and **uninstall anything you do not recognise** or installed just before it started.\n2. In **Chrome > Settings > Site settings > Notifications**, remove sites you do not know.\n3. **Update** the phone and run **Play Protect** (Android) or update iOS.\n4. Change the passwords for **Google/Apple, WhatsApp and mobile money** from a clean device, and turn on two-step verification.\n5. If it keeps coming back, a **factory reset** (after backing up photos and contacts) clears it.\n\nWant me to look at it? Bring it in or describe what it does.",
    expert: 'PHONE_MALWARE // Remove unknown apps, revoke notification perms, update, Play Protect, rotate creds + 2FA, last resort factory reset after backup.',
    suggestions: ['Back up before a reset', 'Send my question to the owner', 'Open contact section'],
  },
  {
    id: 'gap-touch-issues', domain: 'HARDWARE_REPAIR', title: 'Touch not responding or ghost touches',
    keywords: ['touch not working', 'touch not responding', 'touchscreen not working', 'touch screen not working', 'screen not responding', 'screen wont respond', 'ghost touch', 'ghost touches', 'screen moves on its own', 'touch is slow', 'touch delay', 'unresponsive screen'],
    content: 'A screen that does not respond or touches itself is a software freeze, a dirty or protector-covered screen, a failing digitizer, or damage from a drop or water.',
    reply: "When touch stops working, go from cheapest to most serious:\n1. **Wipe the screen** and remove the screen protector and any case pressing the edges.\n2. **Hold the power button for ~15 seconds** to force a restart.\n3. Try **Safe mode** (Android: hold power, then long-press Power off). If touch works there, an **app** is the cause: remove recent ones.\n4. Touch fails **after a drop or water**, or has lines/ghost touches: it is usually the **screen/digitizer**, which means a replacement.\n\nTell me the **model** and **what happened just before** and I can narrow it down.",
    expert: 'TOUCH // clean + remove protector, force restart, safe mode test, then digitizer/display replacement if physical event.',
    suggestions: ['Screen is cracked', 'Get a quote', 'Open contact section'],
  },
  {
    id: 'gap-sim-network', domain: 'HARDWARE_REPAIR', title: 'SIM not detected, no network or no signal',
    keywords: ['sim not detected', 'no sim', 'sim card not working', 'invalid sim', 'no service', 'no network', 'no signal', 'network problem on my phone', 'cant make calls', 'cannot make calls', 'calls not going through', 'mobile data not working', 'data not working', 'emergency calls only'],
    content: 'SIM and network faults: reseat the SIM, test another SIM and another phone, check airplane mode and network settings, update the phone. A repeated no-SIM fault after a drop can be the SIM tray or the board.',
    reply: "Work through these in order:\n1. **Restart**, and make sure **Airplane mode** is off.\n2. **Take the SIM out, wipe it, put it back**; check the tray is seated and the SIM is not bent.\n3. Put your **SIM in another phone**, and another SIM in yours. That tells you whether the **SIM/network** or the **phone** is at fault.\n4. For data: check **APN settings** and that you still have a **bundle/airtime**.\n5. **Reset network settings** (Settings > System > Reset) if it only happens on one network.\n\nIf another SIM is not detected either, the **SIM reader or the board** needs a look. Tell me the model.",
    expert: 'SIM_NET // reseat SIM, cross-test SIM and handset, APN/bundle check, network reset; persistent no-SIM = tray/reader/board.',
    suggestions: ['Get a quote', 'Send my question to the owner', 'Open contact section'],
  },
  {
    id: 'gap-update-failed', domain: 'HARDWARE_REPAIR', title: 'Software update failed or stuck',
    keywords: ['software update failed', 'update failed', 'update stuck', 'stuck on update', 'cant update', 'update wont install', 'windows update stuck', 'windows update failed', 'system update error', 'phone stuck on updating', 'update error'],
    content: 'Failed updates are usually low storage, a poor connection, a corrupted download or low battery. Free space, charge, retry on stable Wi-Fi; on Windows run the update troubleshooter and clear the update cache.',
    reply: "Updates usually fail for four boring reasons. Check them in this order:\n1. **Free storage**: you often need several GB spare.\n2. **Battery above 50%** and plugged in.\n3. A **stable Wi-Fi** connection (not mobile data), then retry.\n4. **Restart** and try again. On **Windows**, run *Settings > Update > Troubleshoot*; on a phone, clear the **Play Store / system update** cache.\n\nStill failing or stuck on the logo afterwards? Do **not** keep forcing it. Tell me the **model** and what the screen shows.",
    expert: 'UPDATE_FAIL // storage, battery, stable Wi-Fi, restart, WU troubleshooter / clear update cache. Stuck on logo -> stop, diagnose.',
    suggestions: ['My phone is stuck on the logo', 'Send my question to the owner', 'Open contact section'],
  },
  {
    id: 'gap-whatsapp-banned', domain: 'HARDWARE_REPAIR', title: 'WhatsApp banned or account problem',
    keywords: ['whatsapp banned', 'whatsapp got banned', 'banned from whatsapp', 'my whatsapp is banned', 'whatsapp account banned', 'number banned', 'whatsapp suspended', 'whatsapp blocked my number', 'this account is not allowed'],
    content: 'Only WhatsApp can lift a ban. Use the in-app Request a review button, or email support. Nobody else can unban a number.',
    reply: "Only **WhatsApp itself** can lift a ban, and no repair shop can unban a number, so be careful with anyone who says they can.\n\n1. On the banned screen tap **Request a review** and explain you use it normally.\n2. If there is no button, email **support@whatsapp.com** from the phone's *Settings > Help > Contact us* with your number in full international format (+256...).\n3. Wait for the reply and **do not keep re-registering**, which can make it worse.\n4. To avoid it again: stop using **modified apps** (GBWhatsApp etc.), bulk messaging and unknown links.\n\nIf it is about **recovering chats** instead, ask me about WhatsApp backup.",
    expert: 'WA_BAN // Only WhatsApp can lift; in-app review request or support email; avoid mods and spam; do not repeat registration.',
    suggestions: ['How do I recover my WhatsApp chats', 'Send my question to the owner', 'Open contact section'],
  },
  {
    id: 'gap-sell-buy', domain: 'PRICING_RATES', title: 'Selling phones, chargers and accessories',
    keywords: ['do you sell phones', 'do you sell', 'do you sell laptops', 'do you sell chargers', 'do you sell accessories', 'phones for sale', 'laptops for sale', 'buy a phone from you', 'buy a laptop from you', 'do you have in stock', 'in stock', 'stock', 'selling', 'for sale', 'do you buy old phones', 'sell my old phone', 'sell my phone', 'trade in', 'second hand', 'used phones', 'buy a charger', 'screen protector', 'phone case'],
    content: 'This site does not list products for sale and does not publish a stock list or a buy-back/trade-in offer. Sales, stock and trade-ins are decided by the owner, so the assistant must not claim any.',
    reply: "I don't have a stock list, so I can't promise **phones, laptops, chargers or accessories** are on sale, and I don't have a trade-in or **buy-back** price either. What I do list is **repairs, upgrades, design and websites**.\n\nThe owner can tell you straight away what is available and for how much. Want me to send your question (what you are looking for, and your budget)?",
    expert: 'SALES // No stock/trade-in published. Use SEND_TO_OWNER with item + budget.',
    suggestions: ['Send my question to the owner', 'Open contact section', 'What do you repair?'],
  },
  {
    id: 'gap-not-listed', domain: 'PRICING_RATES', title: 'Services that are not on the list (TV, CV, printing and more)',
    keywords: ['tv repair', 'television repair', 'fix my tv', 'fridge repair', 'generator repair', 'cctv', 'cv', 'write my cv', 'make a cv', 'i need a cv', 'resume', 'cover letter', 'typing', 'printing', 'photocopy', 'lamination', 'photography', 'video editing', 'sound system', 'speaker repair', 'solar installation'],
    content: 'Listed services: phone and PC repair and upgrades, data recovery, graphic design, embroidery files, file conversion, websites and the web builder, remote support. Anything else (TVs, appliances, CCTV, printing, CVs, photography) is not listed. Say so and offer to ask the owner.',
    reply: "That one is **not on my list of services**. I list **phone and PC repair and upgrades, data recovery, graphic design (logos, flyers, posters), embroidery files, file conversion and websites**, so I won't promise it.\n\nIt may still be something the owner can do or point you to, so the quickest route is to ask. Want me to send your question?",
    expert: 'SCOPE // Not a listed service. Offer SEND_TO_OWNER. Listed: repair, upgrades, recovery, design, embroidery, conversion, web.',
    suggestions: ['Send my question to the owner', 'What services do you offer?', 'Open contact section'],
  },
  {
    id: 'gap-site-delivery', domain: 'WEB_DEV', title: 'Getting or editing a website you built or paid for',
    keywords: ['i paid for my website', 'paid for my website how do i get it', 'where is my website', 'get my website after paying', 'my website is ready', 'how do i get my website', 'download my website', 'download my site', 'how do i download my website', 'where do i download', 'edit my site myself', 'can i edit my site myself', 'can i edit my website', 'change my website later', 'edit after paying', 'lost my project link', 'lost my project key', 'forgot my project key', 'website key'],
    content: 'Builder projects have a project link and key. After the owner confirms the mobile-money payment the website can be downloaded as a zip with a README on putting it online. The same link and key reopen the editor to change it later. Keep the link and key safe; the owner cannot guess a lost key.',
    reply: "For a site from the **Builder**:\n1. Open your **project link** (or go to the Builder and enter your project code and key).\n2. Once your **mobile-money payment is confirmed**, a **Download** button appears and gives you a **.zip with a README** on putting it online.\n3. The **same link and key** reopen the editor, so you can **change text, colours and pictures** yourself any time.\n\nIf you have **paid and see no download**, check your reference on the **Track** page: the owner confirms payments by hand, so it can take a little while. **Lost your key?** Send me your project code and I will pass it on to the owner.",
    expert: 'BUILDER_DELIVERY // project link+key -> payment confirmed -> zip download (+README); same link edits later; lost key -> owner.',
    suggestions: ['Track my request', 'Open the web builder', 'Send my question to the owner'],
  },
];
