import type { HeaderVariant, Panel, PanelVariant } from '../../../toolkit/types';

const PRESET_STORAGE_KEY = 'awe_panel_presets_v1';

export interface SavedPanelPreset {
  readonly id: string;
  readonly name: string;
  readonly type: string;
  readonly variant: PanelVariant;
  readonly headerVariant?: HeaderVariant;
  readonly state: Record<string, any>;
  readonly floatingPos?: Panel['floatingPos'];
  readonly savedAt: number;
}

function readAll(): SavedPanelPreset[] {
  if (typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(PRESET_STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function writeAll(items: SavedPanelPreset[]): void {
  if (typeof window === 'undefined' || !window.localStorage) return;
  try {
    window.localStorage.setItem(PRESET_STORAGE_KEY, JSON.stringify(items));
  } catch {}
}

function sanitizeState(state: Record<string, any> | undefined): Record<string, any> {
  if (!state) return {};
  const clone: Record<string, any> = {};
  for (const [k, v] of Object.entries(state)) {
    if (typeof v === 'function' || k === 'tabs') continue;
    clone[k] = v;
  }
  return clone;
}

export function savePanelPreset(name: string, panel: Panel): SavedPanelPreset {
  const trimmed = name.trim() || panel.title;
  const preset: SavedPanelPreset = {
    id: `preset-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    name: trimmed,
    type: panel.type,
    variant: panel.variant ?? 'standard',
    headerVariant: panel.headerVariant,
    state: sanitizeState(panel.state),
    floatingPos: panel.floatingPos ? { ...panel.floatingPos } : undefined,
    savedAt: Date.now(),
  };
  const existing = readAll().filter(
    (p) => !(p.type === preset.type && p.name.toLowerCase() === trimmed.toLowerCase())
  );
  writeAll([preset, ...existing]);
  return preset;
}

export function listPanelPresets(filterType?: string): SavedPanelPreset[] {
  const all = readAll();
  return filterType ? all.filter((p) => p.type === filterType) : all;
}

export function deletePanelPreset(id: string): void {
  writeAll(readAll().filter((p) => p.id !== id));
}
