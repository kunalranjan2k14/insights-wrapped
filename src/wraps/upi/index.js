// UPI Wrapped: the home screen, reading statements, and starting the story.
import { parseStatement, PasswordNeeded, UnsupportedFile } from './parse/index.js';
import { computeStats } from './stats.js';
import { buildCards } from './cards.js';
import { drawShareCard } from './share.js';
import { sampleTransactions } from './sample.js';
import { num, rupees, escapeHtml as e } from '../../core/format.js';
import {
  app,
  LOCK,
  AURORA,
  reduced,
  replay,
  revealText,
  showToast,
  showLoading,
  every,
  clearScreenTimers,
} from '../../core/ui.js';
import { playStory } from '../../core/story.js';
import { SITE_URL, REPO_URL } from '../../core/site.js';

const LOADING_STEPS = ['Finding every payment…', 'Recognising merchants…', 'Counting the chai…', 'Almost there…'];

export function mount(error) {
  clearScreenTimers();
  const year = new Date().getFullYear();
  app.innerHTML = `
    <div class="home-aurora">${AURORA}<div class="grain"></div></div>
    <main class="home">
      <div class="brand"><span class="brand-dot"></span>UPI WRAPPED</div>
      <h1 class="hero-title"><span class="t">Your year in UPI</span><span class="year sweep">${year}</span></h1>
      <p class="hero-sub">Every chai, every 2 am Swiggy order, every split bill. Turned into stories you can share.</p>
      <div class="deck-wrap"><div class="deck" aria-hidden="true">${deckCards()}</div></div>

      <div class="privacy">${LOCK}<div><strong>Runs on your phone.</strong> Your statement is read right here and never uploaded. Turn on airplane mode and it still works.</div></div>

      ${error ? `<div class="error" role="alert">${error}</div>` : ''}

      <div class="actions">
        <label class="btn btn-primary glow" for="file">Choose my statement</label>
        <input id="file" class="sr-only" type="file" multiple accept=".pdf,.csv,.xlsx,.xls,.txt,application/pdf,text/csv" />
        <button class="btn btn-ghost" id="sample">Try with sample data</button>
        <p class="formats">PDF, Excel (.xlsx) or CSV. Pick several files to combine months.</p>
      </div>

      <section class="faq">
        <details>
          <summary>How do I get my statement?</summary>
          <div class="answer">
            <ol>
              <li>Open your bank's app or netbanking.</li>
              <li>Find <em>Account statement</em> (sometimes under Accounts or Services).</li>
              <li>Choose the last 12 months and download it as PDF, Excel or CSV.</li>
              <li>Come back here and choose the file. If the PDF has a password, you'll be asked for it.</li>
            </ol>
          </div>
        </details>
        <details>
          <summary>How do I know nothing is uploaded?</summary>
          <div class="answer">
            <ul>
              <li>The page carries a security rule (<code>connect-src 'none'</code>) that makes your browser block every attempt to send data anywhere.</li>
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

      <p class="footer">Made by <a href="https://kunalranjan2k14.github.io/" target="_blank" rel="noopener">Kunal Ranjan</a>. Not affiliated with NPCI or any bank or app.</p>
    </main>`;

  app.querySelector('#file').addEventListener('change', (ev) => {
    const files = [...ev.target.files];
    ev.target.value = '';
    if (files.length) handleFiles(files);
  });
  app.querySelector('#sample').addEventListener('click', () => start(sampleTransactions(), true));

  // Entrance: headline words out of a blur, the rest after.
  revealText(app.querySelector('.hero-title .t'), 0.1);
  replay(app.querySelector('.hero-title .year'), 'blur-in', 0.45);
  revealText(app.querySelector('.hero-sub'), 0.6);
  [...app.querySelectorAll('.deck-wrap, .privacy, .actions, .faq')].forEach((el, i) =>
    replay(el, 'blur-in', 0.8 + i * 0.12)
  );
  if (!reduced()) {
    every(2600, () => {
      app.querySelectorAll('.deck .mini').forEach((m) => (m.dataset.pos = String((+m.dataset.pos + 2) % 3)));
    });
  }
}

// Three sample cards that shuffle on the home screen, as a preview of the story.
let deckStats = null;
function deckCards() {
  deckStats = deckStats || computeStats(sampleTransactions());
  const s = deckStats;
  const top = s.topByCount[0];
  const minis = [
    {
      bg: '#3b2416',
      fg: '#f6e7cf',
      accent: '#ffb36b',
      a: ['rgba(255,179,107,.45)', 'rgba(160,82,45,.6)', 'rgba(255,214,150,.3)'],
      k: 'The Chai Index',
      b: num(s.chai.count),
      l: 'payments of ₹30 or less',
    },
    {
      bg: '#2a0f4a',
      fg: '#fff5e6',
      accent: '#ffd23f',
      a: ['rgba(255,210,63,.35)', 'rgba(139,92,255,.6)', 'rgba(255,61,127,.4)'],
      k: 'Your #1',
      b: top ? top.name : '',
      n: true,
      l: top ? `${num(top.count)} payments` : '',
    },
    {
      bg: 'linear-gradient(160deg,#ff7a1a,#ff3d7f 50%,#6b2bff)',
      fg: '#fff8ec',
      accent: '#fff1c1',
      a: ['rgba(255,241,193,.5)', 'rgba(77,195,255,.35)', 'rgba(255,61,127,.5)'],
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
      ) => `<div class="mini" data-pos="${i}" style="--bg:${m.bg};--fg:${m.fg};--accent:${m.accent};--a1:${m.a[0]};--a2:${m.a[1]};--a3:${m.a[2]}">
        ${AURORA}<span class="k">${e(m.k)}</span><span class="b${m.n ? ' n' : ''}">${e(m.b)}</span><span class="l">${e(m.l)}</span><span class="tag">Sample data</span></div>`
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
    const form = wrap.querySelector('form');
    const done = (value) => {
      wrap.remove();
      resolve(value);
    };
    form.addEventListener('submit', (ev) => {
      ev.preventDefault();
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
  if (!stats) {
    mount('No payments found in that file.');
    return;
  }
  const cards = buildCards(stats);
  if (isSample) cards[0].html = cards[0].html.replace('<p class="kicker">', '<p class="kicker">Sample data · ');
  if (problems.length) showToast(`Skipped ${problems.length} file${problems.length > 1 ? 's' : ''} we couldn't read`);

  playStory({
    cards,
    label: 'Your UPI Wrapped story',
    formatters: { rupees },
    makeShareImage: () => drawShareCard(stats),
    shareFileName: `upi-wrapped-${stats.to.getFullYear()}.png`,
    shareText: `I'm "${stats.persona.name}" on UPI Wrapped. Make yours: https://${SITE_URL}`,
    onExit: () => mount(),
  });
}

// Load the PDF reader in the background, while online, so a PDF can be read later in airplane mode.
export function warmUp() {
  import('./parse/pdf.js').catch(() => {});
}
