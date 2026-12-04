import fs from 'node:fs';
import path from 'node:path';

// ANSI terminal colors
const RED = '\x1b[31m';
const GREEN = '\x1b[32m';
const YELLOW = '\x1b[33m';
const CYAN = '\x1b[36m';
const BOLD = '\x1b[1m';
const RESET = '\x1b[0m';

const ROOT_DIR = process.cwd();
const TOOLKIT_DIR = path.resolve(ROOT_DIR, 'src/toolkit');
const EXTENDED_DIR = path.resolve(ROOT_DIR, 'src/toolkit-extended');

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
    } else if (extensions.some(ext => entry.name.endsWith(ext))) {
      files.push(fullPath);
    }
  }

  return files;
}

console.log(`${BOLD}====================================================${RESET}`);
console.log(`${BOLD}  AWE Architectural Integrity & Guardrail Verifier  ${RESET}`);
console.log(`${BOLD}====================================================${RESET}\n`);

// -------------------------------------------------------------
// CHECK 1: Toolkit Core Boundary Enforcement
// Rule: Core can NEVER import from Extended, Demos, Panels, or Root.
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Tier 1: Toolkit Core (/src/toolkit/)...${RESET}`);
const toolkitFiles = getAllFiles(TOOLKIT_DIR);

for (const file of toolkitFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');

  lines.forEach((lineText, idx) => {
    const lineNum = idx + 1;
    const trimmed = lineText.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;

    // Check imports and exports from
    const match = lineText.match(/(?:import|export)\s+(?:.*?\s+from\s+)?['"]([^'"]+)['"]/);
    if (!match) return;

    const importPath = match[1];

    // If it's a relative import, resolve it
    if (importPath.startsWith('.')) {
      const resolved = path.resolve(path.dirname(file), importPath);
      // Resolved path must stay within TOOLKIT_DIR (either as a file or folder)
      const relToToolkit = path.relative(TOOLKIT_DIR, resolved);
      if (relToToolkit.startsWith('..') && !relToToolkit.includes('node_modules')) {
        reportError(
          file,
          lineNum,
          `Illegal Core Outward Import: "${importPath}"`,
          `Toolkit Core (/src/toolkit/) is baremetal and can NEVER import outside itself. Target resolves to: ${relToToolkit}`
        );
      }
    } else {
      // Non-relative import: Must not alias to demos or extended
      if (importPath.includes('toolkit-extended') || importPath.includes('demos') || importPath.includes('panels')) {
        reportError(
          file,
          lineNum,
          `Illegal Core Outward Package Alias: "${importPath}"`,
          `Toolkit Core must not import from Extended, Demos, or Panels layers.`
        );
      }
    }

    // Zero-bloat rule: check for forbidden hardcoded demo types
    const forbiddenDomainKeywords = [
      "'photoshop'", '"photoshop"',
      "'quick-actions'", '"quick-actions"',
      "'engine-status'", '"engine-status"',
      "'state-inspector'", '"state-inspector"',
      "'viewport'", '"viewport"',
    ];

    for (const kw of forbiddenDomainKeywords) {
      // Exclude generic type annotations or comments
      if (lineText.includes(kw) && !file.endsWith('types.ts')) {
        reportError(
          file,
          lineNum,
          `Domain keyword leak in Core: ${kw}`,
          `Toolkit Core must remain domain-agnostic. No domain panel strings or presets allowed.`
        );
      }
    }
  });
}

// -------------------------------------------------------------
// CHECK 2: Toolkit Extended Boundary Enforcement
// Rule: Extended can import from Core, but NEVER from Demos or Panels.
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Tier 2: Toolkit Extended (/src/toolkit-extended/)...${RESET}`);
const extendedFiles = getAllFiles(EXTENDED_DIR);

for (const file of extendedFiles) {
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
      const relToExtended = path.relative(EXTENDED_DIR, resolved);
      const relToToolkit = path.relative(TOOLKIT_DIR, resolved);

      // Must be inside EXTENDED_DIR or TOOLKIT_DIR
      const isInsideExtended = !relToExtended.startsWith('..');
      const isInsideToolkit = !relToToolkit.startsWith('..');

      if (!isInsideExtended && !isInsideToolkit) {
        reportError(
          file,
          lineNum,
          `Illegal Extended Outward Import: "${importPath}"`,
          `Toolkit Extended can only import from itself or /src/toolkit/ (Core). It can NEVER import from /src/demos/, /src/panels/, or demo roots.`
        );
      }
    } else {
      if (importPath.includes('/demos/') || importPath.includes('/panels/')) {
        reportError(
          file,
          lineNum,
          `Illegal Extended Outward Package Alias: "${importPath}"`,
          `Toolkit Extended must not import from Demos or Panels layers.`
        );
      }
    }
  });
}

// -------------------------------------------------------------
// CHECK 3: Barrel Exports Presence
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Public Barrel Exports (/src/toolkit/index.ts & /src/toolkit-extended/index.ts)...${RESET}`);

const toolkitBarrel = path.join(TOOLKIT_DIR, 'index.ts');
const extendedBarrel = path.join(EXTENDED_DIR, 'index.ts');

if (!fs.existsSync(toolkitBarrel) || fs.readFileSync(toolkitBarrel, 'utf-8').trim().length === 0) {
  reportError(toolkitBarrel, 1, 'Missing or empty /src/toolkit/index.ts barrel export');
}

if (!fs.existsSync(extendedBarrel) || fs.readFileSync(extendedBarrel, 'utf-8').trim().length === 0) {
  reportError(extendedBarrel, 1, 'Missing or empty /src/toolkit-extended/index.ts barrel export');
}

// -------------------------------------------------------------
// CHECK 4: Isolation of /src/dev/ from Core & Extended
// Rule: Core and Extended must NEVER import from /src/dev/.
// The dev suite is a 1-stop shop isolated to App / demo roots.
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Core & Extended Isolation from /src/dev/...${RESET}`);

const allEngineFiles = [...toolkitFiles, ...extendedFiles];
for (const file of allEngineFiles) {
  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  lines.forEach((line, idx) => {
    if (
      line.includes('/dev') || 
      line.includes("from './dev'") || 
      line.includes("from '../dev'") ||
      line.includes('DevRoot') || 
      line.includes('DevPill') || 
      line.includes('DevHubModal') || 
      line.includes('DocsViewer')
    ) {
      reportError(
        file,
        idx + 1,
        'Illegal Dev Tooling Import in Engine Layer',
        'Utilities in /src/dev/ are isolated to the development hub and must NEVER be imported into /src/toolkit/ or /src/toolkit-extended/.'
      );
    }
  });
}

// -------------------------------------------------------------
// CHECK 5: Production Isolation from Labs
// Rule: Production runtime in Core and Extended must NEVER import from labs/.
// Lab & learning tools are isolated to /src/toolkit-extended/labs/ and dev/demo callers.
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Production Isolation from /src/toolkit-extended/labs/...${RESET}`);
const LABS_DIR = path.resolve(EXTENDED_DIR, 'labs');

for (const file of allEngineFiles) {
  // Allow files inside labs itself to import within labs, and allow index.ts to export labs namespace
  if (file.startsWith(LABS_DIR) || file === extendedBarrel) continue;

  const content = fs.readFileSync(file, 'utf-8');
  const lines = content.split('\n');
  lines.forEach((lineText, idx) => {
    const trimmed = lineText.trim();
    if (trimmed.startsWith('//') || trimmed.startsWith('/*')) return;
    if (
      lineText.includes('/labs') || 
      lineText.includes('./labs') || 
      lineText.includes('../labs') ||
      lineText.includes('/lab_learn') || 
      lineText.includes('./lab_learn') || 
      lineText.includes('../lab_learn')
    ) {
      reportError(
        file,
        idx + 1,
        'Illegal Labs Import in Production Engine Layer',
        'Production components in /src/toolkit/ and /src/toolkit-extended/ must NEVER import from labs. ' +
        'Lab tools are strictly opt-in for demos, testing, and dev tools.'
      );
    }
  });
}

// -------------------------------------------------------------
// CHECK 6: Headless Engine Purity (/src/toolkit/engine/)
// Rule: src/toolkit/engine/ must remain 100% framework-agnostic (zero React, Zustand, Lucide, Motion).
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Headless Engine Purity (/src/toolkit/engine/)...${RESET}`);
const ENGINE_DIR = path.resolve(TOOLKIT_DIR, 'engine');
const engineFiles = getAllFiles(ENGINE_DIR, ['.ts', '.tsx']);
const forbiddenFrameworks = ['react', 'react-dom', 'zustand', 'lucide-react', 'motion', 'framer-motion'];

for (const file of engineFiles) {
  if (file.endsWith('.tsx')) {
    reportError(
      file,
      1,
      'Forbidden .tsx File in Headless Engine',
      'src/toolkit/engine/ must contain pure TypeScript (.ts) only with zero JSX/React components.'
    );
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
      reportError(
        file,
        idx + 1,
        `Forbidden UI/Framework Import in Headless Engine: "${pkg}"`,
        'src/toolkit/engine/ must remain strictly framework-agnostic.'
      );
    }
  });
}

// -------------------------------------------------------------
// CHECK 7: Tree-Shakeable Engine Inversion (Zero SeamGrid Tax)
// Rule: Core/Extended UI shells & standalone custom engines must NOT import SeamGrid at runtime.
// -------------------------------------------------------------
console.log(`${CYAN}==> Checking Tree-Shakeable Engine Inversion (Zero SeamGrid Tax)...${RESET}`);
const invertedShellFiles = [
  path.resolve(TOOLKIT_DIR, 'useWorkspaceState.ts'),
  path.resolve(TOOLKIT_DIR, 'PanelWrapper.tsx'),
  path.resolve(TOOLKIT_DIR, 'FloatingWindow.tsx'),
  path.resolve(TOOLKIT_DIR, 'PanelNestedContainer.tsx'),
  path.resolve(TOOLKIT_DIR, 'WorkspaceLayout.tsx'),
  path.resolve(EXTENDED_DIR, 'AppFrame.tsx'),
  path.resolve(EXTENDED_DIR, 'engines', 'classicIdeEngine.tsx'),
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
        'UI shells and standalone engines must use LayoutEngineAdapter (or `import type`) so unused engines tree-shake completely.'
      );
    }
  }
}

// -------------------------------------------------------------
// Summary
// -------------------------------------------------------------
if (errorCount > 0) {
  console.error(`\n${RED}${BOLD}FAILED: Found ${errorCount} architectural guardrail violation(s)!${RESET}`);
  console.error(`${YELLOW}Fix the violations above according to AGENTS.md before proceeding.${RESET}\n`);
  process.exit(1);
} else {
  console.log(`\n${GREEN}${BOLD}✔ ALL ARCHITECTURAL GUARDRAILS PASSED! (Core & Extended fully compliant)${RESET}\n`);
  process.exit(0);
}
