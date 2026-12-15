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

export default defineConfig({
  // Relative base so the built site works from any sub-path on a static host.
  base: './',
  plugins: [
    preact(),
    removeSystemFilesPlugin(),
  ],
  // Shown in feedback reports: the package version and, when built by GitHub Actions, the commit.
  define: {
    __APP_VERSION__: JSON.stringify(JSON.parse(readFileSync(new URL('./package.json', import.meta.url))).version),
    __APP_BUILD__: JSON.stringify(process.env.GITHUB_SHA?.slice(0, 7) || 'local'),
  },
  css: { postcss: { plugins: [customMedia()] } },
  test: { environment: 'jsdom' },
});
