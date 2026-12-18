import { num } from '../../core/format.js';
import { SITE_URL } from '../../core/site.js';
import { roundRect, wrap, fitText } from '../../core/canvas.js';
import { iconImage } from './icons.js';
import { PERSONAS, DEFAULT_PERSONA } from './stats.js';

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

// A poster in `bg` with halftone dots in `dots` (haldi yellow and orange by default).
function paintPoster(g, W, H, bg = '#ffd23f', dots = '#ff5a36') {
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
  g.globalAlpha = 0.28;
  g.fillStyle = dots;
  for (let y = 18; y < H; y += 36) for (let x = 18; x < W; x += 36) g.fillRect(x - 2, y - 2, 4, 4);
  g.globalAlpha = 1;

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

// The persona card, top to bottom. Name and roast vary in length; tiles,
// chart, badges and footer have fixed slots above the bottom, so nothing
// ever overlaps however long the text runs.
export const FOOTER = H - 150; // "Make yours" block starts here (story size)
export const TILE_H = 190;
export const TILE_GAP = 26;
const CHART_H = 250; // label, bars, month letters
const BADGES_H = 160; // label, then icons

// The two sizes: Story (9:16, for Stories and Status) and Post (4:5, for
// X and Instagram feeds, which crop tall images). Post drops the month chart
// and uses slightly smaller type so everything still fits.
export const FORMATS = {
  story: { h: 1920, chart: true, nameTop: 300, nameSize: 132, nameLH: 124, roastSize: 40, roastLH: 48 },
  post: { h: 1350, chart: false, nameTop: 150, nameSize: 100, nameLH: 96, roastSize: 33, roastLH: 40 },
};

export function shareLayout(nameLines, roastLines, format = 'story') {
  const F = FORMATS[format];
  const footer = F.h - 150;
  const nameTop = F.nameTop;
  const nameEnd = nameTop + nameLines * F.nameLH;
  const trait = nameEnd + 50;
  const bubbleTop = trait + 32;
  const bubbleEnd = bubbleTop + 50 + roastLines * F.roastLH;
  const tilesTop = bubbleEnd + 40;
  // Tiles are TILE_H tall, a little shorter when a long name and roast need
  // the room, so the gaps below never get tight.
  const blocks = (F.chart ? CHART_H : 0) + BADGES_H;
  const gaps = F.chart ? 3 : 2;
  const spare = footer - tilesTop - TILE_GAP - blocks - gaps * 32;
  const th = Math.min(TILE_H, Math.floor(spare / 2));
  const tilesEnd = tilesTop + 2 * th + TILE_GAP;
  // The chart (Story only) and badges share out the room left, evenly spaced.
  const gap = (footer - tilesEnd - blocks) / gaps;
  const chart = F.chart ? tilesEnd + gap + 32 : null;
  const badges = (F.chart ? chart - 32 + CHART_H : tilesEnd) + gap + 32;
  return { h: F.h, footer, nameTop, trait, bubbleTop, bubbleEnd, tilesTop, tilesEnd, th, chart, badges, gap };
}

// Split text into lines that fit maxW in the current font.
function lines(g, text, maxW) {
  const out = [];
  let line = '';
  for (const w of String(text).split(' ')) {
    const t = line ? `${line} ${w}` : w;
    if (g.measureText(t).width > maxW && line) {
      out.push(line);
      line = w;
    } else line = t;
  }
  if (line) out.push(line);
  return out;
}

// "Make yours" and the link, small, along the bottom.
function paintFooterSmall(g, pad, color = INK, fy = FOOTER) {
  g.fillStyle = color;
  g.font = `400 46px ${DISPLAY}`;
  g.fillText('MAKE YOURS →', pad, fy + 44);
  g.font = `800 30px ${BODY}`;
  g.fillText(SITE_URL, pad, fy + 88);
  g.font = `600 24px ${BODY}`;
  g.fillText('Runs on your phone. Your statement is never uploaded.', pad, fy + 124);
}

// One story card as its own share image, in that card's own colours: its icon,
// the number, the roast (or kind) verdict in a speech bubble, and the
// sharer's personality as the hook. spec: { kicker, big, line, bg, fg, accent,
// icon, zing, persona }. Callers only pass cards without money amounts or
// people's names (see cards.js).
export async function drawStatCard(spec, year) {
  await loadFonts();
  const img = spec.icon ? await iconImage(spec.icon) : null;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  const bg = spec.bg || '#ffd23f';
  const fg = spec.fg || INK;
  const pop = spec.accent && spec.accent !== bg ? spec.accent : '#ff3d7f';
  paintPoster(g, W, H, bg, pop);
  const pad = 80;
  g.textBaseline = 'alphabetic';
  drawSticker(g, `UPI WRAPPED ${year}`, pad, 96, PAPER, INK, -0.03);

  // The card's icon on a big paper disc
  if (img) {
    const cx = W - 230;
    const cy = 400;
    g.beginPath();
    g.arc(cx + 10, cy + 10, 150, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
    g.beginPath();
    g.arc(cx, cy, 150, 0, Math.PI * 2);
    g.fillStyle = PAPER;
    g.fill();
    g.lineWidth = 8;
    g.strokeStyle = INK;
    g.stroke();
    g.drawImage(img, cx - 100, cy - 100, 200, 200);
  }

  drawSticker(g, spec.kicker.toUpperCase(), pad, 640, INK, pop === INK ? '#ffd23f' : pop, 0.02);
  g.fillStyle = pop === fg ? INK : pop;
  fitText(g, spec.big.toUpperCase(), pad + 12, 1032, W - pad * 2, 320, '400', DISPLAY);
  g.fillStyle = fg;
  fitText(g, spec.big.toUpperCase(), pad, 1020, W - pad * 2, 320, '400', DISPLAY);
  g.font = `800 56px ${BODY}`;
  const lineEnd = wrap(g, spec.line, pad, 1120, W - pad * 2, 68);

  // The verdict, in a speech bubble
  if (spec.zing) {
    g.font = `600 46px ${BODY}`;
    const words = lines(g, `“${spec.zing}”`, W - pad * 2 - 80).slice(0, 3);
    const top = lineEnd + 70;
    const h = 96 + words.length * 56;
    roundRect(g, pad + 8, top + 8, W - pad * 2, h, 30, INK);
    roundRect(g, pad, top, W - pad * 2, h, 30, PAPER);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = '#ff3d7f';
    g.font = `800 30px ${BODY}`;
    g.fillText('UPI WRAPPED SAYS:', pad + 40, top + 56);
    g.fillStyle = INK;
    g.font = `600 46px ${BODY}`;
    words.forEach((l, k) => g.fillText(l, pad + 40, top + 116 + k * 56));
  }

  // The hook: who the sharer is
  if (spec.persona) {
    g.fillStyle = fg;
    g.font = `800 30px ${BODY}`;
    g.fillText('MY UPI PERSONALITY', pad, H - 330);
    drawSticker(g, spec.persona.toUpperCase(), pad, H - 306, PAPER, INK, -0.02);
  }
  paintFooterSmall(g, pad, fg);
  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}

// The share card deliberately shows no rupee amounts: people share habits happily,
// but not how much they spent.
// The top place that is a shop or brand, never a person: payees we can't
// categorise (often friends, flatmates, family) stay off the share image.
export function shareablePlace(s) {
  return s.topByCount.find((m) => m.shareable) || null;
}

// Payments per month across the statement (counts only, never money).
export function monthlyCounts(s) {
  const out = [];
  const d = new Date(s.from.getFullYear(), s.from.getMonth(), 1);
  while (d <= s.to && out.length < 12) {
    out.push({ m: d.getMonth(), y: d.getFullYear(), count: 0 });
    d.setMonth(d.getMonth() + 1);
  }
  for (const x of s.daily) {
    const o = out.find((k) => k.m === x.date.getMonth() && k.y === x.date.getFullYear());
    if (o) o.count += x.count;
  }
  return out;
}

// The four stat tiles: always four, no money, no people's names.
// Every box that can go on the card (only ones this statement has). Counts
// and places only: never money, never people's names.
const hour = (h) => `${h % 12 || 12} ${h < 12 ? 'am' : 'pm'}`;
export function shareTileOptions(s) {
  const place = shareablePlace(s);
  const all = [
    ['payments', 'Payments', num(s.payments), true],
    ['top', 'My #1', place?.name, !!place],
    ['places', 'Places paid', num(s.uniqueMerchants), true],
    ['streak', 'Longest streak', `${num(s.streak.longest)} days`, s.streak.longest > 1],
    ['food', 'Food orders', num(s.food.count), s.food.count > 0],
    ['chai', 'Chai index', num(s.chai.count), s.chai.count > 0],
    ['late', 'After 11 pm', num(s.late.count), s.hasTimes && s.late.count > 0],
    ['peak', 'Peak hour', s.peakHour == null ? '' : hour(s.peakHour), s.peakHour != null],
    ['busiest', 'Busiest day', `${num(s.busiestDay?.count || 0)} payments`, (s.busiestDay?.count || 0) > 1],
    ['subs', 'On repeat', num(s.subs.length), s.subs.length > 0],
    ['badges', 'Badges', `${s.badges.length}/${s.badgeList.length}`, true],
  ];
  return all.filter((t) => t[3]).map(([id, label, value]) => ({ id, label, value }));
}

// The four boxes on the card: the ones picked, or a good default.
export function defaultTileIds(s) {
  const has = new Set(shareTileOptions(s).map((t) => t.id));
  const want = ['payments', has.has('top') ? 'top' : 'places', 'streak'];
  const fourth = ['food', 'chai', 'late', 'places', 'badges'].find((id) => has.has(id) && !want.includes(id));
  return [...want.filter((id) => has.has(id)), fourth, 'badges', 'busiest', 'peak']
    .filter((id, k, a) => id && has.has(id) && a.indexOf(id) === k)
    .slice(0, 4);
}

export function shareTiles(s, ids = defaultTileIds(s)) {
  const opts = new Map(shareTileOptions(s).map((t) => [t.id, t]));
  const picked = ids.filter((id) => opts.has(id));
  for (const id of defaultTileIds(s)) if (picked.length < 4 && !picked.includes(id)) picked.push(id);
  return picked.slice(0, 4).map((id) => [opts.get(id).label, opts.get(id).value]);
}

const MONTHS = 'JFMAMJJASOND';

export async function drawShareCard(s, mode = 'roast', { format = 'story', tiles = null } = {}) {
  const F = FORMATS[format];
  const H = F.h;
  await loadFonts();
  const icons = await Promise.all(s.badges.slice(0, 7).map((b) => iconImage(b.id)));

  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');
  paintPoster(g, W, H);

  const pad = 72;
  const year = s.to.getFullYear();
  g.textBaseline = 'alphabetic';
  drawSticker(g, `UPI WRAPPED ${year}`, pad, 56, PAPER, INK, -0.03);
  // Story stacks the two stickers; Post puts them side by side to save room.
  if (format === 'post') drawSticker(g, 'MY UPI PERSONALITY', pad + 420, 56, INK, '#ffd23f', 0.02);
  else drawSticker(g, 'MY UPI PERSONALITY', pad, 172, INK, '#ffd23f', 0.02);

  // Measure first, then place.
  g.font = `400 ${F.nameSize}px ${DISPLAY}`;
  const name = lines(g, s.persona.name.toUpperCase(), W - pad * 2 - 20).slice(0, 2);
  g.font = `600 ${F.roastSize}px ${BODY}`;
  const roast = lines(g, mode === 'roast' ? s.persona.roast : s.persona.line, W - pad * 2 - 80).slice(0, 3);
  const L = shareLayout(name.length, roast.length, format);

  // Name: poster letters with a hard pink shadow
  name.forEach((l, k) => {
    const y = L.nameTop + F.nameLH * 0.9 + k * F.nameLH;
    g.fillStyle = '#ff3d7f';
    fitText(g, l, pad + 10, y + 10, W - pad * 2 - 20, F.nameSize, '400', DISPLAY);
    g.fillStyle = INK;
    fitText(g, l, pad, y, W - pad * 2 - 20, F.nameSize, '400', DISPLAY);
  });
  if (s.trait) {
    g.fillStyle = '#ff3d7f';
    g.font = `800 38px ${BODY}`;
    g.fillText(`…${s.trait}`.toUpperCase(), pad, L.trait);
  }

  // Roast in a speech bubble
  const bw = W - pad * 2;
  roundRect(g, pad + 8, L.bubbleTop + 8, bw, L.bubbleEnd - L.bubbleTop, 30, INK);
  roundRect(g, pad, L.bubbleTop, bw, L.bubbleEnd - L.bubbleTop, 30, PAPER);
  g.lineWidth = 6;
  g.strokeStyle = INK;
  g.stroke();
  g.beginPath();
  g.moveTo(pad + 70, L.bubbleTop + 3);
  g.lineTo(pad + 96, L.bubbleTop - 28);
  g.lineTo(pad + 120, L.bubbleTop + 3);
  g.fillStyle = PAPER;
  g.fill();
  g.stroke();
  g.fillStyle = PAPER;
  g.fillRect(pad + 74, L.bubbleTop - 1, 42, 8);
  g.fillStyle = INK;
  g.font = `600 ${F.roastSize}px ${BODY}`;
  roast.forEach((l, k) => g.fillText(l, pad + 40, L.bubbleTop + 64 + k * F.roastLH));

  // Four stat tiles
  const tw = (W - pad * 2 - TILE_GAP) / 2;
  shareTiles(s, tiles || undefined).forEach(([label, value], i) => {
    const x = pad + (i % 2) * (tw + TILE_GAP);
    const ty = L.tilesTop + Math.floor(i / 2) * (L.th + TILE_GAP);
    roundRect(g, x + 8, ty + 8, tw, L.th, 28, INK);
    roundRect(g, x, ty, tw, L.th, 28, PAPER);
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = '#ff3d7f';
    g.font = `800 30px ${BODY}`;
    g.fillText(label.toUpperCase(), x + 28, ty + 52);
    g.fillStyle = INK;
    fitText(g, value.toUpperCase(), x + 28, ty + L.th - 46, tw - 56, 88, '400', DISPLAY);
  });

  // My year: payments per month, the busiest month in pink (Story only)
  const months = L.chart ? monthlyCounts(s) : [];
  const top = L.chart;
  g.fillStyle = INK;
  g.font = `800 32px ${BODY}`;
  if (L.chart) g.fillText('MY YEAR, MONTH BY MONTH', pad, top);
  const max = Math.max(1, ...months.map((m) => m.count));
  const slot = (W - pad * 2) / Math.max(months.length, 6);
  const barW = Math.min(64, slot - 16);
  const base = top + 200;
  months.forEach((m, k) => {
    const h = Math.max(8, (m.count / max) * 160);
    const x = pad + k * slot + (slot - barW) / 2;
    roundRect(g, x, base - h, barW, h, 10, m.count === max ? '#ff3d7f' : '#4dc3ff');
    g.lineWidth = 5;
    g.strokeStyle = INK;
    g.stroke();
    g.fillStyle = INK;
    g.font = `800 28px ${BODY}`;
    g.textAlign = 'center';
    g.fillText(MONTHS[m.m], x + barW / 2, base + 36);
    g.textAlign = 'left';
  });

  // Badges: the ones they unlocked, as icons on paper discs
  const by = L.badges;
  g.fillStyle = INK;
  g.font = `800 32px ${BODY}`;
  g.fillText(
    s.badges.length
      ? `${s.badges.length} OF ${s.badgeList.length} BADGES UNLOCKED`
      : `0 OF ${s.badgeList.length} BADGES. NEXT YEAR.`,
    pad,
    by
  );
  icons.forEach((img, k) => {
    const cx = pad + 56 + k * 132;
    const cy = by + 86;
    g.beginPath();
    g.arc(cx + 5, cy + 5, 54, 0, Math.PI * 2);
    g.fillStyle = INK;
    g.fill();
    g.beginPath();
    g.arc(cx, cy, 54, 0, Math.PI * 2);
    g.fillStyle = PAPER;
    g.fill();
    g.lineWidth = 6;
    g.strokeStyle = INK;
    g.stroke();
    if (img) g.drawImage(img, cx - 36, cy - 36, 72, 72);
  });

  paintFooterSmall(g, pad, INK, L.footer);

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}

// What goes out with a shared card (and in its WhatsApp message): the fact,
// UPI Wrapped's verdict, and a question back to the friend. No money, no names.
export function cardMessage(spec, ref = 'share') {
  const verdict = spec.zing ? `\nUPI Wrapped's verdict: "${spec.zing}"` : '';
  return `${spec.text}${verdict}\n\nWhat's yours? → ${siteLink(ref)} #UPIWrapped`;
}

// The site's address, tagged with where the link was shared (?ref=wa, x,
// challenge…), so the public dashboard can show which shares bring people.
export function siteLink(ref) {
  return `https://${SITE_URL}/?ref=${ref}`;
}

// In quote marks, unless the line already starts with one ("5 mins away"...).
const quoted = (t) => (/^["“]/.test(t) ? t : `"${t}"`);

// What goes out with the final card: the personality and its roast.
export function finalMessage(stats, mode = 'roast', ref = 'share') {
  const p = stats.persona;
  const trait = stats.trait ? `, ${stats.trait}` : '';
  const said = mode === 'roast' ? p.roast : p.line;
  const badges = stats.badges.length ? `\n${stats.badges.length} of ${stats.badgeList.length} badges unlocked.` : '';
  return `UPI Wrapped says I'm ${p.name}${trait}.\n${quoted(said)}${badges}\n\nWhat's your UPI personality? → ${siteLink(ref)} #UPIWrapped`;
}

// For X, which allows 280 characters (a link counts as 23): the personality
// and the roast, shortened if needed.
export function xMessage(stats, mode = 'roast') {
  const p = stats.persona;
  const said = mode === 'roast' ? p.roast : p.line;
  const head = `UPI Wrapped says I'm ${p.name}.`;
  const tail = `What's yours? ${siteLink('x')} #UPIWrapped`;
  const room = 280 - head.length - (tail.length - siteLink('x').length + 23) - 6;
  const quote = said.length <= room ? said : `${said.slice(0, room - 1).replace(/\s+\S*$/, '')}…`;
  return `${head}\n${quoted(quote)}\n\n${tail}`;
}

// "Challenge a friend": a link that carries only the personality's id, after
// the # so it never reaches a server. The friend's home screen reads it.
export function challengeLink(stats) {
  return `${siteLink('challenge')}#vs=${stats.persona.id}`;
}

export function challengeMessage(stats) {
  return `I got ${stats.persona.name} on UPI Wrapped. Bet you can't guess yours. Find out: ${challengeLink(stats)}`;
}

// The friend's personality from a challenge link's #vs=…, or null.
export function friendFromHash(hash) {
  const id = /(?:^#|&)vs=([a-z]+)/.exec(hash || '')?.[1];
  return [...PERSONAS, DEFAULT_PERSONA].find((p) => p.id === id) || null;
}
