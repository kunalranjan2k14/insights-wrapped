// Unit tests for the statement parsers, merchant names and stats. Run with `npm test`.
// Each test fails loudly when the result is wrong; no browser needed.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fromLines, fromTable, findDate, findTime, findAmounts } from '../src/wraps/upi/parse/common.js';
import { parseCsv } from '../src/wraps/upi/parse/csv.js';
import { computeStats } from '../src/wraps/upi/stats.js';
import { sampleTransactions } from '../src/wraps/upi/sample.js';
import { merchantOf } from '../src/wraps/upi/merchant.js';
import { wrappedYear, escapeHtml } from '../src/core/format.js';
import { guessLine, buildCards, teaserLines } from '../src/wraps/upi/cards.js';
import { shareablePlace } from '../src/wraps/upi/share.js';

// Local calendar date as 'YYYY-MM-DD', so tests don't depend on the machine's timezone.
const ymd = (d) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const brief = (txns) => txns.map((t) => [ymd(t.date), t.time, t.amount, t.type]);

test('CSV bank export: debit/credit columns, quoted amounts with commas', () => {
  const csv = `Date,Narration,Chq./Ref.No.,Value Dt,Withdrawal Amt.,Deposit Amt.,Closing Balance
01/03/26,UPI-SWIGGY-swiggy@ybl-YESB0YBLUPI-606012345678-PAYMENT,0000606012345678,01/03/26,452.00,,12548.00
01/03/26,UPI-RAGHU TEA STALL-q123456@ybl-YESB0YBLUPI-606012345679-UPI,0000606012345679,01/03/26,15.00,,12533.00
02/03/26,NEFT CR-ACME TECH-SALARY,N123,02/03/26,,"85,000.00","97,533.00"
03/03/26,UPI-ZOMATO LTD-zomato@hdfcbank-HDFC0000001-606012345680-PAY,0000606012345680,03/03/26,"1,210.50",,"96,322.50"`;
  const txns = fromTable(parseCsv(csv));
  assert.deepEqual(brief(txns), [
    ['2026-03-01', null, 452, 'debit'],
    ['2026-03-01', null, 15, 'debit'],
    ['2026-03-02', null, 85000, 'credit'],
    ['2026-03-03', null, 1210.5, 'debit'],
  ]);
  assert.equal(txns[1].narration, 'UPI-RAGHU TEA STALL-q123456@ybl-YESB0YBLUPI-606012345679-UPI');
});

test('PDF-style bank lines: running balance decides debit vs credit, wrapped narration joins', () => {
  const lines = [
    'Txn Date  Value Date  Description  Ref No./Cheque No.  Debit  Credit  Balance',
    '1 Mar 2026  1 Mar 2026  TO TRANSFER-UPI/DR/606012345678/SWIGGY/YESB/swiggy@ybl/Payment  TRANSFER TO 4897  452.00   12,548.00',
    '2 Mar 2026  2 Mar 2026  BY TRANSFER-NEFT*ACME TECH*SALARY  TRANSFER FROM 1234   85,000.00  97,548.00',
    '3 Mar 2026  3 Mar 2026  TO TRANSFER-UPI/DR/606012345680/RAMESH',
    'TEA STALL/KKBK/q99@ybl/UPI  15.00   97,533.00',
  ];
  const txns = fromLines(lines);
  assert.deepEqual(brief(txns), [
    ['2026-03-01', null, 452, 'debit'],
    ['2026-03-02', null, 85000, 'credit'],
    ['2026-03-03', null, 15, 'debit'],
  ]);
  assert.match(txns[2].narration, /RAMESH TEA STALL/);
  assert.equal(merchantOf(txns[2].narration).name, 'Ramesh Tea Stall');
});

test('Newest-first statements are read in the right order', () => {
  const lines = [
    '03/03/2026  UPI/DR/1/RAPIDO/AXIS/rapido@axisbank  95.00  1,860.00',
    '02/03/2026  UPI/DR/2/SWIGGY/YESB/swiggy@ybl  45.00  1,955.00',
    '01/03/2026  NEFT CR SALARY  1,000.00  2,000.00',
  ];
  assert.deepEqual(brief(fromLines(lines)), [
    ['2026-03-01', null, 1000, 'credit'],
    ['2026-03-02', null, 45, 'debit'],
    ['2026-03-03', null, 95, 'debit'],
  ]);
});

test('UPI app statement: Paid to / Received from, times on the next line', () => {
  const lines = [
    'Date  Transaction Details  Type  Amount',
    'Dec 05, 2025  Paid to Swiggy  DEBIT  ₹452',
    '10:32 pm  Transaction ID T2512052232',
    'Dec 06, 2025  Received from Priya S  CREDIT  ₹1,200',
    '11:05 am',
    'Dec 07, 2025  Paid to Raghu Tea Stall  DEBIT  ₹15',
    '01:15 am',
  ];
  const txns = fromLines(lines);
  assert.deepEqual(brief(txns), [
    ['2025-12-05', '22:32', 452, 'debit'],
    ['2025-12-06', '11:05', 1200, 'credit'],
    ['2025-12-07', '01:15', 15, 'debit'],
  ]);
  assert.equal(merchantOf(txns[0].narration).name, 'Swiggy');
});

test('Paytm statement: rows dated "18 Dec" take their year from the statement period', () => {
  // Invented rows in the layout of a Paytm statement: newest first, no year on any row.
  const lines = [
    'Test Person',
    "Paytm Statement for  19 DEC'25 - 18 DEC'26  - Rs.3,397 + Rs.500",
    'Date &  Transaction Details  Notes & Tags  Your Account  Amount',
    '05 Feb  Paid to Chai Corner  Tag:  Demo Bank -  - Rs.40',
    '9:10 PM',
    'UPI ID: chai@okdemo',
    '# Food',
    '02 Jan  Automatic payment of ₹1850 setup for  Note: MandateExec  Demo Bank -  - Rs.925',
    '7:00 AM',
    'Page 1 of 2',
    'For any queries,',
    '01 Jan  Transferred to Self, Demo Bank  # Self Transfer  Demo Bank -  - Rs.20,000',
    '6:45 PM',
    '31 Dec  Received from Asha K  Demo Bank -  + Rs.500',
    '11:59 PM',
    '20 Dec  Paid to Zomato  Demo Bank -  - Rs.2,432',
    '1:05 PM',
  ];
  const txns = fromLines(lines);
  assert.deepEqual(brief(txns), [
    ['2025-12-20', '13:05', 2432, 'debit'],
    ['2025-12-31', '23:59', 500, 'credit'],
    ['2026-01-02', '07:00', 925, 'debit'],
    ['2026-02-05', '21:10', 40, 'debit'],
  ]);
  assert.equal(merchantOf(txns[0].narration).name, 'Zomato');
});

test('Dates: day first, several formats, impossible dates rejected', () => {
  const d = (s) => (findDate(s) ? ymd(findDate(s).date) : null);
  assert.equal(d('14/03/2026'), '2026-03-14');
  assert.equal(d('04/03/26'), '2026-03-04'); // 4 March, not 3 April
  assert.equal(d('2026-03-14'), '2026-03-14');
  assert.equal(d('14-Mar-2026'), '2026-03-14');
  assert.equal(d('14 September 2026'), '2026-09-14');
  assert.equal(d('Mar 14, 2026'), '2026-03-14');
  assert.equal(d('31/02/2026'), null);
  assert.equal(d('no date here'), null);
});

test('Times: 12/24 hour, and a money amount is not a time', () => {
  assert.equal(findTime('10:32 pm').time, '22:32');
  assert.equal(findTime('12:05 am').time, '00:05');
  assert.equal(findTime('12:05 pm').time, '12:05');
  assert.equal(findTime('23:59:01').time, '23:59');
  assert.equal(findTime('10.15 am').time, '10:15');
  assert.equal(findTime('paid 15.00'), null);
});

test('Amounts: reference numbers are not money, Dr/Cr marks are read', () => {
  const vals = (s) => findAmounts(s).map((a) => [a.value, a.side]);
  assert.deepEqual(vals('UPI 412345678901 paid'), []);
  assert.deepEqual(vals('₹452'), [[452, null]]);
  assert.deepEqual(vals('Rs. 1,20,000.50'), [[120000.5, null]]);
  assert.deepEqual(vals('452.00 Dr'), [[452, 'dr']]);
  assert.deepEqual(vals('1,200.00 (Cr)'), [[1200, 'cr']]);
});

test('CSV reader: quotes, escaped quotes, semicolons, blank lines', () => {
  assert.deepEqual(parseCsv('a;b\n"x;1";"say ""hi"""\n\n'), [
    ['a', 'b'],
    ['x;1', 'say "hi"'],
  ]);
});

test('Merchant names and categories', () => {
  const cases = [
    ['UPI/DR/412345678901/SRI SAI DARSHINI/ICIC/q1@ybl/UPI', 'Sri Sai Darshini', 'eatout'],
    ['POS 412345XXXXXX1234 DMART AVENUE', 'DMart', 'grocery'],
    ['UPI-RAJESH KUMAR-rajesh.k@okaxis-UTIB0001-123456789012-NA', 'Rajesh Kumar', 'other'],
    ['ATM WDL 12345 BANGALORE', 'ATM cash', 'cash'],
    ['UPI-SWIGGY-swiggy@ybl-YESB0YBLUPI-606012345678-PAYMENT', 'Swiggy', 'food'],
    ['UPI/DR/1/INSTAMART/YESB/x@ybl', 'Swiggy Instamart', 'quick'],
    ['Paid to Raghu Tea Stall', 'Raghu Tea Stall', 'chai'],
  ];
  for (const [narration, name, category] of cases) {
    const { name: n, category: c } = merchantOf(narration);
    assert.deepEqual({ name: n, category: c }, { name, category }, narration);
  }
});

test('Stats for the 2025 sample year', () => {
  const s = computeStats(sampleTransactions(2025));
  assert.equal(ymd(s.from), '2025-01-01');
  assert.equal(ymd(s.to), '2025-12-31');
  assert.equal(s.days, 365);
  assert.equal(s.payments, 2010);
  assert.equal(s.received, 44);
  assert.equal(s.spent, 709897);
  assert.deepEqual(
    s.topByCount.map((m) => [m.name, m.count]),
    [
      ['Raghu Tea Stall', 389],
      ['Swiggy', 252],
      ['Rapido', 207],
      ['Sri Sai Darshini', 160],
      ['Namma Metro', 157],
    ]
  );
  assert.equal(s.chai.count, 390);
  assert.equal(s.food.count, 396);
  assert.equal(s.late.count, 66);
  assert.equal(s.late.top, 'Zomato');
  assert.deepEqual([s.biggest.name, s.biggest.amount, ymd(s.biggest.date)], ['Flipkart', 24999, '2025-10-18']);
  assert.equal(ymd(s.topMonth), '2025-10-01');
  assert.equal(s.topWeekday, 'Saturday');
  assert.equal(s.persona.id, 'commuter');
});

test('Stats: no payments out means no story', () => {
  const credit = { date: new Date(2026, 0, 1), time: null, amount: 100, type: 'credit', narration: 'SALARY' };
  assert.equal(computeStats([credit]), null);
});

test('Personality: the strongest match wins, not the first in the list', () => {
  // His case: 13% of payments after 11 pm is close to the 15% bar, but food
  // orders are far past theirs, so he is a Delivery Devotee, with the night
  // owl as his second trait. (Filler payments are big, so not "gully" ones.)
  const txns = Array.from({ length: 100 }, (_, i) => ({
    date: new Date(2026, 0, 1 + (i % 28)),
    time: i < 13 ? '23:30' : '14:00',
    amount: i < 40 ? 300 : 1500,
    type: 'debit',
    narration:
      i < 40
        ? 'UPI/DR/1/SWIGGY/YESB/swiggy@ybl'
        : `UPI/DR/1/SHOP${String.fromCharCode(65 + (i % 26))} KUMAR/YESB/q@ybl`,
  }));
  const s = computeStats(txns);
  assert.equal(s.persona.id, 'delivery');
  assert.equal(s.trait, 'with night-owl tendencies');
  // Late night only, everything else ordinary: Midnight Spender.
  const late = txns.map((t, i) => ({
    ...t,
    time: i < 30 ? '01:30' : '14:00',
    narration: `UPI/DR/1/SHOP${String.fromCharCode(65 + (i % 26))} KUMAR/YESB/q@ybl`,
  }));
  assert.equal(computeStats(late).persona.id, 'midnight');
});

test('Badges: bars shrink with a shorter statement', () => {
  // 100 food orders in 4 months is a 300-a-year pace: Delivery Regular.
  const four = Array.from({ length: 100 }, (_, i) => ({
    date: new Date(2026, 3, 1 + Math.floor(i * 1.2)),
    time: '20:00',
    amount: 300,
    type: 'debit',
    narration: 'UPI/DR/1/SWIGGY/YESB/swiggy@ybl',
  }));
  const s = computeStats(four);
  assert.ok(
    s.badges.some((b) => b.id === 'delivery'),
    s.badgeList.find((b) => b.id === 'delivery').why
  );
  // The bar shown is the one for this statement, not a full year's.
  assert.match(s.badgeList.find((b) => b.id === 'delivery').why, /^\d+\+ food orders$/);
  assert.notEqual(s.badgeList.find((b) => b.id === 'delivery').why, '120+ food orders');
});

test('Wrapped year: last year until the end of March, then this year', () => {
  assert.equal(wrappedYear(new Date(2026, 11, 17)), 2026);
  assert.equal(wrappedYear(new Date(2027, 0, 1)), 2026);
  assert.equal(wrappedYear(new Date(2027, 2, 31)), 2026);
  assert.equal(wrappedYear(new Date(2027, 3, 1)), 2027);
});

test('Prediction verdict names both personalities, and never scores sample data', () => {
  const midnight = { id: 'midnight', name: 'The Midnight Spender' };
  assert.equal(guessLine(null, midnight, false), '');
  assert.match(guessLine('midnight', midnight, false), /You predicted The Midnight Spender/);
  assert.match(
    guessLine('steady', midnight, false),
    /You thought The Steady Scanner\. Your UPI says The Midnight Spender/
  );
  assert.match(guessLine('midnight', midnight, true), /sample data/);
  assert.doesNotMatch(guessLine('midnight', midnight, true), /predicted The/);
});

test('Share image never shows a person as "My #1": only shops and brands', () => {
  const pay = (narration, n) =>
    Array.from({ length: n }, (_, i) => ({
      date: new Date(2026, 0, 1 + i),
      time: null,
      amount: 50,
      type: 'debit',
      narration,
    }));
  const s = computeStats([
    ...pay('UPI-PRIYA SHARMA-priya.s@okaxis-UTIB0001-123456789012-NA', 30),
    ...pay('UPI/DR/1/SWIGGY/YESB/swiggy@ybl', 10),
  ]);
  assert.equal(s.topByCount[0].name, 'Priya Sharma');
  assert.equal(shareablePlace(s).name, 'Swiggy');
  const onlyPeople = computeStats(pay('UPI-PRIYA SHARMA-priya.s@okaxis-UTIB0001-123456789012-NA', 5));
  assert.equal(shareablePlace(onlyPeople), null);
});

test('Share image never names a chemist, clinic or hospital as "My #1"', () => {
  const pay = (narration, n) =>
    Array.from({ length: n }, (_, i) => ({
      date: new Date(2026, 0, 1 + i),
      time: null,
      amount: 50,
      type: 'debit',
      narration,
    }));
  for (const n of [
    'Paid to SHARMA MEDICALS',
    'Paid to CITY HOSPITAL',
    'Paid to APOLLO PHARMACY',
    'Paid to SMILE DENTAL CLINIC',
  ])
    assert.equal(merchantOf(n).shareable, false, n);
  assert.equal(merchantOf('Paid to SAMPLE KIRANA STORE').shareable, true);
  const s = computeStats([...pay('Paid to SHARMA MEDICALS', 30), ...pay('UPI/DR/1/SWIGGY/YESB/swiggy@ybl', 10)]);
  assert.equal(s.topByCount[0].name, 'Sharma Medicals');
  assert.equal(shareablePlace(s).name, 'Swiggy');
  const race = buildCards(s).find((c) => c.id === 'race' || c.id === 'top');
  assert.doesNotMatch(JSON.stringify(race.share), /sharma|medical/i);
});

test('Loading teaser lines come from the data and never mention money', () => {
  const s = computeStats(sampleTransactions(2025));
  const lines = teaserLines(s);
  assert.ok(lines.length >= 3);
  assert.match(lines[0], /2,010 payments/);
  for (const l of lines) assert.doesNotMatch(l, /₹|\brs\b|rupee/i);
});

test("Every card can be shared, never with money amounts or a person's name", () => {
  const s = computeStats(sampleTransactions(2025));
  const cards = buildCards(s);
  const byId = Object.fromEntries(cards.map((c) => [c.id, c]));
  for (const c of cards) if (!['persona', 'yours'].includes(c.id)) assert.ok(c.share, `${c.id} can be shared`);
  for (const c of cards) if (c.share) assert.doesNotMatch(Object.values(c.share).join(' '), /₹/);
  for (const c of cards) if (c.share) assert.ok(c.share.text, `${c.id} needs a WhatsApp message`);
  const person = Array.from({ length: 30 }, (_, i) => ({
    date: new Date(2026, 0, 1 + i),
    time: null,
    amount: 50,
    type: 'debit',
    narration: 'UPI-PRIYA SHARMA-priya.s@okaxis-UTIB0001-123456789012-NA',
  }));
  const top = buildCards(computeStats(person)).find((c) => c.id === 'top');
  assert.doesNotMatch(JSON.stringify(top.share), /priya/i);
});

test('Stage 3 data: day-by-day, by hour, and the race add up', () => {
  const s = computeStats(sampleTransactions(2025));
  assert.equal(
    s.daily.reduce((a, d) => a + d.count, 0),
    s.payments
  );
  assert.equal(s.activeDays, s.daily.length);
  assert.ok(s.hasTimes);
  assert.equal(
    s.byHour.reduce((a, b) => a + b, 0),
    s.payments
  );
  assert.equal(s.byHour[s.peakHour], Math.max(...s.byHour));
  assert.equal(s.race.months.length, 12);
  for (const [i, m] of s.topByCount.entries()) {
    const series = s.race.series[i];
    assert.equal(series.name, m.name);
    assert.equal(series.counts.at(-1), m.count);
    for (let k = 1; k < series.counts.length; k++) assert.ok(series.counts[k] >= series.counts[k - 1]);
  }
});

test('Stage 3 games: score, streak, this-or-that, hour labels', async () => {
  const { selfAwareness, longestStreak, versusPair, hourLabel } = await import('../src/wraps/upi/games.js');
  assert.equal(selfAwareness(1000, 1000), 100);
  assert.equal(selfAwareness(500, 1000), 50);
  assert.equal(selfAwareness(5000, 1000), 0);
  const d = (m, day) => ({ date: new Date(2026, m, day), count: 1 });
  assert.equal(longestStreak([d(0, 1), d(0, 2), d(0, 3), d(0, 5), d(1, 27), d(1, 28), d(2, 1)]), 3);
  assert.equal(longestStreak([]), 0);
  assert.equal(hourLabel(0), '12 am');
  assert.equal(hourLabel(13), '1 pm');
  const s = computeStats(sampleTransactions(2025));
  const pair = versusPair(s);
  assert.equal(pair.length, 2);
  assert.ok(pair[0][0] < pair[1][0], 'shown in alphabetical order');
  const tie = { chai: { count: 5 }, food: { count: 5 }, quick: { count: 0 }, travel: { count: 0 } };
  assert.equal(versusPair(tie), null);
});

test('mini games: decoys, quizzes, clock distance, small-statement guess', async () => {
  const g = await import('../src/wraps/upi/games.js');
  // A decoy is never the real number, for counts and for amounts.
  for (const n of [3, 4, 7, 10, 55, 120, 999]) assert.notEqual(g.decoy(n), n);
  assert.equal(g.twoFigures(48321), 48000);
  assert.equal(g.twoFigures(7), 7);
  assert.notEqual(g.decoy(48000, g.twoFigures), 48000);
  // Clock distance wraps round midnight.
  assert.equal(g.hoursApart(23, 1), 2);
  assert.equal(g.hoursApart(6, 18), 12);
  const s = computeStats(sampleTransactions(2025));
  // Busiest month: the right answer is among the choices and really is the busiest.
  const busy = g.busiestMonthQuiz(s);
  assert.ok(busy.labels.length >= 2);
  const perMonth = Array(12).fill(0);
  for (const d of s.daily) perMonth[d.date.getMonth()] += d.count;
  assert.equal(busy.top.count, Math.max(...perMonth));
  assert.equal(busy.labels[busy.answer], busy.topLabel);
  // Your #1: offered among others with fewer payments.
  const top = g.topQuiz(s);
  assert.equal(top.labels[top.answer], s.topByCount[0].name);
  assert.equal(new Set(top.labels).size, top.labels.length);
  // A tie for #1 means no quiz (there'd be two right answers).
  assert.equal(
    g.topQuiz({
      topByCount: [
        { name: 'A', count: 5 },
        { name: 'B', count: 5 },
      ],
    }),
    null
  );
  // Tiny statement: the slider can land exactly on the answer.
  const html = g.guessHtml({ payments: 3 });
  assert.match(html, /max="10"/);
  assert.match(html, /step="1"/);
});

test('heatmap numbers match the squares on a statement longer than a year', async () => {
  const g = await import('../src/wraps/upi/games.js');
  const daily = [];
  for (let i = 0; i < 800; i += 3) daily.push({ date: new Date(2024, 0, 1 + i), count: 1 });
  const s = { from: daily[0].date, to: daily.at(-1).date, daily, busiestDay: daily[0] };
  const w = g.heatmapWindow(s);
  assert.ok(w.longer);
  const lit = (g.heatmapHtml(s).match(/class="l[1-4]/g) || []).length;
  assert.equal(lit, w.daily.length);
});

test('a statement inside one month gets no race card', async () => {
  const one = sampleTransactions(2025).filter((t) => t.date.getMonth() === 5);
  const cards = buildCards(computeStats(one));
  assert.ok(!cards.some((c) => c.id === 'race'));
});

test('Stage 3 extras: per-day places, race overtakes, total self-awareness', async () => {
  const g = await import('../src/wraps/upi/games.js');
  const s = computeStats(sampleTransactions(2025));
  // Each day knows where the money went, busiest place first.
  const d = s.daily.find((x) => x.count >= 3);
  assert.ok(d.places.length >= 1);
  assert.equal(
    d.places.reduce((n, p) => n + p.count, 0),
    d.count
  );
  assert.ok(d.places.every((p, i, a) => i === 0 || a[i - 1].count >= p.count));
  // Overtakes: whenever the leader changes, by month.
  const race = {
    months: [new Date(2025, 0, 1), new Date(2025, 1, 1), new Date(2025, 2, 1)],
    series: [
      { name: 'A', counts: [5, 6, 7] },
      { name: 'B', counts: [1, 9, 20] },
    ],
  };
  assert.deepEqual(
    g.overtakes(race).map((o) => [o.k, o.who, o.over]),
    [[1, 'B', 'A']]
  );
  // Total self-awareness: the average of every game played.
  assert.equal(g.totalScore([100, 0, 50]), 50);
  assert.equal(g.totalScore([]), null);
});

test('this-or-that carries money for the second round', async () => {
  const { versusPair } = await import('../src/wraps/upi/games.js');
  const pair = versusPair(computeStats(sampleTransactions(2025)));
  assert.ok(pair.every((p) => typeof p[2] === 'number' && p[2] > 0));
});

test('Stage 4: subscriptions, biggest week, who owes whom, badges', async () => {
  const { BADGES } = await import('../src/wraps/upi/stats.js');
  const s = computeStats(sampleTransactions(2025));
  assert.equal(s.oneRupee, 1);
  assert.equal(s.doubleTaps, 1);
  assert.deepEqual(
    s.subs.map((x) => x.name),
    ['BESCOM', 'Airtel', 'Spotify']
  );
  // Biggest week: the one with the big Flipkart order, Monday to Sunday.
  assert.deepEqual([ymd(s.topWeek.from), ymd(s.topWeek.to)], ['2025-10-13', '2025-10-19']);
  assert.equal(s.topWeek.places[0].name, 'Flipkart');
  assert.ok(s.topWeek.times > 2);
  assert.equal(s.newYearsEve, 5);
  // Friends you both paid and got money from, most back-and-forth first.
  assert.equal(s.whom[0].name, 'Rahul S');
  assert.ok(s.whom.every((p) => p.paid > 0 && p.got > 0));
  // Badges: the sample's very busy year unlocks many, never all.
  assert.ok(s.badges.length >= 3 && s.badges.length < BADGES.length, `${s.badges.length} badges`);
  assert.equal(s.badgeList.length, BADGES.length);
  assert.ok(BADGES.length >= 20);
});

test('Stage 4: odd ones, streaks, biggest week on a tiny statement', () => {
  const t = (d, time, amount, narration) => ({ date: new Date(2026, 0, d), time, amount, type: 'debit', narration });
  const txns = [
    t(1, '10:00', 1, 'UPI/DR/1/RAHUL S/HDFC/r@okaxis/Test'),
    t(2, '13:41', 412, 'UPI/DR/2/SWIGGY/YESB/swiggy@ybl/P'),
    t(2, '13:42', 412, 'UPI/DR/3/SWIGGY/YESB/swiggy@ybl/P'),
    t(3, '09:00', 50, 'UPI/DR/4/RAGHU TEA STALL/YESB/q@ybl/P'),
    t(9, '09:00', 50, 'UPI/DR/5/RAGHU TEA STALL/YESB/q@ybl/P'),
  ];
  const s = computeStats(txns);
  assert.equal(s.oneRupee, 1);
  assert.equal(s.doubleTaps, 1);
  assert.equal(s.streak.longest, 3);
  assert.equal(s.subs.length, 0);
  assert.equal(ymd(s.topWeek.from), '2025-12-29', 'weeks start on Monday');
  assert.equal(s.topWeek.count, 4);
  assert.deepEqual(s.whom, []);
});

test('Stage 4: 15 personalities, a second trait, and roast or nice copy on every card', async () => {
  const { PERSONAS, DEFAULT_PERSONA } = await import('../src/wraps/upi/stats.js');
  const all = [...PERSONAS, DEFAULT_PERSONA];
  assert.equal(all.length, 20); // 15, plus 5 from the personas rework
  assert.equal(new Set(all.map((p) => p.id)).size, 20);
  assert.ok(all.every((p) => p.line && p.roast));
  assert.ok(PERSONAS.every((p) => /^with /.test(p.trait)));
  const s = computeStats(sampleTransactions(2025));
  assert.equal(s.persona.id, 'commuter');
  assert.match(s.trait, /^with /);
  const roast = buildCards(s, { mode: 'roast' });
  const nice = buildCards(s, { mode: 'nice' });
  for (const id of ['subs', 'week', 'streak', 'compare', 'whom', 'badges']) {
    assert.ok(
      roast.some((c) => c.id === id),
      `${id} card is in the story`
    );
  }
  for (const id of ['small', 'odd', 'festival']) assert.ok(!roast.some((c) => c.id === id), `${id} card was removed`);
  // The card's own sentences change, not just the extra tone line.
  const main = (html) => html.replace(/<p class="zing">[^<]*<\/p>/, '');
  // (Except "Your card", which is just the card and its buttons.)
  for (let i = 0; i < roast.length; i++) {
    if (roast[i].id === 'yours') continue;
    assert.notEqual(main(roast[i].html), main(nice[i].html), `${roast[i].id} changes its main text with the tone`);
  }
  assert.ok(roast.find((c) => c.id === 'persona').html.includes(escapeHtml(s.persona.roast)));
  assert.ok(nice.find((c) => c.id === 'persona').html.includes(escapeHtml(s.persona.line)));
});

test("Stage 4: share cards never carry money or a friend's name", () => {
  const s = computeStats(sampleTransactions(2025));
  const friends = s.whom.map((p) => p.name);
  for (const c of buildCards(s)) {
    if (!c.share) continue;
    const all = [c.share.kicker, c.share.big, c.share.line, c.share.text].join(' ');
    assert.doesNotMatch(all, /₹|\brs\b|rupee/i, `${c.id} share has no money`);
    for (const f of friends) assert.ok(!all.includes(f), `${c.id} share has no friend's name`);
  }
});

test('Stage 4: a streak still going at the end counts as current, else the longest', () => {
  const pay = (y, m, d) => ({
    date: new Date(y, m, d),
    time: '10:00',
    amount: 20,
    type: 'debit',
    narration: 'UPI/DR/1/RAGHU TEA STALL/YESB/q@ybl/P',
  });
  const days = (from, n) => Array.from({ length: n }, (_, i) => pay(2026, 0, from + i));
  const going = buildCards(computeStats([...days(1, 3), ...days(10, 9)])).find((c) => c.id === 'streak');
  assert.equal(going.share.big, '9 days');
  assert.match(going.share.text, /since 10 Jan/);
  const over = buildCards(computeStats([...days(1, 12), ...days(20, 2)])).find((c) => c.id === 'streak');
  assert.equal(over.share.big, '12 days');
  assert.match(over.share.text, /in a row/);
});

test('Stage 4: in other units, with the real count among the choices', () => {
  const s = computeStats(sampleTransactions(2025));
  const c = buildCards(s).find((x) => x.id === 'compare');
  const momos = Math.floor(s.spent / 120);
  assert.ok(
    c.html.includes(`${momos.toLocaleString('en-IN')}</button>`) ||
      c.html.includes(`>${momos.toLocaleString('en-IN')}<`)
  );
});

// What the independent Stage 4 review found.
const pay = (m, d, amount, narration, type = 'debit') => ({
  date: new Date(2026, m, d),
  time: '12:00',
  amount,
  type,
  narration,
});

test('Review: a local shop that refunds you is not a friend', () => {
  const txns = Array.from({ length: 60 }, (_, i) =>
    pay(i % 12, 1 + (i % 25), 500, `UPI/DR/${i}/GALAXY ELECTRICALS/ICIC/g@ybl/P`)
  );
  txns.push(pay(5, 3, 200, 'UPI/CR/9/GALAXY ELECTRICALS/ICIC/g@ybl/Refund', 'credit'));
  const s = computeStats(txns);
  assert.deepEqual(s.whom, []);
  assert.notEqual(s.persona.id, 'treasurer');
});

test("Review: a friend paid with 'chai' in the note never reaches a share", () => {
  const txns = Array.from({ length: 10 }, (_, i) => pay(i, 2, 20, `UPI/DR/${i}/RAHUL SHARMA/HDFC/r@okaxis/chai`));
  const s = computeStats(txns);
  for (const c of buildCards(s)) {
    if (!c.share) continue;
    const all = [c.share.kicker, c.share.big, c.share.line, c.share.text].join(' ');
    assert.ok(!/Rahul/i.test(all), `${c.id} share: ${all}`);
  }
});

test('Review: no badge name carries money', async () => {
  const { BADGES } = await import('../src/wraps/upi/stats.js');
  for (const b of BADGES) assert.doesNotMatch(b.name, /₹|\brs\b|rupee/i, b.name);
});

test('Review: subscriptions survive a price rise; a chai stall three times is not one', () => {
  const netflix = Array.from({ length: 12 }, (_, m) =>
    pay(m, 5, m < 6 ? 199 : 249, `UPI/DR/${m}/NETFLIX/HDFC/netflix@hdfcbank/M`)
  );
  const tapri = [0, 1, 2].map((m) => pay(m, 9, 10, `UPI/DR/${m}/RAMU TEA/YESB/q@ybl/P`));
  const s = computeStats([...netflix, ...tapri]);
  assert.deepEqual(
    s.subs.map((x) => x.name),
    ['Netflix']
  );
});

test('Review: who-owes-whom asks no question when two friends tie', () => {
  const txns = [];
  for (const [name, n] of [
    ['AMIT P', 3],
    ['BOBBY Q', 2],
  ]) {
    for (let i = 0; i < n; i++) txns.push(pay(i, 4, 300, `UPI/DR/10${i}/${name}/HDFC/a@okaxis/Dinner`));
    txns.push(pay(6, 4, 300, `UPI/CR/200/${name}/HDFC/a@okaxis/Back`, 'credit'));
  }
  const s = computeStats(txns);
  assert.equal(s.whom.length, 2);
  const card = buildCards(s).find((c) => c.id === 'whom');
  assert.ok(!card.html.includes('class="quiz'), 'no quiz on a tie');
});

test('His call: the race is the #1 card; a one-month statement still gets #1', () => {
  const s = computeStats(sampleTransactions(2025));
  const cards = buildCards(s);
  assert.ok(cards.some((c) => c.id === 'race'));
  assert.ok(!cards.some((c) => c.id === 'top'), 'no separate #1 card when there is a race');
  const race = cards.find((c) => c.id === 'race');
  assert.match(race.html, /How many times did you pay Raghu Tea Stall/);
  const june = buildCards(computeStats(sampleTransactions(2025).filter((t) => t.date.getMonth() === 5)));
  assert.ok(june.some((c) => c.id === 'top') && !june.some((c) => c.id === 'race'));
});

test('His call: pick your streak from four lengths, nothing gives it away', () => {
  const s = computeStats(sampleTransactions(2025));
  const c = buildCards(s).find((x) => x.id === 'streak');
  const opts = [...c.html.matchAll(/<button>([^<]+)<\/button>/g)].map((m) => m[1]);
  assert.equal(opts.length, 4);
  assert.equal(new Set(opts).size, 4);
  assert.ok(opts.includes('365 days'));
  // The date sentence stays hidden until you answer.
  assert.match(c.html, /<p class="lead" data-after-quiz hidden>/);
});

test('His report: the share card keeps 4 boxes and nothing overlaps', async () => {
  const { shareLayout, shareTiles, monthlyCounts, FOOTER, TILE_H } = await import('../src/wraps/upi/share.js');
  for (const name of [1, 2]) {
    for (const roast of [1, 2, 3]) {
      const L = shareLayout(name, roast);
      assert.ok(L.tilesTop >= L.bubbleEnd + 20, `tiles under the roast (${name}, ${roast})`);
      assert.ok(L.gap >= 30, `room between tiles, chart, badges, footer (${name}, ${roast}): ${L.gap}`);
      assert.ok(L.chart - 32 >= L.tilesEnd + 8 + 20, 'chart under the tiles');
      assert.ok(L.badges + 128 + 5 < FOOTER, 'badges above "Make yours"');
    }
  }
  // Post size (4:5): no chart, still no overlaps.
  for (const name of [1, 2])
    for (const roast of [1, 2, 3]) {
      const P = shareLayout(name, roast, 'post');
      assert.equal(P.chart, null);
      assert.ok(P.tilesTop >= P.bubbleEnd + 20 && P.gap >= 24, `post (${name}, ${roast}): gap ${P.gap}`);
      assert.ok(P.th >= 150, `post tiles readable (${name}, ${roast}): ${P.th}`);
      assert.ok(P.badges + 128 + 5 < P.footer, `post badges above "Make yours" (${name}, ${roast})`);
    }
  assert.ok(TILE_H >= 150);
  assert.ok(shareLayout(2, 3).th >= 160, 'tiles stay big enough to read');
  const s = computeStats(sampleTransactions(2025));
  assert.equal(shareTiles(s).length, 4);
  assert.equal(monthlyCounts(s).length, 12);
  assert.equal(
    monthlyCounts(s).reduce((a, m) => a + m.count, 0),
    s.payments
  );
  // A one-month statement: still 4 tiles.
  const june = computeStats(sampleTransactions(2025).filter((t) => t.date.getMonth() === 5));
  assert.equal(shareTiles(june).length, 4);
  // No money on the tiles.
  assert.doesNotMatch(JSON.stringify(shareTiles(s)), /₹/);
});

test('His call: "Your usual" is gone (it repeated the race for #1)', () => {
  assert.ok(!buildCards(computeStats(sampleTransactions(2025))).some((c) => c.id === 'usual'));
});

test('His call: a sound and a vibration for every interaction, sound on by default', async () => {
  const fx = await import('../src/core/fx.js');
  assert.equal(fx.isSoundOn(), true);
  const { readFileSync } = await import('node:fs');
  const used = new Set();
  for (const f of ['src/core/story.js', 'src/core/fx.js', 'src/wraps/upi/games.js', 'src/wraps/upi/index.js']) {
    const src = readFileSync(new URL(`../${f}`, import.meta.url), 'utf8');
    for (const m of src.matchAll(/feel\('([a-z]+)'\)/g)) used.add(m[1]);
    for (const m of src.matchAll(
      /'(right|close|wrong|rewind|open|shut|next|back|start|roast|nice|send|shutter|land|takeoff)'/g
    ))
      used.add(m[1]);
  }
  for (const k of used) {
    assert.ok(fx.SOUNDS[k], `a sound for "${k}"`);
    assert.ok(fx.BUZZ[k], `a vibration for "${k}"`);
  }
  // Right, wrong and close each sound and feel different.
  assert.notDeepEqual(fx.BUZZ.right, fx.BUZZ.wrong);
  assert.notEqual(fx.SOUNDS.right, fx.SOUNDS.wrong);
  assert.ok(used.size >= 18, `${used.size} kinds in use`);
});

test('His report: sound levels. Every sound has a loudness tier and a measured level', async () => {
  const fx = await import('../src/core/fx.js');
  const all = Object.values(fx.TIERS).flat();
  assert.equal(new Set(all).size, all.length, 'no sound in two tiers');
  assert.deepEqual([...all].sort(), Object.keys(fx.SOUNDS).sort(), 'every sound is in a tier');
  for (const k of Object.keys(fx.SOUNDS)) assert.ok(fx.LEVELS[k] > 0, `${k} has a measured level`);
  // Background sits under feedback, which sits under the big moments.
  const t = fx.TARGET_DB;
  assert.ok(t.background < t.feedback && t.feedback < t.moment);
});

test('His call: what goes out with every share and WhatsApp message', async () => {
  const { cardMessage, finalMessage } = await import('../src/wraps/upi/share.js');
  const s = computeStats(sampleTransactions(2025));
  const friends = /rahul|priya|ankit|sneha|vikram/i;
  for (const mode of ['roast', 'nice']) {
    const cards = buildCards(s, { mode });
    for (const c of cards.filter((x) => x.share)) {
      const msg = cardMessage(c.share);
      assert.doesNotMatch(msg, /₹|\brs\.?\s?\d/i, `${c.id}: no money`);
      assert.doesNotMatch(msg, friends, `${c.id}: no friends' names`);
      assert.match(msg, /What's yours\? → https:\/\/\S+ #UPIWrapped$/, `${c.id}: asks back, links`);
      assert.ok(c.share.icon && c.share.bg && c.share.persona, `${c.id}: image has icon, colours, personality`);
      if (c.share.zing) assert.ok(msg.includes(c.share.zing), `${c.id}: carries the verdict`);
    }
    const fin = finalMessage(s, mode);
    assert.ok(fin.includes(s.persona.name) && fin.includes(mode === 'roast' ? s.persona.roast : s.persona.line));
    assert.doesNotMatch(fin, /₹/);
    assert.doesNotMatch(fin, friends);
    assert.match(fin, /#UPIWrapped$/);
  }
  // The verdict follows the tone they picked.
  const chai = (mode) => buildCards(s, { mode }).find((c) => c.id === 'chai').share.zing;
  assert.notEqual(chai('roast'), chai('nice'));
});

test('His call: a pasted link shows a big preview image, title and description', async () => {
  const { readFileSync } = await import('node:fs');
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const tag of ['og:title', 'og:description', 'og:image', 'twitter:card', 'twitter:image'])
    assert.match(html, new RegExp(`(property|name)="${tag}"`), tag);
  assert.match(html, /twitter:card" content="summary_large_image"/);
  const png = readFileSync(new URL('../public/og.png', import.meta.url));
  assert.equal(png.readUInt32BE(16), 1200);
  assert.equal(png.readUInt32BE(20), 630);
});

test('Stage 5: pick your 4 boxes', async () => {
  const { shareTileOptions, shareTiles, defaultTileIds } = await import('../src/wraps/upi/share.js');
  const s = computeStats(sampleTransactions(2025));
  const opts = shareTileOptions(s);
  assert.ok(opts.length >= 8, 'plenty to choose from');
  assert.doesNotMatch(JSON.stringify(opts), /₹|rahul|priya|ankit|sneha|vikram/i);
  assert.equal(defaultTileIds(s).length, 4);
  assert.deepEqual(
    shareTiles(s, ['chai', 'late', 'peak', 'badges']).map((t) => t[0]),
    ['Chai index', 'After 11 pm', 'Peak hour', 'Badges']
  );
  // Unknown or too few: filled up from the defaults, always 4.
  assert.equal(shareTiles(s, ['nope', 'chai']).length, 4);
  // A statement without times offers no time boxes.
  const noTimes = computeStats(sampleTransactions(2025).map((t) => ({ ...t, hasTime: false })));
  if (!noTimes.hasTimes) assert.ok(!shareTileOptions(noTimes).some((t) => ['late', 'peak'].includes(t.id)));
});

test('Stage 5: Post on X text fits, challenge link carries only the personality', async () => {
  const { xMessage, finalMessage, challengeMessage, challengeLink, friendFromHash } =
    await import('../src/wraps/upi/share.js');
  const { PERSONAS, DEFAULT_PERSONA } = await import('../src/wraps/upi/stats.js');
  const s = computeStats(sampleTransactions(2025));
  for (const p of [...PERSONAS, DEFAULT_PERSONA])
    for (const mode of ['roast', 'nice']) {
      const t = xMessage({ ...s, persona: p }, mode);
      const counted = t.replace(/https:\/\/\S+/, 'x'.repeat(23)).length;
      assert.ok(counted <= 280, `${p.id} ${mode}: ${counted}`);
      assert.ok(t.includes(p.name));
      assert.doesNotMatch(t, /""/, `${p.id} ${mode}: no doubled quote marks`);
      assert.doesNotMatch(finalMessage({ ...s, persona: p }, mode), /""/);
    }
  assert.match(challengeLink(s), new RegExp(`/\\?ref=challenge#vs=${s.persona.id}$`));
  assert.doesNotMatch(challengeMessage(s), /₹|\d{3,}/, 'no amounts or counts');
  assert.equal(friendFromHash(`#vs=${s.persona.id}`).id, s.persona.id);
  assert.equal(friendFromHash('#vs=steady').id, 'steady');
  assert.equal(friendFromHash('#vs=<script>'), null);
  assert.equal(friendFromHash(''), null);
  // The friend's personality shows on your personality card.
  const friend = PERSONAS.find((p) => p.id !== s.persona.id);
  const card = buildCards(s, { friend }).find((c) => c.id === 'persona');
  assert.ok(card.html.includes(`Your friend got ${friend.name}`));
  assert.ok(
    !buildCards(s)
      .find((c) => c.id === 'persona')
      .html.includes('Your friend')
  );
});

test('His real statement: amounts with one decimal keep their paise (₹44.5, not ₹44)', () => {
  // Made-up lines in the PhonePe PDF layout.
  const lines = [
    'Sept 26, 2026  Paid to SAMPLE CAFE  DEBIT  ₹44.5',
    '08:10 pm  Transaction ID T0000000000000000000001',
    'Sept 25, 2026  Paid to SAMPLE STORE  DEBIT  ₹890.4',
    '01:05 pm  Transaction ID T0000000000000000000002',
    'Sept 24, 2026  Paid to SAMPLE MART  DEBIT  ₹1,336.9',
    '11:00 am  Transaction ID T0000000000000000000003',
  ];
  assert.deepEqual(
    fromLines(lines).map((t) => t.amount),
    [1336.9, 890.4, 44.5]
  );
  assert.deepEqual(
    findAmounts('₹44.5').map((a) => a.value),
    [44.5]
  );
  // Still not money: a bare number with one decimal, like a version or a rating.
  assert.deepEqual(findAmounts('rated 4.5 stars'), []);
});

test('His real statement: payee names come out clean', () => {
  // Made-up payees in the PhonePe PDF layout, where the next line runs on.
  const name = (n) => merchantOf(n).name;
  assert.equal(
    name('Paid to SAMPLE SOLUTIONS PRIVATE LIMITED Transaction ID T2605131858083628387687'),
    'Sample Solutions'
  );
  assert.equal(name('Paid to ACME HEALTH CARE PRIVATE LIMITED UTR No. 547404519634'), 'Acme Health Care');
  assert.equal(
    name('Payment to SAMPLE20MEDIA20ENTERPRISES20LIMIT Transaction ID OLEX1'),
    'Sample Media Enterprises Limit'
  );
  assert.equal(name('Paid to MC DONALDS'), "McDonald's");
  for (const [n, cat] of [
    ['Paid to PVR INOX LIMITED', 'fun'],
    ['Paid to CINEPOLIS INDIA', 'fun'],
    ['Paid to SUBWAY', 'eatout'],
    ['Paid to AIRBNB', 'trip'],
    ['Paid to WESTSIDE', 'shopping'],
    ['Paid to TATA PLAY', 'bills'],
    ['Payment to PRIME VIDEO RENTALS', 'fun'],
  ])
    assert.equal(merchantOf(n).category, cat, n);
  // A loan instalment is a loan: never a shop on a share card, never a person.
  const loan = merchantOf('Loan Installment Paid 000000XX00000000 Transaction ID NB1');
  assert.equal(loan.name, 'Loan EMI');
  assert.equal(loan.category, 'loan');
  assert.equal(loan.shop, false);
});

test('His real statement: two plans from one company are two subscriptions, a loan is none', () => {
  const tx = [];
  for (let m = 3; m < 12; m++) {
    const d = new Date(2026, m, 16);
    tx.push({ date: d, time: '13:20', amount: 99, type: 'debit', narration: 'Payment to SAMPLE MEDIA SERVICES' });
    tx.push({ date: d, time: '13:22', amount: 365, type: 'debit', narration: 'Payment to SAMPLE MEDIA SERVICES' });
    tx.push({
      date: new Date(2026, m, 20),
      time: '10:05',
      amount: 2500,
      type: 'debit',
      narration: 'Loan Installment Paid 0000XX0000',
    });
    tx.push({
      date: new Date(2026, m, 5),
      time: '09:00',
      amount: 50,
      type: 'debit',
      narration: 'Paid to RAMESH TEA STALL',
    });
    tx.push({
      date: new Date(2026, m, 6),
      time: '09:00',
      amount: 50,
      type: 'debit',
      narration: 'Paid to RAMESH TEA STALL',
    });
  }
  const s = computeStats(tx);
  assert.deepEqual(
    s.subs.map((x) => x.price).sort((a, b) => a - b),
    [99, 365]
  );
  assert.ok(!s.subs.some((x) => /loan/i.test(x.name)), 'no loan in subscriptions');
});

test('Personas rework: trips, fuel, groceries and health are told apart', () => {
  const cat = (n) => merchantOf(n).category;
  assert.equal(cat('Paid to SAMPLE RESORT AND SPA'), 'trip');
  assert.equal(cat('Paid to SAMPLE GUEST HOUSE'), 'trip');
  assert.equal(cat('Paid to INTERGLOBE AVIATION'), 'trip');
  assert.equal(cat('Paid to SAMPLE FLIGHTS VIA MAKEMYTRIP'), 'trip');
  assert.equal(cat('Paid to SAMPLE SERVICE STATION'), 'fuel');
  assert.equal(cat('FASTag Recharge'), 'fuel');
  assert.equal(cat('Paid to SAMPLE KIRANA STORE'), 'grocery');
  assert.equal(cat('Paid to SAMPLE MEDICALS'), 'health');
  assert.equal(cat('Paid to UBER INDIA'), 'travel', 'cabs stay everyday travel');
  assert.equal(cat('Paid to SAMPLE HOTEL'), 'eatout', 'in India a "hotel" is usually a restaurant');
  assert.equal(merchantOf('Paid to SAMPLE KIRANA STORE').shop, true);
});

test('Personas rework: each made-up habit gets its own personality', async () => {
  const { spender, heavy, ORDINARY } = await import('./profiles.mjs');
  const cases = {
    steady: () => spender(ORDINARY),
    midnight: () => spender(ORDINARY, { late: 0.22 }),
    early: () => spender(ORDINARY, { early: 0.25 }),
    weekend: () => spender(ORDINARY, { weekend: 0.75 }),
    delivery: () => heavy('delivery'),
    quick: () => heavy('quick'),
    tapri: () => heavy('chai'),
    commuter: () => heavy('cab'),
    cafe: () => heavy('coffee', 3),
    shopper: () => heavy('shopping', 5),
    eatout: () => heavy('eatout'),
    treasurer: () => heavy('friends', 6),
    investor: () => heavy('invest', 2),
    explorer: () => heavy('shops', 12),
    gully: () => heavy('gully', 12),
    jetsetter: () => heavy('trip', 1.5),
    movies: () => heavy('fun', 3),
    kirana: () => heavy('grocery', 8),
    petrol: () => heavy('fuel', 3),
  };
  for (const [want, make] of Object.entries(cases)) assert.equal(computeStats(make()).persona.id, want, want);
});

test('Personas rework: no personality takes over a crowd of different people', async () => {
  const { spender, ORDINARY } = await import('./profiles.mjs');
  const kinds = Object.keys(ORDINARY);
  const counts = {};
  const N = 300;
  for (let seed = 1; seed <= N; seed++) {
    const r = (k) => {
      const x = Math.sin(seed * 7919 + k * 13.7) * 10000;
      return x - Math.floor(x);
    };
    // Everyone a bit different, with one habit that stands out.
    const w = Object.fromEntries(Object.entries(ORDINARY).map(([k, v], i) => [k, v * (0.4 + 1.2 * r(i))]));
    w[kinds[Math.floor(r(99) * kinds.length)]] *= 2 + 3 * r(98);
    const opts = { seed, late: 0.02 + 0.1 * r(50), early: 0.02 + 0.08 * r(51), weekend: 0.24 + 0.16 * r(52) };
    const id = computeStats(spender(w, { ...opts, payments: 300 + Math.floor(600 * r(53)) })).persona.id;
    counts[id] = (counts[id] || 0) + 1;
  }
  const { steady = 0, ...rest } = counts;
  assert.ok(steady <= N * 0.35, `Steady Scanner for at most a third: ${steady}`);
  for (const [id, n] of Object.entries(rest)) assert.ok(n <= N * 0.15, `${id} for at most 15%: ${n}`);
  assert.ok(Object.keys(rest).length >= 12, `plenty of variety: ${JSON.stringify(counts)}`);
});

test('Anonymous counts: only fixed event names, never anything from a statement', async () => {
  const { countUrl, isEventName } = await import('../src/core/track.js');
  const { cardMessage, finalMessage, xMessage, siteLink } = await import('../src/wraps/upi/share.js');
  const { PERSONAS, DEFAULT_PERSONA } = await import('../src/wraps/upi/stats.js');
  for (const p of [...PERSONAS, DEFAULT_PERSONA]) assert.ok(isEventName(`upi/persona/${p.id}`), p.id);
  for (const bad of ['upi/₹500', 'Priya Sharma', 'upi/persona/<x>', 'a b', '', 'x'.repeat(61)])
    assert.equal(isEventName(bad), false, bad);
  assert.equal(countUrl({ path: 'upi/₹500', event: true }), null);
  const u = new URL(countUrl({ path: 'upi/finished', event: true }));
  assert.equal(u.origin, 'https://kunalranjan.goatcounter.com');
  assert.equal(u.searchParams.get('p'), 'upi/finished');
  assert.equal(u.searchParams.get('e'), 'true');
  assert.deepEqual([...u.searchParams.keys()].sort(), ['e', 'p', 'rnd']);
  // Shared links say where they were shared, so the dashboard shows which shares bring people.
  const s = computeStats(sampleTransactions(2025));
  assert.match(finalMessage(s, 'roast', 'wa'), /\?ref=wa /);
  assert.match(xMessage(s), /\?ref=x /);
  assert.match(cardMessage({ text: 'Hi' }, 'wa'), /\?ref=wa /);
  assert.equal(siteLink('share'), 'https://kunalranjan2k14.github.io/insights-wrapped/?ref=share');
});
