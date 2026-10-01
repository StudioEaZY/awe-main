import { useState, useEffect, useRef, useCallback } from 'react';
import { Panel, ZoneType, HeaderVariant, PanelVariant } from '../../toolkit/types';
import { getGlobalPopoutChannel, CrossWindowEvent } from '../../toolkit/popoutChannel';

export interface UsePopoutStateOptions {
  propPanel?: Panel;
  propOnRestore?: (panelId: string) => void;
  propOnClose?: (panelId: string) => void;
}

export function usePopoutState({
  propPanel,
  propOnRestore,
  propOnClose,
}: UsePopoutStateOptions = {}) {
  const channel = useRef(getGlobalPopoutChannel()).current;

  // 1. Reconstruct Panel Descriptor from URL search parameters & persistent store
  const [panel, setPanel] = useState<Panel>(() => {
    if (propPanel) return propPanel;

    if (typeof window === 'undefined') {
      return {
        id: 'popout-panel',
        type: 'standard',
        title: 'Popout Panel',
        zone: 'floating',
        variant: 'standard',
      };
    }

    const params = new URLSearchParams(window.location.search);
    const panelId = params.get('panelId') || `popout-${Date.now()}`;
    const panelType = params.get('panelType') || 'standard';
    const title = params.get('title') || 'AWE Independent Panel';
    const variant = (params.get('variant') as PanelVariant) || 'standard';
    const headerVariant = (params.get('headerVariant') as HeaderVariant) || 'default';

    // Check localStorage for serialized rich state from host window
    let savedState: any = null;
    let savedCustomContent: string | undefined = undefined;
    try {
      const raw = window.localStorage.getItem(`awe_popout_panel_${panelId}`);
      if (raw) {
        const parsed = JSON.parse(raw);
        savedState = parsed.state;
        savedCustomContent = parsed.customContent;
      }
    } catch {
      // Ignore parse error
    }

    return {
      id: panelId,
      type: panelType,
      title,
      zone: 'floating',
      variant,
      headerVariant,
      state: savedState || {},
      customContent: savedCustomContent,
    };
  });

  // Theme synchronization (dark / light)
  const [isDark] = useState<boolean>(() => {
    if (typeof window === 'undefined') return true;
    const urlTheme = new URLSearchParams(window.location.search).get('theme');
    if (urlTheme === 'light') return false;
    if (urlTheme === 'dark') return true;
    return document.documentElement.classList.contains('dark') || true;
  });

  // Window state flags
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isCollapsed, setIsCollapsed] = useState(false);
  const [activeTabId, setActiveTabId] = useState<string>(() => {
    return panel.state?.activeTabId || (panel.state?.tabs && panel.state.tabs[0]?.id) || 'main';
  });

  // Docking feedback & live target highlights
  const [isDraggingGrip, setIsDraggingGrip] = useState(false);
  const [activeDropZone, setActiveDropZone] = useState<ZoneType | null>(null);
  const [isHoveringWorkspace, setIsHoveringWorkspace] = useState(false);

  // Context Menu State
  const [contextMenu, setContextMenu] = useState<{
    visible: boolean;
    x: number;
    y: number;
  }>({
    visible: false,
    x: 0,
    y: 0,
  });

  // 2. Cross-Window IPC Channel Subscription
  useEffect(() => {
    const unsubscribe = channel.subscribe((event: CrossWindowEvent) => {
      if (event.type === 'CLOSE_POPOUT' && event.panelId === panel.id) {
        window.close();
      } else if (event.type === 'POPOUT_RESTORE_ACK' && event.panelId === panel.id) {
        window.close();
      } else if (event.type === 'CROSS_DOCK_TARGET_HIGHLIGHT' && event.panelId === panel.id) {
        setActiveDropZone(event.zone);
        setIsHoveringWorkspace(Boolean(event.zone));
      }
    });

    return () => {
      unsubscribe();
    };
  }, [channel, panel.id]);

  // Sync dark class on document element
  useEffect(() => {
    if (isDark) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [isDark]);

  // Handle Restore back into Main Window
  const handleRestoreToMain = useCallback((targetZone?: ZoneType) => {
    if (propOnRestore) {
      propOnRestore(panel.id);
      return;
    }

    // Publish IPC event
    channel.publish({
      type: 'RETURN_PANEL',
      panelId: panel.id,
      panelType: panel.type,
      panelTitle: panel.title,
      targetZone: targetZone || (panel.zone !== 'floating' ? panel.zone : 'floating'),
      width: window.innerWidth,
      height: window.innerHeight,
      state: panel.state,
    });

    // Dual-fallback for direct window.opener postMessage
    if (window.opener) {
      try {
        window.opener.postMessage(
          {
            type: 'RETURN_PANEL',
            panelId: panel.id,
            panelType: panel.type,
            panelTitle: panel.title,
            targetZone: targetZone || (panel.zone !== 'floating' ? panel.zone : 'floating'),
            width: window.innerWidth,
            height: window.innerHeight,
            state: panel.state,
          },
          '*'
        );
      } catch {
        // Opener might be cross-origin or closed
      }
    }

    // Clean up cached popout snapshot
    try {
      window.localStorage.removeItem(`awe_popout_panel_${panel.id}`);
    } catch {}

    // Gracefully close this window after brief dispatch delay
    setTimeout(() => {
      window.close();
    }, 150);
  }, [channel, panel, propOnRestore]);

  // Handle Window Close
  const handleCloseWindow = useCallback(() => {
    if (propOnClose) {
      propOnClose(panel.id);
    }
    try {
      window.localStorage.removeItem(`awe_popout_panel_${panel.id}`);
    } catch {}
    window.close();
  }, [panel.id, propOnClose]);

  // Keyboard shortcut listener (Ctrl+Shift+R or Escape to restore)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.shiftKey && (e.key === 'R' || e.key === 'r')) {
        e.preventDefault();
        handleRestoreToMain();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [handleRestoreToMain]);

  // 3. Tactile Cross-Window Grip Dragging
  const isDraggingHandleRef = useRef(false);

  const handleGripPointerDown = (e: React.PointerEvent | React.MouseEvent) => {
    if (e.button !== 0) return; // Primary pointer only
    if (isDraggingHandleRef.current) return;
    isDraggingHandleRef.current = true;
    setIsDraggingGrip(true);
    setActiveDropZone(null);
    setIsHoveringWorkspace(false);

    const pointerId = 'pointerId' in e && typeof (e as React.PointerEvent).pointerId === 'number'
      ? (e as React.PointerEvent).pointerId
      : undefined;
    const targetElement = e.currentTarget as HTMLElement | null;

    if (pointerId !== undefined && targetElement?.setPointerCapture) {
      try {
        targetElement.setPointerCapture(pointerId);
      } catch {
        // Pointer may no longer be active or already captured
      }
    }

    channel.publish({
      type: 'CROSS_DOCK_DRAG_START',
      panelId: panel.id,
      panelType: panel.type,
      panelTitle: panel.title,
      screenX: e.screenX,
      screenY: e.screenY,
      state: panel.state,
    });

    const cleanupDrag = (drop: boolean, screenX: number, screenY: number) => {
      if (!isDraggingHandleRef.current) return;
      isDraggingHandleRef.current = false;
      setIsDraggingGrip(false);
      setActiveDropZone(null);
      setIsHoveringWorkspace(false);

      if (pointerId !== undefined && targetElement?.releasePointerCapture) {
        try {
          targetElement.releasePointerCapture(pointerId);
        } catch {
          // Ignore release errors if pointer ended
        }
      }

      window.removeEventListener('pointermove', handlePointerMove as EventListener);
      window.removeEventListener('pointerup', handlePointerUp as EventListener);
      window.removeEventListener('pointercancel', handlePointerCancel as EventListener);
      window.removeEventListener('mousemove', handlePointerMove as EventListener);
      window.removeEventListener('mouseup', handlePointerUp as EventListener);
      window.removeEventListener('keydown', handleKeyDownEscape as EventListener);

      channel.publish({
        type: 'CROSS_DOCK_DRAG_END',
        panelId: panel.id,
        screenX,
        screenY,
        drop,
      });
    };

    const handlePointerMove = (moveEv: PointerEvent | MouseEvent) => {
      if (!isDraggingHandleRef.current) return;
      channel.publish({
        type: 'CROSS_DOCK_DRAG_MOVE',
        panelId: panel.id,
        screenX: moveEv.screenX,
        screenY: moveEv.screenY,
      });
    };

    const handlePointerUp = (upEv: PointerEvent | MouseEvent) => {
      cleanupDrag(true, upEv.screenX, upEv.screenY);
    };

    const handlePointerCancel = (cancelEv: PointerEvent | MouseEvent) => {
      cleanupDrag(false, cancelEv.screenX, cancelEv.screenY);
    };

    const handleKeyDownEscape = (keyEv: KeyboardEvent) => {
      if (keyEv.key === 'Escape') {
        keyEv.preventDefault();
        cleanupDrag(false, 0, 0);
      }
    };

    window.addEventListener('pointermove', handlePointerMove as EventListener);
    window.addEventListener('pointerup', handlePointerUp as EventListener);
    window.addEventListener('pointercancel', handlePointerCancel as EventListener);
    window.addEventListener('mousemove', handlePointerMove as EventListener);
    window.addEventListener('mouseup', handlePointerUp as EventListener);
    window.addEventListener('keydown', handleKeyDownEscape as EventListener);
  };

  const handleOpenContextMenu = (e: React.MouseEvent) => {
    if (isDraggingGrip) return;
    e.preventDefault();
    e.stopPropagation();
    setContextMenu({
      visible: true,
      x: e.clientX,
      y: e.clientY,
    });
  };

  const handleCloseContextMenu = () => {
    setContextMenu({ visible: false, x: 0, y: 0 });
  };

  return {
    panel,
    setPanel,
    isFullscreen,
    setIsFullscreen,
    isCollapsed,
    setIsCollapsed,
    activeTabId,
    setActiveTabId,
    isDraggingGrip,
    activeDropZone,
    isHoveringWorkspace,
    contextMenu,
    handleRestoreToMain,
    handleCloseWindow,
    handleGripPointerDown,
    handleOpenContextMenu,
    handleCloseContextMenu,
  };
}
