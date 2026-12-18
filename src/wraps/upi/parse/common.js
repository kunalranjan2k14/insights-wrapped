// Turns rows of a bank or UPI app statement into transactions:
//   { date: Date, time: 'HH:MM' | null, amount: number, type: 'debit' | 'credit', narration: string }
//
// Two engines:
//   fromTable(rows) - when a header row names the columns (CSV, Excel exports)
//   fromLines(lines) - free text (PDFs, or tables whose header we can't read)

const MONTHS = {
  jan: 0,
  feb: 1,
  mar: 2,
  apr: 3,
  may: 4,
  jun: 5,
  jul: 6,
  aug: 7,
  sep: 8,
  sept: 8,
  oct: 9,
  nov: 10,
  dec: 11,
};

const MON = '(jan|feb|mar|apr|may|jun|jul|aug|sept?|oct|nov|dec)[a-z]*';

// Order matters: the first pattern that matches wins.
const DATE_PATTERNS = [
  // 2026-03-14
  { re: /\b(\d{4})-(\d{1,2})-(\d{1,2})\b/, f: (m) => [+m[1], +m[2] - 1, +m[3]] },
  // 14/03/2026, 14-03-26, 14.03.2026 (Indian statements are day first)
  { re: /\b(\d{1,2})[/.-](\d{1,2})[/.-](\d{2,4})\b/, f: (m) => [year(m[3]), +m[2] - 1, +m[1]] },
  // 19 DEC'25 (Paytm's statement period)
  {
    re: new RegExp(`\\b(\\d{1,2})[ -]${MON}[ ]?['’](\\d{2})\\b`, 'i'),
    f: (m) => [year(m[3]), MONTHS[m[2].toLowerCase()], +m[1]],
  },
  // 14-Mar-2026, 14 Mar 2026, 14 March, 2026
  {
    re: new RegExp(`\\b(\\d{1,2})[ -]${MON}[ ,-]+(\\d{2,4})\\b`, 'i'),
    f: (m) => [year(m[3]), MONTHS[m[2].toLowerCase()], +m[1]],
  },
  // Mar 14, 2026
  { re: new RegExp(`\\b${MON} (\\d{1,2}),? (\\d{4})\\b`, 'i'), f: (m) => [+m[3], MONTHS[m[1].toLowerCase()], +m[2]] },
];

function year(y) {
  const n = +y;
  return n < 100 ? 2000 + n : n;
}

export function findDate(text) {
  for (const { re, f } of DATE_PATTERNS) {
    const m = text.match(re);
    if (!m) continue;
    const [y, mo, d] = f(m);
    if (mo < 0 || mo > 11 || d < 1 || d > 31 || y < 2000 || y > 2100) continue;
    const date = new Date(y, mo, d);
    if (date.getDate() !== d) continue; // 31 Feb and the like
    return { date, match: m[0], index: m.index };
  }
  return null;
}

export function startsWithDate(text) {
  const hit = findDate(text);
  return !!hit && hit.index <= 2;
}

// "10:32", "10:32:05", "10:32 pm", "10.32 pm". A dot alone ("15.00") is money, not a time.
const TIME_COLON = /\b([01]?\d|2[0-3]):([0-5]\d)(?::[0-5]\d)?\s*(am|pm)?\b/i;
const TIME_DOT = /\b(0?\d|1[0-2])\.([0-5]\d)\s*(am|pm)\b/i;

export function findTime(text) {
  const m = text.match(TIME_COLON) || text.match(TIME_DOT);
  if (!m) return null;
  let h = +m[1];
  const ap = m[3] && m[3].toLowerCase();
  if (ap === 'pm' && h < 12) h += 12;
  if (ap === 'am' && h === 12) h = 0;
  return { time: `${String(h).padStart(2, '0')}:${m[2]}`, match: m[0] };
}

// An amount needs a currency mark, Indian/Western grouping commas or two decimals,
// so reference numbers (and bare numbers like 4.5) like 412345678901 are not read as money.
const AMOUNT_RE =
  /(?:(₹|rs\.?|inr)\s*)?(-?\d{1,3}(?:,\d{2,3})+(?:\.\d{1,2})?|-?\d+\.\d{1,2}|-?\d+)(?:\s*\((dr|cr)\)|\s+(dr|cr)\b)?/gi;

export function findAmounts(text) {
  const out = [];
  for (const m of text.matchAll(AMOUNT_RE)) {
    const raw = m[2];
    const marked = !!m[1] || raw.includes(',') || /\.\d{2}$/.test(raw);
    if (!marked) continue;
    const value = Math.abs(parseFloat(raw.replace(/,/g, '')));
    if (!isFinite(value)) continue;
    const side = (m[3] || m[4] || '').toLowerCase() || null;
    out.push({ value, side, match: m[0], index: m.index });
  }
  return out;
}

export function parseAmountCell(cell) {
  if (cell == null) return null;
  const s = String(cell).trim();
  if (!s || s === '-' || /^0+(\.0+)?$/.test(s)) return null;
  const n = parseFloat(s.replace(/[₹,\s]|rs\.?|inr/gi, ''));
  return isFinite(n) && n !== 0 ? Math.abs(n) : null;
}

const DEBIT_WORDS = /\b(debit(ed)?|dr|withdrawal|paid to|sent to|upi\/dr|purchase|pos|atm|wdl)\b/i;
const CREDIT_WORDS = /\b(credit(ed)?|cr|deposit|received from|refund|upi\/cr|cashback|salary|interest)\b/i;

function sideFromWords(text) {
  const d = DEBIT_WORDS.test(text);
  const c = CREDIT_WORDS.test(text);
  if (d && !c) return 'debit';
  if (c && !d) return 'credit';
  // "Paid to" / "Received from" are decisive in UPI app statements.
  if (/paid to|sent to/i.test(text)) return 'debit';
  if (/received from/i.test(text)) return 'credit';
  return null;
}

function cleanNarration(text, removals) {
  let s = text;
  for (const r of removals) if (r) s = s.replace(r, ' ');
  return s
    .replace(/\b(debit|credit|dr|cr)\b/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

// ---------- Free-text engine ----------

// Some UPI apps (Paytm) print each row's date as "18 Dec", without a year, and
// give the year once, in the statement period at the top ("19 DEC'25 - 18 DEC'26").
const DAY_MONTH = new RegExp(`^(\\d{1,2}) ${MON}\\b`, 'i');

function dayMonth(line) {
  if (findDate(line)) return null; // it has a year after all
  const m = line.match(DAY_MONTH);
  if (!m) return null;
  const d = +m[1];
  const mo = MONTHS[m[2].toLowerCase()];
  return d >= 1 && d <= 31 && mo != null ? { d, mo, match: m[0] } : null;
}

// The statement period: the first line near the top with two dates, "from - to".
function statementPeriod(lines) {
  for (const raw of lines.slice(0, 60)) {
    const a = findDate(raw);
    if (!a) continue;
    const b = findDate(raw.slice(a.index + a.match.length));
    if (b && b.date > a.date) return { from: a.date, to: b.date };
  }
  return null;
}

// Give year-less dates their year. Within the period when there is one; else
// newest first from today, a year back each time the months wrap around.
function yearFor({ d, mo }, period, prev) {
  if (period) {
    let y = period.to.getFullYear();
    if (new Date(y, mo, d) > period.to) y -= 1;
    return new Date(y, mo, d);
  }
  let y = (prev || new Date()).getFullYear();
  let date = new Date(y, mo, d);
  if (date > (prev || new Date())) date = new Date(--y, mo, d);
  return date;
}

const SELF_TRANSFER = /transferred to self|#\s*self transfer/i;

function fromDayMonthLines(lines) {
  const period = statementPeriod(lines);
  const rows = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    const dm = dayMonth(line);
    if (dm) {
      current = { dm, lines: [line.slice(dm.match.length)] };
      rows.push(current);
    } else if (current && !SKIP_LINE.test(line) && current.lines.length < 6) current.lines.push(line);
  }
  let prev = null;
  const parsed = [];
  for (const r of rows) {
    const date = yearFor(r.dm, period, prev);
    prev = date;
    let rest = r.lines.join(' ');
    const t = findTime(rest);
    if (t) rest = rest.replace(t.match, ' ');
    // Money moved between your own accounts is not spending; Paytm's own totals leave it out.
    if (SELF_TRANSFER.test(rest)) continue;
    const amounts = findAmounts(rest);
    if (!amounts.length) continue;
    // "- Rs.2,361" is money out, "+ Rs.500" money in.
    const sign = rest.match(/([+-])\s*(?:₹|rs\.?|inr)\s*\d/i);
    parsed.push({
      date,
      time: t ? t.time : null,
      // The amount column is signed ("- Rs.925"); a note can name other sums ("Automatic payment of ₹1850 setup").
      amounts: [
        amounts.find((a) => /[+-]\s*$/.test(rest.slice(Math.max(0, a.index - 3), a.index))) ||
          amounts.findLast((a) => /₹|rs|inr/i.test(a.match)) ||
          amounts[0],
      ],
      words: sign ? (sign[1] === '+' ? 'credit' : 'debit') : sideFromWords(rest),
      narration: cleanNarration(
        rest,
        amounts.map((a) => a.match)
      ),
    });
  }
  return resolveSides(parsed);
}

const SKIP_LINE =
  /opening balance|closing balance|statement (of|period|summary)|page \d+|generated on|account (no|number)|customer id|total (debit|credit)|balance b\/f|brought forward/i;

export function fromLines(lines) {
  // Rows dated "18 Dec" with no year (Paytm): a reader of their own.
  const full = lines.filter((l) => startsWithDate(l.trim())).length;
  const short = lines.filter((l) => dayMonth(l.replace(/\s+/g, ' ').trim())).length;
  if (short >= 3 && short > full * 2) return fromDayMonthLines(lines);

  // Group lines into blocks; a block starts at a line that begins with a date.
  const blocks = [];
  let current = null;
  for (const raw of lines) {
    const line = raw.replace(/\s+/g, ' ').trim();
    if (!line) continue;
    if (startsWithDate(line)) {
      current = [line];
      blocks.push(current);
    } else if (current && !SKIP_LINE.test(line)) {
      // Long statements wrap the narration onto the next lines.
      if (current.length < 6) current.push(line);
    }
  }

  const parsed = [];
  for (const block of blocks) {
    const text = block.join(' ');
    if (SKIP_LINE.test(block[0])) continue;
    const d = findDate(text);
    if (!d) continue;
    // Remove every date (value dates too) before looking for amounts.
    let rest = text;
    let other;
    while ((other = findDate(rest))) rest = rest.replace(other.match, ' ');
    const t = findTime(rest);
    if (t) rest = rest.replace(t.match, ' ');
    const amounts = findAmounts(rest);
    if (!amounts.length) continue;
    parsed.push({
      date: d.date,
      time: t ? t.time : null,
      amounts,
      words: sideFromWords(rest),
      narration: cleanNarration(
        rest,
        amounts.map((a) => a.match)
      ),
    });
  }
  return resolveSides(parsed);
}

// Decide which amount is the transaction and whether money went out or came in.
// With a running balance, the change in balance settles it; otherwise use the words.
function resolveSides(rows) {
  if (!rows.length) return [];
  const withBalance = rows.filter((r) => r.amounts.length >= 2).length / rows.length > 0.6;

  // Statements are oldest-first or newest-first; walk them oldest-first.
  const ordered = rows[0].date > rows[rows.length - 1].date ? [...rows].reverse() : rows;

  const out = [];
  let prevBalance = null;
  for (const r of ordered) {
    const marked = r.amounts.find((a) => a.side);
    let amount;
    let type = null;
    let balance = null;

    if (withBalance && r.amounts.length >= 2) {
      balance = r.amounts[r.amounts.length - 1].value;
      amount = r.amounts[r.amounts.length - 2].value;
      if (prevBalance != null) {
        const delta = Math.round((balance - prevBalance) * 100) / 100;
        if (Math.abs(Math.abs(delta) - amount) < 0.011) type = delta < 0 ? 'debit' : 'credit';
      }
    } else {
      amount = (marked || r.amounts[0]).value;
    }

    if (!type && marked) type = marked.side === 'cr' ? 'credit' : 'debit';
    if (!type) type = r.words || 'debit';
    if (balance != null) prevBalance = balance;
    if (!amount) continue;
    out.push({ date: r.date, time: r.time, amount, type, narration: r.narration });
  }
  return out;
}

// ---------- Table engine ----------

const H = {
  date: /^(txn |transaction |tran |posting )?date|^date/i,
  valueDate: /value/i,
  time: /^time$|txn time|transaction time/i,
  narration: /narration|description|particulars|remarks|details|transaction details|merchant|paid to/i,
  debit: /debit|withdrawal|^dr\b|amount out|paid out/i,
  credit: /credit|deposit|^cr\b|amount in|received/i,
  amount: /^amount|txn amount|transaction amount/i,
  type: /^type$|dr\s*\/\s*cr|cr\s*\/\s*dr|debit\s*\/\s*credit|txn type|transaction type/i,
  balance: /balance/i,
};

function mapHeader(row) {
  const cols = {};
  row.forEach((cell, i) => {
    const h = String(cell || '').trim();
    if (!h || h.length > 40) return;
    if (H.balance.test(h)) return;
    if (H.date.test(h) && !H.valueDate.test(h) && cols.date == null) cols.date = i;
    else if (H.time.test(h) && cols.time == null) cols.time = i;
    else if (H.type.test(h) && cols.type == null) cols.type = i;
    else if (H.debit.test(h) && cols.debit == null) cols.debit = i;
    else if (H.credit.test(h) && cols.credit == null) cols.credit = i;
    else if (H.amount.test(h) && cols.amount == null) cols.amount = i;
    else if (H.narration.test(h) && cols.narration == null) cols.narration = i;
  });
  const hasMoney = cols.debit != null || cols.amount != null;
  return cols.date != null && hasMoney ? cols : null;
}

export function fromTable(rows) {
  let headerAt = -1;
  let cols = null;
  for (let i = 0; i < Math.min(rows.length, 60); i++) {
    cols = mapHeader(rows[i]);
    if (cols) {
      headerAt = i;
      break;
    }
  }
  if (!cols) return fromLines(rows.map((r) => r.join('  ')));

  const out = [];
  for (const row of rows.slice(headerAt + 1)) {
    const d = findDate(String(row[cols.date] ?? ''));
    if (!d) continue;
    const t = findTime(String(cols.time != null ? row[cols.time] : row[cols.date]));
    const narration = cols.narration != null ? String(row[cols.narration] ?? '').trim() : row.join(' ');
    let amount = null;
    let type = null;
    const dr = cols.debit != null ? parseAmountCell(row[cols.debit]) : null;
    const cr = cols.credit != null ? parseAmountCell(row[cols.credit]) : null;
    if (dr) {
      amount = dr;
      type = 'debit';
    } else if (cr) {
      amount = cr;
      type = 'credit';
    } else if (cols.amount != null) {
      const rawAmt = String(row[cols.amount] ?? '');
      amount = parseAmountCell(rawAmt);
      const typeText = cols.type != null ? String(row[cols.type] ?? '') : rawAmt + ' ' + narration;
      type = sideFromWords(typeText) || (/^\s*-/.test(rawAmt) ? 'debit' : null) || 'debit';
    }
    if (!amount) continue;
    out.push({ date: d.date, time: t ? t.time : null, amount, type, narration });
  }
  return out;
}
