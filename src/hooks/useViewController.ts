import { useState, useCallback } from 'react';

export type DemoId = 'demo1' | 'demo3';

export interface ViewControllerState {
  activeDemo: DemoId;
}

export interface ViewControllerActions {
  switchDemo: (demoId: string) => void;
}

export function useViewController(): [ViewControllerState, ViewControllerActions] {
  const [activeDemo, setActiveDemo] = useState<DemoId>(() => {
    if (typeof window === 'undefined') return 'demo3';
    const saved = localStorage.getItem('AWE_ACTIVE_DEMO');
    if (saved === 'demo1' || saved === 'demo3') {
      return saved;
    }
    // EaZY Zoning is the default layout experience under active refinement
    return 'demo3';
  });

  const switchDemo = useCallback((demoId: string) => {
    const validId: DemoId = demoId === 'demo1' ? 'demo1' : 'demo3';

    // Google-led API: Scoped View Transitions with fallback
    if (typeof document !== 'undefined' && 'startViewTransition' in document) {
      (document as any).startViewTransition(() => {
        setActiveDemo(validId);
        localStorage.setItem('AWE_ACTIVE_DEMO', validId);
      });
    } else {
      setActiveDemo(validId);
      localStorage.setItem('AWE_ACTIVE_DEMO', validId);
    }
  }, []);

  return [{ activeDemo }, { switchDemo }];
}
