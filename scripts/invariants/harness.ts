// ANSI terminal colors
export const RED = '\x1b[31m';
export const GREEN = '\x1b[32m';
export const CYAN = '\x1b[36m';
export const YELLOW = '\x1b[33m';
export const BOLD = '\x1b[1m';
export const RESET = '\x1b[0m';

let passed = 0;
let failed = 0;

export function it(name: string, fn: () => void | Promise<void>) {
  try {
    const result = fn();
    if (result && typeof (result as any).then === 'function') {
      return (result as Promise<void>)
        .then(() => {
          console.log(`  ${GREEN}✔${RESET} ${name}`);
          passed++;
        })
        .catch((err: any) => {
          console.error(`  ${RED}✖${RESET} ${BOLD}${name}${RESET}`);
          console.error(`    ${RED}${err?.message || err}${RESET}`);
          failed++;
        });
    }
    console.log(`  ${GREEN}✔${RESET} ${name}`);
    passed++;
  } catch (err: any) {
    console.error(`  ${RED}✖${RESET} ${BOLD}${name}${RESET}`);
    console.error(`    ${RED}${err?.message || err}${RESET}`);
    failed++;
  }
}

export function expectThrow(fn: () => void, errorType: any = Error) {
  let threw = false;
  try {
    fn();
  } catch (err: any) {
    threw = true;
    if (!(err instanceof errorType)) {
      throw new Error(`Expected ${errorType.name} but received ${err.constructor.name}: ${err.message}`);
    }
  }
  if (!threw) {
    throw new Error(`Expected function to throw ${errorType.name}, but it succeeded without error.`);
  }
}

export function suiteHeader(suiteNumber: number | string, name: string) {
  console.log(`\n${CYAN}==> Testing Suite ${suiteNumber}: ${name}...${RESET}`);
}

export function getStats() {
  return { passed, failed };
}

export function resetStats() {
  passed = 0;
  failed = 0;
}

export function printSummaryAndExit(title = 'AWE ENGINE INVARIANT TESTS') {
  console.log(`\n${BOLD}====================================================${RESET}`);
  if (failed > 0) {
    console.error(`${RED}${BOLD}FAILED: ${failed} invariant test(s) failed! (${passed} passed)${RESET}\n`);
    process.exit(1);
  } else {
    console.log(`${GREEN}${BOLD}✔ ALL ${passed} ${title} PASSED!${RESET}\n`);
    process.exit(0);
  }
}

export function runIfDirect(fileUrlOrPath: string, runner: () => void | Promise<void>) {
  const currentScript = process.argv[1] || '';
  const normalizedTarget = fileUrlOrPath.replace(/^file:\/\//, '');
  if (currentScript.includes(normalizedTarget) || normalizedTarget.includes(currentScript)) {
    const result = runner();
    if (result && typeof (result as any).then === 'function') {
      (result as Promise<void>).then(() => printSummaryAndExit());
    } else {
      printSummaryAndExit();
    }
  }
}
