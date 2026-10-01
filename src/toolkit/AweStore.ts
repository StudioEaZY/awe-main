import { create } from 'zustand';
import { Panel, Layout } from './types';

export interface AweEngineState {
  panels: Record<string, Panel>;
  rootPanelIds: string[];
  
  // Actions for the Flat State Tree
  initializeFromLayout: (layoutPanels: Panel[]) => void;
  updatePanel: (id: string, updates: Partial<Panel>) => void;
  registerPanel: (panel: Panel) => void;
  removePanel: (id: string) => void;
  
  // Drag Operations (Committed only on end of drag to avoid React render bloat)
  commitPanelGeometry: (id: string, updates: Partial<Panel['floatingPos']>) => void;
}

/**
 * ZIG Inspired Architecture (No hidden cascades, pure structural sharing).
 * Granular layout store avoiding deep cascade re-renders.
 */
export const useAweStore = create<AweEngineState>((set) => ({
  panels: {},
  rootPanelIds: [],

  initializeFromLayout: (layoutPanels) => set((state) => {
    const flatPanels: Record<string, Panel> = {};
    const rootIds: string[] = [];

    layoutPanels.forEach(p => {
      flatPanels[p.id] = p;
      if (!p.parentId) {
        rootIds.push(p.id);
      }
    });

    return { panels: flatPanels, rootPanelIds: rootIds };
  }),

  updatePanel: (id, updates) => set((state) => {
    const current = state.panels[id];
    if (!current) return state;

    return {
      panels: {
        ...state.panels,
        [id]: { ...current, ...updates }
      }
    };
  }),

  registerPanel: (panel) => set((state) => {
    const isRoot = !panel.parentId;
    return {
      panels: { ...state.panels, [panel.id]: panel },
      rootPanelIds: isRoot ? [...state.rootPanelIds, panel.id] : state.rootPanelIds
    };
  }),

  removePanel: (id) => set((state) => {
    const newPanels = { ...state.panels };
    delete newPanels[id];
    
    return {
      panels: newPanels,
      rootPanelIds: state.rootPanelIds.filter(rid => rid !== id)
    };
  }),

  commitPanelGeometry: (id, updates) => set((state) => {
    const current = state.panels[id];
    if (!current || !current.floatingPos) return state;

    return {
      panels: {
        ...state.panels,
        [id]: {
          ...current,
          floatingPos: { ...current.floatingPos, ...updates }
        }
      }
    };
  })
}));

/**
 * Pre-bound Selector for atomic rendering of single panels.
 * Component only re-renders if its specific panel reference changes.
 */
export const useAwePanel = (id: string) => useAweStore(state => state.panels[id]);
