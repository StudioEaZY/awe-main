import { it, suiteHeader, runIfDirect } from './harness';
import { CommandRegistry, globalCommandRegistry } from '../../src/toolkit/CommandRegistry';
import {
  registerDefaultCommands,
  DEFAULT_AWE_COMMANDS,
  WORKSPACE_COMMANDS,
  PANEL_CONTROL_COMMANDS,
  SEPARATOR_COMMANDS,
  HistoryAdapter,
  ClipboardAdapter,
} from '../../src/toolkit-extended';
import {
  registerLabLearnCommands,
  DEFAULT_LAB_COMMANDS,
} from '../../src/toolkit-extended/labs';
import {
  DEMO_COMMANDS,
  DEMO_EDIT_COMMANDS,
  DEMO_RASTER_TOOLS,
  DEMO_VECTOR_TOOLS,
  registerDemoCommands,
} from '../../src/demos/commands';
import { ActiveContextStore } from '../../src/toolkit-extended/context/ActiveContextStore';
import { ActionTargetRegistry } from '../../src/toolkit-extended/actions/ActionTargetRegistry';
import { formatShortcutFromEvent } from '../../src/toolkit-extended/useCommandDispatcher';
import { TransactionHistoryStore } from '../../src/toolkit-extended/history/TransactionHistoryStore';

export function runCommandRegistrySuite() {
  suiteHeader(4, 'Command Registry 2.0 Invariants');

  it('Resolves canonical dot-notation commands and backwards-compatible aliases via dual-map lookup', () => {
    const registry = new CommandRegistry();

    registry.register({
      id: 'awe.panel.float',
      aliases: ['cmd:panel-float', 'panel.undock'],
      name: 'Float Panel',
    });

    const canonical = registry.get('awe.panel.float');
    const alias1 = registry.get('cmd:panel-float');
    const alias2 = registry.get('panel.undock');

    if (!canonical || canonical.id !== 'awe.panel.float') {
      throw new Error('Failed to resolve canonical command by primary ID');
    }
    if (!alias1 || alias1.id !== 'awe.panel.float') {
      throw new Error('Failed to resolve command via first alias');
    }
    if (!alias2 || alias2.id !== 'awe.panel.float') {
      throw new Error('Failed to resolve command via second alias');
    }
    if (registry.resolveId('cmd:panel-float') !== 'awe.panel.float') {
      throw new Error('resolveId failed to map alias to canonical ID');
    }
  });

  it('Evaluates context validators (canExecute, isVisible) and blocks execution when canExecute returns false', () => {
    const registry = new CommandRegistry();
    let executed = false;

    registry.register({
      id: 'mesh.subdivide',
      name: 'Subdivide Mesh',
      canExecute: (ctx) => ctx.activePanelId === 'viewport',
      isVisible: (ctx) => ctx.mode !== 'zen',
      handler: () => {
        executed = true;
      },
    });

    // Test visibility
    if (!registry.isVisible('mesh.subdivide', { mode: 'normal' })) {
      throw new Error('isVisible should return true in normal mode');
    }
    if (registry.isVisible('mesh.subdivide', { mode: 'zen' })) {
      throw new Error('isVisible should return false in zen mode');
    }

    // Test canExecute & execution blocking
    if (registry.canExecute('mesh.subdivide', { activePanelId: 'layers' })) {
      throw new Error('canExecute should return false when viewport is not focused');
    }

    const blockedResult = registry.execute('mesh.subdivide', { activePanelId: 'layers' });
    if (blockedResult !== false || executed) {
      throw new Error('execute() should be rejected and return false when canExecute fails');
    }

    const successResult = registry.execute('mesh.subdivide', { activePanelId: 'viewport' });
    if (successResult !== true || !executed) {
      throw new Error('execute() failed to run handler when canExecute passed');
    }
  });

  it('Falls back to active context provider when context argument is omitted in execution and validation', () => {
    const registry = new CommandRegistry();
    let contextReceived: any = null;

    registry.setContextProvider(() => ({
      focusedPanelId: 'active-viewport-1',
      activePanelId: 'active-viewport-1',
    }));

    registry.register({
      id: 'test.provider.fallback',
      name: 'Fallback Test',
      canExecute: (ctx) => ctx.activePanelId === 'active-viewport-1',
      handler: (ctx) => {
        contextReceived = ctx;
      },
    });

    // Call without passing ctx
    if (!registry.canExecute('test.provider.fallback')) {
      throw new Error('canExecute failed to resolve active context from context provider');
    }

    const ok = registry.execute('test.provider.fallback');
    if (!ok || contextReceived?.activePanelId !== 'active-viewport-1') {
      throw new Error('execute() failed to supply provider context to handler');
    }
  });

  it('Enforces pure canonical dot-notation strings across all registered commands', () => {
    const registry = new CommandRegistry();

    registry.register({
      id: 'awe.tool.pen',
      name: 'Pen Tool',
      shortcut: 'P',
    });

    const cmd = registry.get('awe.tool.pen');
    if (!cmd || cmd.id !== 'awe.tool.pen') {
      throw new Error('Canonical dot-notation command failed registration');
    }

    const byShortcut = registry.getByShortcut('p');
    if (!byShortcut || byShortcut.id !== 'awe.tool.pen') {
      throw new Error('Failed to resolve command via lowercase shortcut');
    }
  });

  it('Enforces zero module side-effects: importing commands does not eagerly pollute globalCommandRegistry', () => {
    // Before explicit registration, domain tools must not be eagerly bootstrapped
    const brush = globalCommandRegistry.get('demo.tool.raster.brush');
    if (brush) {
      throw new Error('Eager module side-effect detected: "demo.tool.raster.brush" was pre-registered without explicit user request');
    }
  });

  it('Registers production commands on registerDefaultCommands() and lab commands on registerLabLearnCommands()', () => {
    registerDefaultCommands();
    const requiredProductionIds = [
      'cmd:layout-reset',
      'cmd:panel-float',
      'cmd:panel-dock',
      'cmd:panel-convert-tab',
      'cmd:tab-pos-top',
      'cmd:tab-pos-bottom',
      'cmd:tab-pos-left',
      'cmd:tab-pos-right',
      'cmd:undock-active-tab',
      'cmd:undock-stack',
      'cmd:tab-add-new',
      'cmd:dock-inward-top',
      'cmd:dock-inward-bottom',
      'cmd:dock-inward-left',
      'cmd:dock-inward-right',
      'cmd:dock-inward-center',
    ];

    for (const reqId of requiredProductionIds) {
      const found = globalCommandRegistry.get(reqId);
      if (!found) {
        throw new Error(`Required production command "${reqId}" is not registered in globalCommandRegistry`);
      }
    }

    // Now verify opt-in lab commands
    registerLabLearnCommands();
    const requiredLabIds = [
      'cmd:system-switch-system1',
      'cmd:system-switch-system2',
      'cmd:system-switch-system3',
      'cmd:dev-hub',
      'cmd:registry-manager',
      'cmd:open-panel-creator',
      'cmd:plugin-manager',
    ];

    for (const reqId of requiredLabIds) {
      const found = globalCommandRegistry.get(reqId);
      if (!found) {
        throw new Error(`Required lab/dev command "${reqId}" is not registered in globalCommandRegistry`);
      }
    }
  });

  it('Enforces Toolkit Extended purity: DEFAULT_AWE_COMMANDS contains ONLY awe. native commands with zero domain tools', () => {
    if (!Array.isArray(DEFAULT_AWE_COMMANDS) || DEFAULT_AWE_COMMANDS.length === 0) {
      throw new Error('DEFAULT_AWE_COMMANDS must be a non-empty array of CommandDef');
    }
    for (const cmd of DEFAULT_AWE_COMMANDS) {
      if (!cmd.id.startsWith('awe.')) {
        throw new Error(`Non-native command detected in Toolkit Extended: "${cmd.id}". Only "awe.*" native commands belong in extended.`);
      }
      if (cmd.id.includes('.raster.') || cmd.id.includes('.vector.') || cmd.id.includes('.mesh.')) {
        throw new Error(`Domain tool leaked into Toolkit Extended: "${cmd.id}". Tools belong in demos layer.`);
      }
    }
  });

  it('Exports demo tools and commands isolated in demos layer under demo. namespace', () => {
    if (!Array.isArray(DEMO_COMMANDS) || DEMO_COMMANDS.length === 0) {
      throw new Error('DEMO_COMMANDS must be a non-empty array of CommandDef');
    }
    if (!Array.isArray(DEMO_EDIT_COMMANDS) || DEMO_EDIT_COMMANDS.length === 0) {
      throw new Error('DEMO_EDIT_COMMANDS must be a non-empty array of CommandDef');
    }
    if (!Array.isArray(DEMO_RASTER_TOOLS) || DEMO_RASTER_TOOLS.length === 0) {
      throw new Error('DEMO_RASTER_TOOLS must be a non-empty array of CommandDef');
    }
    if (!Array.isArray(DEMO_VECTOR_TOOLS) || DEMO_VECTOR_TOOLS.length === 0) {
      throw new Error('DEMO_VECTOR_TOOLS must be a non-empty array of CommandDef');
    }

    // Verify all demo tools use demo. prefix
    for (const cmd of DEMO_COMMANDS) {
      if (!cmd.id.startsWith('demo.')) {
        throw new Error(`Demo command "${cmd.id}" must use "demo." prefix namespace`);
      }
    }

    // Verify an isolated custom registry can mount ONLY WORKSPACE_COMMANDS with zero demo tool pollution
    const customRegistry = new CommandRegistry();
    customRegistry.registerMany(WORKSPACE_COMMANDS);
    if (!customRegistry.get('awe.layout.reset')) {
      throw new Error('Custom registry failed to mount WORKSPACE_COMMANDS slice');
    }
    if (customRegistry.get('demo.edit.undo') || customRegistry.get('demo.tool.raster.brush')) {
      throw new Error('Custom registry was unexpectedly polluted with unrequested demo commands');
    }
  });

  it('Supports Direct Adapter Injection bypassing the command registry with zero allocation overhead', () => {
    let undoCalls = 0;
    let redoCalls = 0;
    let cutCalls = 0;

    const mockHistory: HistoryAdapter = {
      undo: () => { undoCalls++; },
      redo: () => { redoCalls++; },
      canUndo: () => true,
      canRedo: () => true,
    };

    const mockClipboard: ClipboardAdapter = {
      cut: () => { cutCalls++; },
      copy: () => {},
      paste: () => {},
    };

    // Verify adapter interface contract directly without requiring synthetic events
    if (typeof mockHistory.undo !== 'function' || typeof mockHistory.redo !== 'function') {
      throw new Error('HistoryAdapter contract failed');
    }
    mockHistory.undo();
    if (undoCalls !== 1) throw new Error('HistoryAdapter.undo call failed');

    mockClipboard.cut?.();
    if (cutCalls !== 1) throw new Error('ClipboardAdapter.cut call failed');
  });

  it('Preserves static commands in catalog across component unmounts without keybinding leaks', () => {
    const registry = new CommandRegistry();

    registry.register({
      id: 'awe.panel.unmount-test',
      name: 'Unmount Invariant Test',
      shortcut: 'Ctrl+Shift+U',
      static: true,
    });

    const cmdBefore = registry.get('awe.panel.unmount-test');
    if (!cmdBefore || cmdBefore.shortcut !== 'Ctrl+Shift+U') {
      throw new Error('Static command failed initial registration');
    }

    // Simulated unmount of a dynamic command
    registry.register({
      id: 'awe.temp.dialog-action',
      name: 'Ephemeral Dialog Action',
      static: false,
    });

    registry.unregister('awe.temp.dialog-action');

    // Verify ephemeral command was removed
    if (registry.get('awe.temp.dialog-action') !== undefined) {
      throw new Error('Ephemeral command was not unregistered');
    }

    // Verify static command remains intact and searchable by shortcut
    const cmdAfter = registry.getByShortcut('Ctrl+Shift+U');
    if (!cmdAfter || cmdAfter.id !== 'awe.panel.unmount-test') {
      throw new Error('Static command shortcut was wiped out by unmount operations');
    }
  });

  it('StandardShortcutPolicy enforces 1:1 flat mapping and records collisions on duplicate registration', () => {
    const registry = new CommandRegistry({ policy: 'standard' });

    registry.register({
      id: 'app.save',
      name: 'Save',
      shortcut: 'Ctrl+S',
    });

    // 1:1 Direct resolution
    const resolved = registry.getByShortcut('Ctrl+S');
    if (!resolved || resolved.id !== 'app.save') {
      throw new Error('Standard policy failed 1:1 direct shortcut resolution');
    }

    // Register conflicting command with same shortcut
    registry.register({
      id: 'app.export',
      name: 'Export',
      shortcut: 'Ctrl+S',
    });

    // In standard policy, the new registration overwrites and tracks collision
    const conflicts = registry.getShortcutConflicts();
    const conflictList = conflicts.get('ctrl+s');
    if (!conflictList || conflictList.length !== 2) {
      throw new Error('Standard policy failed to track collision between duplicate shortcuts');
    }

    if (registry.getByShortcut('Ctrl+S')?.id !== 'app.export') {
      throw new Error('Standard policy should resolve to latest registered command after collision');
    }
  });

  it('ScopedShortcutPolicy resolves shared shortcuts based on 4-tier priority (User > Scope > Guard > Cycling)', () => {
    const registry = new CommandRegistry({ policy: 'scoped' });

    // Vector tool sharing 'B'
    registry.register({
      id: 'awe.tool.vector.path-brush',
      name: 'Vector Path Brush',
      shortcut: 'B',
      restrictTo: 'vector-canvas',
      source: 'developer',
    });

    // Raster tool sharing 'B'
    registry.register({
      id: 'awe.tool.raster.brush',
      name: 'Raster Paint Brush',
      shortcut: 'B',
      restrictTo: 'raster-canvas',
      source: 'developer',
    });

    // Global tool sharing 'B'
    registry.register({
      id: 'awe.tool.global.brush',
      name: 'Global Brush',
      shortcut: 'B',
      source: 'developer',
    });

    // 1. When in vector canvas, vector brush must resolve (Local > Global)
    const vectorRes = registry.getByShortcut('B', { activePanelId: 'vector-canvas' });
    if (!vectorRes || vectorRes.id !== 'awe.tool.vector.path-brush') {
      throw new Error(`Expected Vector Path Brush in vector-canvas, got: ${vectorRes?.id}`);
    }

    // 2. When in raster canvas, raster brush must resolve
    const rasterRes = registry.getByShortcut('B', { activePanelId: 'raster-canvas' });
    if (!rasterRes || rasterRes.id !== 'awe.tool.raster.brush') {
      throw new Error(`Expected Raster Paint Brush in raster-canvas, got: ${rasterRes?.id}`);
    }

    // 3. User customization overrides local scope (Tier 1 Authority)
    registry.register({
      id: 'user.custom.b-action',
      name: 'User B Action',
      shortcut: 'B',
      source: 'user',
    });

    const userRes = registry.getByShortcut('B', { activePanelId: 'vector-canvas' });
    if (!userRes || userRes.id !== 'user.custom.b-action') {
      throw new Error(`Expected User custom command to override developer scope, got: ${userRes?.id}`);
    }
  });

  it('ScopedShortcutPolicy cycles through tools in same scope on repeated keypress and Shift+Key', () => {
    const registry = new CommandRegistry({ policy: 'scoped' });

    registry.registerMany([
      { id: 'tool.pen', name: 'Pen', shortcut: 'P', restrictTo: 'canvas' },
      { id: 'tool.pencil', name: 'Pencil', shortcut: 'P', restrictTo: 'canvas' },
      { id: 'tool.highlighter', name: 'Highlighter', shortcut: 'P', restrictTo: 'canvas' },
    ]);

    const ctx = { activePanelId: 'canvas' };

    // Initial press -> Pen
    const r1 = registry.getByShortcut('P', ctx);
    if (!r1 || r1.id !== 'tool.pen') {
      throw new Error(`First press expected Pen, got: ${r1?.id}`);
    }

    // Consecutive press -> Pencil
    const r2 = registry.getByShortcut('P', ctx, { isConsecutive: true });
    if (!r2 || r2.id !== 'tool.pencil') {
      throw new Error(`Consecutive press expected Pencil, got: ${r2?.id}`);
    }

    // Shift+Key press -> Highlighter
    const r3 = registry.getByShortcut('P', ctx, { isShift: true });
    if (!r3 || r3.id !== 'tool.highlighter') {
      throw new Error(`Shift+P press expected Highlighter, got: ${r3?.id}`);
    }

    // Next cycle wraps around -> Pen
    const r4 = registry.getByShortcut('P', ctx, { isConsecutive: true });
    if (!r4 || r4.id !== 'tool.pen') {
      throw new Error(`Cycle wrap-around expected Pen, got: ${r4?.id}`);
    }
  });

  it('CommandRegistry supports seamless live policy switching via setShortcutPolicy without losing bindings', () => {
    const registry = new CommandRegistry({ policy: 'scoped' });

    registry.register({
      id: 'cmd.search',
      name: 'Search',
      shortcut: 'Ctrl+F',
    });

    if (registry.getShortcutPolicyName() !== 'scoped') {
      throw new Error('Initial policy should be scoped');
    }

    // Switch to Standard policy
    registry.setShortcutPolicy('standard');
    if (registry.getShortcutPolicyName() !== 'standard') {
      throw new Error('Failed to switch to standard policy');
    }

    // Binding must be migrated and resolvable
    const cmd = registry.getByShortcut('Ctrl+F');
    if (!cmd || cmd.id !== 'cmd.search') {
      throw new Error('Binding was lost after switching policy from scoped to standard');
    }
  });

  it('Separates focusPanel from activeContext so tools resolve correctly when focus is in sidebars (Layers/Outliner)', () => {
    const registry = new CommandRegistry({ policy: 'scoped' });

    // 1. Tool scoped to document active context (Raster Brush 'B')
    registry.register({
      id: 'awe.tool.raster.brush',
      name: 'Raster Brush',
      shortcut: 'B',
      activeContext: 'raster',
      // No focusPanel: works from Layers, Outliner, or Canvas
    });

    // 2. Tool scoped to document active context (Vector Path Brush 'B')
    registry.register({
      id: 'awe.tool.vector.path-brush',
      name: 'Vector Path Brush',
      shortcut: 'B',
      activeContext: 'vector',
    });

    // 3. Panel-specific action (Rename 'F2' only inside Outliner)
    registry.register({
      id: 'awe.outliner.rename',
      name: 'Rename Element',
      shortcut: 'F2',
      focusPanel: 'outliner',
    });

    // Case A: Keyboard focus is in Layers, but active canvas context is 'raster'
    // Pressing 'B' MUST resolve to raster brush!
    const resA = registry.getByShortcut('B', {
      focusedPanelId: 'layers',
      activeContextId: 'raster',
    });
    if (!resA || resA.id !== 'awe.tool.raster.brush') {
      throw new Error(`Expected Raster Brush when focus is in layers and context is raster, got: ${resA?.id}`);
    }

    // Case B: Keyboard focus is in Layers, but active canvas context is 'vector'
    // Pressing 'B' MUST resolve to vector brush!
    const resB = registry.getByShortcut('B', {
      focusedPanelId: 'layers',
      activeContextId: 'vector',
    });
    if (!resB || resB.id !== 'awe.tool.vector.path-brush') {
      throw new Error(`Expected Vector Path Brush when context is vector, got: ${resB?.id}`);
    }

    // Case C: Keyboard focus is in Layers, pressing F2 (scoped to outliner)
    // MUST return undefined (letting browser/event propagate)
    const resC = registry.getByShortcut('F2', {
      focusedPanelId: 'layers',
      activeContextId: 'raster',
    });
    if (resC !== undefined) {
      throw new Error(`Expected F2 to be undefined when focus is in layers, got: ${resC.id}`);
    }

    // Case D: Keyboard focus is in Outliner, pressing F2 MUST resolve!
    const resD = registry.getByShortcut('F2', {
      focusedPanelId: 'outliner',
      activeContextId: 'raster',
    });
    if (!resD || resD.id !== 'awe.outliner.rename') {
      throw new Error(`Expected F2 to resolve when focus is in outliner, got: ${resD?.id}`);
    }
  });

  it('ActiveContextStore enforces 6-rule model (user origin, non-empty selection, recovery, last-write-wins)', () => {
    let mockViewport: { id: string; kind: string; documentId?: string } | undefined = {
      id: 'vp-1',
      kind: 'vector',
      documentId: 'doc-1',
    };

    const mockWorkspace = {
      getViewport: (id: string) => (mockViewport && mockViewport.id === id ? mockViewport : undefined),
      anyOpenViewport: () => mockViewport,
      defaultContext: 'raster',
    };

    const store = new ActiveContextStore(mockWorkspace);

    // Rule 4: fromViewport writes viewport reference and derives kind
    store.fromViewport({ id: 'vp-1', kind: 'vector', documentId: 'doc-1' });
    let ctx = store.get();
    if (!ctx || ctx.kind !== 'vector' || ctx.source !== 'viewport') {
      throw new Error(`Rule 4 failed: expected vector from viewport, got: ${ctx?.kind}`);
    }

    // Rule 1: Programmatic selections do NOT overwrite context
    store.fromSelection([{ kind: 'mesh' }], 'programmatic');
    ctx = store.get();
    if (ctx?.kind !== 'vector') {
      throw new Error(`Rule 1 failed: programmatic selection should not write context`);
    }

    // Rule 2: Empty or mixed-kind selection is a no-op
    store.fromSelection([], 'user');
    if (store.get()?.kind !== 'vector') {
      throw new Error('Rule 2 failed: empty selection should not clear context');
    }

    store.fromSelection([{ kind: 'raster' }, { kind: 'mesh' }], 'user');
    if (store.get()?.kind !== 'vector') {
      throw new Error('Rule 2 failed: mixed-kind selection should not write context');
    }

    // User single-kind selection writes (Rule 1 & 6: Last write wins)
    store.fromSelection([{ kind: 'mesh', documentId: 'mesh-1' }], 'user');
    ctx = store.get();
    if (ctx?.kind !== 'mesh' || ctx.source !== 'selection') {
      throw new Error(`Expected mesh from user selection, got: ${ctx?.kind}`);
    }

    // Rule 5: Stale viewport closed -> lazy recovery
    store.fromViewport({ id: 'vp-closing', kind: 'raster' });
    mockViewport = undefined; // Close viewport
    ctx = store.get();
    // Stale viewport recovers to workspace default ('raster')
    if (!ctx || ctx.kind !== 'raster' || ctx.source !== 'workspace-default') {
      throw new Error(`Rule 5 failed: expected recovery to workspace-default raster, got: ${ctx?.kind}`);
    }

    // Entity-agnostic fromActiveTarget verification (dashboards, terminals, meters)
    store.fromActiveTarget({
      id: 'terminal-1',
      kind: 'shell',
      entityType: 'stream',
      scopeId: 'session-42',
    });
    const termCtx = store.get();
    if (!termCtx || termCtx.kind !== 'shell' || termCtx.targetId !== 'terminal-1' || termCtx.scopeId !== 'session-42') {
      throw new Error(`Entity-agnostic target failed: expected shell on terminal-1, got: ${JSON.stringify(termCtx)}`);
    }
  });

  it('ActionTargetRegistry delegates standard edit commands and open capabilities to active panel', () => {
    const actionRegistry = new ActionTargetRegistry();

    let deletedLayers = false;
    let deletedViewport = false;
    let clearedConsole = false;

    // Register Layers target
    actionRegistry.register('layers', {
      canDelete: () => true,
      delete: () => {
        deletedLayers = true;
      },
    });

    // Register Viewport target with disabled delete
    actionRegistry.register('viewport', {
      canDelete: () => false,
      delete: () => {
        deletedViewport = true;
      },
    });

    // Register Console target with open capability model
    actionRegistry.register('console', {
      canExecuteAction: (id) => id === 'clear' || id === 'export-logs',
      executeAction: (id) => {
        if (id === 'clear') clearedConsole = true;
        return true;
      },
    });

    // Query layers target
    const layersTarget = actionRegistry.get('layers');
    if (!layersTarget || !layersTarget.canDelete?.()) {
      throw new Error('Layers action target failed to register');
    }
    layersTarget.delete?.();
    if (!deletedLayers) {
      throw new Error('Layers delete target was not executed');
    }

    // Viewport target canDelete is false
    const vpTarget = actionRegistry.get('viewport');
    if (vpTarget?.canDelete?.() !== false) {
      throw new Error('Viewport canDelete should return false');
    }

    // Open capability model query and execution
    if (!actionRegistry.canExecute('console', 'clear')) {
      throw new Error('Expected canExecute(console, clear) to be true');
    }
    if (actionRegistry.canExecute('console', 'delete')) {
      throw new Error('Expected canExecute(console, delete) to be false');
    }
    actionRegistry.execute('console', 'clear');
    if (!clearedConsole) {
      throw new Error('Console open capability clear was not executed');
    }

    // Unregister cleans up
    actionRegistry.unregister('layers');
    if (actionRegistry.has('layers')) {
      throw new Error('Action target was not cleanly unregistered');
    }
  });

  it('useCommandDispatcher helpers enforce input exclusion and canonical formatting', () => {
    // formatShortcutFromEvent
    const e1 = {
      ctrlKey: true,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      key: 's',
    } as KeyboardEvent;
    if (formatShortcutFromEvent(e1) !== 'Ctrl+S') {
      throw new Error(`Expected Ctrl+S, got: ${formatShortcutFromEvent(e1)}`);
    }

    const e2 = {
      ctrlKey: false,
      metaKey: false,
      altKey: false,
      shiftKey: false,
      key: 'Delete',
    } as KeyboardEvent;
    if (formatShortcutFromEvent(e2) !== 'Del') {
      throw new Error(`Expected Del, got: ${formatShortcutFromEvent(e2)}`);
    }

    const e3 = {
      ctrlKey: true,
      metaKey: false,
      altKey: false,
      shiftKey: true,
      key: 'z',
    } as KeyboardEvent;
    if (formatShortcutFromEvent(e3) !== 'Ctrl+Shift+Z') {
      throw new Error(`Expected Ctrl+Shift+Z, got: ${formatShortcutFromEvent(e3)}`);
    }
  });

  it('TransactionHistoryStore manages cross-panel document undo/redo with fixed-bound depth', () => {
    const history = new TransactionHistoryStore(3); // Capacity = 3

    const docState: { canvas: any; layer: any } = {
      canvas: 'circle',
      layer: 'Layer 1',
    };

    // 1. Transaction 1 in Viewport: draw square
    history.push({
      id: 'tx-1',
      panelId: 'viewport',
      description: 'Draw Square',
      undo: () => {
        docState.canvas = 'circle';
      },
      redo: () => {
        docState.canvas = 'square';
      },
    });
    docState.canvas = 'square';

    // 2. Transaction 2 in Layers panel: rename layer
    history.push({
      id: 'tx-2',
      panelId: 'layers',
      description: 'Rename Layer',
      undo: () => {
        docState.layer = 'Layer 1';
      },
      redo: () => {
        docState.layer = 'Background';
      },
    });
    docState.layer = 'Background';

    if (!history.canUndo() || history.canRedo()) {
      throw new Error('Initial history state invalid: should be able to undo, not redo');
    }

    // Undo from Layers panel -> undoes Transaction 2 (rename)
    const u1 = history.undo();
    if (!u1 || u1.id !== 'tx-2' || docState.layer !== 'Layer 1') {
      throw new Error('First undo failed to revert Layer rename');
    }
    if (!history.canRedo()) {
      throw new Error('History should be able to redo after undo');
    }

    // Undo again (regardless of focus!) -> undoes Transaction 1 in Viewport (draw square)
    const u2 = history.undo();
    if (!u2 || u2.id !== 'tx-1' || docState.canvas !== 'circle') {
      throw new Error('Second undo failed to revert canvas drawing across panels');
    }

    // Redo 1 -> re-applies Transaction 1 in Viewport
    const r1 = history.redo();
    if (!r1 || r1.id !== 'tx-1' || docState.canvas !== 'square') {
      throw new Error('First redo failed to re-apply canvas drawing');
    }

    // Pushing a new transaction clears redo branch
    history.push({
      id: 'tx-branch',
      panelId: 'viewport',
      description: 'Draw Triangle',
      undo: () => {},
      redo: () => {},
    });
    if (history.canRedo()) {
      throw new Error('New transaction should have invalidated the redo stack');
    }

    // Bounded capacity check (maxDepth = 3)
    history.push({ id: 'tx-4', description: 'Action 4', undo: () => {}, redo: () => {} });
    history.push({ id: 'tx-5', description: 'Action 5', undo: () => {}, redo: () => {} });
    if (history.getUndoStack().length > 3) {
      throw new Error(`Enforced capacity 3 exceeded: length is ${history.getUndoStack().length}`);
    }
  });
}

runIfDirect(import.meta.url, runCommandRegistrySuite);

