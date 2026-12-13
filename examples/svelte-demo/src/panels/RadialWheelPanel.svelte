<script lang="ts">
  import type { Panel, WorkspaceController } from '@awe/core';
  import { computeRadialDistribution } from '@awe/core/shapes';

  let { panel, controller }: { panel: Panel; controller: WorkspaceController } = $props();
  const actions = ['Brush', 'Erase', 'Fill', 'Move', 'Zoom', 'Crop'];
  let active = $state('Brush');

  const size = $derived(panel.floatingPos?.width ?? 200);
  const points = $derived(
    computeRadialDistribution(actions.length, size / 2, size / 2, Math.max(46, size * 0.34))
  );
</script>

{#if panel.zone !== 'floating'}
  <div class="svelte-pane">
    {#each actions as action}
      <button
        class={active === action ? 'svelte-btn svelte-btn--primary' : 'svelte-btn'}
        onclick={() => (active = action)}
      >
        {action}
      </button>
    {/each}
  </div>
{:else}
  <div
    style="position: relative; width: 100%; height: 100%; border-radius: 9999px; background: var(--awe-bg-elevated); border: 1px solid var(--awe-border-strong); display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 4px; cursor: grab;"
  >
    <div style="display: flex; align-items: center; gap: 4px;">
      <button
        type="button"
        class="svelte-btn"
        data-awe-dock-handle="true"
        title="Drag to dock into any seam"
        style="padding: 2px 6px; font-size: 11px; cursor: grab;"
      >
        ⋮⋮
      </button>
      <span style="font-size: 11px; font-weight: 600;">{active}</span>
      <button
        type="button"
        class="svelte-btn"
        title="Close Radial Wheel"
        style="padding: 2px 6px; font-size: 11px;"
        onclick={() => controller.closePanel(panel.id)}
      >
        ×
      </button>
    </div>
    {#each actions as action, i}
      <button
        class={active === action ? 'svelte-btn svelte-btn--primary' : 'svelte-btn'}
        style="position: absolute; left: {points[i].x}px; top: {points[i].y}px; transform: translate(-50%, -50%);"
        onclick={() => (active = action)}
      >
        {action}
      </button>
    {/each}
  </div>
{/if}
