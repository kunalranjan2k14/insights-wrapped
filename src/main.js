// Entry point. Each "Wrapped" lives in src/wraps/<name>/ and exports mount() and warmUp().
// Shared pieces (story player, motion, styles, canvas helpers) live in src/core/.
import './core/style.css';
import './core/fx.css';
import * as upi from './wraps/upi/index.js';

upi.mount();

if ('requestIdleCallback' in window) requestIdleCallback(upi.warmUp);
else setTimeout(upi.warmUp, 1500);

// Offline support on the real site (not in single-file previews).
if (
  !__SINGLE__ &&
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || location.hostname === 'localhost')
) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
