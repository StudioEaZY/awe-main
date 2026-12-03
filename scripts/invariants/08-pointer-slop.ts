import { it, suiteHeader, runIfDirect } from './harness';
import { getTouchSlop, hasExceededTouchSlop, getPointerType, isPrimaryPointer } from '../../src/toolkit/touchSlop';

export function runPointerSlopSuite() {
  suiteHeader(8, 'Pointer & Android Touch Slop Invariants');

  it('Resolves Android Touch Slop thresholds per pointerType (touch: 8px, pen: 4px, mouse: 2px)', () => {
    if (getTouchSlop('touch') !== 8) throw new Error(`Expected touch slop to be 8, got ${getTouchSlop('touch')}`);
    if (getTouchSlop('pen') !== 4) throw new Error(`Expected pen slop to be 4, got ${getTouchSlop('pen')}`);
    if (getTouchSlop('mouse') !== 2) throw new Error(`Expected mouse slop to be 2, got ${getTouchSlop('mouse')}`);
    if (getTouchSlop() !== 8) throw new Error(`Expected default slop to be 8, got ${getTouchSlop()}`);
  });

  it('Accurately checks Euclidean distance against touch slop threshold', () => {
    // Touch slop (8px): 5px wobble ignored, 8px/10px triggers drag
    if (hasExceededTouchSlop(3, 4, 'touch')) throw new Error('Distance of 5 should not exceed 8px touch slop');
    if (!hasExceededTouchSlop(6, 8, 'touch')) throw new Error('Distance of 10 should exceed 8px touch slop');
    if (!hasExceededTouchSlop(8, 0, 'touch')) throw new Error('Exact distance of 8 should exceed 8px touch slop');

    // Pen slop (4px): 3px ignored, 4px triggers drag
    if (hasExceededTouchSlop(2, 2, 'pen')) throw new Error('Distance of 2.82 should not exceed 4px pen slop');
    if (!hasExceededTouchSlop(3, 3, 'pen')) throw new Error('Distance of 4.24 should exceed 4px pen slop');

    // Mouse slop (2px): 1px ignored, 2px triggers drag
    if (hasExceededTouchSlop(1, 0, 'mouse')) throw new Error('1px mouse jitter should not exceed 2px slop');
    if (!hasExceededTouchSlop(2, 0, 'mouse')) throw new Error('2px mouse movement should exceed 2px slop');
  });

  it('Validates primary pointer interactions and resolves pointer types', () => {
    if (!isPrimaryPointer({ button: 0 } as any)) throw new Error('Button 0 should be primary pointer');
    if (isPrimaryPointer({ button: 2 } as any)) throw new Error('Button 2 (right click) must not be primary pointer');

    if (getPointerType({ pointerType: 'touch' } as any) !== 'touch') throw new Error('Failed to resolve touch pointerType');
    if (getPointerType({ pointerType: 'pen' } as any) !== 'pen') throw new Error('Failed to resolve pen pointerType');
    if (getPointerType({ pointerType: 'mouse' } as any) !== 'mouse') throw new Error('Failed to resolve mouse pointerType');
  });

  it('Enforces Desktop Mode parity: mouse, pen, and touch all trigger direct dock drag without arming', async () => {
    const { handleGripPointerDown } = await import('../../src/toolkit/PanelHeaders');
    const panel = { id: 'p1', title: 'Test' } as any;

    for (const pointerType of ['mouse', 'pen', 'touch'] as const) {
      let dockStarted = false;
      let moveStarted = false;
      let armCalled = false;

      const mockEvent = {
        stopPropagation: () => {},
        pointerType,
        clientX: 100,
        clientY: 100,
      } as any;

      handleGripPointerDown(
        mockEvent,
        panel,
        () => { dockStarted = true; },
        () => { moveStarted = true; },
        () => { armCalled = true; },
        false
      );

      if (!dockStarted) {
        throw new Error(`In desktop mode, ${pointerType} pointer on grip handle must initiate dock drag`);
      }
      if (moveStarted) {
        throw new Error(`In desktop mode, ${pointerType} pointer on grip handle must NOT fall back to move drag`);
      }
      if (armCalled) {
        throw new Error(`In desktop mode, ${pointerType} pointer on grip handle must NEVER arm docking`);
      }
    }
  });
}

runIfDirect(import.meta.url, runPointerSlopSuite);
