# Architecture

UPI Wrapped is a static web app. There is no backend: the browser reads the statement, works out the stats, plays the story and draws the share images. This page explains how, and why it's built this way. For the product thinking, see the [case study](CASE-STUDY.md).

## Constraints that drove the design

1. **Nothing leaves the phone.** No server, no analytics SDK, no CDN. The browser is told to refuse every network request.
2. **Any statement, any bank.** Indian banks and UPI apps export wildly different PDFs, Excel files and CSVs. We can't hand-tune each one.
3. **A cheap phone on mobile data.** Small first load, works offline, smooth on mid-range Android.
4. **Two people working in parallel.** Clear module boundaries so one person can build a card while the other fixes a parser.

## The pipeline

```mermaid
flowchart TD
  A["File picked<br/>(one or many)"] --> B{"Sniff the bytes"}
  B -- "%PDF" --> C["pdf.js in a worker<br/>text → lines"]
  B -- "zip" --> D["Own .xlsx reader<br/>DecompressionStream"]
  B -- "HTML table" --> E["HTML table reader<br/>(banks' fake .xls)"]
  B -- "text" --> F["CSV / TSV reader"]
  C --> G["fromLines()<br/>rows that start with a date"]
  D --> H["fromTable()<br/>find the header row"]
  E --> H
  F --> H
  G --> I["Transactions<br/>date · time · amount · debit/credit · narration"]
  H --> I
  I --> J["Remove duplicates<br/>(overlapping statements)"]
  J --> K["merchantOf()<br/>name · category · shop? · shareable?"]
  K --> L["computeStats()<br/>clock, streaks, top places, race,<br/>subscriptions, who owes whom,<br/>badges, personality"]
  L --> M["buildCards()<br/>copy (roast or nice), games, charts"]
  M --> N["playStory()<br/>shared story player"]
  N --> O["Canvas share images<br/>per card + final card"]
```

## Code map

```
src/
  main.js              entry: mounts a Wrapped, registers the offline worker
  core/                shared by every Wrapped
    story.js           story player: cards, taps, swipes, keys, progress, share/save
    fx.js  fx.css      motion, sound and vibration
    ui.js              text reveals, loading, toasts
    canvas.js          drawing helpers for share images
    format.js          numbers, rupees, dates, HTML escaping
    style.css fonts.css  the Bazaar pop look, bundled fonts
  wraps/upi/           UPI Wrapped
    parse/             file sniffing and the four readers
    merchant.js        cleaning and classifying payees
    stats.js           every number the cards use, badges, personalities
    cards.js           the cards: copy in two voices, which game each card uses
    games.js           the mini games
    share.js           share images, messages and the challenge link
    sample.js          a believable sample year, for "Try with sample data"
```

`core/` knows nothing about UPI. A new Wrapped (chat personas is next) builds its own cards and hands them to `playStory()`.

## Parsing any statement

There are two engines, because statements come in two shapes.

**Tables** (CSV, Excel, the HTML tables many banks save as `.xls`): `fromTable()` scans for the row that names the columns (date, narration, debit, credit, amount, balance, in many spellings), then reads every row below it. Amount cells handle `₹`, commas, `Dr`/`Cr` suffixes and brackets.

**Free text** (PDFs): pdf.js extracts text with positions; we rebuild it into lines, top to bottom and left to right. `fromLines()` groups lines into transactions that start with a date, joins wrapped narrations, and skips headers, footers and balance lines. Debit or credit is settled by the change in the running balance when the statement has one, and by the words ("Paid to", "Received from", "Dr") when it doesn't.

Other details:

- **The file type comes from its bytes, not its name.** A `.xls` that is really HTML still works; a real binary `.xls` gets a clear message.
- **Password-protected PDFs** prompt for the password; a wrong one re-prompts.
- **Several files at once** (12 monthly statements, say) are merged, and exact duplicates from overlapping periods are removed.
- **Files over 25 MB are refused** before they are read.

## From narrations to meaning

`merchantOf()` turns `UPI/DR/412345/SWIGGY/YESB/swiggy@ybl/Payment` into `Swiggy, food`. It checks about 75 known brands first (Swiggy, Zepto, IRCTC, Rapido…), then words that mark a business ("Store", "Traders", "Cafe", "Medicals"…), then falls back to a cleaned, title-cased name.

Each payee also gets two flags that the privacy rules depend on:

- **`shop`:** a business, not a person. Anything not clearly a business is treated as a person.
- **`shareable`:** may be named on a share image. False for people, and for health and loan payees even when they are businesses.

## Personalities

Each of the 20 personalities has a `score(stats)`: how far past its bar a statement goes, where 1 means exactly at the bar. Bars that count things (trips, subscriptions) shrink for statements shorter than a year. The highest score at or above 1 wins; the runner-up at 60% or more of its bar becomes the second trait. If nothing reaches its bar, the result is _The Steady Scanner_.

A test runs typical spending profiles through the scoring, so a change that makes one personality swallow the others fails the build.

## The story player

`playStory()` in `core/story.js` takes an array of cards (colours, HTML, an optional share spec and a `mount` function for the card's game) and handles everything else:

- tap left or right, swipe, keyboard arrows and Space, and progress bars;
- choreographed reveals and count-ups, skipped under reduced motion;
- per-card Share and WhatsApp buttons, Save, and the Web Share API with a download fallback;
- focus management, so Tab never lands on a hidden card and a game's buttons don't skip the card.

## Share images

Share images are drawn on a `<canvas>` at full resolution (1080×1920 for Story, 1080×1350 for Post), then shared as PNG files. The layout is computed, not fixed: names and roasts wrap to fit, and the stat tiles stay clear of the footer at every size. The tiles only ever show counts, places and labels; there is no code path that puts a rupee amount or a person's name on an image, and tests check both.

## Privacy, enforced in layers

| Layer                                     | How                                                                                                                                                           |
| ----------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Browser policy                            | CSP with `default-src 'none'`, scripts only from the site itself, no `form-action`, and `connect-src` limited to one fixed address: the public visitor count. |
| No dependencies at runtime from elsewhere | pdf.js, its worker and the fonts are bundled. The `.xlsx` reader is ours.                                                                                     |
| No storage                                | No cookies, localStorage or IndexedDB. Data lives in memory for the tab's lifetime.                                                                           |
| Offline-first                             | A service worker caches every file, so the app works in airplane mode.                                                                                        |
| Escaping                                  | Every string from a file goes through `escapeHtml` before reaching the page.                                                                                  |
| Share rules                               | `shareable` flag, no amounts on images, challenge link carries only a personality id after `#`.                                                               |
| Tests                                     | Browser tests try to leak by `fetch`, beacon and image and expect each to be blocked; a full run must make no request off the site.                           |

## What is counted

The site sends anonymous counts to a public [GoatCounter dashboard](https://kunalranjan.goatcounter.com), so anyone can see how it's used. Each count is an image request carrying a fixed name from the code (`src/core/track.js`); names are checked against a pattern, so nothing read from a statement can ever be sent. Counts are sent only from the live site, never from previews, local runs or tests.

| Count                                          | When                                                                                        |
| ---------------------------------------------- | ------------------------------------------------------------------------------------------- |
| a visit to `/insights-wrapped`                 | the home page opens, with the referring site (origin only) and the `?ref=` of a shared link |
| `upi/start/sample`, `upi/start/statement`      | a story starts                                                                              |
| `upi/error/no-payments`                        | a file had no payments the app could read                                                   |
| `upi/finished`                                 | the personality card is reached                                                             |
| `upi/persona/<id>`, `upi/mode/<roast or nice>` | which of the 20 personalities, and which voice                                              |
| `upi/share/<action>`                           | Share, Save, Post on X, Challenge or WhatsApp, and from which card                          |
| `upi/challenge-opened`                         | someone opened a friend's challenge link                                                    |

Shared links are tagged with where they were shared (`?ref=wa`, `x`, `share`, `challenge`), so the dashboard shows which kind of share brings people in. The home page shows the public visit count, read from GoatCounter: the one address the page is allowed to read.

## Performance

| Asset               | Size (gzipped)       | When                             |
| ------------------- | -------------------- | -------------------------------- |
| App code            | about 47 KB          | first load                       |
| Styles              | about 9 KB           | first load                       |
| Fonts (5 files)     | about 135 KB (woff2) | first load, `font-display: swap` |
| PDF reader (pdf.js) | about 505 KB         | in the background, only for PDFs |

After the first visit everything is served from the service worker cache.

## Testing

- **Unit tests** (`npm test`, 53 tests, Node's built-in runner): parsing of each layout, dates and amounts in many formats, merchant classification, stats, personality scoring across profiles, badges, share-image privacy rules and message text.
- **Browser tests** (`test/e2e.py`, 223 checks, Playwright): totals for four statement layouts (CSV, Excel, PDF, password PDF), the wrong-password flow, every card and game, keyboard use, sharing and the challenge link, the iPhone SE and landscape, reduced motion, the leak attempts, and no page errors. Screenshots of every card are attached to each CI run.
- **Offline test** (`test/offline.py`): loads the site, goes offline, reads a PDF, reloads offline and reads it again.
- **Sound levels** (`test/sound-levels.py`): measures every sound's loudness, so nothing is jarringly loud.
- **Fixtures are fake.** `test/make_fixtures.py` generates statements in four layouts; no real data is ever committed.

## Build and deploy

- **Vite** builds two outputs: the site (`dist/`, strict CSP, service worker) and a single self-contained HTML file (`dist-single/`) for previews.
- **CI** (`.github/workflows/ci.yml`) runs formatting, unit tests, both builds, then the browser and offline tests on every pull request and branch push.
- **Deploy** (`.github/workflows/deploy.yml`) runs the checks and publishes `dist/` to GitHub Pages on every push to `main`.
- **SHA-256 repository:** this repository uses SHA-256 commit IDs, which `actions/checkout` cannot fetch, so both workflows check out the commit with plain `git` instead.
