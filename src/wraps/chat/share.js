import { num } from '../../core/format.js';
import { SITE_URL } from '../../core/site.js';
import { roundRect, wrap, fitText } from '../../core/canvas.js';

// The share image shows the chat's persona and each person's persona title.
// It never shows message text. With hideNames, people become their initial.
export async function drawChatShare(s, { hideNames = false } = {}) {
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

  const bg = g.createLinearGradient(0, 0, W * 0.6, H);
  bg.addColorStop(0, '#ff7a1a');
  bg.addColorStop(0.45, '#ff3d7f');
  bg.addColorStop(1, '#6b2bff');
  g.fillStyle = bg;
  g.fillRect(0, 0, W, H);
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
  g.fillStyle = '#fff8ec';
  g.font = '700 40px "Bricolage Grotesque", sans-serif';
  roundRect(g, pad, 120, 26, 26, 8, '#fff8ec');
  g.fillText(s.isGroup ? 'GROUP CHAT WRAPPED' : 'CHAT WRAPPED', pad + 44, 145);

  g.font = '600 40px "Inter", sans-serif';
  g.globalAlpha = 0.85;
  g.fillText(s.isGroup ? 'Our group is' : 'Our chat is', pad, 300);
  g.globalAlpha = 1;
  g.font = '800 112px "Bricolage Grotesque", sans-serif';
  let y = wrap(g, s.chatPersona.title, pad, 430, W - pad * 2, 108);
  g.font = '600 38px "Inter", sans-serif';
  g.globalAlpha = 0.9;
  g.fillText(`${num(s.total)} messages · ${num(s.days)} days`, pad, y + 80);
  g.globalAlpha = 1;

  // The cast: up to 6 people with their persona.
  const cast = s.eligible.slice(0, 6);
  const top = Math.max(y + 150, 760);
  const rowH = 120;
  cast.forEach((p, i) => {
    const ry = top + i * (rowH + 14);
    roundRect(g, pad, ry, W - pad * 2, rowH, 32, 'rgba(18,12,43,0.28)');
    const label = hideNames ? `${p.name.trim()[0] || '?'}.` : p.name.split(/\s+/)[0];
    g.fillStyle = '#fff1c1';
    g.font = '600 34px "Inter", sans-serif';
    fitText(g, label.toUpperCase(), pad + 36, ry + 46, W - pad * 2 - 72, 34, '600', '"Inter", sans-serif');
    g.fillStyle = '#fff8ec';
    fitText(g, p.persona.title, pad + 36, ry + 98, W - pad * 2 - 72, 50, '800', '"Bricolage Grotesque", sans-serif');
  });
  if (s.eligible.length > 6) {
    g.font = '600 34px "Inter", sans-serif';
    g.fillStyle = '#fff8ec';
    g.fillText(`+ ${s.eligible.length - 6} more`, pad, top + 6 * (rowH + 14) + 40);
  }

  g.fillStyle = '#fff8ec';
  g.font = '700 46px "Bricolage Grotesque", sans-serif';
  g.fillText('Find your persona →', pad, H - 210);
  g.font = '600 40px "Inter", sans-serif';
  g.fillText(SITE_URL, pad, H - 150);
  g.globalAlpha = 0.75;
  g.font = '400 32px "Inter", sans-serif';
  g.fillText('Runs on your phone. Your chat is never uploaded.', pad, H - 96);
  g.globalAlpha = 1;

  return new Promise((resolve) => c.toBlob((b) => resolve(b), 'image/png'));
}
