import fs from 'node:fs';
import path from 'node:path';

const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

const ROOT_DIR = process.cwd();
const TOOLKIT_DIR = path.resolve(ROOT_DIR, 'src/toolkit');
const PACKAGES_DIR = path.resolve(ROOT_DIR, 'packages');
const CORE_PKG_DIR = path.resolve(PACKAGES_DIR, 'awe-core/src');
const DOM_PKG_DIR = path.resolve(PACKAGES_DIR, 'awe-dom/src');
const REACT_PKG_DIR = path.resolve(PACKAGES_DIR, 'awe-react/src');
const SVELTE_PKG_DIR = path.resolve(PACKAGES_DIR, 'awe-svelte/src');

let errorCount = 0;

function reportError(file: string, line: number, message: string, detail?: string) {
  errorCount++;
  const relFile = path.relative(ROOT_DIR, file);
  console.error(`${RED}${BOLD}[GUARDRAIL VIOLATION]${RESET} ${CYAN}${relFile}:${line}${RESET}`);
  console.error(`  ${RED}✖ ${message}${RESET}`);
  if (detail) {
    console.error(`    ${YELLOW}${detail}${RESET}`);
  }
  console.error('');
}

function getAllFiles(dir: string, extensions = ['.ts', '.tsx']): string[] {
  if (!fs.existsSync(dir)) return [];
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...getAllFiles(fullPath, extensions));
    } else if (extensions.some((ext) => entry.name.endsWith(ext))) {
      files.push(fullPath);
    }
  }
  return files;
}

function checkForbiddenImports(
  files: string[],
  forbiddenPkgs: readonly string[],
  layerLabel: string,
  allowDir?: string
) {
  for (const file of files) {
    const content = fs.readFileSync(file, 'utf-8');
    const lines = content.split('\n');
    lines.forEach((lineText, idx) => {
      const trimmed = lineText.trim();
      if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
      const match = lineText.match(/(?:import|export)\s+(?:[\s\S]*?\s+from\s+)?['"]([^'"]+)['"]/);
      if (!match) return;
      const pkg = match[1];
      if (forbiddenPkgs.some((fw) => pkg === fw || pkg.startsWith(`${fw}/`) || pkg.includes(fw))) {
        reportError(
          file,
          idx + 1,
          `Forbidden Import in ${layerLabel}: "${pkg}"`,
          `${layerLabel} must remain decoupled from "${pkg}".`
        );
      }
      if (allowDir && pkg.startsWith('.')) {
        const resolved = path.resolve(path.dirname(file), pkg);
        const rel = path.relative(allowDir, resolved);
        if (rel.startsWith('..')) {
          reportError(
            file,
            idx + 1,
            `Illegal Outward Import in ${layerLabel}: "${pkg}"`,
            `Resolved outside ${path.relative(ROOT_DIR, allowDir)} (${rel}).`
          );
        }
      }
    });
  }
}

console.log(`${BOLD}====================================================${RESET}`);
console.log(`${BOLD}  AWE Architectural Integrity & Guardrail Verifier  ${RESET}`);
console.log(`${BOLD}====================================================${RESET}\n`);

// -------------------------------------------------------------
// CHECK 1: Pure TS Core Package (packages/awe-core/src/)
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Package 1: @awe/core (packages/awe-core/src/)...${RESET}`);
const corePkgFiles = getAllFiles(CORE_PKG_DIR, ['.ts', '.tsx']);
if (corePkgFiles.length === 0) {
  reportError(CORE_PKG_DIR, 1, 'Missing packages/awe-core/src/');
}
checkForbiddenImports(
  corePkgFiles,
  ['react', 'react-dom', 'svelte', 'vue', 'zustand', 'lucide-react', 'motion', 'framer-motion', '@praxis', '@astryxdesign', '@stylexjs', 'tailwindcss'],
  '@awe/core',
  CORE_PKG_DIR
);

// -------------------------------------------------------------
// CHECK 2: Pure Light-DOM Container Package (packages/awe-dom/src/)
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Package 2: @awe/dom (packages/awe-dom/src/)...${RESET}`);
const domPkgFiles = getAllFiles(DOM_PKG_DIR, ['.ts', '.tsx']);
if (domPkgFiles.length === 0) {
  reportError(DOM_PKG_DIR, 1, 'Missing packages/awe-dom/src/');
}
checkForbiddenImports(
  domPkgFiles,
  ['react', 'react-dom', 'svelte', 'vue', 'zustand', 'lucide-react', 'motion', 'framer-motion', '@praxis', '@astryxdesign', '@stylexjs', 'tailwindcss'],
  '@awe/dom',
  DOM_PKG_DIR
);

// Ensure zero Tailwind in @awe/dom CSS & TS
for (const file of getAllFiles(DOM_PKG_DIR, ['.ts', '.css'])) {
  const content = fs.readFileSync(file, 'utf-8');
  if (content.includes('@import "tailwindcss"') || content.includes("@import 'tailwindcss'")) {
    reportError(file, 1, 'Forbidden Tailwind import in @awe/dom');
  }
}

// -------------------------------------------------------------
// CHECK 3: Thin Framework Adapters (@awe/react & @awe/svelte)
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Packages 3 & 4: @awe/react & @awe/svelte...${RESET}`);
const reactFiles = getAllFiles(REACT_PKG_DIR, ['.ts', '.tsx']);
const svelteFiles = getAllFiles(SVELTE_PKG_DIR, ['.ts', '.svelte']);
checkForbiddenImports(
  reactFiles,
  ['tailwindcss', '@praxis', '@astryxdesign', '@stylexjs', 'lucide-react', 'demos', 'shared-kit'],
  '@awe/react'
);
checkForbiddenImports(
  svelteFiles,
  ['react', 'react-dom', 'tailwindcss', '@praxis', '@astryxdesign', '@stylexjs', 'lucide-react', 'demos', 'shared-kit'],
  '@awe/svelte'
);

// -------------------------------------------------------------
// CHECK 4: Legacy Toolkit Core Boundary (/src/toolkit/)
// Allows re-exporting from packages/awe-core/src/, NEVER from demos/ or shared-kit/
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Legacy Core Bridge (/src/toolkit/)...${RESET}`);
const toolkitFiles = getAllFiles(TOOLKIT_DIR);

for (const file of toolkitFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');

  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const trimmed = lineText.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;

    const match = lineText.match(/(?:import|export)\s+(?:.*?\s+from\s+)?['"]([^'"]+)['"]/);
    if (!match) return;

    const importPath = match[1];
    if (importPath.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), importPath);
      const relToToolkit = path.relative(TOOLKIT_DIR, resolved);
      const relToCorePkg = path.relative(CORE_PKG_DIR, resolved);
      const insideToolkit = !relToToolkit.startsWith('..');
      const insideCorePkg = !relToCorePkg.startsWith('..');
      if (!insideToolkit && !insideCorePkg && !relToToolkit.includes('node_modules')) {
        reportError(
          file,
          lineNum,
          `Illegal Core Outward Import: "${importPath}"`,
          `Toolkit Core may only import within itself or packages/awe-core/src/. Target: ${relToToolkit}`
        );
      }
    } else if (importPath.includes('demos') || importPath.includes('shared-kit') || importPath.includes('panels')) {
      reportError(
        file,
        lineNum,
        `Illegal Core Outward Package Alias: "${importPath}"`,
        `Toolkit Core must not import from Demos, Shared-Kit, or Panels layers.`
      );
    }

    if (
      lineText.includes('/dev') ||
      lineText.includes("from './dev'") ||
      lineText.includes("from '../dev'") ||
      lineText.includes('DevRoot') ||
      lineText.includes('DevPill') ||
      lineText.includes('DevHubModal') ||
      lineText.includes('DocsViewer')
    ) {
      reportError(
        file,
        lineNum,
        'Illegal Dev Tooling Import in Core Layer',
        'Utilities in /src/dev/ must never be imported into Core.'
      );
    }
  });
}

// -------------------------------------------------------------
// CHECK 5: Headless Engine Purity (packages/awe-core/src/engine/)
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Headless Engine Purity (packages/awe-core/src/engine/)...${RESET}`);
const ENGINE_DIR = path.resolve(CORE_PKG_DIR, 'engine');
const engineFiles = getAllFiles(ENGINE_DIR, ['.ts', '.tsx']);
const forbiddenFrameworks = ['react', 'react-dom', 'svelte', 'zustand', 'lucide-react', 'motion', 'framer-motion'];

for (const file of engineFiles) {
  if (file.endsWith('.tsx')) {
    reportError(file, 1, 'Forbidden .tsx File in Headless Engine');
  }
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  lines.forEach((lineText, idx) => {
    const trimmed = lineText.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
    const match = lineText.match(/(?:import|export)\s+(?:.*?\s+from\s+)?['"]([^'"]+)['"]/);
    if (!match) return;
    const pkg = match[1];
    if (forbiddenFrameworks.some((fw) => pkg === fw || pkg.startsWith(`${fw}/`))) {
      reportError(file, idx + 1, `Forbidden UI/Framework Import in Headless Engine: "${pkg}"`);
    }
  });
}

// -------------------------------------------------------------
// CHECK 6: Tree-Shakeable Engine Inversion (Zero SeamGrid Tax)
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Tree-Shakeable Engine Inversion (Zero SeamGrid Tax)...${RESET}`);
const invertedShellFiles = [
  path.resolve(TOOLKIT_DIR, 'useWorkspaceState.ts'),
  path.resolve(TOOLKIT_DIR, 'PanelWrapper.tsx'),
  path.resolve(TOOLKIT_DIR, 'FloatingWindow.tsx'),
  path.resolve(TOOLKIT_DIR, 'PanelNestedContainer.tsx'),
  path.resolve(TOOLKIT_DIR, 'WorkspaceLayout.tsx'),
  path.resolve(ROOT_DIR, 'src/demos/shared-kit/AppFrame.tsx'),
  path.resolve(ROOT_DIR, 'src/demos/shared-kit/engines/classicIdeEngine.tsx'),
];
const forbiddenSeamTargets = new Set([
  'seamGrid',
  'seamZoneEngine',
  'seamRules',
  'seamProfiles',
  'workspaceEngine',
  'SeamGridRenderer',
  'seamEngineAdapter',
  'engine',
]);

for (const file of invertedShellFiles) {
  if (!fs.existsSync(file)) continue;
  const rawContent = fs.readFileSync(file, 'utf-8');
  const stripped = rawContent.replace(/\/\*[\s\S]*?\*\/|\/\/.*$/gm, '');
  const importRegex = /import\s+(?!type\b)[\s\S]*?from\s+['"]([^'"]+)['"]/g;
  let m: RegExpExecArray | null;
  while ((m = importRegex.exec(stripped)) !== null) {
    const importPath = m[1];
    const base = path.posix.basename(importPath.replace(/\\/g, '/'));
    if (forbiddenSeamTargets.has(base)) {
      const lineNum = rawContent.slice(0, m.index).split('\n').length;
      reportError(
        file,
        lineNum,
        `Illegal SeamGrid Runtime Import in Engine-Agnostic File: "${importPath}"`,
        'UI shells must use LayoutEngineAdapter (or `import type`) so unused engines tree-shake.'
      );
    }
  }
}

if (errorCount > 0) {
  console.error(`\n${RED}${BOLD}FAILED: Found ${errorCount} architectural guardrail violation(s)!${RESET}\n`);
  process.exit(1);
} else {
  console.log(`\n${GREEN}${BOLD}✔ ALL ARCHITECTURAL GUARDRAILS PASSED! (@awe/core, @awe/dom, @awe/react, @awe/svelte compliant)${RESET}\n`);
  process.exit(0);
}
