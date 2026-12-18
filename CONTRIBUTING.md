# Working on Insights Wrapped together

New here? Read the [case study](docs/CASE-STUDY.md), [architecture](docs/ARCHITECTURE.md) and [design language](docs/DESIGN.md) first.

## The one rule

Everything runs on the user's phone. The page's security policy blocks all network requests (`connect-src`) except reading the public visitor count, and it must stay that way. No `fetch` of anything else, no analytics scripts, no CDNs, no APIs. Anonymous counts go through `src/core/track.js` only, as fixed event names, never anything from a statement. If a change needs the network, discuss it in an issue first.

Never put real statements, chats, names or account numbers in code, tests, issues or screenshots. Use the fake fixtures (`test/make_fixtures.py`) or the sample data.

## Setup (once)

```bash
git clone https://github.com/kunalranjan2k14/insights-wrapped.git
cd insights-wrapped
npm install                          # Node 22 (see .nvmrc)
pip install -r test/requirements.txt # Python, for end-to-end tests
python -m playwright install chromium
```

## Day to day

1. Start from an up-to-date `main`:
   ```bash
   git switch main && git pull
   git switch -c feat/chat-personas      # or fix/sbi-pdf-dates, ui/share-card ...
   ```
2. Run it: `npm run dev`, then open the address it prints. On your phone, use `npm run dev -- --host` and open the network address on the same Wi-Fi.
3. Before you push: `npm run check` (formatting, unit tests, build). `npm run format` fixes formatting.
4. Push and open a pull request into `main`. Fill in the checklist.
5. CI runs the checks and the end-to-end tests, and uploads a screenshot of every card under **Checks → card-screenshots**.
6. The other person reviews. Merge with **Squash and merge** once checks are green. Merging to `main` deploys the site.

Keep pull requests small: one card, one parser fix, one feature. Two people can then work in parallel without conflicts.

## Who works where

```
src/
  main.js            entry point: mounts a Wrapped, registers the offline worker
  core/              shared by every Wrapped: change with care, both of you use it
    story.js         the story player (cards, taps, swipes, progress bars, share)
    ui.js            text reveals, loading orb, toasts, icons
    fx.js fx.css     motion, sound and vibration
    canvas.js        drawing helpers for share images
    format.js        numbers, rupees, dates, HTML escaping
    style.css        the Bazaar pop look (fonts.css: bundled fonts)
    site.js          site and repo URLs
  wraps/
    upi/             UPI Wrapped: statement parsers, stats, cards, share image
    <next>/          the next Wrapped (e.g. chat personas) goes in its own folder
```

A new Wrapped exports `mount()` (draws its home screen) and builds cards for `playStory()` from `core/story.js`. If you need something in `core/`, change it in its own small pull request, so the other person sees it.

## Writing card text

Short, specific and funny beats clever. Numbers on every card. Indian context is the point (chai, autos, Swiggy at 2 am), but no jokes about religion, caste, region or anyone's money troubles.

All text from a user's file goes through `escapeHtml` before it reaches the page.

## Releasing

`main` is always live. To undo a bad release, revert the merge commit in GitHub (**Revert** on the pull request) and the site redeploys.
