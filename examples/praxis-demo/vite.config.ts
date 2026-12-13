import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import stylex from '@stylexjs/unplugin';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const repoRoot = path.resolve(__dirname, '../..');
const devRoot = path.resolve(repoRoot, '..');
const praxisRoot = path.resolve(devRoot, 'Praxis');

const praxisTokensPath = path.resolve(praxisRoot, 'packages/praxis-themes/src/tokens.stylex.ts');
const praxisStylexThemesPath = path.resolve(praxisRoot, 'packages/praxis-themes/src/stylexThemes.ts');
const praxisTexturesPath = path.resolve(praxisRoot, 'packages/praxis-themes/src/textures.css');
const praxisThemesEntry = path.resolve(praxisRoot, 'packages/praxis-themes/src/index.ts');
const praxisCoreEntry = path.resolve(praxisRoot, 'packages/praxis-core/src/index.ts');

export default defineConfig(({ command }) => {
  const isDev = command === 'serve';
  return {
    server: {
      port: 3101,
      fs: {
        allow: [repoRoot, praxisRoot],
      },
    },
    plugins: [
      stylex.vite({
        useCSSLayers: false,
        unstable_moduleResolution: {
          type: 'commonJS',
          rootDir: praxisRoot,
        },
        aliases: {
          '@praxis/themes/tokens.stylex': [praxisTokensPath],
          '@praxis/themes/stylexThemes': [praxisStylexThemesPath],
          '@praxis/themes': [praxisThemesEntry],
          '@praxis/core': [praxisCoreEntry],
        },
      }),
      react(),
    ],
    resolve: {
      dedupe: ['react', 'react-dom', '@stylexjs/stylex', '@astryxdesign/core', 'lucide-react'],
      alias: [
        { find: '@praxis/themes/tokens.stylex', replacement: praxisTokensPath },
        { find: '@praxis/themes/stylexThemes', replacement: praxisStylexThemesPath },
        { find: '@praxis/themes/textures.css', replacement: praxisTexturesPath },
        { find: '@praxis/themes', replacement: praxisThemesEntry },
        { find: '@praxis/core', replacement: praxisCoreEntry },
        {
          find: '@awe/core/shapes',
          replacement: path.resolve(repoRoot, isDev ? 'packages/awe-core/shapes.ts' : 'packages/awe-core/dist/shapes.js'),
        },
        {
          find: '@awe/core',
          replacement: path.resolve(repoRoot, isDev ? 'packages/awe-core/index.ts' : 'packages/awe-core/dist/index.js'),
        },
        {
          find: '@awe/dom/styles.css',
          replacement: path.resolve(repoRoot, isDev ? 'packages/awe-dom/src/styles/awe.css' : 'packages/awe-dom/dist/awe.css'),
        },
        {
          find: '@awe/dom',
          replacement: path.resolve(repoRoot, isDev ? 'packages/awe-dom/index.ts' : 'packages/awe-dom/dist/index.js'),
        },
        {
          find: '@awe/react',
          replacement: path.resolve(repoRoot, isDev ? 'packages/awe-react/index.ts' : 'packages/awe-react/dist/index.js'),
        },
      ],
    },
    optimizeDeps: {
      exclude: ['@praxis/core', '@praxis/themes', '@awe/core', '@awe/dom', '@awe/react'],
    },
  };
});
