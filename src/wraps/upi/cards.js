import { num, rupees, rupeesFull, day, month, dayYear, escapeHtml as e, plural } from '../../core/format.js';
import { PERSONAS, DEFAULT_PERSONA, BADGES } from './stats.js';
import {
  guessHtml,
  mountGuess,
  scratchHtml,
  mountScratch,
  heatmapHtml,
  heatmapWindow,
  longestStreak,
  clockHtml,
  hourLabel,
  raceHtml,
  mountRace,
  versusPair,
  versusHtml,
  mountVersus,
  mountPour,
  quizHtml,
  mountQuiz,
  decoy,
  twoFigures,
  busiestMonthQuiz,
  topQuiz,
  clockGuessHtml,
  mountClock,
  starsHtml,
  mountStars,
  mountBiggest,
  mountReel,
  mountHeatmap,
  countGuessHtml,
  mountCountGuess,
  unhide,
  badgesHtml,
  mountBadges,
  numberChoices,
  FESTIVAL_BUCKETS,
  festivalBucket,
} from './games.js';

const WHATSAPP = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" fill="#fff" stroke="#1a1033" stroke-width="1.6"/><path d="M8.6 7.6c.3-.6.6-.6.9-.6h.6c.2 0 .4 0 .6.5l.8 1.9c.1.3 0 .5-.1.7l-.6.7c-.1.2-.2.4 0 .6.6 1 1.6 2 2.7 2.6.2.1.4.1.6-.1l.7-.8c.2-.2.4-.3.7-.2l1.8.9c.3.1.4.3.4.5 0 .6-.3 1.4-1 1.8-.7.4-1.6.5-3.2-.1a10.6 10.6 0 0 1-5.2-5c-.6-1.4-.3-2.6.1-3.1Z" fill="#1a1033"/></svg>`;

// Each card: { id, bg, fg, accent, html, count? } - count is an animated number { selector, to, format }
export function buildCards(s, { guess, isSample, mode = 'roast' } = {}) {
  const cards = [];
  const years =
    s.from.getFullYear() === s.to.getFullYear()
      ? String(s.to.getFullYear())
      : `${s.from.getFullYear()}–${String(s.to.getFullYear()).slice(2)}`;

  cards.push({
    id: 'intro',
    share: {
      kicker: `My ${years} in UPI`,
      big: num(s.payments),
      line: `payments in ${plural(s.days, 'day')}`,
      text: `I made ${num(s.payments)} UPI payments in ${years}.`,
    },
    mount: (el, ctx) => mountGuess(el, s, ctx),
    aurora: ['#ff3d7f', '#00b386', '#fff6e0'],
    bg: '#ffd23f',
    fg: '#1a1033',
    accent: '#ff3d7f',
    html: `
      <p class="kicker">Your ${e(years)} in UPI</p>
      <p class="big held" data-count="${s.payments}" aria-label="Hidden until you guess">?</p>
      ${guessHtml(s)}
      <p class="lead">payments in ${plural(s.days, 'day')}.</p>
      <p class="note">${e(dayYear(s.from))} to ${e(dayYear(s.to))}. Let's see where it all went.</p>
      <div class="spacer"></div>
      <p class="tap-hint">Tap to continue</p>`,
  });

  cards.push({
    id: 'spent',
    fx: 'rain',
    // Shared without the amount: just the month and the weekday.
    share: {
      kicker: 'Money out',
      big: month(s.topMonth),
      line: `was my biggest month. ${s.topWeekday}s cost me the most.`,
      text: `${month(s.topMonth)} was my biggest UPI month. ${s.topWeekday}s cost me the most.`,
    },
    mount: (el) => mountScratch(el),
    aurora: ['#ffd23f', '#1a1033', '#4dc3ff'],
    bg: '#00b386',
    fg: '#fff6e0',
    accent: '#1a1033',
    html: `
      <div class="deco" style="right:-30px;top:16%;font:400 380px/1 var(--display);color:#1a1033;opacity:.12">₹</div>
      <p class="kicker">Money out</p>
      ${scratchHtml(`<p class="big" data-count="${Math.round(s.spent)}" data-format="rupees">${e(rupees(s.spent))}</p>`)}
      <p class="lead after-scratch">That's ${e(rupeesFull(s.perDay))} a day, every day.</p>
      <p class="note">${e(month(s.topMonth))} was your biggest month. ${e(s.topWeekday)}s cost you the most.</p>`,
  });

  // A statement longer than a year: the heatmap and its numbers cover the last 53 weeks.
  const year = heatmapWindow(s);
  const streak = longestStreak(year.daily);
  const busy = busiestMonthQuiz(s);
  cards.push({
    id: 'heatmap',
    mount: (el) => {
      mountHeatmap(el, s);
      if (busy)
        mountQuiz(el, {
          answer: busy.answer,
          verdict: (right) =>
            `${right ? 'Right.' : 'Nope.'} ${busy.topLabel} was your busiest month: ${plural(busy.top.count, 'payment')}.`,
        });
    },
    share: {
      kicker: 'My year in UPI',
      big: `${num(year.daily.length)} days`,
      line: 'with at least one payment',
      text: `I paid for something on ${plural(year.daily.length, 'day')} in a year. Longest streak: ${plural(streak, 'day')} in a row.`,
    },
    aurora: ['#ff3d7f', '#4dc3ff', '#ffd23f'],
    bg: '#1a1033',
    fg: '#fff6e0',
    accent: '#ffd23f',
    html: `
      <p class="kicker">${year.longer ? 'Your last 12 months' : 'Your year, day by day'}</p>
      <p class="big" data-count="${year.daily.length}">${num(year.daily.length)}</p>
      <p class="lead">days with at least one payment.</p>
      ${heatmapHtml(s)}
      ${busy ? quizHtml('Which month was your busiest?', busy.labels) : ''}
      <p class="note">Longest streak: ${plural(streak, 'day')} in a row. The brightest square is ${e(day(year.busiest.date))}.</p>`,
  });

  if (s.hasTimes && s.peakHour != null) {
    const quiet = s.byHour.indexOf(Math.min(...s.byHour));
    cards.push({
      id: 'clock',
      share: {
        kicker: 'My money clock',
        big: hourLabel(s.peakHour),
        line: 'is when I pay the most',
        text: `My UPI peak hour: ${hourLabel(s.peakHour)}. That's when my wallet works hardest.`,
      },
      aurora: ['#ffd23f', '#ff3d7f', '#fff6e0'],
      mount: (el) => mountClock(el, s),
      bg: '#4dc3ff',
      fg: '#1a1033',
      accent: '#ff3d7f',
      html: `
        <p class="kicker">Your money clock</p>
        ${clockHtml(s)}
        ${clockGuessHtml()}
        <p class="lead after-guess" hidden>Most of your payments happen around ${hourLabel(s.peakHour)}.</p>
        <p class="note after-guess" hidden>Quietest hour: ${hourLabel(quiet)}. Even your wallet sleeps.</p>`,
    });
  }

  if (s.topByCount.length) {
    const [first, ...rest] = s.topByCount;
    const who = topQuiz(s);
    cards.push({
      id: 'top',
      mount: (el) => {
        mountCountGuess(el, first.count);
        if (who)
          mountQuiz(el, {
            answer: who.answer,
            verdict: (right) => (right ? 'Called it. Obviously.' : `Nope. It's ${first.name}.`),
            onAnswer: () => {
              el.querySelector('.big.name').textContent = first.name;
              unhide(el.querySelector('.count-guess'));
            },
          });
      },
      // A shop or brand is named; a friend's name never leaves the phone.
      share:
        first.category !== 'other'
          ? {
              kicker: 'My #1',
              big: first.name,
              line: plural(first.count, 'payment'),
              text: `My #1 on UPI: ${first.name}. ${plural(first.count, 'payment')}. No contest.`,
            }
          : {
              kicker: 'My #1',
              big: 'A real person',
              line: plural(first.count, 'payment'),
              text: `My #1 on UPI is a real person. ${plural(first.count, 'payment')}. They know who they are.`,
            },
      aurora: ['#ffd23f', '#7b5cff', '#fff6e0'],
      bg: '#ff3d7f',
      fg: '#fff6e0',
      accent: '#ffd23f',
      html: `
        <p class="kicker">Your #1, no contest</p>
        <p class="big name" data-final="${e(first.name)}">${who ? '?' : e(first.name)}</p>
        ${who ? quizHtml('Who do you pay the most?', who.labels) : ''}
        ${countGuessHtml(first.name, first.count, { hidden: !!who })}
        <p class="lead" data-after-count hidden>${plural(first.count, 'payment')}. ${e(rupeesFull(first.amount))} in total.</p>
        ${
          rest.length
            ? `<ol class="rank" data-after-count hidden>${rest
                .map((m, i) => `<li><span>${i + 2}</span><span>${e(m.name)}</span><span>${num(m.count)}×</span></li>`)
                .join('')}</ol>`
            : ''
        }`,
    });
  }

  if (s.race.series.length >= 3 && s.race.months.length >= 2) {
    const winner = s.race.series[0];
    const named = winner.category !== 'other';
    cards.push({
      id: 'race',
      share: {
        kicker: 'The race for #1',
        big: named ? winner.name : 'A real person',
        line: 'won my year on UPI',
        text: named
          ? `${winner.name} won the race for my #1 on UPI this year.`
          : 'A real person won the race for my #1 on UPI this year. They know who they are.',
      },
      mount: (el) => mountRace(el, s),
      aurora: ['#ffd23f', '#4dc3ff', '#ff3d7f'],
      bg: '#fff6e0',
      fg: '#1a1033',
      accent: '#ff3d7f',
      html: `
        <p class="kicker">The race for #1</p>
        <p class="lead">Month by month, who got the most of your payments. Tap the one you think wins.</p>
        ${raceHtml(s)}`,
    });
  }

  const pair = versusPair(s);
  if (pair) {
    const [a, b] = pair[0][1] > pair[1][1] ? pair : [pair[1], pair[0]];
    cards.push({
      id: 'versus',
      share: {
        kicker: 'This or that',
        big: a[0],
        line: `beat ${b[0].toLowerCase()} on my UPI, ${num(a[1])} to ${num(b[1])}`,
        text: `${a[0]} beat ${b[0].toLowerCase()} on my UPI this year, ${num(a[1])} payments to ${num(b[1])}.`,
      },
      mount: (el) => mountVersus(el, pair),
      aurora: ['#ff3d7f', '#00b386', '#fff6e0'],
      bg: '#ffd23f',
      fg: '#1a1033',
      accent: '#ff3d7f',
      html: `
        <p class="kicker">This or that</p>
        <p class="big name vs-q">Which got more of your payments?</p>
        ${versusHtml(pair)}`,
    });
  }

  if (s.chai.count >= 5) {
    const cupsShown = Math.min(40, Math.max(1, Math.round(s.chai.count / Math.max(1, Math.ceil(s.chai.count / 40)))));
    const perCup = Math.max(1, Math.ceil(s.chai.count / 40));
    // Empty cups that fill with chai while "Hold to pour" is held.
    const cup = (i) =>
      `<svg viewBox="0 0 24 24" style="animation-delay:${0.4 + i * 0.025}s" aria-hidden="true"><path class="tea" d="M5 11h10v3a4 4 0 0 1-4 4H9a4 4 0 0 1-4-4v-3Z" fill="#d9914a"/><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" fill="none" stroke="#f6e7cf" stroke-width="1.8"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" stroke="#f6e7cf" stroke-width="2" fill="none"/><path class="steam" d="M8 3c0 1.5 1.5 1.5 1.5 3M12 3c0 1.5 1.5 1.5 1.5 3" stroke="#ffb36b" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
    cards.push({
      id: 'chai',
      mount: (el, ctx) => mountPour(el, ctx),
      share: {
        kicker: 'The Chai Index',
        big: num(s.chai.count),
        line: 'chai-sized payments',
        text: `My Chai Index: ${num(s.chai.count)} chai-sized UPI payments. Tapri ka asli customer.`,
      },
      aurora: ['#ffd23f', '#ff5a36', '#fff6e0'],
      bg: '#7a3e1d',
      fg: '#fff6e0',
      accent: '#ff5a36',
      html: `
        <p class="kicker">The Chai Index</p>
        <p class="big held" data-count="${s.chai.count}">0</p>
        <p class="lead">payments of ₹${s.chai.max} or less.</p>
        <div class="cups" role="img" aria-label="${num(s.chai.count)} small payments">${Array.from({ length: cupsShown }, (_, i) => cup(i)).join('')}</div>
        <button class="btn btn-small pour" data-interactive>Hold to pour</button>
        <p class="note">${perCup > 1 ? `Each cup is ${perCup} payments. ` : ''}${
          s.chai.shops >= 5
            ? `${plural(s.chai.shops, 'payment')} went to chai shops by name.`
            : `${e(rupeesFull(s.chai.amount))} on the small things.`
        }</p>`,
    });
  }

  if (s.food.count >= 3) {
    const fake = decoy(s.food.count);
    cards.push({
      id: 'food',
      mount: (el, { countUp }) =>
        mountQuiz(el, {
          answer: s.food.count > fake ? 0 : 1,
          verdict: (right) =>
            right ? 'Right. You know your delivery app well.' : 'Wrong way. The delivery app knows you better.',
          onAnswer: countUp,
        }),
      share: {
        kicker: 'Delivery report',
        big: num(s.food.count),
        line: 'food orders',
        text: `${num(s.food.count)} food orders on UPI. My kitchen is mostly decorative.`,
      },
      aurora: ['#ffd23f', '#1a1033', '#fff6e0'],
      bg: '#ff5a36',
      fg: '#1a1033',
      accent: '#ffd23f',
      html: `
        <p class="kicker">Delivery report</p>
        <p class="big held" data-count="${s.food.count}">?</p>
        ${quizHtml(`More or less than ${num(fake)} food orders?`, ['More', 'Less'])}
        <p class="lead">food orders. ${
          s.food.count / s.days >= 1 / 7
            ? `That's about ${e(num(Math.max(1, (s.food.count / s.days) * 7)))} a week.`
            : `About one every ${e(num(s.days / s.food.count))} days.`
        }</p>
        <p class="note">${e(rupeesFull(s.food.amount))} on Swiggy and Zomato.${
          s.quick.count >= 3 ? ` Plus ${plural(s.quick.count, 'quick-commerce order')}.` : ''
        }</p>`,
    });
  }

  if (s.hasTimes && s.late.count >= 3) {
    const stars = Array.from({ length: 26 }, (_, i) => {
      const x = (i * 37) % 100;
      const y = (i * 53) % 60;
      return `<span style="left:${x}%;top:${y}%;animation-delay:${(i % 7) * 0.3}s"></span>`;
    }).join('');
    cards.push({
      id: 'late',
      mount: (el, ctx) => mountStars(el, ctx),
      share: {
        kicker: 'After 11 pm',
        big: num(s.late.count),
        line: 'late-night payments',
        text: `${num(s.late.count)} UPI payments after 11 pm. No regrets.`,
      },
      aurora: ['#7b5cff', '#4dc3ff', '#ffd23f'],
      bg: '#1a1033',
      fg: '#fff6e0',
      accent: '#7b5cff',
      html: `
        <div class="deco stars" style="inset:0">${stars}</div>
        <div class="deco" style="right:16%;top:52%;width:110px;height:110px;border-radius:50%;box-shadow:-28px 12px 0 0 #ffd23f"></div>
        <p class="kicker">After 11 pm</p>
        <p class="big held" data-count="${s.late.count}">?</p>
        ${starsHtml()}
        <p class="lead">late-night payments.${s.late.top ? ` Mostly ${e(s.late.top)}.` : ''}</p>
        <p class="note">That's ${Math.max(1, Math.round(s.late.share * 100))}% of everything you paid for.</p>`,
    });
  }

  const bigFake = decoy(s.biggest.amount, twoFigures);
  cards.push({
    id: 'big',
    mount: (el) => mountBiggest(el, s.biggest.amount, bigFake),
    // Shared without the amount: the busiest day instead.
    share: {
      kicker: 'Busiest day',
      big: day(s.busiestDay.date),
      line: `${plural(s.busiestDay.count, 'payment')} in one day`,
      text: `${plural(s.busiestDay.count, 'UPI payment')} in a single day (${day(s.busiestDay.date)}). What was I even doing?`,
    },
    aurora: ['#4dc3ff', '#ffd23f', '#ff3d7f'],
    bg: '#fff6e0',
    fg: '#1a1033',
    accent: '#ff3d7f',
    html: `
      <p class="kicker">Biggest single payment</p>
      <p class="big" style="font-size:clamp(54px,17vw,92px)">₹?</p>
      ${quizHtml(`More or less than ${rupees(bigFake)}?`, ['More', 'Less'])}
      <p class="lead">to ${e(s.biggest.name === 'Other' ? 'someone' : s.biggest.name)} on ${e(day(s.biggest.date))}.</p>
      <div class="spacer" style="flex:0 0 12px"></div>
      <p class="kicker">Busiest day</p>
      <p class="lead">${e(day(s.busiestDay.date))}: ${plural(s.busiestDay.count, 'payment')} in one day.</p>`,
  });

  if (s.usual && s.usual.count >= 5) {
    const u = s.usual;
    const fake = decoy(u.count);
    cards.push({
      id: 'usual',
      mount: (el, { countUp }) =>
        mountQuiz(el, {
          answer: u.count > fake ? 0 : 1,
          verdict: (right) => (right ? 'Right. You know your usual.' : 'Wrong way. Habits are sneaky.'),
          onAnswer: countUp,
        }),
      // A shop or brand is named; a friend's name never leaves the phone. No amount.
      share: {
        kicker: 'My usual',
        big: `${num(u.count)}×`,
        line: u.category !== 'other' ? `the same order at ${u.name}` : 'the exact same payment',
        text:
          u.category !== 'other'
            ? `My usual: the same order at ${u.name}, ${num(u.count)} times this year.`
            : `I made the exact same UPI payment ${num(u.count)} times this year.`,
      },
      aurora: ['#ff3d7f', '#ffd23f', '#fff6e0'],
      bg: '#00b386',
      fg: '#fff6e0',
      accent: '#ffd23f',
      html: `
        <p class="kicker">Your usual</p>
        <p class="big name">${e(rupeesFull(u.amount))} at ${e(u.name === 'Other' ? 'the same place' : u.name)}</p>
        ${quizHtml(`More or less than ${num(fake)} times?`, ['More', 'Less'])}
        <p class="big held" data-count="${u.count}">?</p>
        <p class="lead">times. Same place, same amount.</p>`,
    });
  }

  if (s.small.count >= 20) {
    const fake = decoy(s.small.amount, twoFigures);
    cards.push({
      id: 'small',
      mount: (el, { countUp }) =>
        mountQuiz(el, {
          answer: s.small.amount > fake ? 0 : 1,
          verdict: (right) => (right ? 'Right. You did the maths.' : 'Nope. Small change adds up.'),
          onAnswer: countUp,
        }),
      share: {
        kicker: 'Small change',
        big: num(s.small.count),
        line: 'tiny payments',
        text: `${num(s.small.count)} tiny UPI payments this year. "It's only small change," I said.`,
      },
      aurora: ['#ffd23f', '#00b386', '#fff6e0'],
      bg: '#4dc3ff',
      fg: '#1a1033',
      accent: '#ff3d7f',
      html: `
        <p class="kicker">Small change</p>
        <p class="lead">${plural(s.small.count, 'payment')} of ${e(rupeesFull(s.small.max))} or less added up to</p>
        <p class="big held" data-count="${Math.round(s.small.amount)}" data-format="rupees">₹?</p>
        ${quizHtml(`More or less than ${rupees(fake)}?`, ['More', 'Less'])}`,
    });
  }

  if (s.oneRupee || s.doubleTaps) {
    cards.push({
      id: 'odd',
      mount: (el) =>
        mountQuiz(el, {
          answer: s.doubleTaps ? 0 : 1,
          verdict: (right) =>
            `${right ? 'Right.' : 'Nope.'} ${
              s.doubleTaps
                ? `You paid the same thing twice within a minute ${plural(s.doubleTaps, 'time')}.`
                : 'No double taps. Steady thumb.'
            }`,
          onAnswer: () => el.querySelectorAll('[data-after-quiz]').forEach(unhide),
        }),
      share: {
        kicker: 'The odd ones',
        big: s.doubleTaps ? `${num(s.doubleTaps)}×` : `${num(s.oneRupee)}×`,
        line: s.doubleTaps ? 'I paid for the same thing twice in a minute' : 'I paid exactly one rupee. Why?',
        text: s.doubleTaps
          ? `I paid for the same thing twice within a minute ${plural(s.doubleTaps, 'time')} this year. Panic double tap.`
          : 'I made a UPI payment of exactly one rupee this year. Was it a test? Was it a dare?',
      },
      aurora: ['#7b5cff', '#ffd23f', '#fff6e0'],
      bg: '#ff3d7f',
      fg: '#fff6e0',
      accent: '#ffd23f',
      html: `
        <p class="kicker">The odd ones</p>
        <p class="big name">The panic double tap</p>
        ${quizHtml('Did you ever pay for the same thing twice within a minute?', ['Yes', 'No'])}
        <ul class="odd-list" data-after-quiz hidden>
          <li><b>${num(s.doubleTaps)}</b> double ${s.doubleTaps === 1 ? 'tap' : 'taps'}: same place, same amount, same minute.</li>
          <li><b>${num(s.oneRupee)}</b> ${s.oneRupee === 1 ? 'payment' : 'payments'} of exactly ₹1. Testing the account, or testing the friendship?</li>
        </ul>`,
    });
  }

  if (s.subs.length >= 2) {
    const q = numberChoices(s.subs.length);
    const total = s.subs.reduce((n, x) => n + x.total, 0);
    cards.push({
      id: 'subs',
      mount: (el, { countUp }) =>
        mountQuiz(el, {
          answer: q.answer,
          verdict: (right) => `${right ? 'Right.' : 'Nope.'} ${plural(s.subs.length, 'thing')} on repeat.`,
          onAnswer: () => {
            countUp();
            el.querySelectorAll('[data-after-quiz]').forEach(unhide);
          },
        }),
      share: {
        kicker: 'On repeat',
        big: num(s.subs.length),
        line: 'bills and subscriptions, every month',
        text: `${plural(s.subs.length, 'bill or subscription', 'bills and subscriptions')} on repeat on my UPI this year.`,
      },
      aurora: ['#ff3d7f', '#4dc3ff', '#fff6e0'],
      bg: '#1a1033',
      fg: '#fff6e0',
      accent: '#4dc3ff',
      html: `
        <p class="kicker">On repeat</p>
        <p class="big held" data-count="${s.subs.length}">?</p>
        ${quizHtml('How many bills and subscriptions do you pay every month?', q.labels)}
        <ol class="rank" data-after-quiz hidden>${s.subs
          .slice(0, 5)
          .map((x, i) => `<li><span>${i + 1}</span><span>${e(x.name)}</span><span>${num(x.months)} mo</span></li>`)
          .join('')}</ol>
        <p class="note" data-after-quiz hidden>${e(rupeesFull(total))} on autopilot this year.</p>`,
    });
  }

  if (s.festival && s.festival.count >= 3) {
    const f = s.festival;
    const times = Math.round(f.times * 10) / 10;
    cards.push({
      id: 'festival',
      mount: (el) =>
        mountQuiz(el, {
          answer: festivalBucket(f.times),
          verdict: (right) => `${right ? 'Right.' : 'Nope.'} Diwali week was ${times}× a normal week.`,
          onAnswer: () => {
            el.querySelector('.big').textContent = `${times}×`;
            el.querySelectorAll('[data-after-quiz]').forEach(unhide);
          },
        }),
      share: {
        kicker: 'Festive week',
        big: `${times}×`,
        line: 'a normal week, in Diwali week',
        text: `Diwali week on my UPI: ${times}× a normal week.`,
      },
      aurora: ['#ffd23f', '#ff5a36', '#fff6e0'],
      bg: '#7a1d4a',
      fg: '#fff6e0',
      accent: '#ffd23f',
      fx: 'rain',
      html: `
        <div class="deco" style="right:-10px;top:10%;font-size:160px;opacity:.18">🪔</div>
        <p class="kicker">Diwali week</p>
        <p class="big">?</p>
        ${quizHtml('Compared with a normal week, you spent…', FESTIVAL_BUCKETS)}
        <p class="lead" data-after-quiz hidden>${plural(f.count, 'payment')} and ${e(rupeesFull(f.amount))} in the week around ${e(day(f.date))}.</p>`,
    });
  }

  if (s.whom.length) {
    const paid = s.whom.reduce((n, p) => n + p.paid, 0);
    const back = s.whom.reduce((n, p) => n + p.got, 0);
    const top = s.whom.slice(0, 3);
    const best = top.reduce((a, b) => (b.got > a.got ? b : a));
    cards.push({
      id: 'whom',
      mount: (el) => {
        if (top.length < 2) return;
        mountQuiz(el, {
          answer: top.indexOf(best),
          verdict: (right) =>
            `${right ? 'Right.' : 'Nope.'} ${best.name} paid you back most often: ${plural(best.got, 'time')}.`,
          onAnswer: () => el.querySelectorAll('[data-after-quiz]').forEach(unhide),
        });
      },
      // Names stay on the phone: the shared card only has the counts.
      share: {
        kicker: 'Who owes whom',
        big: `${num(paid)} vs ${num(back)}`,
        line: 'I paid friends, they paid me back',
        text: `I paid friends ${plural(paid, 'time')} this year. They paid me back ${plural(back, 'time')}. I'm keeping count now.`,
      },
      aurora: ['#ffd23f', '#00b386', '#fff6e0'],
      bg: '#ffd23f',
      fg: '#1a1033',
      accent: '#7b5cff',
      html: `
        <p class="kicker">Who owes whom</p>
        <p class="lead">You paid friends <b>${plural(paid, 'time')}</b>. They paid you back <b>${plural(back, 'time')}</b>.</p>
        ${
          top.length >= 2
            ? quizHtml(
                'Who pays you back most often?',
                top.map((p) => p.name)
              )
            : ''
        }
        <ol class="rank owes" ${top.length >= 2 ? 'data-after-quiz hidden' : ''}>${s.whom
          .slice(0, 3)
          .map(
            (p) =>
              `<li><span>${e(p.name)}</span><span>you ${num(p.paid)}× · them ${num(p.got)}×</span><span>${
                p.paidAmount >= p.gotAmount
                  ? `owes ~${e(rupeesFull(p.paidAmount - p.gotAmount))}`
                  : `you owe ~${e(rupeesFull(p.gotAmount - p.paidAmount))}`
              }</span></li>`
          )
          .join('')}</ol>
        <p class="note">Rough maths from your statement: dinners, splits and the "I'll send it later"s. Only you see these names.</p>`,
    });
  }

  if (s.badges.length) {
    cards.push({
      id: 'badges',
      mount: (el) => mountBadges(el, BADGES),
      share: {
        kicker: 'Badges unlocked',
        big: `${s.badges.length}/${BADGES.length}`,
        line: s.badges
          .slice(0, 4)
          .map((b) => b.name)
          .join(' · '),
        text: `I unlocked ${s.badges.length} of ${BADGES.length} badges on UPI Wrapped, including ${s.badges[0].name}.`,
      },
      aurora: ['#ffd23f', '#ff3d7f', '#4dc3ff'],
      bg: '#fff6e0',
      fg: '#1a1033',
      accent: '#ff3d7f',
      html: `
        <p class="kicker">Badges unlocked</p>
        <p class="big" data-count="${s.badges.length}">${s.badges.length}</p>
        <p class="lead">of ${BADGES.length}. ${s.badges.length >= BADGES.length / 2 ? 'A proper collector.' : 'Room to grow.'}</p>
        ${badgesHtml(s, BADGES)}`,
    });
  }

  cards.push({
    id: 'persona',
    mount: (el) => mountReel(el, slotNames(s.persona)),
    aurora: ['#ffd23f', '#00b386', '#ff3d7f'],
    bg: '#7b5cff',
    fg: '#fff6e0',
    accent: '#ff3d7f',
    html: `
      <p class="kicker">Your UPI personality</p>
      <p class="big name sweep persona-name" data-final="${e(s.persona.name)}">${e(s.persona.name)}</p>
      ${s.trait ? `<p class="trait">…${e(s.trait)}</p>` : ''}
      <button class="btn btn-small reel-stop" data-interactive>✋ Tap to stop the reel</button>
      <p class="lead">${e(mode === 'roast' ? s.persona.roast : s.persona.line)}</p>${guessLine(guess, s.persona, isSample)}
      <p class="tally" hidden></p>
      <div class="share-frame glow"><img class="share-preview" alt="Your shareable card" /><span class="shine"></span></div>
      <div class="share-actions">
        <button class="btn btn-primary glow" data-act="share">Share my card</button>
        <a class="btn btn-whatsapp" data-whatsapp target="_blank" rel="noopener">${WHATSAPP}WhatsApp</a>
        <button class="btn btn-ghost btn-small" data-act="save">Save image</button>
        <button class="btn btn-ghost btn-small" data-act="restart">Start over</button>
      </div>`,
  });

  // One extra line per card, in the tone they picked on the home screen.
  for (const c of cards) {
    const z = ZINGS[c.id];
    if (z)
      c.html = c.html.replace(
        /(<p class="kicker">[^<]*<\/p>)/,
        `$1<p class="zing">${e(z[mode === 'roast' ? 1 : 0])}</p>`
      );
  }
  return cards;
}

// [kind, roast] per card. Roasts tease habits, never money troubles, religion,
// caste or region.
export const ZINGS = {
  intro: ['Every one of these kept your day moving.', 'Your thumb deserves a pension.'],
  spent: ['Spent on living. That is what it is for.', 'Your UPI app is the most-used thing you own.'],
  heatmap: ['A whole year, one square at a time.', 'Days without a payment: rarer than a quiet Monday.'],
  clock: ['Everyone has a rhythm. This is yours.', 'Your wallet has a body clock. It is worse than yours.'],
  top: ['Loyalty like this deserves a discount.', 'This is basically a relationship now.'],
  race: ['Every place had its month to shine.', 'Places fought hard for you. Most of them lost.'],
  versus: ['Both fine choices. One was just more fine.', 'We are not judging. We are counting.'],
  chai: ['Small cups, steady comfort.', 'The tapri has you saved as a regular.'],
  food: ['Good food, no washing up. Fair.', 'The delivery guy knows your gate better than your friends do.'],
  late: ['Night owls keep the city running.', 'Nothing good is bought after midnight. You checked anyway.'],
  big: ['Treat yourself, once in a while.', 'The big one. Your bank app remembers.'],
  usual: ['Comfort is knowing exactly what you want.', 'You could pay this one in your sleep. You probably have.'],
  small: ['Little joys, all year long.', '"It is only small change." Every single time.'],
  odd: ['Everyone has a few. These are yours.', 'Your thumb, panicking, on the record.'],
  subs: ['Set it and forget it. Sensible.', 'At least one of these, you forgot you had.'],
  festival: ['A week to celebrate, and you did.', 'Your festive spirit came with a receipt.'],
  whom: ['Good friends settle up. Eventually.', "You are the group's unofficial bank."],
  badges: ['A collection worth showing off.', 'Achievement unlocked: an expensive hobby.'],
};

// "Predict yourself" verdict, if they picked one on the home screen.
export function guessLine(guess, persona, isSample) {
  const picked = [...PERSONAS, DEFAULT_PERSONA].find((p) => p.id === guess);
  if (!picked) return '';
  if (isSample) {
    return '<p class="guess-line">This is sample data, so your prediction doesn\'t count. Roast your own statement.</p>';
  }
  if (picked.id === persona.id) {
    return `<p class="guess-line">You predicted ${e(picked.name)}. Annoyingly self-aware.</p>`;
  }
  return `<p class="guess-line">You thought ${e(picked.name)}. Your UPI says ${e(persona.name)}. Nice try.</p>`;
}

// Names the slot machine spins through before landing on theirs.
function slotNames(persona) {
  return [...PERSONAS, DEFAULT_PERSONA].map((p) => p.name).filter((n) => n !== persona.name);
}

// Lines on the loading screen once the statement is read: built from their data,
// so the wait already feels personal. No money amounts.
export function teaserLines(s) {
  const lines = [`Found ${num(s.payments)} payments…`];
  if (s.chai.count >= 5) lines.push(`Counting the chai… ${num(s.chai.count)} so far.`);
  if (s.hasTimes && s.late.count >= 1) lines.push('Found a payment after 11 pm. Interesting…');
  if (s.food.count >= 3) lines.push(`${num(s.food.count)} food orders. Noted.`);
  else if (s.topByCount[0]) lines.push(`Someone really likes ${s.topByCount[0].name}.`);
  lines.push('Okay. Brace yourself.');
  return lines;
}
