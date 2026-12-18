import { icon } from './icons.js';
import { feel } from '../../core/fx.js';
// UPI Wrapped: the home screen, reading statements, and starting the story.
import { parseStatement, PasswordNeeded, UnsupportedFile } from './parse/index.js';
import { computeStats, PERSONAS, DEFAULT_PERSONA } from './stats.js';
import { buildCards, teaserLines } from './cards.js';
import {
  drawShareCard,
  drawStatCard,
  cardMessage,
  finalMessage,
  xMessage,
  challengeMessage,
  friendFromHash,
} from './share.js';
import { sampleTransactions } from './sample.js';
import { num, rupees, escapeHtml as e, wrappedYear } from '../../core/format.js';
import {
  app,
  AURORA,
  HOME_BG,
  BUNTING,
  PLANE,
  reduced,
  replay,
  revealText,
  showToast,
  showLoading,
  every,
  later,
  clearScreenTimers,
} from '../../core/ui.js';
import { playStory } from '../../core/story.js';
import { SITE_URL, REPO_URL } from '../../core/site.js';
import { track, visitCount } from '../../core/track.js';

const LOADING_STEPS = ['Finding every payment…', 'Recognising merchants…', 'Counting the chai…', 'Almost there…'];

// "Predict yourself": the personality picked on the home screen, checked at the end.
// Kept only in memory, like everything else.
let guess = null;
// Tone of the story: 'roast' (default) or 'nice'. Also only in memory.
let mode = 'roast';
const ALL_PERSONAS = [...PERSONAS, DEFAULT_PERSONA];

// How to get a statement, per app or bank: two steps there, then step 3 here.
// Checked against each app's or bank's help pages (Dec 2026). Menu names change
// between app versions, so the steps name what's on screen and stay short.
const GUIDES = {
  phonepe: [
    'PhonePe',
    'Open PhonePe, tap <strong>History</strong>, then <strong>Download Statement</strong>.',
    'Pick the last 12 months and tap <strong>Proceed</strong>. Save the PDF.',
  ],
  gpay: [
    'Google Pay',
    'Scroll down and tap <strong>See transaction history</strong>, then the <strong>three dots</strong> and <strong>Get statement</strong>.',
    'Pick the period and continue. Save the PDF.',
  ],
  paytm: [
    'Paytm',
    'Tap <strong>Balance &amp; History</strong>, then the <strong>download</strong> icon or the three dots.',
    'Choose <strong>Download UPI Statement</strong>, pick the last 12 months. PDF or Excel both work.',
  ],
  hdfc: [
    'HDFC',
    'In the HDFC Bank app, tap <strong>Statement</strong> on the home screen, then <strong>Get Statement</strong>.',
    'Pick the last 12 months and tap <strong>Download</strong>.',
  ],
  sbi: [
    'SBI',
    'In YONO SBI, tap <strong>Accounts</strong> and pick your savings account.',
    'Open the statement option, choose the last 12 months and download the PDF.',
  ],
  icici: [
    'ICICI',
    'In iMobile Pay, open your account and tap <strong>Statement</strong>.',
    'Choose the last 12 months and tap the download icon.',
  ],
  axis: [
    'Axis',
    'In the Axis Mobile app, tap <strong>Account</strong> and pick your account.',
    'Tap <strong>View Statement</strong>, choose the last 12 months and download it.',
  ],
  kotak: [
    'Kotak',
    'In the Kotak app, go to <strong>Statement</strong> (under Bank).',
    'Pick the last 12 months and download it.',
  ],
  bank: [
    'Other bank',
    "Open your bank's app or netbanking and find <strong>Account statement</strong>.",
    'Choose the last 12 months and download it as PDF, Excel or CSV.',
  ],
};

// Someone sent a challenge link: say who they got, and dare this person.
function challengeBanner() {
  const friend = friendFromHash(location.hash);
  if (!friend) return '';
  return `<p class="challenge-banner" role="note"><b>Your friend got ${e(friend.name)}.</b> Think you can beat that? Find yours below.</p>`;
}

export function mount(error) {
  clearScreenTimers();
  const year = wrappedYear();
  app.innerHTML = `
    ${HOME_BG}
    <main class="home">
      ${BUNTING}
      <div class="top"><span class="sticker">UPI Wrapped</span><span class="sticker">${year} edition</span></div>
      ${challengeBanner()}
      <h1 class="hero-title"><span class="t">Your ${year} in UPI,</span> <span class="year">roasted.</span></h1>
      <p class="hero-sub">Every chai, every 2 am Swiggy, every "I'll pay you back". Turned into stories your friends will screenshot.</p>

      ${error ? `<div class="error" role="alert">${error}<button class="btn btn-ghost btn-small" id="sample-after-error">See it with sample data instead</button></div>` : ''}

      <div class="actions">
        <label class="btn btn-primary glow" for="file">Roast my statement</label>
        <input id="file" class="sr-only" type="file" multiple accept=".pdf,.csv,.xlsx,.xls,.txt,application/pdf,text/csv" />
        <button class="btn btn-ghost" id="sample">Try with sample data</button>
        <p class="formats">PDF, Excel or CSV from PhonePe, Google Pay, Paytm or your bank.</p>
        <div class="mode" role="group" aria-label="Tone">
          <button class="mode-btn" data-mode="roast" aria-pressed="${mode === 'roast'}">${icon('roast', 22)} Roast me</button>
          <button class="mode-btn" data-mode="nice" aria-pressed="${mode === 'nice'}">${icon('nice', 22)} Be nice</button>
        </div>
        <p class="visit-count" hidden><b></b> visits so far</p>
      </div>

      <div class="airplane${navigator.onLine ? '' : ' offline'}" role="status">${PLANE}<span class="airplane-text">${airplaneText()}</span></div>

      <section class="panel predict" aria-labelledby="predict-title">
        <h2 class="section-title" id="predict-title">First, predict yourself</h2>
        <p class="section-sub">Which one are you? We'll check at the end.</p>
        <div class="chips" role="group" aria-label="Personalities">${ALL_PERSONAS.map(
          (p) =>
            `<button class="chip" data-persona="${p.id}" aria-pressed="${guess === p.id}">${e(p.name.replace(/^The /, ''))}</button>`
        ).join('')}</div>
        <p class="predict-note" aria-live="polite"></p>
      </section>

      <div class="deck-wrap"><p class="deck-hint">Swipe me. Tap to flip.</p><div class="deck" aria-hidden="true">${deckCards()}</div></div>

      <section class="panel guide" aria-labelledby="guide-title">
        <h2 class="section-title" id="guide-title">Get your statement in a minute</h2>
        <div class="chips" role="group" aria-label="Where do you pay from?">${Object.entries(GUIDES)
          .map(([id, g], i) => `<button class="chip" data-guide="${id}" aria-pressed="${i === 0}">${g[0]}</button>`)
          .join('')}</div>
        <div class="progress" aria-hidden="true"><i></i></div>
        <ol class="steps"></ol>
        <p class="guide-tip">Got a locked PDF? We'll ask for the password. Your bank's email or the download screen says what it is.</p>
      </section>

      <section class="faq">
        <details>
          <summary>How do I know nothing is uploaded?</summary>
          <div class="answer">
            <ul>
              <li>The page carries a security rule (<code>connect-src</code>) that makes your browser block every attempt to send data anywhere. The one address it may read is the public visitor count, a fixed file that receives nothing.</li>
              <li>Load this page, switch on airplane mode, then choose your file. It works fully offline.</li>
              <li>The code is open: <a href="${REPO_URL}" target="_blank" rel="noopener">read it on GitHub</a>.</li>
              <li>Nothing is saved. Close the tab and it's gone.</li>
            </ul>
          </div>
        </details>
        <details>
          <summary>What does the share card show?</summary>
          <div class="answer">Your personality, your #1 place, payment counts and the Chai Index. It never shows how much money you spent or received.</div>
        </details>
      </section>

      <p class="footer">Made by <a href="https://kunalranjan2k14.github.io/" target="_blank" rel="noopener">Kunal Ranjan</a> with contributions from <a href="https://archismandinda.github.io/" target="_blank" rel="noopener">Archisman Dinda</a>. Not affiliated with NPCI or any bank or app.</p>
    </main>`;

  if (error) feel('error');
  app.querySelector('#file').addEventListener('change', (ev) => {
    const files = [...ev.target.files];
    ev.target.value = '';
    if (files.length) {
      feel('pop');
      handleFiles(files);
    }
  });
  // The public visitor count, once GoatCounter answers (a number only, shown as text).
  visitCount().then((n) => {
    const el = app.querySelector('.visit-count');
    if (!n || !el) return;
    el.querySelector('b').textContent = n;
    el.hidden = false;
  });
  const sample = () => {
    track('upi/start/sample');
    feel('pop');
    start(sampleTransactions(), true);
  };
  app.querySelector('#sample').addEventListener('click', sample);
  app.querySelectorAll('details').forEach((d) => d.addEventListener('toggle', () => feel(d.open ? 'open' : 'shut')));
  app.querySelector('#sample-after-error')?.addEventListener('click', sample);

  app.querySelectorAll('[data-mode]').forEach((b) =>
    b.addEventListener('click', () => {
      mode = b.dataset.mode;
      feel(mode);
      app.querySelectorAll('[data-mode]').forEach((x) => x.setAttribute('aria-pressed', String(x === b)));
    })
  );

  // Predict yourself
  const note = app.querySelector('.predict-note');
  const showGuess = () => {
    const p = ALL_PERSONAS.find((x) => x.id === guess);
    note.textContent = p ? `Locked in: ${p.name}. Bold of you.` : '';
  };
  app.querySelectorAll('[data-persona]').forEach((b) =>
    b.addEventListener('click', () => {
      guess = guess === b.dataset.persona ? null : b.dataset.persona;
      feel('pop');
      app
        .querySelectorAll('[data-persona]')
        .forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.persona === guess)));
      showGuess();
    })
  );
  showGuess();

  // Statement guide: three steps to tick off, with a progress bar.
  const steps = app.querySelector('.steps');
  const bar = app.querySelector('.progress i');
  const progress = () => {
    const done = steps.querySelectorAll('[aria-pressed="true"]').length;
    bar.style.width = `${(done / 3) * 100}%`;
    app.querySelector('.guide').classList.toggle('all-done', done === 3);
  };
  const showGuide = (id) => {
    const [, one, two] = GUIDES[id];
    const three =
      'Come back here and choose the file. <label class="btn btn-primary btn-small" for="file">Choose my statement</label>';
    steps.innerHTML = [one, two, three]
      .map(
        (t, i) =>
          `<li><button class="tick" aria-pressed="false" aria-label="Mark step ${i + 1} done"></button><span>${t}</span></li>`
      )
      .join('');
    app.querySelectorAll('[data-guide]').forEach((x) => x.setAttribute('aria-pressed', String(x.dataset.guide === id)));
    progress();
  };
  steps.addEventListener('click', (ev) => {
    const tick = ev.target.closest('.tick');
    if (!tick) return;
    tick.setAttribute('aria-pressed', String(tick.getAttribute('aria-pressed') !== 'true'));
    progress();
    // All three ticked: a chime. Otherwise a pop.
    feel(steps.querySelectorAll('[aria-pressed="true"]').length === 3 ? 'right' : 'pop');
  });
  app.querySelectorAll('[data-guide]').forEach((b) =>
    b.addEventListener('click', () => {
      feel('pop');
      showGuide(b.dataset.guide);
    })
  );
  showGuide('phonepe');

  // Entrance: headline words pop in, the rest after.
  revealText(app.querySelector('.hero-title .t'), 0.05);
  replay(app.querySelector('.hero-title .year'), 'blur-in', 0.4);
  revealText(app.querySelector('.hero-sub'), 0.5);
  [...app.querySelectorAll('.actions, .airplane')].forEach((el, i) => replay(el, 'blur-in', 0.65 + i * 0.1));
  playableDeck(app.querySelector('.deck'));
}

// The preview deck: shuffles itself until touched. Swipe the front card to throw it
// to the back; tap it to flip it over.
function playableDeck(deck) {
  const minis = () => [...deck.querySelectorAll('.mini')];
  const front = () => deck.querySelector('.mini[data-pos="0"]');
  const next = () => {
    minis().forEach((m) => {
      m.classList.remove('flipped');
      m.dataset.pos = String((+m.dataset.pos + 2) % 3);
    });
  };
  let touched = false;
  if (!reduced()) every(2600, () => !touched && next());

  let start = null;
  deck.addEventListener('pointerdown', (ev) => {
    const card = ev.target.closest('.mini');
    if (card !== front()) return;
    touched = true;
    start = { x: ev.clientX, y: ev.clientY, card };
    card.setPointerCapture(ev.pointerId);
    card.classList.add('dragging');
  });
  deck.addEventListener('pointermove', (ev) => {
    if (!start) return;
    const dx = ev.clientX - start.x;
    start.card.style.transform = `translateX(${dx}px) rotate(${dx / 10}deg)`;
  });
  const end = (ev) => {
    if (!start) return;
    const { card } = start;
    const dx = ev.clientX - start.x;
    const dy = ev.clientY - start.y;
    start = null;
    card.classList.remove('dragging');
    if (Math.abs(dx) > 60) {
      // Throw it off the side, then slide it to the back of the deck.
      card.style.transform = `translateX(${dx > 0 ? 420 : -420}px) rotate(${dx > 0 ? 30 : -30}deg)`;
      feel('throw');
      setTimeout(() => {
        card.style.transform = '';
        next();
      }, 220);
    } else {
      card.style.transform = '';
      if (Math.abs(dx) < 8 && Math.abs(dy) < 8) {
        card.classList.toggle('flipped');
        feel('flip');
      }
    }
  };
  deck.addEventListener('pointerup', end);
  // The browser cancels the pointer when the touch turns into a page scroll:
  // put the card back without throwing or flipping it.
  deck.addEventListener('pointercancel', () => {
    if (!start) return;
    start.card.classList.remove('dragging');
    start.card.style.transform = '';
    start = null;
  });
}

// The privacy badge: an invitation while online, proof once the phone is offline.
// Drawn with the page, so screen readers only announce it when it changes.
function airplaneText() {
  return navigator.onLine
    ? "<strong>Don't trust us?</strong> Turn on airplane mode now. It still works, because nothing is ever uploaded."
    : "<strong>You're offline.</strong> Your statement literally can't leave this phone. Go ahead.";
}

function updateAirplane(ev) {
  const box = app.querySelector('.airplane');
  if (!box) return;
  if (ev) feel(navigator.onLine ? 'land' : 'takeoff');
  box.classList.toggle('offline', !navigator.onLine);
  box.querySelector('.airplane-text').innerHTML = airplaneText();
}
window.addEventListener('online', updateAirplane);
window.addEventListener('offline', updateAirplane);

// Three sample cards that shuffle on the home screen, as a preview of the story.
let deckStats = null;
function deckCards() {
  deckStats = deckStats || computeStats(sampleTransactions());
  const s = deckStats;
  const top = s.topByCount[0];
  const minis = [
    {
      bg: '#7a3e1d',
      fg: '#fff6e0',
      a: ['#ffd23f', '#ff5a36', '#fff6e0'],
      k: 'Chai Index',
      b: num(s.chai.count),
      l: 'payments of ₹30 or less',
    },
    {
      bg: '#ff3d7f',
      fg: '#fff6e0',
      a: ['#ffd23f', '#4dc3ff', '#1a1033'],
      k: 'Your #1',
      b: top ? top.name : '',
      n: true,
      l: top ? `${num(top.count)} payments` : '',
    },
    {
      bg: '#7b5cff',
      fg: '#fff6e0',
      a: ['#ffd23f', '#00b386', '#ff3d7f'],
      k: 'You are',
      b: s.persona.name,
      n: true,
      l: s.persona.line,
    },
  ];
  return minis
    .map(
      (
        m,
        i
      ) => `<div class="mini" data-pos="${i}" data-k="${i}" style="--bg:${m.bg};--fg:${m.fg};--a1:${m.a[0]};--a2:${m.a[1]};--a3:${m.a[2]}">
        <div class="flip">
          <div class="face front">${AURORA}<span class="k">${e(m.k)}</span><span class="b${m.n ? ' n' : ''}">${e(m.b)}</span><span class="l">${e(m.l)}</span><span class="tag">Sample data</span></div>
          <div class="face back"><span class="b n">Yours could be worse.</span><span class="l">Swipe for more, or roast your own statement.</span></div>
        </div></div>`
    )
    .join('');
}

function askPassword(fileName, wrong) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'sheet-backdrop';
    wrap.innerHTML = `
      <form class="sheet" autocomplete="off">
        <h2>This PDF is locked</h2>
        <p>${e(fileName)} has a password. Banks usually use your date of birth or part of your name and account number. ${wrong ? '<span class="hint-wrong">That password didn\'t work. Try again.</span>' : ''}</p>
        <input type="password" name="pw" placeholder="Statement password" autofocus required />
        <button class="btn btn-primary" type="submit">Unlock</button>
        <button class="btn btn-ghost btn-small" type="button" data-skip>Skip this file</button>
      </form>`;
    document.body.appendChild(wrap);
    if (wrong) feel('error');
    const form = wrap.querySelector('form');
    const done = (value) => {
      wrap.remove();
      resolve(value);
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
      feel('pop');
      done(form.pw.value);
    });
    wrap.querySelector('[data-skip]').addEventListener('click', () => done(null));
    setTimeout(() => form.pw.focus(), 50);
  });
}

async function readOne(file) {
  let password;
  for (;;) {
    try {
      return await parseStatement(file, password);
    } catch (err) {
      if (err instanceof PasswordNeeded) {
        password = await askPassword(file.name, err.wrong);
        if (password == null) return null;
        showLoading([`Reading ${file.name}…`, ...LOADING_STEPS]);
        continue;
      }
      throw err;
    }
  }
}

async function handleFiles(files) {
  const all = [];
  const problems = [];
  for (const file of files) {
    showLoading([`Reading ${file.name}…`, ...LOADING_STEPS]);
    try {
      const txns = await readOne(file);
      if (txns) all.push(...txns);
    } catch (err) {
      problems.push(explain(file.name, err));
      if (!(err instanceof UnsupportedFile)) console.error(err);
    }
  }

  // Overlapping statements: drop exact duplicates.
  const seen = new Set();
  const txns = all.filter((t) => {
    const k = `${t.date.getTime()}|${t.time}|${t.amount}|${t.type}|${t.narration}`;
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
  txns.sort((a, b) => a.date - b.date || (a.time || '').localeCompare(b.time || ''));

  if (!txns.some((t) => t.type === 'debit')) {
    mount(problems.join('<br>') || 'No payments found in that file.');
    return;
  }
  start(txns, false, problems);
}

function explain(name, err) {
  const n = `<strong>${e(name)}</strong>`;
  if (err instanceof UnsupportedFile && err.message === 'old-excel') {
    return `${n} is an old Excel (.xls) file. Download the statement as PDF, CSV or .xlsx instead.`;
  }
  if (err instanceof UnsupportedFile && err.message === 'too-big') {
    return `${n} is larger than 25 MB. Download a shorter date range and pick the files together.`;
  }
  if (err instanceof UnsupportedFile) {
    return `Couldn't find transactions in ${n}. Try your bank's PDF or Excel version, or a longer date range.`;
  }
  return `Couldn't read ${n}. Is it a bank statement in PDF, Excel or CSV?`;
}

function start(txns, isSample, problems = []) {
  const stats = computeStats(txns);
  if (!isSample) track(stats ? 'upi/start/statement' : 'upi/error/no-payments');
  if (!stats) {
    mount('No payments found in that file.');
    return;
  }
  const cards = buildCards(stats, { guess, isSample, mode, friend: friendFromHash(location.hash) });
  if (isSample) cards[0].html = cards[0].html.replace('<p class="kicker">', '<p class="kicker">Sample data · ');
  if (problems.length) showToast(`Skipped ${problems.length} file${problems.length > 1 ? 's' : ''} we couldn't read`);

  // A few teaser lines from their own data, then the story. Tap to skip.
  const lines = teaserLines(stats);
  const STEP = 750;
  showLoading(lines, STEP);
  lines.forEach((_, k) => later(k * STEP, () => feel('type')));
  let begun = false;
  const begin = () => {
    if (begun) return;
    begun = true;
    app.removeEventListener('click', begin);
    play(stats, cards);
  };
  // Listen from the next tick, or the tap that started this would skip it at once.
  later(0, () => app.addEventListener('click', begin));
  later(lines.length * STEP, begin);
}

function play(stats, cards) {
  playStory({
    cards,
    label: 'Your UPI Wrapped story',
    formatters: { rupees },
    makeShareImage: (look) => drawShareCard(stats, mode, look),
    makeCardImage: (spec) => drawStatCard(spec, stats.to.getFullYear()),
    cardShareText: (spec, ref) => cardMessage(spec, ref),
    shareFileName: `upi-wrapped-${stats.to.getFullYear()}.png`,
    shareText: finalMessage(stats, mode),
    whatsappText: finalMessage(stats, mode, 'wa'),
    xText: xMessage(stats, mode),
    challengeText: challengeMessage(stats),
    onExit: () => mount(),
    // Anonymous counts (src/core/track.js): how far people get and how they share.
    onCard: (i, card) => {
      if (card.id === 'persona') {
        track('upi/finished');
        track(`upi/persona/${stats.persona.id}`);
        track(`upi/mode/${mode}`);
      }
    },
    onAction: (act, cardId) => {
      const name = { 'share-card': `card/${cardId}`, 'whatsapp-card': `whatsapp-card/${cardId}` }[act] || act;
      if (act !== 'zoom') track(`upi/share/${name}`);
    },
  });
}

// Load the PDF reader in the background, while online, so a PDF can be read later in airplane mode.
export function warmUp() {
  import('./parse/pdf.js').catch(() => {});
}
