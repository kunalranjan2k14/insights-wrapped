// A small reader for .xlsx (a zip of XML files), using the browser's own
// DecompressionStream, so no third-party spreadsheet library is needed.
// Reads the first worksheet only, as rows of strings.

function u16(b, o) {
  return b[o] | (b[o + 1] << 8);
}
function u32(b, o) {
  return (b[o] | (b[o + 1] << 8) | (b[o + 2] << 16) | (b[o + 3] << 24)) >>> 0;
}

async function inflateRaw(bytes) {
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream('deflate-raw'));
  return new Uint8Array(await new Response(stream).arrayBuffer());
}

async function unzip(buffer, wanted) {
  const b = new Uint8Array(buffer);
  // Find the end-of-central-directory record.
  let eocd = -1;
  for (let i = b.length - 22; i >= Math.max(0, b.length - 66000); i--) {
    if (u32(b, i) === 0x06054b50) {
      eocd = i;
      break;
    }
  }
  if (eocd < 0) throw new Error('Not a valid .xlsx file');
  const count = u16(b, eocd + 10);
  let p = u32(b, eocd + 16);
  const files = {};
  const dec = new TextDecoder();
  for (let n = 0; n < count && p + 46 <= b.length; n++) {
    if (u32(b, p) !== 0x02014b50) break;
    const method = u16(b, p + 10);
    const csize = u32(b, p + 20);
    const nameLen = u16(b, p + 28);
    const extraLen = u16(b, p + 30);
    const commentLen = u16(b, p + 32);
    const local = u32(b, p + 42);
    const name = dec.decode(b.subarray(p + 46, p + 46 + nameLen));
    p += 46 + nameLen + extraLen + commentLen;
    if (!wanted(name)) continue;
    const start = local + 30 + u16(b, local + 26) + u16(b, local + 28);
    const data = b.subarray(start, start + csize);
    if (method === 0) files[name] = dec.decode(data);
    else if (method === 8) files[name] = dec.decode(await inflateRaw(data));
  }
  return files;
}

function colIndex(ref) {
  const letters = ref.replace(/\d+/g, '');
  let n = 0;
  for (const ch of letters) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n - 1;
}

// Excel stores dates as days since 1899-12-30.
function excelDate(serial) {
  const ms = Math.round((serial - 25569) * 86400 * 1000);
  const d = new Date(ms);
  const dd = String(d.getUTCDate()).padStart(2, '0');
  const mm = String(d.getUTCMonth() + 1).padStart(2, '0');
  let s = `${dd}/${mm}/${d.getUTCFullYear()}`;
  const frac = serial % 1;
  if (frac > 0.00001) {
    s += ` ${String(d.getUTCHours()).padStart(2, '0')}:${String(d.getUTCMinutes()).padStart(2, '0')}`;
  }
  return s;
}

export async function parseXlsx(buffer) {
  const files = await unzip(
    buffer,
    (n) => n === 'xl/sharedStrings.xml' || n === 'xl/styles.xml' || /^xl\/worksheets\/sheet1\.xml$/.test(n)
  );
  const sheetXml = files['xl/worksheets/sheet1.xml'];
  if (!sheetXml) throw new Error('No worksheet found');
  const parser = new DOMParser();

  const shared = [];
  if (files['xl/sharedStrings.xml']) {
    const ss = parser.parseFromString(files['xl/sharedStrings.xml'], 'application/xml');
    for (const si of ss.getElementsByTagName('si')) {
      shared.push(
        Array.from(si.getElementsByTagName('t'))
          .map((t) => t.textContent)
          .join('')
      );
    }
  }

  // Which cell styles are dates, so serial numbers can be shown as dates.
  const dateStyles = new Set();
  if (files['xl/styles.xml']) {
    const st = parser.parseFromString(files['xl/styles.xml'], 'application/xml');
    const custom = {};
    for (const nf of st.getElementsByTagName('numFmt'))
      custom[nf.getAttribute('numFmtId')] = nf.getAttribute('formatCode') || '';
    const xfs = st.getElementsByTagName('cellXfs')[0];
    if (xfs) {
      Array.from(xfs.getElementsByTagName('xf')).forEach((xf, i) => {
        const id = +xf.getAttribute('numFmtId');
        const code = custom[id] || '';
        if ((id >= 14 && id <= 22) || /[dy]/i.test(code.replace(/\[[^\]]*\]|"[^"]*"/g, ''))) dateStyles.add(i);
      });
    }
  }

  const sheet = parser.parseFromString(sheetXml, 'application/xml');
  const rows = [];
  for (const r of sheet.getElementsByTagName('row')) {
    const row = [];
    for (const c of r.getElementsByTagName('c')) {
      const i = colIndex(c.getAttribute('r') || 'A');
      const t = c.getAttribute('t');
      const s = +(c.getAttribute('s') || 0);
      const v = c.getElementsByTagName('v')[0]?.textContent ?? '';
      let val;
      if (t === 's') val = shared[+v] ?? '';
      else if (t === 'inlineStr')
        val = Array.from(c.getElementsByTagName('t'))
          .map((x) => x.textContent)
          .join('');
      else if (v !== '' && dateStyles.has(s) && !isNaN(+v)) val = excelDate(+v);
      else val = v;
      row[i] = val;
    }
    rows.push(Array.from(row, (x) => x ?? ''));
  }
  return rows.filter((r) => r.some((c) => String(c).trim()));
}

// Many banks' ".xls" downloads are really HTML tables.
export function parseHtmlTable(text) {
  const doc = new DOMParser().parseFromString(text, 'text/html');
  return Array.from(doc.querySelectorAll('tr'))
    .map((tr) => Array.from(tr.querySelectorAll('td,th'), (td) => td.textContent.replace(/\s+/g, ' ').trim()))
    .filter((r) => r.some((c) => c));
}
