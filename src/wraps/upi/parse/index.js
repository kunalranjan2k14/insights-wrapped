import { fromTable, fromLines } from './common.js';
import { parseCsv } from './csv.js';
import { parseXlsx, parseHtmlTable } from './xlsx.js';

import { UnsupportedFile } from './errors.js';

export { PasswordNeeded, UnsupportedFile } from './errors.js';

function looksLike(bytes, sig) {
  return sig.every((b, i) => bytes[i] === b);
}

// Read a statement file into transactions. Everything happens in this tab.
const MAX_BYTES = 25 * 1024 * 1024; // statements are small; this guards against huge or hostile files

export async function parseStatement(file, password) {
  if (file.size > MAX_BYTES) throw new UnsupportedFile('too-big');
  const buffer = await file.arrayBuffer();
  const head = new Uint8Array(buffer.slice(0, 8));
  const name = file.name.toLowerCase();

  let txns;
  if (looksLike(head, [0x25, 0x50, 0x44, 0x46])) {
    // %PDF
    const { pdfToLines } = await import('./pdf.js');
    const lines = await pdfToLines(buffer, password);
    txns = fromLines(lines);
  } else if (looksLike(head, [0x50, 0x4b, 0x03, 0x04])) {
    // zip: .xlsx
    txns = fromTable(await parseXlsx(buffer));
  } else if (looksLike(head, [0xd0, 0xcf, 0x11, 0xe0])) {
    // Old binary Excel (.xls)
    throw new UnsupportedFile('old-excel');
  } else {
    const text = new TextDecoder().decode(buffer).replace(/^﻿/, '');
    if (/^\s*</.test(text) && /<t[dr][\s>]/i.test(text)) txns = fromTable(parseHtmlTable(text));
    else if (name.endsWith('.txt')) txns = fromLines(text.split(/\r?\n/));
    else txns = fromTable(parseCsv(text));
  }

  txns = txns.filter((t) => t.amount > 0 && t.amount < 1e8);
  if (txns.length < 3) throw new UnsupportedFile('no-transactions');
  txns.sort((a, b) => a.date - b.date || (a.time || '').localeCompare(b.time || ''));
  return txns;
}
