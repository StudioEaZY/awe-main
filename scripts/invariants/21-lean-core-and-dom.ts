import fs from 'node:fs';
import path from 'node:path';
import { it, suiteHeader, runIfDirect } from './harness';
import {
  WorkspaceController,
  createTauriHostBridge,
  globalCommandRegistry,
  globalPlatformRegistry,
  registerDefaultCommands,
  CIRCLE_SHAPE_ADAPTER,
  computeRadialDistribution,
  Panel,
  resizeSeamTrackWithCascade,
  SeamGrid,
} from '@awe/core';
import { PanelBodyPool } from '@awe/dom';

function assert(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error(msg);
}

export async function runLeanCoreAndDomSuite() {
  suiteHeader(21, 'Lean Core, Tauri Bridge, Popout Rollback, Opt-Out History & @awe/dom Invariants');

  await it('createTauriHostBridge wires startWindowDrag, min/max/close, and openPopoutWindow cleanly', async () => {
    const calls: string[] = [];
    const bridge = createTauriHostBridge({
      getCurrentWindow: () => ({
        startDragging: () => { calls.push('drag'); },
        minimize: () => { calls.push('min'); },
        toggleMaximize: () => { calls.push('max'); },
        close: () => { calls.push('close'); },
      }),
      WebviewWindow: class FakeWebviewWindow {
        constructor(public label: string, public opts: Record<string, any>) {
          calls.push(`webview:${label}:${opts.decorations}`);
        }
        once(ev: string, cb: () => void) {
          if (ev === 'tauri://created') cb();
        }
      },
    });

    assert(bridge.kind === 'tauri', 'kind is tauri');
    assert(bridge.dragMode === 'hybrid', 'dragMode defaults to hybrid');
    assert(bridge.hasNativeWindowControls === true, 'hasNativeWindowControls is true');

    bridge.startWindowDrag?.();
    bridge.minimize?.();
    bridge.toggleMaximize?.();
    bridge.close?.();
    const opened = await bridge.openPopoutWindow?.({
      panelId: 'vvault.gallery',
      label: 'awe-popout-vvault-gallery',
      title: 'Gallery',
      url: 'http://localhost:1420/?popout=true',
      width: 640,
      height: 480,
    });

    assert(opened === true, 'openPopoutWindow resolves true on tauri://created');
    assert(calls.join(',') === 'drag,min,max,close,webview:awe-popout-vvault-gallery:false', `Unexpected call sequence: ${calls.join(',')}`);
  });

  await it('WorkspaceController.popoutPanel preserves panel when window creation fails or is blocked', async () => {
    const prevBridge = globalPlatformRegistry.getHostBridge();
    const prevWin = (globalThis as any).window;

    try {
      (globalThis as any).window = {
        location: { href: 'http://localhost:3000/' },
        localStorage: {
          setItem: () => {},
          removeItem: () => {},
          getItem: () => null,
        },
        open: () => null,
      };

      const initialPanels: Panel[] = [
        { id: 'app-root', title: 'App', type: 'app-frame', zone: 'center', variant: 'app-frame' },
        { id: 'p1', parentId: 'app-root', title: 'Gallery', type: 'gallery', zone: 'center', variant: 'core' },
      ];
      const ctrl = new WorkspaceController({ initialPanels, history: false });

      // 1. Blocked browser window.open -> panel MUST stay in workspace
      globalPlatformRegistry.setHostBridge({ kind: 'web', dragMode: 'attribute' });
      const blockedResult = await ctrl.popoutPanel('p1');
      assert(blockedResult === false, 'Blocked popout returns false');
      assert(ctrl.getState().panels.some((p) => p.id === 'p1'), 'Panel p1 must remain mounted when popup blocked');

      // 2. HostWindowBridge returns false -> panel MUST stay in workspace
      globalPlatformRegistry.setHostBridge({
        kind: 'tauri',
        dragMode: 'hybrid',
        openPopoutWindow: async () => false,
      });
      const failedBridgeResult = await ctrl.popoutPanel('p1');
      assert(failedBridgeResult === false, 'Failed bridge popout returns false');
      assert(ctrl.getState().panels.some((p) => p.id === 'p1'), 'Panel p1 must remain mounted when bridge fails');

      // 3. HostWindowBridge returns true -> panel is detached cleanly
      globalPlatformRegistry.setHostBridge({
        kind: 'tauri',
        dragMode: 'hybrid',
        openPopoutWindow: async () => true,
      });
      const okResult = await ctrl.popoutPanel('p1');
      assert(okResult === true, 'Successful bridge popout returns true');
      assert(!ctrl.getState().panels.some((p) => p.id === 'p1'), 'Panel p1 detached once window opened');

      ctrl.destroy();
    } finally {
      globalPlatformRegistry.setHostBridge(prevBridge);
      (globalThis as any).window = prevWin;
    }
  });

  it('WorkspaceController enables interleaved history by default (opt-out) and auto-registers undo/redo commands', () => {
    registerDefaultCommands();
    let docCount = 0;
    const initialPanels: Panel[] = [
      { id: 'app-root', title: 'App', type: 'app-frame', zone: 'center', variant: 'app-frame' },
      { id: 'p1', parentId: 'app-root', title: 'Main', type: 'main', zone: 'center', variant: 'core' },
    ];

    // Opt-in by default (opt-out with history: false)
    const ctrl = new WorkspaceController({
      initialPanels,
      history: {
        documentAdapter: {
          canUndo: () => docCount > 0,
          canRedo: () => false,
          undo: () => { docCount -= 1; },
          redo: () => { docCount += 1; },
        },
      },
    });

    ctrl.addPanel({ id: 'p2', title: 'Inspector', type: 'inspector', zone: 'floating', variant: 'standard' });
    assert(ctrl.getState().panels.some((p) => p.id === 'p2'), 'p2 added');
    assert(ctrl.getState().canUndo === true, 'canUndo is true after layout add');

    const undoCmd = globalCommandRegistry.get('awe.history.undo');
    assert(Boolean(undoCmd?.handler), 'awe.history.undo auto-registered handler');
    globalCommandRegistry.execute('awe.history.undo');
    assert(!ctrl.getState().panels.some((p) => p.id === 'p2'), 'awe.history.undo reverted p2 addition');

    globalCommandRegistry.execute('awe.history.redo');
    assert(ctrl.getState().panels.some((p) => p.id === 'p2'), 'awe.history.redo restored p2');

    // Zero-Cost Opt-Out
    const noHistCtrl = new WorkspaceController({ initialPanels, history: false });
    noHistCtrl.addPanel({ id: 'p3', title: 'Temp', type: 'temp', zone: 'floating', variant: 'standard' });
    assert(noHistCtrl.getState().canUndo === false, 'Opt-out history never enables undo');
    assert(noHistCtrl.undo().performed === 'none', 'Opt-out undo is a no-op');

    ctrl.destroy();
    noHistCtrl.destroy();
  });

  it('Pure @awe/core ships CIRCLE_SHAPE_ADAPTER and circleMath for framework-agnostic circular panels', () => {
    assert(CIRCLE_SHAPE_ADAPTER.id === 'circle', 'CIRCLE_SHAPE_ADAPTER id is circle');
    assert(CIRCLE_SHAPE_ADAPTER.lockAspectRatio === 1, 'Circle locks 1:1 aspect ratio');
    const pts = computeRadialDistribution(6, 100, 100, 60);
    assert(pts.length === 6, 'computeRadialDistribution computes 6 radial nodes');
  });

  it('Auto-orients standard panels on dock, mirrors intrinsic & discrete resize horizontally, keeps orientation on undock, and allows flex <80px resize', () => {
    const initialPanels: Panel[] = [
      { id: 'app-root', title: 'App', type: 'app-frame', zone: 'center', variant: 'app-frame' },
      { id: 'viewport', parentId: 'app-root', title: 'Canvas', type: 'viewport', zone: 'center', variant: 'core' },
      {
        id: 'tools',
        title: 'Tools',
        type: 'toolbar',
        zone: 'floating',
        variant: 'standard',
        floatingPos: { x: 100, y: 100, width: 46, height: 400, zIndex: 600 },
        state: {
          sizing: {
            dockedSizing: 'intrinsic',
            minWidth: 46,
            discreteWidths: [46, 80],
            defaultFloatingSize: { width: 46, height: 400 },
          },
        },
      },
      {
        id: 'quick',
        title: 'Quick Actions',
        type: 'quick-actions',
        zone: 'floating',
        variant: 'standard',
        floatingPos: { x: 180, y: 100, width: 46, height: 220, zIndex: 605 },
        state: {
          sizing: {
            dockedSizing: 'intrinsic',
            minWidth: 46,
            defaultFloatingSize: { width: 46, height: 220 },
          },
        },
      },
      {
        id: 'locked-strip',
        title: 'Locked Strip',
        type: 'status',
        zone: 'floating',
        variant: 'standard',
        floatingPos: { x: 240, y: 100, width: 320, height: 32, zIndex: 606 },
        state: {
          orientation: 'row',
          lockOrientation: true,
          sizing: { dockedSizing: 'intrinsic', minHeight: 32, minWidth: 48, discreteHeights: [32] },
        },
      },
    ];

    const ctrl = new WorkspaceController({
      initialPanels,
      history: false,
      appFrameHasSubheader: false,
    });

    const initialGrid = ctrl.getState().seamGrids['app-root'];
    assert(Boolean(initialGrid), 'app-root grid exists');
    assert(!initialGrid.cells.some((c) => c.kind === 'subheader'), 'appFrameHasSubheader=false omits subheader cell');

    const measure = (id: string) =>
      id === 'app-root' || id === 'viewport' ? { x: 0, y: 0, width: 1000, height: 700 } : null;

    // 1. Dock Photoshop Tools onto bottom horizontal seam -> auto-sets orientation='row', locks 46px, discrete [46, 80]
    ctrl.startDockDrag('tools');
    ctrl.updateDockDragPointer(500, 695, measure);
    const bottomZone = ctrl
      .getState()
      .computedSeamZones.find((z) => z.axis === 'horizontal' && z.side === 'bottom');
    assert(Boolean(bottomZone), 'computedSeamZones includes a bottom horizontal seam zone');
    ctrl.updateDockDragPointer(
      bottomZone!.rect.x + bottomZone!.rect.width / 2,
      bottomZone!.rect.y + bottomZone!.rect.height / 2,
      measure
    );
    assert(ctrl.commitDockDrag() === true, 'First horizontal dock of standard tools succeeds');

    const dockedTools = ctrl.getState().panels.find((p) => p.id === 'tools')!;
    assert(dockedTools.state?.orientation === 'row', 'Docking vertical tools onto horizontal seam auto-sets orientation="row"');
    const hostId = bottomZone!.hostPanelId;
    const gridAfterTools = ctrl.getState().seamGrids[hostId];
    const toolsCell = gridAfterTools.cells.find((c) => c.panelId === 'tools')!;
    const toolsRowTrack = gridAfterTools.rowTracks[toolsCell.r0];
    assert(toolsRowTrack.fixedPx === 46 && toolsRowTrack.lockedIntrinsic, 'Horizontal intrinsic tools locks height to 46px');
    assert(
      toolsRowTrack.discreteSizes?.length === 2 && toolsRowTrack.discreteSizes[1] === 80,
      'Horizontal intrinsic tools preserves discrete resize [46, 80]'
    );

    // Drag seam up to expand horizontal tools from 46px to 80px
    const seamIdx = toolsCell.r0;
    ctrl.resizeSeamTrack(hostId, 'row', seamIdx, -24, 700);
    const gridAfterExpand = ctrl.getState().seamGrids[hostId];
    assert(gridAfterExpand.rowTracks[seamIdx].fixedPx === 80, `Horizontal discrete seam snap must grow to 80px, got ${gridAfterExpand.rowTracks[seamIdx].fixedPx}`);

    // Undocking keeps 'row' orientation and flips defaultFloatingSize to landscape
    assert(ctrl.floatPanel('tools') === true, 'Float horizontal tools succeeds');
    const floatedTools = ctrl.getState().panels.find((p) => p.id === 'tools')!;
    assert(floatedTools.state?.orientation === 'row', 'Undocking preserves row orientation');
    assert((floatedTools.floatingPos?.width ?? 0) > (floatedTools.floatingPos?.height ?? 0), 'Undocking row-oriented tools yields landscape floating dimensions');

    // 2. Quick Actions docked horizontally locks to 46px and is non-resizable (no discreteSizes)
    ctrl.startDockDrag('quick');
    ctrl.updateDockDragPointer(500, 695, measure);
    const qZone = ctrl.getState().computedSeamZones.find((z) => z.axis === 'horizontal' && z.side === 'bottom');
    assert(Boolean(qZone), 'quick bottom seam found');
    ctrl.updateDockDragPointer(qZone!.rect.x + qZone!.rect.width / 2, qZone!.rect.y + qZone!.rect.height / 2, measure);
    assert(ctrl.commitDockDrag() === true, 'Quick Actions horizontal dock succeeds');
    const qGrid = ctrl.getState().seamGrids[qZone!.hostPanelId];
    const qCell = qGrid.cells.find((c) => c.panelId === 'quick')!;
    const qTrack = qGrid.rowTracks[qCell.r0];
    assert(qTrack.fixedPx === 46 && qTrack.lockedIntrinsic && !qTrack.discreteSizes, 'Quick Actions horizontally locks 46px with no discrete resize');

    // 3. lockOrientation=true ignores vertical seam auto-orientation
    ctrl.startDockDrag('locked-strip');
    ctrl.updateDockDragPointer(10, 350, measure);
    const leftZone = ctrl.getState().computedSeamZones.find((z) => z.axis === 'vertical' && z.side === 'left');
    assert(Boolean(leftZone), 'left vertical seam found');
    ctrl.updateDockDragPointer(leftZone!.rect.x + leftZone!.rect.width / 2, leftZone!.rect.y + leftZone!.rect.height / 2, measure);
    assert(ctrl.commitDockDrag() === true, 'Locked strip dock succeeds');
    assert(ctrl.getState().panels.find((p) => p.id === 'locked-strip')?.state?.orientation === 'row', 'lockOrientation=true preserves row on vertical seam');

    // 4. cellMinPx respects explicit flex track minPx: 0 (can shrink < 80px)
    const flexGrid: SeamGrid = {
      colTracks: [
        { id: 'c0', weight: 0.2, fixedPx: null, minPx: 0 },
        { id: 'c1', weight: 0.8, fixedPx: null, minPx: 80 },
      ],
      rowTracks: [{ id: 'r0', weight: 1, fixedPx: null, minPx: 0 }],
      cells: [
        { id: 'cell-0', kind: 'panel', panelId: 'a', c0: 0, c1: 1, r0: 0, r1: 1 },
        { id: 'cell-1', kind: 'panel', panelId: 'b', c0: 1, c1: 2, r0: 0, r1: 1 },
      ],
    };
    const shrunk = resizeSeamTrackWithCascade(flexGrid, 'col', 1, -170, 1000, 80);
    const c0Pct = shrunk.colTracks[0].weight / (shrunk.colTracks[0].weight + shrunk.colTracks[1].weight);
    assert(c0Pct * 1000 < 50, `Expected flex col with minPx=0 to shrink below 80px, got ${Math.round(c0Pct * 1000)}px`);

    ctrl.destroy();
  });

  await it('WorkspaceController.popoutPanel serializes descendants and restores parent + children on RETURN_PANEL', async () => {
    const prevBridge = globalPlatformRegistry.getHostBridge();
    const prevWin = (globalThis as any).window;
    const storage = new Map<string, string>();
    const msgListeners: Array<(ev: any) => void> = [];

    try {
      (globalThis as any).window = {
        location: { href: 'http://localhost:3000/' },
        localStorage: {
          setItem: (k: string, v: string) => storage.set(k, v),
          getItem: (k: string) => storage.get(k) ?? null,
          removeItem: (k: string) => storage.delete(k),
        },
        addEventListener: (ev: string, fn: (e: any) => void) => {
          if (ev === 'message') msgListeners.push(fn);
        },
        removeEventListener: (ev: string, fn: (e: any) => void) => {
          if (ev === 'message') {
            const idx = msgListeners.indexOf(fn);
            if (idx !== -1) msgListeners.splice(idx, 1);
          }
        },
        open: () => ({}),
      };

      globalPlatformRegistry.setHostBridge({
        kind: 'tauri',
        dragMode: 'hybrid',
        openPopoutWindow: async () => true,
      });

      const initialPanels: Panel[] = [
        { id: 'app-root', title: 'App', type: 'app-frame', zone: 'center', variant: 'app-frame' },
        { id: 'win-group', parentId: 'app-root', title: 'Workspace Window', type: 'group', zone: 'center', variant: 'window' },
        { id: 'child-a', parentId: 'win-group', title: 'Child A', type: 'notes', zone: 'left', variant: 'core' },
        { id: 'child-b', parentId: 'win-group', title: 'Child B', type: 'notes', zone: 'center', variant: 'standard' },
      ];

      const ctrl = new WorkspaceController({ initialPanels, history: false });
      const ok = await ctrl.popoutPanel('win-group');
      assert(ok === true, 'popoutPanel succeeds');
      assert(!ctrl.getState().panels.some((p) => p.id === 'win-group' || p.id === 'child-a' || p.id === 'child-b'), 'Popout removes target and recursive descendants');

      const serialized = JSON.parse(storage.get('awe_popout_panel_win-group') || '{}');
      assert(Array.isArray(serialized.children) && serialized.children.length === 2, 'Popout serialized both recursive descendants');

      for (const fn of msgListeners) {
        fn({
          data: {
            type: 'RETURN_PANEL',
            panelId: 'win-group',
            panel: serialized.panel,
            children: serialized.children,
          },
        });
      }

      const restoredIds = new Set(ctrl.getState().panels.map((p) => p.id));
      assert(restoredIds.has('win-group') && restoredIds.has('child-a') && restoredIds.has('child-b'), 'RETURN_PANEL restores parent + all descendants');
      ctrl.destroy();
    } finally {
      globalPlatformRegistry.setHostBridge(prevBridge);
      (globalThis as any).window = prevWin;
    }
  });

  it('Built @awe/dom/dist/awe.css is pure Vanilla CSS with zero Tailwind Preflight and defines --awe-* tokens', () => {
    const cssPath = path.resolve(process.cwd(), 'packages/awe-dom/dist/awe.css');
    assert(fs.existsSync(cssPath), 'packages/awe-dom/dist/awe.css must exist after build:packages');
    const css = fs.readFileSync(cssPath, 'utf-8');
    assert(!css.includes('tailwindcss'), 'awe.css must not contain Tailwind');
    assert(css.includes('@layer awe'), 'awe.css must wrap rules in @layer awe');
    assert(css.includes('--awe-bg-panel') && css.includes('--awe-accent'), 'awe.css must define public --awe-* tokens');
    assert(typeof PanelBodyPool === 'function', '@awe/dom exports PanelBodyPool');
  });
}

runIfDirect(import.meta.url, runLeanCoreAndDomSuite);
