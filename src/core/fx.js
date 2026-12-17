// Little moments of delight for the story: money rain, confetti, optional sound
// and a buzz on Android. All skipped under reduced motion (sound and buzz too,
// since they come with the motion). Nothing here touches the network.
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

// Sound is off until they turn it on; kept in memory only (nothing is stored).
let audio = null;
let soundOn = false;
export const isSoundOn = () => soundOn;
export function setSound(on) {
  soundOn = on;
  if (on && !audio) {
    const AC = window.AudioContext || window.webkitAudioContext;
    if (AC) audio = new AC();
  }
  if (on && audio?.state === 'suspended') audio.resume();
}

function tone(freq, start, length, type = 'triangle', volume = 0.12) {
  const t = audio.currentTime + start;
  const o = audio.createOscillator();
  const v = audio.createGain();
  o.type = type;
  o.frequency.value = freq;
  v.gain.setValueAtTime(volume, t);
  v.gain.exponentialRampToValueAtTime(0.0001, t + length);
  o.connect(v).connect(audio.destination);
  o.start(t);
  o.stop(t + length + 0.02);
}

export function sfx(kind) {
  if (!soundOn || !audio || reduced()) return;
  if (kind === 'card') tone(660, 0, 0.08);
  if (kind === 'spin') tone(1300, 0, 0.03, 'square', 0.05);
  if (kind === 'tada') [523, 659, 784, 1047].forEach((f, i) => tone(f, i * 0.09, 0.35));
  if (kind === 'coins') [1568, 2093, 1760].forEach((f, i) => tone(f, i * 0.07, 0.12, 'square', 0.04));
}

// Android only: iPhones don't let websites vibrate, so this quietly does nothing there.
export function buzz(pattern) {
  if (reduced() || !navigator.vibrate) return;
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
    sfx('spin');
    k++;
    setTimeout(next, 55 + Math.pow(k / steps, 3) * 260);
  };
  next();
}
