// One icon set in the Bazaar-pop style: flat bazaar colours, thick ink
// outlines, like the stickers. Drawn on a 64×64 grid. Used on the page (as
// inline SVG) and on the share image (as a data-URL image), so they look the
// same everywhere; no emoji, which every phone draws differently.

const I = '#1a1033'; // ink
const Y = '#ffd23f'; // haldi yellow
const P = '#ff3d7f'; // pink
const G = '#00b386'; // green
const B = '#4dc3ff'; // blue
const O = '#ff5a36'; // orange
const C = '#fff6e0'; // paper
const V = '#7b5cff'; // violet

const flame = `<path d="M32 6c4 10 16 16 16 32a16 16 0 0 1-32 0c0-8 4-12 8-16 0 6 2 9 5 10-1-10 1-18 3-26z" fill="${O}"/><path d="M32 34c3 4 7 6 7 12a7 7 0 0 1-14 0c0-4 3-7 7-12z" fill="${Y}"/>`;
const beach = `<path d="M8 30a24 20 0 0 1 48 0z" fill="${P}"/><path d="M20 30q2-16 12-20q10 4 12 20" fill="none"/><path d="M32 30v24M10 56h44" fill="none"/>`;

export const ICONS = {
  chai100: `<path d="M14 24h32l-4 30H18z" fill="${O}"/><path d="M14 24h32" fill="none"/><path d="M24 8q-4 5 0 10M33 6q-4 6 0 12" fill="none"/>`,
  twoam: `<circle cx="32" cy="36" r="20" fill="${Y}"/><path d="M32 24v12l8 5" fill="none"/><path d="M10 16l8-7M54 16l-8-7" fill="none"/>`,
  metro: `<rect x="14" y="8" width="36" height="40" rx="8" fill="${B}"/><rect x="20" y="14" width="24" height="14" rx="3" fill="${C}"/><circle cx="23" cy="38" r="3" fill="${I}"/><circle cx="41" cy="38" r="3" fill="${I}"/><path d="M20 48l-6 10M44 48l6 10" fill="none"/>`,
  sale: `<path d="M12 22h40l-4 34H16z" fill="${P}"/><path d="M24 22v-6a8 8 0 0 1 16 0v6" fill="none"/><path d="M26 46l12-14" fill="none"/><circle cx="26" cy="33" r="2.5" fill="${I}"/><circle cx="38" cy="45" r="2.5" fill="${I}"/>`,
  subs: `<rect x="8" y="14" width="48" height="34" rx="6" fill="${V}"/><path d="M28 24l10 7-10 7z" fill="${Y}"/><path d="M22 56h20" fill="none"/>`,
  delivery: `<path d="M12 42h30l6-14h8" fill="none"/><rect x="10" y="20" width="20" height="16" rx="3" fill="${O}"/><circle cx="16" cy="48" r="7" fill="${Y}"/><circle cx="48" cy="48" r="7" fill="${Y}"/>`,
  quick: `<path d="M36 4L12 36h16l-4 24 26-34H34z" fill="${Y}"/>`,
  owl: `<path d="M12 18l8 6h24l8-6v30a20 14 0 0 1-40 0z" fill="${V}"/><circle cx="24" cy="34" r="7" fill="${C}"/><circle cx="40" cy="34" r="7" fill="${C}"/><circle cx="24" cy="34" r="2.5" fill="${I}"/><circle cx="40" cy="34" r="2.5" fill="${I}"/><path d="M29 44l3 4 3-4z" fill="${Y}"/>`,
  early: `<path d="M12 46a20 20 0 0 1 40 0z" fill="${Y}"/><path d="M6 46h52M32 8v8M12 20l6 6M52 20l-6 6" fill="none"/>`,
  streak: flame,
  explorer: `<circle cx="32" cy="32" r="24" fill="${B}"/><path d="M40 20l-5 15-11 9 5-15z" fill="${P}"/><circle cx="32" cy="32" r="2" fill="${I}"/>`,
  loyal: `<path d="M32 54C14 40 8 32 8 22a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 10-6 18-24 32z" fill="${P}"/>`,
  bigday: `<path d="M10 56l12-34 20 20z" fill="${Y}"/><path d="M34 12l4 6M50 22l-6 4M48 8l-4 8" fill="none"/><circle cx="54" cy="38" r="3" fill="${P}"/><circle cx="26" cy="10" r="3" fill="${G}"/>`,
  round: `<circle cx="32" cy="32" r="24" fill="${C}"/><circle cx="32" cy="32" r="15" fill="${P}"/><circle cx="32" cy="32" r="6" fill="${C}"/>`,
  small: `<circle cx="32" cy="32" r="22" fill="${Y}"/><circle cx="32" cy="32" r="14" fill="none"/>`,
  weekend: beach,
  coffee: `<path d="M12 22h32v18a14 14 0 0 1-14 14h-4a14 14 0 0 1-14-14z" fill="${C}"/><path d="M44 28h4a6 6 0 0 1 0 12h-4" fill="none"/><path d="M22 6q-4 5 0 10M32 6q-4 5 0 10" fill="none"/>`,
  cabs: `<path d="M8 44V28q0-14 18-14h12l14 14h4v16z" fill="${Y}"/><path d="M26 14v14h26" fill="none"/><circle cx="18" cy="46" r="6" fill="${I}"/><circle cx="46" cy="46" r="6" fill="${I}"/>`,
  treasurer: `<path d="M14 6h36v52l-6-4-6 4-6-4-6 4-6-4-6 4z" fill="${C}"/><path d="M22 20h20M22 30h20M22 40h12" fill="none"/>`,
  sip: `<rect x="8" y="8" width="48" height="48" rx="8" fill="${G}"/><path d="M16 44l10-10 8 6 14-16" fill="none" stroke="${C}"/><path d="M40 24h8v8" fill="none" stroke="${C}"/>`,
  onerupee: `<circle cx="32" cy="32" r="22" fill="${Y}"/><path d="M25 26a7 7 0 1 1 10 6c-2 1-3 3-3 6" fill="none"/><circle cx="32" cy="46" r="2.5" fill="${I}"/>`,
  doubletap: `<circle cx="32" cy="22" r="14" fill="none"/><circle cx="32" cy="22" r="6" fill="${P}"/><path d="M28 30V22a4 4 0 0 1 8 0v12l8 2a4 4 0 0 1 3 5l-3 13H26l-6-12a4 4 0 0 1 6-4z" fill="${C}"/>`,
  lock: `<rect x="12" y="28" width="40" height="28" rx="6" fill="${C}"/><path d="M20 28v-8a12 12 0 0 1 24 0v8" fill="none"/><circle cx="32" cy="42" r="3" fill="${I}"/>`,
  roast: flame,
  nice: `<path d="M32 56C14 42 8 34 8 24a12 12 0 0 1 24-4 12 12 0 0 1 24 4c0 10-6 18-24 32z" fill="${Y}"/><path d="M24 32q8 8 16 0" fill="none"/><circle cx="24" cy="24" r="2" fill="${I}"/><circle cx="40" cy="24" r="2" fill="${I}"/>`,
  momos: `<path d="M8 44q0-26 24-28 24 2 24 28z" fill="${C}"/><path d="M8 44h48" fill="none"/><path d="M24 20l4 10M32 16v14M40 20l-4 10" fill="none"/>`,
  ticket: `<path d="M8 18h48v10a4 4 0 0 0 0 8v10H8V36a4 4 0 0 0 0-8z" fill="${P}"/><path d="M42 18v28" fill="none" stroke-dasharray="4 4"/>`,
  goa: `<path d="M14 54h36" fill="none"/><path d="M32 54V26" fill="none"/><path d="M32 26q-14-8-22 2 12-4 22-2zM32 26q14-8 22 2-12-4-22-2zM32 26q-4-14-16-14 12 4 16 14zM32 26q4-14 16-14-12 4-16 14z" fill="${G}"/>`,
  stop: `<path d="M22 6h20l14 14v24L42 58H22L8 44V20z" fill="${P}"/><path d="M22 32h20" fill="none" stroke="${C}"/>`,
  zoom: `<circle cx="26" cy="26" r="16" fill="${C}"/><path d="M38 38l16 16" fill="none"/><path d="M26 18v16M18 26h16" fill="none"/>`,
};

// The icon as inline SVG for the page.
export function icon(id, size = 28, cls = 'ico') {
  return `<svg class="${cls}" viewBox="0 0 64 64" width="${size}" height="${size}" aria-hidden="true" fill="none" stroke="${I}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${ICONS[id] || ''}</svg>`;
}

// The icon as an image for drawing on the share card (canvas).
export function iconImage(id) {
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64" width="128" height="128" fill="none" stroke="${I}" stroke-width="4" stroke-linecap="round" stroke-linejoin="round">${ICONS[id] || ''}</svg>`;
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => resolve(null);
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  });
}
