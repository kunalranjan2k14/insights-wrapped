// A made-up year of payments for "Try with sample data". No real person's data.

function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// [narration, typical amount, spread, payments per week, hour range]
const HABITS = [
  ['UPI/DR/{ref}/RAGHU TEA STALL/YESB/q{n}@ybl/UPI', 15, 5, 6, [8, 19]],
  ['UPI/DR/{ref}/SRI SAI DARSHINI/ICIC/q{n}@ybl/UPI', 90, 40, 2, [8, 14]],
  ['UPI/DR/{ref}/SWIGGY/YESB/swiggy@ybl/Payment', 380, 160, 2.4, [12, 24]],
  ['UPI/DR/{ref}/ZOMATO LTD/HDFC/zomato@hdfcbank/Payment', 420, 180, 1.3, [13, 25]],
  ['UPI/DR/{ref}/BLINKIT/YESB/blinkit.payu@hdfcbank/UPI', 310, 150, 1.6, [9, 24]],
  ['UPI/DR/{ref}/ZEPTO/ICIC/zepto@ybl/UPI', 260, 120, 1, [8, 23]],
  ['UPI/DR/{ref}/RAPIDO/AXIS/rapido@axisbank/UPI', 95, 40, 2.2, [8, 22]],
  ['UPI/DR/{ref}/UBER INDIA/HDFC/uber@hdfcbank/UPI', 340, 140, 0.6, [7, 24]],
  ['UPI/DR/{ref}/BMRCL/SBIN/bmrcl@sbi/UPI', 60, 15, 2, [8, 20]],
  ['UPI/DR/{ref}/THIRD WAVE COFFEE/ICIC/twc@icici/UPI', 290, 60, 0.7, [9, 19]],
  ['UPI/DR/{ref}/LAKSHMI FRUITS AND VEG/KKBK/q{n}@ybl/UPI', 140, 60, 1, [17, 21]],
  ['UPI/DR/{ref}/AMAZON PAY/YESB/amazon@apl/UPI', 900, 700, 0.5, [10, 23]],
  ['UPI/DR/{ref}/MEDPLUS PHARMACY/ICIC/medplus@icici/UPI', 230, 120, 0.25, [10, 21]],
  ['UPI/DR/{ref}/BOOKMYSHOW/HDFC/bms@hdfcbank/UPI', 560, 200, 0.12, [11, 23]],
];

const MONTHLY = [
  ['UPI/DR/{ref}/AIRTEL/AXIS/airtel@axisbank/Recharge', 349, 2],
  ['UPI/DR/{ref}/BESCOM/SBIN/bescom@sbi/Bill', 1150, 9],
  ['UPI/DR/{ref}/SPOTIFY INDIA/HDFC/spotify@hdfcbank/Mandate', 139, 14],
  ['UPI/DR/{ref}/SRI LAKSHMI PG/KKBK/owner{n}@okhdfc/Rent', 14500, 3],
  ['NACH/DR/GROWW SIP/{ref}', 5000, 5],
];

export function sampleTransactions(year = 2026) {
  const r = rng(20261212);
  const out = [];
  const ref = () => String(Math.floor(r() * 9e11 + 1e11));
  const fill = (tpl) => tpl.replace('{ref}', ref()).replace('{n}', String(Math.floor(r() * 9e5)));
  const start = new Date(year, 0, 1);
  const end = new Date(year, 11, 31);
  const today = new Date();
  const stop = end < today ? end : new Date(today.getFullYear(), today.getMonth(), today.getDate());

  for (let d = new Date(start); d <= stop; d.setDate(d.getDate() + 1)) {
    const weekend = d.getDay() === 0 || d.getDay() === 6;
    for (const [tpl, amt, spread, perWeek, [h0, h1]] of HABITS) {
      let p = perWeek / 7;
      if (weekend && /SWIGGY|ZOMATO|BOOKMYSHOW|UBER/.test(tpl)) p *= 1.6;
      if (weekend && /BMRCL|TEA|DARSHINI/.test(tpl)) p *= 0.5;
      // Sometimes twice a day.
      for (let k = 0; k < 2; k++) {
        if (r() >= p) continue;
        const hour = Math.floor(h0 + r() * (h1 - h0)) % 24;
        const minute = Math.floor(r() * 60);
        const amount = Math.max(5, Math.round(amt + (r() - 0.5) * 2 * spread));
        out.push({
          date: new Date(d),
          time: `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`,
          amount,
          type: 'debit',
          narration: fill(tpl),
        });
        p /= 3;
      }
    }
    for (const [tpl, amt, day] of MONTHLY) {
      if (d.getDate() === day) {
        out.push({ date: new Date(d), time: '10:05', amount: amt, type: 'debit', narration: fill(tpl) });
      }
    }
    if (d.getDate() === 1) {
      out.push({
        date: new Date(d),
        time: '09:12',
        amount: 85000,
        type: 'credit',
        narration: 'NEFT/CR/SALARY/ACME TECH PVT LTD',
      });
    }
    if (r() < 0.04) {
      out.push({
        date: new Date(d),
        time: '20:40',
        amount: Math.round(200 + r() * 800),
        type: 'credit',
        narration: 'UPI/CR/' + ref() + '/Received from friend',
      });
    }
  }
  // One big purchase.
  out.push({
    date: new Date(year, 9, 18),
    time: '21:14',
    amount: 24999,
    type: 'debit',
    narration: 'UPI/DR/' + ref() + '/FLIPKART/YESB/flipkart@ybl/Big Billion Days',
  });
  out.sort((a, b) => a.date - b.date || a.time.localeCompare(b.time));
  return out;
}
