export type CommandType = 'Command' | 'Tool' | 'Action' | 'Toggle' | 'Separator' | string;
export type CommandSource = 'developer' | 'user' | 'system' | 'plugin';

/**
 * CommandContext
 * Decoupled context passed to context validators (canExecute, isVisible) and handlers.
 * Replaces React closures with pure state inputs.
 */
export interface CommandContext {
  activePanelId?: string;
  focusedPanelId?: string;
  targetPanelId?: string;
  activeContextId?: string;
  isTextInputFocused?: boolean;
  toolMode?: string;
  selection?: any;
  workspace?: any;
  store?: any;
  [key: string]: any;
}

/**
 * CommandDef (Command Registry 2.0 Modern Operator Pattern)
 * Inspired by desktop workstation command architectures.
 * 
 * 1. Static Metadata   : Canonical namespaced dot-notation string ID, aliases, shortcuts, plugin, and icons.
 * 2. Context Validator : canExecute(ctx) (disabled/grayed out) & isVisible(ctx) (hidden).
 * 3. Decoupled Handler : handler(ctx, args) pure logic with fallback to execute(ctx).
 */
export interface CommandDef {
  /** Canonical dot-notation string identifier (e.g., 'awe.panel.float', 'awe.layout.reset') */
  id: string;
  /** Human-readable display label */
  name: string;
  /** Optional backwards-compatibility or user aliases (e.g. ['cmd:panel-float']) */
  aliases?: string[];
  /** Detailed description or tooltip */
  information?: string;
  /** Default or user-assigned keybinding */
  shortcut?: string;
  /** Plugin or system domain grouping (e.g., 'Workspace', 'Windowing', 'Layout') */
  plugin?: string;
  /** Sub-section grouping (e.g., 'Layout', 'Navigation', 'Panels') */
  section?: string;
  /** Operator type */
  type?: CommandType;
  /** Separator styling if type === 'Separator' */
  separatorType?: 'icon' | 'group' | 'fill';
  /** Custom thickness or size */
  size?: number;
  /** Icon identifier resolved from iconRegistry */
  icon?: string;
  /** Origin source of the command */
  source?: CommandSource;
  /** Interactive options modal toggle */
  optionsMode?: boolean;
  /** Execution scope constraint (e.g. 'Global', 'Panel') - Backwards-compatible alias */
  restrictTo?: string;
  /** Panel focus constraint: only active when keyboard focus is in this panel */
  focusPanel?: string;
  /** Document / canvas context constraint: only active when this context is current */
  activeContext?: string;
  /** If true, this command definition is permanent and never removed when components unmount */
  static?: boolean;

  /**
   * Context Validator: Returns false to disable or gray out the command in menus/palettes.
   * Equivalent to Blender's poll(ctx).
   */
  canExecute?: (ctx: CommandContext) => boolean;

  /**
   * Visibility Validator: Returns false to completely hide the command from menus/palettes.
   */
  isVisible?: (ctx: CommandContext) => boolean;

  /**
   * Modern Decoupled Handler: Pure state transformation or action receiving resolved context.
   */
  handler?: (ctx: CommandContext, args?: any) => any;

  /**
   * Backwards-compatibility fallback execution closure.
   */
  execute?: (context?: any) => void;
}

export interface CommandFilterQuery {
  name?: string;
  shortcut?: string;
  plugin?: string;
  type?: string;
  source?: CommandSource;
}

export interface ShortcutResolutionContext extends CommandContext {
  activePanelId?: string;
  focusedPanelId?: string;
  targetPanelId?: string;
  toolMode?: string;
  workspaceId?: string;
  [key: string]: any;
}

export interface ShortcutResolutionOptions {
  isShift?: boolean;
  isConsecutive?: boolean;
}

/**
 * IShortcutPolicy
 * Strategy interface governing keybinding resolution, collision handling, and tool cycling.
 * 
 * Decouples shortcut resolution math from CommandRegistry core storage.
 */
export interface IShortcutPolicy {
  readonly name: 'standard' | 'scoped';
  register(shortcut: string, commandId: string, cmd: CommandDef): void;
  unregister(shortcut: string, commandId: string): void;
  resolve(
    shortcut: string,
    ctx: ShortcutResolutionContext,
    options?: ShortcutResolutionOptions
  ): CommandDef | undefined;
  getCommandsForShortcut(shortcut: string): string[];
  getConflicts(): Map<string, string[]>;
  clear(): void;
}

/**
 * StandardShortcutPolicy
 * 1:1 Direct flat mapping designed for simple applications (<3 min setup).
 * 
 * Invariants:
 * - Direct O(1) map lookup (shortcut -> commandId).
 * - Zero scope hierarchy or focus-chain traversal.
 * - Detects and logs collision warnings when duplicate keys are registered.
 */
export class StandardShortcutPolicy implements IShortcutPolicy {
  readonly name = 'standard' as const;
  private bindings = new Map<string, string>(); // lowercase shortcut -> commandId
  private conflicts = new Map<string, string[]>(); // lowercase shortcut -> colliding commandIds
  private registryRef?: CommandRegistry;

  constructor(registry?: CommandRegistry) {
    this.registryRef = registry;
  }

  setRegistry(registry: CommandRegistry): void {
    this.registryRef = registry;
  }

  register(shortcut: string, commandId: string, _cmd: CommandDef): void {
    const key = shortcut.trim().toLowerCase();
    if (!key) return;

    if (this.bindings.has(key)) {
      const existingId = this.bindings.get(key)!;
      if (existingId !== commandId) {
        let conflictList = this.conflicts.get(key);
        if (!conflictList) {
          conflictList = [existingId];
          this.conflicts.set(key, conflictList);
        }
        if (!conflictList.includes(commandId)) {
          conflictList.push(commandId);
        }
        console.warn(
          `[AWE Shortcut Collision] Shortcut "${shortcut}" registered for "${commandId}" overwrote existing command "${existingId}". ` +
          `Use ScopedShortcutPolicy to enable multi-context shortcuts or tool group cycling.`
        );
      }
    }

    this.bindings.set(key, commandId);
  }

  unregister(shortcut: string, commandId: string): void {
    const key = shortcut.trim().toLowerCase();
    if (this.bindings.get(key) === commandId) {
      this.bindings.delete(key);
    }
    const conflictList = this.conflicts.get(key);
    if (conflictList) {
      const updated = conflictList.filter((id) => id !== commandId);
      if (updated.length <= 1) {
        this.conflicts.delete(key);
      } else {
        this.conflicts.set(key, updated);
      }
    }
  }

  resolve(
    shortcut: string,
    _ctx: ShortcutResolutionContext,
    _options?: ShortcutResolutionOptions
  ): CommandDef | undefined {
    const key = shortcut.trim().toLowerCase();
    const commandId = this.bindings.get(key);
    if (!commandId) return undefined;
    return this.registryRef?.get(commandId);
  }

  getCommandsForShortcut(shortcut: string): string[] {
    const key = shortcut.trim().toLowerCase();
    const cmdId = this.bindings.get(key);
    return cmdId ? [cmdId] : [];
  }

  getConflicts(): Map<string, string[]> {
    return new Map(this.conflicts);
  }

  clear(): void {
    this.bindings.clear();
    this.conflicts.clear();
  }
}

/**
 * ScopedShortcutPolicy
 * Context-aware multi-binding policy designed for pro creative desktop suites (Photoshop / Blender / CAD).
 * 
 * Invariants:
 * - Multi-binding list storage (Map<string, string[]>).
 * - 4-Tier Candidate Resolution Pipeline:
 *    1. Source Authority (User Custom > Developer/System Default)
 *    2. Focus Hierarchy / Scope Depth (Local Panel Scope > Global)
 *    3. Runtime Guard Validation (cmd.canExecute(ctx) !== false)
 *    4. Tie-Breaker / Tool Group Cycling (Repeated Keypress or Shift+Key)
 */
export class ScopedShortcutPolicy implements IShortcutPolicy {
  readonly name = 'scoped' as const;
  private bindings = new Map<string, string[]>(); // lowercase shortcut -> commandIds[]
  private cycleIndexMap = new Map<string, number>(); // lowercase shortcut -> active cycle index
  private lastTriggerTimeMap = new Map<string, number>(); // lowercase shortcut -> timestamp
  private registryRef?: CommandRegistry;

  constructor(registry?: CommandRegistry) {
    this.registryRef = registry;
  }

  setRegistry(registry: CommandRegistry): void {
    this.registryRef = registry;
  }

  register(shortcut: string, commandId: string, _cmd: CommandDef): void {
    const key = shortcut.trim().toLowerCase();
    if (!key) return;

    let list = this.bindings.get(key);
    if (!list) {
      list = [];
      this.bindings.set(key, list);
    }
    if (!list.includes(commandId)) {
      list.push(commandId);
    }
  }

  unregister(shortcut: string, commandId: string): void {
    const key = shortcut.trim().toLowerCase();
    const list = this.bindings.get(key);
    if (!list) return;

    const filtered = list.filter((id) => id !== commandId);
    if (filtered.length === 0) {
      this.bindings.delete(key);
      this.cycleIndexMap.delete(key);
      this.lastTriggerTimeMap.delete(key);
    } else {
      this.bindings.set(key, filtered);
    }
  }

  resolve(
    shortcut: string,
    ctx: ShortcutResolutionContext,
    options?: ShortcutResolutionOptions
  ): CommandDef | undefined {
    const key = shortcut.trim().toLowerCase();
    const candidateIds = this.bindings.get(key);
    if (!candidateIds || candidateIds.length === 0 || !this.registryRef) {
      return undefined;
    }

    // Resolve candidates to CommandDef objects
    const candidates = candidateIds
      .map((id) => this.registryRef!.get(id))
      .filter((cmd): cmd is CommandDef => Boolean(cmd));

    if (candidates.length === 0) return undefined;

    // -------------------------------------------------------------
    // Tier 1: Source Authority (User Customizations > Defaults)
    // -------------------------------------------------------------
    const userCandidates = candidates.filter((c) => c.source === 'user');
    let workingSet = userCandidates.length > 0 ? userCandidates : candidates;

    // -------------------------------------------------------------
    // Tier 2: Focus Hierarchy & Scope Depth (FocusPanel > ActiveContext > Global)
    // -------------------------------------------------------------
    const scoredCandidates = workingSet.map((cmd) => {
      let scopeScore = 0;
      let hasRestriction = false;

      // 1. Focus Panel Match (e.g. F2 rename in Outliner) -> Score 50
      if (cmd.focusPanel) {
        hasRestriction = true;
        const target = cmd.focusPanel.toLowerCase();
        const focusedId = ctx.focusedPanelId?.toLowerCase();
        const activeId = ctx.activePanelId?.toLowerCase();
        if (target === focusedId || target === activeId) {
          scopeScore += 50;
        } else {
          return { cmd, scopeScore: -1 }; // Non-matching focusPanel excludes candidate
        }
      }

      // 2. Active Context Match (e.g. B brush in Raster/Vector context) -> Score 30
      if (cmd.activeContext) {
        hasRestriction = true;
        const target = cmd.activeContext.toLowerCase();
        const activeCtxId = ctx.activeContextId?.toLowerCase();
        const toolMode = ctx.toolMode?.toLowerCase();
        if (target === activeCtxId || target === toolMode) {
          scopeScore += 30;
        } else {
          return { cmd, scopeScore: -1 }; // Non-matching activeContext excludes candidate
        }
      }

      // 3. Backwards-compatible restrictTo (checks focus panel, active context, or workspace)
      if (cmd.restrictTo && !cmd.focusPanel && !cmd.activeContext) {
        hasRestriction = true;
        const restrict = cmd.restrictTo.toLowerCase();
        const focusedId = ctx.focusedPanelId?.toLowerCase();
        const activeId = ctx.activePanelId?.toLowerCase();
        const activeCtxId = ctx.activeContextId?.toLowerCase();
        const activeType = ctx.activePanel?.type?.toLowerCase();
        const toolMode = ctx.toolMode?.toLowerCase();
        const workspaceId = ctx.workspaceId?.toLowerCase();

        const isExactMatch =
          restrict === focusedId ||
          restrict === activeId ||
          restrict === activeCtxId ||
          restrict === activeType ||
          restrict === toolMode ||
          restrict === workspaceId;

        if (isExactMatch) {
          // If it matches focused panel directly, score as panel match (50), else context match (30)
          scopeScore += (restrict === focusedId || restrict === activeId) ? 50 : 30;
        } else {
          return { cmd, scopeScore: -1 }; // Out-of-scope
        }
      }

      // 4. Global fallback (no restrictions defined) -> Score 10
      if (!hasRestriction) {
        scopeScore = 10;
      }

      return { cmd, scopeScore };
    });

    // Eliminate out-of-scope candidates
    const inScopeCandidates = scoredCandidates.filter((item) => item.scopeScore >= 0);
    if (inScopeCandidates.length === 0) {
      return undefined;
    }

    // Pick candidates with the maximum scope score (favor local over global)
    const maxScopeScore = Math.max(...inScopeCandidates.map((item) => item.scopeScore));
    let topScopeCandidates = inScopeCandidates
      .filter((item) => item.scopeScore === maxScopeScore)
      .map((item) => item.cmd);

    // -------------------------------------------------------------
    // Tier 3: Runtime Guard (canExecute validator)
    // -------------------------------------------------------------
    const executableCandidates = topScopeCandidates.filter((cmd) => {
      if (!cmd.canExecute) return true;
      return cmd.canExecute(ctx);
    });

    if (executableCandidates.length === 0) {
      return undefined;
    }
    if (executableCandidates.length === 1) {
      return executableCandidates[0];
    }

    // -------------------------------------------------------------
    // Tier 4: Tie-Breaker & Tool Group Cycling (Repeated Key / Shift+Key)
    // -------------------------------------------------------------
    const now = Date.now();
    const lastTime = this.lastTriggerTimeMap.get(key) || 0;
    const isConsecutive = options?.isConsecutive || (now - lastTime < 1500);
    this.lastTriggerTimeMap.set(key, now);

    let currentIndex = this.cycleIndexMap.get(key) ?? 0;
    if (isConsecutive || options?.isShift) {
      currentIndex = (currentIndex + 1) % executableCandidates.length;
    } else {
      currentIndex = currentIndex % executableCandidates.length;
    }
    this.cycleIndexMap.set(key, currentIndex);

    return executableCandidates[currentIndex];
  }

  getCommandsForShortcut(shortcut: string): string[] {
    const key = shortcut.trim().toLowerCase();
    return this.bindings.get(key) ? [...this.bindings.get(key)!] : [];
  }

  getConflicts(): Map<string, string[]> {
    const conflicts = new Map<string, string[]>();
    for (const [key, ids] of this.bindings.entries()) {
      if (ids.length > 1) {
        conflicts.set(key, [...ids]);
      }
    }
    return conflicts;
  }

  clear(): void {
    this.bindings.clear();
    this.cycleIndexMap.clear();
    this.lastTriggerTimeMap.clear();
  }
}

/**
 * CommandRegistry (Baremetal Core Registry 2.0)
 * Central catalog of all executable actions, tools, operators, and scripts.
 * 
 * Guarantees:
 * - Canonical dot-notation string identities as the single source of truth.
 * - Dual-map architecture: One canonical map + One alias lookup map.
 * - Single Unified Registry with Swappable Shortcut Strategy (IShortcutPolicy).
 * - Central active context fallback for global hotkeys and headless invocation.
 */
export class CommandRegistry {
  private commands = new Map<string, CommandDef>();
  private aliasMap = new Map<string, string>(); // alias -> canonical id
  private shortcutPolicy: IShortcutPolicy;
  private listeners = new Set<() => void>();
  private contextProvider?: () => CommandContext;

  constructor(options?: { policy?: 'standard' | 'scoped' | IShortcutPolicy }) {
    if (options?.policy) {
      if (typeof options.policy === 'string') {
        this.shortcutPolicy =
          options.policy === 'standard'
            ? new StandardShortcutPolicy(this)
            : new ScopedShortcutPolicy(this);
      } else {
        this.shortcutPolicy = options.policy;
        if ('setRegistry' in this.shortcutPolicy && typeof (this.shortcutPolicy as any).setRegistry === 'function') {
          (this.shortcutPolicy as any).setRegistry(this);
        }
      }
    } else {
      // Default out-of-the-box to ScopedShortcutPolicy for pro desktop capabilities
      this.shortcutPolicy = new ScopedShortcutPolicy(this);
    }
  }

  /**
   * Sets the active shortcut strategy policy.
   * Seamlessly re-registers all commands under the new policy.
   */
  setShortcutPolicy(policy: IShortcutPolicy | 'standard' | 'scoped'): void {
    const newPolicy =
      typeof policy === 'string'
        ? policy === 'standard'
          ? new StandardShortcutPolicy(this)
          : new ScopedShortcutPolicy(this)
        : policy;

    if ('setRegistry' in newPolicy && typeof (newPolicy as any).setRegistry === 'function') {
      (newPolicy as any).setRegistry(this);
    }

    newPolicy.clear();
    for (const cmd of this.commands.values()) {
      if (cmd.shortcut) {
        newPolicy.register(cmd.shortcut, cmd.id, cmd);
      }
    }

    this.shortcutPolicy = newPolicy;
    this.notify();
  }

  /**
   * Retrieves the active shortcut policy strategy.
   */
  getShortcutPolicy(): IShortcutPolicy {
    return this.shortcutPolicy;
  }

  /**
   * Returns whether the active shortcut policy is 'standard' or 'scoped'.
   */
  getShortcutPolicyName(): 'standard' | 'scoped' {
    return this.shortcutPolicy.name;
  }

  /**
   * Registers a global context provider (e.g. from the active workspace store).
   * When commands are executed or validated without an explicit ctx argument,
   * the registry automatically falls back to this provider.
   */
  setContextProvider(provider: () => CommandContext): void {
    this.contextProvider = provider;
  }

  /**
   * Retrieves the current active command context.
   */
  getActiveContext(): CommandContext {
    return this.contextProvider ? this.contextProvider() : {};
  }

  /**
   * Resolves an ID or alias to its canonical string identifier.
   */
  resolveId(idOrAlias: string): string {
    if (this.commands.has(idOrAlias)) {
      return idOrAlias;
    }
    const aliased = this.aliasMap.get(idOrAlias);
    return aliased || idOrAlias;
  }

  /**
   * Registers a command into the central catalog.
   */
  register(command: CommandDef): void {
    const canonicalId = command.id;
    const isStatic = command.static ?? (command.source === 'system' || command.source === 'developer');

    const normalized: CommandDef = {
      ...command,
      source: command.source || 'developer',
      type: command.type || 'Command',
      static: isStatic,
    };

    this.commands.set(canonicalId, normalized);

    // Register all aliases
    if (command.aliases && Array.isArray(command.aliases)) {
      for (const alias of command.aliases) {
        this.aliasMap.set(alias, canonicalId);
      }
    }

    // Register shortcut via active policy
    if (command.shortcut) {
      this.shortcutPolicy.register(command.shortcut, canonicalId, normalized);
    }

    this.notify();
  }

  registerMany(commands: CommandDef[]): void {
    commands.forEach((c) => this.register(c));
  }

  get(idOrAlias: string): CommandDef | undefined {
    const canonicalId = this.resolveId(idOrAlias);
    return this.commands.get(canonicalId);
  }

  getByShortcut(
    shortcut: string,
    ctx?: CommandContext,
    options?: ShortcutResolutionOptions
  ): CommandDef | undefined {
    const resolvedCtx: ShortcutResolutionContext = ctx ?? this.getActiveContext();
    return this.shortcutPolicy.resolve(shortcut, resolvedCtx, options);
  }

  /**
   * Retrieves all commands bound to a specific shortcut under the active policy.
   */
  getCommandsByShortcut(shortcut: string): CommandDef[] {
    const ids = this.shortcutPolicy.getCommandsForShortcut(shortcut);
    return ids.map((id) => this.get(id)).filter((c): c is CommandDef => Boolean(c));
  }

  /**
   * Retrieves all colliding / shared shortcuts and their command IDs.
   */
  getShortcutConflicts(): Map<string, string[]> {
    return this.shortcutPolicy.getConflicts();
  }

  getAll(): CommandDef[] {
    return Array.from(this.commands.values());
  }

  filter(query: CommandFilterQuery): CommandDef[] {
    return Array.from(this.commands.values()).filter((c) => {
      if (query.name && !c.name.toLowerCase().includes(query.name.toLowerCase())) {
        return false;
      }
      if (query.shortcut && (!c.shortcut || !c.shortcut.toLowerCase().includes(query.shortcut.toLowerCase()))) {
        return false;
      }
      if (query.plugin && query.plugin !== 'All' && c.plugin !== query.plugin) {
        return false;
      }
      if (query.type && query.type !== 'All' && c.type !== query.type) {
        return false;
      }
      if (query.source && c.source !== query.source) {
        return false;
      }
      return true;
    });
  }

  assignShortcut(idOrAlias: string, newShortcut: string): boolean {
    const canonicalId = this.resolveId(idOrAlias);
    const cmd = this.commands.get(canonicalId);
    if (!cmd) return false;

    // Remove old mapping from active policy if present
    if (cmd.shortcut) {
      this.shortcutPolicy.unregister(cmd.shortcut, canonicalId);
    }

    const trimmed = newShortcut.trim();
    if (trimmed) {
      cmd.shortcut = trimmed;
      this.shortcutPolicy.register(trimmed, canonicalId, cmd);
    } else {
      cmd.shortcut = undefined;
    }

    this.notify();
    return true;
  }

  /**
   * Validates if a command can execute in the active or provided context.
   * Returns true by default if no canExecute validator is registered.
   */
  canExecute(idOrAlias: string, ctx?: CommandContext): boolean {
    const cmd = this.get(idOrAlias);
    if (!cmd) return false;
    if (!cmd.canExecute) return true;
    const resolvedCtx = ctx ?? this.getActiveContext();
    return Boolean(cmd.canExecute(resolvedCtx));
  }

  /**
   * Validates if a command should be visible in menus/palettes for the active context.
   * Returns true by default if no isVisible validator is registered.
   */
  isVisible(idOrAlias: string, ctx?: CommandContext): boolean {
    const cmd = this.get(idOrAlias);
    if (!cmd) return false;
    if (!cmd.isVisible) return true;
    const resolvedCtx = ctx ?? this.getActiveContext();
    return Boolean(cmd.isVisible(resolvedCtx));
  }

  /**
   * Executes a command using either its decoupled handler or legacy execute fallback.
   * Automatically resolves active context if none is provided.
   */
  execute(idOrAlias: string, ctx?: CommandContext, args?: any): boolean {
    const cmd = this.get(idOrAlias);
    if (!cmd) return false;

    const resolvedCtx = ctx ?? this.getActiveContext();

    if (cmd.canExecute && !cmd.canExecute(resolvedCtx)) {
      return false;
    }

    if (cmd.handler) {
      cmd.handler(resolvedCtx, args);
      return true;
    }

    if (cmd.execute) {
      cmd.execute(resolvedCtx);
      return true;
    }

    return false;
  }

  /**
   * Unregisters a command from the catalog.
   */
  unregister(idOrAlias: string): boolean {
    const canonicalId = this.resolveId(idOrAlias);
    const cmd = this.commands.get(canonicalId);
    if (!cmd) return false;

    if (cmd.shortcut) {
      this.shortcutPolicy.unregister(cmd.shortcut, canonicalId);
    }
    if (cmd.aliases) {
      for (const alias of cmd.aliases) {
        this.aliasMap.delete(alias);
      }
    }

    const removed = this.commands.delete(canonicalId);
    if (removed) this.notify();
    return removed;
  }

  subscribe(listener: () => void): () => void {
    this.listeners.add(listener);
    return () => this.listeners.delete(listener);
  }

  private notify(): void {
    this.listeners.forEach((fn) => {
      try {
        fn();
      } catch (err) {
        console.error('CommandRegistry listener error:', err);
      }
    });
  }

  clear(): void {
    this.commands.clear();
    this.aliasMap.clear();
    this.shortcutPolicy.clear();
    this.notify();
  }
}

export function isProtectedAppFramePanel(
  panel?: { variant?: string; type?: string; state?: Record<string, any> } | null
): boolean {
  if (!panel) return false;
  return (panel.variant === 'app-frame' || panel.type === 'app-frame') && !panel.state?.allowAppFrameActions;
}

export const globalCommandRegistry = new CommandRegistry();
export default globalCommandRegistry;
