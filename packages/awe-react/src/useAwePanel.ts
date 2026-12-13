import { createContext, useContext } from 'react';
import type { PanelMountContext, WorkspaceController } from '@awe/core';

export interface AwePanelContextValue extends PanelMountContext {
  readonly controller: WorkspaceController;
}

export const AwePanelContext = createContext<AwePanelContextValue | null>(null);

export function useAwePanel(): AwePanelContextValue {
  const ctx = useContext(AwePanelContext);
  if (!ctx) {
    throw new Error('useAwePanel() must be called inside a component mounted by <AweWorkspace>.');
  }
  return ctx;
}
