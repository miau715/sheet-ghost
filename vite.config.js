import { defineConfig } from 'vite';
import preact from '@preact/preset-vite';
import customMedia from 'postcss-custom-media';

export default defineConfig({
  // Relative base so the built site works from any sub-path on a static host.
  base: './',
  plugins: [preact()],
  css: { postcss: { plugins: [customMedia()] } },
  test: { environment: 'jsdom' },
});
