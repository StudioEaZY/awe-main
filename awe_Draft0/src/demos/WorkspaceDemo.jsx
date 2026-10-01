import React, { useState, useRef } from 'react';
import { WorkspaceProvider, useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import AppFrame from '../toolkit-extended/AppFrame.jsx';
import { StoreProvider } from './store.jsx';
import { PRESETS } from './presets.js';
import { loadLocal } from '../toolkit/serialize.js';

/**
 * A host app is this small: provide state, render a frame.
 * Everything below AppFrame is the engine; everything above it is your product.
 */
function PresetSwitch({ activePreset, setActivePreset }) {
  const { api } = useWorkspace();
  return (
    <AppFrame
      title="Adaptive Workspace Engine"
      subtitle="docking · tiling · floating viewports — proof of concept"
      presets={PRESETS}
      activePreset={activePreset}
      onPreset={(id) => {
        const p = PRESETS.find((x) => x.id === id);
        if (!p) return;
        setActivePreset(id);
        api.load(p.build());
      }}
    />
  );
}

export default function WorkspaceDemo() {
  const [activePreset, setActivePreset] = useState('docking');
  const initial = useRef(null);
  if (!initial.current) {
    initial.current = loadLocal() || PRESETS[0].build();
  }
  return (
    <StoreProvider>
      <WorkspaceProvider initial={initial.current}>
        <PresetSwitch activePreset={activePreset} setActivePreset={setActivePreset} />
      </WorkspaceProvider>
    </StoreProvider>
  );
}
