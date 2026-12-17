// Entry point and router. Each "Wrapped" lives in src/wraps/<name>/ and exports mount() and warmUp().
// Shared pieces (story player, motion, styles, canvas helpers) live in src/core/.
import './core/style.css';
import './core/fx.css';
import './core/pages.css';
import { mountHome } from './home.js';
import * as upi from './wraps/upi/index.js';
import * as chat from './wraps/chat/index.js';
import { takeSharedFile } from './core/inbox.js';

const routes = { '#upi': () => upi.mount(), '#chat': () => chat.mount() };
const route = () => (routes[location.hash] || mountHome)();
window.addEventListener('hashchange', () => {
  window.scrollTo(0, 0);
  route();
});

// A chat shared to us from WhatsApp's share menu (installed app, Android) arrives via
// the service worker's on-device inbox. Otherwise show the page the URL asks for.
takeSharedFile().then((file) => {
  if (file) {
    history.replaceState(null, '', './#chat');
    chat.handleFile(file);
  } else {
    route();
  }
});

const warm = () => upi.warmUp();
if ('requestIdleCallback' in window) requestIdleCallback(warm);
else setTimeout(warm, 1500);

// Offline support and the share target on the real site (not in single-file previews).
if (
  !__SINGLE__ &&
  'serviceWorker' in navigator &&
  (location.protocol === 'https:' || location.hostname === 'localhost')
) {
  navigator.serviceWorker.register('./sw.js').catch(() => {});
}
