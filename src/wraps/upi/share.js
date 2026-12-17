import { num } from '../../core/format.js';
import { SITE_URL } from '../../core/site.js';
import { roundRect, wrap, fitText } from '../../core/canvas.js';

const W = 1080;
const H = 1920;
const INK = '#1a1033';
const PAPER = '#fff6e0';
const DISPLAY = '"Rupee", "Anton", Impact, sans-serif';
const BODY = '"Rupee", "Baloo 2", sans-serif';

function loadFonts() {
  return Promise.all([
    document.fonts.load('400 120px "Anton"'),
    document.fonts.load('800 40px "Baloo 2"'),
    document.fonts.load('600 40px "Baloo 2"'),
  ]).catch(() => {});
}

function paintPoster(g, W, H) {
  // Haldi-yellow poster with halftone dots
  g.fillStyle = '#ffd23f';
  g.fillRect(0, 0, W, H);
  g.fillStyle = 'rgba(255,90,54,0.28)';
  for (let y = 18; y < H; y += 36) for (let x = 18; x < W; x += 36) g.fillRect(x - 2, y - 2, 4, 4);

  // Poster shapes with ink outlines
  g.lineWidth = 8;
  g.strokeStyle = INK;
  const disc = (x, y, r, fill) => {
    g.beginPath();
    g.arc(x, y, r, 0, Math.PI * 2);
    g.fillStyle = fill;
    g.fill();
    g.stroke();
  };
  disc(1010, 150, 200, '#ff3d7f');
  disc(1020, 1900, 120, '#4dc3ff');
  g.save();
  g.translate(1100, 820);
  g.rotate(0.38);
  g.fillStyle = '#00b386';
  g.fillRect(-120, -120, 240, 240);
  g.strokeRect(-120, -120, 240, 240);
  g.restore();
}

function drawSticker(g, text, x, y, fill, color, angle) {
  g.save();
  g.translate(x, y);
  g.rotate(angle);
  g.font = `800 40px ${BODY}`;
  const w = g.measureText(text).width + 56;
  roundRect(g, 6, 6, w, 76, 38, INK);
  roundRect(g, 0, 0, w, 76, 38, fill);
  g.lineWidth = 6;
  g.strokeStyle = INK;
  g.stroke();
  g.fillStyle = color;
  g.fillText(text, 28, 52);
  g.restore();
}

// Where the stat tiles go: below the text, above "Make yours". A long roast
// leaves room for one row of tiles instead of two, never an overlap.
export const FOOTER_TOP = 300; // "Make yours" starts this far above the bottom
export function tileLayout(textBottom, H, th = 250, gap = 34) {
  const room = H - FOOTER_TOP - 10; // 10: the tiles' hard shadow
  const rows = Math.max(textBottom + 90, 1000) + 2 * th + gap <= room ? 2 : 1;
  const top = Math.min(Math.max(textBottom + 90, 1000), room - rows * th - (rows - 1) * gap);
  return { top, count: rows * 2 };
}

function paintFooter(g, H, pad) {
  g.fillStyle = INK;
  g.font = `400 64px ${DISPLAY}`;
  g.fillText('MAKE YOURS →', pad, H - 220);
  g.font = `800 40px ${BODY}`;
  g.fillText(SITE_URL, pad, H - 156);
  g.font = `600 32px ${BODY}`;
  g.fillText('Runs on your phone. Your statement is never uploaded.', pad, H - 100);
}

// One story card as its own share image: { kicker, big, line }. Callers only
// pass cards without money amounts or people's names (see cards.js).
export async function drawStatCard(spec, year) {
  await loadFonts();
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  paintPoster(g, W, H);
  const pad = 88;
  g.textBaseline = 'alphabetic';
  drawSticker(g, `UPI WRAPPED ${year}`, pad, 110, PAPER, INK, -0.03);
  drawSticker(g, spec.kicker.toUpperCase(), pad, 420, INK, '#ffd23f', 0.02);
  g.fillStyle = '#ff3d7f';
  fitText(g, spec.big.toUpperCase(), pad + 14, 864, W - pad * 2, 360, '400', DISPLAY);
  g.fillStyle = INK;
  fitText(g, spec.big.toUpperCase(), pad, 850, W - pad * 2, 360, '400', DISPLAY);
  g.font = `800 64px ${BODY}`;
  wrap(g, spec.line, pad, 1000, W - pad * 2, 80);
  paintFooter(g, H, pad);
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}

// The share card deliberately shows no rupee amounts: people share habits happily,
// but not how much they spent.
// The top place that is a shop or brand, never a person: payees we can't
// categorise (often friends, flatmates, family) stay off the share image.
export function shareablePlace(s) {
  return s.topByCount.find((m) => m.shop) || null;
}

export async function drawShareCard(s, mode = 'roast') {
  await loadFonts();

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  paintPoster(g, W, H);

  const pad = 88;
  const year = s.to.getFullYear();
  g.textBaseline = 'alphabetic';

  const sticker = (text, x, y, fill, color, angle) => drawSticker(g, text, x, y, fill, color, angle);
  sticker(`UPI WRAPPED ${year}`, pad, 110, PAPER, INK, -0.03);
  sticker('MY UPI PERSONALITY', pad, 300, INK, '#ffd23f', 0.02);

  // Persona: big poster letters with a hard pink-and-ink shadow
  g.font = `400 150px ${DISPLAY}`;
  const name = s.persona.name.toUpperCase();
  const lines = [];
  let line = '';
  for (const w of name.split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > W - pad * 2 && line) {
      lines.push(line);
      line = w;
    } else line = t;
  }
  lines.push(line);
  let y = 560;
  for (const l of lines) {
    g.fillStyle = '#ff3d7f';
    g.fillText(l, pad + 12, y + 12);
    g.fillStyle = INK;
    g.fillText(l, pad, y);
    y += 150;
  }
  g.fillStyle = INK;
  g.font = `600 46px ${BODY}`;
  y = wrap(g, mode === 'roast' ? s.persona.roast : s.persona.line, pad, y + 10, W - pad * 2, 60);

  // Stat tiles: paper stickers with ink outlines and hard shadows
  const tiles = [];
  tiles.push(['Payments', num(s.payments)]);
  const place = shareablePlace(s);
  if (place) tiles.push(['My #1', place.name]);
  if (s.chai.count >= 5) tiles.push(['Chai Index', num(s.chai.count)]);
  if (s.food.count >= 3) tiles.push(['Food orders', num(s.food.count)]);
  else if (s.hasTimes && s.late.count >= 3) tiles.push(['After 11 pm', num(s.late.count)]);
  else tiles.push(['Places paid', num(s.uniqueMerchants)]);
  if (tiles.length < 4 && !tiles.some(([label]) => label === 'Places paid')) {
    tiles.push(['Places paid', num(s.uniqueMerchants)]);
  }

  const gap = 34;
  const tw = (W - pad * 2 - gap) / 2;
  const th = 250;
  const { top, count } = tileLayout(y, H, th, gap);
  tiles.slice(0, count).forEach(([label, value], i) => {
    const x = pad + (i % 2) * (tw + gap);
    const ty = top + Math.floor(i / 2) * (th + gap);
    roundRect(g, x + 10, ty + 10, tw, th, 34, INK);
    roundRect(g, x, ty, tw, th, 34, PAPER);
    g.lineWidth = 7;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = '#ff3d7f';
    g.font = `800 34px ${BODY}`;
    g.fillText(label.toUpperCase(), x + 34, ty + 70);
    g.fillStyle = INK;
    fitText(g, value.toUpperCase(), x + 34, ty + 200, tw - 68, 112, '400', DISPLAY);
  });

  paintFooter(g, H, 88);

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
