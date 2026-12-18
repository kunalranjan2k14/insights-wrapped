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
  if (audio.state === 'suspended') audio.resume();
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

// One note: a pitch (optionally gliding to another), a shape, a quick fade.
function tone(freq, start, length, { type = 'triangle', volume = 0.12, to = null, attack = 0.005 } = {}) {
  const t = audio.currentTime + start;
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.type = type;
  o.frequency.setValueAtTime(freq, t);
  if (to) o.frequency.exponentialRampToValueAtTime(to, t + length);
  v.gain.setValueAtTime(0.0001, t);
  v.gain.exponentialRampToValueAtTime(volume, t + attack);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(master);
  o.start(t);
  o.stop(t + length + 0.03);
}

// A bell: a note with a quiet overtone, for chimes.
function bell(freq, start, length = 0.5, volume = 0.1) {
  tone(freq, start, length, { type: 'sine', volume });
  tone(freq * 2.01, start, length * 0.6, { type: 'sine', volume: volume * 0.35 });
}

// Air: filtered noise that sweeps, for whooshes.
function whoosh(start, length, from, to, volume = 0.08) {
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
export const SOUNDS = {
  // Moving through the story: a soft pluck up, or down for back.
  next: () => tone(520, 0, 0.09, { to: 780, volume: 0.07 }),
  back: () => tone(700, 0, 0.09, { to: 470, volume: 0.07 }),
  // Pressing a button or picking an option: a bubble pop.
  pop: () => tone(900, 0, 0.07, { type: 'sine', to: 380, volume: 0.12 }),
  // A slider step, a slot-machine flick, a pour: a tiny click.
  tick: () => tone(2200, 0, 0.018, { type: 'square', volume: 0.025 }),
  // Scratching the card: a short dry rasp.
  scratch: () => whoosh(0, 0.06, 3500, 2500, 0.05),
  // Got it right: two bright bell notes going up, with a sparkle.
  right: () => {
    bell(1047, 0, 0.35);
    bell(1568, 0.09, 0.5);
    tone(3136, 0.18, 0.12, { type: 'sine', volume: 0.03 });
  },
  // Close, not exact: one warm bell.
  close: () => bell(880, 0, 0.45),
  // Wrong: a soft, friendly "bwomp" down. Teasing, never harsh.
  wrong: () => {
    tone(330, 0, 0.16, { type: 'sine', to: 250, volume: 0.13 });
    tone(250, 0.15, 0.28, { type: 'sine', to: 170, volume: 0.13 });
  },
  // A big number finishing its count: a ding.
  reveal: () => bell(1319, 0, 0.4, 0.08),
  // Coins: money rain, a badge you own.
  coins: () => [1568, 2093, 1760, 2349].forEach((f, k) => tone(f, k * 0.06, 0.14, { type: 'square', volume: 0.03 })),
  // A locked badge: a dull knock.
  locked: () => tone(160, 0, 0.12, { type: 'sine', to: 90, volume: 0.15 }),
  // Catching a shooting star: a quick sparkle up.
  star: () => [1760, 2349, 3136].forEach((f, k) => tone(f, k * 0.04, 0.1, { type: 'sine', volume: 0.05 })),
  // Something opening big (zoom) or closing.
  open: () => whoosh(0, 0.28, 400, 2400),
  shut: () => whoosh(0, 0.22, 2000, 500),
  // The race: off they go, and someone takes the lead.
  go: () => {
    tone(440, 0, 0.12, { type: 'square', volume: 0.04 });
    tone(880, 0.16, 0.25, { type: 'square', volume: 0.05 });
  },
  overtake: () => whoosh(0, 0.18, 900, 2600, 0.06),
  // Big wins: the race winner you backed, your personality landing.
  win: () => {
    [523, 659, 784, 1047].forEach((f, k) => tone(f, k * 0.08, 0.32, { volume: 0.1 }));
    bell(2093, 0.34, 0.6, 0.06);
  },
  // The home page deck: flip a card over, or throw it aside.
  flip: () => {
    whoosh(0, 0.12, 1200, 2400, 0.05);
    tone(700, 0.06, 0.06, { type: 'sine', to: 1000, volume: 0.06 });
  },
  throw: () => whoosh(0, 0.22, 600, 3000, 0.08),
  // Starting over: a quick rewind down.
  rewind: () => {
    whoosh(0, 0.3, 2200, 300, 0.07);
    tone(880, 0, 0.3, { to: 220, volume: 0.05 });
  },
  // The story opening: air rising into a chime.
  start: () => {
    whoosh(0, 0.35, 300, 2000, 0.06);
    bell(784, 0.25, 0.4, 0.07);
    bell(1175, 0.33, 0.5, 0.07);
  },
  // Tone switch on the home page: a sizzle for roast, warm notes for nice.
  roast: () => {
    whoosh(0, 0.25, 3000, 5000, 0.06);
    tone(196, 0, 0.18, { type: 'sawtooth', volume: 0.04 });
  },
  nice: () => {
    bell(659, 0, 0.3, 0.07);
    bell(988, 0.08, 0.4, 0.07);
  },
  // Something went wrong (a bad file, a wrong password).
  error: () => {
    tone(220, 0, 0.12, { type: 'square', volume: 0.05 });
    tone(220, 0.16, 0.12, { type: 'square', volume: 0.05 });
  },
};

export const BUZZ = {
  next: 8,
  back: 8,
  pop: 10,
  tick: 4,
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
const GAP = { tick: 45, scratch: 70 };

// Play a moment: its sound (if sound is on) and its vibration.
export function feel(kind) {
  const now = typeof performance !== 'undefined' ? performance.now() : 0;
  if (GAP[kind] && now - (last[kind] || -1e9) < GAP[kind]) return;
  last[kind] = now;
  if (typeof window !== 'undefined') window.__feel?.push(kind); // tests listen here
  if (soundOn && SOUNDS[kind] && ctx()) {
    try {
      SOUNDS[kind]();
    } catch {
      /* audio not ready yet */
    }
  }
  buzz(BUZZ[kind]);
}

// Kept for older callers: sfx plays only the sound.
export function sfx(kind) {
  const map = { card: 'next', spin: 'tick', tada: 'win' };
  const k = map[kind] || kind;
  if (soundOn && SOUNDS[k] && ctx()) SOUNDS[k]();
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
    feel('tick');
    k++;
    setTimeout(next, 55 + Math.pow(k / steps, 3) * 260);
  };
  next();
}
