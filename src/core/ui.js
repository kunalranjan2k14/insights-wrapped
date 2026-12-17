// Shared UI pieces used by every "Wrapped": icons, text reveals, toasts, loading screen.
import { escapeHtml as e } from './format.js';

export const app = document.getElementById('app');

export const CLOSE = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"/></svg>`;
export const AURORA = '<div class="aurora" aria-hidden="true"><i></i><i></i><i></i></div>';
// Halftone page background with three poster shapes, and festive paper flags.
export const HOME_BG = '<div class="home-bg" aria-hidden="true"><i></i><i></i><i></i></div>';
export const BUNTING = `<div class="bunting" aria-hidden="true">${'<i></i>'.repeat(16)}</div>`;
export const PLANE = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M21 15.5v-2l-8-5V3.6a1.6 1.6 0 0 0-3.2 0v4.9l-8 5v2l8-2.5v5.1l-2.3 1.7V21l3.9-1.1 3.9 1.1v-1.2L13 18.1V13l8 2.5Z" fill="currentColor" stroke="#1a1033" stroke-width="1.2" stroke-linejoin="round"/></svg>`;

export const reduced = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

// Intervals that belong to the current screen; cleared whenever the screen changes.
const timers = new Set();
export function every(ms, fn) {
  const id = setInterval(fn, ms);
  timers.add(id);
  return id;
}
export function later(ms, fn) {
  const id = setTimeout(() => {
    timers.delete(id);
    fn();
  }, ms);
  timers.add(id);
  return id;
}
export function clearScreenTimers() {
  for (const id of timers) {
    clearInterval(id);
    clearTimeout(id);
  }
  timers.clear();
}

// Wrap each word in a span so it can arrive out of a blur, one after another.
function splitWords(el) {
  if (el.dataset.split || el.children.length) return !el.children.length;
  const words = el.textContent.trim().split(/(\s+)/);
  let i = 0;
  el.innerHTML = words
    .map((w) => (/^\s+$/.test(w) ? ' ' : `<span class="w" style="--i:${i++}">${e(w)}</span>`))
    .join('');
  el.dataset.split = '1';
  return true;
}

// Restart a CSS animation class on an element.
export function replay(el, cls, delay) {
  if (!el) return;
  el.classList.remove(cls);
  if (delay != null) el.style.setProperty('--d', `${delay}s`);
  void el.offsetWidth;
  el.classList.add(cls);
}

export function revealText(el, delay) {
  if (!el) return;
  // Gradient-filled text must stay one piece, or the gradient breaks per word.
  if (!el.classList.contains('sweep') && splitWords(el)) replay(el, 'reveal', delay);
  else replay(el, 'blur-in', delay);
}

export function showToast(text) {
  const t = document.createElement('div');
  t.className = 'toast';
  t.textContent = text;
  document.body.appendChild(t);
  setTimeout(() => t.remove(), 3200);
}

// Full-screen loading orb with status lines that change every `ms` (1.4 s by default).
export function showLoading(steps, ms = 1400) {
  clearScreenTimers();
  app.innerHTML = `${HOME_BG}
    <div class="loading" role="status"><div><div class="orb" aria-hidden="true"><i></i><i></i><i></i></div><p class="status"></p></div></div>`;
  const p = app.querySelector('.status');
  let k = 0;
  const show = () => {
    p.textContent = steps[Math.min(k, steps.length - 1)];
    delete p.dataset.split;
    revealText(p, 0);
    k++;
  };
  show();
  every(ms, show);
}
