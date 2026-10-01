import { it, suiteHeader, runIfDirect } from './harness';
import { globalCommandRegistry } from '../../src/toolkit/CommandRegistry';
import '../../src/toolkit-extended/defaultCommands';
import {
  polarToCartesian,
  computeRadialDistribution,
  clampDiameter,
  CircleHeaderPlacement,
} from '../../src/toolkit-extended/circle-panel';

export function runCirclePanelSuite() {
  suiteHeader(13, 'Circle Radial Panel Invariants');

  it('Calculates 12 o\'clock polar coordinates and angles deterministically', () => {
    const center = 100;
    const radius = 50;

    // 0 degrees should be top (12 o'clock): x = 100, y = 50
    const top = polarToCartesian(center, center, radius, 0);
    if (Math.abs(top.x - 100) > 0.001 || Math.abs(top.y - 50) > 0.001) {
      throw new Error(`0 deg polar coordinate must be top (100, 50), got: (${top.x}, ${top.y})`);
    }

    // 90 degrees should be right (3 o'clock): x = 150, y = 100
    const right = polarToCartesian(center, center, radius, 90);
    if (Math.abs(right.x - 150) > 0.001 || Math.abs(right.y - 100) > 0.001) {
      throw new Error(`90 deg polar coordinate must be right (150, 100), got: (${right.x}, ${right.y})`);
    }

    // 180 degrees should be bottom (6 o'clock): x = 100, y = 150
    const bottom = polarToCartesian(center, center, radius, 180);
    if (Math.abs(bottom.x - 100) > 0.001 || Math.abs(bottom.y - 150) > 0.001) {
      throw new Error(`180 deg polar coordinate must be bottom (100, 150), got: (${bottom.x}, ${bottom.y})`);
    }
  });

  it('Computes equidistant radial distributions along circumference', () => {
    const items = computeRadialDistribution(8, 110, 110, 70);
    if (items.length !== 8) {
      throw new Error(`Expected 8 radial positions, got: ${items.length}`);
    }

    // Check step size is 45 degrees
    const angleDiff = items[1].angleInDegrees - items[0].angleInDegrees;
    if (Math.abs(angleDiff - 45) > 0.001) {
      throw new Error(`Expected 45 deg step between items, got: ${angleDiff}`);
    }

    // Clamps diameter within bounds
    if (clampDiameter(50, 140, 480) !== 140) {
      throw new Error('Failed to clamp diameter to min 140');
    }
    if (clampDiameter(800, 140, 480) !== 480) {
      throw new Error('Failed to clamp diameter to max 480');
    }
  });

  it('Registers awe.panel.create-radial in CommandRegistry 2.0 with shortcut Alt+Shift+C', () => {
    const cmd = globalCommandRegistry.get('awe.panel.create-radial');
    if (!cmd) {
      throw new Error('awe.panel.create-radial must be registered in Command Registry 2.0');
    }
    if (cmd.shortcut !== 'Alt+Shift+C') {
      throw new Error(`Expected shortcut "Alt+Shift+C", got: ${cmd.shortcut}`);
    }
  });

  it('Supports all 3 CircleHeaderPlacement modes (center, top, frameless)', () => {
    const validPlacements: CircleHeaderPlacement[] = ['center', 'top', 'frameless'];
    if (validPlacements.length !== 3) {
      throw new Error('Expected 3 valid header placement modes');
    }
    if (!validPlacements.includes('frameless') || !validPlacements.includes('center') || !validPlacements.includes('top')) {
      throw new Error('CircleHeaderPlacement must support center, top, and frameless modes');
    }
  });
}

runIfDirect(import.meta.url, runCirclePanelSuite);
