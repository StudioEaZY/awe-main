import React, { useEffect } from 'react';
import { Panel } from '../../../toolkit/types';
import { usePanelContext } from '../../../toolkit/WorkspaceContext';
import { registerOrientationBodyResponder } from '../headers/orientationHandshake';

export interface StandardPanelShellContext {
  readonly panel?: Panel;
  readonly isHorizontal: boolean;
  readonly isFloating: boolean;
  readonly activeWidth: number;
  readonly activeHeight: number;
}

export interface StandardPanelShellProps {
  /** Intrinsic dimensions in vertical (`col`) orientation. */
  readonly verticalSize:
    | { readonly width: number; readonly height: number }
    | ((columns: number) => { readonly width: number; readonly height: number });
  /** Intrinsic dimensions in horizontal (`row`) orientation. */
  readonly horizontalSize:
    | { readonly width: number; readonly height: number }
    | ((rows: number) => { readonly width: number; readonly height: number });
  /** Active column step (e.g. `1` or `2` for discrete rails). */
  readonly columns?: number;
  /** Forces horizontal row semantics cleanly (status strips). */
  readonly lockRow?: boolean;
  /** Optional center-content alignment helper. */
  readonly centerContent?: boolean;
  readonly className?: string;
  readonly style?: React.CSSProperties;
  readonly children: React.ReactNode | ((ctx: StandardPanelShellContext) => React.ReactNode);
}

/**
 * StandardPanelShell (Toolkit Extended)
 *
 * Batteries-included layout & orientation adapter for `standard` panels:
 * - Registers Zig-style `orientationHandshake` responder automatically.
 * - Updates docked intrinsic track size (e.g. 46px <-> 80px) or floating size cleanly.
 * - Clamps docked intrinsic bounds strictly so content/headers never clip or over-expand,
 *   while leaving floating `standard` panels freely resizable with empty spacing.
 */
export const StandardPanelShell: React.FC<StandardPanelShellProps> = ({
  verticalSize,
  horizontalSize,
  columns = 1,
  lockRow = false,
  centerContent = false,
  className = '',
  style,
  children,
}) => {
  const panelCtx = usePanelContext();
  const panel = panelCtx?.panel;
  const isHorizontal = lockRow || panel?.state?.orientation === 'row';
  const isFloating = panel?.zone === 'floating';

  const resolvedVertical =
    typeof verticalSize === 'function' ? verticalSize(columns) : verticalSize;
  const resolvedHorizontal =
    typeof horizontalSize === 'function' ? horizontalSize(columns) : horizontalSize;
  const activeWidth = isHorizontal ? resolvedHorizontal.width : resolvedVertical.width;
  const activeHeight = isHorizontal ? resolvedHorizontal.height : resolvedVertical.height;

  // Track last orientation/column key so floating panels remain freely resizable by user drag
  const prevSyncKeyRef = React.useRef<string | null>(null);

  // Register live orientation responder for Unified / Decoupled header switches
  useEffect(() => {
    if (!panel?.id) return;
    return registerOrientationBodyResponder(panel.id, (target) =>
      target === 'row' ? resolvedHorizontal : resolvedVertical
    );
  }, [panel?.id, resolvedHorizontal, resolvedVertical]);

  // Synchronize docked intrinsic track size (and discrete floating resize toggles only on change)
  useEffect(() => {
    const syncKey = `${isFloating ? 'float' : 'dock'}:${isHorizontal ? 'row' : 'col'}:${columns}:${activeWidth}x${activeHeight}`;
    const prevKey = prevSyncKeyRef.current;
    prevSyncKeyRef.current = syncKey;

    if (!isFloating || (prevKey !== null && prevKey !== syncKey)) {
      panelCtx?.updateWindowSize?.(activeWidth, activeHeight);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [activeWidth, activeHeight, isHorizontal, isFloating, columns]);

  const dockedStyle: React.CSSProperties = !isFloating
    ? isHorizontal
      ? { maxHeight: activeHeight }
      : { maxWidth: activeWidth }
    : {};

  const body =
    typeof children === 'function'
      ? children({ panel, isHorizontal, isFloating, activeWidth, activeHeight })
      : children;

  return (
    <div
      style={{ ...dockedStyle, ...style }}
      className={`w-full h-full max-w-full min-w-0 min-h-0 flex ${
        isHorizontal ? 'flex-row items-center' : 'flex-col items-center'
      } ${centerContent ? 'justify-center' : ''} overflow-hidden ${className}`}
    >
      {body}
    </div>
  );
};

export default StandardPanelShell;
