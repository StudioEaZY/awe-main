import type React from 'react';
import { globalIconRegistry, IconRenderer, IconTier } from '../../../toolkit/IconRegistry';
import { GripDefinition, globalGripRegistry } from '../../../toolkit/GripRegistry';
import { CommandDef, globalCommandRegistry } from '../../../toolkit/CommandRegistry';
import { PanelShapeAdapter, globalShapeRegistry } from '../../../toolkit/ShapeRegistry';
import { CollapseVisualAdapter, globalCollapseVisualRegistry } from '../../../toolkit/CollapseVisualRegistry';
import type { HeaderProps } from '../../../toolkit/PanelHeaders';
import { VisualizerDescriptor } from '../../../toolkit/engine/types';
import { globalVisualizerRegistry } from '../../../toolkit/engine/visualizerRegistry';
import { globalHeaderRegistry } from '../headers/HeaderRegistry';

export type HeaderRenderer = (props: HeaderProps) => React.ReactNode;

export interface AweModuleHeaderRegistration {
  readonly id: string;
  readonly name: string;
  readonly renderer: HeaderRenderer;
}

/**
 * Clean IoC contract for app-level `src/awe-modules/` overrides.
 * Applications can drop icon, grip, header, visualizer, shape, collapse, or command modules
 * into their own `awe-modules/` directory and pass the eager glob result from `import.meta.glob`
 * to `loadAweModules(...)` without Toolkit Extended ever hardcoding app import paths.
 */
export interface AweExtensionModule {
  readonly id: string;
  readonly icons?: Partial<Record<IconTier, Record<string, IconRenderer>>>;
  readonly grips?: readonly GripDefinition[];
  readonly variantGrips?: Partial<Record<string, string>>;
  readonly shapes?: readonly PanelShapeAdapter[];
  readonly collapseVisuals?: readonly CollapseVisualAdapter[];
  readonly visualizers?: readonly { readonly descriptor: VisualizerDescriptor; readonly activate?: boolean }[];
  readonly headers?: readonly AweModuleHeaderRegistration[];
  readonly commands?: readonly CommandDef[];
  /** Custom hook invoked on mount (used by ShapeRegistry / CollapseVisualRegistry extensions). */
  readonly setup?: () => void | (() => void);
}

export function defineAweModule(mod: AweExtensionModule): AweExtensionModule {
  return mod;
}

function extractModules(modExports: unknown): AweExtensionModule[] {
  if (!modExports || typeof modExports !== 'object') return [];
  const obj = modExports as Record<string, unknown>;
  const out: AweExtensionModule[] = [];
  if (obj.default && typeof obj.default === 'object' && 'id' in (obj.default as object)) {
    out.push(obj.default as AweExtensionModule);
  }
  for (const [k, val] of Object.entries(obj)) {
    if (k === 'default') continue;
    if (val && typeof val === 'object' && 'id' in (val as object)) {
      const candidate = val as AweExtensionModule;
      if (typeof candidate.id === 'string') {
        out.push(candidate);
      }
    }
  }
  return out;
}

export function loadAweModules(globModules: Record<string, unknown>): () => void {
  const cleanups: Array<() => void> = [];

  for (const rawModule of Object.values(globModules)) {
    const mods = extractModules(rawModule);
    for (const mod of mods) {
      if (mod.icons) {
        globalIconRegistry.registerPack(mod.icons);
      }
      if (mod.grips) {
        for (const g of mod.grips) {
          globalGripRegistry.register(g);
        }
      }
      if (mod.variantGrips) {
        for (const [variant, gripId] of Object.entries(mod.variantGrips)) {
          if (gripId) globalGripRegistry.mapVariant(variant as any, gripId);
        }
      }
      if (mod.shapes) {
        for (const shape of mod.shapes) {
          globalShapeRegistry.register(shape);
        }
      }
      if (mod.collapseVisuals) {
        for (const cv of mod.collapseVisuals) {
          globalCollapseVisualRegistry.register(cv);
        }
      }
      if (mod.visualizers) {
        for (const v of mod.visualizers) {
          globalVisualizerRegistry.register(v.descriptor, Boolean(v.activate));
        }
      }
      if (mod.headers) {
        for (const h of mod.headers) {
          globalHeaderRegistry.register({ id: h.id, name: h.name, render: h.renderer });
        }
      }
      if (mod.commands) {
        for (const cmd of mod.commands) {
          globalCommandRegistry.register({ ...cmd, source: cmd.source ?? 'developer' });
        }
      }
      if (mod.setup) {
        const teardown = mod.setup();
        if (typeof teardown === 'function') {
          cleanups.push(teardown);
        }
      }
    }
  }

  return () => {
    for (let i = cleanups.length - 1; i >= 0; i--) {
      cleanups[i]();
    }
  };
}
