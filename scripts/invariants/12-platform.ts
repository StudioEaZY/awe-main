import { it, suiteHeader, runIfDirect } from './harness';
import { globalPlatformRegistry, detectHostPlatform } from '../../src/toolkit/platform';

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
}

runIfDirect(import.meta.url, runPlatformSuite);
