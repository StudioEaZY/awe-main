import React, { useState } from "react";
import { useWorkspaceActions } from "../../toolkit/WorkspaceContext";
import { HeaderProps } from "../../toolkit/PanelHeaders";
import { PanelContextMenu, ContextMenuActions } from "./PanelContextMenu";

export function HotspotContextMenu({
  children,
  headerProps,
}: {
  children: React.ReactNode;
  headerProps: HeaderProps;
}) {
  const [menuPos, setMenuPos] = useState<{ x: number; y: number } | null>(null);
  const actions = useWorkspaceActions();

  const handleContextMenu = (e: React.MouseEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setMenuPos({ x: e.clientX, y: e.clientY });
  };

  const contextActions: ContextMenuActions = {
    onUndock: () => headerProps.onUndock?.(),
    onDock: (id, zone) => headerProps.onDock?.(id, zone),
    onToggleFullScreen: (id) => headerProps.onToggleFullScreen?.(id),
    onPopout: (id, w, h) => headerProps.onPopout?.(id, w, h),
    onToggleCollapse: () => headerProps.toggleCollapse(),
    onClose: (id) => headerProps.onClose(id),
    onUpdatePanel: actions.onUpdatePanel,
  };

  return (
    <>
      <div onContextMenu={handleContextMenu} className="contents">
        {children}
      </div>
      {menuPos && (
        <PanelContextMenu
          panel={headerProps.panel}
          x={menuPos.x}
          y={menuPos.y}
          actions={contextActions}
          onCloseMenu={() => setMenuPos(null)}
        />
      )}
    </>
  );
}

export default HotspotContextMenu;
