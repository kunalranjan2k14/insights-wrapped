// Parse a WhatsApp "Export chat" text file into messages:
//   { at: Date, who: string, text: string, kind: 'text'|'media'|'sticker'|'voice'|'deleted'|'link', edited: bool }
//
// Formats seen in exports (locale decides date order and 12/24 h):
//   Android: 12/03/2026, 10:32 pm - Priya: hello
//            12/03/26, 22:32 - Priya: hello
//   iPhone:  [12/03/26, 10:32:15 PM] Priya: hello
//            [12/03/2026, 22:32:15] Priya: hello
// Lines without a timestamp continue the previous message.

import { isZip, chatTextFromZip, ZipError } from './unzip.js';

export class NotAChat extends Error {}

// Invisible marks WhatsApp puts in exports (LRM, RLM, narrow no-break space, BOM).
const INVISIBLE = /[\u200e\u200f\u202a-\u202e\u2066-\u2069\ufeff]/g;

const HEAD = new RegExp(
  '^\\[?' +
    '(\\d{1,4})[./-](\\d{1,2})[./-](\\d{1,4})' + // date
    ',?\\s+' +
    '(\\d{1,2})[:.](\\d{2})(?:[:.](\\d{2}))?' + // time
    '\\s*([ap]\\.?\\s?m\\.?)?' + // am/pm
    '\\]?\\s*(?:-\\s+|:\\s+)?', // " - " (Android) or "] " (iPhone)
  'i'
);

const SENDER = /^([^:]{1,60}?):\s([\s\S]*)$/;

const MEDIA =
  /^<media omitted>$|^(image|video|gif|document|contact card) omitted$|^<attached: .+>$|\.(jpg|jpeg|png|webp|mp4|pdf|opus|vcf) \(file attached\)$/i;
const STICKER = /^(sticker omitted|<sticker omitted>)$/i;
const VOICE = /^(audio omitted|<audio omitted>|voice note omitted)$|\.opus \(file attached\)$/i;
const DELETED = /^(this message was deleted|you deleted this message|this message was deleted by admin)\.?$/i;
const EDITED = /<this message was edited>$/i;
const LINK = /https?:\/\/\S+/i;

function decideDayFirst(rows) {
  // If any first number is >12 it must be the day; if any second is >12, month comes first.
  let dayFirst = 0;
  let monthFirst = 0;
  for (const r of rows) {
    if (+r[1] > 12 && +r[1] <= 31) dayFirst++;
    if (+r[2] > 12 && +r[2] <= 31) monthFirst++;
  }
  if (monthFirst > dayFirst) return false;
  return true; // India and most of the world write day first
}

function toDate(m, dayFirst) {
  let a = +m[1];
  let b = +m[2];
  let c = +m[3];
  let y;
  let mo;
  let d;
  if (String(m[1]).length === 4) {
    y = a;
    mo = b;
    d = c; // 2026-03-12
  } else {
    y = c < 100 ? 2000 + c : c;
    if (dayFirst) {
      d = a;
      mo = b;
    } else {
      mo = a;
      d = b;
    }
  }
  let h = +m[4];
  const min = +m[5];
  const ap = m[7] ? m[7].replace(/[.\s]/g, '').toLowerCase() : null;
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  const date = new Date(y, mo - 1, d, h, min, m[6] ? +m[6] : 0);
  return isNaN(date) || date.getMonth() !== mo - 1 ? null : date;
}

export function parseChatText(raw) {
  const lines = raw
    .replace(INVISIBLE, '')
    .replace(/\u202f|\u00a0/g, ' ')
    .split(/\r?\n/);

  // First pass: find header lines.
  const heads = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(HEAD);
    if (m && (m[0].endsWith('- ') || m[0].includes(']') || /-\s+$/.test(m[0]))) heads.push([i, m]);
  }
  if (heads.length < 5) throw new NotAChat('too-few');
  const dayFirst = decideDayFirst(heads.map(([, m]) => m));

  const messages = [];
  let system = 0;
  for (let h = 0; h < heads.length; h++) {
    const [i, m] = heads[h];
    const end = h + 1 < heads.length ? heads[h + 1][0] : lines.length;
    const at = toDate(m, dayFirst);
    if (!at) continue;
    const rest = [lines[i].slice(m[0].length), ...lines.slice(i + 1, end)].join('\n').trim();
    const s = rest.match(SENDER);
    if (!s) {
      system++; // "X added Y", "Messages are end-to-end encrypted", ...
      continue;
    }
    const who = s[1].trim();
    let text = s[2].trim();
    let edited = false;
    if (EDITED.test(text)) {
      edited = true;
      text = text.replace(EDITED, '').trim();
    }
    let kind = 'text';
    if (DELETED.test(text)) kind = 'deleted';
    else if (STICKER.test(text)) kind = 'sticker';
    else if (VOICE.test(text)) kind = 'voice';
    else if (MEDIA.test(text)) kind = 'media';
    else if (LINK.test(text)) kind = 'link';
    messages.push({ at, who, text: kind === 'text' || kind === 'link' ? text : '', kind, edited });
  }
  if (messages.length < 5) throw new NotAChat('too-few');
  messages.sort((a, b) => a.at - b.at);
  return { messages, system };
}

function chatNameFrom(fileName) {
  const m = fileName.match(/WhatsApp Chat (?:with|-)\s*(.+?)(?:\.txt|\.zip)?$/i);
  return m ? m[1].trim() : null;
}

// A WhatsApp export as picked or shared: a .zip (iPhone, or Android "Include media") or a .txt.
export async function parseChatFile(file) {
  let text;
  let entryName = null;
  if (await isZip(file)) {
    try {
      ({ text, entryName } = await chatTextFromZip(file));
    } catch (err) {
      throw new NotAChat(err instanceof ZipError ? err.message : 'zip');
    }
  } else {
    if (file.size > 64 * 1024 * 1024) throw new NotAChat('too-big');
    text = await file.text();
  }
  const parsed = parseChatText(text);
  parsed.name = chatNameFrom(file.name || '') || (entryName && chatNameFrom(entryName)) || null;
  return parsed;
}
