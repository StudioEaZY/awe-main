import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import esbuild from 'esbuild';

const ROOT = process.cwd();
const PACKAGES_DIR = path.join(ROOT, 'packages');

function cleanDist(pkgName: string) {
  const distDir = path.join(PACKAGES_DIR, pkgName, 'dist');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });
  return distDir;
}

async function main() {
  console.log('==> Building @awe/* workspace packages...');

  const coreDist = cleanDist('awe-core');
  const domDist = cleanDist('awe-dom');
  const reactDist = cleanDist('awe-react');
  const svelteDist = cleanDist('awe-svelte');

  // 1. Emit strict .d.ts declarations for all 4 packages
  const dtsOut = path.join(ROOT, '.tmp-pkg-dts');
  fs.rmSync(dtsOut, { recursive: true, force: true });

  execSync(`npx tsc -p tsconfig.packages.json --declarationDir "${dtsOut}"`, {
    cwd: ROOT,
    stdio: 'inherit',
  });

  // Copy emitted declarations into each package's dist/
  const mapDtsPkg = (pkg: string, distDir: string) => {
    const pkgDtsRoot = path.join(dtsOut, pkg);
    if (!fs.existsSync(pkgDtsRoot)) return;
    fs.cpSync(pkgDtsRoot, distDir, { recursive: true });
  };
  mapDtsPkg('awe-core', coreDist);
  mapDtsPkg('awe-dom', domDist);
  mapDtsPkg('awe-react', reactDist);
  mapDtsPkg('awe-svelte', svelteDist);
  fs.rmSync(dtsOut, { recursive: true, force: true });

  // 2. Bundle ESM outputs via esbuild (peerDeps & @awe/* externalized cleanly)
  const commonEsbuild: esbuild.BuildOptions = {
    bundle: true,
    format: 'esm',
    platform: 'browser',
    target: 'es2022',
    sourcemap: true,
    treeShaking: true,
  };

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-core/index.ts'),
      engine: path.join(PACKAGES_DIR, 'awe-core/engine.ts'),
      shapes: path.join(PACKAGES_DIR, 'awe-core/shapes.ts'),
    },
    outdir: coreDist,
  });

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-dom/index.ts'),
    },
    outdir: domDist,
    external: ['@awe/core'],
  });

  // Copy flat pure Vanilla CSS (zero Tailwind, zero Preflight)
  fs.copyFileSync(
    path.join(PACKAGES_DIR, 'awe-dom/src/styles/awe.css'),
    path.join(domDist, 'awe.css')
  );

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-react/index.ts'),
    },
    outdir: reactDist,
    external: ['@awe/core', '@awe/dom', 'react', 'react-dom'],
  });

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-svelte/index.ts'),
    },
    outdir: svelteDist,
    external: ['@awe/core', '@awe/dom', 'svelte'],
  });

  // Copy AweWorkspace.svelte alongside dist
  fs.copyFileSync(
    path.join(PACKAGES_DIR, 'awe-svelte/src/AweWorkspace.svelte'),
    path.join(svelteDist, 'AweWorkspace.svelte')
  );

  console.log('✔ Built @awe/core, @awe/dom (including awe.css), @awe/react, and @awe/svelte cleanly.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
