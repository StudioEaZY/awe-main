/**
 * AWE Engine Invariant & Contract Test Runner
 *
 * Orchestrates modular domain suites from scripts/invariants/:
 *  01 - Panel Invariants & Roles
 *  02 - EventBus & Spatial Tracker
 *  03 - Panel Registry & Slot Model
 *  04 - Command Registry 2.0 Invariants
 *  05 - Panel Handle Grip Invariants
 *  06 - TabManager & Stacking Invariants
 *  07 - 1-in-Core + 5-in-Extended Zoning Architecture
 *  08 - Pointer & Android Touch Slop Invariants
 *  09 - Cross-Pointer Dock Cancellation Invariants
 *  10 - Workspace Persistence Layer Invariants
 *  11 - Independent Window Popout & Cross-Window IPC
 *  12 - Platform & OS Adaptive Engine Invariants
 *  13 - Circle Radial Panel Invariants
 *  14 - Tab Undock Variant Preservation & Grip Isolation
 *
 * Each suite can also be run independently:
 *   npx tsx scripts/invariants/01-panel-roles.ts
 */

import { BOLD, RESET, printSummaryAndExit } from './invariants/harness';
import {
  runPanelRolesSuite,
  runSpatialGeometrySuite,
  runPanelRegistrySuite,
  runCommandRegistrySuite,
  runPanelGripsSuite,
  runTabManagerSuite,
  runZoningSuite,
  runPointerSlopSuite,
  runDockCancellationSuite,
  runPersistenceSuite,
  runPopoutIpcSuite,
  runPlatformSuite,
  runCirclePanelSuite,
  runTabVariantsSuite,
  runDockIntegritySuite,
  runCollapseEngineSuite,
  runControlOwnershipSuite,
  runLeafAnimationsSuite,
  runSeamGridMathSuite,
  runSeamZonesAndSerializationSuite,
  runLifetimeAndDeferredResizeSuite,
  runSeamProfilesAndRulesSuite,
  runV2ArchitectureSuite,
  runLeanCoreAndDomSuite,
} from './invariants';

console.log(`${BOLD}====================================================${RESET}`);
console.log(`${BOLD}  AWE Engine Invariant & Contract Test Suite        ${RESET}`);
console.log(`${BOLD}====================================================${RESET}`);

async function main() {
  // Run all modular suites
  runPanelRolesSuite();
  runSpatialGeometrySuite();
  runPanelRegistrySuite();
  runCommandRegistrySuite();
  runPanelGripsSuite();
  runTabManagerSuite();
  runZoningSuite();
  runPointerSlopSuite();
  runDockCancellationSuite();
  runPersistenceSuite();
  runPopoutIpcSuite();
  runPlatformSuite();
  runCirclePanelSuite();
  runTabVariantsSuite();
  runDockIntegritySuite();
  runCollapseEngineSuite();
  runControlOwnershipSuite();
  runLeafAnimationsSuite();
  runSeamGridMathSuite();
  runSeamZonesAndSerializationSuite();
  runLifetimeAndDeferredResizeSuite();
  runSeamProfilesAndRulesSuite();
  runV2ArchitectureSuite();
  await runLeanCoreAndDomSuite();

  // Print summary and exit with status code
  printSummaryAndExit('ENGINE INVARIANT TESTS');
}

void main();
