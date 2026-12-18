// Anonymous counts for the public GoatCounter dashboard.
//
// Each count is an image request to one fixed address: the page's policy
// allows images from it, and allows reading exactly one file (the public visitor
// count), and blocks every other way of sending anything. What is sent is a fixed event name from the code,
// such as "upi/finished" or "upi/share/whatsapp", never anything read from a
// statement: no amounts, no names, no dates.
//
// Only on the live site: not in previews, local runs or tests, so they never
// pollute the numbers.
import { COUNTER_URL } from './site.js';

const LIVE = typeof location !== 'undefined' && location.hostname === 'kunalranjan2k14.github.io';

// Event names are lower-case words joined by / and -. Anything else is dropped.
export const isEventName = (name) => /^[a-z0-9]+(?:[/-][a-z0-9]+)*$/.test(name) && name.length <= 60;

// The address for one count, or null for a name that isn't allowed.
export function countUrl({ path, event = false, referrer = '', query = '' }) {
  if (event ? !isEventName(path) : !/^\/[a-z0-9/-]*$/.test(path)) return null;
  const params = new URLSearchParams({ p: path });
  if (event) params.set('e', 'true');
  // A visit's source: the site it came from (origin only) and the ?ref= on a shared link.
  if (referrer) params.set('r', referrer);
  if (query) params.set('q', query);
  params.set('rnd', Math.random().toString(36).slice(2, 8)); // so the browser doesn't reuse a cached answer
  return `${COUNTER_URL}/count?${params}`;
}

function send(url) {
  if (!LIVE || !url) return;
  const img = new Image();
  img.referrerPolicy = 'no-referrer';
  img.src = url;
}

// A visit to the home page, with where it came from.
export function trackVisit() {
  let referrer = '';
  try {
    const r = document.referrer ? new URL(document.referrer) : null;
    if (r && r.origin !== location.origin) referrer = r.origin; // the site only, never its path
  } catch {
    /* no usable referrer */
  }
  const ref = new URLSearchParams(location.search).get('ref');
  const query = ref && /^[a-z0-9-]{1,20}$/.test(ref) ? `?ref=${ref}` : '';
  send(countUrl({ path: '/insights-wrapped', referrer, query }));
}

// One event, such as track('upi/finished').
export function track(name) {
  send(countUrl({ path: name, event: true }));
}

// The public visitor count for the home page ("1,234 visits so far"), or null
// offline, off the live site or if GoatCounter doesn't answer. Asked once per visit.
let visits;
export function visitCount() {
  if (!LIVE) return Promise.resolve(null);
  visits ??= fetch(`${COUNTER_URL}/counter/%2Finsights-wrapped.json`, {
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
  })
    .then((r) => (r.ok ? r.json() : null))
    .then((j) => (j && /^[\d,]+$/.test(j.count_unique) ? j.count_unique : null))
    .catch(() => null);
  return visits;
}
