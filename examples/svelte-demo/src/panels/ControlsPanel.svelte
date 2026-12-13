<script lang="ts">
  import type { WorkspaceController } from '@awe/core';
  import type { WindowChromeMode } from '@awe/dom';
  import { shellState } from '../shellState.svelte';

  let { controller }: { controller: WorkspaceController } = $props();
  let theme = $state<'light' | 'dark'>('dark');

  const CHROME_MODES: readonly WindowChromeMode[] = ['embedded', 'custom', 'native'];

  $effect(() => {
    theme = controller.getState().theme;
    return controller.subscribe((st) => {
      theme = st.theme;
    });
  });

  function toggleTheme() {
    controller.setTheme(theme === 'dark' ? 'light' : 'dark');
  }

  function cycleWindowChrome() {
    const idx = CHROME_MODES.indexOf(shellState.windowChrome);
    shellState.windowChrome = CHROME_MODES[(idx + 1) % CHROME_MODES.length];
  }

  function spawnWheel() {
    if (controller.getState().panels.some((p) => p.id === 'wheel')) return;
    controller.addPanel({
      id: 'wheel',
      title: 'Radial Wheel',
      type: 'svelte.wheel',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 420, y: 180, width: 200, height: 200, zIndex: 650 },
      state: { shape: 'circle', dockedBehavior: 'revert-to-variant' },
    });
  }
</script>

<div class="svelte-pane">
  <strong>Svelte 5 Workspace Controls</strong>
  <div style="display: flex; flex-wrap: wrap; gap: 6px;">
    <button class="svelte-btn" onclick={toggleTheme}>
      Theme: {theme}
    </button>
    <button class="svelte-btn" onclick={cycleWindowChrome}>
      Chrome: {shellState.windowChrome}
    </button>
    <button class="svelte-btn" onclick={() => controller.undo()}>Undo (Ctrl+Z)</button>
    <button class="svelte-btn" onclick={() => controller.redo()}>Redo</button>
    <button class="svelte-btn" onclick={() => controller.resetLayout()}>Reset</button>
    <button class="svelte-btn svelte-btn--primary" onclick={spawnWheel}>
      Spawn Radial Wheel
    </button>
  </div>
</div>
