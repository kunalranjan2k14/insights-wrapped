// The front page: pick a Wrapped.
import { app, AURORA, LOCK, replay, revealText, clearScreenTimers } from './core/ui.js';
import { escapeHtml as e } from './core/format.js';

const TILES = [
  {
    href: '#chat',
    kicker: 'New',
    title: 'Chat Personas',
    line: 'Export a WhatsApp chat. Everyone in it gets a quirky persona.',
    eg: 'The Good Morning Broadcaster',
    bg: 'linear-gradient(160deg,#ff7a1a,#ff3d7f 50%,#6b2bff)',
    a: ['rgba(255,241,193,.5)', 'rgba(77,195,255,.35)', 'rgba(255,61,127,.5)'],
  },
  {
    href: '#upi',
    kicker: 'Money',
    title: 'UPI Wrapped',
    line: 'Your bank statement as story cards: your #1 place, the Chai Index, late-night spends.',
    eg: 'The Tapri Loyalist',
    bg: '#2a0f4a',
    a: ['rgba(255,210,63,.35)', 'rgba(139,92,255,.6)', 'rgba(255,61,127,.4)'],
  },
];

export function mountHome() {
  clearScreenTimers();
  app.innerHTML = `
    <div class="home-aurora">${AURORA}<div class="grain"></div></div>
    <main class="home">
      <div class="brand"><span class="brand-dot"></span>INSIGHTS WRAPPED</div>
      <h1 class="hero-title"><span class="t">Your life, wrapped.</span><span class="year sweep">Privately.</span></h1>
      <p class="hero-sub">Story cards made from your own chats and payments. Funny, shareable, and read only on your phone.</p>
      <nav class="tiles">${TILES.map(
        (t) => `<a class="tile" href="${t.href}" style="--bg:${t.bg};--a1:${t.a[0]};--a2:${t.a[1]};--a3:${t.a[2]}">
          ${AURORA}<span class="k">${e(t.kicker)}</span><span class="b">${e(t.title)}</span><span class="l">${e(t.line)}</span><span class="eg">e.g. ${e(t.eg)}</span><span class="go" aria-hidden="true">→</span></a>`
      ).join('')}</nav>
      <div class="privacy">${LOCK}<div><strong>Nothing is uploaded.</strong> The page is blocked from sending data anywhere, and it works in airplane mode.</div></div>
      <p class="footer">Made by <a href="https://kunalranjan2k14.github.io/" target="_blank" rel="noopener">Kunal Ranjan</a>. Not affiliated with WhatsApp, Meta, NPCI or any bank.</p>
    </main>`;
  revealText(app.querySelector('.hero-title .t'), 0.1);
  replay(app.querySelector('.hero-title .year'), 'blur-in', 0.4);
  revealText(app.querySelector('.hero-sub'), 0.55);
  [...app.querySelectorAll('.tile, .privacy')].forEach((el, i) => replay(el, 'blur-in', 0.75 + i * 0.12));
}
