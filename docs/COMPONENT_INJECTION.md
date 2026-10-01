# Component Injection & Slot Model

The Adaptive Workspace Engine provides 3 pathways for rendering panel content, balancing React ergonomics with JSON-serializable persistence.

---

## The 3 Content Injection Pathways

### 1. Direct Children Slot (Direct JSX)
Pass standard React children directly into `<PanelWrapper />`. Best when you are composing panels statically in JSX and want standard React props, hooks, and context down the component tree.

```tsx
<PanelWrapper panel={panel}>
  <MyCustomContent user={currentUser} onSelect={handleSelect} />
</PanelWrapper>
```

### 2. Descriptor Component Slot (`panel.component`)
Attach a React component or render function directly to the `PanelDescriptor` object in state. Best for dynamic layouts where components need to be colocated with panel definitions without registering them globally.

```tsx
import type { PanelDescriptor } from './toolkit';

const metricsPanel: PanelDescriptor = {
  id: 'system-metrics',
  type: 'metrics',
  title: 'System Metrics',
  zone: 'right',
  component: () => <LiveMetricsView refreshInterval={1000} />,
};
```

### 3. Global Panel Registry (`globalPanelRegistry`)
Register component constructors against a string type key. Best for layouts serialized to JSON, `localStorage`, or remote databases.

```tsx
import { globalPanelRegistry } from './toolkit';

// Register at bootstrap
globalPanelRegistry.register('metrics', LiveMetricsView);

// Layout descriptor remains lightweight JSON string
const persistedPanel: PanelDescriptor = {
  id: 'metrics-1',
  type: 'metrics',
  title: 'System Metrics',
  zone: 'right',
};
```

---

## Content Resolution Pipeline

When rendering a panel, `PanelBody` resolves content using the following strict precedence cascade:

```
1. Direct JSX Children       (<PanelWrapper>{children}</PanelWrapper>)
        ↓ (if none)
2. Component Prop             (<PanelBody Component={CustomComponent} />)
        ↓ (if none)
3. Descriptor Slot            (panel.component)
        ↓ (if none)
4. Global Registry Lookup     (globalPanelRegistry.get(panel.type))
        ↓ (if none)
5. Custom Content Fallback    (panel.customContent)
        ↓ (if none)
6. Unregistered Fallback UI   ("Unregistered panel type: <type>")
```

---

## Header Slot Resolution Pipeline (Zig-Style Explicit Precedence)

In accordance with strict deterministic design (no hidden magic, explicit control flow), `PanelHeaderComponent` resolves header chrome through an exact 4-step cascade:

```
1. Direct Slot Override      (panel.headerComponent)
        ↓ (if none)
2. Custom Registry Hook      (globalHeaderRegistry.get(panel.headerVariant).render)
        ↓ (if none)
3. Built-in Variant Handler  ('unified' | 'app-shell' | 'custom' | 'none')
        ↓ (if 'default' or undefined)
4. Role-Based Default        (WindowHeader | StandardHeader | CoreHeader)
```

- **`panel.headerComponent`**: Direct React component or element slot on the descriptor. Gives hardliners 100% full control over header rendering with zero runtime registry dependencies.
- **`globalHeaderRegistry`**: Shared registry for named reusable custom header variants.
- **`headerVariant: 'custom'` without a slot**: Explicitly suppresses all default headers so developers can manage controls manually.

---

## Unified Integration Across Core Primitives

The slot model is unified across all engine containers:
- **`PanelDescriptor`** in `types.ts`: Exposes `component?: React.ComponentType<any> | React.ReactNode` and `customContent?: React.ReactNode`.
- **`PanelBody`**: Evaluates the resolution cascade and wraps resolved elements with error protection.
- **`PanelWrapper`**: Accepts both direct children and descriptor-driven panels.
- **`FloatingWindow`**: Passes descriptor components directly through to inner panel bodies.
- **`PanelNestedContainer`**: Propagates child slots recursively across nested zones.

---

## Public Barrel Exports

All primitives and registry utilities are exported from baremetal entry points:
- `/src/toolkit/index.ts`: Exports `PanelBody`, `PanelWrapper`, `PanelHeader`, `PanelTitlebar`, `PanelHandle`, `globalPanelRegistry`, `PanelRegistry`, `AweEventBus`, `SpatialTracker`, and core invariants.
- `/src/toolkit/zoning/index.ts`: Exports zoning components and spatial locators.
