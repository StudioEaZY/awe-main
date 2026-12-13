<script lang="ts">
  import type { Panel, WorkspaceController } from '@awe/core';

  let { panel, controller }: { panel: Panel; controller: WorkspaceController } = $props();
  let count = $state(0);
  let note = $state('Drag me between splits, tabs, or float — state stays alive!');
  let ticks = $state(0);

  $effect(() => {
    const timer = setInterval(() => {
      ticks += 1;
    }, 1000);
    return () => clearInterval(timer);
  });
</script>

<div class="svelte-pane">
  <strong>Zero-Unmount Svelte 5 Panel ({panel.title})</strong>
  <div>Live uptime ticks: <code>{ticks}s</code></div>
  <div style="display: flex; align-items: center; gap: 8px;">
    <button class="svelte-btn svelte-btn--primary" onclick={() => count++}>
      Increment ({count})
    </button>
    <button class="svelte-btn" onclick={() => void controller.popoutPanel(panel.id)}>
      Popout
    </button>
  </div>
  <input class="svelte-input" bind:value={note} placeholder="Type here..." />
</div>
