import { Panel, Layout } from '../../toolkit/types';
import { WorkspacePersistenceAdapter, WorkspaceLayoutSnapshot } from '../../toolkit/persistence';

export interface LocalStoragePersistenceOptions {
  /**
   * Storage key prefix for namespacing
   * @default 'awe_workspace'
   */
  storagePrefix?: string;

  /**
   * Debounce interval in milliseconds for auto-saving layout changes
   * @default 250
   */
  debounceMs?: number;

  /**
   * Schema version number for migrations
   * @default 1
   */
  version?: number;

  /**
   * Optional callback when snapshot is successfully saved
   */
  onSaved?: (snapshot: WorkspaceLayoutSnapshot) => void;

  /**
   * Optional callback when snapshot is restored
   */
  onRestored?: (snapshot: WorkspaceLayoutSnapshot) => void;

  /**
   * Optional error callback
   */
  onError?: (err: Error) => void;
}

/**
 * Sanitizes panels by stripping non-serializable properties (e.g. React component references)
 * while preserving all geometric and layout properties.
 */
export function sanitizePanelsForStorage(panels: Panel[]): Panel[] {
  return panels.map((p) => {
    const clean: Panel = {
      id: p.id,
      title: p.title,
      type: p.type,
      zone: p.zone,
      variant: p.variant,
      headerVariant: p.headerVariant,
      parentId: p.parentId,
      childrenIds: p.childrenIds ? [...p.childrenIds] : undefined,
      floatingPos: p.floatingPos ? { ...p.floatingPos } : undefined,
      isCollapsed: p.isCollapsed,
      collapseMode: p.collapseMode,
      collapsedSize: p.collapsedSize,
      isFullScreen: p.isFullScreen,
      state: p.state ? JSON.parse(JSON.stringify(p.state)) : undefined,
      customContent: p.customContent,
    };
    return clean;
  });
}

/**
 * Validates whether a loaded object satisfies the WorkspaceLayoutSnapshot schema.
 */
export function isValidSnapshot(data: any): data is WorkspaceLayoutSnapshot {
  if (!data || typeof data !== 'object') return false;
  if (typeof data.activeLayoutId !== 'string') return false;
  if (!Array.isArray(data.panels)) return false;
  if (typeof data.leftWidth !== 'number' || typeof data.rightWidth !== 'number' || typeof data.bottomHeight !== 'number') {
    return false;
  }
  return true;
}

/**
 * LocalStorage Persistence Adapter Addon (Toolkit Extended)
 * 
 * Automatically synchronizes workspace state (custom panel positions, floating coordinates,
 * inward dockings, tab stacks, and split boundary sizes) to browser localStorage with debouncing.
 */
export class LocalStoragePersistenceAdapter implements WorkspacePersistenceAdapter {
  private readonly storagePrefix: string;
  private readonly debounceMs: number;
  private readonly version: number;
  private readonly onSaved?: (snapshot: WorkspaceLayoutSnapshot) => void;
  private readonly onRestored?: (snapshot: WorkspaceLayoutSnapshot) => void;
  private readonly onError?: (err: Error) => void;

  private saveTimer: ReturnType<typeof setTimeout> | null = null;
  private pendingSnapshot: WorkspaceLayoutSnapshot | null = null;

  constructor(options: LocalStoragePersistenceOptions = {}) {
    this.storagePrefix = options.storagePrefix || 'awe_workspace';
    this.debounceMs = options.debounceMs ?? 250;
    this.version = options.version ?? 1;
    this.onSaved = options.onSaved;
    this.onRestored = options.onRestored;
    this.onError = options.onError;

    // Flush pending snapshot on window beforeunload
    if (typeof window !== 'undefined') {
      window.addEventListener('beforeunload', () => {
        this.flushImmediate();
      });
    }
  }

  private getStorage(): Storage | null {
    if (typeof window !== 'undefined' && window.localStorage) {
      return window.localStorage;
    }
    if (typeof globalThis !== 'undefined' && (globalThis as any).localStorage) {
      return (globalThis as any).localStorage;
    }
    return null;
  }

  private get snapshotKey(): string {
    return `${this.storagePrefix}_active_snapshot_v${this.version}`;
  }

  private get customLayoutsKey(): string {
    return `${this.storagePrefix}_custom_layouts_v${this.version}`;
  }

  /**
   * Loads persisted snapshot from localStorage.
   */
  public loadSnapshot(systemLayouts: Layout[], defaultActiveLayoutId?: string): WorkspaceLayoutSnapshot | null {
    const storage = this.getStorage();
    if (!storage) {
      return null;
    }

    try {
      // 1. Check for active layout snapshot
      const rawSnapshot = storage.getItem(this.snapshotKey);
      if (rawSnapshot) {
        const parsed = JSON.parse(rawSnapshot);
        if (isValidSnapshot(parsed)) {
          // Normalize floating panel zIndex
          const normalizedPanels = parsed.panels.map((p) => {
            if (p.zone === 'floating' && p.floatingPos) {
              return {
                ...p,
                floatingPos: {
                  ...p.floatingPos,
                  zIndex: Math.max(600, p.floatingPos.zIndex || 600),
                },
              };
            }
            return p;
          });

          const restoredSnapshot: WorkspaceLayoutSnapshot = {
            ...parsed,
            panels: normalizedPanels,
          };

          this.onRestored?.(restoredSnapshot);
          return restoredSnapshot;
        }
      }

      // 2. Legacy fallback check
      const legacyLayoutsText = storage.getItem(`${this.storagePrefix}_layouts`);
      const legacyActiveId = storage.getItem(`${this.storagePrefix}_active_layout`);

      if (legacyLayoutsText || legacyActiveId) {
        let loadedLayouts = systemLayouts;
        let customLayouts: Layout[] = [];

        if (legacyLayoutsText) {
          const parsed = JSON.parse(legacyLayoutsText);
          if (Array.isArray(parsed)) {
            customLayouts = parsed.filter((l: any) => !l.isSystem);
            loadedLayouts = [...systemLayouts, ...customLayouts];
          }
        }

        const activeId = legacyActiveId || defaultActiveLayoutId || (systemLayouts[0]?.id ?? '');
        const match = loadedLayouts.find((l) => l.id === activeId) || systemLayouts[0];

        if (match) {
          const fallbackSnapshot: WorkspaceLayoutSnapshot = {
            activeLayoutId: match.id,
            panels: sanitizePanelsForStorage(match.panels),
            leftWidth: match.leftWidth,
            rightWidth: match.rightWidth,
            bottomHeight: match.bottomHeight,
            customLayouts,
            version: this.version,
            timestamp: Date.now(),
          };
          this.onRestored?.(fallbackSnapshot);
          return fallbackSnapshot;
        }
      }
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
    }

    return null;
  }

  /**
   * Schedules debounced write of workspace snapshot to localStorage.
   */
  public saveSnapshot(snapshot: WorkspaceLayoutSnapshot): void {
    const storage = this.getStorage();
    if (!storage) {
      return;
    }

    const cleanSnapshot: WorkspaceLayoutSnapshot = {
      activeLayoutId: snapshot.activeLayoutId,
      panels: sanitizePanelsForStorage(snapshot.panels),
      leftWidth: snapshot.leftWidth,
      rightWidth: snapshot.rightWidth,
      bottomHeight: snapshot.bottomHeight,
      customLayouts: snapshot.customLayouts ? snapshot.customLayouts.map((l) => ({
        ...l,
        panels: sanitizePanelsForStorage(l.panels),
      })) : undefined,
      theme: snapshot.theme,
      version: this.version,
      timestamp: Date.now(),
    };

    this.pendingSnapshot = cleanSnapshot;

    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
    }

    this.saveTimer = setTimeout(() => {
      this.flushImmediate();
    }, this.debounceMs);
  }

  /**
   * Flushes any pending snapshot to localStorage immediately without debouncing.
   */
  public flushImmediate(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }

    const storage = this.getStorage();
    if (!this.pendingSnapshot || !storage) {
      return;
    }

    try {
      const serialized = JSON.stringify(this.pendingSnapshot);
      storage.setItem(this.snapshotKey, serialized);
      
      // Also update custom layouts if present
      if (this.pendingSnapshot.customLayouts) {
        storage.setItem(
          this.customLayoutsKey,
          JSON.stringify(this.pendingSnapshot.customLayouts)
        );
      }

      this.onSaved?.(this.pendingSnapshot);
      this.pendingSnapshot = null;
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
    }
  }

  /**
   * Clears persisted snapshot and custom layout storage from localStorage.
   */
  public clearSnapshot(): void {
    if (this.saveTimer) {
      clearTimeout(this.saveTimer);
      this.saveTimer = null;
    }
    this.pendingSnapshot = null;

    const storage = this.getStorage();
    if (!storage) {
      return;
    }

    try {
      storage.removeItem(this.snapshotKey);
      storage.removeItem(this.customLayoutsKey);
      storage.removeItem(`${this.storagePrefix}_layouts`);
      storage.removeItem(`${this.storagePrefix}_active_layout`);
    } catch (err) {
      const error = err instanceof Error ? err : new Error(String(err));
      this.onError?.(error);
    }
  }
}

/**
 * Factory helper to instantiate a LocalStoragePersistenceAdapter
 */
export function createLocalStoragePersistenceAdapter(
  options?: LocalStoragePersistenceOptions
): LocalStoragePersistenceAdapter {
  return new LocalStoragePersistenceAdapter(options);
}
