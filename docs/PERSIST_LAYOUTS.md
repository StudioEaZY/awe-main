# Local Persistent State: Serialization Schema

This guide covers layout structures, custom panel descriptors, theme configuration, and browser storage persistence for the Adaptive Workspace Engine.

---

## Storage Architecture

Client-side layout state avoids external server requirements by using browser storage. Layout objects contain spatial zone metrics, column widths, panel coordinates, and component descriptors stored as JSON strings. When the application boots, the workspace state hook checks localStorage for existing configurations and parses them into memory. If no stored configurations exist or if the stored data is invalid, it falls back to the system default layouts provided in code.

```
+-----------------------------------------------------------+
|                      LOCALSTORAGE                         |
+-----------------------------------------------------------+
| awe_workspace_layouts       -> JSON Layout array          |
| awe_workspace_active_layout -> Active identifier string   |
| awe_workspace_theme         -> 'light' | 'dark'           |
+-----------------------------------------------------------+
```

The storage key prefix is configurable through the `storagePrefix` option in `useWorkspaceState({ storagePrefix: 'my_app' })`. This prevents collision when multiple workspace instances run on the same origin.

---

## Types & Serialization Schema

The layout engine persists panel descriptors with the following data contract:

```typescript
export type ZoneType = 'top' | 'left' | 'right' | 'bottom' | 'center' | 'floating';
export type PanelVariant = 'core' | 'standard' | 'window' | 'app-frame';
export type HeaderVariant = 'default' | 'unified' | 'custom';

export interface FloatingPosition {
  x: number;
  y: number;
  width: number;
  height: number;
  zIndex: number;
}

export interface PanelDescriptor {
  id: string;
  type: string;
  title: string;
  zone: ZoneType;
  variant?: PanelVariant;
  headerVariant?: HeaderVariant;
  parentId?: string;
  childrenIds?: string[];
  component?: React.ComponentType<any> | React.ReactNode;
  floatingPos?: FloatingPosition;
  isCollapsed?: boolean;
  collapseMode?: 'header-only' | 'icon-only' | 'hidden' | 'custom';
  collapsedSize?: number;
  isFullScreen?: boolean;
  state?: any;
  customContent?: string;
}

export interface Layout {
  id: string;
  name: string;
  panels: PanelDescriptor[];
  leftWidth: number;
  rightWidth: number;
  bottomHeight: number;
  isSystem?: boolean;
}
```

---

## State Lifecycle & Operations

### 1. Saving Layout State
When a layout is saved or updated by the user, serialize the layout array directly as a JSON string and store it in localStorage:

```typescript
const handleSaveActiveLayout = (name: string) => {
  const newPreset: Layout = {
    id: `layout-${Date.now()}`,
    name,
    panels: [...panels],
    leftWidth,
    rightWidth,
    bottomHeight,
  };

  const nextPresets = [...layouts, newPreset];
  setLayouts(nextPresets);

  localStorage.setItem('awe_workspace_layouts', JSON.stringify(nextPresets));
  localStorage.setItem('awe_workspace_active_layout', newPreset.id);
};
```

### 2. Loading Layout Configuration
During the initial workspace mount, the engine reads stored configurations from browser storage and merges them with immutable system presets:

```typescript
useEffect(() => {
  const savedLayoutsText = localStorage.getItem('awe_workspace_layouts');
  const savedActiveId = localStorage.getItem('awe_workspace_active_layout');

  if (savedLayoutsText) {
    try {
      const parsed = JSON.parse(savedLayoutsText);
      const customLayouts = parsed.filter((l: Layout) => !l.isSystem);
      setLayouts([...systemLayouts, ...customLayouts]);
    } catch (e) {
      console.error('Failed to parse stored layouts', e);
    }
  }
}, [systemLayouts]);
```

### 3. Factory Reset Operations
To restore standard configurations during corrupted states or when the user wants to revert their workspace, remove custom layout keys from storage and reload factory defaults:

```typescript
const handleResetLayouts = () => {
  localStorage.removeItem('awe_workspace_layouts');
  localStorage.removeItem('awe_workspace_active_layout');
  
  setLayouts(systemLayouts);
  const fallback = systemLayouts[0];
  if (fallback) {
    setPanels(fallback.panels);
    setLeftWidth(fallback.leftWidth);
    setRightWidth(fallback.rightWidth);
    setBottomHeight(fallback.bottomHeight);
  }
};
```

---

## Core Persistence Rules

1. **Serializable Data Only**: Never store React elements, JSX nodes, or functions in `localStorage`. Use the `type` identifier and resolve components via `globalPanelRegistry` during hydration.
2. **Immutable System Presets**: Protect templates marked with `isSystem: true` from user deletion or in-place overwrite. These presets act as permanent safety fallbacks.
3. **Storage Prefix Isolation**: Use distinct `storagePrefix` values when running multiple independent workspace instances within the same origin so that layout configurations do not conflict with each other.
