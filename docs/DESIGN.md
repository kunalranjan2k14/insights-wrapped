# Design language: Bazaar pop

UPI Wrapped looks like an Indian street poster: hand-painted shop signs, wedding-season bunting, festival stickers. The data is about everyday Indian life, so the look borrows from it instead of from fintech blue.

It is loud on purpose. Most people meet UPI Wrapped as a friend's Instagram story or a WhatsApp forward, and a share has about a second to stop a thumb. Quiet, pastel "finance" design disappears in that feed.

![Five screens in the Bazaar pop style](images/screens.png)

## Colour

| Name   | Hex       | Used for                             |
| ------ | --------- | ------------------------------------ |
| Ink    | `#1a1033` | outlines, shadows, text, dark cards  |
| Paper  | `#fff6e0` | panels and light cards               |
| Haldi  | `#ffd23f` | the brand colour: home, share card   |
| Rani   | `#ff3d7f` | the accent: main buttons, highlights |
| Auto   | `#00b386` | auto-rickshaw green: shapes, success |
| Sky    | `#4dc3ff` | charts, shapes                       |
| Tomato | `#ff5a36` | warm cards (food, streaks)           |
| Violet | `#7b5cff` | night cards                          |
| Chai   | `#7a3e1d` | the chai index card                  |

Each card owns a background, a text colour and an accent, so the story changes mood as you tap. Text is always plainly dark on light or light on dark.

## Type

- **Anton** for posters: big numbers, personalities, headlines. Tall and condensed, like painted signboards.
- **Baloo 2** for everything else: rounded and friendly, made for Indian scripts.
- **The ₹ sign** comes from Baloo 2's Devanagari file through its own font family, because the Latin files have no rupee sign.

All fonts are bundled with the site, so nothing loads from another server.

## Shapes and texture

- **3 px ink outlines and hard 5 px shadows**: everything looks like a cut-out sticker pressed onto the page.
- **Halftone dots** behind every screen, like cheap poster printing.
- **Bunting** across the top of the home page.
- **Big flat shapes** (circles, tilted squares) bleed off the edges and move between cards.
- **Our own icon set**, drawn in the same thick line, instead of emoji, so it looks the same on every phone.

## Motion

- Each card enters with a short, choreographed reveal: the kicker, then the number counting up, then the joke.
- Moments get celebrations: money rain on the "spent" card, and a slot-machine reel that ends in confetti for the personality.
- **Reduced motion is respected everywhere.** Animations are skipped and results are shown at once (the race jumps to the final standings, the chai cups are already full).

## Sound and touch

- Every interaction has a sound, all made in the browser with the Web Audio API (nothing is downloaded): marimba knocks, bell chimes, whooshes and a slot-machine clunk.
- Moving through the story climbs a pentatonic scale, card by card, so the year sounds like it's building up.
- **Three loudness tiers** (background, feedback, moments), each sound measured and corrected so nothing is jarringly loud. A test (`test/sound-levels.py`) keeps it that way.
- One tap mutes everything. Android phones also vibrate; iPhones don't allow websites to.

## Voice

- **Short, specific, funny.** One number and one line per card. _"Your kitchen is mostly decorative."_
- **Indian context is the point**: chai, autos, kirana, "5 mins away", the friend who will "send it tonight".
- **Two voices.** _Roast me_ teases; _Be nice_ cheers. People choose on the home page.
- **Tease the habit, never the person.** No jokes about money troubles, debt, religion, caste or region.

## Share images

- Drawn at full resolution in two sizes: Story (9:16) and Post (4:5).
- The personality is the headline; four boxes the person chooses sit below it, then a month-by-month chart and badges.
- Every image ends with "Make yours" and the address, so each share is an invitation.
- **No rupee amounts and no names.** Counts and places only.

<p align="center"><img src="images/share-card.png" alt="The final share card in Story size" width="300"></p>

## Accessibility

- Every control is a real button with a name; the story has an accessible label and focus never lands on a hidden card.
- Keyboard works throughout: arrows and Space move through the story, and Space presses a game's button instead of skipping the card.
- Tested on the smallest iPhone (SE) and in landscape: every game reachable, nothing covered.
- Reduced motion and mute are honoured, as above.
