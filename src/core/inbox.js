// Files shared to the installed app from another app's share menu (e.g. WhatsApp → Export chat).
//
// The share arrives as a POST to ./share-target. The service worker (built in vite.config.js)
// catches it on the phone, before any network, puts the file in a private on-device cache
// called "shared-inbox", and redirects here with ?shared=1. We take the file out and delete
// it straight away. Cache Storage is local to this site on this device; nothing is sent anywhere.

const INBOX = 'shared-inbox';
const KEY = './__shared-file__';

export async function takeSharedFile() {
  if (!('caches' in window)) return null;
  const params = new URLSearchParams(location.search);
  if (!params.has('shared')) {
    caches.delete(INBOX).catch(() => {}); // clear anything left behind by an interrupted share
    return null;
  }
  history.replaceState(null, '', location.pathname + location.hash);
  try {
    const cache = await caches.open(INBOX);
    const res = await cache.match(KEY);
    await caches.delete(INBOX); // never keep a chat around
    if (!res) return null;
    const name = decodeURIComponent(res.headers.get('x-file-name') || 'WhatsApp Chat.zip');
    const blob = await res.blob();
    return new File([blob], name, { type: blob.type });
  } catch {
    return null;
  }
}
