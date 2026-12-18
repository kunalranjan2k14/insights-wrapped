// The story player shared by every "Wrapped": full-screen cards, tap/swipe/keys,
// progress bars, choreographed reveals, count-ups and the share/save buttons.
//
// playStory({
//   cards,            // [{ id, bg, fg, accent, aurora: [c1,c2,c3], html, share?, fx? }]
//   label,            // accessible name, e.g. "Your UPI Wrapped story"
//   formatters,       // { name: (n) => string } for data-format="name" count-ups
//   makeShareImage,   // async ({ format: 'story'|'post', tiles }) => Blob (PNG)
//   makeCardImage,    // async (card.share) => Blob (PNG), for cards that have `share`
//   shareFileName,    // "upi-wrapped-2026.png"
//   shareText,        // text that goes with the image when shared
//   xText,            // shorter text for "Post on X" (data-act="post-x")
//   challengeText,    // text with a challenge link (data-act="challenge")
//   whatsappText,     // text for the WhatsApp links (defaults to shareText)
//   onCard,           // (index, card) each time a card is shown
//   onAction,         // (action, card id) on share, save, WhatsApp and the like
//   onExit,           // called on close / "Start over"
// })
//
// Card HTML can use: .kicker .big .lead .note, [data-count] (+ data-format),
// .share-frame > img.share-preview, buttons with data-act="share|save|restart",
// and a link with data-whatsapp (pointed at WhatsApp with shareText).
// A card with `share` gets its own "Share this" button; fx: 'rain' drops money.
// Games: anything inside [data-interactive] takes taps and swipes for itself, and
// a card's mount(el, { countUp, restyleShare }) runs the first time it's shown. A count-up on
// an element with class "held" waits until the card calls countUp().

import { num } from './format.js';
import { app, CLOSE, AURORA, reduced, replay, revealText, showToast, clearScreenTimers } from './ui.js';
import { moneyRain, clearFx, feel, setSound, isSoundOn } from './fx.js';

const SPEAKER = `<svg width="22" height="22" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 9h4l5-4v14l-5-4H4z" fill="currentColor"/><path class="waves" d="M16.5 8.5a5 5 0 0 1 0 7M19 6a8.5 8.5 0 0 1 0 12" stroke="currentColor" stroke-width="2" fill="none" stroke-linecap="round"/><path class="mute" d="M16 9l6 6M22 9l-6 6" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>`;

let story = null;

export function playStory(opts) {
  clearScreenTimers();
  const { cards } = opts;
  app.innerHTML = `
    <div class="story" role="region" aria-label="${opts.label}">
      <div class="stage">
        <div class="bars">${cards.map(() => '<span><i></i></span>').join('')}</div>
        <button class="sound" aria-label="Sound" aria-pressed="${isSoundOn()}">${SPEAKER}</button>
        <button class="close" aria-label="Close and start over">${CLOSE}</button>
        ${cards
          .map(
            (c, i) =>
              `<section class="card" data-i="${i}" data-id="${c.id || ''}" aria-hidden="true" style="--bg:${c.bg};--fg:${c.fg};--accent:${c.accent};--a1:${c.aurora[0]};--a2:${c.aurora[1]};--a3:${c.aurora[2]}">${AURORA}${c.html}${c.share ? cardShares(c.share, opts) : ''}<div class="grain"></div></section>`
          )
          .join('')}
      </div>
    </div>`;

  story = {
    opts,
    index: -1,
    count: cards.length,
    look: { format: 'story', tiles: null },
    shareBlob: null,
    shareUrl: null,
    postBlob: null,
  };
  const stage = app.querySelector('.stage');

  // Tap: left third goes back, the rest goes forward. Swipe works too.
  let startX = 0;
  let startY = 0;
  let inGame = false;
  // A phone sends a click after the finger lifts, at the same spot. When that
  // lift just moved to a new card, the click would land on whatever game sits
  // there (and pick a race lane for you), so it is swallowed.
  let movedAt = -1e9;
  stage.addEventListener(
    'click',
    (ev) => {
      if (performance.now() - movedAt < 500) {
        ev.stopPropagation();
        ev.preventDefault();
      }
    },
    true
  );
  // Sliders tick as they move, like a dial.
  stage.addEventListener('input', (ev) => {
    const r = ev.target;
    if (r.matches('input[type=range]')) feel('tick', (r.value - r.min) / (r.max - r.min || 1));
  });
  stage.addEventListener('pointerdown', (ev) => {
    inGame = !!ev.target.closest('[data-interactive], input');
    startX = ev.clientX;
    startY = ev.clientY;
  });
  stage.addEventListener('pointerup', (ev) => {
    if (inGame || ev.target.closest('button, a, input, label')) return;
    const dx = ev.clientX - startX;
    const dy = ev.clientY - startY;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy)) {
      movedAt = performance.now();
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
    movedAt = performance.now();
    go(story.index + (ev.clientX - rect.left < rect.width / 3 ? -1 : 1));
  });
  app.querySelector('.close').addEventListener('click', () => {
    feel('shut');
    exit();
  });
  const soundBtn = app.querySelector('.sound');
  soundBtn.addEventListener('click', () => {
    if (isSoundOn()) feel('mute'); // a last blip, then quiet
    setSound(!isSoundOn());
    soundBtn.setAttribute('aria-pressed', String(isSoundOn()));
    if (isSoundOn()) feel('pop');
  });
  stage.addEventListener('click', (ev) => {
    const act = ev.target.closest('[data-act]')?.dataset.act;
    if (act)
      feel(
        {
          restart: 'rewind',
          zoom: 'open',
          share: 'send',
          'share-card': 'send',
          save: 'shutter',
          'post-x': 'send',
          challenge: 'send',
        }[act] || 'pop'
      );
    if (ev.target.closest('[data-whatsapp], .card-wa')) feel('send');
    const wa = ev.target.closest('[data-whatsapp]') ? 'whatsapp' : ev.target.closest('.card-wa') ? 'whatsapp-card' : '';
    if (act || wa) opts.onAction?.(act || wa, opts.cards[story.index]?.id);
    if (act === 'share') share();
    if (act === 'share-card') shareCard(story.index);
    if (act === 'save') save();
    if (act === 'restart') exit();
    if (act === 'zoom') zoom();
    if (act === 'post-x') postOnX();
    if (act === 'challenge') challenge();
  });

  // WhatsApp's link can carry text and the site link (not the image: that
  // goes through the share menu). Nothing is sent until they tap it.
  const wa = app.querySelector('[data-whatsapp]');
  if (wa) wa.href = `https://wa.me/?text=${encodeURIComponent(opts.whatsappText || opts.shareText)}`;

  go(0);
  prepareShareImage();
}

document.addEventListener('keydown', (ev) => {
  if (!story) return;
  const big = app.querySelector('.zoom');
  if (big) {
    if (ev.key === 'Escape' || ev.key === 'Enter' || ev.key === ' ') {
      ev.preventDefault();
      big.click();
    }
    return;
  }
  if (ev.key === 'Escape') return exit();
  if (ev.target.closest?.('input')) return; // arrow keys move a slider, not the story
  if (ev.key === ' ' && ev.target.closest?.('button, a')) return; // Space presses the button
  if (ev.key === 'ArrowRight' || ev.key === ' ') go(story.index + 1);
  if (ev.key === 'ArrowLeft') go(story.index - 1);
});

function go(i) {
  if (!story || i < 0 || i >= story.count || i === story.index) return;
  const back = i < story.index;
  const first = story.index < 0;
  story.index = i;
  const cards = app.querySelectorAll('.card');
  cards.forEach((c, k) => {
    const on = k === i;
    c.setAttribute('aria-hidden', on ? 'false' : 'true');
    c.inert = !on;
    c.classList.toggle('active', on);
    c.classList.toggle('leaving-back', !on && back);
  });
  choreograph(cards[i]);
  const style = getComputedStyle(cards[i]);
  app.querySelector('.bars').style.setProperty('--barbg', style.getPropertyValue('--fg').trim());
  app.querySelectorAll('.bars span').forEach((b, k) => {
    b.className = k < i ? 'done' : k === i ? 'now' : '';
  });
  const c = story.opts.cards[i];
  if (c.mount && !cards[i].dataset.mounted) {
    cards[i].dataset.mounted = '1';
    c.mount(cards[i], { countUp: () => countUp(cards[i], true), restyleShare });
  }
  countUp(cards[i]);
  celebrate(i, first ? 'start' : back ? 'back' : 'next');
  story.opts.onCard?.(i, story.opts.cards[i]);
}

// "Share" (the card as an image) and "WhatsApp" (a line of text and the link:
// WhatsApp links can't carry images) for a card that can be shared.
function cardShares(spec, opts) {
  const text = opts.cardShareText ? opts.cardShareText(spec, 'wa') : spec.text;
  return `<div class="card-shares">
    <button class="card-share" data-act="share-card">Share</button>
    <a class="card-wa" href="https://wa.me/?text=${encodeURIComponent(text)}" target="_blank" rel="noopener">WhatsApp</a>
  </div>`;
}

// Sound, buzz and falling things for the card that just arrived.
function celebrate(i, how) {
  const stage = app.querySelector('.stage');
  clearFx(stage);
  feel(how, i);
  const c = story.opts.cards[i];
  if (c.fx === 'rain') {
    moneyRain(stage);
    setTimeout(() => feel('rain'), 200);
  }
}

// Each card's parts arrive in order: label, the big number, then the words around it.
function choreograph(card) {
  let t = 0.15;
  for (const el of card.querySelectorAll(
    // (hidden parts, like a closed sheet, show up on their own later)
    ':scope > :not(.aurora):not(.grain):not(.deco):not(.spacer):not(.card-shares):not([hidden])'
  )) {
    if (el.matches('.big[data-count], .cups, .rank, .bars-list, .share-frame, .share-actions')) {
      replay(el, 'blur-in', t);
      t += 0.22;
    } else {
      revealText(el, t);
      t += el.matches('.big') ? 0.35 : 0.22;
    }
  }
}

function countUp(card, release) {
  const el = card.querySelector('[data-count]');
  if (!el) return;
  if (release) el.classList.remove('held');
  if (el.classList.contains('held')) return;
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
    if (p < 1 && card.classList.contains('active')) {
      // The digits rattle like a counter, slowing as the number settles.
      if (p < 0.85) feel('tick', p);
      requestAnimationFrame(tick);
    } else {
      el.textContent = fmt(to);
      if (card.classList.contains('active')) feel('reveal');
    }
  };
  requestAnimationFrame(tick);
}

// Draws the card in the size and boxes picked, plus a Post-size copy for X
// (which crops tall images), so every share button works straight away.
async function prepareShareImage() {
  const s = story;
  const look = { ...s.look };
  const [blob, post] = await Promise.all([
    s.opts.makeShareImage(look),
    look.format === 'post' ? null : s.opts.makeShareImage({ ...look, format: 'post' }),
  ]);
  if (story !== s || !blob || look.format !== s.look.format || look.tiles !== s.look.tiles) return;
  if (s.shareUrl) URL.revokeObjectURL(s.shareUrl);
  s.shareBlob = blob;
  s.postBlob = post || blob;
  s.shareUrl = URL.createObjectURL(blob);
  const img = app.querySelector('.share-preview');
  if (img) {
    img.src = s.shareUrl;
    img.closest('.share-frame')?.setAttribute('data-format', look.format);
  }
}

// Change the final card's size ('story' | 'post') or its boxes, then redraw.
function restyleShare(changes) {
  if (!story) return;
  story.look = { ...story.look, ...changes };
  prepareShareImage();
}

function fileName() {
  const name = story.opts.shareFileName;
  return story.look.format === 'post' ? name.replace('.png', '-post.png') : name;
}

// X can't take an image through a link, so: save the Post-size image, then
// open X with the text ready to post. They attach the image there.
function postOnX() {
  if (!story?.postBlob) return;
  download(story.postBlob, story.opts.shareFileName.replace('.png', '-post.png'));
  const text = story.opts.xText || story.opts.shareText;
  window.open(`https://x.com/intent/post?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
  showToast('Image saved. Attach it to your post on X');
}

// Send a friend a link to beat your personality. Text only, no image.
async function challenge() {
  const text = story?.opts.challengeText;
  if (!text) return;
  if (navigator.share) {
    try {
      await navigator.share({ text });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  window.open(`https://wa.me/?text=${encodeURIComponent(text)}`, '_blank', 'noopener');
}

// The share card full screen, readable, until tapped again.
function zoom() {
  if (!story?.shareUrl || app.querySelector('.zoom')) return;
  const back = document.activeElement;
  const big = document.createElement('div');
  big.className = 'zoom';
  big.setAttribute('role', 'dialog');
  big.setAttribute('aria-modal', 'true');
  big.setAttribute('aria-label', 'Your card, full size');
  big.tabIndex = -1;
  big.innerHTML = `<img src="${story.shareUrl}" alt="Your shareable card, full size" /><p>Tap anywhere to close</p>`;
  big.addEventListener('click', () => {
    feel('shut');
    big.remove();
    back?.focus?.();
  });
  app.appendChild(big);
  big.focus();
}

async function share() {
  if (!story?.shareBlob) return;
  await shareBlob(story.shareBlob, fileName());
}

// "Share this" on a single card: draw that card's image, then share or save it.
async function shareCard(i) {
  const s = story;
  const spec = s?.opts.cards[i]?.share;
  if (!spec || !s.opts.makeCardImage) return;
  const blob = await s.opts.makeCardImage(spec);
  if (story !== s || !blob) return;
  const name = s.opts.shareFileName.replace('.png', `-${s.opts.cards[i].id}.png`);
  // This card's own message, not the final card's.
  await shareBlob(blob, name, s.opts.cardShareText ? s.opts.cardShareText(spec) : spec.text);
}

async function shareBlob(blob, fileName, text = story.opts.shareText) {
  const file = new File([blob], fileName, { type: 'image/png' });
  if (navigator.canShare && navigator.canShare({ files: [file] })) {
    try {
      await navigator.share({ files: [file], text });
      return;
    } catch (err) {
      if (err && err.name === 'AbortError') return;
    }
  }
  download(blob, fileName);
  showToast('Image saved. Post it and tag your friends');
}

function save() {
  if (!story?.shareBlob) return;
  download(story.shareBlob, fileName());
}

function download(blob, fileName) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = fileName;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 2000);
}

function exit() {
  if (!story) return;
  const { onExit } = story.opts;
  if (story.shareUrl) URL.revokeObjectURL(story.shareUrl);
  story = null; // drop every reference to the user's data
  onExit();
}
