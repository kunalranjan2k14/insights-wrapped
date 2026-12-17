import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Two builds:
//   npm run build         -> multi-file site for GitHub Pages (strict CSP, offline service worker, visit counter)
//   npm run build:single  -> one self-contained HTML file for previews
//
// In both, connect-src 'none' stops the page from sending anything over the network
// (fetch, XHR, WebSocket, beacons). Statement data can only ever stay in this tab.

const GOATCOUNTER = 'https://kunalranjan.goatcounter.com';

function csp(mode) {
  const single = mode === 'single';
  return [
    "default-src 'none'",
    // The single-file build inlines its script, so it needs 'unsafe-inline'.
    single ? "script-src 'unsafe-inline'" : "script-src 'self'",
    single ? "style-src 'unsafe-inline'" : "style-src 'self' 'unsafe-inline'",
    single ? 'font-src data:' : "font-src 'self' data:",
    // Images: our own files, generated share cards (blob/data), and the page-view pixel.
    single ? 'img-src data: blob:' : `img-src 'self' data: blob: ${GOATCOUNTER}`,
    // pdf.js parses PDFs in a worker created from a blob.
    single ? 'worker-src blob:' : "worker-src 'self' blob:",
    single ? "manifest-src 'none'" : "manifest-src 'self'",
    "connect-src 'none'",
    "form-action 'none'",
    "base-uri 'none'",
    "object-src 'none'",
  ].join('; ');
}

function securityHeadersPlugin(mode) {
  return {
    name: 'inject-csp',
    transformIndexHtml(html) {
      const single = mode === 'single';
      const counter = single
        ? ''
        : `<img class="visit-pixel" src="${GOATCOUNTER}/count?p=/insights-wrapped" alt="" width="1" height="1" referrerpolicy="no-referrer">`;
      return html
        .replace('%CSP%', csp(mode))
        .replace('<!--VISIT_PIXEL-->', counter)
        .replace('<!--MANIFEST-->', single ? '' : '<link rel="manifest" href="./manifest.webmanifest">')
        .replace(/<link rel="icon"[^>]*>/, (tag) => (single ? '' : tag));
    },
  };
}

// Offline support: a service worker that pre-caches every file of the build.
function serviceWorkerPlugin() {
  return {
    name: 'emit-service-worker',
    apply: 'build',
    generateBundle(_, bundle) {
      const files = [
        './',
        './index.html',
        './favicon.svg',
        './manifest.webmanifest',
        './icon-192.png',
        './icon-512.png',
        ...Object.keys(bundle).map((f) => './' + f),
      ];
      const version = Date.now().toString(36);
      const source = `// Generated at build time. Caches the app so it works offline, and receives chats
// shared from other apps (WhatsApp → Export chat → Insights Wrapped). It never sends anything anywhere.
const CACHE = 'insights-wrapped-${version}';
const INBOX = 'shared-inbox';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});
async function receiveShare(request) {
  // Runs on the phone. The shared file goes into a private local cache for the page to pick up,
  // and the page deletes it as soon as it has read it.
  try {
    const form = await request.formData();
    const file = form.getAll('chat').find((f) => f && typeof f !== 'string' && /\\.(zip|txt)$/i.test(f.name || '')) || form.getAll('chat').find((f) => f && typeof f !== 'string');
    if (file) {
      const inbox = await caches.open(INBOX);
      await inbox.put('./__shared-file__', new Response(file, { headers: { 'x-file-name': encodeURIComponent(file.name || 'chat.zip'), 'content-type': file.type || 'application/octet-stream' } }));
    }
  } catch (err) {}
  return Response.redirect('./?shared=1#chat', 303);
}
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin) return;
  if (e.request.method === 'POST' && url.pathname.endsWith('/share-target')) {
    e.respondWith(receiveShare(e.request));
    return;
  }
  if (e.request.method !== 'GET') return;
  e.respondWith(caches.match(e.request, { ignoreSearch: true, ignoreVary: true }).then((hit) => hit || fetch(e.request)));
});
`;
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

export default defineConfig(({ mode }) => ({
  base: './',
  define: { __SINGLE__: JSON.stringify(mode === 'single') },
  plugins: [securityHeadersPlugin(mode), ...(mode === 'single' ? [viteSingleFile()] : [serviceWorkerPlugin()])],
  build: {
    // The PDF reader (pdf.js) is a big lazily loaded chunk by design.
    chunkSizeWarningLimit: 2500,
    outDir: mode === 'single' ? 'dist-single' : 'dist',
    assetsInlineLimit: mode === 'single' ? 100_000_000 : 4096,
    // Keep the PWA files out of the single-file preview.
    copyPublicDir: mode !== 'single',
  },
  worker: { format: 'es' },
}));
