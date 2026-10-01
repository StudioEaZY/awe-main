import React, { useState, useEffect } from 'react';
import { useWorkspace } from '../toolkit/WorkspaceContext.jsx';
import DockZone from '../toolkit/DockZone.jsx';
import FloatingLayer from '../toolkit/FloatingLayer.jsx';
import DropOverlay from '../toolkit/DropOverlay.jsx';
import LayoutBar from './LayoutBar.jsx';
import StatusBar from './StatusBar.jsx';
import PanelCreator from './PanelCreator.jsx';
import WorkspaceIO from './WorkspaceIO.jsx';

/**
 * The shell: title row, layout bar, the dock root, the floating layer above it,
 * the drop overlay above that, and the status readout. Host apps that want their
 * own chrome can skip this file entirely and mount DockZone themselves.
 */
export default function AppFrame({ title, subtitle, presets, activePreset, onPreset }) {
  const { state, api, rootRef } = useWorkspace();
  const [modal, setModal] = useState(null);

  useEffect(() => {
    const onKey = (e) => {
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); setModal('create'); }
      if (mod && e.key.toLowerCase() === 's') { e.preventDefault(); setModal('json'); }
      if (e.key === 'Escape') setModal(null);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  return (
    <div className="awe-frame">
      <header className="awe-titlebar">
        <span className="awe-mark" aria-hidden="true">
          <span /><span /><span /><span />
        </span>
        <h1>{title}</h1>
        <p>{subtitle}</p>
      </header>

      <LayoutBar
        presets={presets}
        activePreset={activePreset}
        onPreset={onPreset}
        onCreate={() => setModal('create')}
        onJson={() => setModal('json')}
      />

      <main className="awe-workspace">
        <div className="awe-dock-root" ref={rootRef}>
          <DockZone node={state.root} />
        </div>
        <FloatingLayer />
        <DropOverlay />
      </main>

      <StatusBar />

      {modal === 'create' && <PanelCreator onClose={() => setModal(null)} />}
      {modal === 'json' && <WorkspaceIO onClose={() => setModal(null)} />}
    </div>
  );
}
