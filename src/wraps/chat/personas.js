// Measures each person in a chat and gives everyone a distinct, quirky persona,
// plus one persona for the chat as a whole. Everything is counts and timing:
// no message text leaves this function except the chat's top words and emojis.

import { num } from '../../core/format.js';

const GAP_NEW_CONVO = 6 * 3600e3; // silence that makes the next message a conversation starter
const REPLY_WINDOW = 12 * 3600e3;

const RX = {
  gm: /\b(good\s?morning|gm|gud\s?mrng|suprabhat|shubh\s?prabhat|morning all|subh\s?prabhat)\b/i,
  laugh: /(ha){2,}|\bl+o+l+\b|\blmao|\brofl|\bhehe|😂|🤣|😆/i,
  short:
    /^(ok|okay|okk+|k|kk|hmm+|hm+|accha|acha|achha|haan|han|ha|yes|no|ya|yaa|yeah|yup|nope|sure|done|cool|nice|theek hai|thik hai)[.!]*$/i,
  omw: /\b(on (the|my) way|omw|reaching|5 ?min(s|ute)?|five min|nikal (raha|rahi|gaya|gayi)|aa (raha|rahi)|almost there|coming)\b/i,
  sorry: /\b(sorry|sry|soz|maaf|my bad)\b/i,
  plan: /\b(plan|let'?s (meet|go|do)|chalo|kab milte|this weekend|party|trip|outing)\b/i,
  emoji: /\p{Extended_Pictographic}/gu,
};

const STOP = new Set(
  `a an the and or but if to of in on at for with is are was were be been am i you he she it we they me my your our their this that these those
  so not no yes ok okay hai hain ho tha thi the ka ki ke ko se me mein main mai tu tum aap kya ye yeh wo woh na nahi to bhi hi aur par toh kar karo
  just do did done have has had will can get got go going also then there here what when where who how why all one its im u ur r da re bro yaar
  media omitted message deleted http https www com hmm haan ha accha acha like ll ve dont don't it's i'm that's from about out up`.split(
    /\s+/
  )
);

const median = (arr) => {
  if (!arr.length) return null;
  const s = [...arr].sort((a, b) => a - b);
  return s[Math.floor(s.length / 2)];
};

export function duration(ms) {
  const s = ms / 1000;
  if (s < 90) return `${Math.max(1, Math.round(s))} sec`;
  const m = s / 60;
  if (m < 90) return `${Math.round(m)} min`;
  const h = m / 60;
  if (h < 36) return `${h < 10 ? h.toFixed(1).replace(/\.0$/, '') : Math.round(h)} hr`;
  return `${Math.round(h / 24)} days`;
}

function measure(messages) {
  const people = new Map();
  const get = (who) => {
    if (!people.has(who)) {
      people.set(who, {
        name: who,
        n: 0,
        words: 0,
        long: 0,
        starters: 0,
        replies: [],
        night: 0,
        early: 0,
        gm: 0,
        media: 0,
        sticker: 0,
        voice: 0,
        deleted: 0,
        edited: 0,
        link: 0,
        emoji: 0,
        laugh: 0,
        q: 0,
        short: 0,
        caps: 0,
        omw: 0,
        sorry: 0,
        plan: 0,
        runs: 0,
        doubles: 0,
        text: 0,
      });
    }
    return people.get(who);
  };

  let prev = null;
  for (const m of messages) {
    const p = get(m.who);
    p.n++;
    const h = m.at.getHours();
    if (h < 4) p.night++;
    if (h >= 5 && h < 8) p.early++;
    p[m.kind === 'text' ? 'text' : m.kind]++;
    if (m.kind === 'link') p.text++;
    if (m.edited) p.edited++;
    const t = m.text;
    if (t) {
      const w = t.split(/\s+/).filter(Boolean).length;
      p.words += w;
      if (w >= 40) p.long++;
      if (RX.gm.test(t)) p.gm++;
      if (RX.laugh.test(t)) p.laugh++;
      if (t.includes('?')) p.q++;
      if (RX.short.test(t)) p.short++;
      if (RX.omw.test(t)) p.omw++;
      if (RX.sorry.test(t)) p.sorry++;
      if (RX.plan.test(t)) p.plan++;
      p.emoji += (t.match(RX.emoji) || []).length;
      const letters = t.replace(/[^A-Za-z]/g, '');
      if (letters.length >= 6 && letters === letters.toUpperCase()) p.caps++;
    }
    if (!prev || m.at - prev.at > GAP_NEW_CONVO) p.starters++;
    if (prev && prev.who !== m.who && m.at - prev.at < REPLY_WINDOW) p.replies.push(m.at - prev.at);
    if (!prev || prev.who !== m.who) p.runs++;
    else if (m.at - prev.at > 20 * 60e3) p.doubles++; // texting again after 20 min of no reply
    prev = m;
  }

  for (const p of people.values()) {
    p.replyMs = median(p.replies);
    p.avgWords = p.text ? p.words / p.text : 0;
    p.runLen = p.runs ? p.n / p.runs : 1;
  }
  return [...people.values()];
}

// [id, title, test(p, ctx) -> score or 0, line(p)]
const PERSONAS = [
  [
    'gm',
    'The Good Morning Broadcaster',
    (p) => (p.gm >= 4 && p.gm / p.n > 0.03 ? 3 + (p.gm / p.n) * 20 : 0),
    (p) => `${num(p.gm)} good-morning messages. The sun waits for their signal.`,
  ],
  [
    'owl',
    'The Night Owl',
    (p, c) => (p.night >= 5 && p.night / p.n > 0.12 ? 2 + p.night / p.n / (c.night + 0.01) : 0),
    (p) => `${pct(p.night / p.n)} of their messages land between midnight and 4 am.`,
  ],
  [
    'bird',
    'The Early Bird',
    (p, c) => (p.early >= 5 && p.early / p.n > 0.12 ? 1.8 + p.early / p.n / (c.early + 0.01) : 0),
    (p) => `Up and typing before 8 am. ${pct(p.early / p.n)} of their messages are pre-chai.`,
  ],
  [
    'essay',
    'The Essayist',
    (p, c) => (p.text >= 10 && p.avgWords > Math.max(14, c.avgWords * 1.6) ? 1.5 + p.avgWords / c.avgWords : 0),
    (p) => `Average message: ${Math.round(p.avgWords)} words. They don't text, they publish.`,
  ],
  [
    'gun',
    'The Machine Gunner',
    (p, c) => (p.n >= 30 && p.runLen > Math.max(2.2, c.runLen * 1.3) ? 1.5 + p.runLen / c.runLen : 0),
    (p) => `Sends ${p.runLen.toFixed(1)} messages in a row before anyone can reply.`,
  ],
  [
    'fast',
    'The Speedster',
    (p) => (p.replies.length >= 10 && p.replyMs < 120e3 ? 2 + 120e3 / Math.max(p.replyMs, 5e3) : 0),
    (p) => `Typical reply: ${duration(p.replyMs)}. Is the phone glued to their hand?`,
  ],
  [
    'slow',
    'Replies Next Fiscal Year',
    (p) => (p.replies.length >= 5 && p.replyMs > 2 * 3600e3 ? 2 + p.replyMs / (3 * 3600e3) : 0),
    (p) => `Typical reply time: ${duration(p.replyMs)}. Worth the wait? Debatable.`,
  ],
  [
    'starter',
    'The Conversation Starter',
    (p, c) =>
      p.starters >= 5 && p.starters / c.starters > 1.4 / c.people ? 1.6 + (p.starters / c.starters) * c.people : 0,
    (p) => `Broke the silence ${num(p.starters)} times. The chat would be a graveyard without them.`,
  ],
  [
    'sticker',
    'The Sticker Lord',
    (p) => (p.sticker >= 8 && p.sticker / p.n > 0.06 ? 2.5 + (p.sticker / p.n) * 10 : 0),
    (p) => `${num(p.sticker)} stickers. Words are optional.`,
  ],
  [
    'voice',
    'The Voice Note Podcaster',
    (p) => (p.voice >= 5 && p.voice / p.n > 0.04 ? 2.5 + (p.voice / p.n) * 12 : 0),
    (p) => `${num(p.voice)} voice notes. New episode every other day.`,
  ],
  [
    'photo',
    'The Paparazzi',
    (p, c) =>
      p.media >= 10 && p.media / p.n > Math.max(0.1, c.media * 1.4) ? 2 + p.media / p.n / (c.media + 0.01) : 0,
    (p) => `${num(p.media)} photos, videos and forwards. A one-person news channel.`,
  ],
  [
    'link',
    'The Link Dealer',
    (p) => (p.link >= 6 && p.link / p.n > 0.05 ? 2 + (p.link / p.n) * 10 : 0),
    (p) => `${num(p.link)} links shared. Reels, articles, "must watch".`,
  ],
  [
    'emoji',
    'The Emoji Artist',
    (p, c) =>
      p.text >= 20 && p.emoji / p.text > Math.max(0.6, c.emoji * 1.5) ? 1.8 + p.emoji / p.text / (c.emoji + 0.05) : 0,
    (p) => `${num(p.emoji)} emojis. Fluent in hieroglyphics.`,
  ],
  [
    'laugh',
    'The Laugh Track',
    (p, c) =>
      p.laugh >= 10 && p.laugh / p.n > Math.max(0.1, c.laugh * 1.3) ? 1.8 + p.laugh / p.n / (c.laugh + 0.01) : 0,
    (p) => `Laughed ${num(p.laugh)} times. Easiest audience in the chat.`,
  ],
  [
    'hmm',
    'The Hmm Master',
    (p, c) =>
      p.short >= 10 && p.short / p.n > Math.max(0.15, c.short * 1.3) ? 1.7 + p.short / p.n / (c.short + 0.01) : 0,
    (p) => `${pct(p.short / p.n)} of their replies are "ok", "hmm" or "accha". Masters of suspense.`,
  ],
  [
    'delete',
    'Witness Protection',
    (p) => (p.deleted >= 3 ? 2 + Math.min(3, p.deleted / 6) : 0),
    (p) => `Deleted ${num(p.deleted)} messages. We'll never know.`,
  ],
  [
    'edit',
    'The Editor-in-Chief',
    (p) => (p.edited >= 4 ? 1.8 + Math.min(3, p.edited / 8) : 0),
    (p) => `Edited ${num(p.edited)} messages after sending. Typos are not tolerated.`,
  ],
  [
    'omw',
    'Always 5 Mins Away',
    (p) => (p.omw >= 4 ? 2 + Math.min(3, (p.omw / p.n) * 40) : 0),
    (p) => `Said "on the way" or "5 min" ${num(p.omw)} times. Location: still at home.`,
  ],
  [
    'sorry',
    'The Apologiser',
    (p) => (p.sorry >= 5 && p.sorry / p.n > 0.02 ? 1.8 + Math.min(3, (p.sorry / p.n) * 20) : 0),
    (p) => `${num(p.sorry)} sorries. Even when it wasn't their fault.`,
  ],
  [
    'caps',
    'THE SHOUTER',
    (p) => (p.caps >= 5 && p.caps / Math.max(1, p.text) > 0.05 ? 2 + (p.caps / p.text) * 10 : 0),
    (p) => `${num(p.caps)} MESSAGES IN ALL CAPS. INDOOR VOICE, PLEASE.`,
  ],
  [
    'curious',
    'The Curious Cat',
    (p, c) => (p.q >= 10 && p.q / p.n > Math.max(0.15, c.q * 1.3) ? 1.6 + p.q / p.n / (c.q + 0.01) : 0),
    (p) => `Asked ${num(p.q)} questions. Somebody has to.`,
  ],
  [
    'double',
    'The Double Texter',
    (p) => (p.doubles >= 8 ? 1.5 + Math.min(2.5, (p.doubles / p.n) * 6) : 0),
    (p) => `Texted again after no reply ${num(p.doubles)} times. Persistence is a virtue.`,
  ],
  [
    'main',
    'The Main Character',
    (p, c) => (c.people >= 3 && p.n / c.total > Math.max(0.3, 1.8 / c.people) ? 1.5 + (p.n / c.total) * c.people : 0),
    (p, c) => `${pct(p.n / c.total)} of everything said in here. The chat revolves around them.`,
  ],
  [
    'silent',
    'The Silent Reader',
    (p, c) =>
      c.people >= 4 && p.n / c.total < 0.25 / c.people ? 1.4 + 0.25 / c.people / Math.max(p.n / c.total, 0.001) / 4 : 0,
    (p) => `${num(p.n)} messages in all this time. Watching. Always watching.`,
  ],
];

const FALLBACK = [
  ['steady', 'The Steady Texter', (p) => `${num(p.n)} messages, no drama. The backbone of the chat.`],
  ['vibe', 'The Vibe Keeper', (p) => `${num(p.n)} messages of pure, consistent energy.`],
  ['wild', 'The Wildcard', () => `Impossible to predict. That's the point.`],
];

function pct(x) {
  return `${Math.round(x * 100)}%`;
}

export function analyse(chat) {
  const { messages } = chat;
  const people = measure(messages).sort((a, b) => b.n - a.n);
  const total = messages.length;
  const n = people.length;

  const avg = (f) => people.reduce((s, p) => s + f(p), 0) / n;
  const ctx = {
    total,
    people: n,
    night: avg((p) => p.night / p.n),
    early: avg((p) => p.early / p.n),
    avgWords: Math.max(
      1,
      avg((p) => p.avgWords)
    ),
    runLen: Math.max(
      1,
      avg((p) => p.runLen)
    ),
    starters: Math.max(
      1,
      people.reduce((s, p) => s + p.starters, 0)
    ),
    media: avg((p) => p.media / p.n),
    emoji: avg((p) => (p.text ? p.emoji / p.text : 0)),
    laugh: avg((p) => p.laugh / p.n),
    short: avg((p) => p.short / p.n),
    q: avg((p) => p.q / p.n),
  };

  // Give each person their best-fitting persona that nobody else has taken.
  // Only people with enough messages to judge get one (up to 12).
  const eligible = people.filter((p) => p.n >= 15 || (n >= 4 && p.n >= 1)).slice(0, 12);
  const pairs = [];
  for (const p of eligible) {
    for (const [id, title, test, line] of PERSONAS) {
      const score = test(p, ctx);
      if (score > 0) pairs.push({ p, id, title, line, score });
    }
  }
  pairs.sort((a, b) => b.score - a.score);
  const taken = new Set();
  const assigned = new Map();
  for (const x of pairs) {
    if (assigned.has(x.p) || taken.has(x.id)) continue;
    assigned.set(x.p, { id: x.id, title: x.title, line: x.line(x.p, ctx) });
    taken.add(x.id);
  }
  let f = 0;
  for (const p of eligible) {
    if (assigned.has(p)) continue;
    const [id, title, line] = FALLBACK[f++ % FALLBACK.length];
    assigned.set(p, { id, title, line: line(p) });
  }
  for (const p of eligible) p.persona = assigned.get(p);

  // ---- Chat-wide numbers
  const first = messages[0].at;
  const last = messages[messages.length - 1].at;
  const dayKey = (d) => `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
  const perDay = new Map();
  const hours = Array(24).fill(0);
  for (const m of messages) {
    const k = dayKey(m.at);
    perDay.set(k, perDay.get(k) || { date: m.at, n: 0 });
    perDay.get(k).n++;
    hours[m.at.getHours()]++;
  }
  const busiest = [...perDay.values()].sort((a, b) => b.n - a.n)[0];
  const peakHour = hours.indexOf(Math.max(...hours));
  const days = Math.max(
    1,
    Math.round(
      (new Date(last.getFullYear(), last.getMonth(), last.getDate()) -
        new Date(first.getFullYear(), first.getMonth(), first.getDate())) /
        864e5
    ) + 1
  );

  // Longest run of consecutive days with at least one message.
  const daySet = new Set(perDay.keys());
  let streak = 0;
  let best = 0;
  for (
    let d = new Date(first.getFullYear(), first.getMonth(), first.getDate());
    d <= last;
    d.setDate(d.getDate() + 1)
  ) {
    if (daySet.has(dayKey(d))) best = Math.max(best, ++streak);
    else streak = 0;
  }

  // Top emojis and words (shown on the cards only, never on the share image).
  const emojiCount = new Map();
  const wordCount = new Map();
  for (const m of messages) {
    if (!m.text) continue;
    for (const e of m.text.match(RX.emoji) || []) emojiCount.set(e, (emojiCount.get(e) || 0) + 1);
    for (const w of m.text
      .toLowerCase()
      .replace(/https?:\/\/\S+/g, ' ')
      .match(/[a-z\u0900-\u097f']{3,}/g) || []) {
      if (STOP.has(w)) continue;
      wordCount.set(w, (wordCount.get(w) || 0) + 1);
    }
  }
  // Names are not "words of the chat".
  for (const p of people) for (const part of p.name.toLowerCase().split(/\s+/)) wordCount.delete(part);
  const topEmojis = [...emojiCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);
  const topWords = [...wordCount.entries()].sort((a, b) => b[1] - a[1]).slice(0, 5);

  const sum = (k) => people.reduce((s, p) => s + p[k], 0);
  const stats = {
    name: chat.name,
    isGroup: n > 2,
    total,
    first,
    last,
    days,
    perDay: total / days,
    activeDays: perDay.size,
    busiest,
    peakHour,
    streak: best,
    people,
    eligible,
    topEmojis,
    topWords,
    totals: {
      media: sum('media'),
      sticker: sum('sticker'),
      voice: sum('voice'),
      deleted: sum('deleted'),
      gm: sum('gm'),
      laugh: sum('laugh'),
      night: sum('night'),
      plan: sum('plan'),
      link: sum('link'),
    },
  };
  stats.chatPersona = chatPersona(stats);
  return stats;
}

function chatPersona(s) {
  const t = s.totals;
  const share = (x) => x / s.total;
  const [a, b] = s.people;
  if (!s.isGroup && b) {
    const split = a.n / (a.n + b.n);
    if (a.replyMs && b.replyMs && Math.max(a.replyMs, b.replyMs) / Math.max(1, Math.min(a.replyMs, b.replyMs)) > 8) {
      const [fast, slow] = a.replyMs < b.replyMs ? [a, b] : [b, a];
      return {
        title: 'The Chaser & The Ghost',
        line: `${fast.name} replies in ${duration(fast.replyMs)}. ${slow.name} takes ${duration(slow.replyMs)}.`,
      };
    }
    if (share(t.night) > 0.18)
      return {
        title: 'The Night Shift Duo',
        line: `${pct(share(t.night))} of this chat happens after midnight. Sleep is for other people.`,
      };
    if (share(t.media + t.sticker + t.link) > 0.3)
      return {
        title: 'The Meme Exchange Program',
        line: `${num(t.media + t.sticker + t.link)} memes, stickers and links traded back and forth.`,
      };
    if (share(t.voice) > 0.08)
      return { title: 'The Podcast Co-hosts', line: `${num(t.voice)} voice notes. This chat has episodes.` };
    if (split > 0.45 && split < 0.55)
      return { title: 'Perfectly Balanced', line: `${pct(split)} vs ${pct(1 - split)}. As all things should be.` };
    if (split >= 0.65)
      return {
        title: 'The Talker & The Listener',
        line: `${a.name} sends ${pct(split)} of the messages. ${b.name} keeps it short.`,
      };
    if (s.streak >= 30)
      return { title: 'The Unbreakable Streak', line: `${s.streak} days in a row without missing a day.` };
    return { title: 'Certified Chat Buddies', line: `${num(s.total)} messages and counting.` };
  }
  if (share(t.gm) > 0.03)
    return { title: 'The Good Morning Factory', line: `${num(t.gm)} good-morning messages. Not one day missed.` };
  if (s.people[0] && s.people[0].n / s.total > 0.5)
    return {
      title: 'The One-Person Show',
      line: `${s.people[0].name} sends ${pct(s.people[0].n / s.total)} of everything. Everyone else is the audience.`,
    };
  if (share(t.night) > 0.15)
    return { title: 'The Midnight Debate Club', line: `${pct(share(t.night))} of messages arrive after midnight.` };
  if (share(t.media + t.sticker) > 0.3)
    return { title: 'The Meme Museum', line: `${num(t.media + t.sticker)} photos, forwards and stickers on display.` };
  if (t.plan >= 10 && share(t.plan) > 0.01)
    return { title: 'Plans That Never Happen', line: `${num(t.plan)} messages about plans. Attendance: pending.` };
  if (share(t.laugh) > 0.12)
    return { title: 'The Laugh Riot', line: `${num(t.laugh)} hahas, lols and 😂. Comedy club, no cover charge.` };
  if (share(t.voice) > 0.06) return { title: 'The Radio Station', line: `${num(t.voice)} voice notes. Always on air.` };
  return { title: 'The Daily Chaos Group', line: `${num(s.total)} messages of beautiful, unfiltered chaos.` };
}
