// Small drawing helpers for share images (1080×1920 canvas).

export function roundRect(g, x, y, w, h, r, fill) {
  g.beginPath();
  g.moveTo(x + r, y);
  g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r);
  g.arcTo(x, y + h, x, y, r);
  g.arcTo(x, y, x + w, y, r);
  g.closePath();
  g.fillStyle = fill;
  g.fill();
}

export function wrap(g, text, x, y, maxW, lh) {
  const words = String(text).split(' ');
  let line = '';
  for (const w of words) {
    const test = line ? `${line} ${w}` : w;
    if (g.measureText(test).width > maxW && line) {
      g.fillText(line, x, y);
      line = w;
      y += lh;
    } else line = test;
  }
  if (line) g.fillText(line, x, y);
  return y;
}

export function fitText(g, text, x, y, maxW, size, weight, family) {
  let s = size;
  g.font = `${weight} ${s}px ${family}`;
  while (g.measureText(text).width > maxW && s > 44) {
    s -= 4;
    g.font = `${weight} ${s}px ${family}`;
  }
  let base = String(text);
  let t = base;
  while (g.measureText(t).width > maxW && base.length > 3) {
    base = base.slice(0, -1);
    t = `${base.trimEnd()}…`;
  }
  g.fillText(t, x, y);
}
