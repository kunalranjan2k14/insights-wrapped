import { num } from '../../core/format.js';
import { SITE_URL } from '../../core/site.js';
import { roundRect, wrap, fitText } from '../../core/canvas.js';

// The share card deliberately shows no rupee amounts: people share habits happily,
// but not how much they spent.
export async function drawShareCard(s) {
  await Promise.all([
    document.fonts.load('800 120px "Bricolage Grotesque"'),
    document.fonts.load('700 40px "Bricolage Grotesque"'),
    document.fonts.load('600 40px "Inter"'),
    document.fonts.load('400 40px "Inter"'),
  ]).catch(() => {});

  const W = 1080;
  const H = 1920;
  const c = document.createElement('canvas');
  c.width = W;
  c.height = H;
  const g = c.getContext('2d');

  // Background
  const bg = g.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, '#ff7a1a');
  bg.addColorStop(0.45, '#ff3d7f');
  bg.addColorStop(1, '#6b2bff');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);

  // Soft blobs
  const blob = (x, y, r, color) => {
    const rg = g.createRadialGradient(x, y, 0, x, y, r);
    rg.addColorStop(0, color);
    rg.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = rg;
    g.fillRect(x - r, y - r, r * 2, r * 2);
  };
  blob(900, 260, 420, 'rgba(255,241,193,0.45)');
  blob(120, 1500, 520, 'rgba(18,12,43,0.35)');

  const pad = 88;
  const year = s.to.getFullYear();
  g.fillStyle = '#fff8ec';
  g.textBaseline = 'alphabetic';

  // Brand line
  g.font = '700 40px "Bricolage Grotesque", sans-serif';
  roundRect(g, pad, 120, 26, 26, 8, '#fff8ec');
  g.fillText(`UPI WRAPPED ${year}`, pad + 44, 145);

  // Persona
  g.font = '600 40px "Inter", sans-serif';
  g.globalAlpha = 0.85;
  g.fillText('My UPI personality', pad, 330);
  g.globalAlpha = 1;
  g.font = '800 128px "Bricolage Grotesque", sans-serif';
  let y = wrap(g, s.persona.name, pad, 470, W - pad * 2, 122);
  g.font = '400 42px "Inter", sans-serif';
  y = wrap(g, s.persona.line, pad, y + 96, W - pad * 2, 58);

  // Stat tiles
  const tiles = [];
  tiles.push(['Payments', num(s.payments)]);
  if (s.topByCount[0]) tiles.push(['My #1', s.topByCount[0].name]);
  if (s.chai.count >= 5) tiles.push(['Chai Index', num(s.chai.count)]);
  if (s.food.count >= 3) tiles.push(['Food orders', num(s.food.count)]);
  else if (s.hasTimes && s.late.count >= 3) tiles.push(['After 11 pm', num(s.late.count)]);
  else tiles.push(['Places paid', num(s.uniqueMerchants)]);

  const top = Math.max(y + 110, 900);
  const gap = 28;
  const tw = (W - pad * 2 - gap) / 2;
  const th = 250;
  tiles.slice(0, 4).forEach(([label, value], i) => {
    const x = pad + (i % 2) * (tw + gap);
    const ty = top + Math.floor(i / 2) * (th + gap);
    roundRect(g, x, ty, tw, th, 36, 'rgba(18,12,43,0.28)');
    g.fillStyle = '#fff1c1';
    g.font = '600 34px "Inter", sans-serif';
    g.fillText(label.toUpperCase(), x + 36, ty + 70);
    g.fillStyle = '#fff8ec';
    fitText(g, value, x + 36, ty + 190, tw - 72, 104, '800', '"Bricolage Grotesque", sans-serif');
  });

  // Footer
  g.fillStyle = '#fff8ec';
  g.font = '700 46px "Bricolage Grotesque", sans-serif';
  g.fillText('Make yours →', pad, H - 210);
  g.font = '600 40px "Inter", sans-serif';
  g.fillText(SITE_URL, pad, H - 150);
  g.globalAlpha = 0.75;
  g.font = '400 32px "Inter", sans-serif';
  g.fillText('Runs on your phone. Your statement is never uploaded.', pad, H - 96);
  g.globalAlpha = 1;

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
