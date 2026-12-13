import { Panel, Layout } from '../types';

/**
 * Snapshot representing the active runtime workspace configuration
 */
export interface WorkspaceLayoutSnapshot {
  activeLayoutId: string;
  panels: Panel[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  customLayouts?: Layout[];
  theme?: 'light' | 'dark';
  version?: number;
  timestamp?: number;
}

/**
 * Pluggable Persistence Adapter Contract (Baremetal Core)
 * Decouples storage mechanisms (localStorage, IndexedDB, remote API) from the layout state engine.
 */
export interface WorkspacePersistenceAdapter {
  /**
   * Load stored snapshot or null if no valid persisted state exists
   */
  loadSnapshot: (systemLayouts: Layout[], defaultActiveLayoutId?: string) => WorkspaceLayoutSnapshot | null;
  
  /**
   * Save the active workspace layout state
   */
  saveSnapshot: (snapshot: WorkspaceLayoutSnapshot) => void;
  
  /**
   * Clear all saved workspace layout state (e.g. on factory reset)
   */
  clearSnapshot: () => void;
}
