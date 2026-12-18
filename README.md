# UPI Wrapped

**Your year in UPI, roasted.** Drop in a PhonePe, Google Pay, Paytm or bank statement and get your year as Spotify Wrapped-style stories: your money clock, your chai index, your #1, your streak, and your UPI personality. All of it is made on your phone. Nothing is uploaded.

[![Visitors](https://img.shields.io/badge/dynamic/json?url=https%3A%2F%2Fkunalranjan.goatcounter.com%2Fcounter%2F%252Finsights-wrapped.json&query=%24.count&label=visitors&color=ff3d7f)](https://kunalranjan.goatcounter.com)

**Try it:** [kunalranjan2k14.github.io/insights-wrapped](https://kunalranjan2k14.github.io/insights-wrapped/). Tap _Try with sample data_ if you don't have a statement handy.

![Five screens from UPI Wrapped: the home page, a year-long payment heatmap, a this-or-that game, badges, and the final share card](docs/images/screens.png)

## Why this exists

India makes [more than 20 billion UPI payments a month](https://yourstory.com/2025/09/upi-crosses-20-billion-monthly-payments-for-the-first-time), most of them small: a ₹20 chai, an auto, a kirana run. That is a diary nobody reads. Spotify showed that people love seeing themselves in their own data, and love sharing it even more. Nobody had done it for the most Indian dataset there is, because nobody wants to upload their bank statement to a stranger's server.

So the product is built around one promise: **your statement never leaves your phone.** Everything else follows from it.

Read the full thinking in **[the case study](docs/CASE-STUDY.md)**.

## What you get

- **A story, not a dashboard.** About 19 full-screen cards you tap through, each with one number, one joke and one small game.
- **Games on every card.** Guess your payment count before it's revealed, scratch to see your biggest month, pick which of two habits wins, race your top places month by month, pour chai cups, catch shooting stars after 11 pm.
- **A UPI personality.** One of 20, from _The Tapri Loyalist_ to _The Midnight Spender_, plus a second trait. Scoring picks the habit you lean into hardest, not the first rule that matches.
- **Roast me or Be nice.** Every card has two voices. Roasts tease habits, never money troubles, religion, caste or region.
- **22 badges**, with bars that scale to the length of your statement.
- **Sharing built to travel.** Every card has its own share image and WhatsApp message. The final card comes in Story (9:16) and Post (4:5) sizes, with four boxes you choose. _Challenge a friend_ sends a link that compares personalities.
- **No money on share images, no names.** Shares show counts, places and your personality. A friend's name, a clinic or a loan never appears.

<p align="center"><img src="docs/images/share-card.png" alt="A share card: The Auto-Hailer, with payments, #1 place, longest streak, food orders, a month-by-month chart and badges" width="300"></p>

## How the privacy promise is enforced

A promise in a privacy policy is a sentence. Here it is enforced by the browser, and tested.

| Layer                      | What it does                                                                                                                                                                                      |
| -------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| **No server**              | It's a static site. There is nowhere to upload to.                                                                                                                                                |
| **The browser blocks it**  | The Content-Security-Policy refuses `fetch`, XHR, WebSocket and beacons to every address but one: reading the public visitor count, a fixed file. Even a bug or a library couldn't send anything. |
| **Works in airplane mode** | A service worker caches the app. The home page invites you to switch on airplane mode before choosing your file.                                                                                  |
| **No third-party code**    | pdf.js and the fonts are bundled. The Excel reader is our own, about 150 lines on the browser's `DecompressionStream`.                                                                            |
| **Nothing stored**         | No cookies, no localStorage. Closing the tab drops the data.                                                                                                                                      |
| **Tested on every change** | The browser tests try to leak data by `fetch`, beacon and image, check that every attempt is blocked, and check that no request leaves the site during a full run.                                |

The only outside requests are anonymous counts to GoatCounter: a visit, and fixed event names such as `upi/finished` or `upi/share/whatsapp`. They carry nothing from a statement, and the numbers are public: [see them live](https://kunalranjan.goatcounter.com). See [what is counted](docs/ARCHITECTURE.md#what-is-counted).

## How it works

```mermaid
flowchart LR
  F["Statement<br/>PDF · Excel · CSV"] --> P["Parse<br/>tables or free text"]
  P --> T["Transactions<br/>date · time · amount · narration"]
  T --> M["Merchants<br/>brands, shops, people"]
  M --> S["Stats<br/>streaks, clock, top places,<br/>badges, personality"]
  S --> C["Cards<br/>copy, games, charts"]
  C --> Y["Story player"]
  Y --> I["Share images<br/>drawn on canvas"]
```

- **Parsing is generic, not tuned per bank.** Tables are read by finding the header row. PDFs are rebuilt into lines, grouped into rows that start with a date, and debits are told from credits by the running balance where one exists. Password-protected PDFs work.
- **Merchant names are cleaned and classified** (about 75 known brands, then words that mark a shop), and each payee is marked as a shop or a person, and as safe to share or not.
- **Personalities are scored**, each against a bar scaled to the statement's length. The strongest wins, and the runner-up becomes a second trait.
- **The story player is shared code**, so the next Wrapped (chat personas are next) reuses it.

Details, trade-offs and the testing strategy: **[architecture](docs/ARCHITECTURE.md)**.

## Design

"Bazaar pop": the look of an Indian street poster. Haldi yellow, rani pink, auto-rickshaw green, thick ink outlines, hard sticker shadows, halftone dots, Anton poster type. It is loud on purpose: a share has a second to stop a thumb. Sound and vibration are tuned for every interaction, and everything respects reduced motion.

See **[the design language](docs/DESIGN.md)**.

## Quality

- **53 unit tests** that check results: parsing of four statement layouts, merchant classification, stats, scoring, and share-card privacy rules.
- **223 browser checks** (Playwright) on every change: totals for every file layout, the wrong-password flow, privacy leaks, offline use, sharing, keyboard use, the smallest iPhone, landscape, and reduced motion.
- **Checked against a real statement** (nine months of PhonePe) using a separate reader: payments, totals, streaks, busiest day, late-night share, top payees all match. No real data is in this repository.
- **Small:** 47 KB of app code (gzipped). The 500 KB PDF reader loads only when needed.

## Run it

```bash
npm install
npm run dev            # local dev server
npm run check          # formatting + unit tests + build: run before every push
npm run build          # the site -> dist/
npm run build:single   # one self-contained HTML file -> dist-single/ (for previews)
```

Browser tests (Python; `pip install -r test/requirements.txt` and `python -m playwright install chromium` once):

```bash
python3 test/make_fixtures.py test/fixtures   # fake statements in 4 layouts
npx vite preview --port 4173 &
python3 test/e2e.py http://localhost:4173/ test/fixtures shots/
python3 test/offline.py http://localhost:4173/ test/fixtures/bank-c.pdf
```

**Supported files:** text PDFs (including password-protected), Excel `.xlsx`, CSV/TSV, and the HTML-in-disguise `.xls` many banks export. Several files can be picked at once; duplicates are removed. Scanned PDFs and old binary `.xls` are not supported.

Every pull request runs the checks and the browser tests; every merge to `main` deploys to GitHub Pages. Working on it? See [CONTRIBUTING.md](CONTRIBUTING.md).

## Roadmap

- **Chat personas:** the same idea for WhatsApp group chats (who replies fastest, who goes quiet), read from an export on the phone.
- **Opt-in persona leaderboards:** see how your personality ranks across India, without sending a statement.
- More bank layouts, and regional versions of the copy.

## Credits

Made by [Kunal Ranjan](https://kunalranjan2k14.github.io/), with the redesign, games and sharing by [Archisman Dinda](https://archismandinda.github.io/). Built with the help of Claude Code.

Not affiliated with NPCI, any bank or any payments app.
