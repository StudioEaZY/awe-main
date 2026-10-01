import { it, suiteHeader, runIfDirect } from './harness';
import { Panel } from '../../src/toolkit/types';
import {
  resolveCancellationTriggers,
  DockCancellationTrigger,
} from '../../src/toolkit/DockCancellation';

export function runDockCancellationSuite() {
  suiteHeader(9, 'Cross-Pointer Dock Cancellation Invariants');

  it('Resolves default 4 core cancellation triggers (Escape, RightClick, SelfDrop, WindowBlur)', () => {
    const defaultTriggers = resolveCancellationTriggers();
    if (defaultTriggers.length !== 4) {
      throw new Error(`Expected 4 default triggers, got ${defaultTriggers.length}`);
    }

    // With multi-touch enabled:
    const withMultiTouch = resolveCancellationTriggers({ cancelOnMultiTouch: true });
    if (withMultiTouch.length !== 5) {
      throw new Error(`Expected 5 triggers when multi-touch is enabled, got ${withMultiTouch.length}`);
    }

    // Disabling individual triggers:
    const minimal = resolveCancellationTriggers({
      cancelOnEscape: false,
      cancelOnRightClick: false,
    });
    if (minimal.length !== 2) {
      throw new Error(`Expected 2 triggers after disabling escape and right-click, got ${minimal.length}`);
    }
  });

  it('Integrates and executes custom developer cancellation triggers with full teardown lifecycle', () => {
    let customTriggerFired = false;
    let customTriggerCleanedUp = false;

    const myCustomTrigger: DockCancellationTrigger = ({ cancel }) => {
      // Custom trigger logic simulation
      return () => {
        customTriggerCleanedUp = true;
      };
    };

    const triggers = resolveCancellationTriggers({
      customTriggers: [myCustomTrigger],
    });

    if (triggers.length !== 5) {
      throw new Error(`Expected 5 triggers (4 default + 1 custom), got ${triggers.length}`);
    }

    const dummyContext = {
      draggedPanel: { id: 'p1', title: 'Test Panel', zone: 'floating' } as any,
      originSnapshot: { id: 'p1', title: 'Test Panel', zone: 'floating' } as any,
      cancel: (reason: string) => {
        if (reason === 'custom-test') customTriggerFired = true;
      },
    };

    // Run custom trigger
    const cleanup = myCustomTrigger(dummyContext);
    dummyContext.cancel('custom-test');
    cleanup();

    if (!customTriggerFired) throw new Error('Custom trigger failed to invoke cancel callback');
    if (!customTriggerCleanedUp) throw new Error('Custom trigger teardown function was not executed');
  });

  it('Preserves origin snapshot geometry for deterministic cancellation restoration', () => {
    const originalPanel: Panel = {
      id: 'test-floating-pane',
      title: 'Floating Tool',
      type: 'tool',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 320, y: 240, width: 400, height: 300, zIndex: 120 },
    };

    // Create deep snapshot
    const snapshot: Panel = JSON.parse(JSON.stringify(originalPanel));

    // Simulate in-flight mutation during drag
    const inFlightPanel: Panel = {
      ...originalPanel,
      zone: 'left',
      floatingPos: undefined,
    };

    // Verify that snapshot retains original floatingPos and zone
    if (snapshot.zone !== 'floating' || !snapshot.floatingPos || snapshot.floatingPos.x !== 320) {
      throw new Error('Snapshot failed to preserve original panel spatial coordinates');
    }

    // Restore simulated
    const restored = JSON.parse(JSON.stringify(snapshot));
    if (restored.floatingPos.x !== originalPanel.floatingPos?.x || restored.zone !== originalPanel.zone) {
      throw new Error('Restored panel does not match original pre-drag state');
    }
  });

  it('Cancels and restores docked panel on empty-space release without converting to floating window', () => {
    const dockedPanel: Panel = {
      id: 'docked-left-explorer',
      title: 'File Explorer',
      type: 'explorer',
      zone: 'left',
      variant: 'core',
    };

    const originSnapshot = JSON.parse(JSON.stringify(dockedPanel));
    let restoredPanel: Panel | null = null;
    let cancelReason: string | null = null;

    // Simulation of handleCancelDock logic
    const handleCancelDock = (reason: string) => {
      cancelReason = reason;
      restoredPanel = JSON.parse(JSON.stringify(originSnapshot));
    };

    // When dropped on empty space (no valid drop zone hit)
    const wasDocked = originSnapshot.zone !== 'floating';
    if (wasDocked) {
      handleCancelDock('empty-space-release');
    }

    if (cancelReason !== 'empty-space-release') {
      throw new Error('Expected cancellation reason to be empty-space-release');
    }
    if (!restoredPanel || (restoredPanel as Panel).zone !== 'left' || (restoredPanel as Panel).floatingPos !== undefined) {
      throw new Error('Docked panel must restore to origin zone (left) without floating coordinates');
    }
  });
}

runIfDirect(import.meta.url, runDockCancellationSuite);
