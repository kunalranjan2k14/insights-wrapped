// Little moments of delight for the story: money rain, confetti, sound and a
// buzz on Android. Motion is skipped under reduced motion; sound and touch are
// not motion, so they stay. Nothing here touches the network.
// Kept here (not in ui.js) so modules that only need this can load without a page.
export const reduced = () =>
  typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const COLORS = ['#ff3d7f', '#ffd23f', '#00b386', '#4dc3ff', '#ff5a36', '#7b5cff', '#fff6e0'];
const rand = (a, b) => a + Math.random() * (b - a);

// Falling pieces in a layer over `host`; removed once they've fallen.
function drop(host, count, make, spin = 540) {
  if (reduced()) return;
  const layer = document.createElement('div');
  layer.className = 'fx-layer';
  layer.setAttribute('aria-hidden', 'true');
  for (let i = 0; i < count; i++) {
    const p = make(i);
    p.classList.add('fx-piece');
    p.style.left = `${rand(-4, 100)}%`;
    p.style.setProperty('--t', `${rand(1.6, 2.8)}s`);
    p.style.setProperty('--d', `${rand(0, 0.7)}s`);
    p.style.setProperty('--r', `${rand(-spin, spin)}deg`);
    p.style.setProperty('--x', `${rand(-60, 60)}px`);
    layer.appendChild(p);
  }
  host.appendChild(layer);
  setTimeout(() => layer.remove(), 3800);
}

// Stop anything still falling (when the card changes).
export function clearFx(host) {
  host.querySelectorAll('.fx-layer').forEach((l) => l.remove());
}

export function moneyRain(host) {
  drop(
    host,
    26,
    () => {
      const p = document.createElement('span');
      p.className = 'rupee';
      p.textContent = '₹';
      p.style.fontSize = `${rand(28, 56)}px`;
      p.style.color = COLORS[Math.floor(rand(0, 3))];
      return p;
    },
    40
  );
}

export function confetti(host) {
  drop(host, 60, (i) => {
    const p = document.createElement('i');
    p.className = 'bit';
    p.style.background = COLORS[i % COLORS.length];
    p.style.width = `${rand(8, 14)}px`;
    p.style.height = `${rand(12, 22)}px`;
    return p;
  });
}

// Sound and touch. Sound is on unless they mute it (kept in memory only,
// nothing is stored). Every sound is made here with the Web Audio API, so
// nothing is downloaded. Vibration works on Android; iPhones don't let
// websites vibrate, so there it quietly does nothing.
let audio = null;
let master = null;
let soundOn = true;
export const isSoundOn = () => soundOn;

function ctx() {
  if (!audio) {
    const AC = typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext);
    if (!AC) return null;
    audio = new AC();
    // A gentle limiter so stacked sounds never get harsh.
    const comp = audio.createDynamicsCompressor();
    master = audio.createGain();
    master.gain.value = 0.7;
    master.connect(comp).connect(audio.destination);
  }
  if (audio.state === 'suspended') audio.resume().catch(() => {});
  return audio;
}

// Phones only allow sound after a tap: wake the audio on the first one.
if (typeof document !== 'undefined') {
  const wake = () => soundOn && ctx();
  document.addEventListener('pointerdown', wake, { capture: true, passive: true });
  document.addEventListener('keydown', wake, { capture: true });
}

export function setSound(on) {
  soundOn = on;
  if (on) ctx();
}

// Each sound's level correction while it plays (see LEVELS).
let trim = 1;

// One note: a pitch (optionally gliding to another), a shape, a quick fade.
// Extras: wobble (vibrato, for cartoon voices and springs) and a soft filter
// (to round off buzzy shapes into a trombone or kazoo).
function tone(
  freq,
  start,
  length,
  { type = 'triangle', volume = 0.12, to = null, attack = 0.005, wobble = 0, rate = 6, filter = 0, hold = 0 } = {}
) {
  volume *= trim;
  const t = audio.currentTime + start;
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  if (wobble) {
    const lfo = audio.createOscillator();
    const depth = audio.createGain();
    lfo.frequency.value = rate;
    depth.gain.value = wobble;
    lfo.connect(depth).connect(o.frequency);
    lfo.start(t);
    lfo.stop(t + length + 0.03);
  }
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(volume, t + attack);
  if (hold) v.gain.setValueAtTime(volume, t + hold);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  let out = o.connect(v);
  if (filter) {
    const f = audio.createBiquadFilter();
    f.type = 'lowpass';
    f.frequency.value = filter;
    out = v.connect(f);
  }
  out.connect(master);
  o.start(t);
  o.stop(t + length + 0.03);
}

// A marimba note: a quick wooden knock with a bright overtone.
function marimba(freq, start, volume = 0.13, length = 0.3) {
  tone(freq, start, length, { type: 'sine', volume, attack: 0.002 });
  tone(freq * 4, start, length * 0.25, { type: 'sine', volume: volume * 0.3, attack: 0.002 });
}

// A bell: a note with a quiet overtone, for chimes.
function bell(freq, start, length = 0.5, volume = 0.1) {
  tone(freq, start, length, { type: 'sine', volume });
  tone(freq * 2.01, start, length * 0.6, { type: 'sine', volume: volume * 0.35 });
}

// Air: filtered noise that sweeps, for whooshes.
function whoosh(start, length, from, to, volume = 0.08) {
  volume *= trim;
  const t = audio.currentTime + start;
  const n = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
  const d = n.getChannelData(0);
  for (let k = 0; k < d.length; k++) d[k] = Math.random() * 2 - 1;
  const src = audio.createBufferSource();
  src.buffer = n;
  const f = audio.createBiquadFilter();
  f.type = 'bandpass';
  f.Q.value = 1.2;
  f.frequency.setValueAtTime(from, t);
  f.frequency.exponentialRampToValueAtTime(to, t + length);
  const v = audio.createGain();
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(volume, t + length * 0.3);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  src.connect(f).connect(v).connect(master);
  src.start(t);
}

// What each moment sounds like, and how it feels in the hand.
// A happy scale for moving through the story: each card a step higher, so
// the year sounds like it is building up. (C major pentatonic, two octaves.)
const SCALE = [523, 587, 659, 784, 880, 1047, 1175, 1319, 1568, 1760];
const step = (i) => SCALE[Math.abs(i) % SCALE.length];

export const SOUNDS = {
  // Moving on: a marimba note, one step up the scale per card. Back: a step down.
  next: (i = 0) => marimba(step(i), 0, 0.1),
  back: (i = 0) => {
    marimba(step(i + 1), 0, 0.08, 0.18);
    marimba(step(i), 0.07, 0.08);
  },
  // Buttons and picks: a water-drop "bloop". Given 0–1, it bloops higher
  // (a busier day on the calendar sounds brighter).
  pop: (p = 0) => {
    const k = typeof p === 'number' && p <= 1 ? 1 + p : 1;
    tone(380 * k, 0, 0.11, { type: 'sine', to: 1400 * k, volume: 0.16, attack: 0.003 });
  },
  // Slider steps and counting digits: a woodblock tick whose pitch follows
  // the value, so dragging up sounds like climbing.
  tick: (p) => {
    const f = typeof p === 'number' && p <= 1 ? 900 + p * 1800 : 1900;
    tone(f, 0, 0.025, { type: 'triangle', to: f * 0.7, volume: 0.05, attack: 0.001 });
  },
  // The slot-machine reel: clicks at random notes, like a wheel of fortune.
  slot: () => marimba(SCALE[Math.floor(Math.random() * SCALE.length)] * 2, 0, 0.04, 0.05),
  // Pulling the slot lever to stop the reel: a heavy clunk.
  clunk: () => {
    tone(110, 0, 0.14, { type: 'square', to: 60, volume: 0.08, filter: 600 });
    whoosh(0, 0.05, 1500, 800, 0.08);
    tone(2600, 0.05, 0.08, { type: 'sine', volume: 0.03 });
  },
  // Pouring chai: bubbly glugs.
  pour: () =>
    [0, 0.05, 0.1].forEach((d) =>
      tone(220 + Math.random() * 160, d, 0.07, { type: 'sine', to: 500 + Math.random() * 300, volume: 0.09 })
    ),
  // A calendar day with no payments: a hollow "tok".
  empty: () => tone(240, 0, 0.09, { type: 'sine', to: 200, volume: 0.1, attack: 0.002 }),
  // Sharing or sending to WhatsApp: a swoosh away with a little "pew".
  send: () => {
    whoosh(0, 0.25, 700, 4500, 0.07);
    tone(900, 0.05, 0.2, { type: 'sine', to: 2400, volume: 0.07 });
  },
  // Saving the image: a camera shutter.
  shutter: () => {
    whoosh(0, 0.03, 3000, 2000, 0.12);
    whoosh(0.08, 0.04, 2500, 1500, 0.1);
  },
  // Money raining down: coins landing here and there.
  rain: () => {
    for (let k = 0; k < 9; k++) {
      const f = [2093, 2349, 2637, 3136][k % 4];
      tone(f, k * 0.11 + Math.random() * 0.05, 0.12, { type: 'square', volume: 0.04, filter: 5000 });
    }
  },
  // While their statement is read: typewriter keys and a carriage-return ding.
  type: () => {
    for (let k = 0; k < 4; k++) whoosh(k * 0.06, 0.02, 3000, 2600, 0.06);
    tone(2637, 0.26, 0.2, { type: 'sine', volume: 0.04 });
  },
  // Airplane mode on: a jet taking off. Back online: it lands.
  takeoff: () => {
    whoosh(0, 0.9, 300, 3000, 0.12);
    tone(200, 0, 0.9, { type: 'sawtooth', to: 600, volume: 0.06, filter: 900 });
  },
  land: () => {
    whoosh(0, 0.7, 2500, 300, 0.06);
    marimba(659, 0.6, 0.08);
    marimba(523, 0.7, 0.08);
  },
  // Muting: one last blip going down.
  mute: () => tone(700, 0, 0.12, { type: 'sine', to: 250, volume: 0.08 }),
  // Scratching the card: a short dry rasp.
  scratch: () => whoosh(0, 0.06, 3500, 2500, 0.05),
  // Right: a marimba "ta-da-ding" run up, with a sparkle on top.
  right: () => {
    [784, 988, 1175, 1568].forEach((f, k) => marimba(f, k * 0.07, 0.12));
    [3136, 3951].forEach((f, k) => tone(f, 0.3 + k * 0.05, 0.15, { type: 'sine', volume: 0.03 }));
  },
  // Close: a hopeful "ooh?" that bends up.
  close: () => {
    marimba(784, 0, 0.12);
    tone(988, 0.1, 0.35, { type: 'sine', to: 1175, volume: 0.09, wobble: 8, rate: 7 });
  },
  // Wrong: the cartoon sad trombone, "wah wah wah waaah". The roast, in sound.
  wrong: () => {
    const horn = { type: 'sawtooth', filter: 1100, attack: 0.03 };
    [392, 370, 349].forEach((f, k) => tone(f, k * 0.24, 0.22, { ...horn, volume: 0.07, hold: 0.15 }));
    tone(330, 0.72, 0.75, { ...horn, volume: 0.08, hold: 0.5, wobble: 9, rate: 5.5 });
  },
  // A big number landing: "ding!" with a little glint.
  reveal: () => {
    marimba(1568, 0, 0.1, 0.4);
    tone(3136, 0.04, 0.12, { type: 'sine', volume: 0.025 });
  },
  // Money: a cash register "cha-ching".
  coins: () => {
    whoosh(0, 0.05, 4000, 6000, 0.08);
    [2093, 2637].forEach((f, k) => {
      tone(f, 0.06 + k * 0.08, 0.35, { type: 'square', volume: 0.025, filter: 5000 });
      tone(f * 1.5, 0.06 + k * 0.08, 0.25, { type: 'sine', volume: 0.04 });
    });
  },
  // A locked badge: a cartoon "bonk".
  locked: () => {
    tone(320, 0, 0.16, { type: 'sine', to: 90, volume: 0.2, attack: 0.002 });
    whoosh(0, 0.03, 800, 400, 0.05);
  },
  // Catching a shooting star: a magic twinkle, a step higher with each one caught.
  star: (n = 0) => [0, 2, 4].forEach((d, k) => tone(step(n + d) * 2, k * 0.04, 0.16, { type: 'sine', volume: 0.045 })),
  // Zooming in and out: a slide whistle up, and back down.
  open: () => tone(500, 0, 0.32, { type: 'sine', to: 1900, volume: 0.1, wobble: 14, rate: 9 }),
  shut: () => tone(1700, 0, 0.26, { type: 'sine', to: 450, volume: 0.09, wobble: 12, rate: 9 }),
  // The race: "ready... set... GO!"
  go: () => {
    tone(523, 0, 0.1, { type: 'square', volume: 0.04, filter: 2500 });
    tone(523, 0.15, 0.1, { type: 'square', volume: 0.04, filter: 2500 });
    tone(1047, 0.3, 0.28, { type: 'square', volume: 0.05, filter: 3000 });
  },
  // Someone takes the lead: a zippy "vroom".
  overtake: () => tone(140, 0, 0.3, { type: 'sawtooth', to: 520, volume: 0.06, filter: 1400, wobble: 20, rate: 28 }),
  // Big wins (your race pick, your personality): a party horn and a fanfare.
  win: () => {
    tone(330, 0, 0.35, { type: 'sawtooth', to: 700, volume: 0.05, filter: 2200, wobble: 25, rate: 18 });
    [523, 659, 784, 1047].forEach((f, k) => marimba(f, 0.3 + k * 0.08, 0.12));
    tone(1047, 0.62, 0.5, { type: 'triangle', volume: 0.08, wobble: 10, rate: 6, hold: 0.25 });
    whoosh(0.3, 0.4, 3000, 7000, 0.04);
  },
  // Starting over: a tape rewinding.
  rewind: () => tone(1400, 0, 0.45, { type: 'triangle', to: 200, volume: 0.07, wobble: 60, rate: 22 }),
  // The story opening: a little drum roll into a chime.
  start: () => {
    for (let k = 0; k < 8; k++) whoosh(k * 0.035, 0.04, 1800, 1200, 0.05);
    [784, 1175, 1568].forEach((f, k) => marimba(f, 0.3 + k * 0.06, 0.11));
  },
  // Home page tone switch: Roast is a sizzle and an evil "dun-dun"; Be nice an "aww".
  roast: () => {
    whoosh(0, 0.3, 3000, 6000, 0.06);
    tone(147, 0.05, 0.18, { type: 'sawtooth', volume: 0.07, filter: 700 });
    tone(139, 0.25, 0.35, { type: 'sawtooth', volume: 0.07, filter: 700, hold: 0.15 });
  },
  nice: () => tone(660, 0, 0.45, { type: 'sine', to: 990, volume: 0.09, wobble: 6, rate: 5 }),
  // The home page deck: a springy "boing" to flip, a whoosh to throw.
  flip: () => tone(180, 0, 0.35, { type: 'sine', to: 420, volume: 0.13, wobble: 40, rate: 16 }),
  throw: () => whoosh(0, 0.22, 600, 3000, 0.08),
  // Something went wrong: a cartoon "uh-oh".
  error: () => {
    tone(587, 0, 0.16, { type: 'square', volume: 0.04, filter: 1800 });
    tone(440, 0.2, 0.3, { type: 'square', volume: 0.04, filter: 1800, hold: 0.15 });
  },
};

// How loud each kind of sound should be, by tier. Background sounds come
// often and stay underneath; feedback answers a tap; moments stand out.
export const TIERS = {
  background: ['tick', 'slot', 'scratch', 'pour', 'type'],
  feedback: [
    'next',
    'back',
    'pop',
    'empty',
    'locked',
    'mute',
    'flip',
    'throw',
    'send',
    'shutter',
    'reveal',
    'star',
    'clunk',
  ],
  moment: [
    'right',
    'close',
    'wrong',
    'coins',
    'rain',
    'win',
    'start',
    'go',
    'overtake',
    'open',
    'shut',
    'takeoff',
    'land',
    'rewind',
    'roast',
    'nice',
    'error',
  ],
};
// Target loudness per tier (RMS, dB), and each sound's correction to meet
// it, measured by rendering every sound offline (see test/sound-levels).
export const TARGET_DB = { background: -40, feedback: -31, moment: -27 };
export const LEVELS = {
  back: 1.07,
  close: 1.25,
  clunk: 0.96,
  coins: 2.6,
  empty: 0.9,
  error: 1.5,
  flip: 0.64,
  go: 2.29,
  land: 1.88,
  locked: 0.46,
  mute: 1.11,
  next: 0.86,
  nice: 1.44,
  open: 1.33,
  overtake: 3.32,
  pop: 0.58,
  pour: 0.35,
  rain: 2.88,
  reveal: 0.82,
  rewind: 2.32,
  right: 1.02,
  roast: 1.55,
  scratch: 2.22,
  send: 1.18,
  shut: 1.48,
  shutter: 4.08,
  slot: 0.87,
  star: 1.63,
  start: 1.01,
  takeoff: 3.47,
  throw: 6,
  tick: 1.03,
  type: 0.84,
  win: 1.03,
  wrong: 1.2,
};

export const BUZZ = {
  next: 8,
  back: 8,
  pop: 10,
  tick: 4,
  slot: 3,
  clunk: [30, 20, 10],
  pour: 6,
  empty: 8,
  send: [10, 30, 25],
  shutter: [8, 40, 8],
  rain: [6, 60, 6, 60, 6],
  type: 5,
  takeoff: [20, 40, 40, 40, 60],
  land: [40, 60, 20],
  mute: 10,
  scratch: 3,
  right: [15, 40, 15],
  close: 20,
  wrong: 70,
  reveal: 12,
  coins: [8, 30, 8],
  locked: 25,
  star: 12,
  open: 10,
  shut: 6,
  go: [10, 60, 20],
  overtake: 15,
  win: [30, 40, 70],
  rewind: [10, 20, 10],
  flip: 10,
  throw: 18,
  start: [10, 40, 20],
  roast: [20, 20, 20],
  nice: 12,
  error: [40, 60, 40],
};

// Fast repeats (ticks) are thinned so they stay a texture, not a buzz-saw.
const last = {};
const GAP = { tick: 45, scratch: 70, slot: 30, pour: 120 };

// Play a moment: its sound (if sound is on) and its vibration.
export function feel(kind, arg) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (GAP[kind] && now - (last[kind] || -1e9) < GAP[kind]) return;
  last[kind] = now;
  if (typeof window !== 'undefined') window.__feel?.push(kind); // tests listen here
  if (soundOn && SOUNDS[kind] && ctx()) {
    trim = LEVELS[kind] ?? 1;
    try {
      SOUNDS[kind](arg);
    } catch {
      /* audio not ready yet */
    }
    trim = 1;
  }
  buzz(BUZZ[kind]);
}

export function buzz(pattern) {
  if (!pattern || typeof navigator === 'undefined' || !navigator.vibrate) return;
  try {
    navigator.vibrate(pattern);
  } catch {
    /* not allowed yet (no tap so far) */
  }
}

// The personality reveal: names flick past like a slot machine, slow down, land.
export function spin(el, names, onLand) {
  const final = el.dataset.final;
  const land = () => {
    el.textContent = final;
    el.classList.add('landed');
    onLand?.();
  };
  if (reduced() || !names.length) {
    land();
    return;
  }
  el.classList.remove('landed');
  el.classList.add('spinning');
  const steps = 16;
  let k = 0;
  const next = () => {
    if (!el.closest('.card')?.classList.contains('active')) {
      el.classList.remove('spinning');
      el.textContent = final;
      el.classList.add('landed');
      return;
    }
    if (k >= steps) {
      el.classList.remove('spinning');
      land();
      return;
    }
    el.textContent = names[k % names.length];
    feel('slot');
    k++;
    setTimeout(next, 55 + Math.pow(k / steps, 3) * 260);
  };
  next();
}
