// src/lib/builtinGuides.ts — guides that ship with the site so /guides is never empty. Owner guides (Admin → Content → Guides) are shown too;
// an owner guide with the same id replaces the built-in one. Body uses the mini-markdown in lib/miniMarkdown.tsx.
import type { Guide } from './siteContent';

export type GuideCategory = 'Phones' | 'Computers' | 'Websites' | 'Design' | 'Safety';
export interface ShownGuide extends Guide { category: string; minutes: number }

const D = '2026-11-20';
type B = Omit<Guide, 'date' | 'published'> & { category: GuideCategory };

const RAW: B[] = [
  { id: 'phone-wet-what-to-do', category: 'Phones', title: 'Your phone fell in water: what to do in the first hour',
    summary: 'The first minutes decide whether a wet phone lives. Do these things, and avoid the rice myth.',
    body: `Water itself is rarely what kills a phone. Power running through wet circuits is. Speed matters more than anything clever.

## Do this straight away

1. Take the phone out and switch it off. Hold the power button until it shuts down. Do not check if it still works.
2. Remove the case, SIM tray and memory card. Take out the battery if the back opens.
3. Wipe the outside with a clean dry cloth. Hold the phone with the charging port facing down so loose water can run out.
4. Leave it somewhere airy and dry for at least 24 hours. A shaded shelf with moving air is fine.

## Do not do this

- Do not plug in a charger. A wet charging port can short and burn the board.
- Do not use a hairdryer or leave it in the sun. Heat pushes water deeper and warps parts.
- Do not shake it or blow into the port. That spreads water inside.
- Do not rely on rice. It barely absorbs anything and the dust can end up in the port.

## Salt or dirty water

Sea water, soapy water, juice and tea leave residue that keeps corroding after the phone dries. If it was anything other than clean water, bring it in the same day. A professional clean with the board removed is far cheaper than a new board.

## When it comes back to life

If it switches on after drying, back up your photos and contacts that day. Water damage often shows up weeks later as a dead speaker, a flickering screen or a battery that drains fast.

## Bring it in

The sooner the board is opened and cleaned, the better the odds. Tell us what liquid it was and how long it was wet, and we will give an honest answer before any work starts.` },

  { id: 'phone-battery-draining-fast', category: 'Phones', title: 'Battery draining fast? Find the cause before buying a new one',
    summary: 'Most fast-draining phones are not a battery problem. A short checklist to tell the difference.',
    body: `A battery that drops quickly has three common causes: an app, a weak signal, or a battery that is simply worn out. Check them in that order.

## Step 1: find the app that is eating power

Open Settings, then Battery, then Battery usage. Look at the top three entries.

- If one app uses far more than the rest, update it, clear its cache, or remove it.
- If Screen is at the top, lower brightness and set the screen timeout to 30 seconds.
- If Mobile network or Android System is at the top, go to step 2.

## Step 2: poor signal

A phone in a weak signal area keeps boosting its radio and drains fast. Switch on airplane mode when you are somewhere with no coverage, and use Wi-Fi at home or the office.

## Step 3: check the battery itself

Signs of a worn battery:

- It falls from 100% to 70% in under an hour of light use.
- The percentage jumps, for example 30% straight to 5%.
- The phone switches off at 20% or 30%.
- The back of the phone is swollen or the screen is lifting.

A swollen battery is a safety risk. Stop charging it and bring it in at once.

## Habits that make batteries last

- Avoid charging while you use heavy apps or games.
- Do not leave it on the charger in direct sun or under a pillow.
- Use the original charger or a good quality one. Cheap chargers damage batteries and charging ports.
- Try to keep charge between 20% and 80% when you can.

## When to replace it

If the usage list shows nothing odd and the symptoms above match, the battery is worn. A new battery is a quick, low-cost repair and is usually better value than a new phone.` },

  { id: 'cracked-screen-repair-or-replace', category: 'Phones', title: 'Cracked screen: repair it, or is it time for a new phone?',
    summary: 'How to judge a cracked screen, what keeps working, and how to protect the next one.',
    body: `A cracked screen looks dramatic, but it is one of the most repairable faults on a phone. The question is whether the repair makes sense for your phone.

## What kind of damage do you have?

- **Cracked glass only:** touch works and the picture is clear. The glass can be replaced, and the display often survives.
- **Lines, spots or colour patches:** the display panel is damaged. The whole screen assembly is replaced.
- **Touch does not respond in places:** also a screen assembly replacement.
- **Dead or black display but you can hear it ring:** screen assembly, but we check the board first.

## Repair or replace?

Repair makes sense when the phone is still fast, the battery is fine, and it gets the updates you need. Think twice when the phone is very old, has other faults, or the screen costs more than half of what the phone is worth.

## While you wait

- Put clear tape or a screen protector over the crack so glass splinters do not cut your fingers.
- Stop using it if glass is flaking or the crack is spreading under your thumb.
- Back up your data. Do it before the touch stops working.

## Original, copy or refurbished?

Screens come in different grades. A higher grade looks better and uses less power. Ask which grade you are getting, and ask for the repair promise in writing. Our repairs state clearly what was replaced and how long it is covered.

## Protect the next one

A tempered glass protector and a case with a raised edge prevent most cracks. They cost very little compared with a screen.` },

  { id: 'slow-laptop-fixes', category: 'Computers', title: 'Slow laptop: seven fixes you can try today, for free',
    summary: 'Work through these in order. Most slow laptops speed up without spending any money.',
    body: `A laptop slows down for ordinary reasons: too many startup apps, a full drive, old software, dust, or a drive that is wearing out. Try these in order.

## The seven fixes

1. **Restart it.** Not sleep, restart. Laptops left for weeks collect problems.
2. **Cut startup apps.** In Windows press Ctrl + Shift + Esc, open the Startup tab, and disable everything you do not need at login.
3. **Free up space.** If the main drive is above 90% full, Windows slows down. Delete old downloads and move photos and videos to a flash drive.
4. **Run updates.** Windows, your browser and your drivers. Updates fix many hidden slowdowns.
5. **Check for unwanted programs.** Open Settings, Apps. Remove toolbars, free "cleaners" and anything you did not install on purpose.
6. **Reduce browser load.** Close dozens of tabs, remove extensions you do not use.
7. **Scan with Windows Security.** Run a full scan, not a quick one.

## Hardware signs

- **Loud fan and a hot keyboard:** dust is blocking the airflow. A clean and fresh thermal paste often brings it back to life.
- **Takes minutes to start and the disk is at 100% in Task Manager:** a hard disk that is dying or too slow. Replacing it with an SSD is the biggest speed upgrade you can make on an older laptop.
- **Only 4 GB of memory:** modern browsers need more. Many laptops can be upgraded to 8 GB.

## Back up first

If the laptop clicks, freezes at random or shows disk errors, copy your files out before anything else. A failing drive can die without warning.

## Not worth fixing?

Almost always worth it if the screen and body are good. An SSD and extra memory can make a five year old laptop feel new for a fraction of the cost of a replacement.` },

  { id: 'protect-laptop-from-power-surges', category: 'Computers', title: 'Protecting laptops and desktops from power cuts and surges',
    summary: 'Sudden outages and surges are the most common cause of dead power supplies and corrupted drives.',
    body: `Unstable power is hard on electronics. Brownouts, sudden cuts and surges when the power returns are behind many of the dead chargers, burnt power supplies and corrupted hard drives we see.

## What actually happens

- A **sudden cut** while the computer is writing to the drive can corrupt files or Windows itself.
- A **surge** when the power comes back can burn the charger, the power supply or the board.
- **Brownouts**, where lights dim but do not go out, make desktops restart and stress power supplies.

## Simple protection

- **Use a surge protector** with a proper fuse, not a cheap extension cable. Replace it every couple of years.
- **For a desktop, use a UPS.** A small unit gives you minutes to save and shut down properly.
- **Unplug during storms** and when the power is very unstable, if you are not using the computer.
- **Do not plug the charger back in the moment power returns.** Wait a minute or two for the supply to settle.
- **Use the right charger.** A laptop charger with the wrong voltage damages the battery and the board.

## Save your work often

Turn on autosave in the programs you use. Keep important files on a flash drive or in cloud storage as well, not only on the computer.

## If the computer will not start after an outage

Do not keep pressing the power button. Unplug it, wait, and try again once. If it is still dead, bring it in. Often it is just the power supply or charger, which is a cheap fix, if it is caught early.` },

  { id: 'recover-deleted-files', category: 'Computers', title: 'Deleted something important? How to give recovery the best chance',
    summary: 'The one thing that matters most after losing files: stop writing to that drive.',
    body: `When you delete a file, the data usually stays on the drive until something new is written over it. That is why recovery is often possible, and why what you do next matters.

## Right now

1. **Stop using the drive.** Every new file, download or install can overwrite what you lost.
2. **Check the Recycle Bin** or the Trash first. Right click the file and choose Restore.
3. **Check cloud history.** OneDrive, Google Drive and Dropbox keep deleted files for around 30 days.
4. **Check Windows File History or Previous Versions** if you have ever switched them on.

## Phones

Photos deleted from the gallery usually sit in a Recently deleted or Trash folder for 30 days. Look there before anything else. WhatsApp can restore chats from its own backup when you reinstall and verify your number.

## Flash drives and memory cards

If a card shows as empty or asks to be formatted, do not format it. Remove it, and bring it in. Formatting makes recovery harder.

## When the drive makes noises

Clicking, grinding or beeping means a physical fault. Switch it off. Running it makes the damage worse. This needs a clean workspace and tools, not software.

## What we need from you

Tell us what was lost, when, and what happened to the device since. We check what is recoverable before quoting, and nothing is charged if nothing can be saved.` },

  { id: 'what-a-small-business-website-needs', category: 'Websites', title: 'What a small business website really needs',
    summary: 'You do not need a big site. You need the right five things, working well on a phone.',
    body: `Most customers will first see your business on a phone, on mobile data, while comparing you with two other options. A good small business site makes it easy to decide in under a minute.

## The five things every site needs

1. **What you do and where.** One clear sentence at the top. For example, "Phone and laptop repair in Ndejje, same day for most jobs."
2. **A way to contact you in one tap.** Call and WhatsApp buttons that are always visible on mobile.
3. **Your services and prices, or what prices depend on.** People leave when they cannot guess the cost.
4. **Proof.** Real photos of your work, and a few honest reviews with names or initials.
5. **Your location or area.** A town or neighbourhood is enough. You do not have to publish your exact address if you work from home.

## Things that matter less than you think

- A long About page.
- Animated intros and sliders.
- Many pages with little in them.
- A blog, unless you will keep writing it.

## Speed

Large photos are the top reason sites load slowly on mobile data. Resize photos before uploading, and use only a few per page.

## Keep it fresh

Update the site when prices change or you add a service. A page that says "2022" in the corner makes people wonder if you still operate.

## Getting started

You can build a simple site yourself in our website builder, or ask us to build it. Either way, start with the five things above and add the rest later.` },

  { id: 'mobile-money-and-online-safety', category: 'Safety', title: 'Mobile money and online safety: spotting scams before they cost you',
    summary: 'Real scam patterns used on phones in Uganda, and the habits that stop them.',
    body: `Most phone scams do not hack anything. They trick a person into doing the work. Knowing the patterns protects you.

## Common scams

- **"Wrong number, please return the money."** You get a fake confirmation message, then a call asking you to send the money back. Check your real balance, not the message.
- **Fake agent or "account problem" calls.** The caller says your line or wallet will be blocked unless you share a PIN or a code. A real company never asks for your PIN.
- **Prize and job offers** that need a "registration fee" first.
- **Links in SMS or WhatsApp** that look like a bank or a network provider and ask you to log in.
- **Someone you know asks for urgent money** from a new number. Call them on their old number first.

## Habits that stop most scams

1. Never share your PIN, a one time code or a password, with anyone, for any reason.
2. Confirm any payment request with a phone call to a number you already had.
3. Slow down when someone is rushing you. Urgency is how scammers work.
4. Check the sender and the address of a link before you tap it.
5. Use a different password for email and for any app that holds money, and switch on two step verification.

## Secure your phone

- Set a screen lock, and a SIM PIN if you can.
- Install apps only from the official store.
- Keep the phone updated.
- Back up contacts and photos so a lost phone is not a lost life.

## If it has already happened

Contact your network provider straight away from another phone, change your PINs and passwords, and report it. The faster you act, the better the chance of stopping the transfer. If you are worried your phone is compromised, bring it in and we will check it with you.` },

  { id: 'logo-design-brief-checklist', category: 'Design', title: 'How to brief a designer for a logo that works',
    summary: 'A good logo starts with a good brief. Answer these questions before you ask anyone to draw.',
    body: `Designers do not need long documents. They need clear answers. The more you answer before the work starts, the fewer rounds it takes.

## Answer these first

- **What does the business do, and for whom?** Describe your best customer in one sentence.
- **What three words should the logo feel like?** For example: trusted, modern, friendly. Pick three, not ten.
- **Where will it appear?** A shop sign, a phone screen, a stamp, a T-shirt, a WhatsApp profile picture. This decides how simple it must be.
- **What do you like and dislike?** Show two or three logos you admire and say why. Also say what to avoid.
- **Any colours that are required or off limits?**
- **Is there a name or slogan to include?** Check the spelling.

## What makes a logo work

- **Simple.** It is recognisable when it is tiny, like on a profile picture.
- **Readable in one colour.** If it needs five colours, it will fail on a stamp or a receipt.
- **Distinct.** It looks different from your competitors.
- **Timeless.** Trends fade. Clean shapes last.

## What you should receive

- The logo in colour, black, and white.
- Files for print and for screens, including a version with a transparent background.
- A simple note of the colours and fonts used.

## Giving feedback

Say what the logo should do rather than what it should look like. "It needs to read from far away" helps more than "make it bigger". Ask for changes to be made one at a time so you can compare.

## Try it yourself first

The Art page has a beginner design studio where you can try layouts and colours, and bring the result as a starting point for the brief.` },

  { id: 'colour-and-fonts-for-beginners', category: 'Design', title: 'Colour and fonts for beginners: a short rulebook',
    summary: 'Eight simple rules that make any poster, flyer or social post look professional.',
    body: `You do not need talent to make clean designs. You need a few rules and the discipline to follow them.

## Colour

1. **Use up to three colours.** One main colour, one neutral (white, black or grey), and one accent for buttons and key words.
2. **Check contrast.** Light text on a light background cannot be read. If you squint, change it.
3. **Let colours mean something.** Green suggests growth and health, blue trust, red urgency and food, black premium.

## Fonts

4. **Use at most two fonts.** One bold font for headings and one plain font for the rest.
5. **Make the heading much bigger than the body.** Clear size difference tells people where to look first.
6. **Avoid long text in capitals.** It is slow to read. Keep capitals for short labels.

## Layout

7. **Leave empty space.** Crowded designs look cheap. Space around things makes them look confident.
8. **Align things.** Pick left aligned or centred and stick with it. Random positions look accidental.

## A simple poster formula

- One big headline that says what it is.
- One image or shape that supports it.
- The important details: date, place, price or phone number.
- One clear action, such as "Call now" or "Book today".

If something does not help one of those four jobs, take it out.

## Practise

Open the design studio on the Art page, choose a template, and change only the text and colours. Seeing the rules at work is the quickest way to learn them.` },
];

export const BUILTIN_GUIDES: ShownGuide[] = RAW.map((g) => ({ ...g, date: D, published: true, minutes: Math.max(2, Math.round(g.body.split(/\s+/).length / 200)) }));

const catOf = (g: Guide): string => BUILTIN_GUIDES.find((b) => b.id === g.id)?.category ?? 'Guide';

/** Owner guides (published only) plus the built-in ones; an owner guide with a built-in id wins. Newest first. */
export function allGuides(owner: Guide[] | undefined): ShownGuide[] {
  const mine = (owner ?? []).filter((g) => g.published).map((g): ShownGuide => ({ ...g, category: catOf(g), minutes: Math.max(1, Math.round(g.body.split(/\s+/).length / 200)) }));
  const ids = new Set(mine.map((g) => g.id));
  return [...mine, ...BUILTIN_GUIDES.filter((b) => !ids.has(b.id))].sort((a, b) => (b.date || '').localeCompare(a.date || '') || a.title.localeCompare(b.title));
}
export const findGuide = (owner: Guide[] | undefined, id: string) => allGuides(owner).find((g) => g.id === id) ?? null;
