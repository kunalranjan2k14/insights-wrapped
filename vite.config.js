import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';

// Two builds:
//   npm run build         -> multi-file site for GitHub Pages (strict CSP, offline service worker, visit counter)
//   npm run build:single  -> one self-contained HTML file for previews
//
// connect-src stops the page from sending anything over the network (fetch, XHR,
// WebSocket, beacons). The site allows exactly one address: reading the public
// visitor count, a fixed file. The preview allows none. Statement data can only
// ever stay in this tab.

const GOATCOUNTER = 'https://kunalranjan.goatcounter.com';
const VISIT_COUNT = `${GOATCOUNTER}/counter/%2Finsights-wrapped.json`;

function csp(mode) {
  const single = mode === 'single';
  return [
    "default-src 'none'",
    // The single-file build inlines its script, so it needs 'unsafe-inline'.
    single ? "script-src 'unsafe-inline'" : "script-src 'self'",
    single ? "style-src 'unsafe-inline'" : "style-src 'self' 'unsafe-inline'",
    single ? 'font-src data:' : "font-src 'self' data:",
    // Images: our own files, generated share cards (blob/data), and the anonymous counts (src/core/track.js).
    single ? 'img-src data: blob:' : `img-src 'self' data: blob: ${GOATCOUNTER}`,
    // pdf.js parses PDFs in a worker created from a blob.
    single ? 'worker-src blob:' : "worker-src 'self' blob:",
    single ? "manifest-src 'none'" : "manifest-src 'self'",
    single ? "connect-src 'none'" : `connect-src ${VISIT_COUNT}`,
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
      return html
        .replace('%CSP%', csp(mode))
        .replace('<!--VISIT_PIXEL-->', '')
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
        ...Object.keys(bundle).map((f) => './' + f),
      ];
      const version = Date.now().toString(36);
      const source = `// Generated at build time. Caches the app so it works offline. It never sees statement data.
const CACHE = 'insights-wrapped-${version}';
const FILES = ${JSON.stringify(files)};
self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES)).then(() => self.skipWaiting()));
});
self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim())
  );
});
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== 'GET' || url.origin !== location.origin) return;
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
