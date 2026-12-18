import { icon } from './icons.js';
// Stage 3: small games and charts inside the UPI story. Each game is HTML for
// the card (wrapped in [data-interactive] so taps don't skip the card) plus a
// mount(el) that wires it up the first time the card is shown.
import { num, plural, month, rupees, escapeHtml as e } from '../../core/format.js';
import { feel, reduced, spin, confetti } from '../../core/fx.js';

// How a guess feels: a chime when close, a friendly bwomp when far off.
const scoreFeel = (score) => feel(score >= 80 ? 'right' : score >= 60 ? 'close' : 'wrong');

// Show something that waited for an answer, at once: its arrival animation
// was timed from when the card opened, which may be seconds ago.
export function unhide(el) {
  if (!el) return;
  el.hidden = false;
  el.style.setProperty('--d', '0s');
}

// --- Guess first: a slider before the real number, then a self-awareness score.

export function guessHtml(s) {
  const step = s.payments * 3 >= 2000 ? 50 : s.payments * 3 >= 300 ? 10 : 1;
  const max = Math.max(10, Math.ceil((s.payments * 3) / step) * step);
  const start = Math.round(max / 2 / step) * step;
  return `<div class="guess" data-interactive>
      <label class="guess-q" for="guess-input">Guess first: how many payments did you make?</label>
      <output class="guess-val" for="guess-input">${num(start)}</output>
      <input id="guess-input" class="guess-input" type="range" min="0" max="${max}" step="${step}" value="${start}" />
      <button class="btn btn-small guess-lock">Lock it in</button>
    </div>`;
}

export function selfAwareness(guess, actual) {
  return Math.max(0, Math.round(100 - (Math.abs(guess - actual) / actual) * 100));
}

function quip(score) {
  if (score >= 90) return 'Scarily accurate.';
  if (score >= 60) return 'Not bad. Not great.';
  if (score >= 30) return 'You have no idea, do you?';
  return 'Your phone knows you better than you do.';
}

export function mountGuess(el, s, { countUp }) {
  const box = el.querySelector('.guess');
  const input = box.querySelector('.guess-input');
  const out = box.querySelector('.guess-val');
  input.addEventListener('input', () => {
    out.textContent = num(+input.value);
  });
  box.querySelector('.guess-lock').addEventListener('click', () => {
    const guess = +input.value;
    const score = selfAwareness(guess, s.payments);
    addScore(el, score);
    const p = document.createElement('p');
    p.className = 'score';
    p.textContent = `You guessed ${num(guess)}. Self-awareness: ${score}%. ${quip(score)}`;
    box.replaceWith(p);
    el.querySelector('.big').removeAttribute('aria-label');
    countUp();
    scoreFeel(score);
  });
}

// --- Scratch card: the money-out amount sits under a layer you rub off.

export function scratchHtml(inner) {
  return `<div class="scratch-wrap" data-interactive>${inner}<canvas class="scratch" aria-hidden="true"></canvas><button class="scratch-skip btn-small">Reveal</button></div>`;
}

export function mountScratch(card) {
  const wrap = card.querySelector('.scratch-wrap');
  const canvas = wrap.querySelector('.scratch');
  const big = wrap.querySelector('.big');
  big.setAttribute('aria-hidden', 'true');
  const done = () => {
    big.removeAttribute('aria-hidden');
    card.classList.add('scratched');
    feel('coins');
  };
  wrap.querySelector('.scratch-skip').addEventListener('click', done);
  const w = wrap.offsetWidth;
  const h = wrap.offsetHeight;
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = w * dpr;
  canvas.height = h * dpr;
  const g = canvas.getContext('2d');
  g.scale(dpr, dpr);
  g.fillStyle = '#1a1033';
  g.fillRect(0, 0, w, h);
  g.fillStyle = 'rgba(255,210,63,0.5)';
  for (let y = 6; y < h; y += 12) for (let x = 6; x < w; x += 12) g.fillRect(x - 1.5, y - 1.5, 3, 3);
  g.fillStyle = '#ffd23f';
  let size = 22;
  g.font = `800 ${size}px "Baloo 2", sans-serif`;
  while (g.measureText('SCRATCH TO SEE THE DAMAGE').width > w - 24 && size > 12) {
    size--;
    g.font = `800 ${size}px "Baloo 2", sans-serif`;
  }
  g.textAlign = 'center';
  g.textBaseline = 'middle';
  g.fillText('SCRATCH TO SEE THE DAMAGE', w / 2, h / 2);
  g.globalCompositeOperation = 'destination-out';

  let down = false;
  let strokes = 0;
  const at = (ev) => {
    const r = canvas.getBoundingClientRect();
    return [((ev.clientX - r.left) * w) / r.width, ((ev.clientY - r.top) * h) / r.height];
  };
  const rub = (ev) => {
    const [x, y] = at(ev);
    g.beginPath();
    g.arc(x, y, 26, 0, Math.PI * 2);
    g.fill();
    feel('scratch');
    if (++strokes % 8 === 0) check();
  };
  // Done once half the cover is gone (sampled on a coarse grid).
  const check = () => {
    const data = g.getImageData(0, 0, canvas.width, canvas.height).data;
    let clear = 0;
    let all = 0;
    for (let y = 0; y < canvas.height; y += 8) {
      for (let x = 0; x < canvas.width; x += 8) {
        all++;
        if (data[(y * canvas.width + x) * 4 + 3] === 0) clear++;
      }
    }
    if (clear / all > 0.5 && !card.classList.contains('scratched')) done();
  };
  canvas.addEventListener('pointerdown', (ev) => {
    down = true;
    canvas.setPointerCapture?.(ev.pointerId);
    rub(ev);
  });
  canvas.addEventListener('pointermove', (ev) => down && rub(ev));
  const up = () => {
    if (!down) return;
    down = false;
    check();
  };
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
}

// --- Your year, day by day: a heatmap of the last 53 weeks of the statement.

const SHORT_MONTH = new Intl.DateTimeFormat('en-IN', { month: 'short' });
const WEEKDAY_DAY = new Intl.DateTimeFormat('en-IN', { weekday: 'short', day: 'numeric', month: 'short' });

const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;

export function longestStreak(daily) {
  const days = [...daily].map((d) => new Date(d.date.getFullYear(), d.date.getMonth(), d.date.getDate()));
  days.sort((a, b) => a - b);
  let best = days.length ? 1 : 0;
  let run = 1;
  for (let i = 1; i < days.length; i++) {
    const gap = Math.round((days[i] - days[i - 1]) / 86400000);
    run = gap === 1 ? run + 1 : 1;
    best = Math.max(best, run);
  }
  return best;
}

// The heatmap shows the 53 weeks up to the statement's last day; a longer
// statement only counts its days inside that window.
export function heatmapWindow(s) {
  const end = new Date(s.to.getFullYear(), s.to.getMonth(), s.to.getDate() + (6 - s.to.getDay()));
  const start = new Date(end.getFullYear(), end.getMonth(), end.getDate() - 53 * 7 + 1);
  const daily = s.daily.filter((d) => d.date >= start);
  const busiest = daily.reduce((a, b) => (b.count > a.count ? b : a), daily[0]);
  return { start, end, daily, busiest, longer: s.from < start };
}

export function heatmapHtml(s) {
  const { start, end, daily, busiest } = heatmapWindow(s);
  const counts = new Map(daily.map((d) => [dayKey(d.date), d.count]));
  const max = Math.max(...counts.values());
  const top = dayKey(busiest.date);
  const from = new Date(s.from.getFullYear(), s.from.getMonth(), s.from.getDate());
  const cells = [];
  const monthStarts = []; // [week column, date] for every 1st of a month
  let n = 0;
  for (let d = start; d <= end; d = new Date(d.getFullYear(), d.getMonth(), d.getDate() + 1)) {
    const k = dayKey(d);
    if (d.getDate() === 1) monthStarts.push([Math.floor(n / 7), d]);
    const c = counts.get(k) || 0;
    if (d < from || d > s.to) cells.push('<i class="out"></i>');
    else {
      const level = c ? Math.min(4, 1 + Math.floor((c / max) * 4)) : 0;
      cells.push(
        `<i class="l${level}${k === top ? ' top' : ''}" data-day="${k}" style="--w:${Math.floor(n / 7) * 12}"></i>`
      );
    }
    n++;
  }
  // Two half-years, one above the other, so the squares stay big enough to see.
  // Each has month names along the top and weekday names down the side.
  const twoYears = start.getFullYear() !== end.getFullYear();
  const half = (from, weeks) => {
    const to = from + weeks;
    const labels = monthStarts
      .filter(([w]) => w >= from && w < to)
      .map(([w, d]) => {
        const name =
          SHORT_MONTH.format(d) +
          (twoYears && (d.getMonth() === 0 || w === 0) ? ` ’${String(d.getFullYear()).slice(2)}` : '');
        return `<span style="grid-column:${w - from + 1} / span 4">${name}</span>`;
      })
      .join('');
    return `<div class="heat-half" style="--weeks:${weeks}">
        <div class="heat-months" aria-hidden="true">${labels}</div>
        <div class="heat-days" aria-hidden="true"><span></span><span>Mon</span><span></span><span>Wed</span><span></span><span>Fri</span><span></span></div>
        <div class="heat">${cells.slice(from * 7, to * 7).join('')}</div>
      </div>`;
  };
  return `<div class="heat-wrap" data-interactive role="img" aria-label="${num(daily.length)} days with payments">
      ${half(0, 27)}${half(27, Math.ceil(n / 7) - 27)}
    </div>
    <p class="heat-day" aria-live="polite">Tap any square to see that day.</p>`;
}

// Tap a square: that day's payments and where they went (on screen only, never shared).
export function mountHeatmap(card, s) {
  const days = new Map(heatmapWindow(s).daily.map((d) => [dayKey(d.date), d]));
  const out = card.querySelector('.heat-day');
  card.querySelector('.heat-wrap').addEventListener('click', (ev) => {
    const cell = ev.target.closest('i[data-day]');
    if (!cell) return;
    card.querySelectorAll('.heat i.picked').forEach((c) => c.classList.remove('picked'));
    cell.classList.add('picked');
    const [y, m, dd] = cell.dataset.day.split('-').map(Number);
    const d = days.get(cell.dataset.day);
    const when = WEEKDAY_DAY.format(new Date(y, m, dd));
    if (!d) {
      out.textContent = `${when}: no payments. A rare day off.`;
      feel('empty');
      return;
    }
    const where = d.places
      .slice(0, 3)
      .map((p) => (p.count > 1 ? `${p.name} ×${p.count}` : p.name))
      .join(', ');
    const more = d.places.length > 3 ? ` and ${plural(d.places.length - 3, 'more place')}` : '';
    out.textContent = `${when}: ${plural(d.count, 'payment')}. ${where}${more}.`;
    feel('pop', Math.min(1, d.count / 12));
  });
}

// --- Money clock: payments by hour, round a 24-hour dial.

export function hourLabel(h) {
  return `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
}

export function clockHtml(s) {
  const max = Math.max(...s.byHour);
  const bars = s.byHour
    .map((c, h) => {
      const len = 6 + (c / max) * 66;
      const a = (h / 24) * 360;
      return `<rect class="h${h === s.peakHour ? ' peak' : ''}" x="146" y="${150 - 46 - len}" width="8" height="${len}" rx="4" transform="rotate(${a} 150 150)" style="--i:${h}"></rect>`;
    })
    .join('');
  const label = (h, x, y) => `<text x="${x}" y="${y}">${hourLabel(h)}</text>`;
  return `<svg class="clock waiting" viewBox="0 0 300 300" role="img" aria-label="Payments by hour, busiest around ${hourLabel(s.peakHour)}">
      <circle cx="150" cy="150" r="40" />
      ${bars}
      ${label(0, 150, 16)}${label(6, 284, 155)}${label(12, 150, 294)}${label(18, 16, 155)}
    </svg>`;
}

// --- The race for #1: back one of your top five, then watch them race month by month.

export function raceHtml(s) {
  return `<div class="race" style="--n:${s.race.series.length}" data-interactive>
      <p class="race-month">Pick a winner</p>
      <p class="race-callout" aria-live="polite"></p>
      ${s.race.series
        .map(
          (r, i) =>
            `<button class="lane" style="--r:${i}"><span class="who">${e(r.name)}</span><span class="bar"><i></i></span><span class="n">0</span></button>`
        )
        .join('')}
    </div>
    <p class="race-verdict" aria-live="polite"></p>`;
}

// Overtakes, month by month: someone passes someone who was ahead of them.
// One per month, the one highest up the table.
export function overtakes(race) {
  const rankAt = (k) => {
    const order = race.series
      .map((r, i) => i)
      .sort((a, b) => race.series[b].counts[k] - race.series[a].counts[k] || a - b);
    return order.reduce((m, i, rank) => m.set(i, rank), new Map());
  };
  const out = [];
  for (let k = 1; k < race.months.length; k++) {
    const before = rankAt(k - 1);
    const now = rankAt(k);
    let best = null;
    race.series.forEach((r, i) =>
      race.series.forEach((q, j) => {
        const passed = before.get(i) > before.get(j) && now.get(i) < now.get(j) && r.counts[k] > q.counts[k];
        if (passed && (!best || now.get(i) < best.place)) best = { k, who: r.name, over: q.name, place: now.get(i) };
      })
    );
    if (best) out.push(best);
  }
  return out;
}

const ordinal = (n) => `${n}${['th', 'st', 'nd', 'rd'][n % 100 > 10 && n % 100 < 14 ? 0 : n % 10] || 'th'}`;

export function mountRace(card, s, onDone) {
  const race = card.querySelector('.race');
  const lanes = [...race.querySelectorAll('.lane')];
  const final = Math.max(...s.race.series.map((r) => r.counts.at(-1)));
  let order = [];
  const show = (k) => {
    const now = s.race.series.map((r, i) => ({ i, n: r.counts[k] }));
    order = [...now].sort((a, b) => b.n - a.n || a.i - b.i);
    order.forEach(({ i, n }, rank) => {
      const lane = lanes[i];
      lane.style.setProperty('--rank', rank);
      lane.classList.toggle('leader', rank === 0 && n > 0);
      lane.querySelector('i').style.width = `${(n / final) * 100}%`;
      lane.querySelector('.n').textContent = num(n);
    });
    race.querySelector('.race-month').textContent = month(s.race.months[k]);
  };
  const calls = new Map(overtakes(s.race).map((o) => [o.k, o]));
  const callout = race.querySelector('.race-callout');
  const last = s.race.months.length - 1;
  const finish = (pick) => {
    show(last);
    race.classList.remove('running');
    race.classList.add('done');
    const rank = order.findIndex((o) => o.i === pick);
    addScore(card, rank === 0 ? 100 : 0);
    card.querySelector('.race-verdict').textContent =
      rank === 0 ? 'Your pick won. Called it.' : `Your pick came ${ordinal(rank + 1)}. Never bet on a race.`;
    feel(rank === 0 ? 'win' : 'wrong');
    onDone?.();
  };
  const go = (pick) => {
    if (race.classList.contains('running') || race.classList.contains('done')) return;
    lanes[pick].classList.add('picked');
    lanes.forEach((l) => l.setAttribute('aria-disabled', 'true'));
    feel('go');
    if (reduced()) return finish(pick);
    race.classList.add('running');
    let k = 0;
    show(0);
    const tick = () => {
      // Left the card mid-race: skip to the result.
      if (!card.isConnected) return;
      if (k >= last || !card.classList.contains('active')) return finish(pick);
      k++;
      show(k);
      const c = calls.get(k);
      if (c) {
        callout.textContent = `${c.who} overtakes ${c.over}!`;
        feel('overtake');
      } else feel('tick', k / last);
      setTimeout(tick, 330);
    };
    setTimeout(tick, 400);
  };
  lanes.forEach((l, i) => l.addEventListener('click', () => go(i)));
}

// --- This or that: which got more of your payments?

export function versusPair(s) {
  // [label, payments, money]
  const options = [
    ['Chai & tiny payments', s.chai.count, s.chai.amount],
    ['Food delivery', s.food.count, s.food.amount],
    ['Quick commerce', s.quick.count, s.quick.amount],
    ['Cabs, autos & metro', s.travel.count, s.travel.amount],
  ]
    .filter(([, n]) => n >= 3)
    .sort((a, b) => b[1] - a[1]);
  if (options.length < 2 || options[0][1] === options[1][1]) return null;
  // Show them in a fixed (alphabetical) order so the winner isn't always first.
  return [options[0], options[1]].sort((a, b) => a[0].localeCompare(b[0]));
}

export function versusHtml(pair) {
  return `<div class="vs" data-interactive>
      ${pair.map(([label], i) => `<button data-pick="${i}"><span>${e(label)}</span><b></b></button>`).join('<span class="vs-or">or</span>')}
    </div>
    <p class="vs-verdict" aria-live="polite"></p>
    ${pair[0][2] !== pair[1][2] ? quizHtml('Round two: which cost you more money?', [pair[0][0], pair[1][0]], { hidden: true }) : ''}`;
}

export function mountVersus(card, pair) {
  const box = card.querySelector('.vs');
  const win = pair[0][1] > pair[1][1] ? 0 : 1;
  box.querySelectorAll('button').forEach((b) =>
    b.addEventListener('click', () => {
      if (box.classList.contains('answered')) return;
      const pick = +b.dataset.pick;
      box.classList.add('answered');
      box.querySelectorAll('button').forEach((x, i) => {
        x.querySelector('b').textContent = plural(pair[i][1], 'payment');
        x.classList.toggle('win', i === win);
        x.classList.toggle('picked', i === pick);
      });
      card.querySelector('.vs-verdict').textContent =
        pick === win
          ? 'Correct. You know exactly who you are.'
          : `Nope. ${pair[win][0]} won, ${num(pair[win][1])} to ${num(pair[1 - win][1])}.`;
      feel(pick === win ? 'right' : 'wrong');
      addScore(card, pick === win ? 100 : 0);
      unhide(card.querySelector('.quiz'));
    })
  );
  // Round two: by money. Amounts show on screen only; the share stays on counts.
  if (card.querySelector('.quiz')) {
    const rich = pair[0][2] > pair[1][2] ? 0 : 1;
    mountQuiz(card, {
      answer: rich,
      verdict: (right) =>
        `${right ? 'Right.' : 'Nope.'} ${pair[rich][0]}: ${rupees(pair[rich][2])}. ${pair[1 - rich][0]}: ${rupees(pair[1 - rich][2])}.`,
    });
  }
}

// --- Chai pour: tap or hold, the cups fill one by one and the count ticks up.

export function mountPour(card, { countUp }) {
  const cups = [...card.querySelectorAll('.cups svg')];
  const btn = card.querySelector('.pour');
  const big = card.querySelector('.big');
  const total = +big.dataset.count;
  const tickUp = () => {
    big.textContent = k >= cups.length ? num(total) : num(Math.round((k / cups.length) * total));
  };
  let k = 0;
  if (reduced()) {
    cups.forEach((c) => c.classList.add('full'));
    btn.remove();
    countUp();
    return;
  }
  let timer = null;
  const stop = () => {
    clearInterval(timer);
    timer = null;
  };
  const pourOne = () => {
    cups[k++].classList.add('full');
    tickUp();
    feel('pour');
    if (k >= cups.length) {
      stop();
      btn.textContent = 'All poured. Cheers.';
      btn.disabled = true;
      big.classList.remove('held');
    }
  };
  const start = (ev) => {
    ev.preventDefault();
    if (timer || k >= cups.length) return;
    pourOne();
    timer = setInterval(() => k < cups.length && pourOne(), 60);
  };
  btn.addEventListener('pointerdown', start);
  btn.addEventListener('pointerup', stop);
  btn.addEventListener('pointerleave', stop);
  btn.addEventListener('pointercancel', stop);
  btn.addEventListener('contextmenu', (ev) => ev.preventDefault());
  // Keyboard: Enter or Space pours the lot.
  btn.addEventListener('click', (ev) => {
    if (ev.detail !== 0) return;
    while (k < cups.length) pourOne();
  });
}

// --- Quick questions: pick an answer, then see if you were right.

export function quizHtml(question, labels, { hidden = false } = {}) {
  return `<div class="quiz" data-interactive${hidden ? ' hidden' : ''}>
      <p class="quiz-q">${e(question)}</p>
      <div class="quiz-opts">${labels.map((l) => `<button>${e(l)}</button>`).join('')}</div>
      <p class="quiz-verdict" aria-live="polite"></p>
    </div>`;
}

export function mountQuiz(card, { answer, verdict, onAnswer }) {
  const box = card.querySelector('.quiz');
  const buttons = [...box.querySelectorAll('button')];
  buttons.forEach((b, pick) =>
    b.addEventListener('click', () => {
      if (box.classList.contains('answered')) return;
      const right = pick === answer;
      box.classList.add('answered', right ? 'right' : 'wrong');
      buttons.forEach((x, i) => {
        x.classList.toggle('win', i === answer);
        x.classList.toggle('picked', i === pick);
      });
      box.querySelector('.quiz-verdict').textContent = verdict(right);
      addScore(card, right ? 100 : 0);
      feel(right ? 'right' : 'wrong');
      onAnswer?.(right);
    })
  );
}

// "More or less than N?": a believable wrong number, well clear of the real one.
// Amounts are rounded to two figures (₹4,800) so they look like a guess.
export function decoy(n, round = Math.round) {
  const d = round(Math.round(n) % 2 ? n * 1.6 : n * 0.6);
  return d === round(n) ? d + 1 : Math.max(1, d);
}

export const twoFigures = (x) => {
  const p = 10 ** Math.max(0, Math.floor(Math.log10(x)) - 1);
  return Math.round(x / p) * p;
};

// Heatmap: which month had the most payments? The real one, the runner-up and
// the quietest, in calendar order. Null if there's no clear winner.
export function busiestMonthQuiz(s) {
  const byMonth = new Map();
  for (const d of heatmapWindow(s).daily) {
    const k = `${d.date.getFullYear()}-${String(d.date.getMonth()).padStart(2, '0')}`;
    const m = byMonth.get(k) || { date: new Date(d.date.getFullYear(), d.date.getMonth(), 1), count: 0 };
    m.count += d.count;
    byMonth.set(k, m);
  }
  const months = [...byMonth.values()].sort((a, b) => b.count - a.count || a.date - b.date);
  const top = months[0];
  const others = months.filter((m) => m.count < top.count);
  if (!others.length) return null;
  const picks = [...new Set([others[0], others.at(-1)])];
  const options = [top, ...picks].sort((a, b) => a.date - b.date);
  const twoYears = new Set(options.map((m) => m.date.getFullYear())).size > 1;
  const label = (m) => (twoYears ? `${month(m.date)} ${m.date.getFullYear()}` : month(m.date));
  return { labels: options.map(label), answer: options.indexOf(top), top, topLabel: label(top) };
}

// Your #1: the real one and up to two others with fewer payments, by name.
export function topQuiz(s) {
  const [first, ...rest] = s.topByCount;
  const others = rest.filter((m) => m.count < first.count).slice(0, 2);
  if (!first || !others.length) return null;
  const options = [first, ...others].sort((a, b) => a.name.localeCompare(b.name));
  return { labels: options.map((m) => m.name), answer: options.indexOf(first) };
}

// --- Money clock: guess your busiest hour, then the dial fills in.

export function clockGuessHtml() {
  return `<div class="guess" data-interactive>
      <label class="guess-q" for="clock-input">When do you pay the most?</label>
      <output class="guess-val" for="clock-input">12 pm</output>
      <input id="clock-input" class="guess-input" type="range" min="0" max="23" step="1" value="12" />
      <button class="btn btn-small guess-lock">Lock it in</button>
    </div>`;
}

export const hoursApart = (a, b) => Math.min(Math.abs(a - b), 24 - Math.abs(a - b));

export function mountClock(card, s) {
  const box = card.querySelector('.guess');
  const input = box.querySelector('.guess-input');
  const out = box.querySelector('.guess-val');
  input.addEventListener('input', () => {
    out.textContent = hourLabel(+input.value);
  });
  box.querySelector('.guess-lock').addEventListener('click', () => {
    const g = +input.value;
    const d = hoursApart(g, s.peakHour);
    addScore(card, Math.round(100 - (d / 12) * 100));
    const p = document.createElement('p');
    p.className = 'score';
    p.textContent =
      d === 0
        ? `You guessed ${hourLabel(g)}. Spot on. You know your habits.`
        : `You guessed ${hourLabel(g)}. Off by ${plural(d, 'hour')}. ${d <= 2 ? 'Close.' : 'Your wallet keeps its own hours.'}`;
    box.replaceWith(p);
    card.querySelector('.clock').classList.remove('waiting');
    card.querySelectorAll('.after-guess').forEach(unhide);
    feel(d === 0 ? 'right' : d <= 2 ? 'close' : 'wrong');
  });
}

// --- After 11 pm: catch five shooting stars to see the number.

// Where each star starts its run (x %, y %), how long one run takes and how
// far into its run it starts (s), so they don't fly in a bunch.
const STARS = [
  [78, 4, 2.6, 0],
  [100, 30, 3.1, -1.5],
  [62, 20, 2.8, -0.6],
  [108, 0, 3.4, -2.3],
  [90, 46, 2.9, -1.0],
];

export function starsHtml() {
  return `<div class="catch" data-interactive>
      <p class="catch-q">Catch the shooting stars to see it. <span class="catch-n">0 of ${STARS.length}</span></p>
      <div class="catch-field">${STARS.map(
        ([x, y, t, start], i) =>
          `<button class="catch-star" style="left:${x}%;top:${y}%;--i:${i};--t:${t}s;--start:${start}s" aria-label="Star ${i + 1} of ${STARS.length}">★</button>`
      ).join('')}</div>
    </div>`;
}

export function mountStars(card, { countUp }) {
  const stars = [...card.querySelectorAll('.catch-star')];
  let caught = 0;
  stars.forEach((b) =>
    b.addEventListener('click', () => {
      if (b.classList.contains('caught')) return;
      b.classList.add('caught');
      b.setAttribute('aria-disabled', 'true');
      caught++;
      card.querySelector('.catch-n').textContent = `${caught} of ${stars.length}`;
      if (caught === stars.length) {
        card.querySelector('.catch-q').textContent = 'Night owl confirmed.';
        countUp();
        feel('win');
      } else feel('star', caught);
    })
  );
}

// --- Biggest payment: more or less than a made-up amount?

export function mountBiggest(card, amount, fake) {
  mountQuiz(card, {
    answer: amount > fake ? 0 : 1,
    verdict: (right) => (right ? 'Right. That one stuck with you.' : 'Wrong way. You blocked it out, clearly.'),
    onAnswer: () => {
      card.querySelector('.big').textContent = rupees(amount);
    },
  });
}

// --- Personality: the reel spins until you stop it. It lands on yours either way.

export function mountReel(card, names) {
  const el = card.querySelector('.persona-name');
  const btn = card.querySelector('.reel-stop');
  const land = () => {
    // Landed: give back the room kept for the longest name.
    el.style.minHeight = '';
    confetti(card.closest('.stage'));
    feel('win');
  };
  if (reduced()) {
    btn.remove();
    showTally(card);
    spin(el, names, land);
    return;
  }
  // Keep the name's box as tall as the tallest name, so the button doesn't jump.
  const tallest = Math.max(
    ...[el.dataset.final, ...names].map((n) => {
      el.textContent = n;
      return el.offsetHeight;
    })
  );
  el.style.minHeight = `${tallest}px`;
  el.setAttribute('data-interactive', '');
  card.classList.add('reeling');
  el.classList.add('spinning');
  let k = 0;
  let stopped = false;
  const stop = (byHand) => {
    if (stopped) return;
    stopped = true;
    if (byHand === true) feel('clunk');
    clearInterval(loop);
    clearTimeout(auto);
    btn.remove();
    el.removeAttribute('data-interactive');
    card.classList.remove('reeling');
    showTally(card);
    if (card.isConnected) spin(el, names, land);
  };
  const loop = setInterval(() => {
    if (!card.isConnected || !card.classList.contains('active')) return stop();
    el.textContent = names[k++ % names.length];
    feel('slot');
  }, 90);
  // Nobody gets stuck: it stops by itself after a few seconds.
  const auto = setTimeout(stop, 6000);
  btn.addEventListener('click', () => stop(true));
  el.addEventListener('click', () => stop(true));
}

// --- Self-awareness across every game: each card keeps the scores it earned
// (0–100), and the personality card adds them up at the end.

export function addScore(card, n) {
  card.dataset.scores = `${card.dataset.scores || ''} ${n}`.trim();
}

export function totalScore(scores) {
  return scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : null;
}

function showTally(card) {
  const scores = [...(card.closest('.stage')?.querySelectorAll('.card[data-scores]') || [])].flatMap((c) =>
    c.dataset.scores.split(' ').map(Number)
  );
  const total = totalScore(scores);
  const el = card.querySelector('.tally');
  if (total === null || !el) return;
  el.textContent = `Self-awareness across ${plural(scores.length, 'game')}: ${total}%. ${quip(total)}`;
  unhide(el);
}

// --- Your #1: after naming them, guess how many times you paid them.

export function countGuessHtml(name, count, { hidden = false } = {}) {
  const max = Math.max(10, Math.ceil((count * 3) / 10) * 10);
  const step = max >= 300 ? 5 : 1;
  const start = Math.round(max / 2 / step) * step;
  return `<div class="guess count-guess" data-interactive${hidden ? ' hidden' : ''}>
      <label class="guess-q" for="count-input">How many times did you pay ${e(name)}?</label>
      <output class="guess-val" for="count-input">${num(start)}</output>
      <input id="count-input" class="guess-input" type="range" min="0" max="${max}" step="${step}" value="${start}" />
      <button class="btn btn-small guess-lock">Lock it in</button>
    </div>`;
}

export function mountCountGuess(card, count) {
  const box = card.querySelector('.count-guess');
  const input = box.querySelector('.guess-input');
  const out = box.querySelector('.guess-val');
  input.addEventListener('input', () => {
    out.textContent = num(+input.value);
  });
  box.querySelector('.guess-lock').addEventListener('click', () => {
    const guess = +input.value;
    const score = selfAwareness(guess, count);
    addScore(card, score);
    const p = document.createElement('p');
    p.className = 'score';
    p.textContent = `You guessed ${num(guess)}. It was ${num(count)}. Self-awareness: ${score}%.`;
    box.replaceWith(p);
    card.querySelectorAll('[data-after-count]').forEach(unhide);
    scoreFeel(score);
  });
}

// --- Badges: a grid to collect. Tap one to see what it's for.
export function badgesHtml(s, all) {
  const got = new Set(s.badges.map((b) => b.id));
  return `<div class="badges" data-interactive role="group" aria-label="Badges">${all
    .map((b) =>
      got.has(b.id)
        ? `<button class="badge got" data-badge="${b.id}" aria-label="${e(b.name)}">${icon(b.id, 34)}</button>`
        : `<button class="badge" data-badge="${b.id}" aria-label="Locked: ${e(b.name)}">${icon('lock', 26)}</button>`
    )
    .join('')}</div>
    <p class="badge-why" aria-live="polite">Tap a badge to see what it's for.</p>`;
}
export function mountBadges(card, all) {
  const why = card.querySelector('.badge-why');
  card.querySelectorAll('.badge').forEach((btn) =>
    btn.addEventListener('click', () => {
      const b = all.find((x) => x.id === btn.dataset.badge);
      const got = btn.classList.contains('got');
      card.querySelectorAll('.badge').forEach((x) => x.classList.toggle('picked', x === btn));
      why.textContent = got ? `${b.name}: ${b.why}.` : `Locked. ${b.name}: ${b.why}.`;
      feel(got ? 'coins' : 'locked');
    })
  );
}

// Three numbers to pick from, the real one among them, in a fixed shuffled order.
export function numberChoices(n) {
  const opts = [...new Set([n, n + 2, Math.max(1, n - 1), n + 4])].slice(0, 3);
  const order = n % 3;
  const labels = [...opts.slice(order), ...opts.slice(0, order)];
  return { labels: labels.map(String), answer: labels.indexOf(n) };
}
