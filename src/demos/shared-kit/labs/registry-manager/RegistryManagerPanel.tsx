import React, { useState, useEffect, useMemo } from 'react';
import { CommandDef } from '../../../../toolkit/CommandRegistry';
import { SeparatorType } from '../../../../toolkit/UniversalSeparator';
import { Panel } from '../../../../toolkit/types';

import { RegistryLook, RegistryManagerPanelProps } from './types';
import { useRegistryManagerData } from './useRegistryManagerData';
import { RegistryLookSwitcher } from './RegistryLookSwitcher';
import { ClassicLookView } from './ClassicLookView';
import { GridCustomizeLookView } from './GridCustomizeLookView';
import { StudioLookView } from './StudioLookView';

/**
 * RegistryManagerPanel (Clean Desktop Panel Component)
 * 
 * Zig-First Architecture:
 * - Pure reflection: Renders ONLY what is registered in globalCommandRegistry.
 * - Zero automatic mutation: Never registers tools eagerly on mount.
 * - Explicit user action: "Load Default Preset Tools" loads presets on demand.
 * - Separation of Concerns (SOC): Split into modular views (Classic, Grid/Customize, Studio).
 * - Full Docking Fidelity: Supports both floating overlay window and in-tree docked workspace panel usage.
 */
export const RegistryManagerPanel: React.FC<RegistryManagerPanelProps> = ({
  isOpen = true,
  isFloating = false,
  title = 'Registry Manager',
  defaultLook = 'grid',
  showLookSwitcher = true,
  commandRegistry,
  panelRegistry,
  enabled,
  onClose,
  onDockDragStart,
  onCreatePalette,
  onExecuteCommand,
  onResetToolbar,
  onTogglePanel,
  onLog,
  onLoadPresets,
  initialTab = 'toolbar',
  toolbarActionItems,
}) => {
  // Active Look: 'classic' | 'grid' | 'studio'
  const [activeLook, setActiveLook] = useState<RegistryLook>(defaultLook);

  useEffect(() => {
    setActiveLook(defaultLook);
  }, [defaultLook]);

  // Registry reflection data & handlers
  const {
    commands,
    panelDefs,
    selectedId,
    setSelectedId,
    selectedCommand,
    shortcutPolicyName,
    panelActiveStates,
    uniqueOrigins,
    uniqueSections,
    getCommandsByShortcut,
    handleTogglePolicy,
    handleLoadPresetTools,
    handleAssignShortcut,
    handleDeleteShortcut,
    handleExecute,
    handleTogglePanelActive,
  } = useRegistryManagerData({
    commandRegistry,
    panelRegistry,
    enabled,
    isOpen,
    onLog,
    onLoadPresets,
    onExecuteCommand,
    onTogglePanel,
  });

  const virtualPanel: Panel = useMemo(() => ({
    id: 'registry-manager-panel',
    title: activeLook === 'grid' ? 'Customize' : (title || 'Registry Manager'),
    variant: 'core',
    type: 'registry-manager',
    zone: 'center',
    headerVariant: 'default',
  }), [title, activeLook]);

  // Palette creation handlers
  const handleCreateNewPalette = (defaultItems?: CommandDef[]) => {
    const palTitle = prompt('Enter New Tool Palette Name:', 'Custom Palette');
    if (!palTitle) return;
    const initialCmds = defaultItems || (selectedCommand ? [selectedCommand] : []);
    onCreatePalette?.(palTitle, initialCmds);
    onLog?.(`Created new floating palette: "${palTitle}".`, 'success');
  };

  const handleAddCommandToPalette = () => {
    if (!selectedCommand) return;
    onCreatePalette?.(`Palette - ${selectedCommand.name}`, [selectedCommand]);
    onLog?.(`Added "${selectedCommand.name}" to floating palette window.`, 'success');
  };

  const handleInsertSeparator = (sepType: SeparatorType) => {
    const sepCmd = commands.find((c: CommandDef) => c.separatorType === sepType);
    if (sepCmd) {
      onLog?.(`Selected ${sepCmd.name}.`, 'info');
    } else {
      onLog?.(`Inserted ${sepType} separator marker.`, 'info');
    }
  };

  if (!isOpen || (isFloating && typeof document === 'undefined')) return null;

  const mainInterior = (
    <>
      {/* LOOK 1: CLASSIC VIEW */}
      {activeLook === 'classic' && (
        <ClassicLookView
          virtualPanel={virtualPanel}
          commands={commands}
          selectedId={selectedId}
          onSelectId={setSelectedId}
          selectedCommand={selectedCommand}
          shortcutPolicyName={shortcutPolicyName}
          uniqueOrigins={uniqueOrigins}
          getCommandsByShortcut={getCommandsByShortcut}
          onExecute={handleExecute}
          onAssignShortcut={handleAssignShortcut}
          onDeleteShortcut={handleDeleteShortcut}
          onCreateNewPalette={handleCreateNewPalette}
          onAddCommandToPalette={handleAddCommandToPalette}
          onInsertSeparator={handleInsertSeparator}
          onLoadPresetTools={handleLoadPresetTools}
          onLog={onLog}
        />
      )}

      {/* LOOK 2: CUSTOMIZE VIEW */}
      {activeLook === 'grid' && (
        <GridCustomizeLookView
          virtualPanel={virtualPanel}
          commands={commands}
          panelDefs={panelDefs}
          panelActiveStates={panelActiveStates}
          uniqueSections={uniqueSections}
          initialTab={initialTab}
          customToolbarActions={toolbarActionItems}
          onExecute={handleExecute}
          onResetToolbar={onResetToolbar}
          onLoadPresetTools={handleLoadPresetTools}
          onTogglePanelActive={handleTogglePanelActive}
          onClose={onClose}
          onLog={onLog}
        />
      )}

      {/* LOOK 3: STUDIO HYBRID VIEW */}
      {activeLook === 'studio' && (
        <StudioLookView
          commands={commands}
          selectedId={selectedId}
          onSelectId={setSelectedId}
          selectedCommand={selectedCommand}
          onExecute={handleExecute}
          onCreatePalette={onCreatePalette}
          onLoadPresetTools={handleLoadPresetTools}
          onLog={onLog}
        />
      )}
    </>
  );

  return (
    <div className="w-full h-full flex flex-col overflow-hidden bg-[#1a1a1a] text-neutral-200 text-xs font-sans select-none">
      {showLookSwitcher && (
        <div className="px-3 py-1.5 bg-[#222222] border-b border-neutral-800 flex items-center justify-between text-xs shrink-0">
          <div className="flex items-center gap-2">
            <span className="font-semibold text-neutral-200">
              {activeLook === 'grid' ? 'Customize' : (title || 'Registry Manager')}
            </span>
            <span className="text-[10px] text-neutral-400 font-mono">
              {commands.length} Commands &bull; {panelDefs.length} Panels
            </span>
          </div>

          <RegistryLookSwitcher
            activeLook={activeLook}
            onSelectLook={setActiveLook}
            shortcutPolicyName={shortcutPolicyName}
            onTogglePolicy={handleTogglePolicy}
          />
        </div>
      )}

      {mainInterior}
    </div>
  );
};

export const RegistryManagerModal = RegistryManagerPanel;
export default RegistryManagerPanel;
