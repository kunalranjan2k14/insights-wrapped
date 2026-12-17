// What kind of device this is, and the "Add to home screen" prompt.

export function platform() {
  const ua = navigator.userAgent || '';
  if (/iPhone|iPad|iPod/i.test(ua) || (/Macintosh/.test(ua) && navigator.maxTouchPoints > 1)) return 'ios';
  if (/Android/i.test(ua)) return 'android';
  return 'desktop';
}

export function isInstalled() {
  return window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
}

// Chrome on Android fires beforeinstallprompt when the site can be installed.
// Installing it lets WhatsApp's share menu send exports straight to the app.
let deferred = null;
window.addEventListener('beforeinstallprompt', (ev) => {
  ev.preventDefault();
  deferred = ev;
});

export const installPrompt = {
  get available() {
    return !!deferred;
  },
  async prompt() {
    if (!deferred) return false;
    deferred.prompt();
    const { outcome } = await deferred.userChoice;
    deferred = null;
    return outcome === 'accepted';
  },
};
