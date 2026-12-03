import { it, suiteHeader, runIfDirect } from './harness';
import {
  globalPlatformRegistry,
  detectHostPlatform,
  DEFAULT_TAURI_HOST_BRIDGE,
  ELECTRON_HOST_BRIDGE,
  createCefWinitBridge,
  getHostDragRegionAttributes,
  handleHostDragPointerDown,
  handleHostDragDoubleClick,
} from '../../src/toolkit/platform';

export function runPlatformSuite() {
  suiteHeader(12, 'Platform & OS Adaptive Engine Invariants');

  it('Detects host platform and resolves valid default platform configuration', () => {
    const host = detectHostPlatform();
    if (host !== 'macos' && host !== 'windows' && host !== 'linux') {
      throw new Error(`Invalid detected host platform: ${host}`);
    }

    const config = globalPlatformRegistry.getConfig();
    if (!config.platform || !config.controlsPosition || !config.menuBarMode) {
      throw new Error('PlatformConfig missing required properties');
    }
  });

  it('Configures macOS platform mode with left traffic lights, centered title, and global menu bar', () => {
    globalPlatformRegistry.setMode('macos');
    const macConfig = globalPlatformRegistry.getConfig();

    if (macConfig.platform !== 'macos') {
      throw new Error('Platform should be macos');
    }
    if (macConfig.controlsPosition !== 'left') {
      throw new Error('macOS window controls must sit on the left');
    }
    if (!macConfig.useTrafficLights) {
      throw new Error('macOS must use traffic lights');
    }
    if (macConfig.menuBarMode !== 'global') {
      throw new Error('macOS must decouple the menu bar into the global top bar');
    }
    if (macConfig.titleAlignment !== 'center') {
      throw new Error('macOS window title must be centered');
    }
  });

  it('Configures Windows platform mode with right-aligned controls and in-window menu bar', () => {
    globalPlatformRegistry.setMode('windows');
    const winConfig = globalPlatformRegistry.getConfig();

    if (winConfig.platform !== 'windows') {
      throw new Error('Platform should be windows');
    }
    if (winConfig.controlsPosition !== 'right') {
      throw new Error('Windows controls must sit on the right');
    }
    if (winConfig.useTrafficLights) {
      throw new Error('Windows must not use traffic lights');
    }
    if (winConfig.menuBarMode !== 'in-window') {
      throw new Error('Windows must house the menu bar inside the window');
    }
    if (winConfig.titleAlignment !== 'left') {
      throw new Error('Windows title must be left-aligned');
    }
  });

  it('Notifies subscribers on platform mode changes and respects unsubscription', () => {
    let callCount = 0;
    let lastMode = '';

    const unsubscribe = globalPlatformRegistry.subscribe((cfg, mode) => {
      callCount++;
      lastMode = mode;
    });

    globalPlatformRegistry.setMode('linux');
    if (callCount !== 1 || lastMode !== 'linux') {
      throw new Error('Platform subscriber did not receive update for linux');
    }

    unsubscribe();
    globalPlatformRegistry.setMode('auto');
    if (callCount !== 1) {
      throw new Error('Platform subscriber was called after unsubscription');
    }
  });

  it('Resolves preset default accent colors and allows dynamic open-string accent overrides', () => {
    globalPlatformRegistry.setMode('macos');
    globalPlatformRegistry.setAccentColor(null);
    const macConfig = globalPlatformRegistry.getConfig();
    if (macConfig.accentColor !== 'blue') {
      throw new Error(`macOS default accent color must be "blue", got: ${macConfig.accentColor}`);
    }

    globalPlatformRegistry.setMode('windows');
    const winConfig = globalPlatformRegistry.getConfig();
    if (winConfig.accentColor !== 'sky') {
      throw new Error(`Windows default accent color must be "sky", got: ${winConfig.accentColor}`);
    }

    globalPlatformRegistry.setMode('linux');
    const linConfig = globalPlatformRegistry.getConfig();
    if (linConfig.accentColor !== 'emerald') {
      throw new Error(`Linux default accent color must be "emerald", got: ${linConfig.accentColor}`);
    }

    // Dynamic token override
    globalPlatformRegistry.setAccentColor('purple');
    if (globalPlatformRegistry.getAccentColor() !== 'purple') {
      throw new Error('Failed to retrieve accent color override "purple"');
    }

    // Open-string hex override
    globalPlatformRegistry.setAccentColor('#ff0055');
    if (globalPlatformRegistry.getAccentColor() !== '#ff0055') {
      throw new Error('Failed to set custom hex accent color "#ff0055"');
    }

    // Restore defaults
    globalPlatformRegistry.setAccentColor(null);
    globalPlatformRegistry.setMode('auto');
  });

  it('Resolves HostWindowBridge drag attributes and IPC callbacks for Tauri, Electron, and CEF + winit', () => {
    // 1. Default Tauri bridge emits data-tauri-drag-region
    const defaultBridge = globalPlatformRegistry.getHostBridge();
    if (defaultBridge.kind !== 'tauri' || defaultBridge.dragMode !== 'attribute') {
      throw new Error(`Expected default Tauri bridge, got: ${defaultBridge.kind} (${defaultBridge.dragMode})`);
    }
    const tauriAttrs = getHostDragRegionAttributes(true);
    if (tauriAttrs['data-tauri-drag-region'] !== 'true' || tauriAttrs['data-awe-drag-region'] !== 'true') {
      throw new Error('Default Tauri bridge must emit data-tauri-drag-region and data-awe-drag-region');
    }

    // 2. CEF + winit IPC bridge triggers startWindowDrag / toggleMaximize while skipping excluded targets
    const counts = { drag: 0, maximize: 0, notify: 0 };
    const unsub = globalPlatformRegistry.subscribe(() => {
      counts.notify++;
    });

    const cefIpcBridge = createCefWinitBridge({
      startWindowDrag: () => { counts.drag++; },
      toggleMaximize: () => { counts.maximize++; },
    });
    globalPlatformRegistry.setHostBridge(cefIpcBridge);

    if (counts.notify !== 1) {
      throw new Error('setHostBridge must notify platform subscribers');
    }
    const ipcAttrs = getHostDragRegionAttributes(true);
    if (ipcAttrs['data-awe-drag-region'] !== 'true' || ipcAttrs['data-tauri-drag-region'] !== undefined) {
      throw new Error('CEF IPC bridge must emit data-awe-drag-region without data-tauri-drag-region');
    }

    const plainTarget = { closest: () => null } as unknown as EventTarget;
    const buttonTarget = { closest: (sel: string) => (sel.includes('button') ? {} : null) } as unknown as EventTarget;

    if (!handleHostDragPointerDown({ button: 0, target: plainTarget }) || counts.drag !== 1) {
      throw new Error('CEF IPC bridge must invoke startWindowDrag on primary pointerDown');
    }
    if (handleHostDragPointerDown({ button: 2, target: plainTarget }) || counts.drag !== 1) {
      throw new Error('CEF IPC bridge must ignore non-primary pointer button');
    }
    if (handleHostDragPointerDown({ button: 0, target: buttonTarget }) || counts.drag !== 1) {
      throw new Error('CEF IPC bridge must ignore interactive/excluded targets');
    }
    if (!handleHostDragDoubleClick({ target: plainTarget }) || counts.maximize !== 1) {
      throw new Error('CEF IPC bridge must invoke toggleMaximize on titlebar double-click');
    }
    if (handleHostDragDoubleClick({ target: buttonTarget }) || counts.maximize !== 1) {
      throw new Error('CEF IPC bridge must ignore excluded targets on double-click');
    }

    // 3. CEF CefDragHandler::OnDraggableRegionsChanged / Electron CSS region bridge
    const cefCssBridge = createCefWinitBridge();
    if (cefCssBridge.dragMode !== 'css-region') {
      throw new Error('createCefWinitBridge() without startWindowDrag must default to css-region mode');
    }
    const cssAttrs = getHostDragRegionAttributes(true, cefCssBridge);
    if (cssAttrs['data-awe-css-drag-region'] !== 'true') {
      throw new Error('css-region bridge must emit data-awe-css-drag-region');
    }
    const electronAttrs = getHostDragRegionAttributes(true, ELECTRON_HOST_BRIDGE);
    if (electronAttrs['data-awe-css-drag-region'] !== 'true') {
      throw new Error('ELECTRON_HOST_BRIDGE must emit data-awe-css-drag-region');
    }

    // 4. Hybrid mode emits both attribute and CSS region and still runs IPC
    let hybridDragCalls = 0;
    const hybridBridge = createCefWinitBridge({
      dragMode: 'hybrid',
      startWindowDrag: () => { hybridDragCalls++; },
    });
    const hybridAttrs = getHostDragRegionAttributes(true, hybridBridge);
    if (hybridAttrs['data-tauri-drag-region'] !== 'true' || hybridAttrs['data-awe-css-drag-region'] !== 'true') {
      throw new Error('hybrid bridge must emit both data-tauri-drag-region and data-awe-css-drag-region');
    }
    if (!handleHostDragPointerDown({ button: 0, target: plainTarget }, hybridBridge) || hybridDragCalls !== 1) {
      throw new Error('hybrid bridge must also invoke startWindowDrag on pointerDown');
    }

    // Restore default Tauri bridge
    unsub();
    globalPlatformRegistry.setHostBridge(DEFAULT_TAURI_HOST_BRIDGE);
  });
}

runIfDirect(import.meta.url, runPlatformSuite);
