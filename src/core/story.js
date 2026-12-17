// The story player shared by every "Wrapped": full-screen cards, tap/swipe/keys,
// progress bars, choreographed reveals, count-ups and the share/save buttons.
//
// playStory({
//   cards,            // [{ bg, fg, accent, aurora: [c1,c2,c3], html }]
//   label,            // accessible name, e.g. "Your UPI Wrapped story"
//   formatters,       // { name: (n) => string } for data-format="name" count-ups
//   makeShareImage,   // async () => Blob (PNG)
//   shareFileName,    // "upi-wrapped-2026.png"
//   shareText,        // text that goes with the image when shared
//   onExit,           // called on close / "Start over"
//   actions,          // optional { name: (button) => void } for data-act="name" buttons
// })
//
// Card HTML can use: .kicker .big .lead .note, [data-count] (+ data-format),
// .share-frame > img.share-preview, and buttons with data-act="share|save|restart".

import { num } from './format.js';
import { app, CLOSE, AURORA, reduced, replay, revealText, showToast, clearScreenTimers } from './ui.js';

let story = null;

export function playStory(opts) {
  clearScreenTimers();
  const { cards } = opts;
  app.innerHTML = `
    <div class="story" role="region" aria-label="${opts.label}">
      <div class="stage">
        <div class="bars">${cards.map(() => '<span><i></i></span>').join('')}</div>
        <button class="close" aria-label="Close and start over">${CLOSE}</button>
        ${cards
          .map(
            (c, i) =>
              `<section class="card" data-i="${i}" aria-hidden="true" style="--bg:${c.bg};--fg:${c.fg};--accent:${c.accent};--a1:${c.aurora[0]};--a2:${c.aurora[1]};--a3:${c.aurora[2]}">${AURORA}${c.html}<div class="grain"></div></section>`
          )
          .join('')}
      </div>
    </div>`;

  story = { opts, index: -1, count: cards.length, shareBlob: null, shareUrl: null };
  const stage = app.querySelector('.stage');

  // Tap: left third goes back, the rest goes forward. Swipe works too.
  let startX = 0;
  let startY = 0;
  stage.addEventListener('pointerdown', (ev) => {
    startX = ev.clientX;
    startY = ev.clientY;
  });
  stage.addEventListener('pointerup', (ev) => {
    if (ev.target.closest('button, a, input, label')) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      go(story.index + (dx < 0 ? 1 : -1));
      return;
    }
    if (Math.abs(dx) > 12 || Math.abs(dy) > 12) return;
    const rect = stage.getBoundingClientRect();
    if (!reduced()) {
      const r = document.createElement('span');
      r.className = 'ripple';
      r.style.left = `${ev.clientX - rect.left}px`;
      r.style.top = `${ev.clientY - rect.top}px`;
      stage.appendChild(r);
      setTimeout(() => r.remove(), 700);
    }
    go(story.index + (ev.clientX - rect.left < rect.width / 3 ? -1 : 1));
  });
  app.querySelector('.close').addEventListener('click', exit);
  stage.addEventListener('click', (ev) => {
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act === 'share') share();
    if (act === 'save') save();
    if (act === 'restart') exit();
    else if (act && story.opts.actions?.[act]) story.opts.actions[act](ev.target.closest('[data-act]'));
  });

  go(0);
  prepareShareImage();
}

document.addEventListener('keydown', (ev) => {
  if (!story) return;
  if (ev.key === 'ArrowRight' || ev.key === ' ') go(story.index + 1);
  if (ev.key === 'ArrowLeft') go(story.index - 1);
  if (ev.key === 'Escape') exit();
});

function go(i) {
  if (!story || i < 0 || i >= story.count || i === story.index) return;
  const back = i < story.index;
  story.index = i;
  const cards = app.querySelectorAll('.card');
  cards.forEach((c, k) => {
    const on = k === i;
    c.setAttribute('aria-hidden', on ? 'false' : 'true');
    c.classList.toggle('active', on);
    c.classList.toggle('leaving-back', !on && back);
  });
  choreograph(cards[i]);
  const style = getComputedStyle(cards[i]);
  app.querySelector('.close').style.color = style.getPropertyValue('--fg').trim() || '#fff';
  app.querySelector('.bars').style.setProperty('--bar', style.getPropertyValue('--accent').trim());
  app.querySelectorAll('.bars span').forEach((b, k) => {
    b.className = k < i ? 'done' : k === i ? 'now' : '';
  });
  countUp(cards[i]);
}

// Each card's parts arrive in order: label, the big number, then the words around it.
function choreograph(card) {
  let t = 0.15;
  for (const el of card.querySelectorAll(':scope > :not(.aurora):not(.grain):not(.deco):not(.spacer)')) {
    if (el.matches('.big[data-count], .cups, .rank, .bars-list, .share-frame, .share-actions')) {
      replay(el, 'blur-in', t);
      t += 0.22;
    } else {
      revealText(el, t);
      t += el.matches('.big') ? 0.35 : 0.22;
    }
  }
}

function countUp(card) {
  const el = card.querySelector('[data-count]');
  if (!el) return;
  const to = +el.dataset.count;
  const fmt = (story.opts.formatters || {})[el.dataset.format] || num;
  if (reduced() || to < 10) {
    el.textContent = fmt(to);
    return;
  }
  const t0 = performance.now();
  const tick = (t) => {
    const p = Math.min(1, (t - t0) / 1100);
    el.textContent = fmt(to * (1 - Math.pow(1 - p, 3)));
    if (p < 1 && card.classList.contains('active')) requestAnimationFrame(tick);
    else el.textContent = fmt(to);
  };
  requestAnimationFrame(tick);
}

// Redraw the share image, e.g. after the user hides names.
export function refreshShareImage(makeShareImage) {
  if (!story) return;
  story.opts.makeShareImage = makeShareImage;
  if (story.shareUrl) URL.revokeObjectURL(story.shareUrl);
  story.shareBlob = null;
  story.shareUrl = null;
  prepareShareImage();
}

async function prepareShareImage() {
  const s = story;
  const blob = await s.opts.makeShareImage();
  if (story !== s || !blob) return;
  s.shareBlob = blob;
  s.shareUrl = URL.createObjectURL(blob);
  const img = app.querySelector('.share-preview');
  if (img) img.src = s.shareUrl;
}

function shareFile() {
  return new File([story.shareBlob], story.opts.shareFileName, { type: 'image/png' });
}

async function share() {
  if (!story?.shareBlob) return;
  const file = shareFile();
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text: story.opts.shareText });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  save();
  showToast('Image saved. Post it and tag your friends');
}

function save() {
  if (!story?.shareUrl) return;
  const a = document.createElement('a');
  a.href = story.shareUrl;
  a.download = story.opts.shareFileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
}

function exit() {
  if (!story) return;
  const { onExit } = story.opts;
  if (story.shareUrl) URL.revokeObjectURL(story.shareUrl);
  story = null; // drop every reference to the user's data
  onExit();
}
