# Insights Wrapped

Spotify Wrapped-style stories from your own data, made entirely on your phone:

- **Chat Personas** (`#chat`): export a WhatsApp chat, group or one-on-one, and everyone gets a quirky persona (the Good Morning Broadcaster, the Night Owl, the Silent Reader…). On Android, once the site is added to the home screen, people can share the export straight from WhatsApp's share menu. Zips "with media" work too: only the chat text inside is read, without loading the photos.
- **UPI Wrapped** (`#upi`): a bank or UPI statement turned into story cards.

## UPI Wrapped

Your year of payments as a set of Spotify Wrapped-style story cards: your #1 place, the Chai Index, delivery orders, late-night payments, your biggest payment and a UPI personality, ending in a share card for X or Instagram Stories.

**Your statement never leaves your phone.** The app reads it in the browser and has no server.

## How the privacy promise is enforced

- **No server.** It's a static site. There is nowhere to upload to.
- **The browser blocks sending.** The page's Content-Security-Policy sets `connect-src 'none'`, so `fetch`, XHR, WebSocket and `sendBeacon` to any address are refused. Images can only load from this site, `blob:`/`data:` (the generated share card) and the GoatCounter page-view pixel, whose URL is fixed in the HTML and carries no statement data.
- **Works in airplane mode.** A service worker caches the app, and the PDF reader is loaded in the background on first visit. Load the page, switch on airplane mode, then pick the file.
- **No third-party scripts at runtime.** pdf.js and the fonts are bundled. The .xlsx reader is our own (about 150 lines, using the browser's `DecompressionStream`).
- **Nothing is stored.** No cookies, no localStorage. Closing the tab or tapping "Start over" drops the data.
- **The share card shows no money amounts.** Only counts, your #1 place and your personality.

## Supported files

| Format                     | Notes                                                                                                        |
| -------------------------- | ------------------------------------------------------------------------------------------------------------ |
| PDF                        | Text PDFs from banks and UPI apps, including password-protected ones. Scanned (image) PDFs aren't supported. |
| Excel (.xlsx)              | First sheet. Dates stored as Excel dates or text.                                                            |
| CSV / TSV                  | Any header naming a date column and debit/credit or amount columns.                                          |
| ".xls" that is really HTML | Many banks' Excel downloads are HTML tables; these work. Real old binary .xls doesn't.                       |

Several files can be picked at once (for example 12 monthly statements). Exact duplicates are removed.

The parser is generic rather than tuned per bank: it finds the header row for tables, and for PDFs it groups text into rows that start with a date, then uses the running balance (when present) to tell debits from credits.

## Develop

```bash
npm install
npm run dev            # local dev server
npm run check          # formatting + unit tests + build: run before every push
npm run format         # fix formatting
npm run build          # GitHub Pages build -> dist/
npm run build:single   # one self-contained HTML file -> dist-single/ (for previews)
```

Working on it with someone? See [CONTRIBUTING.md](CONTRIBUTING.md) for the branch and pull-request flow and where each part of the code lives.

End-to-end checks (Python; `pip install -r test/requirements.txt` and `python -m playwright install chromium` once):

```bash
python3 test/make_fixtures.py test/fixtures   # fake statements in 4 layouts
npx vite preview --port 4173 &
python3 test/e2e.py http://localhost:4173/ test/fixtures shots/
python3 test/offline.py http://localhost:4173/ test/fixtures/bank-c.pdf
```

The e2e test checks the totals for every layout, the wrong-password flow, that fetch/beacon/image leaks are blocked, that no request leaves the site during use, and screenshots every card. The offline test reads a PDF in airplane mode, before and after a reload.

## Deploy

- `.github/workflows/ci.yml` runs on every pull request: formatting, unit tests, both builds, then the end-to-end, privacy and offline tests in Chromium, with card screenshots attached.
- `.github/workflows/deploy.yml` publishes to GitHub Pages on every push to `main`. In the repo settings, set **Pages → Source** to **GitHub Actions**. The site is then at `https://kunalranjan2k14.github.io/insights-wrapped/`.

## Known limits

- Bank layouts vary. Test with your own statement (it's safe: nothing is uploaded) and open an issue with the layout (not the data) if it fails.
- A narration that a PDF wraps mid-word can split a merchant name.
- Bank statements without times skip the late-night card.

Not affiliated with NPCI, any bank or any payments app.
