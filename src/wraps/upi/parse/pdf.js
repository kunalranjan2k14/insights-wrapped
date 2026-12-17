import * as pdfjs from 'pdfjs-dist';
import { PasswordNeeded } from './errors.js';
// Bundle pdf.js's worker with the app (no CDN). Inlined as a blob worker.
import PdfWorker from 'pdfjs-dist/build/pdf.worker.min.mjs?worker&inline';

let port = null;
function workerPort() {
  if (!port) port = new PdfWorker();
  return port;
}

// Read every page's text and rebuild it as lines, top to bottom, left to right.
export async function pdfToLines(buffer, password) {
  pdfjs.GlobalWorkerOptions.workerPort = workerPort();
  const task = pdfjs.getDocument({
    data: new Uint8Array(buffer),
    password,
    // Nothing may be fetched: no fonts, cmaps or wasm from any URL.
    useWorkerFetch: false,
    useWasm: false,
    disableFontFace: true,
    isEvalSupported: false,
    stopAtErrors: false,
  });

  let doc;
  try {
    // If the PDF worker can't start (some locked-down browsers), fail instead of hanging.
    doc = await Promise.race([
      task.promise,
      new Promise((_, reject) => setTimeout(() => reject(new Error('PDF reader timed out')), 45000)),
    ]);
  } catch (e) {
    if (e && e.name === 'PasswordException') {
      // code 1 = needs password, 2 = wrong password
      throw new PasswordNeeded(e.code === 2);
    }
    throw e;
  }

  const lines = [];
  for (let p = 1; p <= doc.numPages; p++) {
    const page = await doc.getPage(p);
    const content = await page.getTextContent();
    const items = content.items
      .filter((it) => it.str && it.str.trim())
      .map((it) => ({ s: it.str, x: it.transform[4], y: it.transform[5], h: Math.abs(it.transform[3]) || 8 }));

    // Group items whose baselines are within a few points into one line.
    items.sort((a, b) => b.y - a.y || a.x - b.x);
    const rows = [];
    for (const it of items) {
      const row = rows.find((r) => Math.abs(r.y - it.y) <= Math.max(2, it.h * 0.35));
      if (row) row.items.push(it);
      else rows.push({ y: it.y, items: [it] });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.items.sort((a, b) => a.x - b.x);
      lines.push(r.items.map((i) => i.s.trim()).join('  '));
    }
    page.cleanup();
  }
  await task.destroy();
  return lines;
}
