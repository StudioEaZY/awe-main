<script lang="ts">
  import { registerCircleShapeAdapter, type Panel, type WorkspaceController } from '@awe/core';
  import AweWorkspace from '@awe/svelte/AweWorkspace.svelte';
  import { shellState } from './shellState.svelte';
  import CounterPanel from './panels/CounterPanel.svelte';
  import ControlsPanel from './panels/ControlsPanel.svelte';
  import RadialWheelPanel from './panels/RadialWheelPanel.svelte';

  registerCircleShapeAdapter();

  let theme = $state<'light' | 'dark'>('dark');
  let controller = $state<WorkspaceController | null>(null);

  const initialPanels: Panel[] = [
    { id: 'app-root', title: 'AWE × Svelte 5', type: 'app-frame', zone: 'center', variant: 'app-frame' },
    {
      id: 'controls',
      parentId: 'app-root',
      title: 'Controls',
      type: 'svelte.controls',
      zone: 'left',
      variant: 'standard',
      state: { sizing: { dockedSizing: 'flex', minWidth: 200 } },
    },
    { id: 'counter', parentId: 'app-root', title: 'Live State', type: 'svelte.counter', zone: 'center', variant: 'core' },
    {
      id: 'wheel',
      title: 'Radial Wheel',
      type: 'svelte.wheel',
      zone: 'floating',
      variant: 'standard',
      floatingPos: { x: 420, y: 180, width: 200, height: 200, zIndex: 650 },
      state: { shape: 'circle', dockedBehavior: 'revert-to-variant' },
    },
  ];
</script>

<div style="width: 100vw; height: 100vh;">
  <AweWorkspace
    appTitle="AWE × Svelte 5 Zero-React Studio"
    {theme}
    windowChrome={shellState.windowChrome}
    {initialPanels}
    onControllerReady={(ctrl) => {
      controller = ctrl;
    }}
    onStateChange={(st) => {
      theme = st.theme;
    }}
    panels={{
      'svelte.controls': ControlsPanel,
      'svelte.counter': CounterPanel,
      'svelte.wheel': RadialWheelPanel,
    }}
  />
</div>
