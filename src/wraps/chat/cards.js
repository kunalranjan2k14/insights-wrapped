import { num, day, dayYear, escapeHtml as e, plural } from '../../core/format.js';
import { duration } from './personas.js';

const PALETTES = [
  {
    bg: '#2a0f4a',
    fg: '#fff5e6',
    accent: '#ffd23f',
    aurora: ['rgba(255,210,63,.3)', 'rgba(139,92,255,.55)', 'rgba(255,61,127,.35)'],
  },
  {
    bg: '#0f3d2e',
    fg: '#f2ffe0',
    accent: '#c6ff4d',
    aurora: ['rgba(198,255,77,.28)', 'rgba(0,200,140,.35)', 'rgba(77,195,255,.22)'],
  },
  {
    bg: '#ff4b3a',
    fg: '#1f0905',
    accent: '#fff1c1',
    aurora: ['rgba(255,214,102,.55)', 'rgba(255,61,127,.45)', 'rgba(255,140,60,.5)'],
  },
  {
    bg: '#06081f',
    fg: '#e8f7ff',
    accent: '#7cf3ff',
    aurora: ['rgba(77,195,255,.3)', 'rgba(107,43,255,.4)', 'rgba(124,243,255,.18)'],
  },
  {
    bg: '#3b2416',
    fg: '#f6e7cf',
    accent: '#ffb36b',
    aurora: ['rgba(255,179,107,.35)', 'rgba(160,82,45,.5)', 'rgba(255,214,150,.22)'],
  },
  {
    bg: '#f4ede1',
    fg: '#151515',
    accent: '#ff3d7f',
    aurora: ['rgba(255,61,127,.18)', 'rgba(255,200,120,.3)', 'rgba(139,92,255,.14)'],
  },
];

const hourLabel = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
const firstName = (n) => n.split(/\s+/)[0];

export function buildCards(s) {
  const cards = [];
  const people = s.people;
  const names = people.length;

  cards.push({
    ...PALETTES[0],
    bg: '#120c2b',
    fg: '#fff8ec',
    accent: '#ff7a1a',
    aurora: ['rgba(255,122,26,.55)', 'rgba(255,61,127,.45)', 'rgba(107,43,255,.5)'],
    html: `
      <p class="kicker">${e(s.name || (s.isGroup ? 'Your group chat' : 'Your chat'))}, wrapped</p>
      <p class="big" data-count="${s.total}">${num(s.total)}</p>
      <p class="lead">messages in ${plural(s.days, 'day')}${s.isGroup ? `, between ${num(names)} people` : ''}.</p>
      <p class="note">${e(dayYear(s.first))} to ${e(dayYear(s.last))}. About ${num(Math.max(1, s.perDay))} a day.</p>
      <div class="spacer"></div>
      <p class="tap-hint">Tap to continue</p>`,
  });

  // Who talks most
  const top = people.slice(0, 6);
  const max = top[0].n;
  cards.push({
    ...PALETTES[1],
    html: `
      <p class="kicker">${s.isGroup ? 'Who talks the most' : 'Who texts more'}</p>
      <p class="big name">${e(firstName(top[0].name))}</p>
      <p class="lead">${Math.round((top[0].n / s.total) * 100)}% of all messages.</p>
      <ol class="bars-list">${top
        .map(
          (p) =>
            `<li><span class="who">${e(firstName(p.name))}</span><span class="bar"><i style="width:${Math.max(3, (p.n / max) * 100)}%"></i></span><span class="n">${num(p.n)}</span></li>`
        )
        .join('')}</ol>
      ${people.length > 6 ? `<p class="note">and ${plural(people.length - 6, 'more person', 'more people')}.</p>` : ''}`,
  });

  // When the chat comes alive
  cards.push({
    ...PALETTES[3],
    html: `
      <p class="kicker">Peak hour</p>
      <p class="big">${e(hourLabel(s.peakHour))}</p>
      <p class="lead">is when this chat comes alive.</p>
      <p class="note">Busiest day: ${e(day(s.busiest.date))}, with ${plural(s.busiest.n, 'message')}. ${
        s.streak >= 3 ? `Longest streak: ${plural(s.streak, 'day')} in a row without silence.` : ''
      }</p>`,
  });

  // Reply speed
  const timed = people.filter((p) => p.replies.length >= 5 && p.replyMs);
  if (timed.length >= 2) {
    const sorted = [...timed].sort((a, b) => a.replyMs - b.replyMs);
    const fast = sorted[0];
    const slow = sorted[sorted.length - 1];
    cards.push({
      ...PALETTES[2],
      html: `
        <p class="kicker" style="color:#1f0905">Fastest fingers</p>
        <p class="big name">${e(firstName(fast.name))}</p>
        <p class="lead">replies in ${e(duration(fast.replyMs))}, typically.</p>
        <p class="note">${e(firstName(slow.name))} takes ${e(duration(slow.replyMs))}. ${slow.replyMs > 3600e3 ? 'Patience is a virtue.' : 'Still respectable.'}</p>`,
    });
  }

  // The chat's own language
  if (s.topEmojis.length || s.topWords.length) {
    cards.push({
      ...PALETTES[4],
      html: `
        <p class="kicker">The chat's language</p>
        ${
          s.topEmojis.length
            ? `<p class="big emoji-row">${s.topEmojis
                .slice(0, 3)
                .map(([em]) => e(em))
                .join(' ')}</p>`
            : ''
        }
        ${s.topEmojis.length ? `<p class="lead">${e(s.topEmojis[0][0])} was sent ${plural(s.topEmojis[0][1], 'time')}.</p>` : ''}
        ${
          s.topWords.length
            ? `<p class="note">Most-said words: ${s.topWords
                .slice(0, 4)
                .map(([w]) => `“${e(w)}”`)
                .join(', ')}.</p>`
            : ''
        }`,
    });
  }

  // One card per persona (up to 6), then the rest as a list.
  const cast = s.eligible;
  const shown = cast.slice(0, 6);
  shown.forEach((p, i) => {
    const pal = PALETTES[(i + 2) % PALETTES.length];
    cards.push({
      ...pal,
      html: `
        <p class="kicker"${pal.bg === '#ff4b3a' ? ' style="color:#1f0905"' : ''}>${e(p.name)} is…</p>
        <p class="big name">${e(p.persona.title)}</p>
        <p class="lead">${e(p.persona.line)}</p>`,
    });
  });
  if (cast.length > 6) {
    cards.push({
      ...PALETTES[5],
      html: `
        <p class="kicker">The rest of the cast</p>
        <ol class="rank">${cast
          .slice(6)
          .map(
            (p, i) =>
              `<li><span>${i + 7}</span><span>${e(firstName(p.name))}</span><span>${e(p.persona.title)}</span></li>`
          )
          .join('')}</ol>`,
    });
  }

  cards.push({
    bg: 'linear-gradient(160deg,#ff7a1a 0%,#ff3d7f 45%,#6b2bff 100%)',
    fg: '#fff8ec',
    accent: '#fff1c1',
    aurora: ['rgba(255,241,193,.5)', 'rgba(77,195,255,.35)', 'rgba(255,61,127,.5)'],
    html: `
      <p class="kicker">${s.isGroup ? 'This group is' : 'This chat is'}</p>
      <p class="big name sweep persona-name">${e(s.chatPersona.title)}</p>
      <p class="lead">${e(s.chatPersona.line)}</p>
      <div class="share-frame glow"><img class="share-preview" alt="Your shareable card" /><span class="shine"></span></div>
      <div class="share-actions">
        <button class="btn btn-primary glow" data-act="share">Share the card</button>
        <button class="btn btn-ghost btn-small" data-act="toggle-names" aria-pressed="false">Hide names</button>
        <button class="btn btn-ghost btn-small" data-act="restart">Start over</button>
      </div>`,
  });
  return cards;
}
