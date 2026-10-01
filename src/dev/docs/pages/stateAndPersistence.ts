import { DocPage } from '../types';

export const STATE_AND_PERSISTENCE_PAGES: DocPage[] = [
  {
    id: 'persist-layouts',
    slug: 'persist-layouts',
    title: 'Layout Persistence & Serialization',
    category: 'State & Persistence',
    description: 'LocalStorage layout schemas, custom presets, and hydration.',
    content: `
# Layout Persistence & Serialization

AWE serializes workspace state to JSON for storage in \`localStorage\` or remote databases.

## Schema

\`\`\`typescript
export interface Layout {
  id: string;               // Unique layout ID
  name: string;             // Human-readable title
  panels: PanelDescriptor[];// Serializable panel descriptors
  leftWidth: number;        // Left column width
  rightWidth: number;       // Right column width
  bottomHeight: number;     // Bottom shelf height
  isSystem?: boolean;       // System default layout flag
}
\`\`\`

## Serialization Rules
- Only primitives and string identifiers are stored.
- Functions, React nodes, and class instances are never stored in state.
    `
  },
  {
    id: 'ubiquitous-language',
    slug: 'ubiquitous-language',
    title: 'Ubiquitous Language & Spatial Operations',
    category: 'State & Persistence',
    description: 'Domain-driven terminology, 10 core spatial operations, active tab peeling, and stack resolution rules.',
    content: `
# Ubiquitous Language & Spatial Operations

AWE strictly distinguishes the 10 fundamental spatial operations to eliminate ambiguity:

## The 10 Core Spatial Operations
1. **Stacking**: Layering panels into the same slot sharing tabs (\`PanelHeader\`). Represented by \`panel.state.tabs\` (\`TabItem[]\`), \`panel.state.activeTabId\`, and managed via \`TabManager.ts\`. NOT Grouping, NOT Splitting.
2. **Docking**: Snapping a floating panel into a static structural zone (\`left\`, \`right\`, \`bottom\`, \`top\`, or inward leaf node).
3. **Grouping**: Orchestrating multiple distinct child panels as one unified window container (\`variant: 'window'\`) sharing a single group handle.
4. **Splitting**: Dividing a single container into two adjacent sub-regions along an axis separated by a proportional resize divider (\`UniversalSeparator.tsx\`).
5. **Floating**: Detaching a panel from the layout grid into an unconstrained 2D coordinate space (\`zone: 'floating'\`, \`floatingPos\`).
6. **Peeling**: Extracting an individual active tab out of a multi-tab stack via its grip handle (\`PanelHandle\`) to dock independently without disturbing the remaining stack.
7. **Inward Docking**: Docking directly into another panel's body via directional compass targets (\`top\`, \`bottom\`, \`left\`, \`right\`, \`center\`).
8. **Anchoring & Pinning**: Fixing a panel to a viewport edge with minimized footprint or slide-out drawer behavior (\`isCollapsed\`, \`collapseMode\`).
9. **Tiling & Zoning**: Addressable structural node layout maintaining proportional weights across sibling panes (\`EaZYZoning.tsx\`).
10. **Popout**: Extracting a panel into an isolated external browser window via \`window.open\` and cross-window IPC.

## Chrome Primitives Responsibility
- **PanelTitlebar (OS Upper Bar)**: Window controls + moves entire window container. Visible when floating; hidden when docked.
- **PanelHeader (Tab Strip)**: Houses tabs when stacked (\`isTab: true\`). Dragging reorders tabs in the strip (\`TabManager.reorder\`).
- **PanelHandle (Grip Hotspot)**: Initiates dock drag. When used on a multi-tab stack (\`tabs.length > 1\`), it peels and docks ONLY the active tab!

## Single-Tab Stack Resolution Rules
When an active tab is peeled leaving only 1 tab in the container:
- **Auto-Stacks (\`stackSource: 'auto'\`)**:
  - Created by drop-to-stack or *"Add New Tab to Stack"*.
  - **Floating**: Immediately auto-resolves into a regular standard panel (\`isTab: false\`, tab strip dissolved).
  - **Docked**: Remains a tabbed panel while docked; auto-resolves only if later undocked into a floating window.
- **Manual Stacks (\`stackSource: 'manual'\`)**:
  - Created manually via single panel context menu (*"Convert to Tab"*). Remains a tabbed container in all cases (docked and floating), preserving user intent.
    `
  }
];
