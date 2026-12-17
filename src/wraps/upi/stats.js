import { merchantOf } from './merchant.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CHAI_MAX = 30; // a "chai-sized" payment, in rupees

function dayKey(d) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function isLateNight(time) {
  if (!time) return false;
  const h = +time.slice(0, 2);
  return h >= 23 || h < 4;
}

export function computeStats(txns) {
  const enriched = txns.map((t) => ({ ...t, ...merchantOf(t.narration) }));
  const out = enriched.filter((t) => t.type === 'debit');
  const ins = enriched.filter((t) => t.type === 'credit');
  if (!out.length) return null;

  const first = enriched[0].date;
  const last = enriched[enriched.length - 1].date;
  const days = Math.max(1, Math.round((last - first) / 86400000) + 1);

  const sum = (arr) => arr.reduce((s, t) => s + t.amount, 0);
  const spent = sum(out);

  // Merchants, by number of payments (ties broken by money).
  const byMerchant = new Map();
  for (const t of out) {
    if (t.name === 'Other' || t.name === 'UPI payment') continue;
    const m = byMerchant.get(t.name) || { name: t.name, category: t.category, count: 0, amount: 0 };
    m.count++;
    m.amount += t.amount;
    byMerchant.set(t.name, m);
  }
  const merchants = [...byMerchant.values()];
  const topByCount = [...merchants].sort((a, b) => b.count - a.count || b.amount - a.amount).slice(0, 5);
  const topByAmount = [...merchants].sort((a, b) => b.amount - a.amount).slice(0, 5);

  const cat = (c) => out.filter((t) => t.category === c);
  const food = cat('food');
  const quick = cat('quick');
  const travel = cat('travel');

  const chaiSized = out.filter((t) => t.amount <= CHAI_MAX);
  const chaiShops = cat('chai');
  const chaiSpent = sum(chaiSized);

  const hasTimes = out.filter((t) => t.time).length / out.length > 0.6;
  const late = hasTimes ? out.filter((t) => isLateNight(t.time)) : [];
  const lateTop = (() => {
    const c = new Map();
    for (const t of late) c.set(t.name, (c.get(t.name) || 0) + 1);
    return [...c.entries()].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  })();

  const biggest = out.reduce((a, b) => (b.amount > a.amount ? b : a));
  const smallest = out.reduce((a, b) => (b.amount < a.amount ? b : a));

  const perDay = new Map();
  for (const t of out) {
    const k = dayKey(t.date);
    const d = perDay.get(k) || { date: t.date, count: 0, amount: 0, places: new Map() };
    d.count++;
    d.amount += t.amount;
    d.places.set(t.name, (d.places.get(t.name) || 0) + 1);
    perDay.set(k, d);
  }
  const busiestDay = [...perDay.values()].sort((a, b) => b.count - a.count || b.amount - a.amount)[0];

  const weekday = Array(7).fill(0);
  for (const t of out) weekday[t.date.getDay()] += t.amount;
  const topWeekday = WEEKDAYS[weekday.indexOf(Math.max(...weekday))];

  const months = new Map();
  for (const t of out) {
    const k = `${t.date.getFullYear()}-${t.date.getMonth()}`;
    months.set(k, (months.get(k) || 0) + t.amount);
  }
  const topMonthKey = [...months.entries()].sort((a, b) => b[1] - a[1])[0][0];
  const [ty, tm] = topMonthKey.split('-').map(Number);
  const topMonth = new Date(ty, tm, 1);

  // Every day with a payment, for the heatmap (tap a day to see where it went).
  const daily = [...perDay.values()].map((d) => ({
    date: d.date,
    count: d.count,
    places: [...d.places]
      .map(([name, count]) => ({ name, count }))
      .sort((a, b) => b.count - a.count || a.name.localeCompare(b.name)),
  }));

  // Payments by hour of day, for the money clock.
  const byHour = Array(24).fill(0);
  if (hasTimes) for (const t of out) if (t.time) byHour[+t.time.slice(0, 2)]++;
  const peakHour = hasTimes ? byHour.indexOf(Math.max(...byHour)) : null;

  // The race for #1: running payment counts per month for the top five.
  const raceMonths = [];
  for (
    let d = new Date(first.getFullYear(), first.getMonth(), 1);
    d <= last;
    d = new Date(d.getFullYear(), d.getMonth() + 1, 1)
  ) {
    raceMonths.push(d);
  }
  const monthIndex = (d) => (d.getFullYear() - first.getFullYear()) * 12 + d.getMonth() - first.getMonth();
  const race = {
    months: raceMonths,
    series: topByCount.map((m) => {
      const per = Array(raceMonths.length).fill(0);
      for (const t of out) if (t.name === m.name) per[monthIndex(t.date)]++;
      let run = 0;
      return { name: m.name, category: m.category, counts: per.map((c) => (run += c)) };
    }),
  };

  const stats = {
    from: first,
    to: last,
    days,
    payments: out.length,
    received: ins.length,
    receivedAmount: sum(ins),
    spent,
    perDay: spent / days,
    topByCount,
    topByAmount,
    uniqueMerchants: merchants.length,
    food: { count: food.length, amount: sum(food) },
    quick: { count: quick.length, amount: sum(quick) },
    travel: { count: travel.length, amount: sum(travel) },
    chai: { count: chaiSized.length, amount: chaiSpent, shops: chaiShops.length, max: CHAI_MAX },
    hasTimes,
    late: { count: late.length, share: late.length / out.length, top: lateTop },
    biggest,
    smallest,
    busiestDay,
    topWeekday,
    topMonth,
    daily,
    activeDays: perDay.size,
    byHour,
    peakHour,
    race,
  };
  stats.persona = persona(stats);
  return stats;
}

export const PERSONAS = [
  {
    id: 'midnight',
    test: (s) => s.hasTimes && s.late.share >= 0.12,
    name: 'The Midnight Spender',
    line: 'Your UPI PIN knows what 1 am looks like.',
  },
  {
    id: 'delivery',
    test: (s) => s.food.count / s.payments >= 0.15,
    name: 'The Delivery Devotee',
    line: 'Your kitchen is mostly decorative.',
  },
  {
    id: 'quick',
    test: (s) => s.quick.count / s.payments >= 0.12,
    name: 'The 10-Minute Maximalist',
    line: 'Why plan ahead when it arrives before the kettle boils?',
  },
  {
    id: 'tapri',
    test: (s) => s.chai.count / s.payments >= 0.3,
    name: 'The Tapri Loyalist',
    line: 'Small payments, big loyalty. The chai wala knows your order.',
  },
  {
    id: 'commuter',
    test: (s) => s.travel.count / s.payments >= 0.15,
    name: 'The Auto-Hailer',
    line: 'Always on the move, always "5 mins away".',
  },
  {
    id: 'explorer',
    test: (s) => s.uniqueMerchants >= 120,
    name: 'The Scan-Everything Explorer',
    line: 'New shop, new QR, no hesitation.',
  },
];

// Everyone who matches no rule above.
export const DEFAULT_PERSONA = {
  id: 'steady',
  name: 'The Steady Scanner',
  line: 'Consistent, sensible, and quietly running the economy.',
};

function persona(s) {
  return PERSONAS.find((p) => p.test(s)) || DEFAULT_PERSONA;
}
