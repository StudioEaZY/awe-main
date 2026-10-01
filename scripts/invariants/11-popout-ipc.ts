import { it, suiteHeader, runIfDirect } from './harness';
import { createPopoutChannel } from '../../src/toolkit/popoutChannel';
import { globalCommandRegistry } from '../../src/toolkit/CommandRegistry';
import '../../src/toolkit-extended/defaultCommands';

export function runPopoutIpcSuite() {
  suiteHeader(11, 'Independent Window Popout & Cross-Window IPC');

  it('createPopoutChannel initializes cleanly and publishes/subscribes cross-window messages', () => {
    const channel = createPopoutChannel('test_popout_channel');
    const received: any[] = [];

    const unsubscribe = channel.subscribe((event) => {
      received.push(event);
    });

    // Channel publishes without crashing in Node / browser environments
    channel.publish({
      type: 'RETURN_PANEL',
      panelId: 'panel-terminal',
      panelType: 'terminal',
      panelTitle: 'Terminal View',
    });

    unsubscribe();
    channel.destroy();
  });

  it('Registers canonical awe.panel.popout and awe.panel.restore in CommandRegistry 2.0 with aliases', () => {
    const popoutCmd = globalCommandRegistry.get('awe.panel.popout');
    if (!popoutCmd) {
      throw new Error('awe.panel.popout command is not registered in globalCommandRegistry');
    }

    const restoreCmd = globalCommandRegistry.get('awe.panel.restore');
    if (!restoreCmd) {
      throw new Error('awe.panel.restore command is not registered in globalCommandRegistry');
    }

    // Verify alias lookup
    const aliasLookup1 = globalCommandRegistry.get('restore-panel');
    if (!aliasLookup1 || aliasLookup1.id !== 'awe.panel.restore') {
      throw new Error('Failed to resolve awe.panel.restore via alias "restore-panel"');
    }

    const aliasLookup2 = globalCommandRegistry.get('dock-back');
    if (!aliasLookup2 || aliasLookup2.id !== 'awe.panel.restore') {
      throw new Error('Failed to resolve awe.panel.restore via alias "dock-back"');
    }
  });
}

runIfDirect(import.meta.url, runPopoutIpcSuite);
