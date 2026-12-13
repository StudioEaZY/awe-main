import { Panel } from '../types';

export type StandardDockCancelReason =
  | 'escape'
  | 'right-click'
  | 'self-drop'
  | 'multi-touch'
  | 'window-blur';

export type DockCancelReason = StandardDockCancelReason | (string & {});

export interface DockCancellationContext {
  draggedPanel: Panel;
  originSnapshot: Panel;
  cancel: (reason: DockCancelReason) => void;
}

/**
 * A dock cancellation trigger is a factory function that sets up listeners when
 * a panel drag operation begins, and returns a cleanup function to tear them down
 * when the drag finishes or cancels.
 *
 * This provides the exact same first-class extensibility to custom developer triggers
 * (e.g. shake, gamepad, timer, custom keybindings, external webhooks) as core defaults.
 */
export type DockCancellationTrigger = (context: DockCancellationContext) => () => void;

export interface DockCancellationConfig {
  /**
   * Cancel when the user presses the Escape key.
   * @default true
   */
  cancelOnEscape?: boolean;

  /**
   * Cancel when the user right-clicks during a drag.
   * Also prevents the default browser context menu.
   * @default true
   */
  cancelOnRightClick?: boolean;

  /**
   * Cancel when the user drops the panel back onto its originating geometry.
   * @default true
   */
  cancelOnSelfDrop?: boolean;

  /**
   * Cancel when more than one touch point is active on the screen.
   * @default false
   */
  cancelOnMultiTouch?: boolean;

  /**
   * Cancel when the browser window loses focus.
   * @default true
   */
  cancelOnWindowBlur?: boolean;

  /**
   * Custom developer-provided cancellation triggers.
   * Each trigger receives the cancellation context and returns a teardown function.
   */
  customTriggers?: DockCancellationTrigger[];
}

// ============================================================================
// CORE FIRST-CLASS TRIGGERS
// ============================================================================

export const createEscapeKeyTrigger = (): DockCancellationTrigger => {
  return ({ cancel }) => {
    if (typeof window === 'undefined') return () => {};

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' || e.key === 'Esc') {
        e.preventDefault();
        e.stopPropagation();
        cancel('escape');
      }
    };

    window.addEventListener('keydown', handleKeyDown, true);
    return () => {
      window.removeEventListener('keydown', handleKeyDown, true);
    };
  };
};

export const createRightClickTrigger = (): DockCancellationTrigger => {
  return ({ cancel }) => {
    if (typeof window === 'undefined') return () => {};

    const handlePointerDown = (e: MouseEvent | PointerEvent) => {
      if (e.button === 2) {
        e.preventDefault();
        e.stopPropagation();
        cancel('right-click');
      }
    };

    const handleContextMenu = (e: MouseEvent) => {
      e.preventDefault();
      e.stopPropagation();
      cancel('right-click');
    };

    window.addEventListener('pointerdown', handlePointerDown, true);
    window.addEventListener('contextmenu', handleContextMenu, true);

    return () => {
      window.removeEventListener('pointerdown', handlePointerDown, true);
      window.removeEventListener('contextmenu', handleContextMenu, true);
    };
  };
};

export const createSelfDropTrigger = (): DockCancellationTrigger => {
  return ({ draggedPanel, cancel }) => {
    if (typeof window === 'undefined') return () => {};

    const handlePointerUp = (e: PointerEvent | MouseEvent) => {
      // Find all elements under pointer release
      const els = typeof document.elementsFromPoint === 'function'
        ? (document.elementsFromPoint(e.clientX, e.clientY) as HTMLElement[])
        : [document.elementFromPoint(e.clientX, e.clientY)].filter(Boolean) as HTMLElement[];

      if (els.length === 0) return;

      const peeled = draggedPanel.state?.peeledFrom as { containerId: string; tabId: string } | undefined;
      const peeledContainerId = peeled?.containerId;

      // 1. If released over a recognized spatial drop zone targeting another panel, do not cancel
      const targetDropZone = els.find((el) =>
        el.classList?.contains('spatial-drop-zone') || el.hasAttribute?.('data-zone-id') || el.hasAttribute?.('data-drop-zone')
      );
      if (targetDropZone) {
        const zonePanelId =
          targetDropZone.getAttribute('data-zone-id') ||
          targetDropZone.getAttribute('data-drop-zone') ||
          targetDropZone.dataset?.zoneId;
        if (zonePanelId && zonePanelId !== draggedPanel.id && zonePanelId !== peeledContainerId) {
          return; // Legitimate dock onto another panel
        }
        if (zonePanelId === draggedPanel.id || (peeledContainerId && zonePanelId === peeledContainerId)) {
          cancel('self-drop');
          return;
        }
      }

      // 2. Check if released over originating panel container or handle
      const originSelector = `[data-panel-id="${draggedPanel.id}"], [data-panel-body="${draggedPanel.id}"]${
        peeledContainerId ? `, [data-panel-id="${peeledContainerId}"], [data-panel-body="${peeledContainerId}"]` : ''
      }`;
      const originPanelElem = els.find((el) =>
        el.closest?.(originSelector)
      );
      if (originPanelElem) {
        cancel('self-drop');
      }
    };

    window.addEventListener('pointerup', handlePointerUp, { capture: true });
    window.addEventListener('mouseup', handlePointerUp, { capture: true });

    return () => {
      window.removeEventListener('pointerup', handlePointerUp, true);
      window.removeEventListener('mouseup', handlePointerUp, true);
    };
  };
};

export const createWindowBlurTrigger = (): DockCancellationTrigger => {
  return ({ cancel }) => {
    if (typeof window === 'undefined') return () => {};

    const handleBlur = () => {
      cancel('window-blur');
    };

    window.addEventListener('blur', handleBlur);
    return () => {
      window.removeEventListener('blur', handleBlur);
    };
  };
};

export const createMultiTouchTrigger = (): DockCancellationTrigger => {
  return ({ cancel }) => {
    if (typeof window === 'undefined') return () => {};

    const handleTouchStart = (e: TouchEvent) => {
      if (e.touches && e.touches.length > 1) {
        e.preventDefault();
        cancel('multi-touch');
      }
    };

    window.addEventListener('touchstart', handleTouchStart, { passive: false, capture: true });
    return () => {
      window.removeEventListener('touchstart', handleTouchStart, true);
    };
  };
};

/**
 * Compiles a list of active cancellation triggers based on configuration.
 */
export function resolveCancellationTriggers(
  config?: DockCancellationConfig
): DockCancellationTrigger[] {
  const triggers: DockCancellationTrigger[] = [];

  const cancelOnEscape = config?.cancelOnEscape ?? true;
  const cancelOnRightClick = config?.cancelOnRightClick ?? true;
  const cancelOnSelfDrop = config?.cancelOnSelfDrop ?? true;
  const cancelOnWindowBlur = config?.cancelOnWindowBlur ?? true;
  const cancelOnMultiTouch = config?.cancelOnMultiTouch ?? false;

  if (cancelOnEscape) {
    triggers.push(createEscapeKeyTrigger());
  }
  if (cancelOnRightClick) {
    triggers.push(createRightClickTrigger());
  }
  if (cancelOnSelfDrop) {
    triggers.push(createSelfDropTrigger());
  }
  if (cancelOnWindowBlur) {
    triggers.push(createWindowBlurTrigger());
  }
  if (cancelOnMultiTouch) {
    triggers.push(createMultiTouchTrigger());
  }

  if (config?.customTriggers && Array.isArray(config.customTriggers)) {
    triggers.push(...config.customTriggers);
  }

  return triggers;
}
