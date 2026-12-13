import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');

export default defineConfig({
  server: {
    port: 3102,
    fs: {
      allow: [repoRoot],
    },
  },
  plugins: [svelte()],
  resolve: {
    dedupe: ['svelte'],
    alias: [
      { find: '@awe/core/shapes', replacement: path.resolve(repoRoot, 'packages/awe-core/dist/shapes.js') },
      { find: '@awe/core', replacement: path.resolve(repoRoot, 'packages/awe-core/dist/index.js') },
      { find: '@awe/dom/styles.css', replacement: path.resolve(repoRoot, 'packages/awe-dom/dist/awe.css') },
      { find: '@awe/dom', replacement: path.resolve(repoRoot, 'packages/awe-dom/dist/index.js') },
      { find: '@awe/svelte/AweWorkspace.svelte', replacement: path.resolve(repoRoot, 'packages/awe-svelte/dist/AweWorkspace.svelte') },
      { find: '@awe/svelte', replacement: path.resolve(repoRoot, 'packages/awe-svelte/dist/index.js') },
    ],
  },
});
