import { num, rupees, rupeesFull, day, month, dayYear, escapeHtml as e, plural } from '../../core/format.js';

// Each card: { id, bg, fg, accent, html, count? } - count is an animated number { selector, to, format }
export function buildCards(s) {
  const cards = [];
  const years =
    s.from.getFullYear() === s.to.getFullYear()
      ? String(s.to.getFullYear())
      : `${s.from.getFullYear()}–${String(s.to.getFullYear()).slice(2)}`;

  cards.push({
    id: 'intro',
    aurora: ['rgba(255,122,26,.55)', 'rgba(255,61,127,.45)', 'rgba(107,43,255,.5)'],
    bg: '#120c2b',
    fg: '#fff8ec',
    accent: '#ff7a1a',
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
    aurora: ['rgba(198,255,77,.28)', 'rgba(0,200,140,.35)', 'rgba(77,195,255,.22)'],
    bg: '#0f3d2e',
    fg: '#f2ffe0',
    accent: '#c6ff4d',
    html: `
      <div class="deco" style="right:-60px;top:22%;font:800 340px/1 var(--display);color:#c6ff4d;opacity:.08">₹</div>
      <p class="kicker">Money out</p>
      <p class="big" data-count="${Math.round(s.spent)}" data-format="rupees">${e(rupees(s.spent))}</p>
      <p class="lead">That's ${e(rupeesFull(s.perDay))} a day, every day.</p>
      <p class="note">${e(month(s.topMonth))} was your biggest month. ${e(s.topWeekday)}s cost you the most.</p>`,
  });

  if (s.topByCount.length) {
    const [first, ...rest] = s.topByCount;
    cards.push({
      id: 'top',
      aurora: ['rgba(255,210,63,.3)', 'rgba(139,92,255,.55)', 'rgba(255,61,127,.35)'],
      bg: '#2a0f4a',
      fg: '#fff5e6',
      accent: '#ffd23f',
      html: `
        <div class="deco" style="left:-20%;bottom:-10%;width:90%;aspect-ratio:1;border-radius:40%;background:#ffd23f;opacity:.12;transform:rotate(18deg)"></div>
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
      aurora: ['rgba(255,179,107,.35)', 'rgba(160,82,45,.5)', 'rgba(255,214,150,.22)'],
      bg: '#3b2416',
      fg: '#f6e7cf',
      accent: '#ffb36b',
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
      aurora: ['rgba(255,214,102,.55)', 'rgba(255,61,127,.45)', 'rgba(255,140,60,.5)'],
      bg: '#ff4b3a',
      fg: '#1f0905',
      accent: '#fff1c1',
      html: `
        <div class="deco" style="right:-22%;bottom:-8%;width:85%;aspect-ratio:1;border-radius:50%;border:34px solid #fff1c1;opacity:.28"></div>
        <p class="kicker" style="color:#1f0905">Delivery report</p>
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
      aurora: ['rgba(77,195,255,.3)', 'rgba(107,43,255,.4)', 'rgba(124,243,255,.18)'],
      bg: '#06081f',
      fg: '#e8f7ff',
      accent: '#7cf3ff',
      html: `
        <div class="deco stars" style="inset:0">${stars}</div>
        <div class="deco" style="right:22%;bottom:16%;width:120px;height:120px;border-radius:50%;box-shadow:-30px 14px 0 0 #fff4c4"></div>
        <p class="kicker">After 11 pm</p>
        <p class="big" data-count="${s.late.count}">${num(s.late.count)}</p>
        <p class="lead">late-night payments.${s.late.top ? ` Mostly ${e(s.late.top)}.` : ''}</p>
        <p class="note">That's ${Math.max(1, Math.round(s.late.share * 100))}% of everything you paid for.</p>`,
    });
  }

  cards.push({
    id: 'big',
    aurora: ['rgba(255,61,127,.18)', 'rgba(255,200,120,.3)', 'rgba(139,92,255,.14)'],
    bg: '#f4ede1',
    fg: '#151515',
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
    aurora: ['rgba(255,241,193,.5)', 'rgba(77,195,255,.35)', 'rgba(255,61,127,.5)'],
    bg: 'linear-gradient(160deg,#ff7a1a 0%,#ff3d7f 45%,#6b2bff 100%)',
    fg: '#fff8ec',
    accent: '#fff1c1',
    html: `
      <p class="kicker">Your UPI personality</p>
      <p class="big name sweep persona-name">${e(s.persona.name)}</p>
      <p class="lead">${e(s.persona.line)}</p>
      <div class="share-frame glow"><img class="share-preview" alt="Your shareable card" /><span class="shine"></span></div>
      <div class="share-actions">
        <button class="btn btn-primary glow" data-act="share">Share my card</button>
        <button class="btn btn-ghost btn-small" data-act="save">Save image</button>
        <button class="btn btn-ghost btn-small" data-act="restart">Start over</button>
      </div>`,
  });

  return cards;
}
