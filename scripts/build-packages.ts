import fs from 'node:fs';
import path from 'node:path';
import { execSync } from 'node:child_process';
import esbuild from 'esbuild';

const ROOT = process.cwd();
const PACKAGES_DIR = path.join(ROOT, 'packages');
const STAGE_ROOT = path.join(ROOT, '.tmp-pkg-stage');

function makeStageDir(pkgName: string) {
  const stageDir = path.join(STAGE_ROOT, pkgName);
  fs.rmSync(stageDir, { recursive: true, force: true });
  fs.mkdirSync(stageDir, { recursive: true });
  return stageDir;
}

function commitStageDir(pkgName: string, stageDir: string) {
  const distDir = path.join(PACKAGES_DIR, pkgName, 'dist');
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.cpSync(stageDir, distDir, { recursive: true });
}

async function main() {
  console.log('==> Building @awe/* workspace packages...');

  fs.rmSync(STAGE_ROOT, { recursive: true, force: true });
  const coreStage = makeStageDir('awe-core');
  const domStage = makeStageDir('awe-dom');
  const reactStage = makeStageDir('awe-react');
  const svelteStage = makeStageDir('awe-svelte');

  // 1. Emit strict .d.ts declarations into staging first (keeps existing dist/ intact during build)
  const dtsOut = path.join(ROOT, '.tmp-pkg-dts');
  fs.rmSync(dtsOut, { recursive: true, force: true });

  execSync(`npx tsc -p tsconfig.packages.json --declarationDir "${dtsOut}"`, {
    cwd: ROOT,
    stdio: 'inherit',
  });

  const mapDtsPkg = (pkg: string, stageDir: string) => {
    const pkgDtsRoot = path.join(dtsOut, pkg);
    if (!fs.existsSync(pkgDtsRoot)) return;
    fs.cpSync(pkgDtsRoot, stageDir, { recursive: true });
  };
  mapDtsPkg('awe-core', coreStage);
  mapDtsPkg('awe-dom', domStage);
  mapDtsPkg('awe-react', reactStage);
  mapDtsPkg('awe-svelte', svelteStage);
  fs.rmSync(dtsOut, { recursive: true, force: true });

  // 2. Bundle ESM outputs via esbuild into staging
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
    outdir: coreStage,
  });

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-dom/index.ts'),
    },
    outdir: domStage,
    external: ['@awe/core'],
  });

  // Copy flat pure Vanilla CSS (zero Tailwind, zero Preflight)
  fs.copyFileSync(
    path.join(PACKAGES_DIR, 'awe-dom/src/styles/awe.css'),
    path.join(domStage, 'awe.css')
  );

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-react/index.ts'),
    },
    outdir: reactStage,
    external: ['@awe/core', '@awe/dom', 'react', 'react-dom'],
  });

  await esbuild.build({
    ...commonEsbuild,
    entryPoints: {
      index: path.join(PACKAGES_DIR, 'awe-svelte/index.ts'),
    },
    outdir: svelteStage,
    external: ['@awe/core', '@awe/dom', 'svelte'],
  });

  // Copy AweWorkspace.svelte alongside dist
  fs.copyFileSync(
    path.join(PACKAGES_DIR, 'awe-svelte/src/AweWorkspace.svelte'),
    path.join(svelteStage, 'AweWorkspace.svelte')
  );

  // 3. Swap staged builds into packages/*/dist atomically
  commitStageDir('awe-core', coreStage);
  commitStageDir('awe-dom', domStage);
  commitStageDir('awe-react', reactStage);
  commitStageDir('awe-svelte', svelteStage);
  fs.rmSync(STAGE_ROOT, { recursive: true, force: true });

  console.log('✔ Built @awe/core, @awe/dom (including awe.css), @awe/react, and @awe/svelte cleanly.');
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
