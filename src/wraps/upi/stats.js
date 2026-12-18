import { merchantOf } from './merchant.js';

const WEEKDAYS = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
const CHAI_MAX = 30; // a "chai-sized" payment, in rupees
const SMALL_MAX = 50; // "it's only fifty rupees"

function dayKey(d) {
  return `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

function isLateNight(time) {
  if (!time) return false;
  const h = +time.slice(0, 2);
  return h >= 23 || h < 4;
}

const GULLY_MAX = 1000; // a local, everyday payment, not rent or a big transfer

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
    const m = byMerchant.get(t.name) || {
      name: t.name,
      category: t.category,
      shop: t.shop,
      shareable: t.shareable,
      count: 0,
      amount: 0,
    };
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
      return {
        name: m.name,
        category: m.category,
        shop: m.shop,
        shareable: m.shareable,
        counts: per.map((c) => (run += c)),
      };
    }),
  };

  // Stage 4: the extra cards, badges and personalities.
  const named = (t) => t.name !== 'Other' && t.name !== 'UPI payment';

  // Streaks: the longest run of days with a payment, and the run still going at the end.
  const dayList = [...perDay.values()]
    .map((d) => new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()))
    .sort((a, b) => a - b);
  const streak = { longest: 0, longestFrom: null, longestTo: null, current: 0, currentFrom: null };
  let runFrom = dayList[0];
  let run = 0;
  dayList.forEach((d, i) => {
    run = i && Math.round((d - dayList[i - 1]) / 86400000) === 1 ? run + 1 : 1;
    if (run === 1) runFrom = d;
    if (run > streak.longest) Object.assign(streak, { longest: run, longestFrom: runFrom, longestTo: d });
  });
  streak.current = run;
  streak.currentFrom = runFrom;

  // Odd ones: ₹1 payments, and the same payment twice within a minute (the panic double tap).
  const oneRupee = out.filter((t) => t.amount === 1).length;
  let doubleTaps = 0;
  if (hasTimes) {
    const mins = (t) => +t.time.slice(0, 2) * 60 + +t.time.slice(3, 5);
    for (let i = 1; i < out.length; i++) {
      const a = out[i - 1];
      const b = out[i];
      if (
        a.time &&
        b.time &&
        dayKey(a.date) === dayKey(b.date) &&
        a.name === b.name &&
        a.amount === b.amount &&
        Math.abs(mins(b) - mins(a)) <= 1
      )
        doubleTaps++;
    }
  }
  const smallChange = out.filter((t) => t.amount <= SMALL_MAX);

  // Bills and subscriptions: the same place, about once a month, in 4 or more
  // months, at a steady price (one price change, like a plan going up, is fine).
  const recurring = new Map();
  for (const t of out.filter(named)) {
    if (t.category === 'invest' || t.category === 'loan' || t.amount > 3000) continue;
    const r = recurring.get(t.name) || { name: t.name, amounts: [], dates: [], months: new Set(), total: 0 };
    r.amounts.push(t.amount);
    r.dates.push(`${t.date.getFullYear()}-${t.date.getMonth()}`);
    r.months.add(`${t.date.getFullYear()}-${t.date.getMonth()}`);
    r.total += t.amount;
    recurring.set(t.name, r);
  }
  const steady = (r) => {
    if (r.months.size < 4 || r.amounts.length > r.months.size * 1.25) return false;
    const changes = r.amounts.filter((a, i) => i && Math.abs(a - r.amounts[i - 1]) > r.amounts[i - 1] * 0.05).length;
    return changes <= Math.max(1, (r.amounts.length - 1) * 0.2);
  };
  // One company with several plans (an app store billing two things monthly):
  // look at each price on its own.
  const byPrice = (r) => {
    const plans = new Map();
    r.dates.forEach((d, i) => {
      const a = r.amounts[i];
      const key = [...plans.keys()].find((p) => Math.abs(a - p) <= p * 0.05) ?? a;
      const plan = plans.get(key) || { name: r.name, amounts: [], months: new Set(), total: 0 };
      plan.amounts.push(a);
      plan.months.add(d);
      plan.total += a;
      plans.set(key, plan);
    });
    return [...plans.values()];
  };
  const subs = [...recurring.values()]
    .flatMap((r) => {
      if (steady(r)) return [r];
      // Only when the steady plans are most of what was paid there, so a shop
      // that happens to charge the same now and then doesn't count.
      const plans = byPrice(r).filter(steady);
      const covered = plans.reduce((n, x) => n + x.amounts.length, 0);
      return covered >= r.amounts.length * 0.75 ? plans : [];
    })
    .map((r) => ({ name: r.name, months: r.months.size, total: r.total, price: r.amounts.at(-1) }))
    .sort((a, b) => b.total - a.total);

  // The week (Monday to Sunday) you spent the most, against an average week.
  const weeks = new Map();
  for (const t of out) {
    const mon = new Date(t.date.getFullYear(), t.date.getMonth(), t.date.getDate() - ((t.date.getDay() + 6) % 7));
    const k = dayKey(mon);
    const w = weeks.get(k) || { from: mon, amount: 0, count: 0, places: new Map() };
    w.amount += t.amount;
    w.count++;
    w.places.set(t.name, (w.places.get(t.name) || 0) + t.amount);
    weeks.set(k, w);
  }
  const top = [...weeks.values()].sort((a, b) => b.amount - a.amount)[0];
  const avgWeek = spent / Math.max(1, days / 7);
  const topWeek = {
    from: top.from,
    to: new Date(top.from.getFullYear(), top.from.getMonth(), top.from.getDate() + 6),
    amount: top.amount,
    count: top.count,
    times: avgWeek > 0 ? top.amount / avgWeek : 1,
    places: [...top.places]
      .sort((a, b) => b[1] - a[1])
      .slice(0, 3)
      .map(([name, amount]) => ({ name, amount })),
  };
  const newYearsEve = out.filter((t) => t.date.getMonth() === 11 && t.date.getDate() === 31).length;

  // Who owes whom: people you both paid and got money from.
  const people = new Map();
  const person = (name) => people.get(name) || { name, paid: 0, paidAmount: 0, got: 0, gotAmount: 0 };
  for (const t of out.filter((x) => named(x) && !x.shop && x.category === 'other')) {
    const p = person(t.name);
    p.paid++;
    p.paidAmount += t.amount;
    people.set(t.name, p);
  }
  for (const t of ins.filter(named)) {
    if (!people.has(t.name)) continue;
    const p = people.get(t.name);
    p.got++;
    p.gotAmount += t.amount;
  }
  const whom = [...people.values()].filter((p) => p.got > 0).sort((a, b) => b.paid + b.got - (a.paid + a.got));

  const weekend = out.filter((t) => t.date.getDay() === 0 || t.date.getDay() === 6).length;
  const early = hasTimes ? out.filter((t) => t.time && +t.time.slice(0, 2) < 8).length : 0;
  const coffee = cat('coffee').length;
  const shopping = cat('shopping');
  const eatout = cat('eatout').length;
  const investMonths = new Set(cat('invest').map((t) => `${t.date.getFullYear()}-${t.date.getMonth()}`)).size;
  const saleSplurge = shopping.some((t) => t.amount >= 5000 && (t.date.getMonth() === 9 || t.date.getMonth() === 10));
  const metro = out.filter((t) => /metro|bmrcl|dmrc/i.test(t.name)).length;
  const roundFigures = out.filter((t) => t.amount >= 100 && t.amount % 100 === 0).length;
  // Local, everyday payments to people by name: in India the sabziwala, the
  // ironing uncle and the auto bhaiya are often paid on a personal UPI ID.
  // Friends you swap money with (who owes whom) don't count.
  const friends = new Set(whom.map((p) => p.name));
  const gullyPays = out.filter(
    (t) => named(t) && !t.shop && t.category === 'other' && t.amount <= GULLY_MAX && !friends.has(t.name)
  );
  const shops = new Set(out.filter((t) => named(t) && t.shop).map((t) => t.name)).size;
  // Trips: trip payments (flights, stays, trains) more than 4 days apart start a new trip.
  let tripCount = 0;
  let lastTrip = -Infinity;
  for (const t of cat('trip')) {
    if (t.date - lastTrip > 4 * 86400000) tripCount++;
    lastTrip = t.date;
  }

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
    streak,
    oneRupee,
    doubleTaps,
    small: { count: smallChange.length, amount: sum(smallChange), max: SMALL_MAX },
    subs,
    topWeek,
    newYearsEve,
    whom,
    weekend: weekend / out.length,
    early,
    coffee,
    shopping: shopping.length,
    eatout,
    investMonths,
    saleSplurge,
    metro,
    roundFigures,
    gully: { count: gullyPays.length, people: new Set(gullyPays.map((t) => t.name)).size },
    shops,
    tripCount,
    trips: cat('trip').length,
    fuel: cat('fuel').length,
    grocery: cat('grocery').length,
    fun: cat('fun').length,
  };
  const [primary, second] = personaOf(stats);
  stats.persona = primary;
  stats.trait = second;
  stats.badgeList = badgesFor(stats);
  stats.badges = stats.badgeList.filter((b) => b.got);
  return stats;
}

// Badges to collect. Each badge's id names its icon in icons.js. Count bars are for a full year and shrink with a shorter
// statement (8 months needs two-thirds as many). {n} is the bar, as shown.
// Set for a regular user, so a typical year unlocks a handful, not all.
const yr = (id, name, why, n, value) => ({ id, name, why, n, scale: true, value });
const fixed = (id, name, why, n, value) => ({ id, name, why, n, scale: false, value });
export const BADGES = [
  yr('chai100', 'Chai Century', '{n}+ payments of ₹30 or less', 150, (s) => s.chai.count),
  fixed('twoam', '2 AM Club', '{n}+ payments between 1 and 4 am', 3, (s) =>
    s.hasTimes ? s.byHour[1] + s.byHour[2] + s.byHour[3] : 0
  ),
  yr('metro', 'Metro Regular', '{n}+ metro rides', 80, (s) => s.metro),
  fixed('sale', 'Sale Victim', 'A ₹5,000+ order in October or November', 1, (s) => (s.saleSplurge ? 1 : 0)),
  fixed('subs', 'Subscription Collector', '{n}+ things on repeat every month', 3, (s) => s.subs.length),
  yr('delivery', 'Delivery Regular', '{n}+ food orders', 120, (s) => s.food.count),
  yr('quick', '10-Minute Addict', '{n}+ quick-commerce orders', 100, (s) => s.quick.count),
  fixed('owl', 'Night Owl', '{n}% of payments after 11 pm', 12, (s) => (s.hasTimes ? s.late.share * 100 : 0)),
  yr('early', 'Early Bird', '{n}+ payments before 8 am', 30, (s) => s.early),
  yr('streak', 'Streak Master', '{n} days in a row with a payment', 30, (s) => s.streak.longest),
  yr('explorer', 'Explorer', 'Paid {n}+ different places', 60, (s) => s.uniqueMerchants),
  yr('loyal', 'Loyal Customer', '{n}+ payments to one place', 150, (s) => s.topByCount[0]?.count || 0),
  fixed('bigday', 'Big Day Out', '{n}+ payments in a single day', 10, (s) => s.busiestDay.count),
  yr('round', 'Round Figures', '{n}+ payments of exact hundreds', 40, (s) => s.roundFigures),
  yr('small', 'Small Change', '{n}+ payments of ₹50 or less', 250, (s) => s.small.count),
  fixed('weekend', 'Weekend Warrior', '{n}% of payments on weekends', 40, (s) => s.weekend * 100),
  yr('coffee', 'Coffee Snob', '{n}+ café coffees', 40, (s) => s.coffee),
  yr('cabs', 'Auto Pilot', '{n}+ cab, auto or metro rides', 200, (s) => s.travel.count),
  yr('treasurer', 'Group Treasurer', 'Paid friends {n}+ times', 25, (s) => s.whom.reduce((n, p) => n + p.paid, 0)),
  yr('sip', 'SIP Sipper', 'Invested in {n}+ different months', 9, (s) => s.investMonths),
  fixed('onerupee', 'One-Coin Mystery', 'A payment of exactly ₹1. Why?', 1, (s) => s.oneRupee),
  fixed('doubletap', 'Panic Double Tap', 'The same payment twice within a minute', 1, (s) => s.doubleTaps),
];

// Each badge with its bar for this statement, and whether it's unlocked.
function badgesFor(s) {
  const f = Math.min(1, Math.max(0.25, s.days / 365));
  return BADGES.map((b) => {
    const need = b.scale ? Math.max(1, Math.round(b.n * f)) : b.n;
    return {
      id: b.id,
      name: b.name,
      why: b.why.replace('{n}', need.toLocaleString('en-IN')),
      got: b.value(s) >= need,
    };
  });
}

// Personalities. Each scores how far past its bar a statement is (1 = just
// at the bar); the strongest one at or past its bar is theirs, the runner-up
// (at 60%+ of its bar) their second trait. Each has a kind line and a roast;
// the roasts tease habits, never money troubles, religion, caste or region.
const share = (n, s) => n / s.payments;
// A full year scales bars that count things (not shares) down for shorter statements.
const yearOf = (s) => Math.min(1, Math.max(0.25, s.days / 365));
export const PERSONAS = [
  {
    id: 'midnight',
    name: 'The Midnight Spender',
    trait: 'with night-owl tendencies',
    score: (s) => (s.hasTimes ? s.late.share / 0.15 : 0),
    line: 'Your UPI PIN knows what 1 am looks like.',
    roast: 'Nothing good is bought after midnight. You have tested this theory. A lot.',
  },
  {
    id: 'delivery',
    name: 'The Delivery Devotee',
    trait: 'with delivery-app loyalty',
    score: (s) => share(s.food.count, s) / 0.15,
    line: 'Your kitchen is mostly decorative.',
    roast: 'Your stove still has the plastic on. The delivery guy has a key, probably.',
  },
  {
    id: 'quick',
    name: 'The 10-Minute Maximalist',
    trait: 'with 10-minute urges',
    score: (s) => share(s.quick.count, s) / 0.12,
    line: 'Why plan ahead when it arrives before the kettle boils?',
    roast: 'You have never made a shopping list. Ten minutes is your whole strategy.',
  },
  {
    id: 'tapri',
    name: 'The Tapri Loyalist',
    trait: 'with Tapri tendencies',
    score: (s) => share(s.chai.count, s) / 0.22,
    line: 'Small payments, big loyalty. The chai wala knows your order.',
    roast: 'The chai wala knows your order, your mood and your excuses.',
  },
  {
    id: 'commuter',
    name: 'The Auto-Hailer',
    trait: 'with auto-hailing reflexes',
    score: (s) => share(s.travel.count, s) / 0.15,
    line: 'Always on the move, always "5 mins away".',
    roast: '"5 mins away" is your whole personality. It is never 5 minutes.',
  },
  {
    id: 'cafe',
    name: 'The Café Hopper',
    trait: 'with café habits',
    score: (s) => share(s.coffee, s) / 0.06,
    line: 'Laptop, latte, repeat.',
    roast: 'You call it working from a café. The café calls it rent.',
  },
  {
    id: 'shopper',
    name: 'The Add-to-Cart Athlete',
    trait: 'with add-to-cart reflexes',
    score: (s) => share(s.shopping, s) / 0.13,
    line: 'Retail therapy, practised professionally.',
    roast: 'Your cart has more saved items than your phone has photos.',
  },
  {
    id: 'eatout',
    name: 'The Eat-Out Regular',
    trait: 'with eat-out loyalty',
    score: (s) => share(s.eatout, s) / 0.12,
    line: 'Why cook when the waiter already knows your order?',
    roast: 'Your kitchen is spotless because it has never been used.',
  },
  {
    id: 'treasurer',
    name: 'The Group Treasurer',
    trait: 'with treasurer duties',
    score: (s) =>
      share(
        s.whom.reduce((n, p) => n + p.paid, 0),
        s
      ) / 0.08,
    line: 'You pay first and trust people to pay you back.',
    roast: 'You paid for the group again. "I\'ll send it later," they said. Later never came.',
  },
  {
    id: 'weekend',
    name: 'The Weekend Warrior',
    trait: 'with weekend energy',
    score: (s) => s.weekend / 0.45,
    line: 'You live for the weekend, and your UPI agrees.',
    roast: 'Monday to Friday: monk mode. Saturday: never heard of it.',
  },
  {
    id: 'subs',
    name: 'The Subscription Collector',
    trait: 'with a subscription habit',
    score: (s) => s.subs.length / 5,
    line: 'Everything on autopay, nothing to remember.',
    roast: 'You pay every month for at least one app you forgot you have.',
  },
  {
    id: 'early',
    name: 'The Early Bird',
    trait: 'with early-bird habits',
    score: (s) => share(s.early, s) / 0.2,
    line: 'Up before the shops, paying before the rush.',
    roast: 'Paying for things before 8 am. Who hurt you?',
  },
  {
    id: 'investor',
    name: 'The Quiet Investor',
    trait: 'with investor discipline',
    score: (s) => s.investMonths / (10 * Math.min(1, s.days / 365)),
    line: 'Spends a little, saves a little. Annoyingly sensible.',
    roast: 'Your SIP is the only thing in your life that shows up on time.',
  },
  {
    id: 'explorer',
    name: 'The Scan-Everything Explorer',
    trait: 'with explorer energy',
    // Shops only: people paid by name are the Gully Regular's.
    score: (s) => s.shops / (120 * yearOf(s)),
    line: 'New shop, new QR, no hesitation.',
    roast: 'You have scanned more QR codes than you have read books.',
  },
  {
    id: 'gully',
    name: 'The Gully Regular',
    trait: 'with gully-regular energy',
    score: (s) => share(s.gully.count, s) / 0.3,
    line: 'Every bhaiya in your lane has your UPI ID.',
    roast:
      'The sabziwala, the ironing uncle and the chai bhaiya all have you saved. You have not touched cash since 2019.',
  },
  {
    id: 'jetsetter',
    name: 'The Jet-Setter',
    trait: 'with a packed bag',
    score: (s) => s.tripCount / (5 * yearOf(s)),
    line: 'Flights, stays and a camera roll to prove it.',
    roast: 'Your UPI has more boarding passes than your gym has check-ins.',
  },
  {
    id: 'movies',
    name: 'The Movie Buff',
    trait: 'with popcorn priorities',
    score: (s) => share(s.fun, s) / 0.06,
    line: 'First day, first show, or at least first on the sofa.',
    roast: 'You have paid for more streaming apps than you have finished shows.',
  },
  {
    id: 'kirana',
    name: 'The Kirana Kingpin',
    trait: 'with kirana loyalty',
    score: (s) => share(s.grocery, s) / 0.15,
    line: 'The corner store keeps your favourite biscuits aside.',
    roast: 'Skip one day and the kirana uncle sends a search party.',
  },
  {
    id: 'petrol',
    name: 'The Petrolhead',
    trait: 'with a full tank',
    score: (s) => share(s.fuel, s) / 0.06,
    line: 'Fuel, FASTag, repeat. The open road is your office.',
    roast: 'You know the petrol price better than your own blood group.',
  },
];

// Everyone who matches no rule above.
export const DEFAULT_PERSONA = {
  id: 'steady',
  name: 'The Steady Scanner',
  line: 'Consistent, sensible, and quietly running the economy.',
  roast: 'No chaos, no drama, no 2 am orders. Honestly, a bit suspicious.',
};

// [personality, second trait or null]
function personaOf(s) {
  const scored = PERSONAS.map((p) => ({ p, score: p.score(s) }));
  const best = [...scored].sort((a, b) => b.score - a.score)[0];
  const primary = best && best.score >= 1 ? best.p : DEFAULT_PERSONA;
  const second = scored.filter((x) => x.p !== primary && x.score >= 0.6).sort((a, b) => b.score - a.score)[0];
  return [primary, second ? second.p.trait : null];
}
