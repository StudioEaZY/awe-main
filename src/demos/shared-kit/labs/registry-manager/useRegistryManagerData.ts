import { useState, useEffect, useMemo, useCallback } from 'react';
import { CommandDef, CommandRegistry, globalCommandRegistry } from '../../../../toolkit/CommandRegistry';
import { PanelRegistry, globalPanelRegistry, PanelDefinition } from '../../../../toolkit/PanelRegistry';
import { globalControlRegistry } from '../../../../toolkit/ControlRegistry';
import { registerDefaultCommands } from '../../defaultCommands';

export interface UseRegistryManagerDataParams {
  /** Optional custom CommandRegistry instance (defaults to globalCommandRegistry) */
  commandRegistry?: CommandRegistry;
  /** Optional custom PanelRegistry instance (defaults to globalPanelRegistry) */
  panelRegistry?: PanelRegistry;
  /** Active subscription gate (defaults to isOpen ?? true). When false, strictly zero listeners are registered */
  enabled?: boolean;
  isOpen?: boolean;
  onLog?: (msg: string, type?: 'info' | 'success' | 'warn' | 'error') => void;
  onLoadPresets?: () => void;
  onExecuteCommand?: (command: CommandDef) => void;
  onTogglePanel?: (panelType: string, active: boolean) => void;
}

/**
 * useRegistryManagerData
 * Data hook providing pure reflection access to CommandRegistry and PanelRegistry.
 * 
 * Features & Invariants:
 * - Pluggable Registries: Operates on any injected CommandRegistry / PanelRegistry instance, falling back to global singletons.
 * - Zero-Footprint When Idle: When enabled is false (e.g. panel is unmounted or collapsed), zero event listeners or memory subscriptions are attached.
 * - Pure Reflection: Never registers tools or pollutes registries eagerly on mount.
 * - Explicit Actions: Preset loading is user-driven.
 */
export function useRegistryManagerData({
  commandRegistry = globalCommandRegistry,
  panelRegistry = globalPanelRegistry,
  enabled,
  isOpen = true,
  onLog,
  onLoadPresets,
  onExecuteCommand,
  onTogglePanel,
}: UseRegistryManagerDataParams) {
  const isSubscriptionActive = enabled ?? isOpen;

  const [commands, setCommands] = useState<CommandDef[]>(() => commandRegistry.getAll());
  const [panelDefs, setPanelDefs] = useState<PanelDefinition[]>(() => panelRegistry.getAllDefinitions());
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [shortcutPolicyName, setShortcutPolicyName] = useState<'standard' | 'scoped'>(() =>
    commandRegistry.getShortcutPolicyName()
  );

  // Active panel toggles for detailed list (Dynamic reflection from PanelRegistry)
  const [panelActiveStates, setPanelActiveStates] = useState<Record<string, boolean>>(() => {
    const initial: Record<string, boolean> = {};
    panelRegistry.getAllDefinitions().forEach((def) => {
      initial[def.type] = true;
    });
    return initial;
  });

  // Synchronize registries on mount / open / enabled change (Pure reflection: zero automatic mutations)
  useEffect(() => {
    // If subscriptions are gated off, do not attach listeners or perform reactive sync
    if (!isSubscriptionActive) return;

    setCommands(commandRegistry.getAll());
    const defs = panelRegistry.getAllDefinitions();
    setPanelDefs(defs);
    setShortcutPolicyName(commandRegistry.getShortcutPolicyName());
    setPanelActiveStates((prev) => {
      const next = { ...prev };
      defs.forEach((d) => {
        if (next[d.type] === undefined) next[d.type] = true;
      });
      return next;
    });

    const unsubscribe = commandRegistry.subscribe(() => {
      setCommands(commandRegistry.getAll());
      setShortcutPolicyName(commandRegistry.getShortcutPolicyName());
    });

    return () => {
      unsubscribe();
    };
  }, [isSubscriptionActive, commandRegistry, panelRegistry]);

  const handleTogglePolicy = useCallback(() => {
    const next = shortcutPolicyName === 'scoped' ? 'standard' : 'scoped';
    commandRegistry.setShortcutPolicy(next);
    setShortcutPolicyName(next);
    onLog?.(`Switched CommandRegistry shortcut policy to ${next.toUpperCase()} policy.`, 'info');
  }, [shortcutPolicyName, commandRegistry, onLog]);

  /**
   * Explicit, user-triggered action to load default preset tools.
   * In alignment with pure reflection principles: the panel never
   * pollutes global registries eagerly.
   */
  const handleLoadPresetTools = useCallback(() => {
    if (onLoadPresets) {
      onLoadPresets();
    } else {
      registerDefaultCommands();
    }
    setCommands(commandRegistry.getAll());
    onLog?.('Loaded default preset tools into registry.', 'success');
  }, [onLoadPresets, commandRegistry, onLog]);

  // Selected command object
  const selectedCommand = useMemo(() => {
    return commands.find((c: CommandDef) => c.id === selectedId) || null;
  }, [commands, selectedId]);

  // Unique origin lists for filter dropdown
  const uniqueOrigins = useMemo(() => {
    const set = new Set<string>();
    commands.forEach((c: CommandDef) => {
      const orig = c.plugin || 'Core';
      set.add(orig);
    });
    return ['All', ...Array.from(set).sort()];
  }, [commands]);

  // Unique sections for Look 2 Grid
  const uniqueSections = useMemo(() => {
    const set = new Set<string>();
    commands.forEach((c: CommandDef) => {
      if (c.section) set.add(c.section);
    });
    return ['All Tools', ...Array.from(set).sort()];
  }, [commands]);

  const handleAssignShortcut = useCallback((shortcut: string) => {
    if (!selectedCommand) return;
    const ok = commandRegistry.assignShortcut(selectedCommand.id, shortcut);
    if (ok) {
      onLog?.(`Shortcut "${shortcut}" assigned to "${selectedCommand.name}".`, 'success');
    }
  }, [selectedCommand, commandRegistry, onLog]);

  const handleDeleteShortcut = useCallback(() => {
    if (!selectedCommand) return;
    commandRegistry.assignShortcut(selectedCommand.id, '');
    onLog?.(`Shortcut cleared from "${selectedCommand.name}".`, 'info');
  }, [selectedCommand, commandRegistry, onLog]);

  const handleExecute = useCallback((cmd?: CommandDef) => {
    const target = cmd || selectedCommand;
    if (!target) return;
    if (target.execute) {
      target.execute();
      onLog?.(`Executed: [${target.type?.toUpperCase() || 'CMD'}] ${target.name}`, 'success');
    } else if (onExecuteCommand) {
      onExecuteCommand(target);
    } else {
      onLog?.(`Executed: [${target.type?.toUpperCase() || 'CMD'}] ${target.name}`, 'info');
    }
  }, [selectedCommand, onExecuteCommand, onLog]);

  const handleTogglePanelActive = useCallback((panelType: string) => {
    setPanelActiveStates((prev) => {
      const next = !prev[panelType];
      onTogglePanel?.(panelType, next);
      onLog?.(
        `${next ? 'Activated' : 'Deactivated'} panel [${panelType}] in active workspace`,
        next ? 'success' : 'info'
      );
      return { ...prev, [panelType]: next };
    });
  }, [onTogglePanel, onLog]);

  const getCommandsByShortcut = useCallback((shortcut: string): CommandDef[] => {
    return commandRegistry.getCommandsByShortcut(shortcut);
  }, [commandRegistry]);

  const panelControls = useMemo(() => globalControlRegistry.list(), []);

  return {
    commands,
    panelDefs,
    panelControls,
    selectedId,
    setSelectedId,
    selectedCommand,
    shortcutPolicyName,
    panelActiveStates,
    uniqueOrigins,
    uniqueSections,
    commandRegistry,
    panelRegistry,
    getCommandsByShortcut,
    handleTogglePolicy,
    handleLoadPresetTools,
    handleAssignShortcut,
    handleDeleteShortcut,
    handleExecute,
    handleTogglePanelActive,
  };
}
