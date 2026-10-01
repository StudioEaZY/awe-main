# Adaptive Workspace Engine: Collapse Behaviors

To maintain full modularity while catering to diverse UI/UX demands, the Adaptive Workspace Engine allows distinct collapsing mechanics mapped at the `Panel` configuration level. 

Currently, Panels support four specific modes mapped directly to `collapseMode` in the Panel interface. 

## Supported Collapse Modes

### 1. `header-only` (Default)
When collapsed, the panel's internal body (`flex: 1` `div`) is detached (hidden from rendering), while the generic toolkit tab dragging header remains visible.
- **Docked Context:** Shrinks the vertical flow of the container to just the header height.
- **Floating Context:** Safely alters the container to `height: 'auto'`, wrapping natively tightly around the header.

### 2. `icon-only`
Perfect for OS-level generic toolbars (e.g. Photoshop standard sidebars, utility docks). When collapsed, the generic toolkit dragging header is strictly hidden, passing full layout control down to the child React logic. 
- The container width collapses strictly to the `collapsedSize` (default: 46px).
- Internal registry component remains fully mounted and handles rendering the miniature visual icon blocks.
- **Critical Fix Notice:** In `FloatingWindow.tsx`, the `icon-only` drag header must **only** be rendered if `isCollapsed` is actually true (`{isCollapsed && panel.collapseMode === 'icon-only' ? ...}`). Do not render it when expanded if using standard headers. Also, ensure the standard drag mechanisms (the floating window wrappers or `data-move-handle="true"`) are properly attached to allow movement when expanded depending on the header variant used.

### 3. `hidden`
A zero-preservation collapse. When a window executes a collapse event, whether docked or floating, the container forces a `display: 'none'` removal from the layout. 

### 4. `custom`
Bypasses the unified toolkit auto-height or width behaviors. The body component remains mounted, the tab header remains, but the child handles custom internal states via subscribing to the `PanelContext`'s boolean parameter `isCollapsed`. 

## Integration
These features are controlled via contextual callbacks from the Unified State hooks:
```typescript
const { isCollapsed, toggleCollapse, updateWindowSize } = useContext(PanelContext);
```

### Auto-Resizing / Content Syncing
Panels rendered within this layout system (especially floating ones) can utilize `updateWindowSize(width?: number, height?: number)` to instruct the external layout engine to adapt to their internal geometry changes. 

For instance, navigating from a multi-column toolbar layout into a single-column setup can instantly push a width correction to the Engine, ensuring the window wraps nicely without forcing the user to manually click and shrink the bounds.

When integrating `icon-only` sidebars, ensure the inner UI is responsive to horizontal bounds.
