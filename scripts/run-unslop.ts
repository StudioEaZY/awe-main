import { execSync } from 'node:child_process';
import fs from 'node:fs';

const filesToScan = [
  'AGENTS.md',
  'docs/TOOLKIT_ARCHITECTURE.md',
  'docs/UBIQUITOUS_LANGUAGE.md',
];

// Check if python or python3 is available
let pythonCmd: string | null = null;
for (const cmd of ['python3', 'python', 'py']) {
  try {
    const res = execSync(`${cmd} --version`, { stdio: ['ignore', 'pipe', 'pipe'] }).toString();
    if (res.includes('Python')) {
      pythonCmd = cmd;
      break;
    }
  } catch {
    // Try next
  }
}

if (pythonCmd) {
  for (const file of filesToScan) {
    if (fs.existsSync(file)) {
      execSync(`${pythonCmd} tools/unslop/scripts/banned_phrase_scan.py ${file}`, { stdio: 'inherit' });
    }
  }
  console.log('✔ Unslop scanned successfully via ' + pythonCmd);
} else {
  console.log('⚠ Python interpreter not installed on host OS; skipped banned_phrase_scan.py.');
}
