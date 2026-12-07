import React from "react";
import { Panel } from "./types";
import { globalPanelRegistry } from "./PanelRegistry";
import { globalShapeRegistry } from "./ShapeRegistry";
import { WorkspaceContext } from "./WorkspaceContext";
import { ViewSlotAnchor } from "./ViewSlotAnchor";
import { isPersistentViewEligible } from "./PersistentViewHost";

export interface PanelBodyProps {
  panel: Panel;
  children?: React.ReactNode;
  Component?: React.ComponentType<any> | React.ReactNode;
  allowInwardDocking?: boolean;
  draggedPanel?: Panel | null;
  isFloating?: boolean;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Baremetal PanelBody Primitive
 * Blank box by default.
 * When mounted inside WorkspaceLayout with PersistentViewHost enabled, renders a ViewSlotAnchor
 * so component instances never unmount on dock, float, inward split, or tab switches.
 * Falls back to direct inline rendering for standalone usage, app-frame, circle, or JSX children overrides.
 */
export const PanelBody: React.FC<PanelBodyProps> = ({
  panel,
  children,
  Component,
  isFloating = false,
  className = "",
  style,
}) => {
  const isCore = panel.variant === "core";
  const workspaceCtx = React.useContext(WorkspaceContext);

  const tabs = panel.state?.tabs;
  const activeTabId = panel.state?.activeTabId || (tabs && tabs[0]?.id);
  const activeTab = tabs && Array.isArray(tabs) && tabs.length > 0
    ? (tabs.find((t: any) => t.id === activeTabId) || tabs[0])
    : null;

  const hasInlineOverride =
    (children !== undefined && children !== null && !activeTab) ||
    Boolean(Component && !activeTab);

  const usePersistentSlot = Boolean(
    workspaceCtx?.viewLifetimeManager &&
    !hasInlineOverride &&
    isPersistentViewEligible(panel)
  );

  const renderContent = () => {
    const targetType = activeTab?.type || panel.type;

    // 1. Direct children passed as JSX slot (if not stacked or overriding)
    if (children !== undefined && children !== null && !activeTab) {
      return children;
    }

    // 2. Component passed as direct prop
    if (Component && !activeTab) {
      if (React.isValidElement(Component)) return Component;
      const Comp = Component as React.ComponentType<any>;
      return <Comp panel={panel} />;
    }

    // 3. Persistent View Slot Anchor (Zero-Remount Lifetime)
    if (usePersistentSlot) {
      const viewId = activeTab?.id || panel.id;
      return (
        <ViewSlotAnchor
          viewId={viewId}
          panel={panel}
          isFloating={isFloating}
          visible={!panel.isCollapsed}
        />
      );
    }

    // 4. Component attached to active tab or Panel object descriptor (standalone fallback)
    if (activeTab?.component) {
      if (React.isValidElement(activeTab.component)) return activeTab.component;
      const TabComp = activeTab.component as React.ComponentType<any>;
      return <TabComp panel={panel} />;
    }

    if (panel.component && !activeTab) {
      if (React.isValidElement(panel.component)) return panel.component;
      const PanelComp = panel.component as React.ComponentType<any>;
      return <PanelComp panel={panel} />;
    }

    // 5. Registry lookup for targetType
    const RegistryComponent = globalPanelRegistry.get(targetType);
    if (RegistryComponent) {
      return <RegistryComponent panel={panel} />;
    }

    // 6. Retro customContent fallback
    if (panel.customContent) {
      return (
        <div className="p-4 text-xs font-mono whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
          {panel.customContent}
        </div>
      );
    }

    // 7. Graceful unregistered fallback
    return (
      <div className="p-4 text-xs text-neutral-400">
        {activeTab ? `Tab "${activeTab.title}" (${targetType})` : `Unregistered panel type: ${panel.type}`}
      </div>
    );
  };

  const isCustomShape = globalShapeRegistry.isCustomShape(panel);

  return (
    <div
      className={`relative flex-1 w-full h-full min-w-0 min-h-0 ${isCustomShape ? 'overflow-visible flex items-center justify-center' : 'overflow-hidden'} ${
        isCore ? "flex flex-col" : ""
      } ${className}`}
      style={style}
      data-panel-body={panel.id}
    >
      {/* Primary Content */}
      <div className={`flex-1 w-full h-full min-w-0 min-h-0 relative ${isCustomShape ? 'overflow-visible flex items-center justify-center' : ''}`}>
        {renderContent()}
      </div>
    </div>
  );
};

export default PanelBody;
