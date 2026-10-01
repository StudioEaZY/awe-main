/**
 * PanelContextMenu (Toolkit Extended)
 * Universal, role-aware desktop context menu for AWE.
 * Modularized via Separation of Concerns (SOC) into `./context-menu/`:
 * - types.ts: ContextMenuActions, MenuItemDef, ContextMenuItem, PanelContextMenuProps, UsePanelContextMenuOptions
 * - SubmenuTearOffHandle.tsx: Tactile desktop grip handle for submenus
 * - MenuItemRow.tsx: Row rendering, icons, shortcuts, flyout positioning, and nested portals
 * - usePanelMenuItems.ts: Specification-aligned menu item builder
 * - PanelContextMenuView.tsx: Main context menu view, search filtering, and clamping
 * - usePanelContextMenu.tsx: Context menu mounting and lifecycle state hook
 */

export * from './context-menu';
import { PanelContextMenuView } from './context-menu/PanelContextMenuView';
export const PanelContextMenu = PanelContextMenuView;
export default PanelContextMenu;
