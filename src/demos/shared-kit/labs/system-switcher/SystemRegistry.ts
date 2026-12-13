import React from 'react';
import { PanelSystemMode, SystemHeaderRouter } from './SystemHeaderRouter';
import { Panel } from '../../../../toolkit/types';

export type { PanelSystemMode };

export interface SystemDefinition {
  id: PanelSystemMode;
  name: string;
  shortName: string;
  tagline: string;
  hotkey: string;
  description: string;
}

export const SYSTEM_DEFINITIONS: Record<PanelSystemMode, SystemDefinition> = {
  system1: {
    id: 'system1',
    name: 'System 1: Unified Desktop (EaZY)',
    shortName: 'System 1 (Unified)',
    tagline: 'Unified Standard Header + Dynamic Headroom + Orientation ACK',
    hotkey: 'Alt+1',
    description:
      'Single unified header for standard panels, up to 3 width-aware control buttons + fixed X, headroom-calculated title, Zig-style orientation ACK handshake, and tactile corner dot resize handle.',
  },
  system2: {
    id: 'system2',
    name: 'System 2: Decoupled Multi-Tier',
    shortName: 'System 2 (Classic)',
    tagline: 'Classic Titlebar + Docking Subheader + Zero Redundancy',
    hotkey: 'Alt+2',
    description:
      'Traditional decoupled layout: floating Titlebar carrying title and control buttons, docked Subheader with compact handle. Strict priority cascade prevents duplicate titles and buttons.',
  },
  system3: {
    id: 'system3',
    name: 'System 3: Tab-First Stacking',
    shortName: 'System 3 (Tab-First)',
    tagline: 'Tabbed from Birth + Latent Groups + Inline Handles',
    hotkey: 'Alt+3',
    description:
      'Tab-first architecture where every panel is inherently a tab stack from initialization. Inline drag handles with dynamic tab pills and quick-add tabs.',
  },
};

type SystemChangeListener = (mode: PanelSystemMode) => void;

/**
 * SystemRegistry (Toolkit Extended Labs)
 * Central manager for active panel system selection.
 * Enables instant, on-demand switching between System 1, System 2, and System 3
 * via Tab Bar, Dev Hub Modal, and Alt+1/Alt+2/Alt+3 hotkeys.
 */
export class SystemRegistry {
  private activeMode: PanelSystemMode = 'system1';
  private listeners: Set<SystemChangeListener> = new Set();
  private updatePanelCallback: ((id: string, updates: Partial<Panel>) => void) | null = null;

  constructor() {
    if (typeof window !== 'undefined') {
      const saved = localStorage.getItem('awe_panel_system_mode') as PanelSystemMode | null;
      if (saved && (saved === 'system1' || saved === 'system2' || saved === 'system3')) {
        this.activeMode = saved;
      }
    }
  }

  public getMode(): PanelSystemMode {
    return this.activeMode;
  }

  public setMode(mode: PanelSystemMode): void {
    if (this.activeMode === mode) return;
    this.activeMode = mode;
    if (typeof window !== 'undefined') {
      try {
        localStorage.setItem('awe_panel_system_mode', mode);
      } catch {
        // Ignore localStorage errors
      }
      window.dispatchEvent(new CustomEvent('awe:system-mode-changed', { detail: { mode } }));
    }
    this.notify();
  }

  public setUpdatePanelCallback(callback: ((id: string, updates: Partial<Panel>) => void) | null) {
    this.updatePanelCallback = callback;
  }

  public subscribe(listener: SystemChangeListener): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify() {
    for (const listener of this.listeners) {
      listener(this.activeMode);
    }
  }

  public list(): SystemDefinition[] {
    return Object.values(SYSTEM_DEFINITIONS);
  }

  public getDefinition(mode: PanelSystemMode): SystemDefinition {
    return SYSTEM_DEFINITIONS[mode] || SYSTEM_DEFINITIONS.system1;
  }

  /**
   * Helper to transform panel descriptors when switching systems.
   * Standard, Core, and Window panels adapt to the new system,
   * while custom/Frankenstein panels remain completely untouched.
   */
  public transformPanelsForSystem(panels: Panel[], targetMode: PanelSystemMode): Panel[] {
    return panels.map((panel) => {
      // Frankenstein / Custom panels remain completely untouched
      if (
        panel.type === 'app-frame' ||
        panel.headerVariant === 'custom' ||
        panel.headerVariant === 'none' ||
        panel.headerVariant === 'app-shell' ||
        panel.headerComponent
      ) {
        return panel;
      }

      if (targetMode === 'system1') {
        // System 1: Standard panels are unified; Core & Window are default
        if (panel.variant === 'standard') {
          return {
            ...panel,
            headerVariant: 'unified',
          };
        }
        return {
          ...panel,
          headerVariant: 'default',
        };
      }

      if (targetMode === 'system2') {
        // System 2: Decoupled multi-tier across all panels (no unified header)
        return {
          ...panel,
          headerVariant: 'default',
        };
      }

      if (targetMode === 'system3') {
        // System 3: Tab-first stacking across all panels
        return {
          ...panel,
          headerVariant: 'unified', // Suppresses UpperHeader in favor of tab strip
          state: {
            ...panel.state,
            isTab: true,
            tabs: panel.state?.tabs || [{ id: panel.id, title: panel.title, icon: panel.state?.icon || 'layers' }],
            activeTabId: panel.state?.activeTabId || panel.id,
          },
        };
      }

      return panel;
    });
  }
}

export const globalSystemRegistry = new SystemRegistry();
