import React from "react";
import { Panel } from "./types";
import { globalPanelRegistry } from "./PanelRegistry";

export interface PanelBodyProps {
  panel: Panel;
  children?: React.ReactNode;
  Component?: React.ComponentType<any> | React.ReactNode;
  allowInwardDocking?: boolean;
  draggedPanel?: Panel | null;
  className?: string;
  style?: React.CSSProperties;
}

/**
 * Baremetal PanelBody Primitive
 * Blank box by default.
 * Resolves content via:
 * 1. Explicit children (slot model)
 * 2. Explicit Component prop
 * 3. panel.component property (ComponentType or ReactNode)
 * 4. Registry lookup via globalPanelRegistry.get(panel.type)
 * 5. Fallback placeholder
 *
 * For Core Panels (or when allowInwardDocking is true):
 * - Static orientation forced to fill/stretch (flex-1 w-full h-full min-w-0 min-h-0)
 * - Exposes inward docking zones (top, bottom, left, right, center) when a panel is being dragged.
 */
export const PanelBody: React.FC<PanelBodyProps> = ({
  panel,
  children,
  Component,
  allowInwardDocking = false,
  draggedPanel,
  className = "",
  style,
}) => {
  const isCore = panel.variant === "core";
  const showInwardZones = (allowInwardDocking || isCore) && draggedPanel && draggedPanel.id !== panel.id;

  const renderContent = () => {
    // Resolve active tab if panel is stacked with multiple tabs
    const tabs = panel.state?.tabs;
    const activeTabId = panel.state?.activeTabId || (tabs && tabs[0]?.id);
    const activeTab = tabs && Array.isArray(tabs) && tabs.length > 0
      ? (tabs.find((t: any) => t.id === activeTabId) || tabs[0])
      : null;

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

    // 3. Component attached to active tab or Panel object descriptor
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

    // 4. Registry lookup for targetType
    const RegistryComponent = globalPanelRegistry.get(targetType);
    if (RegistryComponent) {
      return <RegistryComponent panel={panel} />;
    }

    // 5. Retro customContent fallback
    if (panel.customContent) {
      return (
        <div className="p-4 text-xs font-mono whitespace-pre-wrap text-neutral-700 dark:text-neutral-300">
          {panel.customContent}
        </div>
      );
    }

    // 6. Graceful unregistered fallback
    return (
      <div className="p-4 text-xs text-neutral-400">
        {activeTab ? `Tab "${activeTab.title}" (${targetType})` : `Unregistered panel type: ${panel.type}`}
      </div>
    );
  };

  const isCircle = Boolean(panel.state?.shape === 'circle' || panel.state?.isCircle);

  return (
    <div
      className={`relative flex-1 w-full h-full min-w-0 min-h-0 ${isCircle ? 'overflow-visible flex items-center justify-center' : 'overflow-hidden'} ${
        isCore ? "flex flex-col" : ""
      } ${className}`}
      style={style}
      data-panel-body={panel.id}
    >
      {/* Primary Content */}
      <div className={`flex-1 w-full h-full min-w-0 min-h-0 relative ${isCircle ? 'overflow-visible flex items-center justify-center' : ''}`}>
        {renderContent()}
      </div>

      {/* Inward Docking Zones (Native for Core Panels or when explicitly enabled) */}
      {showInwardZones && (
        <div className="absolute inset-0 pointer-events-none z-[100]">
          {/* Top Edge */}
          <div
            className="absolute top-0 left-0 right-0 h-8 pointer-events-auto bg-sky-500/10 hover:bg-sky-500/25 border-b border-dashed border-sky-400/40 hover:border-sky-400 transition-colors spatial-drop-zone cursor-cell"
            data-zone-id={panel.id}
            data-zone-pos="top"
            title={`Dock above ${panel.title}`}
          />
          {/* Bottom Edge */}
          <div
            className="absolute bottom-0 left-0 right-0 h-8 pointer-events-auto bg-sky-500/10 hover:bg-sky-500/25 border-t border-dashed border-sky-400/40 hover:border-sky-400 transition-colors spatial-drop-zone cursor-cell"
            data-zone-id={panel.id}
            data-zone-pos="bottom"
            title={`Dock below ${panel.title}`}
          />
          {/* Left Edge */}
          <div
            className="absolute top-0 bottom-0 left-0 w-8 pointer-events-auto bg-sky-500/10 hover:bg-sky-500/25 border-r border-dashed border-sky-400/40 hover:border-sky-400 transition-colors spatial-drop-zone cursor-cell"
            data-zone-id={panel.id}
            data-zone-pos="left"
            title={`Dock left of ${panel.title}`}
          />
          {/* Right Edge */}
          <div
            className="absolute top-0 bottom-0 right-0 w-8 pointer-events-auto bg-sky-500/10 hover:bg-sky-500/25 border-l border-dashed border-sky-400/40 hover:border-sky-400 transition-colors spatial-drop-zone cursor-cell"
            data-zone-id={panel.id}
            data-zone-pos="right"
            title={`Dock right of ${panel.title}`}
          />
          {/* Center / Stack Tab */}
          <div
            className="absolute inset-8 pointer-events-auto bg-sky-500/5 hover:bg-sky-500/20 border border-dashed border-sky-400/30 hover:border-sky-400/60 transition-colors spatial-drop-zone cursor-copy flex items-center justify-center"
            data-zone-id={panel.id}
            data-zone-pos="center"
            title={`Stack/Tab with ${panel.title}`}
          >
            <span className="opacity-75 hover:opacity-100 text-[10px] uppercase font-bold tracking-widest text-sky-400 bg-neutral-900/90 px-2.5 py-1 rounded shadow-sm pointer-events-none">
              Stack / Tab
            </span>
          </div>
        </div>
      )}
    </div>
  );
};

export default PanelBody;
