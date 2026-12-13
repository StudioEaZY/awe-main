import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { Panel } from '../../../toolkit/types';
import { globalCommandRegistry } from '../../../toolkit/CommandRegistry';
import { LayoutEngineAdapter } from '../../../toolkit/engine/layoutEngineAdapter';
import {
  BodyChangePayload,
  WorkspaceHistoryAdapter,
  WorkspaceHistorySnapshot,
} from './WorkspaceHistoryAdapter';
import {
  BoundaryPromptState,
  HistoryStreamAdapter,
  InterleavedHistoryCoordinator,
  InterleavedRedoResult,
  InterleavedUndoResult,
} from './InterleavedHistoryCoordinator';
import { HistoryTransaction } from './TransactionHistoryStore';

const WorkspaceHistoryContext = createContext<WorkspaceHistoryAdapter | null>(null);

export interface WorkspaceHistoryProviderProps {
  adapter: WorkspaceHistoryAdapter | null;
  children: React.ReactNode;
}

export function WorkspaceHistoryProvider({
  adapter,
  children,
}: WorkspaceHistoryProviderProps) {
  return (
    <WorkspaceHistoryContext.Provider value={adapter}>
      {children}
    </WorkspaceHistoryContext.Provider>
  );
}

let hasWarnedDefaultUndoShortcuts = false;

export interface UseWorkspaceHistoryOptions {
  /** Zero-Cost Opt-Out: set false to attach zero listeners and allocate no undo snapshots. */
  enabled?: boolean;
  /** Maximum undo stack depth (default: 100). */
  maxDepth?: number;
  /** Active shortcut string bound to `awe.history.undo` (default: `'Ctrl+Z'`). Pass `''` to leave unbound. */
  undoShortcut?: string;
  /** Active shortcut string bound to `awe.history.redo` (default: `'Ctrl+Shift+Z'`). Pass `''` to leave unbound. */
  redoShortcut?: string;
  /** Optional host document undo/redo adapter piped into the unified interleaved timeline. */
  documentAdapter?: HistoryStreamAdapter | null;
  /** Warning session window in ms (default: 15000ms). */
  sessionTimeoutMs?: number;
  panels: Panel[];
  containerLayouts: Record<string, unknown>;
  setPanels: (panels: Panel[]) => void;
  layoutEngine: LayoutEngineAdapter;
  /** Active drag/resize indicator from workspace state (e.g. `Boolean(draggedPanel || resizingZone)`). */
  isGestureActive?: boolean;
  /** Human-readable label recorded when the active gesture commits. */
  gestureLabel?: string;
}

export interface UseWorkspaceHistoryReturn {
  adapter: WorkspaceHistoryAdapter;
  coordinator: InterleavedHistoryCoordinator;
  boundaryPrompt: BoundaryPromptState | null;
  canUndo: boolean;
  canRedo: boolean;
  undoCount: number;
  redoCount: number;
  undoShortcut: string;
  redoShortcut: string;
  undo: (options?: { readonly enterLayout?: boolean }) => InterleavedUndoResult;
  redo: () => InterleavedRedoResult;
  enterLayoutUndo: () => InterleavedUndoResult;
  dismissBoundaryPrompt: () => void;
  recordDocumentChange: () => void;
  clear: () => void;
  recordBodyChange: <T>(payload: BodyChangePayload<T>) => void;
}

/**
 * Opt-in React hook managing structural workspace undo/redo with continuous
 * drag/resize gesture coalescing and Zero-Cost Opt-Out when `enabled === false`.
 */
export function useWorkspaceHistory({
  enabled = true,
  maxDepth = 100,
  undoShortcut = 'Ctrl+Z',
  redoShortcut = 'Ctrl+Shift+Z',
  documentAdapter = null,
  sessionTimeoutMs = 15_000,
  panels,
  containerLayouts,
  setPanels,
  layoutEngine,
  isGestureActive = false,
  gestureLabel = 'Workspace Layout Change',
}: UseWorkspaceHistoryOptions): UseWorkspaceHistoryReturn {
  const latestSnapshotRef = useRef<WorkspaceHistorySnapshot>({
    panels,
    containerLayouts,
  });
  latestSnapshotRef.current = { panels, containerLayouts };

  const setPanelsRef = useRef(setPanels);
  setPanelsRef.current = setPanels;

  const layoutEngineRef = useRef(layoutEngine);
  layoutEngineRef.current = layoutEngine;

  const adapter = useMemo(
    () =>
      new WorkspaceHistoryAdapter({
        enabled,
        maxDepth,
      }),
    [enabled, maxDepth],
  );

  const coordinator = useMemo(
    () =>
      new InterleavedHistoryCoordinator({
        layoutAdapter: {
          canUndo: () => adapter.canUndo(),
          canRedo: () => adapter.canRedo(),
          undo: () => {
            adapter.undo();
          },
          redo: () => {
            adapter.redo();
          },
        },
        documentAdapter,
        sessionTimeoutMs,
      }),
    [adapter, sessionTimeoutMs],
  );

  coordinator.setDocumentAdapter(documentAdapter);

  // Bind live restoration & capture callbacks whenever adapter is active
  if (enabled) {
    adapter.setCallbacks({
      applySnapshot: (snapshot) => {
        setPanelsRef.current(snapshot.panels);
        layoutEngineRef.current.reset(snapshot.panels, snapshot.containerLayouts);
      },
      captureSnapshot: () => latestSnapshotRef.current,
    });
  }

  const [, setRevision] = useState(0);
  const hasSeededRef = useRef(false);
  const prevGestureActiveRef = useRef(false);
  const domGestureActiveRef = useRef(false);
  const commitFrameRef = useRef<number | null>(null);
  const lastLayoutUndoCountRef = useRef(0);

  useEffect(() => {
    if (!enabled) return;
    const isDev = Boolean((import.meta as any).env?.DEV);
    if (
      isDev &&
      !documentAdapter &&
      !hasWarnedDefaultUndoShortcuts &&
      (undoShortcut === 'Ctrl+Z' || redoShortcut === 'Ctrl+Shift+Z')
    ) {
      hasWarnedDefaultUndoShortcuts = true;
      console.warn(
        '[AWE] Workspace Undo/Redo is bound to Ctrl+Z / Ctrl+Shift+Z without a host `documentAdapter`. ' +
          'Pipe your document undo stack via `useWorkspaceHistory({ documentAdapter })` for unified interleaved undo with boundary prompts, ' +
          'or rebind via `undoShortcut` / `redoShortcut`, or disable with `history: false`.'
      );
    }
    if (globalCommandRegistry.get('awe.history.undo')) {
      globalCommandRegistry.assignShortcut('awe.history.undo', undoShortcut);
    }
    if (globalCommandRegistry.get('awe.history.redo')) {
      globalCommandRegistry.assignShortcut('awe.history.redo', redoShortcut);
    }
  }, [enabled, documentAdapter, undoShortcut, redoShortcut]);

  useEffect(() => {
    if (!enabled) return;
    const unsubAdapter = adapter.subscribe(() => {
      const nextCount = adapter.getUndoStack().length;
      if (!adapter.isApplyingHistory() && nextCount > lastLayoutUndoCountRef.current) {
        const delta = nextCount - lastLayoutUndoCountRef.current;
        for (let i = 0; i < delta; i++) {
          coordinator.recordLayoutChange();
        }
      }
      lastLayoutUndoCountRef.current = nextCount;
      setRevision((r) => r + 1);
    });
    const unsubCoordinator = coordinator.subscribe(() => setRevision((r) => r + 1));
    return () => {
      unsubAdapter();
      unsubCoordinator();
    };
  }, [enabled, adapter, coordinator]);

  // Reset seed tracking if adapter instance changes
  useEffect(() => {
    hasSeededRef.current = false;
    prevGestureActiveRef.current = false;
    domGestureActiveRef.current = false;
  }, [adapter]);

  // Coalesce DOM-driven gestures (FloatingWindow drag/resize) that mutate
  // `document.documentElement.dataset.aweDragging` / `dataset.aweResizing`
  useEffect(() => {
    if (!enabled || typeof document === 'undefined' || typeof MutationObserver === 'undefined') {
      return;
    }

    const root = document.documentElement;
    const evaluateDomGesture = () => {
      const isDomActive =
        root.dataset.aweDragging === 'true' || root.dataset.aweResizing === 'true';

      if (isDomActive && !domGestureActiveRef.current) {
        domGestureActiveRef.current = true;
        if (commitFrameRef.current !== null && typeof cancelAnimationFrame === 'function') {
          cancelAnimationFrame(commitFrameRef.current);
          commitFrameRef.current = null;
        }
        const label =
          root.dataset.aweDragging === 'true'
            ? 'Move Floating Window'
            : 'Resize Window / Track';
        adapter.beginGesture(label);
      } else if (!isDomActive && domGestureActiveRef.current) {
        domGestureActiveRef.current = false;
        // Commit on the next frame so final pointerup React state settles first
        if (typeof requestAnimationFrame === 'function') {
          commitFrameRef.current = requestAnimationFrame(() => {
            commitFrameRef.current = null;
            if (!prevGestureActiveRef.current) {
              adapter.commitGesture(latestSnapshotRef.current);
            }
          });
        } else if (!prevGestureActiveRef.current) {
          adapter.commitGesture(latestSnapshotRef.current);
        }
      }
    };

    const observer = new MutationObserver(evaluateDomGesture);
    observer.observe(root, {
      attributes: true,
      attributeFilter: ['data-awe-dragging', 'data-awe-resizing'],
    });

    return () => {
      observer.disconnect();
      if (commitFrameRef.current !== null && typeof cancelAnimationFrame === 'function') {
        cancelAnimationFrame(commitFrameRef.current);
        commitFrameRef.current = null;
      }
    };
  }, [enabled, adapter]);

  // Track React-driven state transitions & gesture coalescing
  useEffect(() => {
    if (!enabled) return;

    const current: WorkspaceHistorySnapshot = { panels, containerLayouts };

    if (!hasSeededRef.current) {
      hasSeededRef.current = true;
      adapter.seedBaseline(current);
      prevGestureActiveRef.current = isGestureActive;
      return;
    }

    if (adapter.isApplyingHistory()) {
      prevGestureActiveRef.current = isGestureActive;
      return;
    }

    const wasGesture = prevGestureActiveRef.current;
    prevGestureActiveRef.current = isGestureActive;

    if (!wasGesture && isGestureActive) {
      adapter.beginGesture(gestureLabel);
      return;
    }

    if (wasGesture && !isGestureActive) {
      if (!domGestureActiveRef.current) {
        adapter.commitGesture(current);
      }
      return;
    }

    if (!isGestureActive && !domGestureActiveRef.current) {
      adapter.syncState(current, gestureLabel);
    }
  }, [enabled, adapter, panels, containerLayouts, isGestureActive, gestureLabel]);

  const undo = useCallback(
    (options?: { readonly enterLayout?: boolean }) => coordinator.requestUndo(options),
    [coordinator],
  );
  const redo = useCallback(() => coordinator.requestRedo(), [coordinator]);
  const enterLayoutUndo = useCallback(
    () => coordinator.requestUndo({ enterLayout: true }),
    [coordinator],
  );
  const dismissBoundaryPrompt = useCallback(() => coordinator.dismissPrompt(), [coordinator]);
  const recordDocumentChange = useCallback(() => coordinator.recordDocumentChange(), [coordinator]);
  const clear = useCallback(() => {
    adapter.clear();
    coordinator.clear();
    lastLayoutUndoCountRef.current = 0;
  }, [adapter, coordinator]);
  const recordBodyChange = useCallback(
    <T,>(payload: BodyChangePayload<T>) => adapter.recordBodyChange(payload),
    [adapter],
  );

  return {
    adapter,
    coordinator,
    boundaryPrompt: coordinator.getPrompt(),
    canUndo: coordinator.canUndo(),
    canRedo: coordinator.canRedo(),
    undoCount: adapter.getUndoStack().length,
    redoCount: adapter.getRedoStack().length,
    undoShortcut,
    redoShortcut,
    undo,
    redo,
    enterLayoutUndo,
    dismissBoundaryPrompt,
    recordDocumentChange,
    clear,
    recordBodyChange,
  };
}

export interface UsePanelBodyHistoryReturn {
  enabled: boolean;
  canUndo: boolean;
  canRedo: boolean;
  recordBodyChange: <T>(
    description: string,
    before: T,
    after: T,
    apply: (value: T) => void,
  ) => void;
  undo: () => HistoryTransaction | undefined;
  redo: () => HistoryTransaction | undefined;
}

/**
 * Panel-level hook allowing deep-customization panels (toolbars, command lists,
 * inspector editors) to push body-state undo transactions onto the workspace stack.
 */
export function usePanelBodyHistory(
  panelId: string,
  explicitAdapter?: WorkspaceHistoryAdapter | null,
): UsePanelBodyHistoryReturn {
  const ctxAdapter = useContext(WorkspaceHistoryContext);
  const adapter = explicitAdapter ?? ctxAdapter;

  const recordBodyChange = useCallback(
    <T,>(description: string, before: T, after: T, apply: (value: T) => void) => {
      if (!adapter || !adapter.enabled) return;
      adapter.recordBodyChange({
        panelId,
        description,
        before,
        after,
        apply,
      });
    },
    [adapter, panelId],
  );

  const undo = useCallback(() => adapter?.undo(), [adapter]);
  const redo = useCallback(() => adapter?.redo(), [adapter]);

  return {
    enabled: Boolean(adapter?.enabled),
    canUndo: Boolean(adapter?.canUndo()),
    canRedo: Boolean(adapter?.canRedo()),
    recordBodyChange,
    undo,
    redo,
  };
}
