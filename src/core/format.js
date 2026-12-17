const IN = new Intl.NumberFormat('en-IN', { maximumFractionDigits: 0 });

export const num = (n) => IN.format(Math.round(n));

// ₹6.54L, ₹1.2Cr, ₹48,250
export function rupees(n) {
  if (n >= 1e7) return `₹${(n / 1e7).toFixed(n >= 1e8 ? 0 : 2).replace(/\.?0+$/, '')}Cr`;
  if (n >= 1e5) return `₹${(n / 1e5).toFixed(2).replace(/\.?0+$/, '')}L`;
  return `₹${IN.format(Math.round(n))}`;
}

export const rupeesFull = (n) => `₹${IN.format(Math.round(n))}`;

const DAY = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short' });
const DAY_YEAR = new Intl.DateTimeFormat('en-IN', { day: 'numeric', month: 'short', year: 'numeric' });
const MONTH = new Intl.DateTimeFormat('en-IN', { month: 'long' });

export const day = (d) => DAY.format(d);
export const dayYear = (d) => DAY_YEAR.format(d);
export const month = (d) => MONTH.format(d);

export function escapeHtml(s) {
  return String(s).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]
  );
}

export function plural(n, one, many = one + 's') {
  return `${num(n)} ${n === 1 ? one : many}`;
}
