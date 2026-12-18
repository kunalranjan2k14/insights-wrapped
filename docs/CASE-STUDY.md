# Case study: the thinking behind UPI Wrapped

This is the story of the decisions behind UPI Wrapped: what we noticed, what we chose, what we refused, and why. For how it is built, see [architecture](ARCHITECTURE.md); for how it looks, [design](DESIGN.md).

## The insight

**Indians already keep a diary. It's their UPI history.** India processes [more than 20 billion UPI payments a month](https://yourstory.com/2025/09/upi-crosses-20-billion-monthly-payments-for-the-first-time), and [nearly all of them are under ₹2,000](https://newsonair.gov.in/96-of-upi-transactions-below-%e2%82%b92000-and-outside-new-mdr-regime-says-npci-ceo-dilip-asbe/). That's not a finance record. It's a record of life: the 8 am chai, the 2 am Swiggy order, the auto home, the friend who still owes you for Goa.

**People love seeing themselves in data, and love sharing it more.** Spotify Wrapped reaches hundreds of millions of people a year, and most of its reach comes from shares, not from Spotify. The format works because it's about identity ("this is who I am"), not about the data.

**Nobody had done it for UPI, for a good reason.** The data is a bank statement. Nobody sensible uploads that to a website they found on Twitter.

So the question became: _can we make the most shareable story in India out of the most private file people own?_

## The promise that shaped everything

> Your statement never leaves your phone.

We treated this as a design constraint, not a marketing line. It ruled out a server, analytics SDKs, a CDN, and any "we'll process it in the cloud and delete it" shortcut. It forced every feature (PDF parsing, Excel reading, image generation, sharing) to run in the browser.

It also became the product's strongest selling point, so we made it **checkable by anyone**:

- The home page says _"Don't trust us? Turn on airplane mode now. It still works."_ and the badge flips when the phone goes offline.
- The browser itself refuses every network request except reading the public visitor count, so even a bug can't leak data.
- The tests try to leak data on every change and fail the build if anything gets out.

A promise that users can test for themselves in five seconds is worth more than a privacy policy.

## Who it's for

- **18–35, urban and small-town India, UPI-first.** They pay for chai by QR and think of cash as a backup.
- **They live on WhatsApp and Instagram Stories.** The share image matters more than the site; most people will meet UPI Wrapped through a friend's story.
- **Not finance nerds.** Nobody wants a budget report. They want to laugh at themselves and tag a friend.

## Product decisions

### A story, not a dashboard

Dashboards answer questions people didn't ask. A story makes one point per screen, in an order that builds: how much, when, where, who, and finally _who you are_. Each card has one big number, one line of copy and, at most, one interaction.

### A game on every card

Passive stories get skipped. So almost every card asks something before it answers: _guess how many payments you made_, _which owns you more, autos or delivery?_, _scratch to see your biggest month_. Guessing creates a stake, and the reveal pays it off. The guess also powers a "self-awareness score", which is its own small joke.

### Personalities, scored, not matched

The first version picked a personality with if-statements, in order: the first rule that matched won. That made the early rules too common and the late ones almost unreachable. Now each of 20 personalities scores how far past its bar a statement goes, bars shrink for shorter statements, and the strongest wins. The runner-up becomes a second trait ("…with delivery-app loyalty"), which makes two friends far less likely to get the same card.

A few of them:

| Personality          | Line on the card                                             |
| -------------------- | ------------------------------------------------------------ |
| The Tapri Loyalist   | Small payments, big loyalty. The chai wala knows your order. |
| The Midnight Spender | Your UPI PIN knows what 1 am looks like.                     |
| The Gully Regular    | Every bhaiya in your lane has your UPI ID.                   |
| The Group Treasurer  | You pay first and trust people to pay you back.              |
| The Kirana Kingpin   | The corner store keeps your favourite biscuits aside.        |
| The Quiet Investor   | Spends a little, saves a little. Annoyingly sensible.        |

### Roast me, or be nice

Some people want to be roasted; some don't. A single toggle on the home page switches the voice of every card. The roasts follow one rule: **tease the habit, never the person.** No jokes about money troubles, debt, religion, caste or region, and loans never appear as a joke, a subscription or a share.

### Sharing is the growth engine, so it gets the most care

- Every card has its own share image, in that card's colours, and its own WhatsApp message that asks the friend back ("What's yours?").
- The final card comes in Story (9:16) and Post (4:5) sizes, and people choose which four boxes to show.
- _Challenge a friend_ sends a link that carries only a personality id, after the `#`, so it never reaches any server. The friend's card then says "Your friend got The Auto-Hailer. You got this."
- **No rupee amounts and no names on any share.** A friend's name, a clinic, a pharmacy or a loan never appears on a share image, even if it was your #1. Counts and places are fun to share; amounts and people are not ours to share.

### Respecting the person on the other side

Statements are messy and personal, so the app is careful:

- It recognises loan instalments and keeps them out of jokes and subscriptions.
- A payee is treated as a person unless the name says it's a business ("Store", "Traders", "Cafe"…), so a friend is never named by mistake.
- Medical payees are recognised so they never show on a share.

### Small enough for a cheap phone on a bad network

The app code is 47 KB gzipped. The PDF reader (500 KB) loads in the background only when it's needed, and the whole app is cached for offline use. India's median phone is not a flagship, and a share link is often opened on mobile data.

## What we learnt from a real statement

We checked the app against nine months of a real PhonePe statement, compared with a separately written reader. Payments, total spent, months, streak, busiest day, late-night share, peak hour, biggest payment and top payees all matched. The exercise also found real-world problems a synthetic test never would: amounts with one decimal of paise, payee names that run into the next column, loan instalments that looked like subscriptions, and two plans from the same company. Each became a fix and a test. No real data is in this repository.

## What's next

- **Chat personas:** the same idea for WhatsApp group chats, read from an exported chat on the phone. Who replies fastest, who goes quiet, who is the group's night owl.
- **Opt-in persona leaderboards:** see how your personality ranks across India. The statement page stays sealed; only a personality and rounded scores would ever be sent, and only if you ask.
- **More voices:** regional words for the same habits (a tapri in Mumbai is a filter kaapi stall in Chennai).

## Credits

Idea and first version by [Kunal Ranjan](https://kunalranjan2k14.github.io/). Redesign, games, sharing and the real-statement checks by [Archisman Dinda](https://archismandinda.github.io/). Built with the help of Claude Code.
