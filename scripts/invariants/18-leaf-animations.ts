import { it, suiteHeader, runIfDirect } from './harness';
import { 
  globalAnimationController, 
  AnimationController, 
  SPEED_DURATIONS, 
  EASING_PRESETS 
} from '../../src/toolkit-extended/animations';

export function runLeafAnimationsSuite() {
  suiteHeader(18, 'AWE Leaf Transitions & Spatial Animation Engine Invariants');

  it('Resolves predefined speed durations for all 4 presets (instant, snappy, smooth, relaxed)', () => {
    const ctrl = new AnimationController();
    
    ctrl.setSpeed('instant');
    if (ctrl.getEffectiveDurationMs() !== 0) {
      throw new Error(`Expected instant duration to be 0ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }

    ctrl.setSpeed('snappy');
    if (ctrl.getEffectiveDurationMs() !== SPEED_DURATIONS.snappy) {
      throw new Error(`Expected snappy duration to be ${SPEED_DURATIONS.snappy}ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }

    ctrl.setSpeed('smooth');
    if (ctrl.getEffectiveDurationMs() !== SPEED_DURATIONS.smooth) {
      throw new Error(`Expected smooth duration to be ${SPEED_DURATIONS.smooth}ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }

    ctrl.setSpeed('relaxed');
    if (ctrl.getEffectiveDurationMs() !== SPEED_DURATIONS.relaxed) {
      throw new Error(`Expected relaxed duration to be ${SPEED_DURATIONS.relaxed}ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }
  });

  it('Resolves predefined easing presets and allows custom cubic-bezier strings', () => {
    const ctrl = new AnimationController();

    ctrl.setEasing('standard');
    if (ctrl.getEffectiveEasing() !== EASING_PRESETS.standard) {
      throw new Error(`Expected standard easing to be ${EASING_PRESETS.standard}, got ${ctrl.getEffectiveEasing()}`);
    }

    ctrl.setEasing('spring');
    if (ctrl.getEffectiveEasing() !== EASING_PRESETS.spring) {
      throw new Error(`Expected spring easing to be ${EASING_PRESETS.spring}, got ${ctrl.getEffectiveEasing()}`);
    }

    const customCurve = 'cubic-bezier(0.4, 0, 0.2, 1)';
    ctrl.setEasing(customCurve);
    if (ctrl.getEffectiveEasing() !== customCurve) {
      throw new Error(`Expected custom easing to be ${customCurve}, got ${ctrl.getEffectiveEasing()}`);
    }
  });

  it('Returns 0ms duration when animations are globally disabled', () => {
    const ctrl = new AnimationController();
    ctrl.setSpeed('smooth');
    ctrl.setEnabled(false);

    if (ctrl.getEffectiveDurationMs() !== 0) {
      throw new Error(`Expected disabled animations to return 0ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }

    ctrl.setEnabled(true);
    if (ctrl.getEffectiveDurationMs() !== SPEED_DURATIONS.smooth) {
      throw new Error(`Expected re-enabled animations to return ${SPEED_DURATIONS.smooth}ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }
  });

  it('Supports custom millisecond durations and overrides preset when provided', () => {
    const ctrl = new AnimationController();
    ctrl.setConfig({ speed: 'smooth', customDurationMs: 420 });

    if (ctrl.getEffectiveDurationMs() !== 420) {
      throw new Error(`Expected custom duration to return 420ms, got ${ctrl.getEffectiveDurationMs()}ms`);
    }

    ctrl.setConfig({ customDurationMs: undefined });
    if (ctrl.getEffectiveDurationMs() !== SPEED_DURATIONS.smooth) {
      throw new Error(`Expected fallback to preset smooth duration, got ${ctrl.getEffectiveDurationMs()}ms`);
    }
  });

  it('Notifies subscribers on configuration changes and supports unsubscription', () => {
    const ctrl = new AnimationController();
    const events: any[] = [];

    const unsubscribe = ctrl.subscribe((cfg) => {
      events.push(cfg);
    });

    ctrl.setSpeed('snappy');
    ctrl.setEasing('spring');

    if (events.length !== 2) {
      throw new Error(`Expected 2 events from subscriber, got ${events.length}`);
    }
    if (events[0].speed !== 'snappy') {
      throw new Error(`Expected first event speed snappy, got ${events[0].speed}`);
    }
    if (events[1].easing !== 'spring') {
      throw new Error(`Expected second event easing spring, got ${events[1].easing}`);
    }

    unsubscribe();
    ctrl.setSpeed('relaxed');

    if (events.length !== 2) {
      throw new Error('Expected no further notifications after unsubscription');
    }
  });
}

runIfDirect('18-leaf-animations', runLeafAnimationsSuite);
