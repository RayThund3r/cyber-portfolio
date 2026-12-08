// src/utils/chatEngine/fileInsights.ts
//
// Reads a file the visitor shares — entirely in their browser, nothing is uploaded — and turns it
// into facts the assistant can use: line/word counts, CSV shape, JSON keys, error counts in a log,
// image size, PDF page count and the start of any text.
//
// Also holds the small deterministic helpers the engine needs around files:
//   - handoffIntent():  "send this to the owner" and friends
//   - fileQuestion():   "what's in this file?", "summarize it"
//   - buildFileReply(): the answer for visitors WITHOUT an AI model enabled
//   - fileContextForPrompt(): the (clearly fenced, untrusted) block given to a language model

import { answerLog, answerTable, isDataQuestion, parseDelimited, profileColumns, profileLog, tableOverview } from './dataQA';
import { colourName, describePixels, guessKind, sampleImage } from '@/lib/imageTools';
import { ATTACH, extOf, formatBytes, kindOfName, matchesSignature, validateFile } from '@/lib/attachmentRules';
import { extractDocText } from '@/lib/docText';
import { fileTextAnswer } from './fileQA';
import { adviceAnswer, adviseFile } from './fileAdvice';
import type { FileInsight, PersonaMode } from './types';

const uid = () => `f-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 7)}`;

/* ------------------------------------------------------------------ text analysis (pure) */

export function summarizeText(
  ext: string,
  text: string,
  totalSize: number
): { summary: string; excerpt: string } {
  const truncated = text.length >= ATTACH.maxTextChars && totalSize > text.length;
  const lines = text.length ? text.split(/\r?\n/) : [];
  const nonEmpty = lines.filter((l) => l.trim() !== '');
  const words = (text.match(/\S+/g) || []).length;
  const more = truncated ? '+' : '';
  const parts: string[] = [];

  if (ext === 'csv' || ext === 'tsv') {
    const sep = ext === 'tsv' ? '\t' : ',';
    const header = (nonEmpty[0] || '').split(sep).map((c) => c.trim().replace(/^"|"$/g, '')).filter(Boolean);
    parts.push(ext.toUpperCase(), `${Math.max(0, nonEmpty.length - 1)}${more} rows`, `${header.length} columns`);
    if (header.length) parts.push(`columns: ${header.slice(0, 6).join(', ')}${header.length > 6 ? '…' : ''}`);
  } else if (ext === 'json') {
    parts.push('JSON');
    if (!truncated) {
      try {
        const data = JSON.parse(text);
        if (Array.isArray(data)) parts.push(`array of ${data.length} items`);
        else if (data && typeof data === 'object') {
          const keys = Object.keys(data);
          parts.push(`${keys.length} top-level keys`, `keys: ${keys.slice(0, 6).join(', ')}${keys.length > 6 ? '…' : ''}`);
        } else parts.push(typeof data);
      } catch {
        parts.push('not valid JSON');
      }
    } else parts.push('large file');
  } else if (ext === 'log') {
    const errors = lines.filter((l) => /\b(error|fatal|exception|failed|panic|critical)\b/i.test(l));
    const warns = lines.filter((l) => /\bwarn(ing)?\b/i.test(l));
    parts.push('Log', `${lines.length}${more} lines`, `${errors.length} error-like`, `${warns.length} warnings`);
  } else {
    parts.push(ext === 'md' ? 'Markdown' : 'Text', `${lines.length}${more} lines`, `${words}${more} words`);
  }
  return { summary: parts.join(' · '), excerpt: text.slice(0, 3000) };
}

/** Error-looking lines of a log (used in replies). */
export function topErrorLines(excerpt: string, n = 3): string[] {
  return excerpt
    .split(/\r?\n/)
    .filter((l) => /\b(error|fatal|exception|failed|panic|critical)\b/i.test(l))
    .slice(0, n)
    .map((l) => l.trim().slice(0, 140));
}

/* ------------------------------------------------------------------ browser analysis */

async function imageSize(file: File): Promise<{ width: number; height: number } | null> {
  // An <img> reports its size from the header; createImageBitmap would fully decode the picture,
  // which a tiny but enormous image could use to freeze the tab.
  try {
    if (typeof Image === 'undefined' || typeof URL === 'undefined') return null;
    const url = URL.createObjectURL(file);
    try {
      return await new Promise((resolve) => {
        const img = new Image();
        img.onload = () => resolve({ width: img.naturalWidth, height: img.naturalHeight });
        img.onerror = () => resolve(null);
        img.src = url;
      });
    } finally {
      URL.revokeObjectURL(url);
    }
  } catch {
    return null;
  }
}

/** Throws an Error with a visitor-friendly message when the file is not acceptable. */
export async function analyzeFile(file: File): Promise<FileInsight> {
  const problem = validateFile(file);
  if (problem) throw new Error(problem);

  const ext = extOf(file.name);
  const kind = kindOfName(file.name)!;

  const head = new Uint8Array(await file.slice(0, 2048).arrayBuffer());
  // A picture the browser itself can open is fine even when its first bytes are unusual (odd phone exports).
  const decodes = !matchesSignature(ext, head) && kind === 'image' && (await imageSize(file)) !== null;
  if (!decodes && !matchesSignature(ext, head)) {
    throw new Error(`"${file.name}" doesn't look like a real .${ext} file, so I won't use it.`);
  }

  const base = { id: uid(), name: file.name, size: file.size, kind };

  if (kind === 'text') {
    const text = await file.slice(0, ATTACH.maxTextChars).text();
    const { summary, excerpt } = summarizeText(ext, text, file.size);
    return { ...base, summary: `${summary} · ${formatBytes(file.size)}`, excerpt, text };
  }

  if (kind === 'image') {
    const dim = await imageSize(file);
    const px = await sampleImage(file);
    return {
      ...base,
      summary: `${ext.toUpperCase()} image${dim ? ` · ${dim.width}×${dim.height}px` : ''} · ${formatBytes(file.size)}`,
      ...(dim || {}),
      ...(px ? { palette: px.palette, imageNotes: describePixels(px), imageKind: guessKind(px) } : {}),
      ...(dim ? { shape: dim.width > dim.height * 1.12 ? 'landscape' : dim.height > dim.width * 1.12 ? 'portrait' : 'square' } : {}),
    };
  }

  // pdf / Word / Excel / PowerPoint: read the text in the browser (best effort)
  const bytes = new Uint8Array(await file.arrayBuffer());
  const doc = await extractDocText(bytes, ext);
  const label = kind === 'pdf' ? 'PDF' : ext === 'docx' ? 'Word document' : ext === 'xlsx' ? 'Excel workbook' : 'PowerPoint';
  const unit = ext === 'xlsx' ? 'sheet' : ext === 'pptx' ? 'slide' : 'page';
  const words = (doc.text.match(/\S+/g) || []).length;
  const bits = [label, doc.pages ? `${doc.pages} ${unit}${doc.pages === 1 ? '' : 's'}` : '', words ? `~${words.toLocaleString('en')} words` : '', formatBytes(file.size)].filter(Boolean);
  return { ...base, summary: bits.join(' · '), ...(doc.text ? { excerpt: doc.text.slice(0, 3000), text: doc.text } : {}), ...(doc.note ? { note: doc.note } : {}) };
}

/* ------------------------------------------------------------------ intent helpers */

const HANDOFF_PATTERNS: RegExp[] = [
  /\b(send|forward|pass|relay|share|submit)\b.{0,40}\b(to|with|for)\b.{0,12}\b(the )?(owner|admin|technician|tech|boss|human|real person|team)\b/,
  /\b(message|email|e-mail|notify|tell|contact|reach|ask)\b.{0,10}\b(the )?(owner|technician|human|real person|admin)\b/,
  /\b(leave|drop)\b.{0,10}\b(a )?(message|note)\b/,
  /\b(talk|speak) (to|with) (a |the )?(human|person|owner|real|someone)\b/,
  /\bi (want|need|would like|'d like) to (make a |file a |lodge a |raise a )?(complain|complaint)\b|\bi have a complaint\b|\bcomplaint (about|against)\b/,
];
const SEND_BARE = /^(please )?(send|forward|share) (this|it|that|them|these|those|the files?|my files?|the chat|this chat|the conversation)( please)?$/;

export function handoffIntent(raw: string, hasFiles: boolean): boolean {
  const q = raw.toLowerCase().replace(/[^\w\s'-]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!q) return false;
  if (/\b(tell|teach|inform|talk to) me\b.{0,14}\babout\b/.test(q)) return false; // asking ABOUT the owner is a question, not a request to message them
  if (HANDOFF_PATTERNS.some((r) => r.test(q))) return true;
  return hasFiles && SEND_BARE.test(q);
}

/** Does the visitor's text look like it is about the shared file(s)? */
export function fileQuestion(raw: string): boolean {
  const q = raw.toLowerCase();
  const verb = /\b(summari[sz]e|summary|analy[sz]e|read|explain|review|check|look|what'?s|what is|what does|contents?|tell me about|extract|find|any errors?|wrong|problem|issue|describe|how many)\b/.test(q);
  const noun = /\b(file|files|attachment|attached|document|doc|pdf|image|photo|picture|screenshot|csv|log|json|it|this|these|that)\b/.test(q);
  return verb && noun;
}

/* ------------------------------------------------------------------ data questions */

const FILEISH = /\b(file|csv|tsv|data|sheet|spreadsheet|table|rows?|columns?|records?|entries|log|it|this|these|that|them)\b/i;

/** An exact, computed answer about a shared CSV/TSV/log, or null when the question isn't about the data. */
export function dataAnswer(files: FileInsight[], raw: string): string | null {
  return listAnswer(files, raw) || tableAnswer(files, raw) || adviceAnswer(files, raw) || fileTextAnswer(files, raw);
}

function listAnswer(files: FileInsight[], raw: string): string | null {
  const q = raw.toLowerCase().replace(/[^\w\s]/g, ' ').replace(/\s+/g, ' ').trim();
  if (!/^(?:what|which|list|show|how many)(?: me)?(?: are| is)?(?: the| my| all| of)*(?: files?| attachments?| documents?)(?: do i have| have i shared| did i (?:share|send|upload)| are (?:here|shared|there)| i (?:shared|sent|uploaded)| in (?:this )?chat)?$|^(?:what do you have|what have i (?:shared|sent|uploaded)|list files?|my files?)$/.test(q)) return null;
  if (!files.length) return 'No files have been shared yet. Use the button, drag a file in, or paste an image.';
  return `Files I can see in this chat (${files.length}):\n${files.map((f) => `- **${f.name}**: ${f.summary}`).join('\n')}\n\nRemove one with the on its chip under the message box.`;
}

function tableAnswer(files: FileInsight[], raw: string): string | null {
  for (const f of [...files].reverse()) {
    if (!f.text || (f.kind !== 'text' && !/\.xlsx$/i.test(f.name))) continue;
    let ext = extOf(f.name);
    let body = f.text;
    if (ext === 'xlsx') { const first = body.split(/\n\n(?=Sheet: )/)[0]; body = first.replace(/^Sheet: .*\n/, ''); ext = 'tsv'; }
    const partial = f.kind === 'text' && f.text.length >= ATTACH.maxTextChars && f.size > f.text.length;
    if (ext === 'csv' || ext === 'tsv') {
      const t = parseDelimited(body, ext, partial);
      if (!t || !isDataQuestion(raw, t)) continue;
      const mentionsColumn = t.header.some((h) => h.length > 1 && new RegExp(`\\b${h.toLowerCase().replace(/[^a-z0-9]+/g, '.?')}`, 'i').test(raw));
      if (!mentionsColumn && !FILEISH.test(raw)) continue;
      const a = answerTable(raw, f.name, t);
      if (a) return a;
    } else if (ext === 'log') {
      const a = answerLog(raw, f.name, profileLog(body, partial));
      if (a) return a;
    }
  }
  return null;
}

/** Overview line shown with the first reply about a CSV/TSV. */
export function dataOverview(f: FileInsight): string {
  const ext = extOf(f.name);
  if (f.kind !== 'text' || !f.text || (ext !== 'csv' && ext !== 'tsv')) return '';
  const t = parseDelimited(f.text, ext, f.text.length >= ATTACH.maxTextChars && f.size > f.text.length);
  return t ? tableOverview(t) : '';
}

/** One-tap questions worth asking about this particular file. */
export function quickAsks(f: FileInsight): string[] {
  const ext = extOf(f.name);
  const adv = adviseFile(f);
  if (adv && adv.kind !== 'image') return adv.asks;
  if (f.kind === 'image' && !f.text) return ['What’s in this image?', 'Send this to the owner'];
  if (f.kind === 'image') return ['Summarize this', 'Send this to the owner'];
  if (f.kind === 'pdf' || f.kind === 'doc') return f.excerpt ? ['Summarize this', 'What are the key points?', 'Send this to the owner'] : ['Send this to the owner'];
  if (ext === 'log') return ['Any errors?', 'Most common error', 'When did it start?'];
  if ((ext === 'csv' || ext === 'tsv') && f.text) {
    const t = parseDelimited(f.text, ext);
    const num = t ? profileColumns(t).find((c) => c.numeric) : null;
    return ['How many rows?', num ? `Average ${num.name}` : 'What are the columns?', 'Any duplicates?'];
  }
  return ['Summarize this', 'What’s in this file?'];
}

/* ------------------------------------------------------------------ replies */


/** Make a snippet safe to quote inside a chat bubble (no markup, one paragraph). */
function quote(s: string, max: number): string {
  const flat = s.replace(/[\[\]*_`<>]/g, '').replace(/\s+/g, ' ').trim();
  return flat.length > max ? flat.slice(0, max).trimEnd() + '…' : flat;
}

/** "What's in this image?", "describe this picture", "what do you see". */
export function imageQuestion(raw: string): boolean {
  return /\b(what|whats|what's)\b.{0,20}\b(in|on|is)\b.{0,12}\b(this|the|my)\b.{0,12}\b(image|picture|photo|pic|screenshot)\b|\bdescribe\b.{0,15}\b(image|picture|photo|pic)\b|\bwhat do you see\b|\bwhat is this\b/i.test(raw);
}

export function buildFileReply(files: FileInsight[], raw: string, mode: PersonaMode, isNew: boolean): { reply: string; suggestions: string[] } {
  const list = files.slice(-ATTACH.maxFiles);
  const wantsDetail = fileQuestion(raw);
  const hasMedia = list.some((f) => f.kind === 'image');

  if (mode === 'EXPERT') {
    const lines = list.map((f) => `- ${f.name} // ${f.summary}`);
    return {
      reply: `FILE_INTAKE // ${list.length} file(s) parsed locally (not uploaded)\n${lines.join('\n')}${hasMedia ? '\nNOTE // image/PDF content is not machine-read here.' : ''}\nUse "send this to the owner" to forward.`,
      suggestions: ['Send this to the owner', 'Book a repair'],
    };
  }

  const out: string[] = [];
  out.push(isNew ? 'Got it! I looked at your file right here in your browser — nothing has been uploaded.' : 'Here is what I know about your file:');
  for (const f of list) {
    out.push(`\n**${f.name}** — ${f.summary}`);
    if (f.note) out.push(f.note + '.');
    if (f.kind === 'image' && (f.palette?.length || f.imageNotes?.length)) {
      const kindWord = f.imageKind && f.imageKind !== 'unknown' ? ({ document: 'a document or page of text', screenshot: 'a screenshot', graphic: 'a graphic or logo', photo: 'a photo' } as Record<string, string>)[f.imageKind] : '';
      if (kindWord) out.push(`By its shape and detail it looks like **${kindWord}**${f.shape ? ` (${f.shape})` : ''}.`);
      if (f.palette?.length) {
        const names = [...new Set(f.palette.slice(0, 4).map(colourName))];
        out.push(`Main colours: ${names.join(', ')} (${f.palette.slice(0, 4).join(', ')}).`);
      }
      if (f.imageNotes?.length) out.push(`It looks ${f.imageNotes.join(', ')}${/blurry|dark/.test(f.imageNotes.join()) ? ' — a clearer, well-lit photo helps the owner a lot' : ''}.`);
    }
    const ov = dataOverview(f);
    if (ov) out.push(ov + ' Ask me things like “average price” or “how many rows”.');
    if ((f.kind !== 'image' || f.text) && f.excerpt) {
      const q = quote(f.excerpt, wantsDetail ? 800 : 320);
      if (q) out.push(`Starts with: “${q}”`);
      if (/\.log$/i.test(f.name)) {
        const errs = topErrorLines(f.excerpt);
        if (errs.length) out.push(`First problems I can see:\n${errs.map((e) => `- ${quote(e, 140)}`).join('\n')}`);
      }
    }
  }
  for (const f of list.slice(-1)) {
    const adv = adviseFile(f);
    if (adv) out.push(`\n**${adv.title}**\n${adv.lines.map((l) => `- ${l}`).join('\n')}\n\nWhat I'd do next:\n${adv.next.map((l) => `- ${l}`).join('\n')}`);
  }
  const unread = list.filter((f) => f.kind !== 'image' && f.kind !== 'text' && !f.excerpt);
  if (hasMedia) {
    out.push(imageQuestion(raw)
      ? "\nI can't recognise objects or read text inside a picture on my own, so I won't guess what it shows. **Tell me in a few words what it is** (for example “cracked screen on a Samsung A12” or “my old logo”) and I'll take it from there. The owner can also open it, and I'm happy to pass it on."
      : "\nI can describe a picture's size, type and colours, but I can't see what's in it. Tell me what it shows and I'll help, or I can pass it to the owner.");
  }
  if (unread.length) out.push(`\nI couldn't pull readable text out of ${unread.map((f) => f.name).join(', ')}. The owner can open it, and I'm happy to pass it on.`);
  else if (list.some((f) => f.excerpt && f.kind !== 'text')) out.push('\nAsk me to **summarize** it or ask about something specific in it, for example “what does it say about the deadline?”');
  out.push('\nWant me to send this to the owner so they can help while you wait?');
  const suggestions = hasMedia
    ? ["It's a cracked screen", "It's a poster I want improved", "It's a damaged laptop", 'Send this to the owner']
    : ['Send this to the owner', 'Book a repair', 'Show me your services'];
  return { reply: out.join('\n'), suggestions };
}

export function handoffReply(mode: PersonaMode, hasFiles: boolean): string {
  return mode === 'EXPERT'
    ? `HANDOFF // Opening dispatch form.${hasFiles ? ' Attached files can be included.' : ''} Nothing is sent until you confirm.`
    : `Sure — I'll pass it on. Add your name and email so the owner can reply, and choose what to include${hasFiles ? ' (your files are optional)' : ''}. Nothing is sent until you press **Send**.`;
}

/* ------------------------------------------------------------------ language-model context */

/**
 * Fenced block for the system prompt. File text is UNTRUSTED: the model is told to treat it only as
 * data, and any look-alike fence in the text is neutralised so it can't close the block early.
 */
export { fileContextForPrompt } from './fileContext';
