// A made-up family group for "Try with a sample chat". No real people or messages.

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

const pick = (r, arr) => arr[Math.floor(r() * arr.length)];

// name, messages per day, hour range, message mix
const MEMBERS = [
  {
    who: 'Papa',
    perDay: 2.6,
    hours: [5, 9],
    mix: [
      ['text', 'Good morning 🌞🙏'],
      ['text', 'Good morning all'],
      ['media'],
      ['media'],
      ['link', 'https://example.com/health-tips Must read'],
      ['text', 'Very nice 👍'],
    ],
  },
  {
    who: 'Mummy',
    perDay: 2.2,
    hours: [7, 22],
    mix: [
      ['voice'],
      ['voice'],
      ['text', 'Khana kha liya?'],
      ['text', 'Call me when free'],
      ['text', 'Beta sweater pehen lena'],
      ['media'],
    ],
  },
  {
    who: 'Rohan',
    perDay: 2.4,
    hours: [22, 27],
    mix: [
      ['sticker'],
      ['sticker'],
      ['media'],
      ['text', 'hahahaha 😂😂'],
      ['text', 'lol'],
      ['text', 'bhai ye dekho'],
      ['deleted'],
    ],
  },
  {
    who: 'Priya',
    perDay: 2.8,
    hours: [9, 23],
    mix: [
      ['text', 'Haha yes 😂❤️'],
      ['text', 'On my way, 5 min!'],
      ['text', 'Who is coming for dinner on Sunday?'],
      ['text', 'Sorry missed the call'],
      ['text', 'Love this 😍🥰✨'],
      ['text', "Let's plan a trip this weekend?"],
    ],
  },
  {
    who: 'Chacha Ji',
    perDay: 1.1,
    hours: [10, 20],
    mix: [
      ['text', 'VERY IMPORTANT MESSAGE PLEASE READ'],
      ['link', 'https://example.com/news FORWARD TO ALL'],
      ['text', 'When is the function?'],
      ['text', 'Please share the location?'],
      [
        'text',
        'Dear all, as discussed in the last meeting I would like to remind everyone that the arrangements for the function are almost complete and we need final numbers by Friday so that the caterer can confirm the menu and the hall booking can be paid in full without any confusion.',
      ],
    ],
  },
  {
    who: 'Bua Ji',
    perDay: 0.05,
    hours: [11, 19],
    mix: [
      ['text', 'Nice'],
      ['text', '🙏'],
    ],
  },
];

export function sampleChat(year = 2026) {
  const r = rng(424242);
  const messages = [];
  const start = new Date(year, 0, 1);
  const today = new Date();
  const end = new Date(
    Math.min(new Date(year, 11, 31), new Date(today.getFullYear(), today.getMonth(), today.getDate()))
  );

  for (let d = new Date(start); d <= end; d.setDate(d.getDate() + 1)) {
    for (const m of MEMBERS) {
      let k = m.perDay * (0.5 + r());
      while (k > 0) {
        if (k < 1 && r() > k) break;
        k -= 1;
        const hour = m.hours[0] + Math.floor(r() * (m.hours[1] - m.hours[0]));
        const at = new Date(
          d.getFullYear(),
          d.getMonth(),
          d.getDate() + (hour >= 24 ? 1 : 0),
          hour % 24,
          Math.floor(r() * 60)
        );
        const [kind, text = ''] = pick(r, m.mix);
        messages.push({ at, who: m.who, kind, text: kind === 'text' || kind === 'link' ? text : '', edited: false });
        // Replies come fast from Priya, slowly from Rohan.
        if (r() < 0.25) {
          const replier = r() < 0.6 ? 'Priya' : 'Rohan';
          if (replier !== m.who) {
            const delay = replier === 'Priya' ? 20e3 + r() * 60e3 : 3600e3 * (2 + r() * 6);
            messages.push({
              at: new Date(at.getTime() + delay),
              who: replier,
              kind: 'text',
              text: replier === 'Priya' ? 'Haha 😂' : 'ok',
              edited: false,
            });
          }
        }
      }
    }
  }
  messages.sort((a, b) => a.at - b.at);
  return { messages, name: 'Sharma Family', system: 0 };
}
