/**
 * @file engine/seamSerialization.ts
 * @description Single-JSON Layout Serialization (`SeamWorkspaceDocument v2`).
 * Captures the entire workspace—panels, SeamGrid track weights/fixedPx/minPx/cell spans,
 * floating windows, and floating SeamClusters—as one validated JSON document with
 * automatic legacy v1 hydration fallback.
 * ZERO React, Zustand, or DOM dependencies.
 */

import {
  CorePanelDescriptor,
  SeamGrid,
  SeamWorkspaceDocument,
} from './types';
import { validateSeamGridTiling } from './seamGrid';

function sanitizeJsonValue(val: unknown, depth = 0): unknown {
  if (depth > 8) return undefined;
  if (val === null || typeof val === 'string' || typeof val === 'number' || typeof val === 'boolean') {
    return val;
  }
  if (typeof val === 'function' || typeof val === 'symbol' || val === undefined) {
    return undefined;
  }
  if (Array.isArray(val)) {
    const out: unknown[] = [];
    for (let i = 0; i < val.length; i++) {
      const item = sanitizeJsonValue(val[i], depth + 1);
      if (item !== undefined) out.push(item);
    }
    return out;
  }
  if (typeof val === 'object') {
    const obj = val as Record<string, unknown>;
    // Skip React elements or DOM nodes
    if ('$$typeof' in obj || 'nodeType' in obj) return undefined;
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(obj)) {
      if (k === 'component' || k === 'headerComponent' || k === 'onOpenPanelCreator' || k === 'historyAdapter' || k === 'clipboardAdapter') {
        continue;
      }
      const clean = sanitizeJsonValue(v, depth + 1);
      if (clean !== undefined) out[k] = clean;
    }
    return out;
  }
  return undefined;
}

export function sanitizePanelForDocument(panel: CorePanelDescriptor): CorePanelDescriptor {
  const cleanState = panel.state ? (sanitizeJsonValue(panel.state) as Record<string, any>) : undefined;
  return {
    id: panel.id,
    type: panel.type,
    title: panel.title,
    zone: panel.zone,
    ...(panel.variant ? { variant: panel.variant } : {}),
    ...(panel.headerVariant ? { headerVariant: panel.headerVariant } : {}),
    ...(panel.parentId ? { parentId: panel.parentId } : {}),
    ...(panel.floatingPos ? { floatingPos: { ...panel.floatingPos } } : {}),
    ...(panel.isCollapsed !== undefined ? { isCollapsed: panel.isCollapsed } : {}),
    ...(panel.collapseMode ? { collapseMode: panel.collapseMode } : {}),
    ...(panel.collapsedSize !== undefined ? { collapsedSize: panel.collapsedSize } : {}),
    ...(panel.isFullScreen !== undefined ? { isFullScreen: panel.isFullScreen } : {}),
    ...(panel.customContent !== undefined ? { customContent: panel.customContent } : {}),
    ...(cleanState && Object.keys(cleanState).length > 0 ? { state: cleanState } : {}),
  };
}

export function serializeSeamWorkspace(params: {
  readonly activeLayoutId: string;
  readonly theme?: 'light' | 'dark';
  readonly panels: readonly CorePanelDescriptor[];
  readonly seamGrids: Readonly<Record<string, SeamGrid>>;
}): SeamWorkspaceDocument {
  const cleanGrids: Record<string, SeamGrid> = {};
  for (const [id, grid] of Object.entries(params.seamGrids)) {
    cleanGrids[id] = {
      colTracks: grid.colTracks.map((t) => ({
        id: t.id,
        weight: t.weight,
        fixedPx: t.fixedPx,
        ...(t.minPx !== undefined ? { minPx: t.minPx } : {}),
      })),
      rowTracks: grid.rowTracks.map((t) => ({
        id: t.id,
        weight: t.weight,
        fixedPx: t.fixedPx,
        ...(t.minPx !== undefined ? { minPx: t.minPx } : {}),
      })),
      cells: grid.cells.map((c) => ({
        id: c.id,
        kind: c.kind,
        ...(c.panelId ? { panelId: c.panelId } : {}),
        c0: c.c0,
        c1: c.c1,
        r0: c.r0,
        r1: c.r1,
      })),
    };
  }

  return {
    version: 2,
    activeLayoutId: params.activeLayoutId,
    ...(params.theme ? { theme: params.theme } : {}),
    panels: params.panels.map(sanitizePanelForDocument),
    seamGrids: cleanGrids,
  };
}

export function validateSeamWorkspaceDocument(
  candidate: unknown
): { valid: boolean; error?: string } {
  if (!candidate || typeof candidate !== 'object') {
    return { valid: false, error: 'Document must be an object' };
  }
  const doc = candidate as Partial<SeamWorkspaceDocument>;
  if (doc.version !== 2) {
    return { valid: false, error: `Expected version 2, got ${String(doc.version)}` };
  }
  if (typeof doc.activeLayoutId !== 'string') {
    return { valid: false, error: 'Missing activeLayoutId string' };
  }
  if (!Array.isArray(doc.panels)) {
    return { valid: false, error: 'Missing panels array' };
  }
  for (const p of doc.panels) {
    if (!p || typeof p.id !== 'string' || typeof p.type !== 'string' || typeof p.zone !== 'string') {
      return { valid: false, error: 'Invalid panel descriptor in document' };
    }
  }
  if (!doc.seamGrids || typeof doc.seamGrids !== 'object') {
    return { valid: false, error: 'Missing seamGrids map' };
  }
  for (const [hostId, grid] of Object.entries(doc.seamGrids)) {
    const check = validateSeamGridTiling(grid);
    if (!check.valid) {
      return { valid: false, error: `Invalid SeamGrid for "${hostId}": ${check.error}` };
    }
  }
  return { valid: true };
}

/**
 * Parses and validates a Single-JSON SeamWorkspaceDocument (`v2`), or hydrates a legacy `v1` snapshot.
 * Returns null if invalid or corrupted.
 */
export function deserializeSeamWorkspace(raw: string | unknown): SeamWorkspaceDocument | null {
  let parsed: unknown = raw;
  if (typeof raw === 'string') {
    try {
      parsed = JSON.parse(raw);
    } catch {
      return null;
    }
  }

  if (!parsed || typeof parsed !== 'object') return null;
  const obj = parsed as Record<string, unknown>;

  if (obj.version === 2) {
    const check = validateSeamWorkspaceDocument(obj);
    return check.valid ? (obj as unknown as SeamWorkspaceDocument) : null;
  }

  // Backward-compatible legacy v1 snapshot hydration
  if (Array.isArray(obj.panels) && typeof obj.activeLayoutId === 'string') {
    const panels = (obj.panels as CorePanelDescriptor[]).filter(
      (p) => p && typeof p.id === 'string' && typeof p.type === 'string'
    );
    return {
      version: 2,
      activeLayoutId: obj.activeLayoutId,
      theme: obj.theme === 'light' || obj.theme === 'dark' ? obj.theme : undefined,
      panels: panels.map(sanitizePanelForDocument),
      seamGrids: {},
    };
  }

  return null;
}
