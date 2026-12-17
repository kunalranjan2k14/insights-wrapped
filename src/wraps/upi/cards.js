import { num, rupees, rupeesFull, day, month, dayYear, escapeHtml as e, plural } from '../../core/format.js';
import { PERSONAS, DEFAULT_PERSONA } from './stats.js';

const WHATSAPP = `<svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2.5a9.5 9.5 0 0 0-8.2 14.3L2.5 21.5l4.8-1.3A9.5 9.5 0 1 0 12 2.5Z" fill="#fff" stroke="#1a1033" stroke-width="1.6"/><path d="M8.6 7.6c.3-.6.6-.6.9-.6h.6c.2 0 .4 0 .6.5l.8 1.9c.1.3 0 .5-.1.7l-.6.7c-.1.2-.2.4 0 .6.6 1 1.6 2 2.7 2.6.2.1.4.1.6-.1l.7-.8c.2-.2.4-.3.7-.2l1.8.9c.3.1.4.3.4.5 0 .6-.3 1.4-1 1.8-.7.4-1.6.5-3.2-.1a10.6 10.6 0 0 1-5.2-5c-.6-1.4-.3-2.6.1-3.1Z" fill="#1a1033"/></svg>`;

// Each card: { id, bg, fg, accent, html, count? } - count is an animated number { selector, to, format }
export function buildCards(s, { guess, isSample } = {}) {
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
    aurora: ['#ff3d7f', '#00b386', '#fff6e0'],
    bg: '#ffd23f',
    fg: '#1a1033',
    accent: '#ff3d7f',
    html: `
      <p class="kicker">Your ${e(years)} in UPI</p>
      <p class="big" data-count="${s.payments}">${num(s.payments)}</p>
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
    aurora: ['#ffd23f', '#1a1033', '#4dc3ff'],
    bg: '#00b386',
    fg: '#fff6e0',
    accent: '#1a1033',
    html: `
      <div class="deco" style="right:-30px;top:16%;font:400 380px/1 var(--display);color:#1a1033;opacity:.12">₹</div>
      <p class="kicker">Money out</p>
      <p class="big" data-count="${Math.round(s.spent)}" data-format="rupees">${e(rupees(s.spent))}</p>
      <p class="lead">That's ${e(rupeesFull(s.perDay))} a day, every day.</p>
      <p class="note">${e(month(s.topMonth))} was your biggest month. ${e(s.topWeekday)}s cost you the most.</p>`,
  });

  if (s.topByCount.length) {
    const [first, ...rest] = s.topByCount;
    cards.push({
      id: 'top',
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
        <p class="big name">${e(first.name)}</p>
        <p class="lead">${plural(first.count, 'payment')}. ${e(rupeesFull(first.amount))} in total.</p>
        ${
          rest.length
            ? `<ol class="rank">${rest
                .map((m, i) => `<li><span>${i + 2}</span><span>${e(m.name)}</span><span>${num(m.count)}×</span></li>`)
                .join('')}</ol>`
            : ''
        }`,
    });
  }

  if (s.chai.count >= 5) {
    const cupsShown = Math.min(40, Math.max(1, Math.round(s.chai.count / Math.max(1, Math.ceil(s.chai.count / 40)))));
    const perCup = Math.max(1, Math.ceil(s.chai.count / 40));
    const cup = (i) =>
      `<svg viewBox="0 0 24 24" style="animation-delay:${0.4 + i * 0.025}s" aria-hidden="true"><path d="M4 8h12v6a5 5 0 0 1-5 5H9a5 5 0 0 1-5-5V8Z" fill="#f6e7cf"/><path d="M16 10h1.5a2.5 2.5 0 0 1 0 5H16" stroke="#f6e7cf" stroke-width="2" fill="none"/><path d="M8 3c0 1.5 1.5 1.5 1.5 3M12 3c0 1.5 1.5 1.5 1.5 3" stroke="#ffb36b" stroke-width="1.6" fill="none" stroke-linecap="round"/></svg>`;
    cards.push({
      id: 'chai',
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
        <p class="big" data-count="${s.chai.count}">${num(s.chai.count)}</p>
        <p class="lead">payments of ₹${s.chai.max} or less.</p>
        <div class="cups" role="img" aria-label="${num(s.chai.count)} small payments">${Array.from({ length: cupsShown }, (_, i) => cup(i)).join('')}</div>
        <p class="note">${perCup > 1 ? `Each cup is ${perCup} payments. ` : ''}${
          s.chai.shops >= 5
            ? `${plural(s.chai.shops, 'payment')} went to chai shops by name.`
            : `${e(rupeesFull(s.chai.amount))} on the small things.`
        }</p>`,
    });
  }

  if (s.food.count >= 3) {
    cards.push({
      id: 'food',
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
        <p class="big" data-count="${s.food.count}">${num(s.food.count)}</p>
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
        <p class="big" data-count="${s.late.count}">${num(s.late.count)}</p>
        <p class="lead">late-night payments.${s.late.top ? ` Mostly ${e(s.late.top)}.` : ''}</p>
        <p class="note">That's ${Math.max(1, Math.round(s.late.share * 100))}% of everything you paid for.</p>`,
    });
  }

  cards.push({
    id: 'big',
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
      <p class="big" style="font-size:clamp(54px,17vw,92px)">${e(rupees(s.biggest.amount))}</p>
      <p class="lead">to ${e(s.biggest.name === 'Other' ? 'someone' : s.biggest.name)} on ${e(day(s.biggest.date))}.</p>
      <div class="spacer" style="flex:0 0 12px"></div>
      <p class="kicker">Busiest day</p>
      <p class="lead">${e(day(s.busiestDay.date))}: ${plural(s.busiestDay.count, 'payment')} in one day.</p>`,
  });

  cards.push({
    id: 'persona',
    aurora: ['#ffd23f', '#00b386', '#ff3d7f'],
    bg: '#7b5cff',
    fg: '#fff6e0',
    accent: '#ff3d7f',
    html: `
      <p class="kicker">Your UPI personality</p>
      <p class="big name sweep persona-name" data-final="${e(s.persona.name)}" data-slot="${e(slotNames(s.persona))}">${e(s.persona.name)}</p>
      <p class="lead">${e(s.persona.line)}</p>${guessLine(guess, s.persona, isSample)}
      <div class="share-frame glow"><img class="share-preview" alt="Your shareable card" /><span class="shine"></span></div>
      <div class="share-actions">
        <button class="btn btn-primary glow" data-act="share">Share my card</button>
        <a class="btn btn-whatsapp" data-whatsapp target="_blank" rel="noopener">${WHATSAPP}WhatsApp</a>
        <button class="btn btn-ghost btn-small" data-act="save">Save image</button>
        <button class="btn btn-ghost btn-small" data-act="restart">Start over</button>
      </div>`,
  });

  return cards;
}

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
  return [...PERSONAS, DEFAULT_PERSONA]
    .map((p) => p.name)
    .filter((n) => n !== persona.name)
    .join('|');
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
