import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    build: {
      rollupOptions: {
        input: {
          main: path.resolve(__dirname, 'index.html'),
          docs: path.resolve(__dirname, 'docs.html'),
        },
      },
    },
    resolve: {
      alias: {
        '@': path.resolve(__dirname, '.'),
        '@awe/core/engine': path.resolve(__dirname, 'src/toolkit/engine/index.ts'),
        '@awe/core/styles.css': path.resolve(__dirname, 'src/toolkit/styles.css'),
        '@awe/core': path.resolve(__dirname, 'src/toolkit/index.ts'),
        '@awe/extended': path.resolve(__dirname, 'src/toolkit-extended/index.ts'),
        '@awe-modules': path.resolve(__dirname, 'src/demos/demo3-eazy/awe-modules'),
      },
    },
    server: {
      // HMR can be disabled via DISABLE_HMR env var.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
