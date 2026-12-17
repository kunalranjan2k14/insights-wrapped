// Chat Wrapped: export a WhatsApp chat, get a quirky persona for everyone in it.
// Uploading is built to be effortless: share straight from WhatsApp (Android, once
// installed), pick the file (iPhone, Android), or drop it (computer). Everything
// is read on the device; see unzip.js and parse.js.
import { parseChatFile, NotAChat } from './parse.js';
import { analyse } from './personas.js';
import { buildCards } from './cards.js';
import { drawChatShare } from './share.js';
import { sampleChat } from './sample.js';
import { escapeHtml as e } from '../../core/format.js';
import { app, LOCK, AURORA, replay, revealText, showLoading, clearScreenTimers } from '../../core/ui.js';
import { playStory, refreshShareImage } from '../../core/story.js';
import { SITE_URL } from '../../core/site.js';
import { platform, installPrompt, isInstalled } from '../../core/device.js';

const LOADING = [
  'Reading the chat on your phone…',
  "Working out who's who…",
  'Timing the replies…',
  'Assigning personas…',
];

const STEPS = {
  ios: {
    label: 'iPhone',
    steps: [
      ['Open the chat in WhatsApp', 'A group or a 1:1 chat. Tap its name at the top.'],
      ['Tap Export Chat → Without Media', 'Scroll down to find it. "Without Media" is smaller and all we need.'],
      ['Tap Save to Files', 'Then come back here and tap "Choose the export". It\'s in Recents.'],
    ],
  },
  android: {
    label: 'Android',
    steps: [
      ['Open the chat in WhatsApp', 'A group or a 1:1 chat.'],
      ['Tap ⋮ → More → Export chat', 'Choose "Without media". It\'s smaller and all we need.'],
      [
        'Pick where it goes',
        'Installed this site? Pick "Insights Wrapped" in the share menu. Otherwise save it to Files, then choose it here.',
      ],
    ],
  },
  desktop: {
    label: 'Computer',
    steps: [
      ['Export the chat on your phone', 'In WhatsApp: open the chat → Export chat → Without media.'],
      ['Send it to your computer', 'Email it to yourself, or use Drive or Nearby Share.'],
      ['Drop it on this page', 'The .zip or .txt, as it is. No need to unzip.'],
    ],
  },
};

export function mount(error) {
  clearScreenTimers();
  const os = platform();
  const canInstall = os === 'android' && !isInstalled() && installPrompt.available;
  app.innerHTML = `
    <div class="home-aurora">${AURORA}<div class="grain"></div></div>
    <main class="home">
      <a class="brand" href="#">← INSIGHTS WRAPPED</a>
      <h1 class="hero-title"><span class="t">Who's who in your chat?</span><span class="year sweep">Personas</span></h1>
      <p class="hero-sub">Export any WhatsApp chat, group or one-on-one. Everyone gets a quirky persona: the Good Morning Broadcaster, the Night Owl, the Silent Reader…</p>

      <div class="privacy">${LOCK}<div><strong>Read on your phone, never uploaded.</strong> Your chat doesn't leave this screen. The share card shows personas only, never messages.</div></div>

      ${error ? `<div class="error" role="alert">${error}</div>` : ''}

      <div class="actions">
        <label class="btn btn-primary glow" for="chat-file">Choose the export</label>
        <input id="chat-file" class="sr-only" type="file" accept=".zip,.txt,application/zip,application/x-zip-compressed,text/plain" />
        ${canInstall ? '<button class="btn btn-ghost" id="install">Add to home screen for one-tap sharing</button>' : ''}
        <button class="btn btn-ghost" id="sample-chat">Try with a sample chat</button>
        <p class="formats">The .zip or .txt from WhatsApp, as it is. With or without media.</p>
      </div>

      <section class="howto" aria-label="How to export a chat">
        <div class="tabs" role="tablist">
          ${Object.entries(STEPS)
            .map(
              ([k, v]) =>
                `<button role="tab" data-os="${k}" aria-selected="${k === os}" class="${k === os ? 'on' : ''}">${v.label}</button>`
            )
            .join('')}
        </div>
        <ol class="steps">${stepsHtml(os)}</ol>
      </section>

      <p class="footer">Not affiliated with WhatsApp or Meta. Made by <a href="https://kunalranjan2k14.github.io/" target="_blank" rel="noopener">Kunal Ranjan</a>.</p>
    </main>
    <div class="drop-overlay" aria-hidden="true"><div>Drop the chat export</div></div>`;

  const input = app.querySelector('#chat-file');
  input.addEventListener('change', () => {
    const f = input.files[0];
    input.value = '';
    if (f) handleFile(f);
  });
  app.querySelector('#sample-chat').addEventListener('click', () => start(sampleChat(), true));
  app.querySelector('#install')?.addEventListener('click', async () => {
    const ok = await installPrompt.prompt();
    if (ok) app.querySelector('#install')?.remove();
  });
  app.querySelectorAll('.tabs button').forEach((b) =>
    b.addEventListener('click', () => {
      app.querySelectorAll('.tabs button').forEach((x) => {
        x.classList.toggle('on', x === b);
        x.setAttribute('aria-selected', String(x === b));
      });
      app.querySelector('.steps').innerHTML = stepsHtml(b.dataset.os);
    })
  );

  revealText(app.querySelector('.hero-title .t'), 0.1);
  replay(app.querySelector('.hero-title .year'), 'blur-in', 0.45);
  revealText(app.querySelector('.hero-sub'), 0.6);
  [...app.querySelectorAll('.privacy, .actions, .howto')].forEach((el, i) => replay(el, 'blur-in', 0.8 + i * 0.12));
}

function stepsHtml(os) {
  return STEPS[os].steps
    .map(([t, d], i) => `<li><span class="num">${i + 1}</span><div><strong>${e(t)}</strong><p>${e(d)}</p></div></li>`)
    .join('');
}

// Drag and drop anywhere on the page (computers).
let dragDepth = 0;
function onDrag(ev) {
  if (location.hash !== '#chat' || !ev.dataTransfer?.types?.includes('Files')) return;
  ev.preventDefault();
  if (ev.type === 'dragenter') dragDepth++;
  if (ev.type === 'dragleave') dragDepth--;
  if (ev.type === 'drop') {
    dragDepth = 0;
    const f = ev.dataTransfer.files[0];
    if (f) handleFile(f);
  }
  document.body.classList.toggle('dragging', dragDepth > 0 && ev.type !== 'drop');
}
['dragenter', 'dragover', 'dragleave', 'drop'].forEach((t) => window.addEventListener(t, onDrag));

export async function handleFile(file) {
  showLoading(LOADING);
  try {
    const chat = await parseChatFile(file);
    start(chat, false);
  } catch (err) {
    if (!(err instanceof NotAChat)) console.error(err);
    mount(explain(file.name, err));
  }
}

function explain(name, err) {
  const n = `<strong>${e(name || 'That file')}</strong>`;
  const code = err instanceof NotAChat ? err.message : '';
  if (code === 'too-few')
    return `${n} doesn't look like a WhatsApp chat export, or the chat has fewer than 5 messages.`;
  if (code === 'no-chat')
    return `${n} is a zip, but there's no chat text inside. Export again and choose "Without media".`;
  if (code === 'too-big') return `${n} has more chat text than we can read. Try a smaller chat.`;
  if (code === 'not-zip' || code === 'corrupt' || code === 'zip64')
    return `${n} looks damaged. Export the chat again and choose "Without media".`;
  return `Couldn't read ${n}. Choose the .zip or .txt that WhatsApp's "Export chat" made.`;
}

function start(chat, isSample) {
  const stats = analyse(chat);
  const cards = buildCards(stats);
  if (isSample) cards[0].html = cards[0].html.replace('<p class="kicker">', '<p class="kicker">Sample · ');
  let hideNames = false;

  playStory({
    cards,
    label: 'Your chat personas',
    makeShareImage: () => drawChatShare(stats, { hideNames }),
    shareFileName: 'chat-personas.png',
    shareText: `Our ${stats.isGroup ? 'group' : 'chat'} is "${stats.chatPersona.title}". Find your chat personas: https://${SITE_URL}/#chat`,
    onExit: () => mount(),
    actions: {
      'toggle-names': (btn) => {
        hideNames = !hideNames;
        btn.setAttribute('aria-pressed', String(hideNames));
        btn.textContent = hideNames ? 'Show names' : 'Hide names';
        refreshShareImage(() => drawChatShare(stats, { hideNames }));
      },
    },
  });
}

export function warmUp() {}

// Used by the home page's preview of this Wrapped.
export function teaser() {
  const s = analyse(sampleChat());
  return s.eligible.slice(0, 3).map((p) => ({ k: `${p.name} is`, b: p.persona.title, l: p.persona.line, n: true }));
}
