import { readFileSync, readdirSync, rmSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import customMedia from 'postcss-custom-media';

// Files the system leaves in folders (macOS Finder's .DS_Store, Windows' Thumbs.db) are
// copied from public/ with everything else; remove them from the build output.
const SYSTEM_FILES = new Set(['.DS_Store', 'Thumbs.db', 'desktop.ini']);
function removeSystemFiles(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isDirectory()) removeSystemFiles(path);
    else if (SYSTEM_FILES.has(entry.name)) rmSync(path);
  }
}

function removeSystemFilesPlugin() {
  let outDir;
  return {
    name: 'remove-system-files',
    apply: 'build',
    configResolved(config) { outDir = resolve(config.root, config.build.outDir); },
    closeBundle() { removeSystemFiles(outDir); },
  };
}

// Text recognition (src/lib/ocr.js) runs from this site's own files: tesseract.js's worker
// script and its LSTM-only engines (one per kind of WebAssembly support), served under ocr/
// in development and copied there in the build. The language data is in public/ocr/.
const OCR_FILES = {
  'worker.min.js': 'node_modules/tesseract.js/dist/worker.min.js',
  'tesseract-core-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-lstm.wasm.js',
  'tesseract-core-simd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-simd-lstm.wasm.js',
  'tesseract-core-relaxedsimd-lstm.wasm.js': 'node_modules/tesseract.js-core/tesseract-core-relaxedsimd-lstm.wasm.js',
};

function ocrFilesPlugin() {
  return {
    name: 'ocr-files',
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const name = req.url?.match(/\/ocr\/([^/?]+)/)?.[1];
        if (!name || !OCR_FILES[name]) return next();
        res.setHeader('Content-Type', 'text/javascript');
        res.end(readFileSync(resolve(server.config.root, OCR_FILES[name])));
      });
    },
    generateBundle() {
      for (const [name, path] of Object.entries(OCR_FILES)) {
        this.emitFile({ type: 'asset', fileName: `ocr/${name}`, source: readFileSync(path) });
      }
    },
  };
}

// Content Security Policy for the built site, as a <meta> tag (a static host such as GitHub
// Pages cannot send it as a header). The sign-in token is kept in the browser, so the page
// only runs its own scripts, plus Cloudflare Turnstile's for the feedback form. Posts, media
// and API calls can come from any server over HTTPS, since the user picks the server.
// Not added in development, where Vite needs inline scripts and its own WebSocket.
const CONTENT_SECURITY_POLICY = [
  "default-src 'none'",
  "script-src 'self' https://challenges.cloudflare.com",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self'",
  "img-src 'self' https: data: blob:",
  "media-src https: blob:",
  "connect-src 'self' https: wss:",
  "frame-src https://challenges.cloudflare.com",
  "manifest-src 'self'",
  "base-uri 'none'",
  "form-action 'self'",
].join('; ');

function contentSecurityPolicyPlugin() {
  return {
    name: 'content-security-policy',
    apply: 'build',
    transformIndexHtml: () => [{
      tag: 'meta',
      attrs: { 'http-equiv': 'Content-Security-Policy', content: CONTENT_SECURITY_POLICY },
      injectTo: 'head-prepend',
    }],
  };
}

export default defineConfig({
  // Relative base so the built site works from any sub-path on a static host.
  base: './',
  plugins: [
    preact(),
    removeSystemFilesPlugin(),
    contentSecurityPolicyPlugin(),
    ocrFilesPlugin(),
  ],
  // Shown in feedback reports: the package version and, when built by GitHub Actions, the commit.
  define: {
    __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version),
    __APP_BUILD__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) || 'local'),
  },
  css: { postcss: { plugins: [customMedia()] } },
  test: { environment: 'jsdom' },
});
