// Made-up spenders for tuning the personalities: a year of payments drawn from
// a mix of habits. All names are invented. Deterministic (seeded), so tests
// give the same answer every run.

const KINDS = {
  cab: { pay: ['Paid to UBER INDIA', 'Paid to RAPIDO', 'Paid to NAMMA METRO'], amt: [40, 400] },
  delivery: { pay: ['Paid to SWIGGY', 'Paid to ZOMATO'], amt: [150, 700] },
  quick: { pay: ['Paid to BLINKIT', 'Paid to ZEPTO', 'Paid to SWIGGY INSTAMART'], amt: [80, 900] },
  chai: { pay: ['Paid to RAMU TEA STALL', 'Paid to BABA CHAI POINT'], amt: [10, 30] },
  coffee: { pay: ['Paid to STARBUCKS', 'Paid to THIRD WAVE COFFEE', 'Paid to BLUE TOKAI'], amt: [180, 450] },
  shopping: { pay: ['Paid to AMAZON', 'Paid to MYNTRA', 'Paid to FLIPKART', 'Paid to ZUDIO'], amt: [300, 3000] },
  eatout: {
    pay: ['Paid to SAMPLE RESTAURANT', 'Paid to SAMPLE CAFE', 'Paid to SAMPLE DHABA', 'Paid to SAMPLE BAKERY'],
    amt: [120, 1500],
  },
  grocery: { pay: ['Paid to SAMPLE KIRANA STORE', 'Paid to SAMPLE PROVISIONS', 'Paid to DMART'], amt: [60, 1200] },
  fuel: { pay: ['Paid to SAMPLE PETROL PUMP', 'FASTag Recharge'], amt: [300, 2500] },
  trip: { pay: ['Paid to INDIGO', 'Paid to AIRBNB', 'Paid to SAMPLE RESORT', 'Paid to MAKEMYTRIP'], amt: [1500, 9000] },
  fun: { pay: ['Paid to PVR INOX', 'Paid to BOOKMYSHOW', 'Payment to NETFLIX'], amt: [150, 900] },
  bills: { pay: ['Paid to AIRTEL', 'Electricity bill', 'Paid to TATA PLAY'], amt: [200, 2500] },
  invest: { pay: ['Paid to ZERODHA', 'Paid to GROWW'], amt: [1000, 5000] },
  gully: { people: 90, amt: [20, 600] }, // the sabziwala, presswala, auto bhaiya
  friends: { people: 5, amt: [200, 2000] }, // two-way: they pay back
  shops: { shops: 200, amt: [50, 900] }, // many different small shops
};

// A plain person mixes a bit of everything.
export const ORDINARY = {
  cab: 1,
  delivery: 1,
  quick: 1,
  chai: 1,
  coffee: 0.4,
  shopping: 1,
  eatout: 1,
  grocery: 1.5,
  fuel: 0.4,
  trip: 0.15,
  fun: 0.4,
  bills: 0.6,
  invest: 0.1,
  gully: 2,
  friends: 0.6,
  shops: 1.5,
};

function rng(seed) {
  let x = seed >>> 0 || 1;
  return () => (x = (x * 1664525 + 1013904223) >>> 0) / 4294967296;
}

const FIRST = ['Ramesh', 'Suresh', 'Lakshmi', 'Mohan', 'Geeta', 'Raju', 'Anil', 'Sunita', 'Babu', 'Kavita'];
const LAST = ['Kumar', 'Devi', 'Singh', 'Gowda', 'Yadav', 'Naik', 'Das', 'Rao', 'Patil'];

// weights: { kind: weight }, payments: how many in the year.
// late / early: share of payments after 11 pm / before 8 am.
export function spender(weights, { payments = 700, late = 0.06, early = 0.04, weekend = 0.3, seed = 7 } = {}) {
  const r = rng(seed);
  const kinds = Object.entries(weights).filter(([, w]) => w > 0);
  const total = kinds.reduce((n, [, w]) => n + w, 0);
  const pick = () => {
    let x = r() * total;
    for (const [k, w] of kinds) if ((x -= w) <= 0) return k;
    return kinds[0][0];
  };
  const tx = [];
  // A few trips a year (more for a heavy traveller), each a handful of payments.
  const trips = Array.from({ length: 1 + Math.floor((weights.trip || 0) * 4) }, () => Math.floor(r() * 360));
  for (let i = 0; i < payments; i++) {
    const kind = pick();
    const K = KINDS[kind];
    // Weekend share: Saturday or Sunday with this chance, else a weekday.
    let day = Math.floor(r() * 365);
    if (kind === 'trip') day = trips[Math.floor(r() * trips.length)] + Math.floor(r() * 3); // payments cluster into trips
    const d = new Date(2026, 0, 1 + day);
    const wantWeekend = r() < weekend;
    while ((d.getDay() % 6 === 0) !== wantWeekend) d.setDate(d.getDate() + 1);
    const u = r();
    const h =
      u < late ? 23 + Math.floor(r() * 3) : u < late + early ? 6 + Math.floor(r() * 2) : 9 + Math.floor(r() * 13);
    const time = `${String(h % 24).padStart(2, '0')}:${String(Math.floor(r() * 60)).padStart(2, '0')}`;
    const amount = Math.round(K.amt[0] + r() * (K.amt[1] - K.amt[0]));
    let narration;
    if (K.pay) narration = K.pay[Math.floor(r() * K.pay.length)];
    else if (K.shops) narration = `Paid to SAMPLE SHOP ${Math.floor(r() * K.shops)} STORE`;
    else {
      const n = Math.floor(r() * K.people) + (kind === 'friends' ? 1000 : 0);
      narration = `Paid to ${FIRST[n % FIRST.length]} ${LAST[Math.floor(n / FIRST.length) % LAST.length]} ${kind === 'friends' ? 'F' : 'G'}${n}`;
    }
    tx.push({ date: d, time, amount, type: 'debit', narration });
    if (kind === 'friends' && r() < 0.5)
      tx.push({ date: d, time, amount, type: 'credit', narration: narration.replace('Paid to', 'Received from') });
  }
  // Monthly things: bills and (if any) investing land once a month.
  if (weights.bills)
    for (let m = 0; m < 12; m++)
      tx.push({ date: new Date(2026, m, 5), time: '10:00', amount: 599, type: 'debit', narration: 'Paid to AIRTEL' });
  return tx.sort((a, b) => a.date - b.date);
}

// One habit turned up on top of an ordinary mix.
export const heavy = (kind, by = 8, opts) => spender({ ...ORDINARY, [kind]: (ORDINARY[kind] || 0) + by }, opts);
