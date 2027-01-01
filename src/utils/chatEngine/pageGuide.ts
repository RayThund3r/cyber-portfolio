// src/utils/chatEngine/pageGuide.ts
//
// The assistant knows which page the visitor is on and what is on it. "What am I looking at?", "what can I do here?", "how do I export?"
// are answered from this page's own guide (written by hand, so it is accurate) plus live facts the page publishes, instead of a guess from a
// language model. Decided only from what the visitor typed; every answer is fixed text.

import type { ScreenInfo } from '@/lib/jarvis/screen';

export interface GuideCtx { pathname?: string; screen?: ScreenInfo | null }
export interface GuideReply { reply: string; suggestions: string[]; id: string }
interface HowTo { k: string[]; a: string; s?: string[] }
interface Guide { id: string; name: string; summary: string; ideas: string[]; how: HowTo[] }

const STUDIO: Guide = {
  id: 'studio', name: 'Design studio',
  summary: 'a free design tool for posters, flyers, social posts, stories, banners, thumbnails, business cards and logos. You pick a size, pick a starting look, then change anything you like. Your work saves on this device automatically.',
  ideas: ['Make me a sale poster for my salon in gold colours', 'Change the headline to "Grand Opening"', 'Add a rocket icon and curve the text', 'Export as PDF'],
  how: [
    { k: ['export', 'download', 'save as png', 'save as pdf', 'save as jpg', 'get the picture', 'get my design'], a: 'Tap **Export** (top right). Choose **PNG** (sharp), **JPG** (small), **SVG** (vector, for logos and print shops) or **PDF**. Pick the normal or **Big** size, tick **transparent** for a PNG with no background, then download. You can also share it or copy it to paste into a chat. Or just tell me: "export as PDF".', s: ['Export as PDF', 'Export as PNG'] },
    { k: ['add a photo', 'add photo', 'upload', 'add a picture', 'add picture', 'add an image', 'insert image', 'insert photo', 'my own photo', 'my logo'], a: 'Open the **Add** tab, scroll to **Photo** and tap **Add a photo from your device**. Then drag it into place, drag a corner to resize, and use the **Edit** tab to zoom it inside its frame, apply a filter, or crop it to a circle, hexagon or star. Photos stay on your device.' },
    { k: ['font', 'fonts', 'typeface', 'lettering', 'change the text style'], a: 'Tap the words you want to change, open the **Edit** tab and pick from about 50 fonts, grouped as Basic, Clean, Elegant, Poster, Script, Hand and Tech. Fonts load from the internet, so a new one appears a moment after you pick it. Or say "use the Poppins font".', s: ['Use the Poppins font', 'Curve the text'] },
    { k: ['ruler', 'rulers', 'margin', 'margins', 'bleed', 'safe area', 'border', 'guide lines', 'guides', 'columns', 'grid lines', 'snap', 'snapping', 'simple view', 'full view', 'compact view', 'page tab'], a: 'Open the **Page** tab (tap **Full** above the tabs if you only see four). It has **rulers**, **margins**, **bleed and trim lines**, a **safe area**, **columns**, a **grid**, **centre lines**, your own **guide lines** and a **page border**. They are all off until you switch them on, items snap to them, and they never appear in your download. To make a guide line, press a ruler and **drag** it out (mouse or finger). Drag it again to move it, drop it off the page to remove it, or switch on **Lock guide lines**. You can also say "show rulers" or "add a gold double border".', s: ['Show rulers', 'Add a gold double border'] },
    { k: ['paint a mask', 'painted mask', 'layer mask', 'mask by hand', 'hide part of', 'erase part of', 'bring back', 'brush', 'brushes', 'marker', 'highlighter', 'dotted line', 'dashed line'], a: 'To hide part of an item, select it, open the **Edit** tab (Full view) and find **Paint a mask**: pick **Hide**, set the size and soft edge, tap **Start painting** and drag. **Bring back** paints a spot in again, and **Undo last stroke** takes one drag back. For drawing, the **Add** tab has **Draw with a brush** with Pen, Marker, Highlighter, Neon, Dotted and Dashed.' },
    { k: ['fade', 'soft edges', 'spotlight', 'blend', 'blend mode', 'multiply', 'pixelate', 'sharpen', 'duotone', 'shadow', 'drop shadow', 'glow', 'neon', 'levels', 'curve', 'curves', 'tone curve', 'histogram', 'adjust photo', 'photo adjustments', 'invert', 'auto levels', 'warmth', 'vignette', 'grain', 'film grain', 'history', 'undo list', 'drag a guide', 'drag guides', 'pull out a guide', 'lock guides', 'title case', 'sentence case', 'lowercase', 'photopea'], a: 'In the **Full** view: **Edit** tab gives a selected item a **Shadow and glow** (Soft, Hard, Lifted, Glow, Neon, then fine-tune), and a selected photo **Photo adjustments** (looks, Levels with a histogram, a bendable Curve, warmth, tint, posterize, black and white, invert). **Colours** tab has **Finish** with a vignette and film grain. **Layers** tab has a **History** list: tap a step to go back. Press a ruler and drag to pull out a guide line, drag it to move it, drop it off the page to remove it, or lock guides in the **Page** tab. You can ask me too, for example "add a neon glow", "add a vignette", "invert the photo" or "title case".' },
    { k: ['colour blind', 'color blind', 'colour-blind', 'contrast', 'harmony', 'harmonies', 'hex', 'shades', 'mixer', 'colour toolbox', 'colour tools', 'swap a colour', 'replace a colour', 'matching colours', 'colours that go together'], a: 'The **Colours** tab ends with a **Colour toolbox**: a mixer (type a hex code), colours that go together, lighter and darker shades, a contrast checker that can fix your text colour, a colour-blind preview, colours lifted from a photo, and a way to swap one colour everywhere at once.', s: ['Use the gold palette', 'Show rulers'] },
    { k: ['describe', 'prompt', 'from a sentence', 'from a description', 'design it for me', 'generate a design'], a: 'Write one sentence in the **Describe it and I will design it** box (first screen, or the **Looks** tab), or just tell me here: for example "a gold and black poster for Fresh Cuts barbershop, grand opening Friday 5 January at 4pm, call 0700 123 456". Everything stays editable.', s: ['Make me a sale poster for my salon in gold colours'] },
    { k: ['colour', 'color', 'colours', 'colors', 'palette', 'background colour', 'background color', 'change the background'], a: 'The **Colours** tab has ready-made palettes, a background colour picker, plain / fade / dots / grid / stripes backgrounds, and a transparent option. To recolour one item, tap it and use the **Edit** tab. Or say "set the background to navy" or "use the ocean palette".', s: ['Set the background to navy', 'Use the gold palette'] },
    { k: ['remove background', 'remove the background', 'cut out', 'cutout', 'erase background', 'background remover'], a: 'The studio cannot cut a person or object out of a photo yet, because that needs a heavy AI model. What it can do: crop a photo into a circle or other shape, zoom and reposition it, and blend it with colours. For a clean cut-out, use a free background remover first, then add the PNG here.' },
    { k: ['move', 'resize', 'rotate', 'drag', 'bigger', 'smaller', 'turn it', 'tilt'], a: 'Tap an item to select it. **Drag** it to move (guide lines snap it to the centre and edges). Drag a **corner** to resize and the round **handle** on top to rotate. The **Edit** tab has sliders too, and arrow keys nudge by a little, with Shift for more.' },
    { k: ['undo', 'redo', 'mistake', 'went wrong', 'take back'], a: 'Use the undo and redo arrows at the top, or **Ctrl+Z** and **Ctrl+Shift+Z**. You can also tell me "undo".', s: ['Undo'] },
    { k: ['save', 'saved', 'my designs', 'lose my work', 'autosave', 'where is my design', 'open later', 'come back'], a: 'It saves automatically on this device. Tap **New** to return to **My designs**, where you can open, rename, copy or delete each one. The **My files** page lists them too. Clearing your browser data removes them, so use Export or "save project" for a backup file.', s: ['Open My files'] },
    { k: ['shape', 'shapes', 'star', 'circle', 'triangle', 'hexagon', 'icon', 'icons'], a: 'Open the **Add** tab: text styles, 11 shapes (square, rounded, circle, button, line, triangle, diamond, pentagon, hexagon, star, burst), a freehand **brush**, a **pen** for your own shapes, and about 40 icons. Tap one and it lands in the middle. Or say "add a star".', s: ['Add a star', 'Add a rocket icon'] },
    { k: ['curve', 'curved', 'arch', 'circular text', 'text on a path'], a: 'Tap the text, open **Edit** and drag **Curve the words**. Slide one way to arch up, the other to arch down. Or say "curve the text".', s: ['Curve the text'] },
    { k: ['layer', 'layers', 'order', 'in front', 'behind', 'hide', 'lock'], a: 'The **Layers** tab lists everything on the design, top first. Tap one to select it, move it up or down, hide it or lock it so it cannot be dragged by accident. Pressing **[** and **]** also sends the selected item back or forward.' },
    { k: ['coach', 'score', 'tips', 'is my design good', 'improve my design', 'check my design', 'professional', 'look better', 'look good', 'polish', 'nicer', 'improve', 'better design', 'critique', 'review my design', 'rate my design'], a: 'The **Coach** tab checks your design for things like small or low-contrast text, items too close to the edge and too many fonts, gives a score out of 100, and offers one-tap fixes.' },
    { k: ['learn', 'lessons', 'rules', 'beginner', 'how to design'], a: 'The **Learn** tab has six short design rules that do most of the work (contrast, one clear headline, spacing and so on). The Coach checks them for you, and there is a full guide on colour and fonts linked below the rules.' },
    { k: ['looks', 'template', 'templates', 'starting design', 'layout'], a: 'The **Looks** tab swaps the whole starting design (sale, menu, badge, event, quote, promo, hiring, stamp, review, repair and more) and keeps the words you typed. It is undoable.' },
    { k: ['select several', 'multiple', 'multi select', 'group', 'align', 'distribute', 'space evenly'], a: 'Drag a box on empty canvas to select several items, or tap more items while one is selected. The panel then offers align to each other or to the design, even spacing, lock, hide, duplicate and delete. Arrow keys and Delete act on all of them.' },
    { k: ['print', 'cmyk', 'size for print', 'a4', 'resolution', 'dpi'], a: 'Pick the **Flyer** or **Poster** size, then export **PDF** or the **Big** PNG for a sharper print. The studio works in screen colours (RGB), not CMYK, so printed colours can look slightly different. Ask your print shop to proof it.' },
    { k: ['canvas size', 'custom size', 'resize the canvas', 'change size', 'dimensions'], a: 'Open the **Colours** tab and use **canvas size** to change the dimensions, keeping or scaling the items. To start fresh at another size, tap **New** and pick a format.' },
    { k: ['shortcut', 'shortcuts', 'keyboard'], a: 'Ctrl+Z undo, Ctrl+Shift+Z redo, Ctrl+D duplicate, Delete removes, arrows nudge (Shift for bigger steps), [ and ] reorder, + and - zoom, Esc deselects.' },
    { k: ['brush', 'draw', 'freehand', 'pen tool', 'pen'], a: 'In **Add**, tap **Draw** for the freehand brush (set size and colour; each stroke becomes its own item) or **Pen** to click points and make your own shape. Tap the first point again to close it. Press Esc to cancel.' },
  ],
};
const BUILDER: Guide = {
  id: 'builder', name: 'Website builder',
  summary: 'where you build and edit a website. The page in the middle is a live preview. On the side you work with Layers (the blocks on the page), Add, Media, Design, AI, Code and Project settings.',
  ideas: ['Make it green', 'Add a FAQ section', 'Rename it to Kampala Tech', 'Undo'],
  how: [
    { k: ['add a section', 'add section', 'add block', 'new section', 'add a block', 'add a page'], a: 'Open **Add** and tap the kind of block you want (about, features, pricing, gallery, FAQ, contact and more). Use **Layers** to reorder it, or press **Alt+Up / Alt+Down** with a block selected. You can also say "add a FAQ section".', s: ['Add a FAQ section'] },
    { k: ['change colour', 'change color', 'colours', 'colors', 'theme', 'dark mode', 'fonts', 'font'], a: 'Open **Design** for colour themes, fonts, corners and animations. Or tell me: "make it green", "dark mode", "modern fonts", "round the corners".', s: ['Make it green', 'Dark mode'] },
    { k: ['image', 'photo', 'picture', 'logo', 'upload'], a: 'Open **Media** to upload pictures, then pick them in the block you are editing. Your own photos work best.' },
    { k: ['undo', 'redo', 'mistake'], a: 'Use undo and redo in the top bar, or say "undo". Changes also save as you go.', s: ['Undo'] },
    { k: ['save', 'saved', 'backup', 'copy', 'duplicate', 'lose my'], a: 'Your website saves as you work. **Project settings** lets you duplicate it or download a backup. **Menu** at the top takes you to all your websites and My files.' },
    { k: ['menu', 'leave', 'exit', 'go back', 'other websites', 'all my websites', 'delete'], a: 'Tap **Menu** in the header for All my websites, My files, the Design studio, the Art gallery and Home. Old websites can be renamed, copied or deleted in **My files**.', s: ['Open My files'] },
    { k: ['shortcut', 'shortcuts', 'keyboard'], a: 'Press **?** to see the keyboard shortcuts. Alt+Up and Alt+Down move the selected block.' },
    { k: ['ai', 'assistant', 'prompt', 'write for me'], a: 'The **AI** tab changes your site from a sentence. Without an AI connection it still handles simple edits (colours, headline, names, adding or hiding sections). I can do the same from this chat.' },
    { k: ['code', 'css', 'javascript', 'html'], a: 'The **Code** tab is for custom CSS and scripts that run only inside your own site. Most sites never need it.' },
  ],
};
const GAMES: Guide = {
  id: 'games', name: 'Games',
  summary: 'a hub of brain games, puzzles, memory and arcade games. Chess, connect four, reversi, checkers, gomoku, tic-tac-toe and nim have an AI opponent. Every game has a how-to-play guide, and your records save on this device.',
  ideas: ['Play tic tac toe against you', 'Give me a hint', 'Who is winning?', 'Play it for me'],
  how: [
    { k: ['hint', 'help me', 'stuck', 'best move', 'coach'], a: 'In tic-tac-toe and connect four I can see the board: ask "give me a hint", "who is winning?" or "play it for me". Chess has a built-in hint button.', s: ['Give me a hint', 'Who is winning?'] },
    { k: ['against you', 'play with you', 'versus you', 'challenge you', 'against me'], a: 'You can play me right here in the chat: tic-tac-toe, connect four, rock paper scissors, guess my number, I guess yours and hangman. Say "play hangman against you" (add "easy" or "hard").', s: ['Play connect four against you', 'Play hangman with me'] },
    { k: ['score', 'record', 'high score', 'stats'], a: 'Wins, losses and high scores save on this device for each game. Clearing your browser data resets them.' },
  ],
};
const FILES: Guide = { id: 'files', name: 'My files', summary: 'every design and website you made on this device, in one place. You can search, open, rename, copy or delete each one.', ideas: ['Open the design studio', 'Build me a website'], how: [{ k: ['delete', 'remove', 'old'], a: 'Tap the delete button on a file. Deleted files cannot be recovered, so download a backup first if you might need it.' }, { k: ['lost', 'missing', 'gone', 'where'], a: 'Files live in this browser on this device. If you cleared browser data or switched devices or browsers, they will not be here.' }] };
const ART: Guide = { id: 'art', name: 'Art gallery', summary: 'a gallery of design work. You can zoom into pieces, search, and save favourites. The Studio button opens the design studio so you can make your own.', ideas: ['Open the design studio', 'Show me logos'], how: [] };
const SERVICES: Guide = { id: 'services', name: 'Services', summary: 'what is offered: phone and PC repair, graphic design, websites and more, with fixed-price packages, timelines and before-and-after examples.', ideas: ['Get a quote', 'Book a repair', 'How much is a website?'], how: [] };
const CONTACT: Guide = { id: 'contact', name: 'Contact', summary: 'the form for booking a repair or asking for design work. After sending you get a reference you can use on the Track page to follow progress.', ideas: ['Book a repair', 'Track my request'], how: [] };
const PORTFOLIO: Guide = { id: 'portfolio', name: 'Portfolio', summary: 'past projects with filters for UI/UX, branding, web apps and hardware. Tap a project to open it.', ideas: ['Show branding projects', 'Open project 3'], how: [] };
const TRACK: Guide = { id: 'track', name: 'Track', summary: 'where you follow a repair or design request using your reference and the phone number or email you gave. When the job is finished you can leave a review here.', ideas: ['Contact the owner'], how: [] };
const SOFTWARE: Guide = { id: 'software', name: 'Software', summary: 'the store for programs made here. If it says software is on the way, the owner has not switched the store on yet.', ideas: ['Tell me about software'], how: [] };
const HOME: Guide = { id: 'home', name: 'Home', summary: 'the front page, with an intro, a command terminal, the tech stack and featured projects. Use the top menu to reach Portfolio, Art, Studio, Services and Games.', ideas: ['Give me a tour', 'Show me your projects', 'Open the design studio'], how: [] };

export function guideFor(pathname?: string): Guide | null {
  const p = (pathname || '').split(/[?#]/)[0].replace(/\/+$/, '') || '/';
  if (p.startsWith('/art/studio')) return STUDIO; if (p.startsWith('/builder/edit')) return BUILDER; if (p.startsWith('/games')) return GAMES; if (p.startsWith('/files')) return FILES;
  if (p === '/art' || p.startsWith('/art/')) return ART; if (p.startsWith('/services')) return SERVICES; if (p.startsWith('/contact')) return CONTACT; if (p.startsWith('/portfolio')) return PORTFOLIO;
  if (p.startsWith('/track')) return TRACK; if (p.startsWith('/software')) return SOFTWARE; if (p === '/') return HOME; return null;
}

const ORIENT = /\b(what|wat|wot|whats|what's)\s*(am|m|'m|are we)?\s*(i|we)\s*(looking at|seeing|on|in|viewing|using)\b|\bwhat('?s| is| are)\s+(this|that|here|on (the |my )?screen|this (page|place|thing|tool|screen|site))\b|\bwhere am i\b|\bwhat page( is this| am i on)?\b|\bwhat can (i|you) do (here|on this|in here|with this)\b|\b(explain|describe|tell me about|walk me through|summari[sz]e)\s+(this|the|my|current)\s*(page|screen|tool|design|poster|canvas|website|site|builder|studio|game)?\b|\bhow (does|do) (this|it|the page) work\b|\bguide me\b|\bwhat should i (do|try) (here|now|next)\b|\bwhat('?s| is) on (my )?(canvas|design|page)\b|\bwhat (did|have) i (make|made|done)\b/;
const HOWQ = /^(give me|show me|tell me|teach me|i need|need|any|how|where|what|which|can i|can you|could i|is there|is it possible|does it|do i|why|help|any way|tell me how|show me how|i want to|i wanna|i need to|i'd like to)\b|\?$/;
const LOST = /^(help|help me|i'?m lost|im lost|i am lost|i'?m stuck|im stuck|where do i start|how do i start|getting started|start|what do i do|what now|what next)\b[?!. ]*$/;
const THEORY = /\b(go(es)? (well )?(with|together)|match(es)? (with|well)|pair(s)? (with|well)|combinations?|complement(s|ary)?|scheme for|best colou?rs?|which colou?r|what colou?rs? (should|to|go|work|suit)|colou?rs? for (a |an |my )?(logo|brand|business|salon|repair))\b/;
const JUDGE = /^(is|are|does|do) (my|this|the) (design|poster|flyer|logo|work|layout|thing)\b.*\b(good|ok|okay|fine|bad|nice|professional|ready|finished|done)\b|^(rate|review|critique|judge|check|grade) (my|this|the) (design|poster|flyer|logo|work|layout)\b|^how (does|do) (my|this|the) (design|poster|flyer|logo|layout) look\b/;
const NOT_PAGE = /\b(price|prices|cost|how much|quote|repair my|fix my|battery|screen (cracked|broken|replace)|virus|slow (pc|phone|laptop)|weather|news|capital of|who is|who was)\b/;

function live(g: Guide, screen?: ScreenInfo | null): string {
  if (!screen || screen.page !== g.id || !screen.facts.length) return '';
  return '\n\n**Right now:**\n' + screen.facts.map((f) => `- ${f}`).join('\n');
}

export function tryPageGuide(raw: string, ctx: GuideCtx = {}): GuideReply | null {
  const g = guideFor(ctx.pathname); if (!g) return null;
  const q = raw.toLowerCase().replace(/[’]/g, "'").replace(/\s+/g, ' ').trim(); if (!q || q.length > 200) return null;
  const om = q.match(ORIENT); const orient = !!om && /^[\s?!.,]*(please|pls|for me|now|again|anyway|exactly|right now|here|currently)?[\s?!.,]*$/.test(q.slice((om.index ?? 0) + om[0].length)) && (om.index ?? 0) <= 12;
  // Pages with a hand-written guide and live facts answer "what am I looking at?" themselves; the others use the site-wide page description.
  if ((orient || (LOST.test(q) && g.id !== 'home')) && !NOT_PAGE.test(q) && ['studio', 'builder', 'games', 'files'].includes(g.id)) {
    const ideas = g.ideas.slice(0, 3).map((i) => `"${i}"`).join(', ');
    return { id: 'page-' + g.id, reply: `You are on the **${g.name}** page: ${g.summary}${live(g, ctx.screen)}${g.ideas.length ? `\n\nTry saying: ${ideas}.` : ''}`, suggestions: g.ideas.slice(0, 3) };
  }
  if (g.id === 'studio' && JUDGE.test(q)) return { id: 'howto-studio', reply: STUDIO.how.find((h) => h.k.includes('coach'))!.a + live(STUDIO, ctx.screen), suggestions: ['Make the headline bigger', 'Export as PDF'] };
  if (THEORY.test(q)) return null;
  if (!g.how.length || !HOWQ.test(q) || NOT_PAGE.test(q)) return null;
  let best: HowTo | null = null, bestScore = 0;
  for (const h of g.how) { let sc = 0; for (const k of h.k) if (new RegExp(`(^|[^a-z])${k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}([^a-z]|$)`).test(q)) sc += k.includes(' ') ? 2 : 1; if (sc > bestScore) { best = h; bestScore = sc; } }
  if (!best || bestScore < 1) return null;
  return { id: 'howto-' + g.id, reply: best.a, suggestions: best.s || g.ideas.slice(0, 3) };
}
